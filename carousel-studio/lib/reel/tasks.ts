import { z } from "zod";
import type { Extras } from "../types";
import { uid } from "../types";
import { demoCaption, demoHooks, demoIdeas, demoOverlays, demoReel, demoRewrite, demoShots } from "./demo";
import { CATEGORIES, FORMATS, HOOK_TYPES, LENGTHS, nearest, plan, REEL_GOALS } from "./options";
import { captionPrompt, hooksPrompt, ideasPrompt, overlaysPrompt, reelPrompt, rewritePrompt, shotsPrompt } from "./prompt";
import { fitSeconds } from "./text";
import type { Format, Hook, Idea, Scene } from "./types";

/**
 * Everything the AI can do in Reel Studio. The website runs a task in app/api/reel, the phone app in phone/platform.ts.
 * finish() turns the AI's answer into the shape the app stores, or null when it is unusable.
 */
interface Task<I extends z.ZodType, O extends z.ZodType, R> {
  input: I; output: O; example: string;
  prompt: (i: z.infer<I>) => string;
  finish: (o: z.infer<O>, i: z.infer<I>) => R | null;
  demo: (i: z.infer<I>) => R;
}
const task = <I extends z.ZodType, O extends z.ZodType, R>(t: Task<I, O, R>) => t;

const short = z.string().trim().max(400), str = z.string(), lang = z.enum(["de", "en"]);
const FormatS = z.enum(["talking", "voiceover", "broll", "tutorial", "screen", "story", "beforeafter"]);
const TypeS = z.enum(["problem", "curiosity", "educational", "contrarian", "mistake", "question", "story", "authority"]);
const PartS = z.enum(["hook", "intro", "main", "value", "cta"]);
const Brief = z.object({
  topic: z.string().trim().min(3).max(1500), category: short, goal: short, audience: z.array(short).min(1).max(12), tone: short,
  format: FormatS, length: z.number().int().min(5).max(180), cta: short, language: lang, hook: short.optional(), notes: z.string().max(2500).optional(),
});
const SceneIn = z.object({
  id: str, part: PartS, seconds: z.number().min(0).max(600), film: str.max(3000), camera: str.max(1000), movement: str.max(1000), spoken: str.max(4000), overlay: str.max(1000), material: str.max(1000),
});
const Scenes = z.array(SceneIn).min(1).max(40);
const HookOut = z.object({ type: str, text: str, overlay: str });
const CaptionOut = { caption: str, altCaption: str, cta: str, hashtags: z.array(str), keywords: z.array(str), firstComment: str };
const CAPTION_EXAMPLE = `"caption":"...","altCaption":"...","cta":"...","hashtags":["#..."],"keywords":["..."],"firstComment":"..."`;

const trimOverlay = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 2).join("\n");
const cleanHooks = (hs: z.infer<typeof HookOut>[]): Hook[] =>
  hs.filter((h) => h.text.trim()).map((h) => ({ type: nearest(HOOK_TYPES.map((t) => t.id), h.type), text: h.text.trim(), overlay: trimOverlay(h.overlay) }));
const toExtras = (o: { caption: string; altCaption: string; cta: string; hashtags: string[]; keywords: string[]; firstComment: string }, title: string): Extras => ({
  title, caption: o.caption, altCaption: o.altCaption, cta: o.cta, firstComment: o.firstComment,
  hashtags: o.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" "), keywords: o.keywords.join(", "),
});

export type NewIdea = Omit<Idea, "id" | "fav" | "demo" | "createdAt" | "updatedAt">;

export const TASKS = {
  ideas: task({
    input: z.object({ topic: z.string().trim().max(1500), categories: z.array(short).min(1).max(12), count: z.number().int().min(1).max(12), audience: z.array(short).min(1).max(12), language: lang, avoid: z.array(short).max(80) }),
    output: z.object({ ideas: z.array(z.object({ title: str, hook: str, audience: str, problem: str, value: str, category: str, goal: str, format: str, length: z.number(), cta: str })) }),
    example: `{"ideas":[{"title":"...","hook":"...","audience":"...","problem":"...","value":"...","category":"...","goal":"...","format":"talking","length":30,"cta":"..."}]}`,
    prompt: ideasPrompt,
    finish: (o, i): { ideas: NewIdea[] } | null => {
      const ideas = o.ideas.filter((x) => x.title.trim() && x.hook.trim()).map((x) => ({
        ...x, category: nearest(CATEGORIES, x.category, i.categories[0]), goal: nearest(REEL_GOALS, x.goal),
        format: (FORMATS.find((f) => [f.id, f.label.toLowerCase()].includes(x.format.toLowerCase()))?.id ?? "talking") as Format,
        length: LENGTHS.reduce((a, b) => (Math.abs(b - x.length) < Math.abs(a - x.length) ? b : a)),
      }));
      return ideas.length ? { ideas } : null;
    },
    demo: demoIdeas,
  }),
  reel: task({
    input: z.object({ brief: Brief }),
    output: z.object({ title: str, scenes: z.array(z.object({ part: PartS, seconds: z.number(), film: str, camera: str, movement: str, spoken: str, overlay: str, material: str })), hooks: z.array(HookOut), ...CaptionOut }),
    example: `{"title":"...","scenes":[{"part":"hook","seconds":3,"film":"...","camera":"...","movement":"...","spoken":"...","overlay":"...","material":"..."}],"hooks":[{"type":"problem","text":"...","overlay":"..."}],${CAPTION_EXAMPLE}}`,
    prompt: (i) => reelPrompt(i.brief),
    finish: (o, { brief }): { title: string; scenes: Scene[]; hooks: Hook[]; extras: Extras } | null => {
      const parts = plan(brief.length), hooks = cleanHooks(o.hooks);
      const silent = brief.format === "broll";
      if (o.scenes.length !== parts.length || hooks.length < 5 || o.scenes.some((s) => !(silent ? s.overlay : s.spoken).trim())) return null;
      const scenes = o.scenes.map((s, n): Scene => ({ ...s, id: uid(), part: parts[n], overlay: trimOverlay(s.overlay), spoken: silent ? "" : s.spoken.trim() }));
      return { title: o.title, scenes: fitSeconds(scenes, brief.length), hooks, extras: toExtras(o, o.title) };
    },
    demo: (i) => demoReel(i.brief),
  }),
  hooks: task({
    input: z.object({ brief: Brief, types: z.array(TypeS).max(8), avoid: z.array(short).max(60) }),
    output: z.object({ hooks: z.array(HookOut) }),
    example: `{"hooks":[{"type":"problem","text":"...","overlay":"..."}]}`,
    prompt: (i) => hooksPrompt(i.brief, i.types, i.avoid),
    finish: (o): { hooks: Hook[] } | null => { const hooks = cleanHooks(o.hooks); return hooks.length >= 5 ? { hooks } : null; },
    demo: (i) => demoHooks(i.brief.language, i.types, i.avoid),
  }),
  rewrite: task({
    input: z.object({ brief: Brief, scenes: Scenes, index: z.number().int().min(0), instruction: short.min(1) }).refine((v) => v.index < v.scenes.length),
    output: z.object({ options: z.array(str) }),
    example: `{"options":["...","...","..."]}`,
    prompt: (i) => rewritePrompt(i.brief, i.scenes, i.index, i.instruction),
    finish: (o): { options: string[] } | null => { const options = o.options.map((x) => x.trim()).filter(Boolean); return options.length ? { options } : null; },
    demo: (i) => demoRewrite(i.brief.language, i.scenes[i.index]),
  }),
  overlays: task({
    input: z.object({ brief: Brief, scenes: Scenes }),
    output: z.object({ overlays: z.array(str) }),
    example: `{"overlays":["...","..."]}`,
    prompt: (i) => overlaysPrompt(i.brief, i.scenes),
    finish: (o, i): { overlays: string[] } | null => (o.overlays.length === i.scenes.length ? { overlays: o.overlays.map(trimOverlay) } : null),
    demo: (i) => demoOverlays(i.brief.language, i.scenes),
  }),
  shots: task({
    input: z.object({ brief: Brief, scenes: Scenes }),
    output: z.object({ shots: z.array(z.object({ film: str, camera: str, movement: str, material: str })) }),
    example: `{"shots":[{"film":"...","camera":"...","movement":"...","material":"..."}]}`,
    prompt: (i) => shotsPrompt(i.brief, i.scenes),
    finish: (o, i): { shots: Pick<Scene, "film" | "camera" | "movement" | "material">[] } | null => (o.shots.length === i.scenes.length ? o : null),
    demo: (i) => demoShots(i.brief, i.scenes),
  }),
  caption: task({
    input: z.object({ brief: Brief, scenes: Scenes, current: z.string().max(4000) }),
    output: z.object(CaptionOut),
    example: `{${CAPTION_EXAMPLE}}`,
    prompt: (i) => captionPrompt(i.brief, i.scenes, i.current),
    finish: (o): { extras: Extras } | null => (o.caption.trim() ? { extras: toExtras(o, "") } : null),
    demo: (i) => demoCaption(i.brief.language, i.current),
  }),
};
export type TaskName = keyof typeof TASKS;
export type TaskInput<T extends TaskName> = z.infer<(typeof TASKS)[T]["input"]>;
export type TaskResult<T extends TaskName> = { demo: boolean } & NonNullable<ReturnType<(typeof TASKS)[T]["finish"]>>;

/** The chosen task without its precise types, for code that handles all of them alike. */
export const anyTask = (name: unknown) =>
  (typeof name === "string" && Object.hasOwn(TASKS, name) ? TASKS[name as TaskName] : null) as unknown as Task<z.ZodType, z.ZodType, object> | null;
