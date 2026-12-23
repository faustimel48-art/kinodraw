import type { Lang } from "../types";
import { CATEGORIES, FORMATS, formatLabel, HOOK_TYPES, LENGTHS, plan, REEL_GOALS } from "./options";
import { plain } from "./text";
import type { Format, HookType, ReelBrief, Scene } from "./types";

export const REEL_SYSTEM = `You develop Instagram Reels for Bylunalistudio. One woman runs it; she offers web design, websites and social media services to beauty, cosmetic and PMU studios, and she films and speaks these reels herself. Her viewers run such studios: PMU artists, cosmetic studios, lash and brow artists, nail studios, self-employed women in beauty. They are excellent at their craft, short on time, and often look less professional online than they are in person.

What every reel is for
Viewers should think "she understands my business and knows what she is doing". That comes from specific advice they can use, not from advertising. Her services may appear where they are the natural next step, never as a pitch in the middle. Across several ideas, mix teaching, showing expertise, showing the person, and inviting enquiries.

How it sounds
- Written to be spoken: the way a sharp, funny expert talks to a colleague. Everyday words, direct address, one thought per sentence, rarely more than 12 words in one. It should survive being read out loud without stumbling.
- Hooks are cheeky, provocative and specific: a claim, an uncomfortable truth or a question nobody dares to ask out loud. Under 14 words. No greeting, no "In this video".
- In German use "du" and natural spoken German with correct umlauts, contractions included ("hab", "ist's"), not translated English. All text for her, filming instructions too, is in the requested language.
- Follow the requested tone within that voice.

What to leave out
- Invented numbers, studies, trends, market facts, client stories, testimonials or details of her life. Where a personal fact is needed, leave a [placeholder in square brackets]. Do not call anything a trend.
- Stock phrases such as "In today's digital world", "Did you know", "game changer", "take it to the next level", "In der heutigen digitalen Welt", "Wusstest du schon", "auf das nächste Level", "Hand aufs Herz", and "not X, but Y" constructions used for effect.
- Promises of results, medical claims, emojis in speech or on screen.

Fields
- spoken: exactly what she says, marked up for speaking: *word* for emphasis (one or two per scene), | for a short pause, || for a long one. Nothing else in it, no stage directions.
- overlay: text on screen. One or two lines separated by a line break, at most 28 characters per line, the most important word or phrase in *asterisks*. It sums up or sharpens what is said and does not repeat it word for word. The first line carries the point.
- film: what is in the picture, concrete enough to film alone with a phone in a home office or studio. camera: the framing or angle. movement: how camera or person moves, or that nothing moves. material: things needed for this scene, separated by commas, or empty.`;

const langName = (l: Lang) => (l === "de" ? "German" : "English");
const FORMAT_RULES: Record<Format, string> = {
  talking: "She speaks into the camera in every scene. Vary framing and place a little between scenes so that cuts feel intended.",
  voiceover: "She is heard, not seen speaking. Each scene shows footage that matches what is said at that moment.",
  broll: "Nobody speaks: spoken is an empty string in every scene. The overlays alone tell the complete story, one thought per clip, readable in the scene's time.",
  tutorial: "One process in the right order. Every main scene is one step, showing the hand movement or click while she explains it.",
  screen: "The picture is her screen. Say in film which page is open, where the cursor goes and what to zoom into. The hook may show her face.",
  story: "A story that starts in the middle of a moment, has a turn and ends in an insight. Use placeholders for personal facts.",
  beforeafter: "A visual comparison. The picture shows the same section in two versions; each main scene names one visible difference and what it changes for the client.",
};

export function briefText(b: ReelBrief) {
  return [
    `Topic: ${b.topic}`, b.hook && `Hook she has chosen, keep its wording for the first scene: ${b.hook}`, b.notes && `Notes: ${b.notes}`,
    `Category: ${b.category}`, `Goal: ${b.goal}`, `Audience: ${b.audience.join(", ")}`, `Tone: ${b.tone}`, `Call to action: ${b.cta}`,
    `Format: ${formatLabel(b.format)}. ${FORMAT_RULES[b.format]}`, `Length: ${b.length} seconds`, `Language of all text: ${langName(b.language)}`,
  ].filter(Boolean).join("\n");
}
const scenesText = (scenes: Scene[]) => `<scenes>\n${scenes.map((s, i) => `<scene number="${i + 1}" part="${s.part}" seconds="${s.seconds}">\n<film>${s.film}</film>\n<spoken>${s.spoken}</spoken>\n<overlay>${s.overlay}</overlay>\n</scene>`).join("\n")}\n</scenes>`;

const HOOK_RULES = `Hook types (use the id):
- problem: names a pain she knows from her working day
- curiosity: opens a gap that has to be closed
- educational: promises one concrete thing to learn
- contrarian: contradicts what the industry repeats
- mistake: points at something she is probably doing right now
- question: asks what she has never asked herself
- story: drops her into a moment
- authority: shows a professional eye, without invented numbers or claims
Every hook has type, text (what is said, no marks) and overlay (the short version on screen).`;

const CAPTION_RULES = `- caption: opens with a line that works alone before "more", adds something the reel does not say (a reason, an example, a next step), ends with the call to action. 50 to 120 words, with paragraphs, at most 2 emojis.
- altCaption: a different angle in at most 40 words.
- cta: one sentence that can be used on its own.
- hashtags: 6 to 10, each starting with #, niche and mid-size, in the language of the post. No generic ones such as #love or #instagood.
- keywords: 6 to 10 search phrases this audience would really type.
- firstComment: a question that is easy to answer from experience.`;

export interface IdeasInput { topic: string; categories: string[]; count: number; audience: string[]; language: Lang; avoid: string[] }
export const ideasPrompt = (i: IdeasInput) => `Develop ${i.count} reel ideas.

${i.topic ? `Topic or starting point: ${i.topic}` : "No topic given: choose the subjects yourself, from everyday situations in these studios."}
Audience: ${i.audience.join(", ")}
Language of all text: ${langName(i.language)}
Use only these categories${i.categories.length > 1 ? ", spread across them" : ""}: ${i.categories.join("; ")}
${i.avoid.length ? `\nShe already has these. Do not repeat them or their angle:\n${i.avoid.map((t) => `- ${t}`).join("\n")}\n` : ""}
Each idea needs one concrete takeaway that a viewer can use the same day. Test it: if the title would also fit a restaurant or a gym, it is too generic. Vary goal, format and length to suit the idea.

- title: working title, at most 9 words
- hook: the first spoken sentence
- audience: who exactly, in a few words, more specific than the list above
- problem: the situation it addresses, one sentence
- value: the takeaway, one sentence that already contains the advice
- category: one of the categories above, spelled the same
- goal: one of ${REEL_GOALS.join(", ")}
- format: one of ${FORMATS.map((f) => `${f.id} (${f.label})`).join(", ")}
- length: one of ${LENGTHS.join(", ")}
- cta: a natural call to action, one short sentence`;

export function reelPrompt(b: ReelBrief) {
  const parts = plan(b.length);
  return `Write a complete reel that she can film as it stands.

${briefText(b)}

Scenes in this order, exactly ${parts.length}, with these parts:
${parts.map((p, i) => `${i + 1}. ${p}`).join("\n")}
- hook: the first seconds. intro: the problem or situation. main: the information, tips or solutions, one per scene. value: the insight that stays. cta: one natural call to action.

${b.format === "broll" ? "The overlays together have" : `Everything spoken together has at most ${Math.round(b.length * 2.3)} words, so that it fits ${b.length} seconds. Overlays have`} to be readable in time.
seconds: the length of each scene in whole seconds; together about ${b.length}.

${HOOK_RULES}
hooks: 8 alternatives for the first scene, one of each type.

Also write:
- title: working title, at most 9 words
${CAPTION_RULES}`;
}
export const hooksPrompt = (b: ReelBrief, types: HookType[], avoid: string[]) => {
  const list = types.length ? types : HOOK_TYPES.map((h) => h.id);
  const n = Math.max(8, list.length);
  return `Write ${n} different hooks for this reel, of these types${list.length > 1 ? ", spread evenly" : ""}: ${list.join(", ")}.

${briefText(b)}
${avoid.length ? `\nAlready there, write new ones:\n${avoid.map((t) => `- ${t}`).join("\n")}\n` : ""}
${HOOK_RULES}`;
};
export const rewritePrompt = (b: ReelBrief, scenes: Scene[], index: number, instruction: string) => `Give 3 alternative wordings for what she says in scene ${index + 1} of this reel. The other scenes stay as they are, so each version has to fit between them and into about ${scenes[index].seconds} seconds.

${briefText({ ...b, hook: undefined })}

${scenesText(scenes)}

What to change: ${instruction}

options: 3 versions of spoken that clearly differ from each other, with marks for emphasis and pauses.`;
export const overlaysPrompt = (b: ReelBrief, scenes: Scene[]) => `Write new text overlays for this reel, one for each of the ${scenes.length} scenes, in order. Read one after the other without sound, they still have to make sense.

${briefText(b)}

${scenesText(scenes)}

overlays: exactly ${scenes.length} strings.`;
export const shotsPrompt = (b: ReelBrief, scenes: Scene[]) => `Plan new pictures for this reel. What she says and the overlays stay. One entry for each of the ${scenes.length} scenes, in order, with film, camera, movement and material. Suggest something other than the current film texts.

${briefText(b)}

${scenesText(scenes)}

shots: exactly ${scenes.length} entries.`;
export const captionPrompt = (b: ReelBrief, scenes: Scene[], current: string) => `Write the post text for this finished reel.

${briefText(b)}

<reel>
${scenes.map((s) => plain(s.spoken) || s.overlay).join("\n")}
</reel>
${current ? `\nThe current caption, write a clearly different one:\n<caption>${current}</caption>\n` : ""}
${CAPTION_RULES}`;
