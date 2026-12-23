"use client";
import { openDB, type IDBPDatabase } from "idb";

/** What differs between the website and the phone app. phone/platform.ts is the other implementation. */
export type StoreName = "projects" | "assets" | "kv" | "reels" | "ideas" | "hooks" | "pillars" | "strategies" | "entries" | "planideas";
export type FontFile = "newsreader-600" | "instrument-sans-400" | "instrument-sans-600";
export interface Status { mode: "ai" | "demo" | "locked"; model: string | null; password: boolean }

let db: Promise<IDBPDatabase> | null = null;
function open() {
  db ??= openDB("bylunalistudio", 3, {
    // Creates whatever is missing. Raise the version above when a store is added.
    upgrade(d) {
      for (const s of ["projects", "assets", "reels", "ideas", "hooks", "pillars", "strategies", "entries", "planideas"])
        if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: "id" });
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
    },
    // A newer version of the app in another tab may upgrade the database.
    blocking(_, __, e) { (e.target as IDBDatabase).close(); db = null; },
  }).then((d) => {
    // Ask the browser not to clear this data when disk space runs low.
    navigator.storage?.persist?.().catch(() => {});
    return d;
  });
  return db;
}
export const store = {
  getAll: async <T>(s: StoreName): Promise<T[]> => (await open()).getAll(s),
  get: async <T>(s: StoreName, id: string): Promise<T | undefined> => (await open()).get(s, id),
  put: async (s: StoreName, id: string, v: object) => { await (await open()).put(s, v, s === "kv" ? id : undefined); },
  del: async (s: StoreName, id: string) => { await (await open()).delete(s, id); },
};

export const isPhoneApp = false;
export const publicUrl = (path: string) => path;
export async function fontBytes(f: FontFile): Promise<ArrayBuffer> {
  const r = await fetch(`/fonts/${f}.woff`);
  if (!r.ok) throw new Error("The fonts for the PDF could not be loaded. Try again.");
  return r.arrayBuffer();
}

export const getStatus = async (): Promise<Status | null> => { const r = await fetch("/api/status"); return r.ok ? r.json() : null; };

export async function api<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .catch(() => { throw new Error("No connection to the server. Check the internet and try again."); });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw new Error(data?.error ?? "The server took too long. Try again.");
  return data;
}

export async function saveFile(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
