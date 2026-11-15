import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Archive, ArrowDownLeft, ArrowUpRight, Bell, Check, CheckCheck,
  BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clock, Copy, ExternalLink, Filter,
  Folder, Inbox, LayoutDashboard, LogOut, Mail, Menu, MessageCircle, MessageSquareText,
  MoreHorizontal, Paperclip, Plus, RefreshCw, Search, Send, Settings, ShieldCheck,
  Sparkles, Sun, Moon, Users, X, Zap
} from "lucide-react";
import AuthScreens from "./AuthScreens.jsx";
import OnboardingGuide from "./OnboardingGuide.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001/api";
const categories = ["All mail", "Assistant to Reply", "Client to Reply", "No Reply Needed", "Needs Review"];
const categoryClass = {
  "Assistant to Reply": "assistant",
  "Client to Reply": "client",
  "No Reply Needed": "none",
  "Needs Review": "review"
};
const suggestions = [
  "Summarize my unread emails.",
  "Show emails that need my reply.",
  "Which emails are urgent?",
  "Draft a reply to the selected email.",
  "Show pending client responses."
];
const fallbackEmails = [
  { id: "m1", sender: "Olivia Chen", email: "olivia@northstar.studio", initials: "OC", subject: "Q4 campaign — final creative approval", preview: "The updated creative is ready. Could you review the final deck before Thursday?", body: "Hi team,\n\nThe updated Q4 campaign creative is ready for a final review. We incorporated the feedback from the last call and adjusted the launch timeline. Could you review the deck and share approval before Thursday?\n\nThanks,\nOlivia", time: "10:42 AM", date: "Today", category: "Assistant to Reply", priority: "High", client: "Northstar Studio", unread: true, channel: "Gmail", tags: ["Approval", "Campaign"], summary: "Olivia shared the revised Q4 campaign deck and needs your approval before Thursday. The timeline and feedback updates have been incorporated.", thread: [{ from: "You", text: "Thanks Olivia — we’ll review the revised direction today.", time: "Yesterday" }] },
  { id: "m2", sender: "Marcus Reed", email: "marcus@brightpath.io", initials: "MR", subject: "Re: Website handoff checklist", preview: "Looks good from our side. We can take it from here.", body: "Hello,\n\nLooks good from our side. We can take it from here and will reach out if anything comes up.\n\nBest,\nMarcus", time: "9:18 AM", date: "Today", category: "No Reply Needed", priority: "Low", client: "Brightpath", unread: false, channel: "Outlook", tags: ["Handoff"], summary: "Marcus confirmed the website handoff is complete and no response is required.", thread: [] },
  { id: "m3", sender: "Priya Nair", email: "priya@verdant.co", initials: "PN", subject: "Invoice #1048 — payment confirmation", preview: "We’ve processed the payment. Please find the remittance note attached.", body: "Hi,\n\nWe’ve processed the payment for invoice #1048. Please find the remittance note attached for your records.\n\nRegards,\nPriya", time: "Yesterday", date: "Yesterday", category: "Client to Reply", priority: "Medium", client: "Verdant Co.", unread: true, channel: "Gmail", tags: ["Finance"], summary: "Priya says invoice #1048 has been paid and is awaiting acknowledgement or confirmation from your team.", thread: [] },
  { id: "m4", sender: "Daniel Kim", email: "daniel@orbitlabs.com", initials: "DK", subject: "Quick question about the analytics scope", preview: "Could you clarify whether the retention dashboard is included?", body: "Hi,\n\nBefore we sign off on the scope, could you clarify whether the retention dashboard is included in the current analytics package or should we treat it as a separate phase?\n\nThanks,\nDaniel", time: "Yesterday", date: "Yesterday", category: "Assistant to Reply", priority: "High", client: "Orbit Labs", unread: true, channel: "Outlook", tags: ["Scope", "Question"], summary: "Daniel needs clarification on whether the retention dashboard is included in the current analytics scope or is a separate phase.", thread: [] },
  { id: "m5", sender: "Ava Thompson", email: "ava@northstar.studio", initials: "AT", subject: "Re: Monday project sync", preview: "Perfect, Monday at 2 PM works for me. See you then!", body: "Monday at 2 PM works for me. See you then!", time: "Mon", date: "This week", category: "No Reply Needed", priority: "Low", client: "Northstar Studio", unread: false, channel: "Gmail", tags: ["Meeting"], summary: "Ava confirmed the Monday 2 PM meeting. No further response is needed.", thread: [] },
  { id: "m6", sender: "Support Desk", email: "updates@cloudsuite.app", initials: "CS", subject: "Your monthly product digest", preview: "Here are the latest improvements and product updates for this month.", body: "Your monthly product digest is ready. Explore the latest improvements, tips and product updates.", time: "Mon", date: "This week", category: "Needs Review", priority: "Low", client: "Unassigned", unread: false, channel: "Gmail", tags: ["Newsletter"], summary: "Automated product newsletter. Review whether it is useful or archive it.", thread: [] },
  { id: "m7", sender: "Sofia Martinez", email: "sofia@atlasworks.com", initials: "SM", subject: "Re: Brand guidelines feedback", preview: "I’ve added comments to the shared document. A few points need discussion.", body: "Hi,\n\nI added comments to the shared brand guidelines document. There are a few points where I’d appreciate your perspective before we lock the direction.\n\nSofia", time: "Fri", date: "This week", category: "Assistant to Reply", priority: "Medium", client: "Atlas Works", unread: false, channel: "Outlook", tags: ["Design"], summary: "Sofia left comments on the brand guidelines and wants to discuss a few points before approval.", thread: [] },
  { id: "m8", sender: "Ethan Brooks", email: "ethan@brightpath.io", initials: "EB", subject: "Re: Launch date", preview: "We need to move the launch date. Can you confirm availability?", body: "Hi,\n\nOur internal review is taking longer than expected. We may need to move the launch date by one week. Can you confirm whether your team is available?\n\nEthan", time: "Thu", date: "This week", category: "Needs Review", priority: "High", client: "Brightpath", unread: true, channel: "Outlook", tags: ["Timeline", "Urgent"], summary: "Ethan requests a possible one-week launch delay and needs your team to confirm availability.", thread: [] }
];

function Avatar({ initials, small = false }) {
  return <div className={`avatar ${small ? "small" : ""}`}>{initials}</div>;
}

function Badge({ category }) {
  return <span className={`badge ${categoryClass[category] || "neutral"}`}><i />{category}</span>;
}

function App() {
  const [authStatus, setAuthStatus] = useState("loading");
  const [authUser, setAuthUser] = useState(null);
  const [authMode, setAuthMode] = useState("signin");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState("");
  const [emails, setEmails] = useState(fallbackEmails);
  const [active, setActive] = useState("All mail");
  const [selected, setSelected] = useState("m1");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState("dashboard");
  const [sidebar, setSidebar] = useState(false);
  const [connections, setConnections] = useState({ gmail: false, outlook: false });
  const [toast, setToast] = useState("");
  const [summary, setSummary] = useState("");
  const [summaryMode, setSummaryMode] = useState("");
  const [draft, setDraft] = useState("");
  const [draftMode, setDraftMode] = useState("");
  const [busy, setBusy] = useState("");
  const [demoEmailsLoading, setDemoEmailsLoading] = useState(false);
  const [clientFilter, setClientFilter] = useState("All clients");
  const [showSettings, setShowSettings] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [composerTo, setComposerTo] = useState("");
  const [composerSubject, setComposerSubject] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState("newest");
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatClosing, setChatClosing] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [preferences, setPreferences] = useState({ aiLabels: true, priorityNotifications: true });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("mailpilot-theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const searchRef = useRef(null);
  const searchWrapRef = useRef(null);
  const workspaceRef = useRef(null);
  const profileRef = useRef(null);
  const moreRef = useRef(null);
  const chatEndRef = useRef(null);

  const liveEmails = useMemo(() => emails.filter(email => !email.archived), [emails]);
  const matchingSearch = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return liveEmails.filter(email =>
      [email.subject, email.sender, email.email, email.body, email.preview, email.client]
        .some(value => String(value || "").toLowerCase().includes(term))
    ).slice(0, 6);
  }, [liveEmails, query]);
  const filtered = useMemo(() => liveEmails.filter(email => {
    const categoryMatches = active === "All mail" || email.category === active;
    const searchTerm = query.trim().toLowerCase();
    const searchMatches = !searchTerm || [email.subject, email.sender, email.email, email.body, email.preview, email.client]
      .some(value => String(value || "").toLowerCase().includes(searchTerm));
    const clientMatches = clientFilter === "All clients" || email.client === clientFilter;
    const priorityMatches = !priorityOnly || email.priority === "High";
    return categoryMatches && searchMatches && clientMatches && priorityMatches;
  }), [liveEmails, active, query, clientFilter, priorityOnly]);
  const sortedEmails = useMemo(() => {
    const dayRank = { Today: 3, Yesterday: 2, "This week": 1 };
    const timeRank = value => {
      const weekday = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[String(value).slice(0, 3)];
      if (weekday !== undefined) return weekday * 1440;
      const match = String(value).match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
      if (!match) return 0;
      let hour = Number(match[1]) % 12;
      if (match[3].toUpperCase() === "PM") hour += 12;
      return hour * 60 + Number(match[2] || 0);
    };
    return [...filtered].sort((a, b) => {
      const dayDifference = (dayRank[a.date] || 0) - (dayRank[b.date] || 0);
      const timeDifference = timeRank(a.time) - timeRank(b.time);
      return sortOrder === "newest" ? (dayDifference || timeDifference) * -1 : (dayDifference || timeDifference);
    });
  }, [filtered, sortOrder]);
  const current = sortedEmails.find(email => email.id === selected) || sortedEmails[0] || null;
  const selectedEmail = liveEmails.find(email => email.id === selected) || current;
  const counts = useMemo(() => Object.fromEntries(categories.map(category => [
    category,
    category === "All mail" ? liveEmails.length : liveEmails.filter(email => email.category === category).length
  ])), [liveEmails]);
  const assistantCount = counts["Assistant to Reply"];
  const clientCount = counts["Client to Reply"];
  const reviewCount = counts["Needs Review"];
  const clients = [...new Set(liveEmails.map(email => email.client).filter(client => client !== "Unassigned"))];
  const pageTitle = { dashboard: "Overview", inbox: "Inbox", clients: "Clients", portal: "Client portal" }[page] || "Settings";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("mailpilot-theme", theme);
    } catch {
      setToast("Theme changed, but this browser could not save the preference.");
    }
  }, [theme]);

  useEffect(() => {
    let activeEffect = true;
    async function restoreSession() {
      try {
        const response = await fetch(`${API}/auth/me`, { credentials: "include" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(data.error || "Could not restore the session.");
          error.status = response.status;
          throw error;
        }
        if (activeEffect) {
          setAuthUser(data.user);
          setEmails([]);
          setAuthStatus("authenticated");
          if (!data.user.onboardingComplete) setShowOnboarding(true);
        }
      } catch (error) {
        if (activeEffect) {
          setAuthStatus("signedOut");
          if (error.status !== 401) setAuthError("Could not reach the sign-in service. Check that the MailPilot API is running.");
        }
      }
    }
    restoreSession();
    return () => { activeEffect = false; };
  }, []);

  useEffect(() => {
    if (authStatus !== "authenticated") return undefined;
    let activeEffect = true;
    async function loadWorkspace() {
      try {
        const [emailResponse, connectionResponse] = await Promise.all([
          fetch(`${API}/emails`, { credentials: "include" }),
          fetch(`${API}/connections`, { credentials: "include" })
        ]);
        if (emailResponse.status === 401 || connectionResponse.status === 401) {
          setAuthStatus("signedOut");
          setAuthUser(null);
          setAuthError("Your session expired. Please sign in again.");
          throw new Error("Your session expired. Please sign in again.");
        }
        if (!emailResponse.ok || !connectionResponse.ok) throw new Error("The MailPilot API returned an error.");
        const [emailData, connectionData] = await Promise.all([emailResponse.json(), connectionResponse.json()]);
        if (activeEffect && Array.isArray(emailData)) setEmails(emailData);
        if (activeEffect) setConnections(connectionData);
      } catch {
        if (activeEffect) setToast("Could not load your workspace. Check the MailPilot API and refresh.");
      }
    }
    loadWorkspace();
    return () => { activeEffect = false; };
  }, [authStatus, authUser?.id]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const closeChat = () => {
    setChatClosing(true);
    window.setTimeout(() => {
      setChatOpen(false);
      setChatClosing(false);
    }, 160);
  };

  useEffect(() => {
    if (!chatOpen || chatMinimized) return;
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages, chatBusy, chatOpen, chatMinimized]);

  useEffect(() => {
    const onPointerDown = event => {
      if (!workspaceRef.current?.contains(event.target)) setWorkspaceOpen(false);
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
      if (!moreRef.current?.contains(event.target)) setMoreOpen(false);
      if (!searchWrapRef.current?.contains(event.target)) setSearchOpen(false);
    };
    const onKeyDown = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setWorkspaceOpen(false);
        setProfileOpen(false);
        setMoreOpen(false);
        setSearchOpen(false);
        setShowComposer(false);
        setShowSettings(false);
        if (chatOpen) closeChat();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [chatOpen]);

  const changePage = destination => {
    setPage(destination);
    setSidebar(false);
    setMobileDetail(false);
    setSearchOpen(false);
    if (destination === "inbox" || destination === "dashboard" || destination === "portal") setActive("All mail");
    if (destination !== "portal") setClientFilter("All clients");
    setWorkspaceOpen(false);
    setProfileOpen(false);
    if (destination === "settings") setShowSettings(true);
  };

  const openEmail = id => {
    setSelected(id);
    setSummary("");
    setSummaryMode("");
    setDraft("");
    setDraftMode("");
    setMobileDetail(true);
    setPage("inbox");
    setActive("All mail");
    setClientFilter("All clients");
    setQuery("");
    setSearchOpen(false);
    setSidebar(false);
  };

  const request = async (url, options = {}) => {
    const response = await fetch(`${API}${url}`, { ...options, credentials: "include" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The MailPilot API request failed.");
    return data;
  };

  const signIn = async credentials => {
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");
    try {
      const result = await request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials)
      });
      setAuthUser(result.user);
      setAuthStatus("authenticated");
      setEmails([]);
      setChatMessages([]);
      setPage("dashboard");
      if (!result.user.onboardingComplete) {
        setOnboardingStep(0);
        setShowOnboarding(true);
      }
      return true;
    } catch (error) {
      setAuthError(error.message);
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const createAccount = async details => {
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");
    try {
      const result = await request("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details)
      });
      setAuthMode("signin");
      setAuthNotice(result.message || "Account created. You can now sign in.");
      return true;
    } catch (error) {
      setAuthError(error.message);
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    if (!window.confirm("Sign out of MailPilot AI? Your account, saved emails, and drafts will remain intact.")) return;
    try {
      await request("/auth/logout", { method: "POST" });
      setAuthUser(null);
      setAuthStatus("signedOut");
      setEmails([]);
      setConnections({ gmail: false, outlook: false });
      setAuthMode("signin");
      setAuthNotice("You have signed out.");
      setAuthError("");
      setShowOnboarding(false);
      setChatMessages([]);
    } catch (error) {
      setToast(`Could not sign out securely: ${error.message}`);
    }
  };

  const finishOnboarding = async () => {
    setOnboardingBusy(true);
    setOnboardingError("");
    try {
      const result = await request("/auth/onboarding/complete", { method: "POST" });
      setAuthUser(result.user);
      setShowOnboarding(false);
      setToast("Workspace setup complete. You can reopen this guide from the sidebar.");
    } catch (error) {
      setOnboardingError(error.message);
    } finally {
      setOnboardingBusy(false);
    }
  };

  const openOnboarding = () => {
    setOnboardingStep(0);
    setOnboardingError("");
    setShowOnboarding(true);
  };

  const updateCategory = async category => {
    if (!current) return;
    setEmails(items => items.map(email => email.id === current.id ? { ...email, category } : email));
    try {
      await request(`/emails/${current.id}/category`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category })
      });
      setToast("Responsibility updated.");
    } catch (error) {
      setToast(`Updated for this session; backend error: ${error.message}`);
    }
  };

  const connect = async provider => {
    try {
      const result = await request(`/connect/${provider}`, { method: "POST" });
      setConnections(currentConnections => ({ ...currentConnections, [provider]: result.connected }));
      setToast(`${provider === "gmail" ? "Gmail" : "Outlook"} demo connection active.`);
    } catch (error) {
      setToast(`Could not connect: ${error.message}`);
    }
  };

  const aiAction = async type => {
    if (!current) return;
    setBusy(type);
    try {
      const result = await request(`/ai/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailId: current.id })
      });
      if (type === "summary") {
        setSummary(result.summary);
        setSummaryMode(result.mode || "demo");
      } else {
        setDraft(result.draft);
        setDraftMode(result.mode || "demo");
      }
      setToast(result.mode === "gemini" ? "AI response ready." : "Local assistant response ready.");
    } catch (error) {
      setToast(`AI request failed: ${error.message}`);
    } finally {
      setBusy("");
    }
  };

  const setReadState = async (ids, unread) => {
    if (!ids.length) return;
    setEmails(items => items.map(email => ids.includes(email.id) ? { ...email, unread } : email));
    setSelectedIds([]);
    try {
      await request("/emails/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, unread })
      });
      setToast(unread ? "Selected emails marked unread." : `${ids.length} email${ids.length === 1 ? "" : "s"} marked as read.`);
    } catch (error) {
      setToast(`Updated for this session; backend error: ${error.message}`);
    }
  };

  const refreshInbox = async () => {
    try {
      const result = await request("/emails");
      if (!Array.isArray(result)) throw new Error("The inbox response was invalid.");
      setEmails(result);
      setToast("Inbox refreshed.");
    } catch (error) {
      setToast(`Could not refresh inbox: ${error.message}`);
    }
  };

  const loadDemoEmails = async () => {
    setDemoEmailsLoading(true);
    try {
      const result = await request("/demo/emails/load", { method: "POST" });
      if (!Number.isInteger(result.added) || !Number.isInteger(result.skipped)) {
        throw new Error("The demo-email response was invalid.");
      }
      const inbox = await request("/emails");
      if (!Array.isArray(inbox)) throw new Error("The inbox response was invalid.");
      setEmails(inbox);
      setSelected(inbox.find(email => email.isDemoSample)?.id || inbox[0]?.id || "");
      setActive("All mail");
      setQuery("");
      setClientFilter("All clients");
      setPriorityOnly(false);
      setSummary("");
      setDraft("");
      setSummaryMode("");
      setDraftMode("");
      setToast(result.added
        ? `Added ${result.added} sample emails. Existing emails were left unchanged.`
        : "Demo emails are already loaded. Existing emails were left unchanged.");
    } catch (error) {
      setToast(`Could not load demo emails: ${error.message}`);
    } finally {
      setDemoEmailsLoading(false);
    }
  };

  const archiveEmail = async email => {
    setEmails(items => items.map(item => item.id === email.id ? { ...item, archived: true } : item));
    setMobileDetail(false);
    try {
      await request(`/emails/${email.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true })
      });
      setToast("Email archived.");
    } catch (error) {
      setToast(`Archived for this session; backend error: ${error.message}`);
    }
  };

  const saveDraft = async () => {
    if (!composerTo.trim() || !composerSubject.trim() || !composerBody.trim()) {
      setToast("Add a recipient, subject, and message before saving.");
      return;
    }
    try {
      const result = await request("/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: composerTo.trim(), subject: composerSubject.trim(), body: composerBody.trim() })
      });
      setShowComposer(false);
      setToast(result.mode === "demo" ? "Draft saved to the demo workspace. No email was sent." : "Draft saved.");
    } catch (error) {
      setToast(`Could not save draft: ${error.message}`);
    }
  };

  const sendChatMessage = async text => {
    const message = (text || chatInput).trim();
    if (!message || chatBusy) return;
    const userMessage = { id: `${Date.now()}-user`, role: "user", text: message };
    setChatMessages(items => [...items, userMessage]);
    setChatInput("");
    setChatBusy(true);
    try {
      const result = await request("/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, selectedEmailId: selectedEmail?.id })
      });
      setChatMessages(items => [...items, {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        text: result.response,
        mode: result.mode || "demo",
        reply: result.reply
      }]);
    } catch (error) {
      setChatMessages(items => [...items, {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        text: `I couldn’t reach the MailPilot backend (${error.message}). Please try again when the demo API is available.`,
        mode: "error"
      }]);
    } finally {
      setChatBusy(false);
    }
  };

  const navigateSearchResult = email => openEmail(email.id);
  const toggleEmailSelection = (id, checked) => setSelectedIds(ids => checked ? [...new Set([...ids, id])] : ids.filter(value => value !== id));
  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setToast("Draft copied to clipboard.");
    } catch {
      setToast("Clipboard access is unavailable in this browser.");
    }
  };
  const openReplyComposer = (email, body) => {
    if (!email) return;
    setComposerTo(email.email || "");
    setComposerSubject(/^re:/i.test(email.subject || "") ? email.subject : `Re: ${email.subject || ""}`);
    setComposerBody(body || "");
    setShowComposer(true);
  };
  const updateChatReply = (id, changes) => {
    setChatMessages(items => items.map(message => message.id === id
      ? { ...message, reply: { ...message.reply, ...changes } }
      : message));
  };
  const copyChatReply = async reply => {
    try {
      await navigator.clipboard.writeText(reply.draft);
      setToast("Reply copied to clipboard.");
    } catch {
      setToast("Clipboard access is unavailable in this browser.");
    }
  };
  const togglePreference = key => setPreferences(value => ({ ...value, [key]: !value[key] }));
  const toggleTheme = () => setTheme(value => value === "dark" ? "light" : "dark");
  const navigation = [
    { id: "dashboard", label: "Workspace", icon: LayoutDashboard },
    { id: "inbox", label: "Inbox", icon: Inbox, count: liveEmails.length },
    { id: "clients", label: "Clients", icon: Users },
    { id: "portal", label: "Client portal", icon: ExternalLink }
  ];
  const displayName = authUser?.name || "Your workspace";
  const userInitials = displayName.split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
  const changeAuthMode = mode => {
    setAuthMode(mode);
    setAuthError("");
    setAuthNotice("");
  };

  if (authStatus === "loading") {
    return <main className="auth-loading" role="status"><span className="button-spinner" /> Checking your MailPilot session…</main>;
  }
  if (authStatus !== "authenticated" || !authUser) {
    return <AuthScreens
      mode={authMode}
      setMode={changeAuthMode}
      loading={authBusy}
      error={authError}
      notice={authNotice}
      onSignIn={signIn}
      onRegister={createAccount}
      onForgotPassword={() => {
        setAuthError("");
        setAuthNotice("Password reset email is not configured yet. Ask your workspace administrator for help.");
      }}
    />;
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Send size={18} /></div>
          <div><b>mailpilot<span>.ai</span></b><small>INBOX COMMAND CENTER</small></div>
          <button className="icon-btn mobile-close" onClick={() => setSidebar(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>

        <div className="workspace-wrap" ref={workspaceRef}>
          <button className={`workspace ${workspaceOpen ? "open" : ""}`} onClick={() => setWorkspaceOpen(value => !value)} aria-expanded={workspaceOpen}>
            <span className="workspace-icon">M</span><span className="workspace-copy"><b>My workspace</b><small>Personal account</small></span><ChevronDown size={16} className="workspace-chevron" />
          </button>
          {workspaceOpen && <div className="workspace-menu dropdown-menu">
            <span className="dropdown-label">SWITCH WORKSPACE</span>
            <button onClick={() => changePage("dashboard")}><LayoutDashboard size={16} /> My Workspace <Check size={14} /></button>
            <button onClick={() => changePage("inbox")}><Inbox size={16} /> Inbox</button>
            <button onClick={() => changePage("portal")}><ExternalLink size={16} /> Client Portal</button>
            <button onClick={() => changePage("settings")}><Settings size={16} /> Settings</button>
          </div>}
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav">
          {navigation.map(item => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => changePage(item.id)}>
            <item.icon size={18} /><span>{item.label}</span>{item.count !== undefined && <em>{item.count}</em>}
          </button>)}
        </nav>
        <div className="nav-label inbox-label">SMART INBOX <span>AI</span></div>
        <nav className="category-nav-list">
          {categories.map(category => <button key={category} className={`nav-item category-nav ${active === category && page === "inbox" ? "selected" : ""}`} onClick={() => {
            setActive(category); setPage("inbox"); setMobileDetail(false); setSidebar(false); setWorkspaceOpen(false);
          }}>
            <span className={`category-dot ${categoryClass[category] || "all"}`} /><span>{category}</span><em>{counts[category]}</em>
          </button>)}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={16} /></div>
            <b>Your inbox, on autopilot.</b>
            <p>Let AI handle the busywork while you focus on meaningful work.</p>
            <button onClick={() => { setChatClosing(false); setChatOpen(true); setChatMinimized(false); }}>Explore AI tools <ArrowUpRight size={14} /></button>
          </div>
          <button className={`nav-item ${showSettings ? "active" : ""}`} onClick={() => setShowSettings(true)} title="Manage workspace preferences"><Settings size={18} /><span>Settings</span></button>
          <button className="nav-item help-nav" onClick={openOnboarding} title="Open the beginner reference guide"><BookOpen size={18} /><span>Help / Reference Guide</span></button>
          <div className="profile-wrap">
            <button className="profile" onClick={() => setProfileOpen(value => !value)} aria-expanded={profileOpen}>
              <Avatar initials={userInitials} /><span><b>{displayName}</b><small>Personal workspace</small></span><MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-btn menu-btn" onClick={() => setSidebar(true)} aria-label="Open navigation"><Menu size={19} /></button>
            <div className="crumb"><button className="crumb-home" onClick={() => changePage("dashboard")}>Workspace</button><ChevronRight size={14} /><b>{pageTitle}</b></div>
          </div>
          <div className="top-actions">
            <div className="search-wrap" ref={searchWrapRef}>
              <div className="searchbox">
                <Search size={17} />
                <input ref={searchRef} value={query} onFocus={() => setSearchOpen(true)} onChange={event => { setQuery(event.target.value); setSearchOpen(true); }} onKeyDown={event => {
                  if (event.key === "Enter" && matchingSearch[0]) navigateSearchResult(matchingSearch[0]);
                  if (event.key === "Escape") { setQuery(""); setSearchOpen(false); }
                }} placeholder="Search emails, clients..." aria-label="Search emails and clients" />
                {query ? <button className="clear-search" onClick={() => { setQuery(""); searchRef.current?.focus(); setSearchOpen(true); }} aria-label="Clear search"><X size={15} /></button> : <kbd>⌘ K</kbd>}
              </div>
              {searchOpen && query.trim() && <div className="search-results dropdown-menu">
                <div className="search-results-head"><span>SEARCH RESULTS</span><small>{matchingSearch.length} found</small></div>
                {matchingSearch.length ? matchingSearch.map(email => <button key={email.id} onClick={() => navigateSearchResult(email)}>
                  <Avatar initials={email.initials} small /><span className="search-result-copy"><b>{email.subject}</b><small>{email.sender} · {email.client}</small></span><ChevronRight size={15} />
                </button>) : <div className="search-no-results">No matching emails. Try a sender, subject, or client.</div>}
              </div>}
            </div>
            <button className="icon-btn notification" onClick={() => setToast("You’re all caught up on notifications.")} aria-label="Notifications"><Bell size={18} /><i /></button>
            <button className="icon-btn theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
            <div className="top-profile-wrap" ref={profileRef}>
              {profileOpen && <div className="profile-menu dropdown-menu">
                <div className="profile-menu-head"><Avatar initials={userInitials} /><div><b>{displayName}</b><small>{authUser.email}</small></div></div>
                <span className="role-pill">Personal workspace</span>
                <button onClick={() => { setShowSettings(true); setProfileOpen(false); }}><Settings size={16} /> Profile settings</button>
                <button onClick={() => { setShowSettings(true); setProfileOpen(false); }}><Activity size={16} /> Preferences</button>
                <button onClick={() => { setProfileOpen(false); signOut(); }}><LogOut size={16} /> Sign out</button>
              </div>}
              <button className="top-avatar" onClick={() => setProfileOpen(value => !value)} aria-label="Open profile menu" aria-expanded={profileOpen}>{userInitials}</button>
            </div>
          </div>
        </header>

        {page === "dashboard" && <section className="content">
          <div className="welcome-row">
            <div><div className="eyebrow"><span className="live-dot" /> {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</div>
              <h1>Your inbox, <span>under control.</span></h1><p className="subheading">Here’s what needs your attention today. Let’s make inbox zero feel easy.</p></div>
            <div className="welcome-actions">
              <button className="outline-btn demo-load-btn" onClick={loadDemoEmails} disabled={demoEmailsLoading}>{demoEmailsLoading ? <span className="button-spinner" /> : <Sparkles size={15} />}{demoEmailsLoading ? "Loading samples..." : "Load Demo Emails"}</button>
              <button className="primary-btn" onClick={() => setShowComposer(true)}><Plus size={17} /> Compose email</button>
            </div>
          </div>
          <div className="metric-grid">
            <div className="metric-card" title="All sample and connected email conversations in this workspace"><div className="metric-top"><span>Total emails</span><div className="metric-icon purple"><Mail size={17} /></div></div><div className="metric-value">{liveEmails.length}</div><small>Across connected inboxes</small><div className="mini-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
            <div className="metric-card" title="Conversations that may need a response from you"><div className="metric-top"><span>Needs your reply</span><div className="metric-icon orange"><Zap size={17} /></div></div><div className="metric-value">{assistantCount}<span className="metric-note">Action needed</span></div><small>AI identified responses to send</small><div className="metric-line orange-line"><i style={{ width: `${liveEmails.length ? assistantCount / liveEmails.length * 100 : 0}%` }} /></div></div>
            <div className="metric-card" title="Messages where a response is expected from a client"><div className="metric-top"><span>Waiting on clients</span><div className="metric-icon blue"><Clock size={17} /></div></div><div className="metric-value">{clientCount}<span className="metric-note">Follow-up queue</span></div><small>Replies expected from clients</small><div className="metric-line blue-line"><i style={{ width: `${liveEmails.length ? clientCount / liveEmails.length * 100 : 0}%` }} /></div></div>
            <div className="metric-card" title="Messages flagged for a closer look"><div className="metric-top"><span>Needs review</span><div className="metric-icon green"><ShieldCheck size={17} /></div></div><div className="metric-value">{reviewCount}<span className="metric-note">Check context</span></div><small>AI flagged for a human check</small><div className="metric-line green-line"><i style={{ width: `${liveEmails.length ? reviewCount / liveEmails.length * 100 : 0}%` }} /></div></div>
          </div>
          <div className="dashboard-grid">
            <div className="panel priority-panel"><div className="panel-heading"><div><h2>Priority queue</h2><p>Emails that need your attention first</p></div><button className="text-btn" onClick={() => changePage("inbox")}>View all <ArrowUpRight size={14} /></button></div>
              <div className="priority-list">{liveEmails.filter(email => email.category === "Assistant to Reply" || email.category === "Needs Review").slice(0, 4).map(email => <button className="priority-row" key={email.id} onClick={() => openEmail(email.id)}>
                <Avatar initials={email.initials} small /><span className="priority-copy"><b>{email.sender}{email.isDemoSample && <span className="sample-inline">SAMPLE</span>}</b><span>{email.subject}</span></span><span className="priority-meta"><span className={`priority-pill ${email.priority.toLowerCase()}`}>{email.priority}</span><small>{email.time}</small></span><ChevronRight size={16} />
              </button>)}{!liveEmails.some(email => email.category === "Assistant to Reply" || email.category === "Needs Review") && <div className="priority-empty">{liveEmails.length ? "No priority emails right now." : "Your inbox is empty. Load demo emails to explore this queue."}</div>}</div>
            </div>
            <div className="panel ai-panel"><div className="ai-heading"><div className="ai-spark"><Sparkles size={18} /></div><div><h2>AI inbox briefing</h2><p>Your smart assistant’s take</p></div><span className="ai-live">DEMO</span></div>
              <div className="briefing-main"><div className="briefing-number">{assistantCount}<span>emails need a reply</span></div><p>{liveEmails.length ? <>There are <b>{assistantCount} conversations</b> waiting for your response, including <b>{liveEmails.filter(email => email.priority === "High" && email.category === "Assistant to Reply").length} high-priority items</b>.</> : <>Your inbox is empty. Load sample emails to see an example briefing.</>}</p></div>
              <div className="briefing-footer"><span><Sparkles size={14} /> Demo inbox insight</span><button onClick={() => { changePage("inbox"); setActive("Assistant to Reply"); }}>Review queue <ArrowUpRight size={14} /></button></div>
            </div>
          </div>
          <div className="panel connected-panel"><div className="panel-heading"><div><h2>Your connected inboxes</h2><p>Bring all your conversations into one calm workspace</p></div><span className="secure-note"><ShieldCheck size={14} /> Secure demo connections</span></div>
            <div className="connection-grid">{["gmail", "outlook"].map(provider => <div className="connection-card" key={provider}><div className={`provider-icon ${provider}`}>{provider === "gmail" ? "M" : "O"}</div><div className="connection-info"><b>{provider === "gmail" ? "Gmail" : "Outlook"}</b><small>{connections[provider] ? "Demo connection active" : `Connect your ${provider === "gmail" ? "Google" : "Microsoft"} inbox`}</small></div>
              {connections[provider] ? <span className="connected-label"><Check size={14} /> Connected</span> : <button className="outline-btn" onClick={() => connect(provider)}>Connect <ArrowUpRight size={13} /></button>}
            </div>)}</div>
          </div>
        </section>}

        {(page === "inbox" || page === "portal") && <section className="content inbox-content">
          <div className="page-title-row"><div><div className="eyebrow">MAIL MANAGEMENT</div><h1>{page === "portal" ? "Client portal" : "Smart inbox"}</h1><p className="subheading">{page === "portal" ? "A focused view of conversations shared with your clients." : "Every conversation, sorted by what needs to happen next."}</p></div><div className="page-title-actions"><button className="outline-btn demo-load-btn" onClick={loadDemoEmails} disabled={demoEmailsLoading}>{demoEmailsLoading ? <span className="button-spinner" /> : <Sparkles size={15} />}{demoEmailsLoading ? "Loading..." : "Load Demo Emails"}</button><button className="primary-btn" onClick={() => setShowComposer(true)}><Plus size={17} /> Compose</button></div></div>
          <div className="inbox-toolbar">
            <div className="tabs">{categories.map(category => <button key={category} className={active === category ? "tab active-tab" : "tab"} onClick={() => { setActive(category); setMobileDetail(false); }}>
              {category === "All mail" ? "All Emails" : category} <span>{counts[category]}</span>
            </button>)}</div>
            <label className="filter-btn"><Filter size={15} /><span>Client</span><select value={clientFilter} onChange={event => setClientFilter(event.target.value)} aria-label="Filter by client"><option>All clients</option>{clients.map(client => <option key={client}>{client}</option>)}</select><ChevronDown size={14} /></label>
          </div>
          <div className={`mail-workspace ${mobileDetail ? "show-detail" : ""}`}>
            <div className="mail-list">
              <div className="mail-list-head"><span>{sortedEmails.length} CONVERSATIONS</span>
                <div className="mail-list-actions" ref={moreRef}>
                  {selectMode && selectedIds.length > 0 && <button onClick={() => setReadState(selectedIds, false)}><CheckCheck size={14} /> Mark selected read</button>}
                  <button className="more-trigger" onClick={() => setMoreOpen(value => !value)} aria-label="More inbox actions" aria-expanded={moreOpen}><MoreHorizontal size={18} /></button>
                  {moreOpen && <div className="more-menu dropdown-menu">
                    <span className="dropdown-label">INBOX ACTIONS</span>
                    <button onClick={() => { setMoreOpen(false); const unreadIds = sortedEmails.filter(email => email.unread).map(email => email.id); unreadIds.length ? setReadState(unreadIds, false) : setToast("All displayed emails are already read."); }}><CheckCheck size={16} /> Mark all as read</button>
                    <button onClick={() => { setMoreOpen(false); refreshInbox(); }}><RefreshCw size={16} /> Refresh inbox</button>
                    <button onClick={() => { setSortOrder("newest"); setMoreOpen(false); setToast("Sorted by newest."); }}><Clock size={16} /> Sort by newest {sortOrder === "newest" && <Check size={14} />}</button>
                    <button onClick={() => { setSortOrder("oldest"); setMoreOpen(false); setToast("Sorted by oldest."); }}><Clock size={16} /> Sort by oldest {sortOrder === "oldest" && <Check size={14} />}</button>
                    <button onClick={() => { setPriorityOnly(value => !value); setMoreOpen(false); setToast(priorityOnly ? "Priority filter cleared." : "Showing high-priority emails."); }}><Zap size={16} /> {priorityOnly ? "Clear priority filter" : "Filter by priority"} {priorityOnly && <Check size={14} />}</button>
                    <button onClick={() => { setSelectMode(value => !value); setSelectedIds([]); setMoreOpen(false); }}><Check size={16} /> {selectMode ? "Exit selection" : "Select emails"}</button>
                  </div>}
                </div>
              </div>
              {sortedEmails.map(email => <div key={email.id} className={`mail-item ${selected === email.id ? "mail-selected" : ""} ${email.unread ? "unread" : ""}`} onClick={() => selectMode ? toggleEmailSelection(email.id, !selectedIds.includes(email.id)) : openEmail(email.id)} role="button" tabIndex={0} onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectMode ? toggleEmailSelection(email.id, !selectedIds.includes(email.id)) : openEmail(email.id); }
              }}>
                {selectMode && <input className="email-checkbox" type="checkbox" checked={selectedIds.includes(email.id)} onClick={event => event.stopPropagation()} onChange={event => toggleEmailSelection(email.id, event.target.checked)} aria-label={`Select email from ${email.sender}`} />}
                <div className="mail-item-top"><Avatar initials={email.initials} small /><span className="sender-line"><b>{email.sender}</b><time>{email.time}</time></span></div>
                <div className="mail-subject">{email.subject}</div><p>{email.preview}</p>
                <div className="mail-item-bottom"><Badge category={email.category} /><span className="mail-client-meta">{email.isDemoSample && <span className="sample-chip">SAMPLE</span>}<span className="client-name">{email.client}</span></span></div>
              </div>)}
              {sortedEmails.length === 0 && (liveEmails.length === 0
                ? <div className="empty-state"><Mail size={24} /><b>Your inbox is empty</b><span>Load clearly marked sample emails to explore MailPilot. Your existing account data will not be overwritten.</span><button className="primary-btn demo-empty-load" onClick={loadDemoEmails} disabled={demoEmailsLoading}>{demoEmailsLoading ? <span className="button-spinner" /> : <Sparkles size={15} />}{demoEmailsLoading ? "Loading samples..." : "Load Demo Emails"}</button></div>
                : <div className="empty-state"><Search size={24} /><b>No matching emails</b><span>Try another search, category, client, or priority.</span><button className="text-btn" onClick={() => { setQuery(""); setClientFilter("All clients"); setPriorityOnly(false); setActive("All mail"); }}>Clear filters</button></div>)}
            </div>

            <div className="email-detail">
              {!current ? <div className="detail-empty"><Mail size={30} /><b>Select an email to read</b><span>Your conversation details will appear here.</span></div> : <>
                <div className="detail-top"><button className="back-mobile" onClick={() => setMobileDetail(false)}><ChevronLeft size={17} /> Inbox</button><div className="detail-actions">
                  <button className="icon-btn" title="Archive email" onClick={() => archiveEmail(current)}><Archive size={17} /></button>
                  <button className="icon-btn" title={current.unread ? "Mark as read" : "Mark as unread"} onClick={() => setReadState([current.id], !current.unread)}>{current.unread ? <CheckCheck size={17} /> : <Mail size={17} />}</button>
                </div></div>
                <div className="detail-subject"><div className="subject-tags"><span className="channel-tag">{current.channel}</span>{current.isDemoSample && <span className="sample-chip">SAMPLE DATA</span>}<span className={`priority-pill ${current.priority.toLowerCase()}`}>{current.priority} priority</span></div><h2>{current.subject}</h2><div className="detail-client"><Folder size={14} />{current.client}<span>·</span>{current.date}</div></div>
                <div className="message-card"><div className="message-head"><Avatar initials={current.initials} /><div><b>{current.sender}</b><small>{current.email}</small></div><time>{current.time}</time></div><div className="message-meta">To: {displayName} <span>·</span> {current.date}</div><div className="message-body">{current.body}</div><div className="message-footer"><button onClick={() => setToast("No attachments in this demo email.")}><Paperclip size={14} /> Attachments</button><span>To: you</span></div></div>
                {current.thread?.length > 0 && <div className="thread-note"><div className="thread-line" /><span>Previous conversation</span><p>{current.thread[0].text}</p></div>}
                <div className="responsibility-box"><div className="responsibility-head"><div><span className="eyebrow">AI RESPONSIBILITY</span><h3>Who should take action?</h3></div><div className="confidence"><Sparkles size={13} /> Suggested</div></div><Badge category={current.category} />
                  <div className="responsibility-select"><label htmlFor="category-select">Change classification</label><select id="category-select" value={current.category} onChange={event => updateCategory(event.target.value)}>{categories.slice(1).map(category => <option key={category}>{category}</option>)}</select></div>
                </div>
                <div className="ai-tools"><div className="ai-tools-title"><Sparkles size={16} /> AI writing assistant <span>DEMO READY</span></div>
                  <div className="ai-tool-buttons"><button onClick={() => aiAction("summary")} disabled={!!busy}><MessageSquareText size={15} />{busy === "summary" ? "Summarizing…" : "Summarize email"}</button><button onClick={() => aiAction("reply")} disabled={!!busy}><MessageCircle size={15} />{busy === "reply" ? "Drafting…" : "Draft a reply"}</button></div>
                  {busy && <div className="inline-loading"><span /> Generating a {busy === "summary" ? "summary" : "reply draft"}…</div>}
                  {summary && <div className="ai-output"><b><Sparkles size={14} /> Email summary <span className="mode-label">{summaryMode === "gemini" ? "AI" : "DEMO"}</span></b><p>{summary}</p></div>}
                  {draft && <div className="ai-output"><b><Sparkles size={14} /> Suggested reply <span className="draft-label">DRAFT ONLY · {draftMode === "gemini" ? "AI" : "LOCAL"}</span></b><textarea value={draft} onChange={event => setDraft(event.target.value)} aria-label="Suggested reply draft" /><div className="draft-actions"><button className="outline-btn" onClick={copyDraft}><Copy size={14} /> Copy draft</button><button className="primary-btn small-primary" onClick={() => openReplyComposer(current, draft)}><Send size={13} /> Use Reply</button></div></div>}
                </div>
                <button className="reply-cta" onClick={() => openReplyComposer(current, draft)}><ArrowDownLeft size={16} /> Reply to {current.sender.split(" ")[0]} <ArrowUpRight size={15} /></button>
              </>}
            </div>
          </div>
        </section>}

        {page === "clients" && <section className="content"><div className="page-title-row"><div><div className="eyebrow">RELATIONSHIP MANAGEMENT</div><h1>Your clients</h1><p className="subheading">Keep every client conversation organized in one place.</p></div><button className="primary-btn" onClick={() => setToast("Client creation isn’t configured in this demo.")}><Plus size={17} /> Add client</button></div>
          <div className="client-grid">{clients.map((client, index) => <div className="client-card" key={client}>          <div className="client-card-top"><div className={`client-logo logo-${index % 4}`}>{client.split(" ").map(part => part[0]).join("").slice(0, 2)}</div><button className="icon-btn" onClick={() => { changePage("inbox"); setClientFilter(client); }} aria-label={`Open ${client} inbox`}><ArrowUpRight size={17} /></button></div>
            <h3>{client}</h3><p>{liveEmails.filter(email => email.client === client).length} conversations in your inbox</p><div className="client-card-bottom"><span><Mail size={14} /> {liveEmails.filter(email => email.client === client && email.category === "Assistant to Reply").length} need reply</span><button onClick={() => { setClientFilter(client); setPage("portal"); setActive("All mail"); setMobileDetail(false); }}>Open portal <ChevronRight size={14} /></button></div>
          </div>)}</div>
        </section>}
      </main>

      {showSettings && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowSettings(false); }}><div className="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-head"><div><span className="eyebrow">PREFERENCES</span><h2 id="settings-title">Workspace settings</h2></div><button className="icon-btn" onClick={() => setShowSettings(false)} aria-label="Close settings"><X size={18} /></button></div>
        <div className="setting-row"><div><b>AI responsibility labels</b><small>Show suggested ownership on every email</small></div><button className={`toggle ${preferences.aiLabels ? "on" : ""}`} role="switch" aria-label="AI responsibility labels" aria-checked={preferences.aiLabels} onClick={() => togglePreference("aiLabels")} /></div>
        <div className="setting-row"><div><b>Priority notifications</b><small>Highlight high-priority conversations</small></div><button className={`toggle ${preferences.priorityNotifications ? "on" : ""}`} role="switch" aria-label="Priority notifications" aria-checked={preferences.priorityNotifications} onClick={() => togglePreference("priorityNotifications")} /></div>
        <div className="setting-row"><div><b>Appearance</b><small>{theme === "dark" ? "Dark mode is on" : "Light mode is on"}</small></div><button className="outline-btn" onClick={toggleTheme}>{theme === "dark" ? <Sun size={14} /> : <Moon size={14} />} Switch to {theme === "dark" ? "light" : "dark"} mode</button></div>
        <div className="setting-row"><div><b>Demo data mode</b><small>Uses sample messages; no real mailbox access</small></div><span className="demo-chip">ACTIVE</span></div>
        <p className="settings-foot">MailPilot AI prototype · Version 1.0.0</p>
      </div></div>}

      {showComposer && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowComposer(false); }}><div className="modal composer-modal" role="dialog" aria-modal="true" aria-labelledby="composer-title">
        <div className="modal-head"><div><span className="eyebrow">NEW MESSAGE</span><h2 id="composer-title">Compose email</h2></div><button className="icon-btn" onClick={() => setShowComposer(false)} aria-label="Close composer"><X size={18} /></button></div>
        <label htmlFor="compose-to">To</label><input id="compose-to" value={composerTo} onChange={event => setComposerTo(event.target.value)} placeholder="name@example.com" type="email" />
        <label htmlFor="compose-subject">Subject</label><input id="compose-subject" value={composerSubject} onChange={event => setComposerSubject(event.target.value)} placeholder="What’s this about?" />
        <label htmlFor="compose-body">Message</label><textarea id="compose-body" className="composer-body" value={composerBody} onChange={event => setComposerBody(event.target.value)} placeholder="Write your message…" />
        <div className="composer-foot"><span><ShieldCheck size={14} /> Demo mode · email will not be sent</span><button className="primary-btn" onClick={saveDraft}><Send size={15} /> Save draft</button></div>
      </div></div>}

      {chatOpen && <section className={`chat-panel ${chatMinimized ? "minimized" : ""} ${chatClosing ? "closing" : ""}`} aria-label="MailPilot AI Assistant">
        <div className="chat-header"><div className="chat-brand"><div className="chat-avatar"><Sparkles size={17} /></div><div><b>MailPilot AI Assistant</b><small><span className="live-dot" /> Inbox-aware assistant</small></div></div>
          <div className="chat-controls"><button className="icon-btn" onClick={() => setChatMinimized(value => !value)} aria-label={chatMinimized ? "Expand chat" : "Minimize chat"}>{chatMinimized ? <ChevronDown size={17} /> : <span className="minimize-icon" />}</button><button className="icon-btn" onClick={closeChat} aria-label="Close chat"><X size={17} /></button></div>
        </div>
        {!chatMinimized && <>
          <div className="chat-messages">
            {!chatMessages.length && <div className="chat-welcome"><div className="welcome-spark"><Sparkles size={19} /></div><h3>Good day, {displayName.split(/\s+/)[0]}.</h3><p>I can help you make sense of your inbox. Ask me about unread, urgent, or pending conversations.</p><span className="chat-demo-note">Responses use your workspace inbox. Real AI is used only when a server API key is configured.</span></div>}
            {chatMessages.map(message => <div key={message.id} className={`chat-message ${message.role === "user" ? "user-message" : "assistant-message"}`}><p>{message.text}</p>{message.reply && <div className="chat-reply-card">
              <div className="chat-reply-heading"><b>Reply draft</b><span>DRAFT ONLY · {message.mode === "gemini" ? "AI" : "LOCAL"}</span></div>
              {message.reply.editing
                ? <textarea value={message.reply.draft} onChange={event => updateChatReply(message.id, { draft: event.target.value })} aria-label="Edit generated reply" />
                : <div className="chat-reply-text">{message.reply.draft}</div>}
              <div className="chat-reply-actions">
                <button onClick={() => updateChatReply(message.id, { editing: !message.reply.editing })}>{message.reply.editing ? "Done editing" : "Edit Reply"}</button>
                <button onClick={() => copyChatReply(message.reply)}><Copy size={13} /> Copy</button>
                <button className="use-reply-btn" onClick={() => openReplyComposer(message.reply.email, message.reply.draft)}><Send size={13} /> Use Reply</button>
              </div>
            </div>}{message.role === "assistant" && <span className={`chat-mode ${message.mode === "gemini" ? "mode-ai" : ""}`}>{message.mode === "gemini" ? "AI RESPONSE" : message.mode === "error" ? "CONNECTION ISSUE" : message.reply ? "LOCAL DRAFT" : "DEMO RESPONSE"}</span>}</div>)}
            {chatBusy && <div className="chat-message assistant-message typing-message"><span /><span /><span /></div>}
            <div ref={chatEndRef} />
          </div>
          {!chatMessages.length && <div className="suggested-prompts"><span>TRY ASKING</span>{suggestions.map(prompt => <button key={prompt} onClick={() => sendChatMessage(prompt)}>{prompt}<ArrowUpRight size={13} /></button>)}</div>}
          <form className="chat-compose" onSubmit={event => { event.preventDefault(); sendChatMessage(); }}>
            <textarea value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendChatMessage(); } }} placeholder="Ask about your inbox…" aria-label="Message the AI assistant" rows={1} />
            <button type="submit" disabled={!chatInput.trim() || chatBusy} aria-label="Send message">{chatBusy ? <span className="button-spinner" /> : <Send size={16} />}</button>
          </form>
          <div className="chat-disclaimer">Demo assistant · no email is sent or changed by chat</div>
        </>}
      </section>}
      {!chatOpen && <button className="chat-launcher" onClick={() => { setChatClosing(false); setChatOpen(true); setChatMinimized(false); }} aria-label="Open MailPilot AI Assistant"><MessageCircle size={21} /><span>Ask MailPilot</span><i /></button>}

      {showOnboarding && <OnboardingGuide
        name={displayName}
        stepIndex={onboardingStep}
        setStepIndex={setOnboardingStep}
        busy={onboardingBusy}
        error={onboardingError}
        onFinish={finishOnboarding}
        onSkip={finishOnboarding}
      />}

      {toast && <div className="toast" role="status"><Check size={17} />{toast}<button onClick={() => setToast("")} aria-label="Dismiss notification"><X size={14} /></button></div>}
    </div>
  );
}

export default App;
