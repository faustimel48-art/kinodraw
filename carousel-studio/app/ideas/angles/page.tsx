import { Suspense } from "react";
import { Generate } from "@/components/hooks-ideas/Generate";

export default function Page() {
  return <Suspense><Generate kind="angles" /></Suspense>;
}
