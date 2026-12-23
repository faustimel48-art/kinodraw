import { fontsReady } from "./fonts";
import { outline } from "./options";
import { saveProject } from "./storage";
import { buildSlides } from "./templates";
import { uid, type Brief, type BrandKit, type Extras, type Lang, type Project, type SlideCopy, type SlideKind } from "./types";

export const PLACEHOLDER: Record<Lang, Record<SlideKind, [string, string]>> = {
  de: {
    hook: ["Dein Hook steht hier", ""], problem: ["Welches Problem kennt sie?", "Beschreib eine Situation aus ihrem Alltag."],
    context: ["Warum passiert das?", "Erklär den Grund in ein, zwei Sätzen."], value: ["Ein konkreter Tipp", "Mit Beispiel, das sie heute umsetzen kann."],
    cta: ["Was soll sie jetzt tun?", ""],
  },
  en: {
    hook: ["Your hook goes here", ""], problem: ["Which problem does she know?", "Describe a moment from her working day."],
    context: ["Why does it happen?", "Explain the reason in a sentence or two."], value: ["One concrete tip", "With an example she can use today."],
    cta: ["What should she do now?", ""],
  },
};
export const emptyCopies = (b: Brief): SlideCopy[] =>
  outline(b.slides).map((kind) => ({ kind, headline: PLACEHOLDER[b.language][kind][0], body: PLACEHOLDER[b.language][kind][1] }));
export const EMPTY_EXTRAS: Extras = { title: "", caption: "", altCaption: "", cta: "", hashtags: "", keywords: "", firstComment: "" };

export async function createProject(brief: Brief, brand: BrandKit, templateId: string, r: { slides: SlideCopy[]; extras: Extras; demo?: boolean } | null): Promise<Project> {
  await fontsReady();
  const now = Date.now();
  const copies = (r?.slides ?? emptyCopies(brief)).map((s, i) => (i === 0 && brief.hook ? { ...s, headline: brief.hook } : s));
  const p: Project = {
    id: uid() + uid(), name: r?.extras.title || brief.topic.slice(0, 70), brief, templateId, demo: r?.demo,
    status: r ? "In Progress" : "Idea", slides: buildSlides(copies, templateId, brand),
    extras: r?.extras ?? EMPTY_EXTRAS, createdAt: now, updatedAt: now,
  };
  await saveProject(p);
  return p;
}
