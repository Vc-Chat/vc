import type { MouseEvent } from "react";
import { flushSync } from "react-dom";

import moonIcon from "@/shared/assets/icons/moon.svg";
import sunIcon from "@/shared/assets/icons/sun.svg";
import { reducedMotion } from "@/shared/lib/media";
import { createStore } from "@/shared/lib/store";
import { IconButton } from "@/shared/ui";

// Starts dark, Discord's default (index.html sets data-theme="dark").
// ponytail: does not follow the OS light/dark setting, like the GTK client.
const themeStore = createStore({ dark: true });

/** Switches the theme; the new one spreads in a circle from the button
 * (view transition, see app/styles.css), or flips at once without support
 * or with Reduce Motion on. */
function toggleTheme(event: MouseEvent<HTMLButtonElement>) {
  const apply = () =>
    flushSync(() => {
      const dark = !themeStore.get().dark;
      themeStore.set({ dark });
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    });
  if (!document.startViewTransition || reducedMotion()) return apply();

  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const root = document.documentElement.style;
  root.setProperty("--reveal-x", `${x}px`);
  root.setProperty("--reveal-y", `${y}px`);
  root.setProperty("--reveal-r", `${radius}px`);
  document.startViewTransition(apply);
}

/** Light/dark switch; the icon shows the theme it switches *to*. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = themeStore.use((s) => s.dark);
  return (
    <IconButton icon={dark ? sunIcon : moonIcon} title="Toggle light/dark theme" onClick={toggleTheme} className={className} />
  );
}
