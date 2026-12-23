import { z } from "zod";
import { uid, type Lang } from "../types";
import { demoAngles, demoHooks, demoIdeas } from "./demo";
import { ANGLES, AUDIENCES, FORMATS, GOALS, HOOK_CATEGORIES, IMPROVEMENTS, nearest } from "./options";
import type { Item } from "./types";

/** Everything the AI does in this module. The website's API route and the phone app both run these tasks. */

const s = z.string().trim().max(300);
const long = z.string().trim().max(3000);
const Context = z.object({
  tone: s, language: z.enum(["de", "en"]), cta: s, voice: long, positioning: long,
  pillars: z.array(s).max(20),
  themes: z.array(z.object({ text: s, source: s })).max(20),
  avoid: z.array(s).max(60),
});
const About = z.object({ title: s, description: long, topic: long, hook: s, cta: s, audience: z.array(s).max(12), pillar: s, format: s, goal: s });
export const RequestSchema = z.discriminatedUnion("task", [
  z.object({ task: z.literal("ideas"), context: Context, topic: long, audience: z.array(s).min(1).max(12), pillar: s, goal: s, format: s, count: z.number().int().min(1).max(20) }),
  z.object({ task: z.literal("hooks"), context: Context, topic: long.min(3), audience: z.array(s).min(1).max(12), emotion: s, format: s, category: s, count: z.number().int().min(1).max(20) }),
  z.object({ task: z.literal("angles"), context: Context, topic: long.min(3), audience: z.array(s).min(1).max(12) }),
  z.object({ task: z.literal("improve"), context: Context, hook: z.string().trim().min(3).max(500), instruction: z.enum(IMPROVEMENTS as [string, ...string[]]), topic: long }),
  z.object({ task: z.literal("chat"), context: Context, about: About.optional(), messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(12000) })).min(1).max(30) }),
]);
export type Request = z.infer<typeof RequestSchema>;
export type Context = z.infer<typeof Context>;

const IdeaOut = z.object({
  title: z.string(), description: z.string(), topic: z.string(), audience: z.array(z.string()), pillar: z.string(), format: z.string(), goal: z.string(),
  hook: z.string(), cta: z.string(), angle: z.string(),
});
const HookOut = z.object({ text: z.string(), category: z.string() });
const OUT = {
  ideas: z.object({ ideas: z.array(IdeaOut).min(1) }),
  hooks: z.object({ hooks: z.array(HookOut).min(1) }),
  angles: z.object({ ideas: z.array(IdeaOut).min(1) }),
  improve: z.object({ versions: z.array(z.object({ text: z.string(), change: z.string() })).min(1) }),
  chat: z.object({ reply: z.string(), ideas: z.array(IdeaOut), hooks: z.array(HookOut) }),
};
export const outputSchema = (task: Request["task"]): z.ZodType => OUT[task];

const IDEA_JSON = `{"title":"...","description":"...","topic":"...","audience":["..."],"pillar":"...","format":"...","goal":"...","hook":"...","cta":"...","angle":"..."}`;
/** For the phone app, where the answer's shape can only be described in words. */
export const FORMAT: Record<Request["task"], string> = {
  ideas: `{"ideas":[${IDEA_JSON}]}`,
  angles: `{"ideas":[${IDEA_JSON}]}`,
  hooks: `{"hooks":[{"text":"...","category":"..."}]}`,
  improve: `{"versions":[{"text":"...","change":"..."}]}`,
  chat: `{"reply":"...","ideas":[${IDEA_JSON}],"hooks":[{"text":"...","category":"..."}]}`,
};

export const SYSTEM = `You are the content strategist of Bylunalistudio, a studio that offers website design and social media services to beauty businesses. Your work are content ideas and opening hooks for its Instagram.

Who reads it
Owners of beauty studios, permanent make-up artists, lash and brow artists, nail studios and cosmetic studios. They are excellent at their craft and between two clients all day. They know: DMs asking only "how much?", clients who don't show up, a website that was never finished, a feed of before-and-afters that gets likes from colleagues and no bookings, prices they are afraid to publish, competitors who look more professional with weaker work. The content should leave them thinking "she understands my business and knows what she is doing".

What makes an idea good
- It could not be posted by a studio for any other industry. Name the treatment, the booking moment, the page of the website, the kind of DM. If replacing "beauty studio" with "restaurant" still works, throw it away.
- It has one point, and the point is useful even to someone who never becomes a client.
- Ideas in one answer differ in problem and angle, not only in wording.
- It fits Bylunalistudio's field: websites, online booking, Instagram, branding, winning clients. No advice on treatments, hygiene, law or medicine.

What makes a hook good
- Clear at first reading, specific, spoken language. Cheeky and a little provocative, never mean.
- At most 12 words for a carousel or post, at most 14 for something said aloud in a reel. Shorter is better.
- The content can really deliver what the hook opens. Curiosity comes from a precise detail left open, not from withheld nonsense.
- In German use "du" and the German people speak, with correct umlauts, not translated English.

Never
- Invented numbers, studies, client stories, testimonials, credentials or experiences of the owner. Where a personal fact is needed, leave a [placeholder in square brackets].
- A claim that something is trending, new or "what the algorithm wants". You have no live data. Themes the user noted herself may be used, as her observation with her source.
- Promised results, "secret", "nobody tells you", "you won't believe", false urgency, clickbait.
- Stock phrases such as "game changer", "take it to the next level", "In der heutigen digitalen Welt", "Wusstest du schon", and "not X, but Y" constructions used for effect. No emojis, hashtags or markdown.`;

const lang = (l: Lang) => (l === "de" ? "German" : "English");
const list = (a: string[]) => a.map((x) => `- ${x}`).join("\n");

function contextText(c: Context) {
  return `Language of all text the audience reads or you say to the user: ${lang(c.language)}
Tone: ${c.tone}${c.positioning ? `\nHow she positions Bylunalistudio: ${c.positioning}` : ""}
Her usual call to action: ${c.cta}${c.voice ? `\nHer own notes on her brand voice, which win over the general style above:\n<voice>\n${c.voice}\n</voice>` : ""}${
    c.themes.length ? `\nThemes she noted herself:\n${list(c.themes.map((t) => `${t.text}${t.source ? ` (her source: ${t.source})` : ""}`))}` : ""}`;
}
const fields = (c: Context) => `Fields of an idea
- title: a working title of at most 9 words
- description: two sentences: the concrete situation it starts from, and what the reader takes away
- topic: the topic in a few words
- audience: one or two of: ${AUDIENCES.join(", ")}
- pillar: exactly one of: ${c.pillars.join(", ")}
- format: exactly one of: ${FORMATS.join(", ")}
- goal: exactly one of: ${GOALS.join(", ")}
- hook: the opening line, right for that format
- cta: one sentence that follows from the content
- angle: exactly one of: ${ANGLES.map((a) => a.id).join(", ")}
The names in pillar, format, goal, audience and angle stay in English as listed.`;
const categories = () => HOOK_CATEGORIES.map((h) => `- ${h.id}: ${h.hint}`).join("\n");

export function prompt(r: Request): string {
  const c = r.context, base = contextText(c);
  const avoid = c.avoid.length ? `\n\nShe already has these. Don't repeat them or reword them:\n${list(c.avoid)}` : "";
  if (r.task === "ideas") return `Develop exactly ${r.count} content ideas.

Topic or keyword: ${r.topic || "open, choose what matters most to this audience"}
Target audience: ${r.audience.join(", ")}
Content pillar: ${r.pillar || "choose the best fit for each idea"}
Goal: ${r.goal || "choose the best fit for each idea"}
Format: ${r.format || "choose the best fit for each idea"}
${base}${avoid}

${fields(c)}`;
  if (r.task === "hooks") return `Write exactly ${r.count} different hooks.

Topic: ${r.topic}
Target audience: ${r.audience.join(", ")}
Feeling the hook should trigger: ${r.emotion || "whatever suits the topic"}
Format: ${r.format}
Category: ${r.category || "mix the categories"}
${base}${avoid}

The categories
${categories()}

Each hook starts differently and picks up another detail of the topic. "text" is the hook, "category" the category's English name from the list.`;
  if (r.task === "angles") return `Show how one topic becomes ten different pieces of content. Write exactly ${ANGLES.length} ideas, one for each angle, in this order:
${ANGLES.map((a) => `- ${a.id}: ${a.hint}`).join("\n")}

Topic: ${r.topic}
Target audience: ${r.audience.join(", ")}
${base}

Each piece makes a point of its own; someone who sees all ten learns ten things. Spread them over several formats and goals.

${fields(c)}`;
  if (r.task === "improve") return `Rework this hook.

<hook>${r.hook}</hook>
${r.topic ? `It opens content about: ${r.topic}\n` : ""}What to do: ${r.instruction}
${base}

${r.instruction === "Generate alternative versions" ? "Write 5 versions that keep the subject and each take another way in." : "Write 2 versions that do this and keep everything else that works."} Keep her point. If the hook promises something no content could deliver, tone that down. If a detail is missing, use a [placeholder] and don't invent it.
"text" is the new hook, in the language of the original. "change" says in at most 12 words, in ${lang(c.language)}, what is different and why it helps.`;
  return `You are talking to Bylunalistudio's owner inside her content tool. Answer her last message.

${base}
${r.about ? `\nThe idea she has open:\n<idea>\n${JSON.stringify(r.about)}\n</idea>\n` : ""}
<conversation>
${r.messages.map((m) => `<${m.role}>${m.text}</${m.role}>`).join("\n")}
</conversation>

- Everything that is a content idea goes into "ideas", every single hook into "hooks"; the tool shows them as cards she can save. If she names a number, deliver that number, at most 20. Leave the lists empty when she asked for something else.
- "reply" is your answer in plain text, with line breaks where they help. When cards follow, one or two sentences are enough; don't repeat the cards. A carousel concept goes slide by slide into the reply, and as one idea into the list. A series: say in the reply how the parts build on each other, one idea per part.
- If she asks what is trending, say that you have no live data and that she can note themes with a source on the dashboard.

${fields(c)}

Categories for hooks
${categories()}`;
}

export function blank(p: Partial<Item>): Item {
  const now = Date.now();
  return {
    id: uid() + uid(), type: "item", kind: "idea", title: "", description: "", topic: "", audience: [AUDIENCES[0]], pillar: "", format: FORMATS[0], goal: GOALS[2],
    hook: "", cta: "", tone: "", language: "de", notes: "", collections: [], fav: false, used: false, sent: [], createdAt: now, updatedAt: now, ...p,
  };
}

export interface Result { demo: boolean; items: Item[]; reply?: string; versions?: { text: string; change: string }[] }

/** Turns the AI's answer into the items the app stores. */
export function finish(r: Request, raw: unknown, demo = false): Result {
  const c = r.context, common = { tone: c.tone, language: c.language, cta: c.cta, demo: demo || undefined };
  const d = raw as Partial<z.infer<typeof OUT.chat>> & Partial<z.infer<typeof OUT.improve>>;
  const about = r.task === "chat" ? r.about : undefined;
  const audience = "audience" in r ? r.audience : about?.audience ?? [AUDIENCES[0]];
  const topic = "topic" in r ? r.topic : about?.topic ?? "";
  const ideas = (d.ideas ?? []).map((i, n) => blank({
    ...common, title: i.title.trim(), description: i.description.trim(), topic: topic || i.topic.trim(), hook: i.hook.trim(), cta: i.cta.trim() || c.cta,
    audience: i.audience.length ? [...new Set(i.audience.map((a) => nearest([...audience, ...AUDIENCES], a)))] : audience,
    pillar: (r.task === "ideas" && r.pillar) || nearest(c.pillars, i.pillar), format: (r.task === "ideas" && r.format) || nearest(FORMATS, i.format),
    goal: (r.task === "ideas" && r.goal) || nearest(GOALS, i.goal, "Education"),
    angle: r.task === "angles" ? ANGLES[n]?.id : nearest(ANGLES.map((a) => a.id), i.angle),
  }));
  const hooks = (d.hooks ?? []).map((h) => blank({
    ...common, kind: "hook", title: topic || h.text.trim(), topic, hook: h.text.trim(), audience, pillar: about?.pillar || "", goal: about?.goal || "Reach",
    format: r.task === "hooks" ? r.format : about?.format || FORMATS[0],
    hookCategory: (r.task === "hooks" && r.category) || nearest(HOOK_CATEGORIES.map((x) => x.id), h.category),
  }));
  return { demo, items: [...ideas, ...hooks].filter((i) => i.hook), reply: d.reply?.trim(), versions: d.versions?.map((v) => ({ text: v.text.trim(), change: v.change.trim() })) };
}

/** Whether the AI delivered as many as asked for. */
export const complete = (r: Request, raw: unknown) => {
  const d = raw as { ideas?: unknown[]; hooks?: unknown[] };
  if (r.task === "ideas") return d.ideas?.length === r.count;
  if (r.task === "hooks") return d.hooks?.length === r.count;
  return r.task !== "angles" || d.ideas?.length === ANGLES.length;
};

/** Fixed samples without an AI. Rewriting and the assistant have no honest sample, so they say what they need. */
export function demo(r: Request): Result | { error: string } {
  if (r.task === "ideas") return finish(r, { ideas: demoIdeas(r.context.language, r.count, r.format, r.goal) }, true);
  if (r.task === "hooks") return finish(r, { hooks: demoHooks(r.context.language, r.count, r.category) }, true);
  if (r.task === "angles") return finish(r, { ideas: demoAngles(r.context.language) }, true);
  return { error: r.task === "improve" ? "Rewriting your hook needs the AI. Connect it in Settings." : "The assistant needs the AI. Connect it in Settings." };
}
