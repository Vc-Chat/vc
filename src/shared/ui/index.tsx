/**
 * Shared UI kit: icons, buttons, avatars and the window controls.
 *
 * Icons are the Figma design's SVGs used as CSS masks, so they take the
 * current text color (`--icon`) like GTK's symbolic icons did.
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { ButtonHTMLAttributes } from "react";

import closeIcon from "@/shared/assets/icons/close.svg";
import minimizeIcon from "@/shared/assets/icons/minimize.svg";
import "./ui.css";

export function Icon({ src, className = "" }: { src: string; className?: string }) {
  const mask = `url("${src}") center / contain no-repeat`;
  return <span className={`icon ${className}`} style={{ mask, WebkitMask: mask }} aria-hidden />;
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: string;
  /** Tooltip, also the accessible name. */
  title: string;
  /** `round`: outlined, as next to the "Newest" pill; `flat` otherwise. */
  variant?: "flat" | "round";
};

export function IconButton({ icon, title, variant = "flat", className = "", ...props }: IconButtonProps) {
  return (
    <button type="button" className={`icon-button ${variant} ${className}`} title={title} aria-label={title} {...props}>
      <Icon src={icon} />
    </button>
  );
}

/** Round avatar with the name's first letter (Discord-like placeholder). */
export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  return <span className={`avatar ${className}`}>{[...name][0]?.toUpperCase()}</span>;
}

/** Minimize and close: the window has no title bar, so the screens carry them. */
export function WindowControls({ className = "" }: { className?: string }) {
  return (
    <div className={`window-controls ${className}`}>
      <IconButton icon={minimizeIcon} title="Minimize" onClick={() => getCurrentWindow().minimize()} />
      <IconButton icon={closeIcon} title="Close" onClick={() => getCurrentWindow().close()} />
    </div>
  );
}
