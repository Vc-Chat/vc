import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";

import { sessionStore } from "@/entities/session";
import { reducedMotion } from "@/shared/lib/media";
// The project logo lives with the app icons, in src-tauri/icons.
import logo from "../../../src-tauri/icons/vc.png";

import { logIn, register, type Problem } from "./model";

/** The form's parts rise in one after another when the card appears. */
const stagger = (step: number) => ({ animationDelay: `${120 + step * 60}ms` });

/** Each mode's title, with its Japanese as furigana-style ruby, and copy. */
const modes = {
  login: {
    title: "Welcome back!",
    ruby: "おかえりなさい", // "welcome home"
    subtitle: "We're so excited to see you again!",
    submit: "Log In",
    switchText: "Need an account?",
    switchAction: "Register",
  },
  register: {
    title: "Create an account",
    ruby: "はじめまして", // "nice to meet you"
    subtitle: "Pick a username your friends will find you by.",
    submit: "Continue",
    switchText: "Already have an account?",
    switchAction: "Log in",
  },
};

/** The inputs each mode shows; vc-api's field errors for them go under them. */
const shownFields = { login: ["email", "password"], register: ["email", "name", "username", "password"] };

/** The login card, as on Discord, with a second mode to create an account. */
export function LoginForm() {
  const status = sessionStore.use((s) => s.status);
  const sessionError = sessionStore.use((s) => s.error);
  const [mode, setMode] = useState<keyof typeof modes>("login");
  const [form, setForm] = useState({ email: "", name: "", username: "", password: "" });
  const [problem, setProblem] = useState<Problem | null>(null);
  const card = useRef<HTMLFormElement>(null);
  const busy = status === "connecting" || status === "restoring";
  const copy = modes[mode];
  // A field error for a field this mode doesn't show still has to be seen.
  const unshown = Object.entries(problem?.fields ?? {}).find(([name]) => !shownFields[mode].includes(name))?.[1];
  const error = problem?.form ?? unshown ?? (problem ? null : sessionError);

  // A short shake says "no" without moving focus away from the form.
  const shake = () => {
    if (reducedMotion()) return;
    const x = [0, -8, 7, -5, 3, 0].map((px) => ({ transform: `translateX(${px}px)` }));
    card.current?.animate(x, { duration: 380, easing: "ease-out" });
  };

  useEffect(() => {
    if (status === "online") setForm((f) => ({ ...f, password: "" })); // ready for the next login
    if (sessionError) shake();
  }, [status, sessionError]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const outcome = mode === "login" ? await logIn(form.email, form.password) : await register(form);
    setProblem(outcome);
    if (outcome) shake();
  };

  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setProblem(null);
  };

  /** Props for a field's input: its value, and its error if the server sent one. */
  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value }),
    error: problem?.fields[name],
  });

  return (
    <form
      ref={card}
      onSubmit={submit}
      noValidate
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
        {/* The Japanese rides above the title as ruby, the way furigana gloss
            Japanese text; the pink offset shadow is an anime title card's. */}
        <h1
          key={mode}
          className="animate-fade-up font-display text-[28px] leading-tight [text-shadow:0_3px_0_rgb(var(--accent-rgb)/0.85)]"
          style={stagger(1)}
        >
          <ruby>
            {copy.title}
            <rt className="pb-1 font-sans text-[11px] font-bold tracking-[0.35em] text-accent [text-shadow:none]">{copy.ruby}</rt>
          </ruby>
        </h1>
        <p key={`${mode}-subtitle`} className="animate-fade-up text-muted" style={stagger(2)}>
          {copy.subtitle}
        </p>
      </header>

      <Field label="Email" step={3} type="email" autoComplete="email" inputMode="email" autoFocus {...field("email")} />
      {mode === "register" && (
        <>
          <Field label="Name" step={0} autoComplete="name" {...field("name")} />
          <Field
            label="Username"
            step={0}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="letters, digits, _ or ."
            {...field("username")}
          />
        </>
      )}
      <Field
        label="Password"
        step={4}
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        enterKeyHint="go"
        {...field("password")}
      />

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
        {busy ? "Connecting…" : copy.submit}
      </button>
      <p className="animate-fade-up text-[13px] text-muted" style={stagger(6)}>
        {copy.switchText}{" "}
        <button type="button" onClick={switchMode} className="cursor-pointer font-bold text-accent hover:underline">
          {copy.switchAction}
        </button>
      </p>
    </form>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; step: number; error?: string };

/** Label with a red "required" asterisk above an input, and the server's
 * message for it below. */
function Field({ label, step, error, ...input }: FieldProps) {
  return (
    <label className="flex animate-fade-up flex-col gap-2" style={stagger(step)}>
      <span className="text-[13px] font-bold">
        {label} <span className="text-danger">*</span>
      </span>
      <input className="entry min-h-10 px-4" aria-invalid={Boolean(error)} {...input} />
      {error && <span className="animate-fade-up text-[13px] text-danger">{error}</span>}
    </label>
  );
}
