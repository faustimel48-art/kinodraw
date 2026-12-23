"use client";
import { DEFAULT_BRAND } from "./options";
import { publicUrl, store, type StoreName } from "@/lib/platform";
import { uid, type BrandKit, type Project } from "./types";

export interface Asset { id: string; name: string; data: string; createdAt: number }

export async function listProjects(): Promise<Project[]> {
  const all = await store.getAll<Project>("projects");
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export const getProject = async (id: string): Promise<Project | undefined> => store.get<Project>("projects", id);
export const saveProject = async (p: Project) => { await store.put("projects", p.id, p); };
export const deleteProject = async (id: string) => { await store.del("projects", id); };
export async function duplicateProject(p: Project): Promise<Project> {
  const now = Date.now();
  const copy: Project = { ...structuredClone(p), id: uid() + uid(), name: `${p.name} (copy)`, source: undefined, createdAt: now, updatedAt: now };
  await saveProject(copy);
  return copy;
}

export async function getBrand(): Promise<BrandKit> {
  const b = await store.get<BrandKit>("kv", "brand");
  return { ...DEFAULT_BRAND, ...b, colors: { ...DEFAULT_BRAND.colors, ...b?.colors } };
}
export const saveBrand = async (b: BrandKit) => { await store.put("kv", "brand", b); };

export const listAssets = async (): Promise<Asset[]> =>
  (await store.getAll<Asset>("assets")).sort((a, b) => b.createdAt - a.createdAt);

export async function assetInUse(id: string) {
  const ref = `asset:${id}`;
  if ((await getBrand()).logo === ref) return true;
  return (await listProjects()).some((p) => p.slides.some((s) => s.bg.image === ref || s.els.some((e) => e.type === "image" && e.src === ref)));
}
export const deleteAsset = async (id: string) => { await store.del("assets", id); };

const MAX_SIDE = 2160;
/** Stores an upload, scaled down to twice the export width at most. Returns its reference. */
export async function addAsset(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn’t an image. Use JPG, PNG or WebP.");
  const url = URL.createObjectURL(file);
  try {
    const img = await decode(url).catch(() => { throw new Error("This image can’t be read. Save it as JPG or PNG and try again."); });
    const iw = img.naturalWidth || 1080, ih = img.naturalHeight || 1080;
    const k = Math.min(1, MAX_SIDE / Math.max(iw, ih));
    const c = document.createElement("canvas");
    c.width = Math.round(iw * k);
    c.height = Math.round(ih * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const data = file.type === "image/jpeg" ? c.toDataURL("image/jpeg", 0.93) : c.toDataURL("image/png");
    const id = uid() + uid();
    await store.put("assets", id, { id, name: file.name, data, createdAt: Date.now() } satisfies Asset);
    return `asset:${id}`;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function decode(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error("Image could not be loaded"));
    i.src = src;
  });
}

const cache = new Map<string, Promise<HTMLImageElement | undefined>>();
export function loadImage(src: string): Promise<HTMLImageElement | undefined> {
  let p = cache.get(src);
  if (!p) {
    p = (async () => {
      let url = publicUrl(src);
      if (src.startsWith("asset:")) {
        const a = await store.get<Asset>("assets", src.slice(6));
        if (!a) { cache.delete(src); return undefined; }
        url = a.data;
      }
      return decode(url);
    })().catch(() => { cache.delete(src); return undefined; });
    cache.set(src, p);
  }
  return p;
}

const PLANNER = ["pillars", "strategies", "entries", "planideas"] as const;
export async function exportBackup(): Promise<Blob> {
  const data = { app: "bylunalistudio-carousel-studio", version: 2, reels: await store.getAll("reels"), ideas: await store.getAll("ideas"), hooks: await store.getAll("hooks"), projects: await store.getAll("projects"), assets: await store.getAll("assets"), hooklab: await store.getAll("hooklab"), repurpose: await store.getAll("repurpose"), brand: await getBrand(),
    planner: { settings: await store.get("kv", "planner"), ...Object.fromEntries(await Promise.all(PLANNER.map(async (s) => [s, await store.getAll(s)]))) } };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

/** Adds everything from a backup. Items with the same id are replaced by the newer one. */
export async function importBackup(file: File): Promise<{ projects: number; ideas: number }> {
  let data;
  try { data = JSON.parse(await file.text()); } catch { /* handled below */ }
  if (data?.app !== "bylunalistudio-carousel-studio" || !Array.isArray(data.projects) || !Array.isArray(data.assets))
    throw new Error("This isn’t a Creator OS or Carousel Studio backup file.");
  let n = 0, ideas = 0;
  for (const a of data.assets) await store.put("assets", a.id, a);
  /** Keeps the newer version of each item. Returns how many were added or updated. */
  const bring = async (s: StoreName, items: unknown) => {
    let c = 0;
    for (const x of (Array.isArray(items) ? items : []) as { id: string; updatedAt: number }[]) {
      const mine = await store.get<{ updatedAt: number }>(s, x.id);
      if (!mine || mine.updatedAt < x.updatedAt) { await store.put(s, x.id, x); c++; }
    }
    return c;
  };
  for (const s of ["projects", "reels", "repurpose"] as const) n += await bring(s, data[s]);
  for (const s of ["ideas", "hooklab"] as const) ideas += await bring(s, data[s]);
  await bring("hooks", data.hooks);
  for (const s of PLANNER) await bring(s, data.planner?.[s]);
  if (data.planner?.settings) await store.put("kv", "planner", data.planner.settings);
  if (data.brand) await store.put("kv", "brand", data.brand);
  return { projects: n, ideas };
}
