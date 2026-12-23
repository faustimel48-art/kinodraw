import type { Format, HookType, OverlayStyle, Part, ReelStatus } from "./types";

export const CATEGORIES = [
  "Educational Content", "Website Tips", "Social Media Tips", "Beauty Business Problems", "Common Mistakes", "Marketing Advice",
  "Branding", "Website Design", "Before & After Concepts", "Behind the Scenes", "Personal Branding", "Lead Generation",
];
export const REEL_AUDIENCES = ["PMU Artists", "Cosmetic Studios", "Lash & Brow Artists", "Nail Studios", "Beauty Entrepreneurs", "Self-employed in Beauty"];
export const REEL_GOALS = ["Education", "Authority", "Trust", "Reach", "Personal Branding", "Lead Generation"];
export const LENGTHS = [15, 30, 45, 60, 90];
export const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: "talking", label: "Talking Head", hint: "You speak straight into the camera." },
  { id: "voiceover", label: "Voiceover", hint: "Footage with your voice over it." },
  { id: "broll", label: "B-Roll Reel", hint: "Short clips, the text on screen tells it." },
  { id: "tutorial", label: "Tutorial", hint: "One process, step by step." },
  { id: "screen", label: "Screen Recording", hint: "A website or design on your screen." },
  { id: "story", label: "Storytelling", hint: "A story with a strong start and an insight." },
  { id: "beforeafter", label: "Before & After", hint: "Two versions side by side." },
];
export const PARTS: { id: Part; label: string; hint: string }[] = [
  { id: "hook", label: "Hook", hint: "The first seconds" },
  { id: "intro", label: "Introduction", hint: "The problem or situation" },
  { id: "main", label: "Main content", hint: "Tips, steps, solutions" },
  { id: "value", label: "Value", hint: "The insight she keeps" },
  { id: "cta", label: "CTA", hint: "What to do now" },
];
export const HOOK_TYPES: { id: HookType; label: string }[] = [
  { id: "problem", label: "Problem" }, { id: "curiosity", label: "Curiosity" }, { id: "educational", label: "Educational" }, { id: "contrarian", label: "Contrarian" },
  { id: "mistake", label: "Mistake" }, { id: "question", label: "Question" }, { id: "story", label: "Storytelling" }, { id: "authority", label: "Authority" },
];
export const REEL_STATUSES: ReelStatus[] = ["Idea", "Script Ready", "Ready to Film", "Filmed", "Editing", "Completed", "Published"];
export const OVERLAY_STYLES: { id: OverlayStyle; label: string }[] = [{ id: "blush", label: "Blush box" }, { id: "mocha", label: "Mocha box" }, { id: "serif", label: "Serif on video" }];
export const REWRITES = ["Say it more naturally", "Make it shorter", "Make it cheekier", "Make it clearer", "Add a concrete example"];

export const labelOf = <T extends { id: string; label: string }>(list: T[], id: string) => list.find((x) => x.id === id)?.label ?? id;
export const formatLabel = (f: Format) => labelOf(FORMATS, f);
export const nearest = <T,>(list: readonly T[], v: unknown, fallback = list[0]): T =>
  list.find((x) => String(x).toLowerCase() === String(v).trim().toLowerCase()) ?? fallback;

/** Which job each scene has. */
export function plan(length: number): Part[] {
  const main = ({ 15: 1, 30: 2, 45: 3, 60: 4, 90: 6 } as Record<number, number>)[length] ?? 3;
  return ["hook", "intro", ...Array<Part>(main).fill("main"), "value", "cta"];
}

export interface ReelTemplate { id: string; name: string; text: string; category: string; goal: string; format: Format; length: number; structure: string; example: string }
export const REEL_TEMPLATES: ReelTemplate[] = [
  { id: "mistake", name: "One mistake, one fix", text: "Name a mistake, show what it costs, fix it on the spot.", category: "Common Mistakes", goal: "Education", format: "talking", length: 30, example: "Der Fehler in deiner Bio, der Anfragen kostet", structure: "Name one single mistake in the hook. Show the moment in which it costs an enquiry. Then give the exact fix, with a sample sentence to copy." },
  { id: "roast", name: "Website walkthrough", text: "Walk through a page and say what a new client sees.", category: "Website Tips", goal: "Authority", format: "screen", length: 60, example: "Was eine neue Kundin auf deiner Startseite sucht", structure: "Look at a beauty studio website through the eyes of a new client who has never heard of it. Each main scene is one place on the page: what she looks for there, and what should stand there. Use an own demo page, never a real studio's page without consent." },
  { id: "steps", name: "Three-step tutorial", text: "One small result, three steps, done today.", category: "Social Media Tips", goal: "Education", format: "tutorial", length: 45, example: "Drei Highlights, die jede Kundin vor dem Buchen sucht", structure: "Show the finished result first. Then the steps in the order they are done, one per scene, each doable without a designer." },
  { id: "makeover", name: "Before & after makeover", text: "The same content, designed twice. Explain what changed.", category: "Before & After Concepts", goal: "Trust", format: "beforeafter", length: 30, example: "Gleicher Text, andere Wirkung: ein Startbild", structure: "Show the after image first, then the before. Each main scene names one visible change and why it helps the client decide. If it is a demo and not client work, say so." },
  { id: "myth", name: "Unpopular opinion", text: "Contradict something everyone in the industry repeats.", category: "Marketing Advice", goal: "Reach", format: "talking", length: 30, example: "Du brauchst nicht mehr Follower", structure: "Open with a statement most of the audience would disagree with. Say fairly why people believe it. Then give the reasons for your view, and end with what to do in its place." },
  { id: "story", name: "Moment that changed my mind", text: "A small true story and what you learned from it.", category: "Personal Branding", goal: "Personal Branding", format: "story", length: 60, example: "Warum ich Websites für Beauty-Studios baue", structure: "Start in the middle of a scene, not with an introduction. Leave personal facts you don't know as [placeholders in square brackets] for her to fill in; never invent them. End with one insight that helps the viewer." },
  { id: "day", name: "Behind the scenes", text: "Short clips from your desk, the text carries it.", category: "Behind the Scenes", goal: "Personal Branding", format: "broll", length: 15, example: "So entsteht die Startseite eines PMU-Studios", structure: "Show the real work process in quick clips. Every overlay reveals one decision and its reason, so that the viewer learns something." },
  { id: "checklist", name: "Checklist to save", text: "Points she can check on her own page right away.", category: "Lead Generation", goal: "Lead Generation", format: "voiceover", length: 45, example: "Ist deine Website bereit für neue Kundinnen?", structure: "Each main scene is one yes-or-no question the viewer can answer about her own website or profile, plus what to do when the answer is no. The call to action offers help with the open points." },
];
