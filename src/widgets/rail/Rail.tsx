import { sessionStore } from "@/entities/session";
import { openSearch } from "@/features/start-conversation";
import { ThemeToggle } from "@/features/toggle-theme";
import gridIcon from "@/shared/assets/icons/grid.svg";
import messagesIcon from "@/shared/assets/icons/messages.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import { localPart } from "@/shared/lib/jid";
import { Avatar, Icon, IconButton } from "@/shared/ui";

/**
 * Search, home (direct messages) and servers on top; theme switch and our
 * avatar at the bottom, where the design has the inbox and the profile.
 * Every item sits on the rail's center line, 40px wide.
 * ponytail: no servers; they need group chat (XEP-0045).
 */
export function Rail() {
  const me = sessionStore.use((s) => s.me) ?? "";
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
      {/* Our avatar in a dark ring, with an online dot cut out of the ring. */}
      <span title={`${me}\nOnline`} aria-label={`${me}, online`} className="relative flex rounded-full bg-sidebar p-2">
        <Avatar name={localPart(me)} />
        <span className="absolute right-2 bottom-2 size-[13px] rounded-full border-2 border-sidebar bg-online" />
      </span>
    </nav>
  );
}
