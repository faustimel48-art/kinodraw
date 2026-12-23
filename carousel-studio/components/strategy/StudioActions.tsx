"use client";
import { Clapperboard, GalleryHorizontalEnd } from "lucide-react";
import { useRouter } from "next/navigation";
import { briefUrl } from "@/lib/strategy/handoff";
import { usePlanner } from "@/lib/strategy/store";
import type { Links } from "@/lib/strategy/types";
import type { Source } from "@/lib/types";

/** "Create Carousel" and "Create Reel", or the way back to what was already made. `before` saves open changes first. */
export function StudioActions({ type, item, before, compact }: { type: Source["type"]; item: Links & { id: string; title: string }; before?: () => Promise<boolean>; compact?: boolean }) {
  const router = useRouter(), carousel = usePlanner((s) => s.projects.some((p) => p.id === item.projectId)), reel = usePlanner((s) => s.reels.some((r) => r.id === item.reelId));
  const source = { type, id: item.id };
  return [
    { label: `${carousel ? "Open" : "Create"} Carousel`, url: carousel ? `/projects/${item.projectId}` : briefUrl("carousel", source), Icon: GalleryHorizontalEnd },
    { label: `${reel ? "Open" : "Create"} Reel`, url: reel ? `/reels/p/${item.reelId}` : briefUrl("reel", source), Icon: Clapperboard },
  ].map(({ label, url, Icon }) => (
    <button key={url} type="button" className={`btn ${compact ? "btn-icon" : ""}`} title={label} aria-label={compact ? `${label}: ${item.title}` : undefined}
      onClick={async () => { if (!before || (await before())) router.push(url); }}><Icon size={17} />{!compact && label}</button>
  ));
}
