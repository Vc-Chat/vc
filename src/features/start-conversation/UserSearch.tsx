import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import searchIcon from "@/shared/assets/icons/search.svg";
import { Icon } from "@/shared/ui";

import { searchStore, startConversation } from "./model";

/** Type someone's username and press Enter to open (or start) your
 * conversation with them. Escape clears and hides it. It slides open like
 * GTK's Revealer: the grid row grows from 0 to its content. */
export function UserSearch() {
  const open = searchStore.use((s) => s.open);
  const focusRequests = searchStore.use((s) => s.focusRequests);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusRequests) input.current?.focus();
  }, [focusRequests]);

  const close = () => {
    setText("");
    setProblem(null);
    searchStore.set({ open: false });
  };

  const onKeyDown = async (event: KeyboardEvent) => {
    if (event.key === "Escape") return close();
    if (event.key !== "Enter" || busy) return;
    setBusy(true);
    const outcome = await startConversation(text);
    setBusy(false);
    if (outcome) setProblem(outcome);
    else close();
  };

  return (
    <div
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-smooth ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
    >
      <div className="overflow-hidden px-3 pb-2">
        <label title="Type someone's username and press Enter" className="entry flex min-h-9 items-center gap-2 px-3">
          {busy ? (
            <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-icon/40 border-t-icon" aria-hidden />
          ) : (
            <Icon src={searchIcon} className="text-icon" />
          )}
          <input
            ref={input}
            type="search"
            placeholder="Find someone by username"
            value={text}
            aria-invalid={Boolean(problem)}
            aria-describedby="user-search-problem"
            onChange={(e) => {
              setText(e.target.value);
              setProblem(null);
            }}
            onKeyDown={onKeyDown}
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            className="flex-1"
          />
        </label>
        {problem && (
          <p id="user-search-problem" role="alert" className="mt-1.5 animate-fade-up px-3 text-[13px] text-danger">
            {problem}
          </p>
        )}
      </div>
    </div>
  );
}
