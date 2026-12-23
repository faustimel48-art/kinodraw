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
import { Library } from "../components/Library";
import { Shell } from "../components/Shell";
import { usePathname } from "./shims/navigation";

const PAGES: Record<string, React.ComponentType> = { "/": Dashboard, "/create": CreateForm, "/strategy": Strategy, "/projects": Library, "/templates": Templates, "/brand": Brand, "/settings": Settings };

function App() {
  const path = usePathname(), id = path.match(/^\/projects\/(.+)/)?.[1];
  const Page = PAGES[path] ?? Dashboard;
  return <Shell>{id ? <Editor key={id} id={id} /> : <Page key={path} />}</Shell>;
}
// A sandboxed page may not submit forms, and then no submit event fires either. Send that event ourselves.
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest?.("button");
  if (!b?.form || b.type !== "submit" || b.disabled) return;
  e.preventDefault();
  if (b.form.reportValidity()) b.form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: b }));
});

createRoot(document.getElementById("root")!).render(<App />);
