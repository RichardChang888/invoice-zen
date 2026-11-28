import { useState } from "react";
import { ArrowRight, Check, FileText, LockKeyhole } from "lucide-react";
import { api, authStore, type User } from "../lib/api";

export default function AuthPage({ onAuthenticated }: { onAuthenticated: (user: User, passwordChangeRequired: boolean) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ fullName: "", companyName: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });
  const chooseMode = (next: "login" | "signup") => { setMode(next); setError(""); };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "signup" && form.password !== form.confirmPassword) { setError("Passwords do not match"); return; }
    try {
      setBusy(true); setError("");
      const response = mode === "login"
        ? await api.login({ email: form.email, password: form.password })
        : await api.signup({ fullName: form.fullName, companyName: form.companyName, email: form.email, password: form.password });
      authStore.setPasswordChangeRequired(response.passwordChangeRequired); onAuthenticated(response.user, response.passwordChangeRequired);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to continue"); }
    finally { setBusy(false); }
  };

  return <div className="auth-page">
    <section className="auth-story"><div className="auth-brand"><span>iz</span>invoicezen</div><div><span className="auth-kicker">INVOICING, WITHOUT THE NOISE</span><h1>Your business deserves<br/>a calmer way to get paid.</h1><p>Keep clients, invoices and cash flow in one focused workspace—private to your company.</p><ul><li><Check/>Professional invoices in minutes</li><li><Check/>A clear view of what’s paid and outstanding</li><li><Check/>Company data kept completely separate</li></ul></div><blockquote>“Less admin. More momentum.”</blockquote></section>
    <section className="auth-form-wrap">
      <div className={`auth-mobile-original auth-form ${mode === "signup" ? "signup" : ""}`}>
        <div className="auth-icon">{mode === "login" ? <LockKeyhole/> : <FileText/>}</div>
        <span className="eyebrow">{mode === "login" ? "WELCOME BACK" : "START YOUR WORKSPACE"}</span>
        <h2>{mode === "login" ? "Sign in to InvoiceZen" : "Create your company account"}</h2>
        <p>{mode === "login" ? "Enter your details to continue." : "Complete your details to create your account."}</p>
        <div className="auth-tabs">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => chooseMode("login")}>Sign in</button>
          <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => chooseMode("signup")}>Create account</button>
        </div>
        <form onSubmit={submit}>
          {mode === "signup" && <div className="form-grid">
            <label>Your name<input required autoComplete="name" value={form.fullName} onChange={e => set("fullName", e.target.value)} placeholder="Jane Smith"/></label>
            <label>Company name<input required value={form.companyName} onChange={e => set("companyName", e.target.value)} placeholder="Acme Studio"/></label>
          </div>}
          <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="you@company.com"/></label>
          <label>Password<input required minLength={mode === "signup" ? 12 : 1} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={e => set("password", e.target.value)} placeholder={mode === "signup" ? "At least 12 characters" : "Your password"}/></label>
          {mode === "signup" && <label>Confirm password<input required minLength={12} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)} placeholder="Repeat your password"/></label>}
          {error && <div className="form-error">{error}</div>}
          <button className="primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create my workspace"}<ArrowRight/></button>
        </form>
        <small>By continuing, you agree to keep your account credentials secure.</small>
      </div>
      <div className="auth-mobile-tabs" aria-label="Choose authentication mode">
        <button type="button" className={mode === "login" ? "active" : ""} onClick={() => chooseMode("login")}>Sign in</button>
        <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => chooseMode("signup")}>Create account</button>
      </div>
      <div className={`auth-swap-card ${mode === "signup" ? "show-signup" : ""}`}>
        <div className="auth-swap-panel auth-signup-panel">
          <form onSubmit={submit} className="auth-swap-content">
            <div className="auth-icon"><FileText/></div><span className="eyebrow">START YOUR WORKSPACE</span>
            <h2>Create your company account</h2><p>Complete your details to create your account.</p>
            <div className="auth-signup-grid">
              <label>Your name<input required autoComplete="name" value={form.fullName} onChange={e => set("fullName", e.target.value)} placeholder="Jane Smith"/></label>
              <label>Company name<input required value={form.companyName} onChange={e => set("companyName", e.target.value)} placeholder="Acme Studio"/></label>
              <label className="full">Email address<input required type="email" autoComplete="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="you@company.com"/></label>
              <label>Password<input required minLength={12} type="password" autoComplete="new-password" value={form.password} onChange={e => set("password", e.target.value)} placeholder="At least 12 characters"/></label>
              <label>Confirm password<input required minLength={12} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)} placeholder="Repeat your password"/></label>
            </div>
            {error && mode === "signup" && <div className="form-error">{error}</div>}
            <button className="primary auth-submit" disabled={busy}>{busy ? "Please wait…" : "Create my workspace"}<ArrowRight/></button>
          </form>
        </div>
        <div className="auth-swap-panel auth-login-panel">
          <form onSubmit={submit} className="auth-swap-content">
            <div className="auth-icon"><LockKeyhole/></div><span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to InvoiceZen</h2><p>Enter your details to continue.</p>
            <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="you@company.com"/></label>
            <label>Password<input required type="password" autoComplete="current-password" value={form.password} onChange={e => set("password", e.target.value)} placeholder="Your password"/></label>
            {error && mode === "login" && <div className="form-error">{error}</div>}
            <button className="primary auth-submit" disabled={busy}>{busy ? "Please wait…" : "Sign in"}<ArrowRight/></button>
            <small>By continuing, you agree to keep your account credentials secure.</small>
          </form>
        </div>
        <div className="auth-swap-overlay-wrap">
          <div className="auth-swap-overlay">
            <div className="auth-overlay-panel auth-overlay-login">
              <span className="auth-overlay-mark">iz</span><h2>Welcome back</h2><p>Already have an account? Sign in and continue managing your business.</p>
              <button type="button" onClick={() => chooseMode("login")}>Sign in</button>
            </div>
            <div className="auth-overlay-panel auth-overlay-signup">
              <span className="auth-overlay-mark">iz</span><h2>New to InvoiceZen?</h2><p>Create a secure company workspace and make invoicing feel effortless.</p>
              <button type="button" onClick={() => chooseMode("signup")}>Create account</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>;
}
