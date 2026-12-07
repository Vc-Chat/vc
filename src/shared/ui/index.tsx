/**
 * Shared UI kit: icons, buttons, avatars and the window controls.
 *
 * Icons are the Figma design's SVGs used as CSS masks, so they take the
 * current text color (`text-icon`) like GTK's symbolic icons did. Their size
 * comes from `--icon-size` (16px by default), set by whatever contains them.
 */
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { ButtonHTMLAttributes } from "react";

import closeIcon from "@/shared/assets/icons/close.svg";
import minimizeIcon from "@/shared/assets/icons/minimize.svg";

export function Icon({ src, className = "" }: { src: string; className?: string }) {
  const mask = `url("${src}") center / contain no-repeat`;
  return (
    <span
      className={`inline-block size-[var(--icon-size,16px)] shrink-0 bg-current ${className}`}
      style={{ mask, WebkitMask: mask }}
      aria-hidden
    />
  );
}

/** Each variant owns its colors, so callers only add size and placement. */
const variants = {
  /** Rail and header. */
  flat: "border-transparent text-icon hover:bg-fg/8",
  /** Outlined, next to the "Newest" pill. */
  round: "border-fg/6 bg-fg/3 text-icon hover:bg-fg/8",
  /** Adwaita-like window buttons: a faint disc behind the icon. */
  window: "border-transparent bg-fg/10 text-icon hover:bg-fg/20",
  /** Close turns red on hover, as on most desktops. */
  close: "border-transparent bg-fg/10 text-icon hover:bg-danger hover:text-white",
};

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: string;
  /** Tooltip, also the accessible name. */
  title: string;
  variant?: keyof typeof variants;
};

export function IconButton({ icon, title, variant = "flat", className = "", ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border transition duration-150 ease-smooth active:scale-92 disabled:cursor-default ${variants[variant]} ${className}`}
      {...props}
    >
      <Icon src={icon} />
    </button>
  );
}

/** Round avatar with the name's first letter (Discord-like placeholder).
 * Decorative: the name is always written next to it or in a label. */
export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white ${small ? "size-6 text-[11px]" : "size-[35px]"}`}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

/** On/off switch (a button with role="switch"); `label` names it for screen readers. */
export function Switch({ checked, onChange, label, disabled = false }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-default disabled:opacity-50 ${checked ? "bg-accent" : "bg-fg/20"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-spring ${checked ? "translate-x-4" : ""}`}
      />
    </button>
  );
}

/** Desktop app only: phones have no windows to minimize or close, and in a
 * browser tab the buttons could do nothing. */
const desktopApp = isTauri() && !/android|iphone|ipad/i.test(navigator.userAgent);

/** Minimize and close: the window has no title bar, so the screens carry them. */
export function WindowControls({ className = "" }: { className?: string }) {
  if (!desktopApp) return null;
  const window = getCurrentWindow();
  return (
    <div className={`flex gap-2 [--icon-size:16px] ${className}`}>
      <IconButton variant="window" className="size-6" icon={minimizeIcon} title="Minimize" onClick={() => window.minimize()} />
      <IconButton variant="close" className="size-6" icon={closeIcon} title="Close" onClick={() => window.close()} />
    </div>
  );
}

export { Dialog } from "./Dialog";
