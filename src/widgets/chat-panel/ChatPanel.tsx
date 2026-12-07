import { conversationStore, MessageList } from "@/entities/conversation";
import { Composer } from "@/features/send-message";
import callIcon from "@/shared/assets/icons/call.svg";
import mutedIcon from "@/shared/assets/icons/muted.svg";
import pinnedIcon from "@/shared/assets/icons/pinned.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import sidebarIcon from "@/shared/assets/icons/sidebar.svg";
import videoIcon from "@/shared/assets/icons/video.svg";
import { localPart } from "@/shared/lib/jid";
import { Avatar, IconButton, WindowControls } from "@/shared/ui";

import "./ChatPanel.css";

/** Icons the app has no feature for yet stay in place, so the layout matches
 * the design; their tooltips say so. */
const ACTIONS = [
  [callIcon, "Calls are not supported yet"],
  [videoIcon, "Video calls are not supported yet"],
  [mutedIcon, "Notification settings are not supported yet"],
  [pinnedIcon, "Pinned messages are not supported yet"],
  [searchIcon, "Message search is not supported yet"],
];

/** Header (moves the window and carries its controls), the messages of the
 * conversation on screen, and the composer. */
export function ChatPanel({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const conversation = conversationStore.use((s) => (s.current ? s.byJid[s.current] : null));
  const name = conversation && localPart(conversation.jid);
  return (
    <main className="chat-panel">
      <header className="chat-header" data-tauri-drag-region>
        <IconButton icon={sidebarIcon} title="Show or hide the conversations" onClick={onToggleSidebar} />
        {conversation && (
          <span className="peer" title={conversation.jid} data-tauri-drag-region>
            <Avatar name={name!} />
            <span className="chat-title">{name}</span>
          </span>
        )}
        <span className="actions" data-tauri-drag-region>
          {ACTIONS.map(([icon, title]) => (
            <IconButton key={icon} icon={icon} title={title} />
          ))}
          <IconButton className="flipped" icon={sidebarIcon} title="The profile panel is not supported yet" />
        </span>
        <WindowControls />
      </header>
      {conversation ? (
        <MessageList key={conversation.jid} messages={conversation.messages} />
      ) : (
        <p className="empty">Pick a conversation or start a new one with the + button.</p>
      )}
      <Composer />
    </main>
  );
}
