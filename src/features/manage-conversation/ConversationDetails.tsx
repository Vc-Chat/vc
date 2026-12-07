import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import type { Conversation } from "@/entities/conversation";
import { claims, usersApi, type PublicUser } from "@/shared/api";
import closeIcon from "@/shared/assets/icons/close.svg";
import { Avatar, IconButton, Switch } from "@/shared/ui";

import { addPerson, leave, refresh, removePerson, saveInfo, saveSettings, setRole } from "./model";

/** A labelled block of the panel. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-fg/6 px-4 py-4">
      <h3 className="text-[13px] font-bold text-muted">{title}</h3>
      {children}
    </section>
  );
}

/** An error under its section, scrolled into view: the panel may be long. */
const Problem = ({ text }: { text: string | null }) =>
  text ? (
    <p
      role="alert"
      ref={(el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" })}
      className="animate-fade-up text-[13px] text-danger"
    >
      {text}
    </p>
  ) : null;

const smallButton =
  "cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-bold transition-colors duration-150 disabled:cursor-default disabled:opacity-50";

/**
 * The conversation's details, beside the messages (over them on phones):
 * what it is about, its settings, its people, and the way out. Owners edit
 * everything; members edit the title and description only when the owner
 * lets them. vc-api has the last word: its refusals show as they come.
 */
export function ConversationDetails({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const { meta } = conversation;
  const me = claims()?.sub;
  const owner = meta.participants.find((p) => p.userId === me)?.role === "OWNER";
  const canEdit = owner || meta.settings.membersCanEditInfo;

  const [people, setPeople] = useState<Record<string, PublicUser>>({});
  const [title, setTitle] = useState(meta.title ?? "");
  const [description, setDescription] = useState(meta.description ?? "");
  const [newPerson, setNewPerson] = useState("");
  const [problems, setProblems] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState<string | null>(null);
  /** The participant (or "leave") whose destructive button awaits a second click. */
  const [confirming, setConfirming] = useState<string | null>(null);

  // Fresh roles and settings when the panel opens; the form follows the conversation.
  useEffect(() => void refresh(conversation), [conversation.id]);
  useEffect(() => {
    setTitle(meta.title ?? "");
    setDescription(meta.description ?? "");
  }, [meta.title, meta.description]);
  useEffect(() => {
    for (const { userId } of meta.participants)
      usersApi.get(userId).then((user) => setPeople((p) => ({ ...p, [userId]: user })), () => {});
  }, [meta.participants]);

  /** Runs an action, showing its outcome under `section`. */
  const run = async (section: string, action: () => Promise<string | null>) => {
    setBusy(section);
    setConfirming(null);
    const problem = await action();
    setBusy(null);
    setProblems((p) => ({ ...p, [section]: problem }));
    return problem;
  };

  const submitInfo = (event: FormEvent) => {
    event.preventDefault();
    void run("about", () => saveInfo(conversation, title, description));
  };
  const submitPerson = async (event: FormEvent) => {
    event.preventDefault();
    if (!(await run("people", () => addPerson(conversation, newPerson)))) setNewPerson("");
  };
  const changed = title !== (meta.title ?? "") || description !== (meta.description ?? "");

  return (
    <aside
      aria-label="Conversation details"
      className="flex w-[300px] shrink-0 animate-slide-in flex-col overflow-y-auto border-l border-fg/6 bg-sidebar max-wide:absolute max-wide:inset-0 max-wide:z-30 max-wide:w-auto max-wide:border-l-0"
    >
      <div className="flex items-center justify-between px-4 pt-3">
        <span className="font-bold">Details</span>
        <IconButton icon={closeIcon} title="Close details" onClick={onClose} className="size-8 [--icon-size:16px]" />
      </div>

      <div className="flex flex-col items-center gap-2 px-4 pt-2 pb-5 text-center">
        <span className="scale-[1.6] py-3">
          <Avatar name={conversation.name} />
        </span>
        <h2 className="font-display text-lg leading-tight">{conversation.name}</h2>
        <p className="text-[13px] text-muted">
          {meta.description || (conversation.others.length > 1 ? `${meta.participants.length} people` : "Just the two of you")}
        </p>
      </div>

      {canEdit && (
        <Section title="About">
          <form onSubmit={submitInfo} className="flex flex-col gap-2">
            <input
              className="entry min-h-9 px-3"
              placeholder="Title (optional)"
              aria-label="Title"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              className="entry min-h-16 resize-none rounded-2xl px-3 py-2"
              placeholder="Description (optional)"
              aria-label="Description"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <button type="submit" disabled={!changed || busy === "about"} className={`${smallButton} self-end bg-accent py-1.5 text-white`}>
              {busy === "about" ? "Saving…" : "Save"}
            </button>
            <Problem text={problems.about ?? null} />
          </form>
        </Section>
      )}

      {owner && (
        <Section title="Settings">
          {(
            [
              ["historyEnabled", "Keep history", "The room archives messages people can scroll back to."],
              ["membersCanEditInfo", "Members can edit", "Not only owners change the title and description."],
            ] as const
          ).map(([key, label, hint]) => (
            <div key={key} className="flex items-center gap-3">
              <div className="flex-1">
                <p className="font-bold">{label}</p>
                <p className="text-[12px] text-muted">{hint}</p>
              </div>
              <Switch
                label={label}
                checked={meta.settings[key]}
                disabled={busy === "settings"}
                onChange={(on) => void run("settings", () => saveSettings(conversation, { ...meta.settings, [key]: on }))}
              />
            </div>
          ))}
          <Problem text={problems.settings ?? null} />
        </Section>
      )}

      <Section title={`People · ${meta.participants.length}`}>
        <ul className="flex flex-col gap-1">
          {meta.participants.map(({ userId, role }) => {
            const user = people[userId];
            const self = userId === me;
            return (
              <li key={userId} className="flex animate-row-in items-center gap-2.5 rounded-xl py-1">
                <Avatar name={user?.name ?? "?"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {user?.name ?? "…"}
                    {self && <span className="font-medium text-muted"> (you)</span>}
                  </p>
                  <p className="truncate text-[12px] text-muted">
                    {user ? `@${user.username}` : ""}
                    {role === "OWNER" && <span className="ml-1.5 rounded-full bg-accent/15 px-1.5 py-px font-bold text-accent">Owner</span>}
                  </p>
                </div>
                {owner && !self && (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <button
                      type="button"
                      disabled={busy === "people"}
                      onClick={() => void run("people", () => setRole(conversation, userId, role === "OWNER" ? "MEMBER" : "OWNER"))}
                      className={`${smallButton} bg-fg/8 hover:bg-fg/15`}
                    >
                      {role === "OWNER" ? "Make member" : "Make owner"}
                    </button>
                    <button
                      type="button"
                      disabled={busy === "people"}
                      onClick={() =>
                        confirming === userId ? void run("people", () => removePerson(conversation, userId)) : setConfirming(userId)
                      }
                      className={`${smallButton} ${confirming === userId ? "bg-danger text-white" : "text-danger hover:bg-danger/10"}`}
                    >
                      {confirming === userId ? "Confirm" : "Remove"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {owner && (
          <form onSubmit={submitPerson} className="mt-1 flex gap-2">
            <input
              className="entry min-h-9 flex-1 px-3"
              placeholder="Add someone by username"
              aria-label="Add someone by username"
              autoCapitalize="none"
              spellCheck={false}
              value={newPerson}
              onChange={(e) => setNewPerson(e.target.value)}
            />
            <button type="submit" disabled={!newPerson.trim() || busy === "people"} className={`${smallButton} bg-accent text-white`}>
              Add
            </button>
          </form>
        )}
        <Problem text={problems.people ?? null} />
      </Section>

      <Section title="Leave">
        <button
          type="button"
          disabled={busy === "leave"}
          onClick={() => (confirming === "leave" ? void run("leave", () => leave(conversation)) : setConfirming("leave"))}
          className={`${smallButton} self-start py-1.5 ${confirming === "leave" ? "bg-danger text-white" : "bg-danger/10 text-danger hover:bg-danger/20"}`}
        >
          {confirming === "leave" ? "Leave for good? Click again" : "Leave conversation"}
        </button>
        <Problem text={problems.leave ?? null} />
      </Section>
    </aside>
  );
}
