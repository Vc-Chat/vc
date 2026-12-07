import { useState } from "react";

import { can, communityStore } from "@/entities/community";
import { claims, type Community } from "@/shared/api";
import { Avatar } from "@/shared/ui";

import { ban, giveRole, kick, takeRole } from "./model";
import { danger, Problem, quiet, useActions, usePeople } from "./ui";

/** The community's members, owner first, with what the viewer may do to
 * each: their roles, a kick, a ban with a reason. vc-api has the last word
 * (no one acts on someone at or above their own level). */
export function MemberList({ community }: { community: Community }) {
  const members = communityStore.use((s) => s.members[community.id]) ?? [];
  const people = usePeople(members.map((m) => m.accountId));
  const [open, setOpen] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const { busy, problems, run } = useActions();
  const me = claims()?.sub;
  const roles = [...community.roles].sort((a, b) => b.position - a.position);
  const manages = can(community, "MANAGE_ROLES") || can(community, "KICK_MEMBERS") || can(community, "BAN_MEMBERS");
  const sorted = [...members].sort((a, b) => Number(b.accountId === community.ownerId) - Number(a.accountId === community.ownerId));

  return (
    <aside aria-label="Members" className="flex w-[280px] shrink-0 flex-col overflow-y-auto border-l border-fg/6 bg-sidebar px-3 py-4 max-wide:w-full max-wide:border-l-0">
      <h3 className="px-1 pb-2 text-[13px] font-bold text-muted">Members · {members.length}</h3>
      <ul className="flex flex-col gap-1">
        {sorted.map((member) => {
          const user = people[member.accountId];
          const owner = member.accountId === community.ownerId;
          const self = member.accountId === me;
          const theirs = roles.filter((r) => member.roleIds.includes(r.id));
          const id = member.accountId;
          return (
            <li key={id} data-member={user?.username} className="animate-row-in rounded-xl px-1 py-1.5">
              <div className="flex items-center gap-2.5">
                <Avatar name={user?.name ?? "?"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {user?.name ?? "…"}
                    {self && <span className="font-medium text-muted"> (you)</span>}
                  </p>
                  <p className="flex flex-wrap gap-1 text-[11px]">
                    {owner && <span className="rounded-full bg-accent/15 px-1.5 font-bold text-accent">Owner</span>}
                    {theirs.map((r) => (
                      <span key={r.id} className="rounded-full bg-fg/10 px-1.5 font-bold text-secondary">
                        {r.name}
                      </span>
                    ))}
                  </p>
                </div>
                {manages && !self && !owner && (
                  <button type="button" className={quiet} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
                    Manage
                  </button>
                )}
              </div>
              {open === id && (
                <div className="mt-2 flex animate-fade-up flex-col gap-2 rounded-xl bg-fg/5 p-2.5">
                  {can(community, "MANAGE_ROLES") &&
                    roles.map((role) => {
                      const has = member.roleIds.includes(role.id);
                      return (
                        <label key={role.id} className="flex cursor-pointer items-center gap-2 text-[13px]">
                          <input
                            type="checkbox"
                            className="size-4 accent-[var(--color-accent)]"
                            checked={has}
                            disabled={busy !== null}
                            onChange={() => void run(id, () => (has ? takeRole : giveRole)(community.id, id, role.id))}
                          />
                          {role.name}
                        </label>
                      );
                    })}
                  <div className="flex flex-wrap items-center gap-2">
                    {can(community, "KICK_MEMBERS") && (
                      <button type="button" className={danger} disabled={busy !== null} onClick={() => void run(id, () => kick(community.id, id))}>
                        Kick
                      </button>
                    )}
                    {can(community, "BAN_MEMBERS") && (
                      <>
                        <input className="entry min-h-8 min-w-0 flex-1 px-3 text-[13px]" placeholder="Reason (optional)" aria-label="Ban reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
                        <button type="button" className={danger} disabled={busy !== null} onClick={() => void run(id, () => ban(community.id, id, reason))}>
                          Ban
                        </button>
                      </>
                    )}
                  </div>
                  <Problem text={problems[id]} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
