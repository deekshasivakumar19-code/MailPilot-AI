import React from "react";
import { ArrowLeft, ArrowRight, Check, Mail, Sparkles } from "lucide-react";

const steps = [
  {
    title: "Welcome to Dashboard",
    description: "Your dashboard is a quick overview of your inbox. The cards show how many messages need attention, and the priority queue helps you decide what to open first.",
    tip: "Select a priority conversation to open its full message."
  },
  {
    title: "Connect Your Mailbox",
    description: "Mailbox buttons currently show a demo connection only. To read real mail, an administrator must configure Gmail or Outlook OAuth, provider credentials, and secure token storage.",
    tip: "Until that setup is complete, you will see sample inbox messages—not mail from your account."
  },
  {
    title: "Explore Email Categories",
    description: "All Emails shows every conversation. Assistant to Reply highlights messages for you; Client to Reply tracks replies you are waiting for; No Reply Needed keeps completed conversations visible; Needs Review marks items that need a closer look.",
    tip: "Choose a category in the sidebar or inbox tabs to narrow the list."
  },
  {
    title: "AI Assistant",
    description: "Open Ask MailPilot to summarize email, find urgent conversations, and draft replies using the selected message. You can edit or copy suggestions before using them.",
    tip: "AI suggestions are drafts only. MailPilot does not send email."
  },
  {
    title: "Search and Filters",
    description: "Use the search box to find a sender, subject, client, or phrase in a message. In the inbox, use the category tabs and client filter to focus on specific conversations.",
    tip: "Press Ctrl+K (or Command+K on Mac) to jump to search."
  },
  {
    title: "Workspace and Settings",
    description: "Use the workspace menu and sidebar to move between the dashboard, inbox, clients, and portal. Open your profile menu for account options; use the sun/moon button or Settings to change the theme.",
    tip: "You can reopen this guide any time with Help / Reference Guide in the sidebar."
  }
];

export default function OnboardingGuide({ name, stepIndex, setStepIndex, busy, error, onFinish, onSkip }) {
  const step = steps[stepIndex];
  const lastStep = stepIndex === steps.length - 1;
  const firstName = name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="modal-backdrop onboarding-backdrop">
      <section className="modal onboarding-modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" aria-describedby="onboarding-description">
        <div className="onboarding-topline"><span className="onboarding-mark"><Sparkles size={17} /></span><span>YOUR MAILPILOT QUICK START</span><button type="button" className="auth-link" onClick={onSkip} disabled={busy}>Skip Guide</button></div>
        <h2 id="onboarding-title">Welcome to MailPilot AI! Let&apos;s get your workspace ready.</h2>
        <p className="onboarding-greeting">Hi {firstName}, this short guide will show you the essentials.</p>
        <div className="onboarding-progress" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>
          <div className="onboarding-progress-track"><i style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} /></div>
          <span>Step {stepIndex + 1} of {steps.length}</span>
        </div>
        <div className="onboarding-step">
          <div className="onboarding-step-icon">{stepIndex === 1 ? <Mail size={21} /> : <Sparkles size={21} />}</div>
          <span className="eyebrow">STEP {stepIndex + 1}</span>
          <h3>{step.title}</h3>
          <p id="onboarding-description">{step.description}</p>
          <div className="onboarding-tip"><b>Helpful tip</b><span>{step.tip}</span></div>
        </div>
        <div className="onboarding-dots" aria-label="Guide steps">
          {steps.map((item, index) => <button key={item.title} type="button" className={index === stepIndex ? "active" : index < stepIndex ? "complete" : ""} onClick={() => setStepIndex(index)} aria-label={`Go to step ${index + 1}`} aria-current={index === stepIndex ? "step" : undefined}>{index < stepIndex ? <Check size={11} /> : null}</button>)}
        </div>
        {error && <div className="auth-message error-message" role="alert">{error}</div>}
        <div className="onboarding-actions">
          <button type="button" className="outline-btn" onClick={() => setStepIndex(value => Math.max(0, value - 1))} disabled={stepIndex === 0 || busy}><ArrowLeft size={15} /> Previous</button>
          {lastStep
            ? <button type="button" className="primary-btn" onClick={onFinish} disabled={busy}>{busy ? "Saving…" : "Finish Setup"} {!busy && <Check size={15} />}</button>
            : <button type="button" className="primary-btn" onClick={() => setStepIndex(value => Math.min(steps.length - 1, value + 1))} disabled={busy}>Next <ArrowRight size={15} /></button>}
        </div>
      </section>
    </div>
  );
}
