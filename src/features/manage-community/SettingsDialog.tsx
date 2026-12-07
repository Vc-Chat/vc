import { useEffect, useState } from "react";

import { can } from "@/entities/community";
import { claims, communitiesApi, PERMISSIONS, type Ban, type Community, type Invite, type Permission } from "@/shared/api";
import { Dialog } from "@/shared/ui";

import { createRole, deleteCommunity, deleteRole, leaveCommunity, revokeInvite, unban, updateCommunity, updateRole } from "./model";
import { danger, PERMISSION_LABELS, primary, Problem, quiet, useActions, usePeople } from "./ui";


/** Checkboxes for a set of permissions. */
function PermissionPicker({ value, onChange, disabled }: { value: Permission[]; onChange: (next: Permission[]) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-1.5">
      {PERMISSIONS.map((p) => (
        <label key={p} className="flex cursor-pointer items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--color-accent)]"
            checked={value.includes(p)}
            disabled={disabled}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          {PERMISSION_LABELS[p]}
        </label>
      ))}
    </div>
  );
}

function Overview({ community, onClose }: { community: Community; onClose: () => void }) {
  const owner = community.ownerId === claims()?.sub;
  const manage = can(community, "MANAGE_COMMUNITY");
  const [name, setName] = useState(community.name);
  const [everyone, setEveryone] = useState(community.memberPermissions);
  const [confirming, setConfirming] = useState(false);
  const { busy, problems, run } = useActions();
  const changed = name !== community.name || everyone.join() !== community.memberPermissions.join();

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-muted">Name</span>
        <input className="entry min-h-10 px-4" aria-label="Community name" maxLength={100} value={name} disabled={!manage} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-muted">What everyone can do</span>
        <PermissionPicker value={everyone} onChange={setEveryone} disabled={!manage} />
      </div>
      {manage && (
        <button
          type="button"
          className={`${primary} self-end`}
          disabled={!changed || busy !== null}
          onClick={() => void run("save", () => updateCommunity(community.id, { name: name.trim(), memberPermissions: everyone }))}
        >
          Save changes
        </button>
      )}
      <Problem text={problems.save} />
      <div className="flex items-center justify-between gap-3 border-t border-fg/8 pt-4">
        <p className="text-[13px] text-muted">{owner ? "Deleting it removes it for everyone." : "You can come back with an invite."}</p>
        <button
          type="button"
          className={`${danger} ${confirming ? "bg-danger text-white hover:bg-danger" : ""}`}
          onClick={async () => {
            if (!confirming) return setConfirming(true);
            const problem = await run("away", () => (owner ? deleteCommunity : leaveCommunity)(community.id));
            if (!problem) onClose();
          }}
        >
          {confirming ? "Click again to confirm" : owner ? "Delete community" : "Leave community"}
        </button>
      </div>
      <Problem text={problems.away} />
    </div>
  );
}

function Roles({ community }: { community: Community }) {
  const [newRole, setNewRole] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { name: string; position: number; permissions: Permission[] }>>({});
  const { busy, problems, run } = useActions();
  const roles = [...community.roles].sort((a, b) => b.position - a.position);

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(await run("new", () => createRole(community.id, newRole, [])))) setNewRole("");
        }}
      >
        <input className="entry min-h-9 flex-1 px-3" placeholder="New role name" aria-label="New role name" maxLength={50} value={newRole} onChange={(e) => setNewRole(e.target.value)} />
        <button type="submit" className={primary} disabled={!newRole.trim() || busy !== null}>
          Create role
        </button>
      </form>
      <Problem text={problems.new} />
      {roles.map((role) => {
        const draft = drafts[role.id] ?? { name: role.name, position: role.position, permissions: role.permissions };
        const edit = (change: Partial<typeof draft>) => setDrafts((d) => ({ ...d, [role.id]: { ...draft, ...change } }));
        return (
          <details key={role.id} className="rounded-xl border border-fg/8 p-3 open:bg-fg/3" data-role={role.name}>
            <summary className="flex cursor-pointer items-center justify-between font-bold">
              {role.name}
              <span className="text-[12px] font-medium text-muted">position {role.position}</span>
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex gap-2">
                <input className="entry min-h-9 flex-1 px-3" aria-label="Role name" maxLength={50} value={draft.name} onChange={(e) => edit({ name: e.target.value })} />
                <input className="entry min-h-9 w-20 px-3" aria-label="Position" type="number" min={1} max={1000} value={draft.position} onChange={(e) => edit({ position: Number(e.target.value) })} />
              </div>
              <PermissionPicker value={draft.permissions} onChange={(permissions) => edit({ permissions })} />
              <div className="flex justify-end gap-2">
                <button type="button" className={danger} disabled={busy !== null} onClick={() => void run(role.id, () => deleteRole(community.id, role.id))}>
                  Delete
                </button>
                <button type="button" className={primary} disabled={busy !== null} onClick={() => void run(role.id, () => updateRole(community.id, role.id, { ...draft, name: draft.name.trim() }))}>
                  Save role
                </button>
              </div>
              <Problem text={problems[role.id]} />
            </div>
          </details>
        );
      })}
    </div>
  );
}

function Invites({ community }: { community: Community }) {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const people = usePeople(invites?.map((i) => i.createdBy) ?? []);
  const load = () => communitiesApi.invites(community.id).then(setInvites, (e: Error) => setProblem(e.message));
  useEffect(() => void load(), [community.id]);

  if (!invites) return <Problem text={problem} />;
  return (
    <ul className="flex flex-col gap-2">
      {invites.length === 0 && <p className="text-muted">No invites yet.</p>}
      {invites.map((invite) => (
        <li key={invite.code} className="flex items-center gap-3 rounded-xl bg-fg/3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <code className="font-bold tracking-wider select-all">{invite.code}</code>
            <p className="text-[12px] text-muted">
              by {people[invite.createdBy]?.name ?? "…"} · {invite.uses}
              {invite.maxUses ? `/${invite.maxUses}` : ""} uses · expires {new Date(invite.expiresAt).toLocaleDateString()}
            </p>
          </div>
          <button
            type="button"
            className={danger}
            onClick={async () => {
              const failed = await revokeInvite(community.id, invite.code);
              setProblem(failed);
              if (!failed) await load();
            }}
          >
            Revoke
          </button>
        </li>
      ))}
      <Problem text={problem} />
    </ul>
  );
}

function Bans({ community }: { community: Community }) {
  const [bans, setBans] = useState<Ban[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const people = usePeople(bans?.map((b) => b.accountId) ?? []);
  const load = () => communitiesApi.bans(community.id).then(setBans, (e: Error) => setProblem(e.message));
  useEffect(() => void load(), [community.id]);

  if (!bans) return <Problem text={problem} />;
  return (
    <ul className="flex flex-col gap-2">
      {bans.length === 0 && <p className="text-muted">Nobody is banned.</p>}
      {bans.map((b) => (
        <li key={b.accountId} className="flex items-center gap-3 rounded-xl bg-fg/3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-bold">{people[b.accountId]?.name ?? "…"}</p>
            <p className="text-[12px] text-muted">{b.reason || "No reason given"}</p>
          </div>
          <button
            type="button"
            className={quiet}
            onClick={async () => {
              const failed = await unban(community.id, b.accountId);
              setProblem(failed);
              if (!failed) await load();
            }}
          >
            Unban
          </button>
        </li>
      ))}
      <Problem text={problem} />
    </ul>
  );
}

/** A community's settings, one tab per area; each tab only for who may use it. */
export function SettingsDialog({ community, onClose }: { community: Community; onClose: () => void }) {
  const tabs = [
    ["Overview", true],
    ["Roles", can(community, "MANAGE_ROLES")],
    ["Invites", can(community, "CREATE_INVITE") || can(community, "MANAGE_INVITES")],
    ["Bans", can(community, "BAN_MEMBERS")],
  ].filter(([, allowed]) => allowed) as [string, boolean][];
  const [tab, setTab] = useState("Overview");

  return (
    <Dialog title={`${community.name} settings`} onClose={onClose} wide>
      <div role="tablist" className="mb-4 flex gap-1 rounded-full bg-fg/5 p-1">
        {tabs.map(([name]) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`flex-1 cursor-pointer rounded-full py-1.5 text-[13px] font-bold transition-colors ${tab === name ? "bg-accent text-white" : "text-secondary hover:text-fg"}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="max-h-[60vh] overflow-y-auto pr-1">
        {tab === "Overview" && <Overview community={community} onClose={onClose} />}
        {tab === "Roles" && <Roles community={community} />}
        {tab === "Invites" && <Invites community={community} />}
        {tab === "Bans" && <Bans community={community} />}
      </div>
    </Dialog>
  );
}
