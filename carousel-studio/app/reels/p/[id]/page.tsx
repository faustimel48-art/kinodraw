import { ReelEditor } from "@/components/reel/ReelEditor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ReelEditor id={(await params).id} />;
}
