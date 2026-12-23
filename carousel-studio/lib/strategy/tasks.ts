import { z } from "zod";
import { CTAS, GOALS } from "../options";
import { FORMATS } from "./data";
import { STARTERS } from "./starters";

/**
 * Everything the AI does for the planner. The server route and the phone app run the same definitions:
 * check the input, send system + prompt, check the answer. Without AI, demo() answers.
 */
const text = (max: number) => z.string().trim().max(max);
const FormatSchema = z.enum(["Carousel", "Reel", "Story", "Static Post"]);
const PillarInput = z.object({ name: text(120), description: text(600), purpose: text(600) });
const Brand = { positioning: text(3000), tone: text(100), language: z.enum(["de", "en"]) };

const Post = z.object({
  title: z.string(), topic: z.string(), pillar: z.string(), format: FormatSchema, hook: z.string(), keyMessage: z.string(),
  goal: z.string(), cta: z.string(), purpose: z.string(),
});
export type AiPost = z.infer<typeof Post>;

const SYSTEM = `You plan Instagram content for Bylunalistudio, a studio that offers web design and social media services to beauty businesses: beauty and cosmetic studios, permanent make-up artists, lash and brow artists, nail studios. The readers run such studios. They are excellent at their craft, short on time, and often look less professional online than they are in person. The content should make the studio known, prove its skill, build trust and bring inquiries for its website and social media services.

What makes an idea usable
- It starts from a moment in a studio's real week: the price question in the DMs, no-shows, healed results nobody photographs, the booking link that leads nowhere, the quiet week in January, the client who screenshots a competitor. General social media advice that would suit any business is useless here.
- One post carries one point. The topic names it precisely enough that someone could write the post without asking back.
- The hook is a finished opening line of at most 12 words, provocative, cheeky and natural, the way a sharp, funny expert talks to a colleague. In German use "du" and spoken German.
- The key message is the one sentence the reader should remember.
- The format follows the content: step-by-step or comparison as Carousel, a moment, demonstration or opinion as Reel, questions, votes and glimpses as Story, a single strong statement or visual as Static Post.
- The purpose says in one sentence what this post does for the business at this point of the plan.
- Not every post sells. Service posts follow posts that earned the attention.

Leave out invented numbers, studies, client stories and testimonials, promises of results, medical claims, emojis, markdown, stock phrases, and "not X, but Y" constructions used for effect.

In every post
- pillar: copy one of the given pillar names exactly.
- goal: one of ${GOALS.join(", ")}.
- cta: if one fits, exactly one of ${CTAS.filter((c) => c !== "Custom CTA").join(", ")}; otherwise a short call to action in the content language.
- title: a working title of at most 8 words.`;

const langName = (l: "de" | "en") => (l === "de" ? "German" : "English");
const pillarText = (p: z.infer<typeof PillarInput>[]) => p.map((x) => `- ${x.name}: ${x.description} Purpose: ${x.purpose}`).join("\n");

function define<I extends z.ZodType, O extends z.ZodType>(t: {
  input: I; output: O;
  prompt: (i: z.infer<I>) => string;
  /** The server asks once more when this fails. */
  check: (o: z.infer<O>, i: z.infer<I>) => boolean;
  demo: (i: z.infer<I>) => z.infer<O>;
}) { return { system: SYSTEM, ...t }; }

const PlanInput = z.object({
  ...Brand,
  focus: text(1000).min(3), audience: z.array(text(200)).min(1).max(12), goal: text(200),
  perWeek: z.number().int().min(1).max(7), weeks: z.number().int().min(1).max(4),
  formats: z.array(FormatSchema).min(1), pillars: z.array(PillarInput).min(1).max(20), season: text(500), start: text(10),
  existing: z.array(text(200)).max(60),
});
const PlanOutput = z.object({ title: z.string(), summary: z.string(), weeks: z.array(z.object({ theme: z.string(), focus: z.string(), posts: z.array(Post) })) });

const plan = define({
  input: PlanInput, output: PlanOutput,
  prompt: (i) => `Write a content strategy: ${i.weeks} ${i.weeks === 1 ? "week" : "weeks"} with exactly ${i.perWeek} ${i.perWeek === 1 ? "post" : "posts"} each, in the order they are published, starting on ${i.start}.

Focus: ${i.focus}
${i.season ? `Season or extra topic: ${i.season}\n` : ""}Main business goal: ${i.goal}
Audience: ${i.audience.join(", ")}
Formats to use: ${i.formats.join(", ")}
Brand positioning: ${i.positioning}
Tone: ${i.tone}
Language of all text: ${langName(i.language)}

Content pillars to spread the posts across:
${pillarText(i.pillars)}
${i.existing.length ? `\nAlready planned or published. Do not repeat:\n${i.existing.map((t) => `- ${t}`).join("\n")}\n` : ""}
Each week has its own theme, and the weeks build on each other towards the business goal.
- title: a name for the strategy, at most 8 words.
- summary: 3 to 5 sentences. What the plan is after, how the weeks lead there, and what to watch for while carrying it out.
- weeks.theme: at most 6 words. weeks.focus: one or two sentences on what this week does for the reader and the business.`,
  check: (o, i) => o.weeks.length === i.weeks && o.weeks.every((w) => w.posts.length === i.perWeek),
  demo: (i) => {
    const de = i.language === "de", all = sample(i.pillars, i.language, i.perWeek * i.weeks, i.formats);
    const themes = de
      ? [["Gesehen werden", "Zeigen, dass wir ihren Alltag kennen."], ["Aha-Momente", "Kleine Tipps, die sofort wirken."], ["Vertrauen", "Einblicke in Arbeit und Person."], ["Der nächste Schritt", "Vom Interesse zur Anfrage."]]
      : [["Being seen", "Show that we know her working day."], ["Aha moments", "Small tips that work today."], ["Trust", "A look at the work and the person."], ["The next step", "From interest to inquiry."]];
    return {
      title: i.focus.slice(0, 60),
      summary: de ? "Beispielplan aus dem Demo-Modus. Die Beiträge sind feste Muster und richten sich nicht nach deinem Fokus. Sobald die KI verbunden ist, entsteht hier ein eigener Plan." : "Sample plan from demo mode. The posts are fixed examples and don't follow your focus. Connect the AI to get a plan of your own.",
      weeks: Array.from({ length: i.weeks }, (_, w) => ({ theme: themes[w][0], focus: themes[w][1], posts: all.slice(w * i.perWeek, (w + 1) * i.perWeek) })),
    };
  },
});

const ChatInput = z.object({
  ...Brand,
  question: text(2000).min(1),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: text(4000) })).max(8),
  today: text(10), monthlyGoal: z.number(),
  pillars: z.array(PillarInput).max(20),
  strategy: z.object({ title: text(300), summary: text(3000), audience: z.array(text(200)), goal: text(200), weeks: z.array(z.string().max(1000)) }).nullable(),
  entries: z.array(z.object({ date: text(10), title: text(300), pillar: text(120), format: FormatSchema, status: text(20) })).max(90),
  ideas: z.array(text(200)).max(60),
});
const ChatOutput = z.object({ reply: z.string(), posts: z.array(Post) });

const chat = define({
  input: ChatInput, output: ChatOutput,
  prompt: (i) => `Answer the owner of Bylunalistudio in her content planner. Today is ${i.today}.

Brand positioning: ${i.positioning}
Tone of the content: ${i.tone}
Language of the answer and all content: ${langName(i.language)}, unless she writes in another language.
Monthly goal: ${i.monthlyGoal} posts

Content pillars:
${pillarText(i.pillars) || "none"}

Current strategy: ${i.strategy ? `${i.strategy.title}\n${i.strategy.summary}\nGoal: ${i.strategy.goal}. Audience: ${i.strategy.audience.join(", ")}\n${i.strategy.weeks.join("\n")}` : "none yet"}

Calendar, last and next weeks:
${i.entries.map((e) => `${e.date} | ${e.format} | ${e.pillar} | ${e.status} | ${e.title}`).join("\n") || "empty"}

Ideas already in the library:
${i.ideas.map((t) => `- ${t}`).join("\n") || "none"}

${i.history.length ? `Conversation so far:\n${i.history.map((h) => `${h.role === "user" ? "Owner" : "You"}: ${h.text}`).join("\n")}\n\n` : ""}Her message: ${i.question}

- reply: answers her question directly in plain text, using the calendar and pillars above where they matter. Name real posts, dates and gaps. At most 150 words, longer only for a carousel or reel concept, which is written out slide by slide or shot by shot. Line breaks and lists with "- " are fine.
- posts: every concrete post you suggest, so she can save it with one tap; the reply then does not list them again. For a concept, the one post it describes. Empty if she only asked for an assessment. At most 7.`,
  check: (o) => !!o.reply.trim() && o.posts.length <= 10,
  demo: (i) => {
    const count = (name: string) => i.entries.filter((e) => e.pillar === name).length;
    const rows = [...i.pillars].sort((a, b) => count(a.name) - count(b.name));
    const stats = rows.map((p) => `- ${p.name}: ${count(p.name)}`).join("\n");
    return {
      reply: i.language === "de"
        ? `Demo-Modus: Diese Antwort ist ein Muster und geht nicht auf deine Frage ein. Echt gezählt ist nur dein Kalender der letzten und nächsten Wochen:\n${stats}\n\nDarunter ein paar feste Beispielideen.`
        : `Demo mode: this is a sample and doesn't respond to your question. Only the count from your calendar, last and next weeks, is real:\n${stats}\n\nBelow are a few fixed sample ideas.`,
      posts: sample(rows, i.language, 3, FORMATS),
    };
  },
});

const CaptionInput = z.object({
  ...Brand, title: text(300), topic: text(1500).min(3), pillar: text(120), format: FormatSchema, hook: text(500), keyMessage: text(1000),
  goal: text(200), audience: z.array(text(200)).max(12), cta: text(300),
});
const caption = define({
  input: CaptionInput, output: z.object({ caption: z.string() }),
  prompt: (i) => `Write the Instagram caption for this post.

Title: ${i.title}
Topic: ${i.topic}
Format: ${i.format}
Pillar: ${i.pillar}
Hook in the post: ${i.hook || "none yet"}
Key message: ${i.keyMessage || "follows from the topic"}
Goal: ${i.goal}
Audience: ${i.audience.join(", ")}
Call to action: ${i.cta}
Brand positioning: ${i.positioning}
Tone: ${i.tone}
Language: ${langName(i.language)}

The first line works alone before "more" and does not repeat the hook. The text adds something useful, then ends with the call to action. 60 to 130 words in short paragraphs, at most 2 emojis, no hashtags.`,
  check: (o) => !!o.caption.trim(),
  demo: (i) => ({ caption: i.language === "de" ? `(Demo-Text) ${i.topic}\n\n${i.keyMessage}\n\n${i.cta}`.trim() : `(Demo text) ${i.topic}\n\n${i.keyMessage}\n\n${i.cta}`.trim() }),
});

export const TASKS = { plan, assistant: chat, caption };
export type TaskName = keyof typeof TASKS;
export const isTask = (s: string): s is TaskName => Object.hasOwn(TASKS, s);
export type TaskInput<T extends TaskName> = z.infer<(typeof TASKS)[T]["input"]>;
export type TaskOutput<T extends TaskName> = z.infer<(typeof TASKS)[T]["output"]> & { demo: boolean };

/** The same definitions without their exact types, for running a task that is only known by name. */
export interface AnyTask { system: string; input: z.ZodType; output: z.ZodType; prompt: (i: unknown) => string; check: (o: unknown, i: unknown) => boolean; demo: (i: unknown) => object }
export const taskNamed = (s: string) => (isTask(s) ? (TASKS[s] as unknown as AnyTask) : null);

/** Fixed examples, matched to pillars by their standard name; pillars of her own get whatever is left. */
function sample(pillars: { name: string }[], lang: "de" | "en", n: number, formats: z.infer<typeof FormatSchema>[]): AiPost[] {
  const KEY: Record<string, string> = { education: "Education", problems: "Problems & Solutions", expertise: "Expertise", trust: "Trust & Personal Brand", services: "Services & Offers", inspiration: "Inspiration" };
  const pool = STARTERS[lang], used = new Set<number>();
  return Array.from({ length: n }, (_, k) => {
    const pillar = pillars[k % Math.max(1, pillars.length)]?.name ?? "";
    if (used.size === pool.length) used.clear();
    let at = pool.findIndex((s, j) => !used.has(j) && KEY[s.pillar] === pillar);
    if (at < 0) at = pool.findIndex((_, j) => !used.has(j));
    used.add(at);
    const s = pool[at];
    return { ...s, pillar, format: formats.includes(s.format) ? s.format : formats[k % formats.length] };
  });
}
