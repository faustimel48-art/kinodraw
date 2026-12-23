"use client";
import { LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Confirm, toast } from "@/components/ui";
import { errorText, useStatus } from "@/lib/hooks";
import { IMPROVEMENTS } from "@/lib/hooks-ideas/options";
import { getItem, runTask, saveItem } from "@/lib/hooks-ideas/store";
import { blank } from "@/lib/hooks-ideas/tasks";
import type { Item } from "@/lib/hooks-ideas/types";
import { Frame, Progress } from "./Frame";

interface Round { from: string; instruction: string; versions: { text: string; change: string }[] }

export function Improve() {
  const params = useSearchParams(), itemId = params.get("item"), given = params.get("hook"), givenTopic = params.get("topic");
  const status = useStatus();
  const [item, setItem] = useState<Item | null>(null);
  const [hook, setHook] = useState(given ?? "");
  const [topic, setTopic] = useState(givenTopic ?? "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [rounds, setRounds] = useState<Round[]>([]);
  const [replace, setReplace] = useState("");
  useEffect(() => { if (itemId) getItem(itemId).then((i) => { if (i) { setItem(i); setHook(i.hook); setTopic(i.topic); } else setError("This hook was deleted. Paste one below."); }); }, [itemId]);

  async function go(instruction: string) {
    const from = hook.trim();
    if (from.length < 3) return setError("Paste a hook first.");
    setBusy(instruction); setError("");
    try {
      const r = await runTask({ task: "improve", hook: from, instruction, topic: topic.trim() }, item ? { language: item.language } : {});
      setRounds((x) => [{ from, instruction, versions: r.versions ?? [] }, ...x]);
    } catch (e) { setError(errorText(e)); }
    setBusy("");
  }
  const save = async (text: string) => {
    try { await saveItem(item ? { ...blank(item), id: blank({}).id, kind: "hook", hook: text, title: item.topic || text, description: "", notes: "", used: false, sent: [], fav: false, demo: undefined, createdAt: Date.now() } : blank({ kind: "hook", hook: text, topic: topic.trim(), title: topic.trim() || text, goal: "Reach" })); toast("Saved to your library"); } catch (e) { toast(errorText(e), true); }
  };
  return (
    <Frame title="Make a hook work harder" text="Paste a hook and choose what should change. Your original always stays next to the new version.">
      <fieldset disabled={!!busy} className="max-w-[940px] grid gap-6">
        <label className="block"><span className="label">Your hook</span><textarea className="field !font-serif text-2xl" rows={2} maxLength={500} value={hook} onChange={(e) => { setHook(e.target.value); setError(""); }} placeholder="Tipps für mehr Kundinnen im Beautystudio" /></label>
        <label className="block"><span className="label">What is the content about? (optional)</span><input className="field" maxLength={1000} value={topic} onChange={(e) => setTopic(e.target.value)} /></label>
        <div role="group" aria-label="What should change">
          <span className="label">What should change?</span>
          <div className="flex flex-wrap gap-2">
            {IMPROVEMENTS.map((x) => <button key={x} className="chip inline-flex items-center gap-2 disabled:opacity-45" disabled={status?.mode === "demo"} onClick={() => go(x)}>{busy === x && <LoaderCircle size={15} className="animate-spin" />}{x}</button>)}
          </div>
        </div>
        <Progress busy={!!busy} error={error} idle="Demo mode can’t rewrite your hook, because there is no AI to read it. Connect the AI in Settings." />
      </fieldset>
      {rounds.map((r, n) => (
        <section key={rounds.length - n} className="mt-12 border-t border-line pt-7 grid md:grid-cols-2 gap-x-12 gap-y-6" aria-label={r.instruction}>
          <div>
            <h2 className="label !font-sans !tracking-normal">Original</h2>
            <p className="font-serif text-[25px] leading-[1.2] text-soft">{r.from}</p>
          </div>
          <div className="grid gap-6">
            <h2 className="label !font-sans !tracking-normal !mb-[-18px]">{r.instruction}</h2>
            {r.versions.map((v, i) => (
              <div key={i}>
                <p className="font-serif font-semibold text-[25px] leading-[1.2]">{v.text}</p>
                <p className="hint mt-1.5">{v.change}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {item && <button className="btn" onClick={() => setReplace(v.text)}>Replace saved hook</button>}
                  <button className="btn" onClick={() => save(v.text)}>Save as new hook</button>
                  <button className="btn" onClick={() => { setHook(v.text); scrollTo({ top: 0, behavior: "smooth" }); }}>Keep working on it</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      {replace && item && <Confirm title="Replace the saved hook?" text={`“${item.hook}” in your library becomes “${replace}”.`} action="Replace hook" onClose={() => setReplace("")} onYes={async () => {
        try { const now = await getItem(item.id); if (!now) throw new Error("This idea was deleted in the meantime. Save the hook as a new one."); setItem(await saveItem({ ...now, hook: replace })); toast("Hook replaced"); } catch (e) { toast(errorText(e), true); }
      }} />}
    </Frame>
  );
}
