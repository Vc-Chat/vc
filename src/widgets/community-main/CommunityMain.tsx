import { communityStore } from "@/entities/community";
import { MemberList } from "@/features/manage-community";
import backIcon from "@/shared/assets/icons/back.svg";
import hashIcon from "@/shared/assets/icons/hash.svg";
import speakerIcon from "@/shared/assets/icons/speaker.svg";
import { Icon, IconButton, WindowControls } from "@/shared/ui";

type Props = { communityId: string; back: boolean; onBack: () => void; inert?: boolean; className?: string };

/**
 * The community's main area: the channel picked (or a welcome) and its
 * members. Channels are structure only in vc-api for now (their ejabberd
 * rooms come with its messaging module), and the screen says so.
 */
export function CommunityMain({ communityId, back, onBack, inert, className = "" }: Props) {
  const community = communityStore.use((s) => s.details[communityId]);
  const channel = communityStore.use((s) => community?.channels.find((c) => c.id === s.channel) ?? null);

  return (
    <main inert={inert} className={`flex min-w-0 flex-1 flex-col bg-base ${className}`}>
      <header data-tauri-drag-region className="flex h-[calc(46px+var(--safe-top))] shrink-0 items-center gap-2 bg-rail px-3 pt-[var(--safe-top)] [--icon-size:20px]">
        {back && <IconButton icon={backIcon} title="Back to channels" onClick={onBack} className="size-9" />}
        {channel && <Icon src={channel.type === "TEXT" ? hashIcon : speakerIcon} className="text-icon" />}
        <span data-tauri-drag-region className="min-w-0 flex-1 truncate font-bold">
          {channel?.name ?? community?.name ?? ""}
        </span>
        <WindowControls className="ml-1" />
      </header>
      <div className="flex min-h-0 flex-1 max-wide:flex-col max-wide:overflow-y-auto">
        <div className="flex flex-1 animate-fade-up flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          {channel ? (
            <>
              <span className="flex size-16 items-center justify-center rounded-full bg-fg/8 text-icon [--icon-size:32px]">
                <Icon src={channel.type === "TEXT" ? hashIcon : speakerIcon} />
              </span>
              <h2 className="font-display text-2xl">
                {channel.type === "TEXT" ? "#" : ""}
                {channel.name}
              </h2>
              <p className="max-w-sm text-secondary">
                Channels are only structure in vc-api for now: their {channel.type === "TEXT" ? "messages" : "voice"} arrive with its messaging
                module.
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl">Welcome to {community?.name ?? "…"}</h2>
              <p className="max-w-sm text-secondary">Pick a channel on the left, or invite people to join you.</p>
            </>
          )}
        </div>
        {community && <MemberList community={community} />}
      </div>
    </main>
  );
}
