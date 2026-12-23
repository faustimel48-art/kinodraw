import type { BrandKit, Lang, Layout, SlideKind, Status } from "./types";

export const AUDIENCES = ["Beauty Studio Owners", "PMU Artists", "Cosmetic Studios", "Lash & Brow Artists", "Nail Studios", "Beauty Entrepreneurs"];
export const GOALS = ["Education", "Authority", "Engagement", "Lead Generation", "Problem Solving", "Brand Awareness", "Trust"];
export const CONTENT_TYPES = [
  "Tips & Tricks", "Common Mistakes", "Step-by-Step Guide", "Problem & Solution", "Myths & Facts",
  "Educational", "Marketing Advice", "Website Advice", "Business Advice", "Before & After Concept",
];
export const TONES = ["Professional", "Modern", "Direct", "Friendly", "Educational", "Confident"];
export const CTAS = ["Follow for more", "Save this post", "Share this post", "Send me a DM", "Visit my website", "Custom CTA"];
export const STATUSES: Status[] = ["Idea", "In Progress", "Completed", "Published"];
export const LANGS: { id: Lang; label: string }[] = [{ id: "de", label: "Deutsch" }, { id: "en", label: "English" }];
export const LAYOUTS: { id: Layout; label: string }[] = [
  { id: "auto", label: "Template default" },
  { id: "top", label: "Text on top" },
  { id: "middle", label: "Text centered" },
  { id: "bottom", label: "Text at bottom" },
  { id: "photo", label: "With photo" },
];
export const KIND_LABEL: Record<SlideKind, string> = { hook: "Hook", problem: "Problem", context: "Context", value: "Value", cta: "CTA" };
export const REGEN_PRESETS = [
  "Generate a stronger hook", "Make this slide shorter", "Make the text more engaging", "Make it more professional",
  "Give me another version", "Make this more educational", "Add a stronger CTA",
];

export const MIN_SLIDES = 5;
export const MAX_SLIDES = 12;

/** Which job each slide has, for any carousel length. */
export function outline(n: number): SlideKind[] {
  return ["hook", "problem", "context", ...Array<SlideKind>(n - 4).fill("value"), "cta"];
}

export const DEFAULT_BRAND: BrandKit = {
  colors: { blush: "#F3D8D3", rose: "#B97A86", mocha: "#493A34", white: "#FFFDFC", cream: "#FAF6F3" },
  logo: "/bl-logo.png",
  handle: "@bylunalistudio",
  fontPair: "template",
  templateId: "editorial",
  layout: "auto",
  cta: "Save this post",
  customCta: "",
  tone: "Direct",
  language: "de",
  logoOnCta: true,
  positioning: "Bylunalistudio is a premium, modern web design and social media service for beauty businesses: beauty and cosmetic studios, permanent make-up artists, lash and brow artists, nail studios. We make studios look as good online as they do in person, and turn attention into bookings. Our content builds awareness and trust, shows our expertise and brings inquiries for website and social media services.",
  voice: "",
};
