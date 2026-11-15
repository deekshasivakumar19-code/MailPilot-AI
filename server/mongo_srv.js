import { Resolver } from "node:dns/promises";
import { isIP } from "node:net";

const txtOptions = new Set(["authsource", "replicaset", "loadbalanced"]);

function makeError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function parseDnsServers(value) {
  const servers = value.split(",").map(server => server.trim()).filter(Boolean);
  if (!servers.length || servers.some(server => !isIP(server))) {
    throw makeError("MONGODB_DNS_SERVERS must be a comma-separated list of DNS server IP addresses.", "ERR_MONGODB_DNS_CONFIG");
  }
  return servers;
}

function isValidDnsName(host) {
  return host.length <= 253 && host.split(".").every(label =>
    label.length > 0
    && label.length <= 63
    && /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)
  );
}

function normalizeSrvHost(record, srvHost, allowedSuffix) {
  const host = String(record.name || "").replace(/\.$/, "").toLowerCase();
  const parentDomain = srvHost.split(".").slice(1).join(".");
  if (!isValidDnsName(host) || !parentDomain || !host.endsWith(`.${parentDomain}`)) {
    throw makeError("MongoDB returned an invalid SRV host.", "ERR_MONGODB_SRV_HOST");
  }
  if (allowedSuffix && !host.endsWith(`.${allowedSuffix}`) && host !== allowedSuffix) {
    throw makeError("MongoDB returned an SRV host outside the configured suffix.", "ERR_MONGODB_SRV_HOST");
  }
  if (!Number.isInteger(record.port) || record.port < 1 || record.port > 65535) {
    throw makeError("MongoDB returned an invalid SRV port.", "ERR_MONGODB_SRV_PORT");
  }
  return `${host}:${record.port}`;
}

function rawUserInfo(uri) {
  const authorityStart = uri.indexOf("://") + 3;
  const suffix = uri.slice(authorityStart);
  const suffixEnd = suffix.search(/[/?#]/);
  const authority = suffixEnd < 0 ? suffix : suffix.slice(0, suffixEnd);
  const at = authority.lastIndexOf("@");
  return at < 0 ? "" : `${authority.slice(0, at)}@`;
}

function getParameter(parameters, name) {
  const key = [...parameters.keys()].find(candidate => candidate.toLowerCase() === name.toLowerCase());
  return key === undefined ? null : parameters.get(key);
}

function hasParameter(parameters, name) {
  return [...parameters.keys()].some(candidate => candidate.toLowerCase() === name.toLowerCase());
}

function deleteParameter(parameters, name) {
  for (const key of [...parameters.keys()]) {
    if (key.toLowerCase() === name.toLowerCase()) parameters.delete(key);
  }
}

async function resolveTxtOptions(resolver, hostname) {
  let records;
  try {
    records = await resolver.resolveTxt(hostname);
  } catch (error) {
    if (error.code === "ENODATA" || error.code === "ENOTFOUND") return [];
    throw error;
  }
  if (records.length > 1) {
    throw makeError("MongoDB returned multiple DNS TXT records.", "ERR_MONGODB_TXT_RECORD");
  }
  if (!records.length) return [];

  const options = new URLSearchParams(records[0].join(""));
  for (const [key, value] of options) {
    if (!txtOptions.has(key.toLowerCase()) || !value) {
      throw makeError("MongoDB returned an invalid DNS TXT option.", "ERR_MONGODB_TXT_RECORD");
    }
  }
  return [...options];
}

export async function prepareMongoConnection(uri, dnsServers = "") {
  if (!uri.toLowerCase().startsWith("mongodb+srv://") || !dnsServers.trim()) {
    return { uri, options: {} };
  }

  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb+srv:" || parsed.port || parsed.hash || isIP(parsed.hostname)) {
    throw makeError("MONGODB_URI is not a valid MongoDB SRV connection string.", "ERR_MONGODB_SRV_URI");
  }
  const srvHost = parsed.hostname.toLowerCase();
  const parameters = new URLSearchParams(parsed.search);
  const serviceName = getParameter(parameters, "srvServiceName") || "mongodb";
  if (!/^[a-z\d-]+$/i.test(serviceName)) {
    throw makeError("The MongoDB SRV service name is invalid.", "ERR_MONGODB_SRV_URI");
  }

  const maxHostsValue = getParameter(parameters, "srvMaxHosts");
  const maxHosts = maxHostsValue === null ? undefined : Number(maxHostsValue);
  if (maxHosts !== undefined && (!Number.isInteger(maxHosts) || maxHosts < 0)) {
    throw makeError("The MongoDB srvMaxHosts option is invalid.", "ERR_MONGODB_SRV_URI");
  }
  const allowedSuffix = getParameter(parameters, "srvAllowedHostsSuffix")?.toLowerCase().replace(/^\./, "");
  if (allowedSuffix && !isValidDnsName(allowedSuffix)) {
    throw makeError("The MongoDB SRV host suffix is invalid.", "ERR_MONGODB_SRV_URI");
  }
  deleteParameter(parameters, "srvServiceName");
  deleteParameter(parameters, "srvMaxHosts");
  deleteParameter(parameters, "srvAllowedHostsSuffix");

  const resolver = new Resolver();
  resolver.setServers(parseDnsServers(dnsServers));
  const [records, txtRecords] = await Promise.all([
    resolver.resolveSrv(`_${serviceName}._tcp.${srvHost}`),
    resolveTxtOptions(resolver, srvHost)
  ]);
  if (!records.length) {
    throw makeError("MongoDB DNS returned no SRV hosts.", "ERR_MONGODB_SRV_EMPTY");
  }
  const hosts = records.map(record => normalizeSrvHost(record, srvHost, allowedSuffix));

  const existingOptions = new Set([...parameters.keys()].map(key => key.toLowerCase()));
  for (const [key, value] of txtRecords) {
    if (!existingOptions.has(key.toLowerCase())) {
      parameters.append(key, value);
    }
  }
  if (maxHosts > 0 && hasParameter(parameters, "replicaSet")) {
    throw makeError("MongoDB srvMaxHosts cannot be combined with replicaSet.", "ERR_MONGODB_SRV_URI");
  }
  if (!hasParameter(parameters, "tls") && !hasParameter(parameters, "ssl")) {
    parameters.set("tls", "true");
  }

  const query = parameters.toString();
  const databasePath = parsed.pathname || "/";
  const connectionUri = `mongodb://${rawUserInfo(uri)}${hosts.join(",")}${databasePath}${query ? `?${query}` : ""}`;
  const options = maxHosts === undefined ? {} : { srvMaxHosts: maxHosts };
  return { uri: connectionUri, options };
}
