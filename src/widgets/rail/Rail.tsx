import { useState, type ReactNode } from "react";

import { communityStore, goHome, openCommunity } from "@/entities/community";
import { sessionStore } from "@/entities/session";
import { logOut } from "@/features/auth";
import { CreateJoinDialog } from "@/features/manage-community";
import { openSearch } from "@/features/start-conversation";
import { ThemeToggle } from "@/features/toggle-theme";
import messagesIcon from "@/shared/assets/icons/messages.svg";
import plusIcon from "@/shared/assets/icons/plus.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import { Avatar, Icon, IconButton } from "@/shared/ui";

/**
 * Search, home (direct messages) and our communities on top, with the "+"
 * to create or join one; theme switch and our avatar at the bottom, where
 * the design has the inbox and the profile. Every item sits on the rail's
 * center line, 40px wide; the one on screen gets a pill on the left edge.
 */
export function Rail() {
  const me = sessionStore.use((s) => s.me);
  const [menu, setMenu] = useState(false);
  const [adding, setAdding] = useState(false);
  const communities = communityStore.use((s) => s.list);
  const current = communityStore.use((s) => s.current);
  const name = me?.name ?? me?.username ?? "";
  return (
    <nav className="relative z-10 flex w-[78px] shrink-0 flex-col items-center gap-2 bg-rail pt-[calc(12px+var(--safe-top))] pb-[calc(12px+var(--safe-bottom))] [--icon-size:24px]">
      <IconButton icon={searchIcon} title="Find or start a conversation" onClick={openSearch} className="size-10" />
      {/* Home, the page on screen: accent on an accent tint, so it stands out
          on the light theme too, where every icon is accent. */}
      <RailItem active={current === null}>
        <button
          type="button"
          title="Direct Messages"
          aria-current={current === null || undefined}
          onClick={goHome}
          className={`flex size-10 cursor-pointer items-center justify-center rounded-full text-accent transition-[border-radius,background-color] duration-200 [--icon-size:30px] ${current === null ? "rounded-xl bg-accent/15" : "hover:bg-accent/10"}`}
        >
          <Icon src={messagesIcon} />
        </button>
      </RailItem>
      <span className="h-[3px] w-10 rounded-full bg-base" />
      <nav aria-label="Communities" className="flex flex-col items-center gap-2 overflow-y-auto">
        {communities.map((c) => (
          <RailItem key={c.id} active={current === c.id}>
            <button
              type="button"
              title={c.name}
              aria-current={current === c.id || undefined}
              onClick={() => void openCommunity(c.id)}
              className={`flex size-10 animate-pop cursor-pointer items-center justify-center font-display text-[13px] transition-[border-radius,background-color,color] duration-200 ${current === c.id ? "rounded-xl bg-accent text-white" : "rounded-full bg-sidebar text-fg hover:rounded-xl hover:bg-accent/80 hover:text-white"}`}
            >
              {initials(c.name)}
            </button>
          </RailItem>
        ))}
        <IconButton icon={plusIcon} title="Add a community" onClick={() => setAdding(true)} className="size-10 text-online hover:bg-online/15" />
      </nav>
      {adding && <CreateJoinDialog onClose={() => setAdding(false)} />}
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

/** Up to two letters standing for a community: "Estúdio Kyoto" → "EK". */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0]?.toUpperCase())
    .join("");

/** A rail item with the pill on the left edge that marks the one on screen. */
function RailItem({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div className="relative flex w-full justify-center">
      <span
        aria-hidden
        className={`absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-fg transition-[height] duration-200 ${active ? "h-8" : "h-0"}`}
      />
      {children}
    </div>
  );
}
