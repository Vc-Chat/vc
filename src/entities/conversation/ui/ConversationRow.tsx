import { localPart } from "@/shared/lib/jid";
import { Avatar } from "@/shared/ui";

type Props = { jid: string; selected: boolean; unread: boolean; onSelect: () => void };

const tone = {
  selected: "bg-accent/15 text-fg",
  unread: "text-fg hover:bg-fg/5",
  idle: "text-secondary hover:bg-fg/5 hover:text-fg",
};

/** A DM in the sidebar list. Unread shows as a bold name plus a dot, not by
 * color alone. */
export function ConversationRow({ jid, selected, unread, onSelect }: Props) {
  const name = localPart(jid);
  return (
    <button
      type="button"
      title={jid}
      aria-current={selected || undefined}
      onClick={onSelect}
      className={`my-0.5 flex w-full animate-row-in cursor-pointer items-center gap-3 rounded-full py-1 pr-3 pl-1 text-left transition duration-150 ease-smooth active:scale-98 ${tone[selected ? "selected" : unread ? "unread" : "idle"]}`}
    >
      <Avatar name={name} />
      <span className={`flex-1 truncate ${unread ? "font-extrabold" : "font-semibold"}`}>{name}</span>
      {unread && (
        <>
          <span className="size-2 shrink-0 animate-pop rounded-full bg-accent" aria-hidden />
          <span className="sr-only">, unread</span>
        </>
      )}
    </button>
  );
}
