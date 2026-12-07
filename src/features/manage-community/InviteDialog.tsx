import { useState } from "react";

import { communitiesApi, type Invite } from "@/shared/api";
import { Dialog } from "@/shared/ui";

import { primary, Problem, quiet } from "./ui";

/** Makes an invite and shows its code, ready to copy. */
export function InviteDialog({ communityId, onClose }: { communityId: string; onClose: () => void }) {
  const [maxUses, setMaxUses] = useState("");
  const [hours, setHours] = useState("168");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    setProblem(null);
    try {
      setInvite(await communitiesApi.createInvite(communityId, { maxUses: maxUses ? Number(maxUses) : undefined, expiresInHours: Number(hours) }));
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const copy = async () => {
    await navigator.clipboard?.writeText(invite!.code).catch(() => {});
    setCopied(true);
  };

  return (
    <Dialog title="Invite people" onClose={onClose}>
      {invite ? (
        <div className="flex flex-col gap-3">
          <p className="text-muted">Send this code; they join from the rail's + button.</p>
          <div className="flex items-center gap-2">
            <code data-testid="invite-code" className="entry flex min-h-10 flex-1 items-center px-4 font-bold tracking-wider select-all">
              {invite.code}
            </code>
            <button type="button" className={primary} onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="text-[12px] text-muted">
            {invite.maxUses ? `${invite.maxUses} uses` : "Unlimited uses"} · expires {new Date(invite.expiresAt).toLocaleString()}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="flex items-center justify-between gap-3">
            <span className="font-bold">Uses</span>
            <select className="entry min-h-9 px-3" value={maxUses} onChange={(e) => setMaxUses(e.target.value)}>
              <option value="">Unlimited</option>
              {[1, 5, 10, 25, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="font-bold">Expires in</span>
            <select className="entry min-h-9 px-3" value={hours} onChange={(e) => setHours(e.target.value)}>
              <option value="1">1 hour</option>
              <option value="24">1 day</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className={quiet} onClick={onClose}>
              Cancel
            </button>
            <button type="button" className={primary} onClick={create}>
              Create invite
            </button>
          </div>
          <Problem text={problem} />
        </div>
      )}
    </Dialog>
  );
}
