import { briefUrl } from "../strategy/handoff";
import type { Target } from "./types";

/** Where an item can go. The receiving page reads the item by its id and fills in its own form; without a page the card opens a dialog. */
export const TARGETS: { id: Target; label: string; place: string; href?: (id: string) => string }[] = [
  { id: "carousel", label: "Create Carousel", place: "Carousel Studio", href: (id) => briefUrl("carousel", { type: "lab", id }) },
  { id: "reel", label: "Create Reel", place: "Reel Studio", href: (id) => briefUrl("reel", { type: "lab", id }) },
  { id: "strategy", label: "Add to Content Strategy", place: "Content Strategy" },
  { id: "repurpose", label: "Repurpose Content", place: "Content Repurposing", href: (id) => `/repurpose/new?from=idea:${id}` },
];
