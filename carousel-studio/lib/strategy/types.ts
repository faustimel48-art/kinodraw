export type Format = "Carousel" | "Reel" | "Story" | "Static Post";
export type EntryStatus = "Idea" | "Planned" | "In Progress" | "Ready" | "Published";
export type IdeaStatus = "New" | "Scheduled" | "Used";

interface Saved { id: string; createdAt: number; updatedAt: number }

export interface Pillar extends Saved {
  name: string;
  description: string;
  color: string;
  purpose: string;
  audience: string[];
  formats: Format[];
  order: number;
}

/** What a post is about. Calendar entries, ideas and AI suggestions share it, and the studios receive it as the briefing. */
export interface Content {
  title: string;
  topic: string;
  pillarId: string;
  format: Format;
  hook: string;
  keyMessage: string;
  goal: string;
  audience: string[];
  cta: string;
  /** Why this post is in the plan. */
  purpose: string;
  caption: string;
}
/** The carousel or reel made from an entry or idea. */
export interface Links { projectId?: string; reelId?: string }

export interface Entry extends Saved, Content, Links {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  status: EntryStatus;
  strategyId?: string;
}
export interface Idea extends Saved, Content, Links {
  status: IdeaStatus;
  favorite: boolean;
}

export interface StrategyInput {
  focus: string;
  audience: string[];
  goal: string;
  perWeek: number;
  weeks: number;
  start: string;
  formats: Format[];
  pillarIds: string[];
  season: string;
}
export interface PlannedPost extends Content { id: string; week: number; date: string; added?: "calendar" | "library" }
export interface Strategy extends Saved {
  title: string;
  summary: string;
  input: StrategyInput;
  weeks: { theme: string; focus: string }[];
  posts: PlannedPost[];
  demo?: boolean;
}

export interface PlannerSettings { monthlyGoal: number; strategyId?: string; seeded?: boolean }

export type Collections = { pillars: Pillar; strategies: Strategy; entries: Entry; ideas: Idea };
