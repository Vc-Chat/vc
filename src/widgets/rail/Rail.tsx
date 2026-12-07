import { sessionStore } from "@/entities/session";
import { openSearch } from "@/features/start-conversation";
import { ThemeToggle } from "@/features/toggle-theme";
import gridIcon from "@/shared/assets/icons/grid.svg";
import messagesIcon from "@/shared/assets/icons/messages.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import { localPart } from "@/shared/lib/jid";
import { Avatar, Icon, IconButton } from "@/shared/ui";

import "./Rail.css";

/**
 * Search, home (direct messages) and servers on top; theme switch and our
 * avatar at the bottom, where the design has the inbox and the profile.
 * ponytail: no servers; they need group chat (XEP-0045).
 */
export function Rail() {
  const me = sessionStore.use((s) => s.me) ?? "";
  return (
    <nav className="rail">
      <IconButton icon={searchIcon} title="Find or start a conversation" onClick={openSearch} />
      <span className="rail-home" title="Direct Messages">
        <Icon src={messagesIcon} />
      </span>
      <span className="rail-divider" />
      <IconButton icon={gridIcon} title="Servers are not supported yet" />
      <span className="rail-spacer" />
      <ThemeToggle />
      <span className="profile" title={`${me}\nOnline`}>
        <Avatar name={localPart(me)} />
        <span className="status-dot" />
      </span>
    </nav>
  );
}
