import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { openConversation } from "@/entities/conversation";
import searchIcon from "@/shared/assets/icons/search.svg";
import { bareJid, parseJid } from "@/shared/lib/jid";
import { Icon } from "@/shared/ui";

import { searchStore } from "./model";
import "./JidSearch.css";

/** Type a contact's JID and press Enter to open (or start) the DM. Escape
 * clears and hides it. */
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
    searchStore.set({ open: false });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") return close();
    if (event.key !== "Enter") return;
    const jid = parseJid(text.trim());
    setInvalid(!jid?.local);
    if (jid?.local) {
      openConversation(bareJid(jid));
      close();
    }
  };

  return (
    <div className={`search-reveal${open ? " open" : ""}`} inert={!open}>
      <div>
        <label className={`entry search${invalid ? " error" : ""}`} title="Type a JID (user@domain) and press Enter">
          <Icon src={searchIcon} />
          <input
            ref={input}
            type="search"
            placeholder="Type a JID (user@domain)"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </label>
      </div>
    </div>
  );
}
