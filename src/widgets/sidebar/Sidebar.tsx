import { ConversationRow, conversationStore, openConversation } from "@/entities/conversation";
import { JidSearch, openSearch } from "@/features/start-conversation";
import plusIcon from "@/shared/assets/icons/plus.svg";
import searchIcon from "@/shared/assets/icons/search.svg";
import sortIcon from "@/shared/assets/icons/sort.svg";
import { Icon, IconButton } from "@/shared/ui";

/**
 * Tab bar, the "Newest" pill with search and new-chat buttons, the JID
 * search they reveal, and the conversation list. `collapsed` slides it away
 * behind the rail.
 * ponytail: "Friends" is only drawn; it needs a roster (contact list).
 */
export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const { order, byJid, current } = conversationStore.use((s) => s);
  return (
    <aside
      inert={collapsed}
      className={`flex w-[263px] shrink-0 flex-col bg-sidebar transition-[margin] duration-300 ease-smooth max-wide:w-auto max-wide:flex-1 ${collapsed ? "-ml-[263px]" : ""}`}
    >
      {/* The tab bar moves the window, like the chat header. */}
      <div
        data-tauri-drag-region
        className="relative z-[1] grid h-[calc(46px+var(--safe-top))] shrink-0 grid-cols-2 gap-2 bg-base px-3 pt-[calc(6px+var(--safe-top))] pb-1.5 shadow-[0_2px_1px_rgb(0_0_0/0.25)]"
      >
        <span data-tauri-drag-region title="Direct messages" className="flex items-center justify-center rounded-md bg-fg/10 font-semibold text-fg">
          Messages
        </span>
        <span data-tauri-drag-region title="Friends are not supported yet" className="flex items-center justify-center rounded-md font-semibold text-secondary">
          Friends
        </span>
      </div>
      <div className="flex shrink-0 gap-1.5 px-3 py-2.5">
        <span
          title="Newest conversations first"
          className="flex min-h-[38px] flex-1 items-center gap-1.5 rounded-full border border-fg/6 bg-fg/3 px-3 text-[13px] font-semibold text-secondary [--icon-size:20px]"
        >
          <Icon src={sortIcon} className="text-icon" />
          Newest
        </span>
        <IconButton variant="round" icon={searchIcon} title="Find a conversation" onClick={openSearch} className="size-[38px] [--icon-size:24px]" />
        <IconButton variant="round" icon={plusIcon} title="Start a conversation" onClick={openSearch} className="size-[38px] [--icon-size:24px]" />
      </div>
      <JidSearch />
      <div className="flex-1 overflow-y-auto px-3 pb-[calc(8px+var(--safe-bottom))]">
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
