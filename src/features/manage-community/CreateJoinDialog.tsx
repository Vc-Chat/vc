import { useState, type FormEvent } from "react";

import { Dialog } from "@/shared/ui";

import { createCommunity, joinCommunity } from "./model";
import { primary, Problem, useActions } from "./ui";

/** From the rail's "+": start a community, or join one with an invite code. */
export function CreateJoinDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const { busy, problems, run } = useActions();

  const submit = (key: string, action: () => Promise<string | null>) => async (event: FormEvent) => {
    event.preventDefault();
    if (!(await run(key, action))) onClose();
  };

  return (
    <Dialog title="Add a community" onClose={onClose}>
      <form onSubmit={submit("create", () => createCommunity(name))} className="flex flex-col gap-2">
        <label className="text-[13px] font-bold text-muted" htmlFor="community-name">
          Create your own
        </label>
        <div className="flex gap-2">
          <input id="community-name" className="entry min-h-10 flex-1 px-4" placeholder="Community name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <button type="submit" className={primary} disabled={busy !== null}>
            Create
          </button>
        </div>
        <Problem text={problems.create} />
      </form>
      <div className="my-4 flex items-center gap-3 text-[12px] text-muted">
        <span className="h-px flex-1 bg-fg/10" /> or <span className="h-px flex-1 bg-fg/10" />
      </div>
      <form onSubmit={submit("join", () => joinCommunity(code))} className="flex flex-col gap-2">
        <label className="text-[13px] font-bold text-muted" htmlFor="invite-code">
          Join one with an invite
        </label>
        <div className="flex gap-2">
          <input id="invite-code" className="entry min-h-10 flex-1 px-4" placeholder="Invite code" autoCapitalize="none" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" className={primary} disabled={busy !== null}>
            Join
          </button>
        </div>
        <Problem text={problems.join} />
      </form>
    </Dialog>
  );
}
