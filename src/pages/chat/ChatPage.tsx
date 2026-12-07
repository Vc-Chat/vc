import { useEffect, useState } from "react";

import { closeConversation, conversationStore } from "@/entities/conversation";
import { useCompact } from "@/shared/lib/media";
import { ChatPanel } from "@/widgets/chat-panel";
import { Rail } from "@/widgets/rail";
import { Sidebar } from "@/widgets/sidebar";

/**
 * Main screen, after the "Messages" view of the Discord redesign community
 * file in Figma (node 1:4272), with our palette and iMessage-style bubbles:
 *
 * ┌────┬────────────────────────┬──────────────────────────────────────────┐
 * │ 🔍 │ [Messages]   Friends   │ ◫ (b) bob          📞 🎥 🔕 📌 🔍 ◫  – × │
 * │ 💬 │ (⇅ Newest     ) (🔍)(+) ├──────────────────────────────────────────┤
 * │ ── │ [find or start a chat] │            [November 17, 2026]           │
 * │ ⊞  │ ((b) bob             ) │ (hey alice!)                             │
 * │    │ ((c) carol           ) │                          (hi bob, sup?) │
 * │ ☀  │                        │                                          │
 * │(a)•│                        │ (⊕ Message @bob                      ☺) │
 * └────┴────────────────────────┴──────────────────────────────────────────┘
 *
 * On phones (under 720px) the panes take turns, like a navigation stack:
 * the rail and the list fill the screen, and an open conversation slides in
 * over them from the right; its header button goes back.
 */
export function ChatPage() {
  const compact = useCompact();
  const current = conversationStore.use((s) => s.current);
  const [sidebar, setSidebar] = useState(true);
  const chatOpen = compact && current !== null;

  // An open conversation on a phone is a history entry, so Android's back
  // gesture (Tauri goes back in the webview's history) and the browser's
  // back button return to the list.
  useEffect(() => {
    if (!chatOpen) return;
    if (!history.state?.chat) history.pushState({ chat: true }, "");
    addEventListener("popstate", closeConversation);
    return () => removeEventListener("popstate", closeConversation);
  }, [chatOpen]);

  const toggle = () => {
    if (!compact) setSidebar(!sidebar);
    else if (history.state?.chat) history.back();
    else closeConversation();
  };

  return (
    <div className="relative flex h-full animate-page-in overflow-hidden">
      <div
        inert={chatOpen}
        className={`flex shrink-0 transition duration-[350ms] ease-smooth max-wide:absolute max-wide:inset-0 ${chatOpen ? "-translate-x-1/4 brightness-75" : ""}`}
      >
        <Rail />
        <Sidebar collapsed={!compact && !sidebar} />
      </div>
      <ChatPanel
        back={compact}
        inert={compact && !chatOpen}
        onToggleSidebar={toggle}
        // Parked 32px past the edge, so its shadow does not show on the list.
        className={`transition-transform duration-[350ms] ease-smooth max-wide:absolute max-wide:inset-0 max-wide:z-20 max-wide:shadow-[-8px_0_24px_rgb(0_0_0/0.3)] ${compact && !chatOpen ? "translate-x-[calc(100%+32px)]" : ""}`}
      />
    </div>
  );
}
