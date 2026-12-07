import { useEffect, useRef, useState, type FormEvent } from "react";

import { addOwnMessage, conversationStore } from "@/entities/conversation";
import { transport } from "@/shared/api/xmpp";
import addIcon from "@/shared/assets/icons/add.svg";
import smileIcon from "@/shared/assets/icons/smile.svg";
import { useCompact } from "@/shared/lib/media";
import { Icon, IconButton } from "@/shared/ui";

// ponytail: a short emoji palette instead of GTK's full emoji chooser; the
// OS picker (Win+. / Ctrl+. / Ctrl+Cmd+Space) also works in the field.
const EMOJI = "😀 😂 😊 😍 😘 😎 🤔 😅 😭 😡 👍 👎 👏 🙏 💪 👋 🎉 🔥 ❤️ 💔 ✨ ⭐ ✅ ❌ 👀 🙌 🤝 💯 ☕ 🍕".split(" ");

/** The message field of the conversation on screen. The attachment and emoji
 * icons sit in matching 32px slots, so the pill is symmetric. */
export function Composer() {
  const current = conversationStore.use((s) => s.current);
  const name = conversationStore.use((s) => (s.current ? s.byJid[s.current]?.name : null));
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const compact = useCompact();

  // Ready to type as soon as a conversation opens; not on phones, where
  // focus would throw the keyboard over the conversation.
  useEffect(() => {
    if (!compact) input.current?.focus();
  }, [current, compact]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    // A send failure means the connection is gone; a `closed` event follows.
    const id = current && body ? transport.sendMessage(current, body) : null;
    if (id) addOwnMessage(current!, body, id);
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
    <form onSubmit={send} className="shrink-0 px-4 pt-1 pb-[calc(14px+var(--safe-bottom))]">
      <div
        aria-disabled={!current}
        className="entry relative flex min-h-11 items-center gap-1 px-1.5 transition-opacity [--icon-size:24px] aria-disabled:opacity-60"
      >
        <span title="Attachments are not supported yet" className="flex size-8 shrink-0 items-center justify-center text-icon max-wide:size-10">
          <Icon src={addIcon} />
        </span>
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={current ? `Message @${name}` : "Pick a conversation"}
          disabled={!current}
          enterKeyHint="send"
          className="flex-1"
        />
        <IconButton
          icon={smileIcon}
          title="Insert emoji"
          disabled={!current}
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
          className="size-8 max-wide:size-10"
        />
        {picking && (
          <div
            onMouseLeave={() => setPicking(false)}
            className="absolute right-0 bottom-[calc(100%+8px)] grid origin-bottom-right animate-pop grid-cols-6 rounded-xl border border-fg/8 bg-surface p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.25)] [animation-duration:250ms]"
          >
            {EMOJI.map((emoji) => (
              <button
                type="button"
                key={emoji}
                onClick={() => insert(emoji)}
                className="size-9 cursor-pointer rounded-lg text-xl transition duration-150 ease-spring hover:scale-115 hover:bg-fg/8"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
