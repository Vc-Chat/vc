import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { sessionStore } from "@/entities/session";
import { reducedMotion } from "@/shared/lib/media";
// The project logo lives with the app icons, in src-tauri/icons.
import logo from "../../../src-tauri/icons/vc.png";

import { logIn } from "./model";

/** The form's parts rise in one after another when the card appears. */
const stagger = (step: number) => ({ animationDelay: `${120 + step * 60}ms` });

/** The login card, as on Discord: JID and password. */
export function LoginForm() {
  const status = sessionStore.use((s) => s.status);
  const sessionError = sessionStore.use((s) => s.error);
  const [jid, setJid] = useState("");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);
  const card = useRef<HTMLFormElement>(null);
  const busy = status === "connecting";
  const error = invalid ?? sessionError;

  // A short shake says "no" without moving focus away from the form.
  const shake = () => {
    if (reducedMotion()) return;
    const x = [0, -8, 7, -5, 3, 0].map((px) => ({ transform: `translateX(${px}px)` }));
    card.current?.animate(x, { duration: 380, easing: "ease-out" });
  };

  useEffect(() => {
    if (status === "online") setPassword(""); // ready for the next login
    if (sessionError) shake();
  }, [status, sessionError]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = logIn(jid, password);
    setInvalid(problem);
    if (problem) shake();
  };

  return (
    <form
      ref={card}
      onSubmit={submit}
      className="flex w-full max-w-[440px] animate-page-in flex-col gap-4 rounded-2xl border border-fg/8 bg-base p-8 shadow-[0_8px_24px_rgb(0_0_0/0.25)] max-wide:p-6"
    >
      <header className="mb-1 flex flex-col items-center gap-2 text-center">
        <img
          src={logo}
          alt="vc"
          draggable={false}
          className="mb-2 size-20 animate-pop rounded-[22px] shadow-lg shadow-black/25 transition-transform duration-300 ease-spring hover:scale-105 hover:-rotate-3"
          style={{ animationDelay: "80ms" }}
        />
        {/* おかえりなさい ("welcome home") rides above the title as ruby, the
            way furigana gloss Japanese text. */}
        <h1
          className="animate-fade-up font-display text-[28px] leading-tight [text-shadow:0_3px_0_rgb(var(--accent-rgb)/0.85)]"
          style={stagger(1)}
        >
          <ruby>
            Welcome back!
            <rt className="pb-1 font-sans text-[11px] font-bold tracking-[0.35em] text-accent [text-shadow:none]">おかえりなさい</rt>
          </ruby>
        </h1>
        <p className="animate-fade-up text-muted" style={stagger(2)}>
          We're so excited to see you again!
        </p>
      </header>
      <Field label="JID (user@domain)" step={3}>
        <input
          className="entry min-h-10 px-4"
          placeholder="alice@localhost"
          value={jid}
          onChange={(e) => setJid(e.target.value)}
          autoFocus
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          enterKeyHint="next"
        />
      </Field>
      <Field label="Password" step={4}>
        <input
          className="entry min-h-10 px-4"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          enterKeyHint="go"
        />
      </Field>
      {error && (
        <p key={error} role="alert" className="animate-fade-up text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        style={stagger(5)}
        className="mt-2 inline-flex min-h-11 animate-fade-up cursor-pointer items-center justify-center gap-2 rounded-full bg-accent font-bold text-white transition duration-150 ease-smooth hover:brightness-108 active:scale-98 active:brightness-90 disabled:cursor-default disabled:opacity-60"
      >
        {busy && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
        {busy ? "Connecting…" : "Log In"}
      </button>
    </form>
  );
}

/** Label with a red "required" asterisk above an input. */
function Field({ label, step, children }: { label: string; step: number; children: ReactNode }) {
  return (
    <label className="flex animate-fade-up flex-col gap-2" style={stagger(step)}>
      <span className="text-[13px] font-bold text-muted">
        {label} <span className="text-danger">*</span>
      </span>
      {children}
    </label>
  );
}
