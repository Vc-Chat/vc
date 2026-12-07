import { ConversationRow, conversationStore, openConversation } from "@/entities/conversation";
import { JidSearch, openSearch } from "@/features/start-conversation";
import plusIcon from "@/shared/assets/icons/plus.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import sortIcon from "@/shared/assets/icons/sort.svg";
import { Icon, IconButton } from "@/shared/ui";

import "./Sidebar.css";

/**
 * Tab bar, the "Newest" pill with search and new-chat buttons, the JID
 * search they reveal, and the conversation list.
 * ponytail: "Friends" is only drawn; it needs a roster (contact list).
 */
export function Sidebar({ visible }: { visible: boolean }) {
  const { order, byJid, current } = conversationStore.use((s) => s);
  return (
    <aside className="sidebar" hidden={!visible}>
      {/* The tab bar moves the window, like the chat header. */}
      <div className="tabs" data-tauri-drag-region>
        <span className="tab active" title="Direct messages" data-tauri-drag-region>
          Messages
        </span>
        <span className="tab" title="Friends are not supported yet" data-tauri-drag-region>
          Friends
        </span>
      </div>
      <div className="sidebar-tools">
        <span className="pill" title="Newest conversations first">
          <Icon src={sortIcon} />
          Newest
        </span>
        <IconButton variant="round" icon={searchIcon} title="Find a conversation" onClick={openSearch} />
        <IconButton variant="round" icon={plusIcon} title="Start a conversation" onClick={openSearch} />
      </div>
      <JidSearch />
      <div className="conversations">
        {order.map((jid) => (
          <ConversationRow
            key={jid}
            jid={jid}
            selected={jid === current}
            unread={byJid[jid].unread}
            onSelect={() => openConversation(jid)}
          />
        ))}
      </div>
    </aside>
  );
}
