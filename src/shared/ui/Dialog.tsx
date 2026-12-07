import type { ReactNode } from "react";

import closeIcon from "@/shared/assets/icons/close.svg";

import { IconButton } from "./index";

/** A modal on the native <dialog>: focus stays inside, Escape and the
 * backdrop close it. Rendered only while open. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto w-[calc(100%-32px)] animate-pop rounded-2xl border border-fg/8 bg-base p-0 text-fg shadow-[0_16px_48px_rgb(0_0_0/0.4)] backdrop:bg-black/50 [animation-duration:250ms] ${wide ? "max-w-[640px]" : "max-w-[440px]"}`}
    >
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="font-display text-lg">{title}</h2>
        <IconButton icon={closeIcon} title="Close" onClick={onClose} className="size-8 [--icon-size:16px]" />
      </div>
      <div className="px-5 pt-2 pb-5">{children}</div>
    </dialog>
  );
}
