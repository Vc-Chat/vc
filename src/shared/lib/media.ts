import { useSyncExternalStore } from "react";

/** Phone-sized width: one pane at a time (list or chat). Same value as the
 * `wide` breakpoint in app/styles.css (`max-wide:` utilities). */
const compact = matchMedia("(width < 720px)");

export const useCompact = () =>
  useSyncExternalStore(
    (onChange) => {
      compact.addEventListener("change", onChange);
      return () => compact.removeEventListener("change", onChange);
    },
    () => compact.matches,
  );

/** CSS animations obey the reduced-motion rule in app/styles.css; this is for
 * the ones started from script (Web Animations, view transitions). */
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
