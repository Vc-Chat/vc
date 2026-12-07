import { useState, type FormEvent } from "react";

import { can, communityStore, pickChannel } from "@/entities/community";
import { createCategory, createChannel, deleteCategory, deleteChannel, InviteDialog, primary, Problem, quiet, SettingsDialog } from "@/features/manage-community";
import type { Channel } from "@/shared/api";
import closeIcon from "@/shared/assets/icons/close.svg";
import hashIcon from "@/shared/assets/icons/hash.svg";
import plusIcon from "@/shared/assets/icons/plus.svg";
import settingsIcon from "@/shared/assets/icons/settings.svg";
import speakerIcon from "@/shared/assets/icons/speaker.svg";
import { Icon, IconButton } from "@/shared/ui";

/** Where a new channel goes: a category's id, or "top" for no category. */
type Place = string | "top";

/**
 * A community's side of the screen, in place of the conversations: its name
 * and settings, the invite button, and its categories and channels. People
 * with MANAGE_CHANNELS add and delete them right here.
 */
export function CommunitySidebar({ communityId }: { communityId: string }) {
  const community = communityStore.use((s) => s.details[communityId]);
  const summary = communityStore.use((s) => s.list.find((c) => c.id === communityId));
  const channel = communityStore.use((s) => s.channel);
  const [dialog, setDialog] = useState<"settings" | "invite" | null>(null);
  const [adding, setAdding] = useState<Place | "category" | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<Channel["type"]>("TEXT");
  const [problem, setProblem] = useState<string | null>(null);

  const structure = community && can(community, "MANAGE_CHANNELS");
  const start = (place: Place | "category") => {
    setAdding(adding === place ? null : place);
    setName("");
    setProblem(null);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const failed =
      adding === "category"
        ? await createCategory(communityId, name)
        : await createChannel(communityId, name, type, adding === "top" ? null : adding);
    setProblem(failed);
    if (!failed) setAdding(null);
  };
  const remove = async (call: () => Promise<string | null>) => setProblem(await call());

  const form = (place: Place | "category") =>
    adding === place && (
      <form onSubmit={submit} className="mx-1 my-1.5 flex animate-fade-up flex-col gap-1.5">
        <input className="entry min-h-9 px-3" autoFocus maxLength={50} aria-label={place === "category" ? "Category name" : "Channel name"} placeholder={place === "category" ? "Category name" : "new-channel"} value={name} onChange={(e) => setName(e.target.value)} />
        {place !== "category" && (
          <div role="radiogroup" aria-label="Channel type" className="flex gap-1">
            {(["TEXT", "VOICE"] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} className={`${type === t ? primary : quiet} flex-1 py-1`}>
                {t === "TEXT" ? "Text" : "Voice"}
              </button>
            ))}
          </div>
        )}
        <button type="submit" className={primary} disabled={!name.trim()}>
          Create {place === "category" ? "category" : "channel"}
        </button>
      </form>
    );

  const channelRow = (ch: Channel) => (
    <li key={ch.id} className="group flex items-center">
      <button
        type="button"
        onClick={() => pickChannel(ch.id)}
        aria-current={channel === ch.id || undefined}
        className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${channel === ch.id ? "bg-accent/15 text-fg" : "text-secondary hover:bg-fg/5 hover:text-fg"}`}
      >
        <Icon src={ch.type === "TEXT" ? hashIcon : speakerIcon} className="text-icon" />
        <span className="truncate font-bold">{ch.name}</span>
      </button>
      {structure && (
        <IconButton icon={closeIcon} title={`Delete ${ch.name}`} onClick={() => void remove(() => deleteChannel(communityId, ch.id))} className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [--icon-size:14px]" />
      )}
    </li>
  );

  const byPosition = <T extends { position: number }>(items: T[]) => [...items].sort((a, b) => a.position - b.position);
  const channelsIn = (categoryId: string | null) => byPosition((community?.channels ?? []).filter((c) => c.categoryId === categoryId));

  return (
    <aside aria-label="Community" className="flex w-[263px] shrink-0 animate-slide-in flex-col bg-sidebar max-wide:w-auto max-wide:flex-1">
      <div data-tauri-drag-region className="relative z-[1] flex h-[calc(46px+var(--safe-top))] shrink-0 items-center gap-2 bg-base px-4 pt-[var(--safe-top)] shadow-[0_2px_1px_rgb(0_0_0/0.25)]">
        <h2 data-tauri-drag-region className="min-w-0 flex-1 truncate font-display">
          {community?.name ?? summary?.name ?? "…"}
        </h2>
        {community && <IconButton icon={settingsIcon} title="Community settings" onClick={() => setDialog("settings")} className="size-8 [--icon-size:18px]" />}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 pb-[calc(12px+var(--safe-bottom))]">
        {community && can(community, "CREATE_INVITE") && (
          <button type="button" onClick={() => setDialog("invite")} className={`${primary} mb-3 w-full`}>
            Invite people
          </button>
        )}
        {!community && <p className="px-2 text-muted">Loading…</p>}
        {community && community.channels.length === 0 && community.categories.length === 0 && (
          <p className="px-2 py-1 text-[13px] text-muted">{structure ? "No channels yet: add the first one below." : "No channels yet."}</p>
        )}

        <ul className="flex flex-col gap-0.5">{channelsIn(null).map(channelRow)}</ul>
        {form("top")}

        {byPosition(community?.categories ?? []).map((category) => (
          <section key={category.id} className="mt-3" data-category={category.name}>
            <div className="group flex items-center gap-1 px-1 pb-1">
              <h3 className="min-w-0 flex-1 truncate text-[12px] font-bold text-muted">{category.name}</h3>
              {structure && (
                <>
                  <IconButton icon={plusIcon} title={`Add a channel to ${category.name}`} onClick={() => start(category.id)} className="size-6 [--icon-size:16px]" />
                  <IconButton icon={closeIcon} title={`Delete ${category.name}`} onClick={() => void remove(() => deleteCategory(communityId, category.id))} className="size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [--icon-size:12px]" />
                </>
              )}
            </div>
            <ul className="flex flex-col gap-0.5">{channelsIn(category.id).map(channelRow)}</ul>
            {form(category.id)}
          </section>
        ))}

        {structure && (
          <div className="mt-4 flex flex-col gap-1.5 border-t border-fg/6 pt-3">
            <div className="flex gap-1.5">
              <button type="button" className={`${quiet} flex-1`} onClick={() => start("top")} aria-expanded={adding === "top"}>
                Add channel
              </button>
              <button type="button" className={`${quiet} flex-1`} onClick={() => start("category")} aria-expanded={adding === "category"}>
                Add category
              </button>
            </div>
            {form("category")}
          </div>
        )}
        <Problem text={problem} />
      </div>

      {dialog === "settings" && community && <SettingsDialog community={community} onClose={() => setDialog(null)} />}
      {dialog === "invite" && <InviteDialog communityId={communityId} onClose={() => setDialog(null)} />}
    </aside>
  );
}

