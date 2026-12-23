import { AUDIENCES } from "../options";
import type { Content, EntryStatus, Format, IdeaStatus, Pillar } from "./types";

export const FORMATS: Format[] = ["Carousel", "Reel", "Story", "Static Post"];
export const ENTRY_STATUSES: EntryStatus[] = ["Idea", "Planned", "In Progress", "Ready", "Published"];
export const IDEA_STATUSES: IdeaStatus[] = ["New", "Scheduled", "Used"];
export const PILLAR_COLORS = ["#B97A86", "#493A34", "#D9A79C", "#A9825A", "#8C9A86", "#7D6B8A", "#C9A66B", "#6F8A94"];

const pillar = (id: string, order: number, name: string, description: string, purpose: string, formats: Format[]): Pillar =>
  // The old timestamp lets any later change, on any device, win over the suggestion.
  ({ id, order, name, description, purpose, formats, color: PILLAR_COLORS[order], audience: AUDIENCES, createdAt: 1, updatedAt: 1 });

export const DEFAULT_PILLARS: Pillar[] = [
  pillar("education", 0, "Education", "Helpful knowledge for beauty business owners.", "Be the account she saves, because every post solves something small today.", ["Carousel", "Reel"]),
  pillar("problems", 1, "Problems & Solutions", "Common challenges and how to solve them.", "Show that we know her working day, and that there is a way out.", ["Carousel", "Reel"]),
  pillar("expertise", 2, "Expertise", "Demonstrating knowledge of websites and social media.", "Prove skill with concrete examples, so hiring us feels like the safe choice.", ["Carousel", "Reel", "Static Post"]),
  pillar("trust", 3, "Trust & Personal Brand", "Behind-the-scenes, working process and personal insights.", "Let her get to know the person behind the studio before the first message.", ["Reel", "Story"]),
  pillar("services", 4, "Services & Offers", "Presenting Bylunalistudio's services.", "Turn interest into inquiries for website and social media services.", ["Carousel", "Story", "Static Post"]),
  pillar("inspiration", 5, "Inspiration", "Design inspiration, trends and creative ideas.", "Get shared, and show our taste.", ["Static Post", "Reel", "Carousel"]),
];

export const EMPTY_CONTENT: Content = { title: "", topic: "", pillarId: "", format: "Carousel", hook: "", keyMessage: "", goal: "Education", audience: AUDIENCES, cta: "Save this post", purpose: "", caption: "" };

/** Only the content of an entry, idea or planned post, for copying it into another. */
export const contentOf = (c: Content): Content => ({
  title: c.title, topic: c.topic, pillarId: c.pillarId, format: c.format, hook: c.hook, keyMessage: c.keyMessage,
  goal: c.goal, audience: c.audience, cta: c.cta, purpose: c.purpose, caption: c.caption,
});
