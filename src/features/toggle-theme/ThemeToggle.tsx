import moonIcon from "@/shared/assets/icons/moon.svg";
import sunIcon from "@/shared/assets/icons/sun.svg";
import { createStore } from "@/shared/lib/store";
import { IconButton } from "@/shared/ui";

// Starts dark, Discord's default (index.html sets data-theme="dark").
// ponytail: does not follow the OS light/dark setting, like the GTK client.
const themeStore = createStore({ dark: true });

function toggleTheme() {
  const dark = !themeStore.get().dark;
  themeStore.set({ dark });
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/** Light/dark switch; the icon shows the theme it switches *to*. */
export function ThemeToggle() {
  const dark = themeStore.use((s) => s.dark);
  return <IconButton icon={dark ? sunIcon : moonIcon} title="Toggle light/dark theme" onClick={toggleTheme} />;
}
