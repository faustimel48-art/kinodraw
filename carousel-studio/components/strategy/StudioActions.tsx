"use client";
import { GalleryHorizontalEnd } from "lucide-react";
import { useRouter } from "next/navigation";
import { briefUrl } from "@/lib/strategy/handoff";
import { usePlanner } from "@/lib/strategy/store";
import type { Links } from "@/lib/strategy/types";
import type { Source } from "@/lib/types";

/** "Create Carousel" and "Create Reel", or the way back to what was already made. `before` saves open changes first. */
export function StudioActions({ type, item, before, compact }: { type: Source["type"]; item: Links & { id: string; title: string }; before?: () => Promise<boolean>; compact?: boolean }) {
  const router = useRouter(), carousel = usePlanner((s) => s.projects.some((p) => p.id === item.projectId));
  const go = async (url: string) => { if (!before || (await before())) router.push(url); };
  const label = `${carousel ? "Open" : "Create"} Carousel`;
  return (
    <button type="button" className={`btn ${compact ? "btn-icon" : ""}`} title={label} aria-label={compact ? `${label}: ${item.title}` : undefined}
      onClick={() => go(carousel ? `/projects/${item.projectId}` : briefUrl("/create", { type, id: item.id }))}><GalleryHorizontalEnd size={17} />{!compact && label}</button>
  );
}
