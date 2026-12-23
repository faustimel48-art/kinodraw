import type { RepurposeStatus, SourceKind } from "./types";

export const AUDIENCES = ["Beauty studio owners", "Permanent make-up artists", "Lash and brow artists", "Nail studios", "Cosmetic studios"];
export const OBJECTIVES = ["Education", "Authority", "Trust", "Engagement", "Reach", "Lead Generation", "Brand Awareness"];
export const TONES = ["Professional", "Modern", "Direct", "Friendly", "Educational", "Confident"];
export const PROJECT_STATUSES: RepurposeStatus[] = ["Draft", "In Progress", "Completed"];
export const MAX_SOURCE = 40_000;

export const SOURCES: { id: SourceKind; label: string; field: string; placeholder: string }[] = [
  { id: "text", label: "Text", field: "Original content", placeholder: "Paste any text you want to turn into new posts." },
  { id: "idea", label: "Topic or idea", field: "Your topic or idea", placeholder: "Warum ein Ab-Preis auf der Website Anfragen besser filtert als „Preis auf Anfrage“" },
  { id: "caption", label: "Caption", field: "Existing caption", placeholder: "Paste a caption you have already posted." },
  { id: "article", label: "Blog article", field: "Blog article", placeholder: "Paste the whole article, headings included." },
  { id: "file", label: "Upload", field: "Text from your document", placeholder: "Upload a document above. Its text appears here, so you can check it." },
  { id: "project", label: "From Creator OS", field: "Text from your project", placeholder: "Choose a project above. Its text appears here." },
  { id: "theme", label: "Monthly theme", field: "Theme from your strategy", placeholder: "Choose a month above. Add your own notes here." },
];

/** AI actions. `scope` says which part they may change. */
export const ACTIONS = {
  regenerate: { label: "Regenerate", instruction: "Write a clearly different version with another angle or structure. Keep the core message." },
  shorter: { label: "Shorten", instruction: "Make it noticeably shorter, by about a third. Keep the strongest points." },
  longer: { label: "Expand", instruction: "Expand it by about a third with more explanation or a clearer example. Add nothing the source does not support." },
  hook: { label: "Stronger hook", instruction: "Write a stronger hook: more specific, with real tension, honest about what follows. No clickbait." },
  cta: { label: "Improve CTA", instruction: "Improve the call to action: one concrete step that follows naturally from the content, with a reason, without pressure." },
} as const;
export type ActionId = keyof typeof ACTIONS;
export const toneInstruction = (tone: string) => `Change the tone to: ${tone}. Keep content and structure.`;
