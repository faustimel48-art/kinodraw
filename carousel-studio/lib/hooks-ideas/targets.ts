import type { Target } from "./types";

/** Where an item can go. The receiving page reads the item by its id and fills in its own form. */
export const TARGETS: { id: Target; label: string; place: string; href: (id: string) => string }[] = [
  { id: "carousel", label: "Create Carousel", place: "Carousel Studio", href: (id) => `/create?idea=${id}` },
];
