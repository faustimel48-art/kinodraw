import { Suspense } from "react";
import { IdeaLibrary } from "@/components/hooks-ideas/Library";

export default function Page() {
  return <Suspense><IdeaLibrary /></Suspense>;
}
