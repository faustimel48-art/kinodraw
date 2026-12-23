export const AUDIENCES = ["Beauty Studio Owners", "PMU Artists", "Lash & Brow Artists", "Nail Studios", "Cosmetic Studios"];
export const GOALS = ["Reach", "Engagement", "Education", "Trust", "Authority", "Leads", "Sales"];
export const FORMATS = ["Carousel", "Reel", "Story", "Static post", "Educational post", "Personal brand content"];
export const PILLARS = ["Website Design", "Social Media Strategy", "Branding", "Client Acquisition", "Beauty Business Tips", "Behind the Scenes"];
export const EMOTIONS = ["Curiosity", "Feeling caught", "Relief", "Pride", "Surprise", "Motivation", "Trust"];
export const HOOK_CATEGORIES: { id: string; label: string; hint: string }[] = [
  { id: "Curiosity", label: "Curiosity hooks", hint: "opens a gap that the content really closes" },
  { id: "Problem", label: "Problem-focused hooks", hint: "names a concrete situation from her working day" },
  { id: "Educational", label: "Educational hooks", hint: "says exactly what she will be able to do" },
  { id: "Mistake", label: "Mistake-based hooks", hint: "points at one specific mistake, without shaming" },
  { id: "Myth", label: "Myth-busting hooks", hint: "contradicts something the industry repeats" },
  { id: "Storytelling", label: "Storytelling hooks", hint: "starts in the middle of a scene" },
  { id: "Contrarian", label: "Contrarian hooks", hint: "takes a clear position that can be defended" },
  { id: "Question", label: "Question hooks", hint: "asks what she has never said out loud" },
  { id: "Authority", label: "Authority hooks", hint: "shows expertise through a precise observation, never through invented credentials" },
  { id: "Emotional", label: "Emotional hooks", hint: "touches a feeling she knows from running her studio" },
];
export const ANGLES: { id: string; hint: string }[] = [
  { id: "Educational angle", hint: "explain how it works" },
  { id: "Problem and solution", hint: "one situation, one way out" },
  { id: "Personal experience", hint: "what Bylunalistudio's owner could tell herself; leave unknown facts as [placeholders]" },
  { id: "Common mistakes", hint: "what goes wrong and the fix" },
  { id: "Behind the scenes", hint: "show the real work process" },
  { id: "Expert perspective", hint: "what a web designer sees that a studio owner doesn't" },
  { id: "Myth versus reality", hint: "what everyone repeats, and what is true" },
  { id: "Before and after", hint: "two versions side by side; a demo, never an invented client" },
  { id: "Practical checklist", hint: "points to tick off today" },
  { id: "Opinion or perspective", hint: "a position with reasons" },
];
export const IMPROVEMENTS = [
  "Make it more specific", "Make it shorter", "Increase curiosity", "Make it more emotional", "Make it more professional",
  "Make it more conversational", "Adapt it for a carousel", "Adapt it for a reel", "Generate alternative versions",
];
export const COLLECTIONS = [
  "Website Design", "Instagram Growth", "Beauty Business Tips", "Branding", "Social Media Strategy", "Client Acquisition", "Website Mistakes", "Behind the Scenes",
];
export const PROMPTS = [
  "Give me 20 content ideas for beauty studio owners.",
  "What are common website mistakes beauty studios make?",
  "Give me hooks about why beauty studios need professional websites.",
  "Give me reel hooks that create curiosity.",
  "Suggest a content series for my target audience.",
];
export const ITEM_PROMPTS = ["Find different angles for this topic.", "Turn this idea into an educational carousel concept.", "Give me five other hooks for this idea."];
export const COUNTS = [3, 5, 8, 10, 15, 20];

/** The AI may write "carousel" or "Reels"; the app stores its own names only. */
export function nearest(list: readonly string[], v: string | undefined, fallback = list[0]): string {
  const n = (v ?? "").trim().toLowerCase();
  if (!n) return fallback;
  return list.find((x) => x.toLowerCase() === n) ?? list.find((x) => n.includes(x.toLowerCase()) || x.toLowerCase().includes(n)) ?? fallback;
}
