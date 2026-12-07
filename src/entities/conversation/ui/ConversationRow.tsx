import { localPart } from "@/shared/lib/jid";
import { Avatar } from "@/shared/ui";

import "./conversation.css";

type Props = { jid: string; selected: boolean; unread: boolean; onSelect: () => void };

/** A DM in the sidebar list. */
export function ConversationRow({ jid, selected, unread, onSelect }: Props) {
  const name = localPart(jid);
  return (
    <button
      type="button"
      className={`dm-row${selected ? " selected" : ""}${unread ? " unread" : ""}`}
      title={jid}
      onClick={onSelect}
    >
      <Avatar name={name} />
      <span className="dm-name">{name}</span>
    </button>
  );
}
