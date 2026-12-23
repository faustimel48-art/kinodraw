"use client";
import { AlignLeft, Briefcase, Clapperboard, GalleryHorizontal, Image as ImageIcon, MessageCircle, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { listRepurpose } from "@/lib/repurpose/store";
import type { FormatId, RepurposeProject } from "@/lib/repurpose/types";

export const ICON: Record<FormatId, LucideIcon> = { carousel: GalleryHorizontal, reel: Clapperboard, stories: MessageCircle, post: ImageIcon, linkedin: Briefcase, snippets: AlignLeft };
export const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export async function copy(text: string, what: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied`); return true; } catch { toast("Copying was blocked by the browser. Select the text and copy it by hand.", true); return false; }
}

export function useRepurposeList() {
  const [list, set] = useState<RepurposeProject[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(() => { setFailed(false); return listRepurpose().then(set, () => setFailed(true)); }, []);
  useEffect(() => { reload(); }, [reload]);
  return { list, failed, reload };
}

export function LoadError({ retry }: { retry: () => void }) {
  return <div role="alert"><h1 className="text-3xl mb-3">Your projects couldn’t be loaded</h1><p className="mb-5">The browser didn’t give access to the saved data. This can happen in private windows.</p><button className="btn" onClick={retry}>Try again</button></div>;
}
