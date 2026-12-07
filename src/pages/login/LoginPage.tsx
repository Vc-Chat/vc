import { LoginForm } from "@/features/auth";
import { WindowControls } from "@/shared/ui";

import "./LoginPage.css";

/** The login card centered on a page that moves the window and carries its
 * controls (there is no title bar). Kept mounted behind the chat, so the JID
 * is still there after a disconnection. */
export function LoginPage({ hidden }: { hidden: boolean }) {
  return (
    <div className="login-page page" hidden={hidden} data-tauri-drag-region>
      <LoginForm />
      <WindowControls className="login-controls" />
    </div>
  );
}
