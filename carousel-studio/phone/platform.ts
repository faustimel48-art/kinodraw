import { z } from "zod";
import logo from "../public/bl-logo.png";
import { demoGenerate, demoRegenerate } from "../lib/demo";
import { toResult } from "../lib/generated";
import * as ideas from "../lib/hooks-ideas/tasks";
import f400 from "../public/fonts/instrument-sans-400.woff";
import f600 from "../public/fonts/instrument-sans-600.woff";
import news from "../public/fonts/newsreader-600.woff";
import { BAD_REQUEST, NEEDS_AI, parseRequest, runTask as runRepurpose } from "../lib/repurpose/tasks";
import type { FontFile, Status, StoreName } from "../lib/platform";
import { generatePrompt, regeneratePrompt, SYSTEM } from "../lib/prompt";
import { REEL_SYSTEM } from "../lib/reel/prompt";
import { anyTask } from "../lib/reel/tasks";
import { GeneratedSchema, RegeneratedSchema } from "../lib/schemas";
import { taskNamed } from "../lib/strategy/tasks";
import type { Brief, SlideCopy } from "../lib/types";
import * as local from "@web/platform";

/**
 * The app as a private page inside Claude: Claude writes the texts on the viewer's own account, and projects live in
 * the page's database. Everything is also kept on the device, so the app opens fast and works while the database is unreachable.
 */
export const isPhoneApp = true;
export const publicUrl = (path: string) => (path === "/bl-logo.png" ? logo : path);

/** Fonts are part of the page as data URLs, which a sandboxed page may not fetch. */
export const fontBytes = (f: FontFile): Promise<ArrayBuffer> => toBlob({ "newsreader-600": news, "instrument-sans-400": f400, "instrument-sans-600": f600 }[f]).arrayBuffer();

const use = (name: string) => window.claude?.use(name).catch(() => null) ?? Promise.resolve(null);
const db = use("db"), files = use("assets"), sample = use("sample"), downloads = use("downloads");
const within = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((r) => setTimeout(r, ms, null))]);

/* ---- storage: newest copy wins, deletions leave a marker so another device doesn't bring the item back ---- */

interface Row { id: string; at: number; deleted?: boolean; json?: string; blob?: string }
const memory = new Map<string, unknown>();
const device = {
  async get<T>(s: StoreName, id: string) { const k = `${s}/${id}`; if (memory.has(k)) return memory.get(k) as T | undefined; return local.store.get<T>(s, id).catch(() => undefined); },
  async getAll<T extends { id: string }>(s: StoreName) {
    const m = new Map((await local.store.getAll<T>(s).catch(() => [] as T[])).map((v) => [v.id, v]));
    for (const [k, v] of memory) if (k.startsWith(`${s}/`)) { const id = k.slice(s.length + 1); if (v) m.set(id, v as T); else m.delete(id); }
    return [...m.values()];
  },
  async put(s: StoreName, id: string, v: object) { try { await local.store.put(s, id, v); memory.delete(`${s}/${id}`); } catch { memory.set(`${s}/${id}`, v); } },
  async del(s: StoreName, id: string) { try { await local.store.del(s, id); memory.delete(`${s}/${id}`); } catch { memory.set(`${s}/${id}`, undefined); } },
};

const stamp = (v: object) => ("updatedAt" in v ? Number(v.updatedAt) : "createdAt" in v ? Number(v.createdAt) : 0);
const queue = new Map<string, Promise<void>>();
/** One write at a time per document, in order. */
function push(s: StoreName, row: Row): Promise<void> {
  const k = `${s}/${row.id}`;
  const next = (queue.get(k) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const d = await db;
    if (d) await d.doc(k).set(JSON.parse(JSON.stringify(row)));
  });
  queue.set(k, next);
  return next;
}

async function dataUrl(blobId: string): Promise<string> {
  const r = await fetch(`/_blob/${blobId}`);
  if (!r.ok) throw new Error("missing");
  const b = await r.blob();
  return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = no; f.readAsDataURL(b); });
}
function toBlob(url: string) {
  const [head, body] = url.split(",");
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(";")) });
}

async function upload(s: StoreName, id: string, v: object) {
  if (s !== "assets") return push(s, { id, at: stamp(v) || Date.now(), json: JSON.stringify(v) });
  const { data, ...meta } = v as { data: string };
  const a = await files;
  if (!a) return;
  const up = await a.upload(toBlob(data));
  return push(s, { id, at: stamp(v), json: JSON.stringify(meta), blob: up.id });
}

const synced = new Map<StoreName, Promise<void>>();
/** Once per visit: brings device and database to the same state. */
function sync(s: StoreName) {
  let p = synced.get(s);
  if (!p) {
    p = (async () => {
      const d = await db;
      if (!d) return;
      const snap = await d.collection(s).get();
      const remote = new Map<string, Row>(snap.docs.map((x: { data(): Row }) => { const r = x.data(); return [r.id, r]; }));
      const mine = s === "kv" ? [] : await device.getAll<{ id: string }>(s);
      const have = new Map(mine.map((v) => [v.id, v]));
      if (s === "kv") for (const k of ["brand", "planner"]) { const b = await device.get<object>("kv", k); if (b) have.set(k, b as { id: string }); }
      await Promise.all([...remote.values()].map(async (r) => {
        const m = have.get(r.id);
        if (m && stamp(m) >= r.at) return;
        if (r.deleted) return m && device.del(s, r.id);
        const v = JSON.parse(r.json!);
        if (r.blob) { try { v.data = await dataUrl(r.blob); } catch { return; } }
        await device.put(s, r.id, v);
      }));
      // Only a complete answer from the server may be taken as "not stored there yet".
      if (!snap.metadata?.fromCache)
        for (const [id, v] of have) { const r = remote.get(id); if (!r || (!r.deleted && r.at < stamp(v))) await upload(s, id, v).catch(() => {}); }
    })().catch(() => { synced.delete(s); });
    synced.set(s, p);
  }
  return within(p, 10_000);
}

export const store = {
  async getAll<T>(s: StoreName) { await sync(s); return (await device.getAll<{ id: string }>(s)) as T[]; },
  async get<T>(s: StoreName, id: string) { const v = await device.get<T>(s, id); if (v && s === "assets") return v; await sync(s); return device.get<T>(s, id); },
  async put(s: StoreName, id: string, v: object) {
    const value = s === "kv" ? { ...v, updatedAt: Date.now() } : v;
    await device.put(s, id, value);
    // The device copy is safe already; the next visit retries whatever did not reach the database.
    upload(s, id, value).catch((e) => console.warn("Not synced yet", e?.code ?? e));
  },
  async del(s: StoreName, id: string) {
    await device.del(s, id);
    push(s, { id, at: Date.now(), deleted: true }).catch((e) => console.warn("Not synced yet", e?.code ?? e));
  },
};

/* ---- texts, written by Claude on the viewer's account ---- */

export const getStatus = async (): Promise<Status> => ({ mode: (await sample) ? "ai" : "demo", model: "Claude", password: false });

const FORMAT = {
  "/api/generate": `Reply with only one JSON object, no other text:
{"slides":[{"kind":"hook","headline":"...","body":"..."}],"title":"...","caption":"...","altCaption":"...","cta":"...","hashtags":["#..."],"keywords":["..."],"firstComment":"..."}
Use an empty string for a slide without body text. Inside strings write line breaks as \\n and use typographic quotation marks, never straight ones.`,
  "/api/regenerate": `Reply with only one JSON object, no other text: {"headline":"...","body":"..."}
Inside strings write line breaks as \\n and use typographic quotation marks, never straight ones.`,
};
const MESSAGE: Record<string, string> = {
  not_granted: "Claude isn’t allowed to write here yet. Reload the page and choose “Allow” when it asks.",
  sampling_disabled: "Claude isn’t available for this account right now.",
  rate_limited: "Your Claude limit is reached for the moment. Try again later.",
  session_expired: "Sign in to Claude again, then retry.",
  refused: "Claude declined this topic. Rephrase it and try again.",
};

/** One AI answer as JSON that fits the schema. */
async function askSchema<T extends z.ZodType>(system: string, prompt: string, schema: T): Promise<z.infer<T>> {
  const raw = await askClaude(`${system}\n\n---\n\n${prompt}\n\nReply with only one JSON object, no other text, that matches this JSON Schema:
${JSON.stringify(z.toJSONSchema(schema))}
Inside strings write line breaks as \\n and use typographic quotation marks, never straight ones.`);
  const r = schema.safeParse(raw);
  if (!r.success) throw new Error("Claude’s answer was incomplete. Try again.");
  return r.data;
}
async function askClaude(prompt: string): Promise<unknown> {
  try {
    return await (await sample).json(prompt, { cache: false });
  } catch (e) {
    throw new Error(MESSAGE[(e as { code?: string }).code ?? ""] ?? "Claude didn’t finish the text. Try again.");
  }
}

/** The planner's AI tasks, defined once for website and phone. */
async function runTask(name: string, body: unknown) {
  const task = taskNamed(name), input = task?.input.safeParse(body);
  if (!task || !input?.success) throw new Error("Some details are missing or too long. Check the fields and try again.");
  if (!(await sample)) return { demo: true, ...task.demo(input.data) };
  return { demo: false, ...((await askSchema(task.system, task.prompt(input.data), task.output)) as object) };
}

async function ideasApi(body: unknown) {
  const r = ideas.RequestSchema.parse(body);
  if (!(await sample)) { const d = ideas.demo(r); if ("error" in d) throw new Error(d.error); return d; }
  const raw = await askClaude(`${ideas.SYSTEM}\n\n---\n\n${ideas.prompt(r)}\n\nReply with only one JSON object, no other text:\n${ideas.FORMAT[r.task]}\nInside strings write line breaks as \\n and use typographic quotation marks, never straight ones.`);
  const p = ideas.outputSchema(r.task).safeParse(raw);
  if (!p.success) throw new Error("Claude’s answer was incomplete. Try again, or ask for fewer at once.");
  return ideas.finish(r, p.data);
}

async function repurposeApi(body: unknown) {
  const r = parseRequest(body);
  if (!r) throw new Error(BAD_REQUEST);
  const result = await runRepurpose(r, (await sample) ? async (system, prompt, schema, check) => {
    const v = await askSchema(system, prompt, schema);
    if (!check(v)) throw new Error("Claude’s answer was incomplete. Try again.");
    return v;
  } : null);
  if (!result) throw new Error(NEEDS_AI);
  return result;
}

async function reelTask(body: { task: string; input: unknown }) {
  const task = anyTask(body.task)!, input = task.input.safeParse(body.input);
  if (!input.success) throw new Error("Something is missing. Check that the reel has a topic and an audience.");
  if (!(await sample)) return { demo: true, ...task.demo(input.data) };
  const raw = await askClaude(`${REEL_SYSTEM}\n\n---\n\n${task.prompt(input.data)}\n\nReply with only one JSON object, no other text:\n${task.example}\nInside strings write line breaks as \\n and use typographic quotation marks, never straight ones.`);
  const out = task.output.safeParse(raw), result = out.success ? task.finish(out.data, input.data) : null;
  if (!result) throw new Error("Claude’s answer was incomplete. Try again.");
  return { demo: false, ...result };
}

export async function api<T>(path: string, body: unknown): Promise<T> {
  if (path.startsWith("/api/strategy/")) return (await runTask(path.slice(14), body)) as T;
  if (path === "/api/ideas") return ideasApi(body) as T;
  if (path === "/api/repurpose") return repurposeApi(body) as T;
  if (path === "/api/reel") return reelTask(body as { task: string; input: unknown }) as T;
  const ask = await sample;
  const gen = path === "/api/generate";
  const brief = body as Brief, re = body as { brief: Brief; slides: SlideCopy[]; index: number; instruction: string };
  if (!ask) return { demo: true, ...(gen ? demoGenerate(brief) : demoRegenerate(re.brief, re.slides, re.index, re.instruction)) } as T;
  const prompt = gen ? generatePrompt(brief) : regeneratePrompt(re.brief, re.slides, re.index, re.instruction);
  const raw = await askClaude(`${SYSTEM}\n\n---\n\n${prompt}\n\n${FORMAT[path as keyof typeof FORMAT]}`);
  if (gen) {
    const r = GeneratedSchema.safeParse(raw);
    if (r.success && r.data.slides.length >= 5) return toResult(r.data) as T;
  } else {
    const r = RegeneratedSchema.safeParse(raw);
    if (r.success) return { demo: false, ...r.data } as T;
  }
  throw new Error("Claude’s answer was incomplete. Try again.");
}

/* ---- files ---- */

export async function saveFile(blob: Blob, name: string) {
  const d = await downloads;
  if (!d) throw new Error("Saving isn’t possible in this view. Press and hold the picture instead, or open the app in your browser.");
  try { await d.save({ filename: name, data: blob }); } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "declined") throw new Error("Not saved.");
    if (code === "rate_limited") throw new Error("One moment, then tap again.");
    throw new Error("This app can’t save files here. Press and hold the picture instead, or open the page in your phone’s browser.");
  }
}
