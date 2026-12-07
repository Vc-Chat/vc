import { LoginForm } from "@/features/auth";
import { WindowControls } from "@/shared/ui";

/** The login card centered on a page that moves the window and carries its
 * controls (there is no title bar). Kept mounted behind the chat, so the JID
 * is still there after a disconnection. */
export function LoginPage({ hidden }: { hidden: boolean }) {
  return (
    <div
      hidden={hidden}
      data-tauri-drag-region
      className="relative flex h-full animate-page-in items-center justify-center bg-base px-4 pt-[calc(16px+var(--safe-top))] pb-[calc(16px+var(--safe-bottom))]"
    >
      <LoginForm />
      <WindowControls className="absolute top-2 right-2" />
    </div>
  );
}
