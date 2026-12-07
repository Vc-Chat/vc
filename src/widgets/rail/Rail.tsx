import { useState } from "react";

import { sessionStore } from "@/entities/session";
import { logOut } from "@/features/auth";
import { openSearch } from "@/features/start-conversation";
import { ThemeToggle } from "@/features/toggle-theme";
import gridIcon from "@/shared/assets/icons/grid.svg";
import messagesIcon from "@/shared/assets/icons/messages.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import { Avatar, Icon, IconButton } from "@/shared/ui";

/**
 * Search, home (direct messages) and servers on top; theme switch and our
 * avatar at the bottom, where the design has the inbox and the profile.
 * Every item sits on the rail's center line, 40px wide.
 * ponytail: no servers; they need group chat (XEP-0045).
 */
export function Rail() {
  const me = sessionStore.use((s) => s.me);
  const [menu, setMenu] = useState(false);
  const name = me?.name ?? me?.username ?? "";
  return (
    <nav className="relative z-10 flex w-[78px] shrink-0 flex-col items-center gap-2 bg-rail pt-[calc(12px+var(--safe-top))] pb-[calc(12px+var(--safe-bottom))] [--icon-size:24px]">
      <IconButton icon={searchIcon} title="Find or start a conversation" onClick={openSearch} className="size-10" />
      {/* Home, the page on screen: accent on an accent tint, so it stands out
          on the light theme too, where every icon is accent. */}
      <span title="Direct Messages" className="flex size-10 items-center justify-center rounded-full bg-accent/15 text-accent [--icon-size:30px]">
        <Icon src={messagesIcon} />
      </span>
      <span className="h-[3px] w-10 rounded-full bg-base" />
      <IconButton icon={gridIcon} title="Servers are not supported yet" className="size-10" />
      <span className="flex-1" />
      <ThemeToggle className="size-10" />
      {/* Our avatar in a dark ring, with an online dot cut out of the ring;
          it opens a small menu with who we are and the way out. */}
      <div className="relative">
        <button
          type="button"
          title={`${name}\nOnline`}
          aria-label={`${name}, online: account menu`}
          aria-haspopup="menu"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
          className="relative flex cursor-pointer rounded-full bg-sidebar p-2 transition duration-150 ease-smooth active:scale-95"
        >
          <Avatar name={name} />
          <span className="absolute right-2 bottom-2 size-[13px] rounded-full border-2 border-sidebar bg-online" />
        </button>
        {menu && (
          <>
            {/* Any click outside closes it. */}
            <button type="button" aria-hidden tabIndex={-1} onClick={() => setMenu(false)} className="fixed inset-0 cursor-default" />
            <div
              role="menu"
              className="absolute bottom-0 left-[calc(100%+8px)] z-30 w-56 origin-bottom-left animate-pop rounded-xl border border-fg/8 bg-surface p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.3)] [animation-duration:250ms]"
            >
              <div className="px-2.5 py-2">
                <p className="truncate font-bold">{name}</p>
                <p className="truncate text-[13px] text-muted">@{me?.username}</p>
                {me?.email && <p className="truncate text-[13px] text-muted">{me.email}</p>}
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => void logOut()}
                className="w-full cursor-pointer rounded-lg px-2.5 py-2 text-left font-bold text-danger transition-colors hover:bg-danger hover:text-white"
              >
                Log out
              </button>
            </div>
          </>
        )}
      </div>
    </nav>
  );
}
