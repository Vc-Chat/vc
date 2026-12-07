import { useState } from "react";

import { conversationStore, MessageList } from "@/entities/conversation";
import { ConversationDetails } from "@/features/manage-conversation";
import { Composer } from "@/features/send-message";
import backIcon from "@/shared/assets/icons/back.svg";
import callIcon from "@/shared/assets/icons/call.svg";
import mutedIcon from "@/shared/assets/icons/muted.svg";
import pinnedIcon from "@/shared/assets/icons/pinned.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import sidebarIcon from "@/shared/assets/icons/sidebar.svg";
import videoIcon from "@/shared/assets/icons/video.svg";
import { Avatar, IconButton, WindowControls } from "@/shared/ui";

/** Icons the app has no feature for yet stay in place, so the layout matches
 * the design; their tooltips say so. */
const ACTIONS = [
  [callIcon, "Calls are not supported yet"],
  [videoIcon, "Video calls are not supported yet"],
  [mutedIcon, "Notification settings are not supported yet"],
  [pinnedIcon, "Pinned messages are not supported yet"],
  [searchIcon, "Message search is not supported yet"],
];

/** 30px header buttons, 36px on phones where fingers need the room. */
const headerButton = "size-[30px] max-wide:size-9";

type Props = {
  /** Phones: the first header button goes back to the list instead of
   * showing or hiding the sidebar. */
  back: boolean;
  onToggleSidebar: () => void;
  inert?: boolean;
  className?: string;
};

/** Header (moves the window and carries its controls), the messages of the
 * conversation on screen, and the composer. */
export function ChatPanel({ back, onToggleSidebar, inert, className = "" }: Props) {
  const conversation = conversationStore.use((s) => (s.current ? s.byJid[s.current] : null));
  const [details, setDetails] = useState(false);
  return (
    <main inert={inert} className={`flex min-w-0 flex-1 flex-col bg-base ${className}`}>
      <header
        data-tauri-drag-region
        className="flex h-[calc(46px+var(--safe-top))] shrink-0 items-center gap-2 bg-rail px-3 pt-[var(--safe-top)] [--icon-size:20px]"
      >
        <IconButton
          icon={back ? backIcon : sidebarIcon}
          title={back ? "Back to conversations" : "Show or hide the conversations"}
          onClick={onToggleSidebar}
          className={headerButton}
        />
        {conversation && (
          <span key={conversation.jid} data-tauri-drag-region title={conversation.name} className="flex min-w-0 animate-fade-up items-center gap-2 [animation-duration:250ms]">
            <Avatar name={conversation.name} small />
            <span className="truncate font-bold">{conversation.name}</span>
          </span>
        )}
        <span data-tauri-drag-region className="flex flex-1 justify-end gap-1.5 max-wide:gap-0.5">
          {ACTIONS.map(([icon, title]) => (
            <IconButton key={icon} icon={icon} title={title} className={headerButton} />
          ))}
          <IconButton
            icon={sidebarIcon}
            title="Conversation details"
            aria-pressed={details}
            disabled={!conversation}
            onClick={() => setDetails(!details)}
            className={`${headerButton} [&>span]:-scale-x-100 ${details ? "bg-fg/8" : ""}`}
          />
        </span>
        <WindowControls className="ml-1" />
      </header>
      {/* Messages and composer, with the details panel beside them (over them on phones). */}
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {conversation ? (
            <MessageList key={conversation.jid} messages={conversation.messages} group={conversation.others.length > 1} />
          ) : (
            <p className="flex flex-1 animate-fade-up items-center justify-center px-6 text-center font-display text-base text-secondary">
              Pick a conversation or start a new one with the + button.
            </p>
          )}
          <Composer />
        </div>
        {conversation && details && (
          <ConversationDetails key={conversation.jid} conversation={conversation} onClose={() => setDetails(false)} />
        )}
      </div>
    </main>
  );
}
