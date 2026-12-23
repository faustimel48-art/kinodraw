"use client";
import { openDB, type IDBPDatabase } from "idb";
import { DEFAULT_BRAND } from "./options";
import { uid, type BrandKit, type Project } from "./types";

let db: Promise<IDBPDatabase> | null = null;
function getDb() {
  db ??= openDB("bylunalistudio", 1, {
    upgrade(d) {
      d.createObjectStore("projects", { keyPath: "id" });
      d.createObjectStore("assets", { keyPath: "id" });
      d.createObjectStore("kv");
    },
  }).then((d) => {
    // Ask the browser not to clear this data when disk space runs low.
    navigator.storage?.persist?.().catch(() => {});
    return d;
  });
  return db;
}

export interface Asset { id: string; name: string; data: string; createdAt: number }

export async function listProjects(): Promise<Project[]> {
  const all: Project[] = await (await getDb()).getAll("projects");
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export const getProject = async (id: string): Promise<Project | undefined> => (await getDb()).get("projects", id);
export const saveProject = async (p: Project) => { await (await getDb()).put("projects", p); };
export const deleteProject = async (id: string) => { await (await getDb()).delete("projects", id); };
export async function duplicateProject(p: Project): Promise<Project> {
  const now = Date.now();
  const copy: Project = { ...structuredClone(p), id: uid() + uid(), name: `${p.name} (copy)`, createdAt: now, updatedAt: now };
  await saveProject(copy);
  return copy;
}

export async function getBrand(): Promise<BrandKit> {
  const b = await (await getDb()).get("kv", "brand");
  return { ...DEFAULT_BRAND, ...b, colors: { ...DEFAULT_BRAND.colors, ...b?.colors } };
}
export const saveBrand = async (b: BrandKit) => { await (await getDb()).put("kv", b, "brand"); };

export const listAssets = async (): Promise<Asset[]> =>
  ((await (await getDb()).getAll("assets")) as Asset[]).sort((a, b) => b.createdAt - a.createdAt);

export async function assetInUse(id: string) {
  const ref = `asset:${id}`;
  if ((await getBrand()).logo === ref) return true;
  return (await listProjects()).some((p) => p.slides.some((s) => s.bg.image === ref || s.els.some((e) => e.type === "image" && e.src === ref)));
}
export const deleteAsset = async (id: string) => { await (await getDb()).delete("assets", id); };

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
    await (await getDb()).put("assets", { id, name: file.name, data, createdAt: Date.now() } satisfies Asset);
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
      let url = src;
      if (src.startsWith("asset:")) {
        const a: Asset | undefined = await (await getDb()).get("assets", src.slice(6));
        if (!a) return undefined;
        url = a.data;
      }
      return decode(url);
    })().catch(() => { cache.delete(src); return undefined; });
    cache.set(src, p);
  }
  return p;
}

export async function exportBackup(): Promise<Blob> {
  const d = await getDb();
  const data = { app: "bylunalistudio-carousel-studio", version: 1, projects: await d.getAll("projects"), assets: await d.getAll("assets"), brand: await getBrand() };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

/** Adds everything from a backup. Projects with the same id are replaced by the newer one. */
export async function importBackup(file: File): Promise<number> {
  let data;
  try { data = JSON.parse(await file.text()); } catch { /* handled below */ }
  if (data?.app !== "bylunalistudio-carousel-studio" || !Array.isArray(data.projects) || !Array.isArray(data.assets))
    throw new Error("This isn’t a Carousel Studio backup file.");
  const tx = (await getDb()).transaction(["projects", "assets", "kv"], "readwrite");
  let n = 0;
  for (const a of data.assets) await tx.objectStore("assets").put(a);
  for (const p of data.projects as Project[]) {
    const mine: Project | undefined = await tx.objectStore("projects").get(p.id);
    if (!mine || mine.updatedAt < p.updatedAt) { await tx.objectStore("projects").put(p); n++; }
  }
  if (data.brand) await tx.objectStore("kv").put(data.brand, "brand");
  await tx.done;
  return n;
}
