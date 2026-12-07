import { Fragment, useEffect, useRef } from "react";

import type { Message } from "../model";
import "./conversation.css";

/** "November 17, 2026" and "09:05", always in English, whatever the system locale. */
const day = (at: Date) => at.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const time = (at: Date) => at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * The messages of one DM as iMessage-style bubbles, with a date pill before
 * the first message of each day. The time shows on hover.
 * ponytail: no tighter spacing for consecutive bubbles from the same side;
 * add it if long conversations feel too loose.
 */
export function MessageList({ messages }: { messages: Message[] }) {
  const scroller = useRef<HTMLDivElement>(null);

  // Stick to the newest message.
  // ponytail: also yanks the view down while reading older messages; only
  // scroll if already at the bottom once there is history to read.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  return (
    <div className="messages" ref={scroller}>
      {messages.map((message, i) => (
        <Fragment key={message.id}>
          {day(message.at) !== (i > 0 && day(messages[i - 1].at)) && <div className="date-pill">{day(message.at)}</div>}
          {message.kind === "system" ? (
            <p className="system">{message.text}</p>
          ) : (
            <p className={`bubble ${message.kind}`} title={time(message.at)}>
              {message.text}
            </p>
          )}
        </Fragment>
      ))}
    </div>
  );
}
