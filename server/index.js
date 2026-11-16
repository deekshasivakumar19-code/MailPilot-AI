import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareMongoConnection } from "./mongo_srv.js";

const serverDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: `${serverDirectory}/.env` });
const app = express();
app.disable("x-powered-by");
const allowedOrigins = (process.env.CLIENT_ORIGINS || "http://localhost:5173")
  .split(",").map(origin => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by the MailPilot API."));
  },
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});

const authSecret = process.env.AUTH_TOKEN_SECRET;
if (!authSecret || Buffer.byteLength(authSecret) < 32) {
  throw new Error("Set AUTH_TOKEN_SECRET to a random value of at least 32 bytes before starting the server.");
}
const mongodbUri = process.env.MONGODB_URI;
if (!mongodbUri) {
  throw new Error("Set MONGODB_URI in server/.env to your MongoDB Atlas connection string before starting the server.");
}
const mongodbDnsServers = process.env.MONGODB_DNS_SERVERS || "";
const cookieName = "mailpilot_session";
const isProduction = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
const sessionCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/"
};
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
  passwordHash: { type: String, required: true, select: false },
  tokenVersion: { type: Number, default: 0 },
  onboardingComplete: { type: Boolean, default: false },
  emails: { type: [mongoose.Schema.Types.Mixed], default: [] },
  connections: {
    gmail: { type: Boolean, default: false },
    outlook: { type: Boolean, default: false }
  },
  drafts: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, { timestamps: true, collection: "users" });
const User = mongoose.model("User", userSchema);

function publicUser(account) {
  return {
    id: account._id.toString(),
    name: account.name,
    email: account.email,
    onboardingComplete: account.onboardingComplete
  };
}

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || "").split(";");
  for (const cookie of cookies) {
    const separator = cookie.indexOf("=");
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(cookie.slice(separator + 1).trim());
      } catch {
        return "";
      }
    }
  }
  return "";
}

function setSessionCookie(res, account, rememberMe) {
  const lifetime = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
  const token = jwt.sign(
    { tokenVersion: account.tokenVersion },
    authSecret,
    { algorithm: "HS256", subject: account._id.toString(), expiresIn: rememberMe ? "30d" : "8h" }
  );
  res.cookie(cookieName, token, {
    ...sessionCookieOptions,
    maxAge: lifetime
  });
}

function clearSessionCookie(res) {
  res.clearCookie(cookieName, sessionCookieOptions);
}

function requireAuth(req, res, next) {
  const token = getCookie(req, cookieName);
  if (!token) return res.status(401).json({ error: "Please sign in to continue." });
  let payload;
  try {
    payload = jwt.verify(token, authSecret, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  if (typeof payload.sub !== "string" || !mongoose.isValidObjectId(payload.sub)) {
    return res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
  User.findById(payload.sub).exec().then(account => {
    if (!account || account.tokenVersion !== payload.tokenVersion) {
      return res.status(401).json({ error: "Your session has expired. Please sign in again." });
    }
    req.account = account;
    return next();
  }).catch(error => {
    console.error("Could not verify the MailPilot session:", error.message);
    if (!res.headersSent) res.status(503).json({ error: "The account service is temporarily unavailable." });
  });
}

const demoEmails = [
  { id:"demo-email-001", sender:"Maya Patel", email:"maya.patel@northstar.example", initials:"MP", subject:"Could you help us plan an analytics refresh?", preview:"We are reviewing our reporting setup and would value a short proposal for the next quarter.", body:"Hi team,\n\nWe are reviewing our reporting setup before the next quarter and would value your input on a lightweight analytics refresh. Could you share a short proposal with suggested milestones and an estimated timeline?\n\nIf possible, we would like to discuss it early next week.\n\nThanks,\nMaya", time:"9:12 AM", date:"Today", category:"Assistant to Reply", priority:"High", client:"Northstar Studio", unread:true, channel:"Sample", tags:["Enquiry","Analytics"], summary:"Maya is exploring an analytics refresh and requests a proposal with milestones and a timeline.", thread:[], isDemoSample:true },
  { id:"demo-email-002", sender:"Oliver Grant", email:"oliver.grant@harborlight.example", initials:"OG", subject:"Meeting request: website launch review", preview:"Would Tuesday at 11:00 work for a 30-minute launch-readiness review?", body:"Hello,\n\nCould we schedule a 30-minute review of the website launch checklist? Tuesday at 11:00 AM or Wednesday after 2:00 PM both work for our team.\n\nPlease let me know which time you prefer, and I will send a calendar invite.\n\nBest,\nOliver", time:"4:18 PM", date:"Yesterday", category:"Assistant to Reply", priority:"Medium", client:"Harborlight Co.", unread:true, channel:"Sample", tags:["Meeting","Launch"], summary:"Oliver asks to schedule a 30-minute website launch review and offers two time windows.", thread:[], isDemoSample:true },
  { id:"demo-email-003", sender:"Elena Rossi", email:"elena.rossi@fieldstone.example", initials:"ER", subject:"Sprint 6 update and review link", preview:"The new dashboard filters are ready for review; the remaining accessibility fixes are underway.", body:"Hi everyone,\n\nSprint 6 is complete. The dashboard filters are available in the review environment, and the team has finished the first round of keyboard-navigation checks. We are working through the remaining accessibility notes now.\n\nCould you review the filters by Monday and let us know if anything should change? We will send the final QA checklist after that.\n\nRegards,\nElena", time:"1:05 PM", date:"Nov 13", category:"Assistant to Reply", priority:"Medium", client:"Fieldstone Digital", unread:false, channel:"Sample", tags:["Project Update","QA"], summary:"Elena shared the completed dashboard filters and asks for feedback by Monday before sending the final QA checklist.", thread:[], isDemoSample:true },
  { id:"demo-email-004", sender:"Marcus Reed", email:"marcus.reed@brightpath.example", initials:"MR", subject:"Following up on the campaign brief", preview:"Do you have an update on the revised brief? We are holding the production slot until Friday.", body:"Hi,\n\nI wanted to follow up on the revised campaign brief we discussed. Our production team is holding a slot through Friday, so an update on timing would help us plan.\n\nIf anything is blocking the review, feel free to send over the open questions and we can work through them together.\n\nThanks,\nMarcus", time:"10:30 AM", date:"Nov 12", category:"Assistant to Reply", priority:"High", client:"Brightpath", unread:true, channel:"Sample", tags:["Follow-up","Campaign"], summary:"Marcus requests an update on the campaign brief before the production hold expires Friday.", thread:[], isDemoSample:true },
  { id:"demo-email-005", sender:"Priya Nair", email:"priya.nair@verdant.example", initials:"PN", subject:"Invoice 2087 for the November design sprint", preview:"The invoice is attached with a November 27 due date; please confirm it reached the right contact.", body:"Hello,\n\nAttached is invoice 2087 for the November design sprint. The payment due date is November 27. Could you confirm that the invoice reached the correct billing contact?\n\nPlease let me know if you need a purchase-order reference added.\n\nRegards,\nPriya", time:"8:42 AM", date:"Nov 11", category:"Needs Review", priority:"Medium", client:"Verdant Co.", unread:true, channel:"Sample", tags:["Invoice","Finance"], summary:"Priya sent invoice 2087, due November 27, and asks to confirm the billing contact.", thread:[], isDemoSample:true },
  { id:"demo-email-006", sender:"Grace Park", email:"grace.park@lumenworks.example", initials:"GP", subject:"Payment received — receipt attached", preview:"We have received the transfer for invoice 2061. The receipt is attached for your records.", body:"Hi,\n\nThis is a quick confirmation that we received the transfer for invoice 2061. I have attached the receipt for your records.\n\nNo further action is needed from your team.\n\nBest,\nGrace", time:"3:32 PM", date:"Nov 10", category:"No Reply Needed", priority:"Low", client:"Lumen Works", unread:false, channel:"Sample", tags:["Invoice","Receipt"], summary:"Grace confirms payment for invoice 2061 and says no further action is needed.", thread:[], isDemoSample:true },
  { id:"demo-email-007", sender:"Theo Martin", email:"theo.martin@productnotes.example", initials:"TM", subject:"Product Notes — November release highlights", preview:"A quick roundup of the latest workspace improvements and a few shortcuts to try.", body:"Hello,\n\nThis month's Product Notes covers the updated export flow, new keyboard shortcuts, and improvements to saved views. The release is available to all workspace members starting today.\n\nYou can read the full notes in the product help center.\n\nThe Product Notes team", time:"6:00 AM", date:"Nov 9", category:"No Reply Needed", priority:"Low", client:"Unassigned", unread:false, channel:"Sample", tags:["Newsletter","Product"], summary:"A product newsletter announcing export, shortcut, and saved-view updates.", thread:[], isDemoSample:true },
  { id:"demo-email-008", sender:"Ben Carter", email:"ben.carter@orbitlabs.example", initials:"BC", subject:"Question about the reporting handoff", preview:"Can you clarify whether the handoff includes a short walkthrough for our operations team?", body:"Hi,\n\nWe are preparing for the reporting handoff and wanted to check whether the delivery includes a short walkthrough for our operations team. A 20-minute session would help us get everyone comfortable with the new filters.\n\nIf that is outside the current scope, please let me know and we can arrange a separate session.\n\nThanks,\nBen", time:"2:10 PM", date:"Nov 8", category:"Assistant to Reply", priority:"Medium", client:"Orbit Labs", unread:true, channel:"Sample", tags:["Question","Handoff"], summary:"Ben asks whether a 20-minute operations walkthrough is included in the reporting handoff.", thread:[], isDemoSample:true },
  { id:"demo-email-009", sender:"Leah Morgan", email:"leah.morgan@cedarandco.example", initials:"LM", subject:"Re: Final product photography", preview:"Our photographer expects to deliver the final images by Thursday afternoon.", body:"Hi,\n\nA quick update on the product photography: our photographer expects to deliver the final images by Thursday afternoon. I will share the folder as soon as the exports are checked.\n\nThanks for your patience,\nLeah", time:"11:35 AM", date:"Nov 7", category:"Client to Reply", priority:"Medium", client:"Cedar & Co.", unread:false, channel:"Sample", tags:["Follow-up","Assets"], summary:"Leah expects to share the final photography folder by Thursday afternoon.", thread:[], isDemoSample:true },
  { id:"demo-email-010", sender:"Nina Alvarez", email:"nina.alvarez@marketbrief.example", initials:"NA", subject:"Market Brief: retail trends for the holiday season", preview:"Three short research notes on checkout conversion, returns, and seasonal campaign timing.", body:"Hello,\n\nThe November Market Brief includes three research notes on checkout conversion, returns, and seasonal campaign timing. Each note includes a short summary and links to the underlying sources.\n\nView the briefing in your subscriber library. You can update your preferences there at any time.\n\nRegards,\nNina Alvarez\nMarket Brief", time:"7:25 AM", date:"Nov 6", category:"Needs Review", priority:"Low", client:"Unassigned", unread:true, channel:"Sample", tags:["Newsletter","Research"], summary:"A research newsletter with notes on checkout conversion, returns, and seasonal campaign timing.", thread:[], isDemoSample:true }
];

app.get("/api/health", (_req,res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
  status:connected ? "ok" : "unavailable",
  service:"MailPilot AI API",
  database:connected ? "connected" : "disconnected",
  timestamp:new Date().toISOString()
  });
});
app.post("/api/auth/register", async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const termsAccepted = req.body.termsAccepted === true;
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ error: "Enter a name between 2 and 80 characters." });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "Password must be at least 8 characters and no more than 72 bytes." });
  }
  if (!termsAccepted) return res.status(400).json({ error: "Accept the Terms and Conditions to create an account." });
  try {
    if (await User.exists({ email })) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const account = new User({
      name,
      email,
      passwordHash,
      emails: []
    });
    await account.save();
    return res.status(201).json({ user: publicUser(account), message: "Account created. You can now sign in." });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    console.error("Could not create MailPilot account:", error.message);
    return res.status(500).json({ error: "Could not create your account. Please try again." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  try {
    const account = await User.findOne({ email }).select("+passwordHash");
    let validPassword = false;
    if (account && password) {
      validPassword = await bcrypt.compare(password, account.passwordHash);
    }
    if (!validPassword) return res.status(401).json({ error: "Email or password is incorrect." });
    setSessionCookie(res, account, req.body.rememberMe === true);
    return res.json({ user: publicUser(account) });
  } catch (error) {
    console.error("Could not sign in to MailPilot:", error.message);
    return res.status(503).json({ error: "The sign-in service is temporarily unavailable." });
  }
});

app.use("/api", requireAuth);

app.get("/api/auth/me", (req, res) => res.json({ user: publicUser(req.account) }));
app.post("/api/auth/logout", async (req, res) => {
  const previousVersion = req.account.tokenVersion;
  req.account.tokenVersion += 1;
  try {
    await req.account.save();
    clearSessionCookie(res);
    return res.json({ signedOut: true });
  } catch (error) {
    req.account.tokenVersion = previousVersion;
    console.error("Could not close MailPilot session:", error.message);
    return res.status(500).json({ error: "Could not sign out securely. Please try again." });
  }
});
app.post("/api/auth/onboarding/complete", async (req, res) => {
  const wasComplete = req.account.onboardingComplete;
  req.account.onboardingComplete = true;
  try {
    await req.account.save();
    return res.json({ user: publicUser(req.account) });
  } catch (error) {
    req.account.onboardingComplete = wasComplete;
    console.error("Could not save onboarding status:", error.message);
    return res.status(500).json({ error: "Could not save setup progress. Please try again." });
  }
});

app.get("/api/emails", (req,res) => res.json(req.account.emails.filter(email => !email.archived)));
app.post("/api/demo/emails/load", async (req, res) => {
  try {
    const result = await User.bulkWrite(demoEmails.map(email => ({
      updateOne: {
        filter: { _id: req.account._id, "emails.id": { $ne: email.id } },
        update: { $push: { emails: email } }
      }
    })));
    const added = result.modifiedCount;
    return res.json({ added, skipped: demoEmails.length - added });
  } catch (error) {
    console.error("Could not load demo emails:", error.name);
    return res.status(500).json({ error: "Could not load demo emails. Please try again." });
  }
});
app.get("/api/clients", (_req,res) => {
  const account = _req.account;
  const names = [...new Set(account.emails.map(email => email.client).filter(client => client !== "Unassigned"))];
  res.json(names.map((name, index) => ({
    id: `${account._id.toString()}-${index + 1}`,
    name,
    count: account.emails.filter(email => email.client === name && !email.archived).length
  })));
});
app.patch("/api/emails/:id/category", async (req,res) => {
  const item = req.account.emails.find(email => email.id === req.params.id && !email.archived);
  if(!item) return res.status(404).json({error:"Email not found"});
  const allowed = ["Assistant to Reply","Client to Reply","No Reply Needed","Needs Review"];
  if(!allowed.includes(req.body.category)) return res.status(400).json({error:"Invalid category"});
  item.category=req.body.category;
  req.account.markModified("emails");
  try {
    await req.account.save();
  } catch (error) {
    console.error("Could not save email category:", error.message);
    return res.status(500).json({ error: "Could not save the email category." });
  }
  res.json(item);
});
app.patch("/api/emails/read", async (req,res) => {
  const { ids, unread } = req.body;
  if(!Array.isArray(ids) || typeof unread !== "boolean") {
    return res.status(400).json({error:"Email ids and a read state are required"});
  }
  const updated = req.account.emails.filter(item => ids.includes(item.id) && !item.archived);
  updated.forEach(item=>{ item.unread=unread; });
  req.account.markModified("emails");
  try {
    await req.account.save();
  } catch (error) {
    console.error("Could not save email read state:", error.message);
    return res.status(500).json({ error: "Could not save the email read state." });
  }
  res.json({updated:updated.length});
});
app.patch("/api/emails/:id", async (req,res) => {
  const item = req.account.emails.find(email => email.id === req.params.id && !email.archived);
  if(!item) return res.status(404).json({error:"Email not found"});
  if(typeof req.body.unread==="boolean") item.unread=req.body.unread;
  if(typeof req.body.archived==="boolean") item.archived=req.body.archived;
  req.account.markModified("emails");
  try {
    await req.account.save();
  } catch (error) {
    console.error("Could not update email:", error.message);
    return res.status(500).json({ error: "Could not save the email changes." });
  }
  res.json(item);
});
app.post("/api/drafts", async (req,res) => {
  const { to, subject, body } = req.body;
  if(![to,subject,body].every(value=>typeof value==="string" && value.trim())) {
    return res.status(400).json({error:"Recipient, subject, and message are required"});
  }
  const draft = { id:`d${Date.now()}`, to:to.trim(), subject:subject.trim(), body:body.trim(), createdAt:new Date().toISOString() };
  req.account.drafts.unshift(draft);
  try {
    await req.account.save();
  } catch (error) {
    console.error("Could not save email draft:", error.message);
    return res.status(500).json({ error: "Could not save this draft." });
  }
  res.status(201).json({draft,mode:"demo"});
});
app.post("/api/connect/:provider", async (req,res) => {
  const provider=req.params.provider;
  if(!["gmail","outlook"].includes(provider)) return res.status(400).json({error:"Unsupported provider"});
  req.account.connections[provider]=true;
  try {
    await req.account.save();
  } catch (error) {
    console.error("Could not save mailbox connection state:", error.message);
    return res.status(500).json({ error: "Could not save the connection state." });
  }
  res.json({connected:true,provider,mode:"demo"});
});
app.get("/api/connections", (req,res)=>res.json(req.account.connections));

async function gemini(prompt) {
  const key=process.env.GEMINI_API_KEY;
  if(!key) return null;
  const model=process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})
  });
  if(!response.ok) throw new Error("Gemini request failed");
  const data=await response.json();
  return data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n") || null;
}
app.post("/api/ai/summary", async(req,res)=>{
  const email = req.account.emails.find(item => item.id === req.body.emailId && !item.archived);
  if(!email) return res.status(404).json({error:"Email not found"});
  try {
    const result=await gemini(`Summarize this email in 2 concise sentences. Identify the sender's ask and any deadline. Do not invent details.\n\n${email.body}`);
    res.json({summary:result || email.summary || `${email.sender} wrote about ${email.subject}. ${email.preview}` ,mode:result?"gemini":"demo"});
  } catch { res.json({summary:email.summary || email.preview,mode:"demo"}); }
});
app.post("/api/ai/reply", async(req,res)=>{
  const email = req.account.emails.find(item => item.id === req.body.emailId && !item.archived);
  if(!email) return res.status(404).json({error:"Email not found"});
  try {
    const result=await gemini(`Draft a concise, warm, professional email reply. Do not claim actions are completed unless the email says so. Include a useful subject only if needed.\n\nFrom: ${email.sender}\nSubject: ${email.subject}\nEmail: ${email.body}`);
    res.json({draft:result || localReplyDraft(email, "Reply to this email.", req.account.name),mode:result?"gemini":"local"});
  } catch {
    res.json({draft:localReplyDraft(email, "Reply to this email.", req.account.name),mode:"local"});
  }
});

function isReplyRequest(message) {
  const explicitReply = /\breply\s+(?:to|this|that|the|selected|latest)\b/i.test(message)
    || /\b(?:write|compose)\b.*\b(?:reply|response)\b/i.test(message);
  const existingInboxTask = /\b(?:summar(?:ize|y)|show|list|find|search|urgent|unread|pending)\b/i.test(message);
  return explicitReply || /\bdraft\b/i.test(message)
    || (!existingInboxTask && /\b(?:write|compose)\b/i.test(message));
}

function selectReplyEmail(message, emailList, selectedEmail) {
  const active = emailList.filter(email => !email.archived);
  if (!active.length) return null;

  const normalized = message.toLowerCase();
  const byAddress = normalized.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
  if (byAddress) {
    const addressMatch = active.find(email => email.email?.toLowerCase() === byAddress[0].toLowerCase());
    if (addressMatch) return addressMatch;
  }

  const namedMatch = active.find(email => {
    const names = [email.sender, email.client].filter(Boolean).map(value => value.toLowerCase());
    return names.some(name => normalized.includes(name))
      || String(email.sender || "").split(/\s+/).some(name => name.length > 2 && normalized.includes(name.toLowerCase()));
  });
  if (namedMatch) return namedMatch;

  if (/\b(latest|most recent|newest)\b/i.test(message)) {
    let candidates = active;
    if (/\bclient\b/i.test(message)) {
      candidates = active.filter(email => email.client && email.client !== "Unassigned");
    }
    if (candidates.length) {
      const recency = email => {
        const date = String(email.date || "");
        const parsedDate = Date.parse(date);
        const time = String(email.time || "");
        const clock = time.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
        let minutes = 0;
        if (clock) {
          let hour = Number(clock[1]) % 12;
          if (clock[3].toUpperCase() === "PM") hour += 12;
          minutes = hour * 60 + Number(clock[2] || 0);
        }
        if (!Number.isNaN(parsedDate)) return parsedDate + minutes * 60000;
        const dateRank = { Today: 3, Yesterday: 2, "This week": 1 };
        const weekdayRank = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        const day = weekdayRank[time.slice(0, 3)];
        return (dateRank[date] || 0) * 100000000
          + (date === "This week" && day !== undefined ? day * 1440 : 0)
          + minutes;
      };
      return [...candidates].sort((a, b) => recency(b) - recency(a))[0];
    }
  }

  return active.find(email => email.id === selectedEmail?.id) || active[0];
}

function localReplyDraft(email, requestText, userName) {
  const firstName = String(email.sender || "there").trim().split(/\s+/)[0];
  const subject = String(email.subject || "your message").replace(/^re:\s*/i, "");
  const instruction = requestText.match(/(?:saying|to say|mention(?:ing)?|tell(?:ing)? them(?: that)?|include(?: that)?)\s+["“]?(.+?)["”]?[.!?]*$/i)?.[1]?.trim();
  const bodyText = String(email.body || email.preview || "")
    .replace(/^\s*(hi|hello|dear)\b[^,\n]*[,:\n]\s*/i, "")
    .replace(/\n\s*(thanks|thank you|best|regards|sincerely)[,\s\S]*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const contentSentence = bodyText.match(/^.{1,180}?[.!?](?:\s|$)/)?.[0].trim() || bodyText.slice(0, 180);
  const requestedAction = bodyText.match(/(?:could you|can you|please)\s+([^.!?]+)[.!?]/i)?.[1]?.trim();
  let response;

  if (instruction) {
    response = `${instruction.charAt(0).toUpperCase()}${instruction.slice(1).replace(/[.!?]+$/, "")}.`;
  } else if (/\bthank(?:ing)?\b/i.test(requestText)) {
    response = `Thank you for your note about ${subject}. I appreciate you reaching out.`;
  } else if (requestedAction) {
    response = `Thanks for your email about ${subject}. I’ll take a look at your request to ${requestedAction} and follow up with an update.`;
  } else {
    const detail = contentSentence ? `${contentSentence.charAt(0).toLowerCase()}${contentSentence.slice(1)}` : "your message";
    response = `Thanks for your email about ${subject}. I’ve noted that ${detail} I’ll follow up if there are any next steps.`;
  }

  return `Hi ${firstName},\n\n${response}\n\nBest,\n${userName}`;
}

function demoChatResponse(message, messages, selectedEmail) {
  const text=message.toLowerCase();
  const active=messages.filter(email=>!email.archived);
  const formatList=items=>items.length
    ? items.map(email=>`• ${email.subject} — ${email.sender} (${email.client}, ${email.priority} priority)`).join("\n")
    : "There are no matching conversations in the current demo inbox.";
  if(text.includes("unread")) {
    const unread=active.filter(email=>email.unread);
    return `You have ${unread.length} unread email${unread.length===1?"":"s"}:\n${formatList(unread)}`;
  }
  if(text.includes("urgent") || text.includes("priority")) {
    const urgent=active.filter(email=>email.priority==="High");
    return `I found ${urgent.length} high-priority email${urgent.length===1?"":"s"}:\n${formatList(urgent)}`;
  }
  if(text.includes("client") && (text.includes("pending") || text.includes("response") || text.includes("reply"))) {
    const pending=active.filter(email=>email.category==="Client to Reply");
    return `There ${pending.length===1?"is":"are"} ${pending.length} pending client response${pending.length===1?"":"s"}:\n${formatList(pending)}`;
  }
  if(text.includes("need my reply") || text.includes("needs my reply") || text.includes("reply to")) {
    const toReply=active.filter(email=>email.category==="Assistant to Reply");
    return `These ${toReply.length} conversations are waiting for your reply:\n${formatList(toReply)}`;
  }
  if(text.includes("summar")) {
    const unread=active.filter(email=>email.unread);
    return unread.length
      ? `You have ${unread.length} unread messages. ${unread.map(email=>`${email.sender}: ${email.preview}`).join(" ")}`
      : "Your inbox has no unread messages in this demo dataset.";
  }
  const match=active.filter(email=>`${email.sender} ${email.email} ${email.subject} ${email.body} ${email.client}`.toLowerCase().includes(text));
  return match.length
    ? `I found these relevant conversations:\n${formatList(match)}`
    : "I can help summarize unread mail, find urgent conversations, list emails needing a reply, or show pending client responses. This response is generated from the demo inbox.";
}

app.post("/api/ai/chat", async(req,res)=>{
  const { message, selectedEmailId } = req.body;
  if(typeof message!=="string" || !message.trim()) return res.status(400).json({error:"A message is required"});
  const emailList = req.account.emails.filter(email => !email.archived);
  const selectedEmail = emailList.find(email => email.id === selectedEmailId) || null;
  if (isReplyRequest(message)) {
    const target = selectReplyEmail(message, emailList, selectedEmail);
    if (!target) {
      return res.json({
        response:"I couldn’t find an email to reply to in the current inbox. Select an email or ask about a sender in your inbox.",
        mode:"local"
      });
    }
    try {
      const result = await gemini(`Write only the body of a concise, warm, professional reply to the email below. Follow the user's requested wording or intent. Ground the reply in the email's actual content. Do not invent facts, promise unrequested actions, or say the email has been sent.\n\nUser request: ${message}\nFrom: ${target.sender} (${target.email})\nSubject: ${target.subject}\nEmail content: ${target.body || target.preview}`);
      const draft = result || localReplyDraft(target, message, req.account.name);
      return res.json({
        response:`Draft reply for ${target.sender} — ${target.subject}`,
        reply:{ draft, email:target },
        mode:result?"gemini":"local"
      });
    } catch {
      return res.json({
        response:`Draft reply for ${target.sender} — ${target.subject}`,
        reply:{ draft:localReplyDraft(target, message, req.account.name), email:target },
        mode:"local"
      });
    }
  }
  try {
    const context=emailList.filter(email=>!email.archived).map(email=>({
      sender:email.sender,email:email.email,subject:email.subject,preview:email.preview,
      body:email.body,client:email.client,category:email.category,priority:email.priority,unread:email.unread
    }));
    const result=await gemini(`You are MailPilot AI Assistant. Answer the user's request accurately using only this demo inbox context. State when information is unavailable. Never claim an email was sent or changed. If asked to draft a reply, provide an unsent draft.\n\nUser request: ${message}\nSelected email: ${JSON.stringify(selectedEmail || null)}\nInbox: ${JSON.stringify(context)}`);
    res.json({
      response:result || demoChatResponse(message,emailList,selectedEmail),
      mode:result?"gemini":"demo"
    });
  } catch {
    res.json({response:demoChatResponse(message,emailList,selectedEmail),mode:"demo"});
  }
});

app.use((error, _req, res, _next) => {
  if (error.status === 400) return res.status(400).json({ error: "The request body is invalid." });
  if (error.message === "Origin is not allowed by the MailPilot API.") {
    return res.status(403).json({ error: "This application origin is not allowed." });
  }
  console.error("MailPilot API error:", error.message);
  return res.status(500).json({ error: "The request could not be completed." });
});

const port = process.env.PORT || 5001;
try {
  const mongoConnection = await prepareMongoConnection(mongodbUri, mongodbDnsServers);
  await mongoose.connect(mongoConnection.uri, {
    ...mongoConnection.options,
    serverSelectionTimeoutMS: 10000
  });
  await User.init();
  console.log("Connected to MongoDB Atlas.");
  app.listen(port, () => console.log(`MailPilot API running on port ${port}`));
} catch (error) {
  console.error("MongoDB connection failed:", {
    name: error.name,
    code: error.code,
    message: error.message,
    cause: error.cause?.message
  });

  if (error.reason) {
    console.error("Server selection reason:", error.reason.message);
  }

  process.exitCode = 1;
}