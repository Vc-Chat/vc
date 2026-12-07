import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { sessionStore } from "@/entities/session";

import { logIn } from "./model";
import "./LoginForm.css";

/** The login card, as on Discord: JID and password. */
export function LoginForm() {
  const status = sessionStore.use((s) => s.status);
  const sessionError = sessionStore.use((s) => s.error);
  const [jid, setJid] = useState("");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);
  const busy = status === "connecting";
  const error = invalid ?? sessionError;

  // Cleared after a successful login, ready for the next one.
  useEffect(() => {
    if (status === "online") setPassword("");
  }, [status]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setInvalid(logIn(jid, password));
  };

  return (
    <form className="card" onSubmit={submit}>
      <header>
        <span className="logo">vc</span>
        <h1 className="title">Welcome back!</h1>
        <p className="subtitle">We're so excited to see you again!</p>
      </header>
      <Field label="JID (user@domain)">
        <input className="entry" placeholder="alice@localhost" value={jid} onChange={(e) => setJid(e.target.value)} autoFocus />
      </Field>
      <Field label="Password">
        <input className="entry" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <p className="error-text">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Connecting…" : "Log In"}
      </button>
    </form>
  );
}

/** Label with a red "required" asterisk above an input. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">
        {label} <span className="required">*</span>
      </span>
      {children}
    </label>
  );
}
