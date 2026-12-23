import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./app.css";
import Brand from "../app/brand/page";
import Dashboard from "../app/page";
import Settings from "../app/settings/page";
import Templates from "../app/templates/page";
import Strategy from "../app/strategy/page";
import { CreateForm } from "../components/CreateForm";
import { Editor } from "../components/editor/Editor";
import { Assistant } from "../components/hooks-ideas/Assistant";
import { Generate } from "../components/hooks-ideas/Generate";
import { Improve } from "../components/hooks-ideas/Improve";
import { IdeaLibrary } from "../components/hooks-ideas/Library";
import { Overview } from "../components/hooks-ideas/Overview";
import { Library } from "../components/Library";
import { Home as Repurpose } from "../components/repurpose/Home";
import { NewForm } from "../components/repurpose/NewForm";
import { Workspace } from "../components/repurpose/Workspace";
import { Shell } from "../components/Shell";
import { usePathname } from "./shims/navigation";
import ReelDashboard from "../app/reels/page";
import FilmingChecklist from "../app/reels/checklist/page";
import ReelTemplates from "../app/reels/templates/page";
import { CreateReel } from "../components/reel/CreateReel";
import { Hooks } from "../components/reel/Hooks";
import { Ideas } from "../components/reel/Ideas";
import { ReelEditor } from "../components/reel/ReelEditor";
import { ReelLibrary } from "../components/reel/ReelLibrary";

const PAGES: Record<string, React.ComponentType> = {
  "/": Dashboard, "/create": CreateForm, "/strategy": Strategy, "/projects": Library, "/templates": Templates, "/brand": Brand, "/settings": Settings,
  "/ideas": Overview, "/ideas/generate": () => <Generate kind="ideas" />, "/ideas/hooks": () => <Generate kind="hooks" />, "/ideas/angles": () => <Generate kind="angles" />,
  "/ideas/improve": Improve, "/ideas/library": IdeaLibrary, "/ideas/assistant": Assistant,
  "/repurpose": Repurpose, "/repurpose/new": NewForm,
  "/reels": ReelDashboard, "/reels/new": CreateReel, "/reels/library": ReelLibrary, "/reels/ideas": Ideas, "/reels/hooks": Hooks, "/reels/templates": ReelTemplates, "/reels/checklist": FilmingChecklist,
};
/** Pages for one project. */
const DETAIL: [string, React.ComponentType<{ id: string }>][] = [["/projects/", Editor], ["/reels/p/", ReelEditor], ["/repurpose/p/", Workspace]];

function App() {
  const path = usePathname(), [base, Detail] = DETAIL.find(([b]) => path.startsWith(b)) ?? [];
  const Page = PAGES[path] ?? Dashboard;
  return <Shell>{Detail ? <Detail key={path} id={path.slice(base!.length)} /> : <Page key={path} />}</Shell>;
}
// A sandboxed page may not submit forms, and then no submit event fires either. Send that event ourselves.
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest?.("button");
  if (!b?.form || b.type !== "submit" || b.disabled) return;
  e.preventDefault();
  if (b.form.reportValidity()) b.form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: b }));
});

createRoot(document.getElementById("root")!).render(<App />);
