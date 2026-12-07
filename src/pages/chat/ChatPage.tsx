import { useState } from "react";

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
 */
export function ChatPage() {
  const [sidebar, setSidebar] = useState(true);
  return (
    <div className="flex h-full animate-page-in overflow-hidden">
      <Rail />
      <Sidebar collapsed={!sidebar} />
      <ChatPanel onToggleSidebar={() => setSidebar(!sidebar)} />
    </div>
  );
}
