import { briefUrl } from "../strategy/handoff";
import type { Target } from "./types";

/** Where an item can go. The receiving page reads the item by its id and fills in its own form; without a page the card opens a dialog. */
export const TARGETS: { id: Target; label: string; place: string; href?: (id: string) => string }[] = [
  { id: "carousel", label: "Create Carousel", place: "Carousel Studio", href: (id) => briefUrl("/create", { type: "lab", id }) },
  { id: "strategy", label: "Add to Content Strategy", place: "Content Strategy" },
];
