import { useEffect, useRef, useState, type FormEvent } from "react";

import { addOwnMessage, conversationStore } from "@/entities/conversation";
import { transport } from "@/shared/api/xmpp";
import addIcon from "@/shared/assets/icons/add.svg";
import smileIcon from "@/shared/assets/icons/smile.svg";
import { localPart } from "@/shared/lib/jid";
import { Icon, IconButton } from "@/shared/ui";

import "./Composer.css";

// ponytail: a short emoji palette instead of GTK's full emoji chooser; the
// OS picker (Win+. / Ctrl+. / Ctrl+Cmd+Space) also works in the field.
const EMOJI = "😀 😂 😊 😍 😘 😎 🤔 😅 😭 😡 👍 👎 👏 🙏 💪 👋 🎉 🔥 ❤️ 💔 ✨ ⭐ ✅ ❌ 👀 🙌 🤝 💯 ☕ 🍕".split(" ");

/** The message field of the conversation on screen. */
export function Composer() {
  const current = conversationStore.use((s) => s.current);
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Ready to type as soon as a conversation opens.
  useEffect(() => input.current?.focus(), [current]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    // A send failure means the connection is gone; a `closed` event follows.
    if (current && body && transport.sendMessage(current, body)) addOwnMessage(current, body);
    setText("");
  };

  const insert = (emoji: string) => {
    const field = input.current!;
    const at = field.selectionStart ?? text.length;
    setText(text.slice(0, at) + emoji + text.slice(field.selectionEnd ?? at));
    setPicking(false);
    field.focus();
  };

  return (
    <form className="composer-box" onSubmit={send}>
      <div className="entry composer" aria-disabled={!current}>
        <span title="Attachments are not supported yet">
          <Icon src={addIcon} />
        </span>
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={current ? `Message @${localPart(current)}` : "Pick a conversation"}
          disabled={!current}
        />
        <IconButton icon={smileIcon} title="Insert emoji" disabled={!current} onClick={() => setPicking(!picking)} />
        {picking && (
          <div className="emoji-picker" onMouseLeave={() => setPicking(false)}>
            {EMOJI.map((emoji) => (
              <button type="button" key={emoji} onClick={() => insert(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
