import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { openConversation } from "@/entities/conversation";
import searchIcon from "@/shared/assets/icons/search.svg";
import { bareJid, parseJid } from "@/shared/lib/jid";
import { Icon } from "@/shared/ui";

import { searchStore } from "./model";

/** Type a contact's JID and press Enter to open (or start) the DM. Escape
 * clears and hides it. It slides open like GTK's Revealer: the grid row grows
 * from 0 to its content. */
export function JidSearch() {
  const open = searchStore.use((s) => s.open);
  const focusRequests = searchStore.use((s) => s.focusRequests);
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusRequests) input.current?.focus();
  }, [focusRequests]);

  const close = () => {
    setText("");
    setInvalid(false);
    searchStore.set({ open: false });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") return close();
    if (event.key !== "Enter") return;
    const jid = parseJid(text.trim());
    if (!jid?.local) return setInvalid(true);
    openConversation(bareJid(jid));
    close();
  };

  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-smooth ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
    >
      <div className="overflow-hidden">
        <label title="Type a JID (user@domain) and press Enter" className="entry mx-3 mb-2 flex min-h-9 items-center gap-2 px-3">
          <Icon src={searchIcon} className="text-icon" />
          <input
            ref={input}
            type="search"
            placeholder="Type a JID (user@domain)"
            value={text}
            aria-invalid={invalid}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            autoCapitalize="none"
            spellCheck={false}
            inputMode="email"
            enterKeyHint="go"
            className="flex-1"
          />
        </label>
      </div>
    </div>
  );
}
