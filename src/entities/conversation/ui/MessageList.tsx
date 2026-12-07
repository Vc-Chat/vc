import { Fragment, useEffect, useRef } from "react";

import type { Message } from "../model";

/** "November 17, 2026" and "09:05", always in English, whatever the system locale. */
const day = (at: Date) => at.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const time = (at: Date) => at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** iMessage-style bubbles; the squarer bottom corner points at the sender,
 * standing in for iMessage's tail, and new ones grow out of that corner. */
const bubble = {
  mine: "self-end origin-bottom-right rounded-br-[4px] bg-accent text-white selection:bg-white/40",
  theirs: "self-start origin-bottom-left rounded-bl-[4px] bg-bubble",
};

/**
 * The messages of one DM, with a date pill before the first message of each
 * day. The time shows on hover.
 * ponytail: no tighter spacing for consecutive bubbles from the same side;
 * add it if long conversations feel too loose.
 */
export function MessageList({ messages, group = false }: { messages: Message[]; group?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  // Only messages that arrive while the list is on screen animate; opening a
  // conversation shows its history still.
  const shownAt = useRef(Date.now());

  // Stick to the newest message: jump there on open, glide there afterwards.
  // ponytail: also yanks the view down while reading older messages; only
  // scroll if already at the bottom once there is history to read.
  const opened = useRef(false);
  useEffect(() => {
    const el = scroller.current!;
    el.scrollTo({ top: el.scrollHeight, behavior: opened.current ? "smooth" : "auto" });
    opened.current = true;
  }, [messages.length]);

  return (
    <div ref={scroller} className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
      {/* mt-auto stacks short conversations at the bottom, by the composer. */}
      <div className="mt-auto flex flex-col px-4 py-2">
        {messages.map((message, i) => {
          const fresh = message.at.getTime() >= shownAt.current;
          return (
            <Fragment key={message.id}>
              {day(message.at) !== (i > 0 && day(messages[i - 1].at)) && (
                <div
                  className={`my-3 self-center rounded-full bg-fg/8 px-2.5 py-0.5 text-[11px] font-bold text-fg/70 ${fresh ? "animate-fade-up" : ""}`}
                >
                  {day(message.at)}
                </div>
              )}
              {group && message.kind === "theirs" && message.from !== messages[i - 1]?.from && (
                <span className="mt-2 ml-3.5 text-[12px] font-bold text-muted">{message.from}</span>
              )}
              {message.kind === "system" ? (
                <p className={`my-0.5 text-center text-muted italic ${fresh ? "animate-fade-up" : ""}`}>{message.text}</p>
              ) : (
                <p
                  title={time(message.at)}
                  data-kind={message.kind}
                  className={`my-0.5 max-w-[min(50ch,78%)] rounded-[18px] px-3.5 py-2 whitespace-pre-wrap wrap-anywhere select-text ${bubble[message.kind]} ${fresh ? "animate-bubble-in" : ""}`}
                >
                  {message.text}
                </p>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
