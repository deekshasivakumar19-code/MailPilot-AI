import React, { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, Send, UserRound } from "lucide-react";

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export default function AuthScreens({ mode, setMode, loading, error, notice, onSignIn, onRegister, onForgotPassword }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [validationError, setValidationError] = useState("");
  const registering = mode === "register";

  const submit = async event => {
    event.preventDefault();
    setValidationError("");
    if (!validEmail(email)) {
      setValidationError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setValidationError("Enter your password.");
      return;
    }
    if (registering) {
      if (name.trim().length < 2) {
        setValidationError("Enter your full name.");
        return;
      }
      if (password.length < 8 || new TextEncoder().encode(password).length > 72) {
        setValidationError("Use a password with at least 8 characters.");
        return;
      }
      if (password !== confirmation) {
        setValidationError("Your passwords do not match.");
        return;
      }
      if (!termsAccepted) {
        setValidationError("Accept the Terms and Conditions to continue.");
        return;
      }
      const created = await onRegister({ name: name.trim(), email: email.trim(), password, termsAccepted });
      if (created) {
        setPassword("");
        setConfirmation("");
      }
      return;
    }
    await onSignIn({ email: email.trim(), password, rememberMe });
  };

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="auth-brand"><div className="brand-mark"><Send size={18} /></div><div><b>mailpilot<span>.ai</span></b><small>INBOX COMMAND CENTER</small></div></div>
        <div className="auth-brand-copy">
          <span className="auth-eyebrow">A calmer way to work</span>
          <h1>Your inbox,<br /><span>under control.</span></h1>
          <p>Bring every conversation into focus with thoughtful tools for your day.</p>
        </div>
        <div className="auth-brand-foot"><span>Secure workspace</span><span>·</span><span>Replies stay drafts until you send them</span></div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><div className="brand-mark"><Send size={18} /></div><b>mailpilot<span>.ai</span></b></div>
          <span className="auth-eyebrow">{registering ? "START YOUR WORKSPACE" : "WELCOME BACK"}</span>
          <h2>{registering ? "Create your account" : "Sign in to MailPilot"}</h2>
          <p className="auth-subtitle">{registering ? "Set up your personal workspace in a few steps." : "Pick up right where you left off."}</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            {registering && <>
              <label htmlFor="auth-name">Full name</label>
              <div className="auth-input-wrap"><UserRound size={17} /><input id="auth-name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} placeholder="Your name" maxLength={80} required /></div>
            </>}
            <label htmlFor="auth-email">Email address</label>
            <div className="auth-input-wrap"><Mail size={17} /><input id="auth-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" maxLength={254} required /></div>
            <label htmlFor="auth-password">Password</label>
            <div className="auth-input-wrap"><LockKeyhole size={17} /><input id="auth-password" type={showPassword ? "text" : "password"} autoComplete={registering ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} placeholder={registering ? "At least 8 characters" : "Enter your password"} maxLength={72} required /><button className="auth-password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            {registering && <>
              <label htmlFor="auth-confirm-password">Confirm password</label>
              <div className="auth-input-wrap"><LockKeyhole size={17} /><input id="auth-confirm-password" type={showConfirmation ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} placeholder="Enter your password again" maxLength={72} required /><button className="auth-password-toggle" type="button" onClick={() => setShowConfirmation(value => !value)} aria-label={showConfirmation ? "Hide confirmation password" : "Show confirmation password"}>{showConfirmation ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </>}
            {!registering && <div className="auth-options"><label className="auth-checkbox"><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} /> Remember me</label><button className="auth-link" type="button" onClick={onForgotPassword}>Forgot password?</button></div>}
            {registering && <label className="auth-checkbox auth-terms"><input type="checkbox" checked={termsAccepted} onChange={event => setTermsAccepted(event.target.checked)} /> I agree to the Terms and Conditions.</label>}
            {(validationError || error) && <div className="auth-message error-message" role="alert">{validationError || error}</div>}
            {notice && <div className="auth-message success-message" role="status">{notice}</div>}
            <button className="primary-btn auth-submit" type="submit" disabled={loading}>{loading ? <span className="button-spinner" /> : null}{loading ? (registering ? "Creating account…" : "Signing in…") : (registering ? "Create Account" : "Sign In")}</button>
          </form>
          <p className="auth-switch">{registering ? "Already have an account?" : "New to MailPilot AI?"} <button type="button" className="auth-link" onClick={() => { setValidationError(""); setMode(registering ? "signin" : "register"); }}>{registering ? "Sign In" : "Create Account"}</button></p>
          <p className="auth-security-note"><LockKeyhole size={13} /> Your password is securely hashed before it is stored.</p>
        </div>
      </section>
    </main>
  );
}
