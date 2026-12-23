import { uid } from "../types";
import type { FormatId, Section, Variation } from "./types";

export interface FieldSpec { key: string; label: string; rows: number; ask: string }
export interface KindSpec {
  key: string;
  label: string;
  /** Repeated parts have a range, everything else appears once. */
  min?: number;
  max?: number;
  ask?: string;
  fields: FieldSpec[];
}
export interface FormatSpec {
  id: FormatId;
  label: string;
  hint: string;
  /** Kinds the "stronger hook" and "improve CTA" actions work on. */
  hook?: string;
  cta?: string;
  rules: string;
  kinds: KindSpec[];
}

const one = (key: string, label: string, rows: number, ask: string): KindSpec => ({ key, label, fields: [{ key: "text", label, rows, ask }] });
const HASHTAGS = one("hashtags", "Hashtags", 2, "6 to 10 hashtags in one line, each starting with #, niche and mid-size, in the language of the post, none generic");

/**
 * The single description of every output format. Prompts, answer schemas, the editor, exports and hand-offs all follow from it.
 */
export const FORMATS: FormatSpec[] = [
  {
    id: "carousel", label: "Instagram Carousel", hint: "Slides, caption and hashtags", hook: "cover", cta: "cta",
    rules: "People decide on the cover whether to swipe. One idea per slide, each slide gives a reason to see the next, none repeats another. Teach or tell a story, whichever suits the source.",
    kinds: [
      { key: "cover", label: "Cover hook", fields: [
        { key: "headline", label: "Headline", rows: 2, ask: "the hook, at most 10 words, specific" },
        { key: "body", label: "Subline", rows: 2, ask: "one short line that opens a gap, or empty" }] },
      { key: "slide", label: "Slide", min: 3, max: 8, ask: "first the situation or problem, then why it matters, then one usable idea per slide", fields: [
        { key: "headline", label: "Headline", rows: 2, ask: "states the point itself, at most 10 words" },
        { key: "body", label: "Text", rows: 4, ask: "at most 40 words" }] },
      { key: "cta", label: "CTA slide", fields: [
        { key: "headline", label: "Headline", rows: 2, ask: "one clear action that follows from the content" },
        { key: "body", label: "Text", rows: 2, ask: "the reason to do it, at most 20 words" }] },
      one("caption", "Caption", 7, "60 to 130 words with paragraphs; the first line works alone; adds something the slides do not say; ends with the call to action"),
      HASHTAGS,
    ],
  },
  {
    id: "reel", label: "Instagram Reel", hint: "Concept, script and scenes", hook: "hook", cta: "cta",
    rules: "Written to be spoken: short sentences, one thought each, no stumbling. All voiceover together takes 30 to 45 seconds, about 75 to 105 words. One person films it with a phone. On-screen text sharpens what is said and does not repeat it word for word.",
    kinds: [
      one("concept", "Reel concept", 3, "two or three sentences: idea, look and why someone watches to the end"),
      { key: "hook", label: "Opening hook", fields: sceneFields("the first sentence, at most 14 words, no greeting") },
      { key: "scene", label: "Scene", min: 3, max: 6, ask: "in order: first the problem or situation, then one point per scene, the last one is the insight that stays", fields: sceneFields("what is said in this scene") },
      { key: "cta", label: "CTA scene", fields: sceneFields("one natural call to action") },
      one("broll", "B-roll suggestions", 5, "4 to 6 extra clips, one per line, each easy to film in a studio or at a desk"),
      one("caption", "Caption", 6, "50 to 120 words with paragraphs; the first line works alone; ends with the call to action"),
      HASHTAGS,
    ],
  },
  {
    id: "stories", label: "Instagram Stories", hint: "3 to 7 stories with stickers", hook: "opener", cta: "cta",
    rules: "Stories are a conversation: personal, quick, one thought per screen, readable in five seconds. Stickers ask something people can answer without thinking long.",
    kinds: [
      { key: "opener", label: "First story", fields: storyFields() },
      { key: "story", label: "Story", min: 1, max: 5, fields: storyFields() },
      { key: "cta", label: "CTA story", fields: storyFields() },
      { key: "poll", label: "Poll", min: 1, max: 2, fields: [
        { key: "question", label: "Question", rows: 2, ask: "a poll question about the viewer's own situation" },
        { key: "options", label: "Answers", rows: 2, ask: "2 to 4 short answers, one per line" }] },
      { key: "box", label: "Question box", min: 1, max: 2, fields: [{ key: "text", label: "Prompt", rows: 2, ask: "a prompt for a question box that is easy to answer" }] },
    ],
  },
  {
    id: "post", label: "Static Post", hint: "One visual with a caption", hook: "overlay", cta: "cta",
    rules: "One picture carries one message, understood in two seconds. The caption gives the depth.",
    kinds: [
      one("concept", "Post concept", 3, "the idea of the post in two sentences"),
      one("visual", "Main visual message", 3, "what the picture shows and what it says without words"),
      one("overlay", "Text overlay", 2, "text on the picture, at most 10 words"),
      one("caption", "Caption", 7, "70 to 140 words with paragraphs; the first line works alone; without the call to action"),
      one("cta", "CTA", 2, "one sentence that follows on from the caption"),
    ],
  },
  {
    id: "linkedin", label: "LinkedIn Post", hint: "Professional and structured", hook: "opening", cta: "cta",
    rules: "Written for business owners who read at their desk: a professional observation, reasoned calmly, in short paragraphs. No hashtag walls, no staged drama, no one-word lines. Address the reader the way the source does.",
    kinds: [
      one("opening", "Opening statement", 3, "one or two sentences that state a clear position before 'see more'"),
      one("message", "Main message", 4, "the core thought in two or three sentences"),
      one("body", "Structured points", 9, "3 to 5 points in a clear structure with line breaks, each with its reasoning, 80 to 160 words"),
      one("cta", "CTA", 2, "a question or next step that invites a professional exchange"),
    ],
  },
  {
    id: "snippets", label: "Short-form Text", hint: "Tips, quotes and short captions",
    rules: "Every piece works on its own, without the others and without the source.",
    kinds: [
      { ...one("tip", "Short tip", 2, "one tip in at most 25 words"), min: 3, max: 5 },
      { ...one("quote", "Quote", 2, "a quotable sentence from the source, word for word or minimally shortened; never attributed to anyone else"), min: 2, max: 3 },
      { ...one("mini", "Mini educational post", 5, "40 to 70 words that explain one thing"), min: 2, max: 3 },
      { ...one("short", "Short caption", 2, "a caption of at most 20 words"), min: 2, max: 4 },
      { ...one("snippet", "Content snippet", 3, "2 or 3 sentences that fit a newsletter, a website or a reply"), min: 2, max: 3 },
    ],
  },
];
function sceneFields(spoken: string): FieldSpec[] {
  return [
    { key: "spoken", label: "Voiceover", rows: 3, ask: spoken },
    { key: "overlay", label: "On-screen text", rows: 2, ask: "one or two lines, at most 28 characters per line" },
    { key: "film", label: "Picture", rows: 2, ask: "what is in the frame, concrete enough to film alone" },
  ];
}
function storyFields(): FieldSpec[] {
  return [
    { key: "text", label: "Story text", rows: 3, ask: "at most 25 words" },
    { key: "visual", label: "Background", rows: 2, ask: "what the picture or clip shows" },
    { key: "sticker", label: "Sticker", rows: 2, ask: "a fitting interactive sticker and its wording (poll, quiz, slider, question, link), or empty" },
  ];
}

export const formatOf = (id: FormatId) => FORMATS.find((f) => f.id === id)!;
export const kindOf = (format: FormatId, kind: string) => formatOf(format).kinds.find((k) => k.key === kind);

/** "Slide 2" for repeated parts, "Caption" for the others. */
export function sectionLabel(v: Pick<Variation, "format" | "sections">, s: Section): string {
  const k = kindOf(v.format, s.kind);
  if (!k?.min) return k?.label ?? s.kind;
  const base = v.format === "carousel" || v.format === "stories" && k.key === "story" || k.key === "scene" ? 2 : 1;
  return `${k.label} ${v.sections.filter((x) => x.kind === s.kind).findIndex((x) => x.id === s.id) + base}`;
}

export const get = (v: Pick<Variation, "sections">, kind: string, field = "text") => v.sections.find((s) => s.kind === kind)?.fields[field]?.trim() ?? "";
export const blank = (k: KindSpec): Section => ({ id: uid(), kind: k.key, fields: Object.fromEntries(k.fields.map((f) => [f.key, ""])) });

/** The AI answers with one key per kind: an object, or a list of objects for repeated kinds. */
export type Answer = Record<string, Record<string, string> | Record<string, string>[]>;
export function toSections(format: FormatId, a: Answer): Section[] {
  return formatOf(format).kinds.flatMap((k) => {
    const list = [a[k.key]].flat().slice(0, k.max ?? 1);
    return list.map((x) => ({ id: uid(), kind: k.key, fields: Object.fromEntries(k.fields.map((f) => [f.key, clean(f.key === "text" && k.key === "hashtags" ? tags(x?.[f.key] ?? "") : (x?.[f.key] ?? ""))])) }));
  });
}
const clean = (s: string) => s.replace(/\r/g, "").trim();
const tags = (s: string) => s.split(/[\s,]+/).filter(Boolean).map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ");
export const complete = (format: FormatId, a: Answer) => formatOf(format).kinds.every((k) => (k.min ? Array.isArray(a[k.key]) && (a[k.key] as unknown[]).length >= k.min : !!a[k.key]));
