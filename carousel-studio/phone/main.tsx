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

const PAGES: Record<string, React.ComponentType> = {
  "/ideas": Overview, "/ideas/generate": () => <Generate kind="ideas" />, "/ideas/hooks": () => <Generate kind="hooks" />, "/ideas/angles": () => <Generate kind="angles" />,
  "/ideas/improve": Improve, "/ideas/library": IdeaLibrary, "/ideas/assistant": Assistant,
  "/": Dashboard, "/create": CreateForm, "/strategy": Strategy, "/projects": Library, "/templates": Templates, "/brand": Brand, "/settings": Settings,
  "/repurpose": Repurpose, "/repurpose/new": NewForm,
};

function App() {
  const path = usePathname(), id = path.match(/^\/projects\/(.+)/)?.[1], rid = path.match(/^\/repurpose\/p\/(.+)/)?.[1];
  const Page = PAGES[path] ?? Dashboard;
  return <Shell>{id ? <Editor key={id} id={id} /> : rid ? <Workspace key={rid} id={rid} /> : <Page key={path} />}</Shell>;
}
// A sandboxed page may not submit forms, and then no submit event fires either. Send that event ourselves.
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest?.("button");
  if (!b?.form || b.type !== "submit" || b.disabled) return;
  e.preventDefault();
  if (b.form.reportValidity()) b.form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: b }));
});

createRoot(document.getElementById("root")!).render(<App />);
