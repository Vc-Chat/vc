import { useEffect, useState } from "react";

import { usersApi, type Permission, type PublicUser } from "@/shared/api";

/** An action's error, in vc-api's words, scrolled into view. */
export const Problem = ({ text }: { text: string | null | undefined }) =>
  text ? (
    <p role="alert" ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="animate-fade-up text-[13px] text-danger">
      {text}
    </p>
  ) : null;

export const pill =
  "cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-bold transition-colors duration-150 disabled:cursor-default disabled:opacity-50";
export const primary = `${pill} bg-accent text-white hover:brightness-108`;
export const quiet = `${pill} bg-fg/8 hover:bg-fg/15`;
export const danger = `${pill} text-danger hover:bg-danger/10`;

/** What each permission lets people do, in words. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  ADMINISTRATOR: "Administrator: everything below",
  MANAGE_COMMUNITY: "Rename it and choose what everyone can do",
  MANAGE_ROLES: "Manage roles below their own",
  MANAGE_CHANNELS: "Manage categories and channels",
  KICK_MEMBERS: "Kick members",
  BAN_MEMBERS: "Ban members",
  MANAGE_INVITES: "See and revoke anyone's invites",
  CREATE_INVITE: "Create invites",
};

/** Profiles of these accounts, as they load. */
export function usePeople(ids: string[]) {
  const [people, setPeople] = useState<Record<string, PublicUser>>({});
  const key = ids.join();
  useEffect(() => {
    for (const id of ids) usersApi.get(id).then((user) => setPeople((p) => ({ ...p, [id]: user })), () => {});
  }, [key]);
  return people;
}

/** Runs actions one at a time, keeping each one's error under its own key. */
export function useActions() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problems, setProblems] = useState<Record<string, string | null>>({});
  const run = async (key: string, action: () => Promise<string | null>) => {
    setBusy(key);
    const problem = await action();
    setBusy(null);
    setProblems((p) => ({ ...p, [key]: problem }));
    return problem;
  };
  return { busy, problems, run };
}
