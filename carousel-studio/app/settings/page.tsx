"use client";
import { useRef } from "react";
import { toast } from "@/components/ui";
import { errorText, useStatus } from "@/lib/hooks";
import { isPhoneApp, saveFile } from "@/lib/platform";
import { exportBackup, importBackup } from "@/lib/storage";

export default function Page() {
  const s = useStatus();
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="max-w-[68ch] grid gap-10">
      <h1 className="text-4xl">Settings</h1>
      <section>
        <h2 className="text-2xl mb-3">AI</h2>
        {!s ? <p className="text-soft">Checking the connection.</p> : isPhoneApp ? (
          <p>{s.mode === "ai" ? "Claude writes your texts, using your own Claude account. There is no key and no extra bill; each text counts towards your normal Claude limit. The first time, Claude asks whether this page may use it." : "Claude can’t be reached in this view, so you get sample texts. Open the page while signed in to Claude."}</p>
        ) : s.mode === "ai" ? (
          <p>Connected. Texts are written by <code>{s.model}</code>. The key stays on the server and is never sent to the browser.</p>
        ) : s.mode === "locked" ? (
          <p>A key is set, but this app is online without a password, so anyone could use it at your cost. Add <code>APP_PASSWORD</code> to the server’s environment variables and redeploy.</p>
        ) : (
          <>
            <p className="mb-3"><strong>Demo mode is on.</strong> You get fixed sample texts that don’t follow your topic. Everything else works fully. To connect the AI:</p>
            <ol className="list-decimal pl-5 grid gap-1.5">
              <li>Create an API key in the Claude Console at <a className="underline" href="https://platform.claude.com" target="_blank" rel="noreferrer">platform.claude.com</a>. Usage is billed there, separately from a Claude subscription.</li>
              <li>In the app folder, copy <code>.env.example</code> to <code>.env.local</code> and paste the key after <code>ANTHROPIC_API_KEY=</code>. If the app is hosted, add it as an environment variable there, together with <code>APP_PASSWORD</code>.</li>
              <li>Restart the app.</li>
            </ol>
          </>
        )}
      </section>
      <section>
        <h2 className="text-2xl mb-3">Backup</h2>
        <p className="mb-4">{isPhoneApp ? "Carousels, reels, repurposing projects, ideas, content plans, pictures and your Brand Kit are saved with this page in your Claude account and appear on every device you’re signed in on. A backup is an extra copy for you." : "Carousels, reels, repurposing projects, ideas, content plans, pictures and your Brand Kit are saved in this browser on this device. Clearing the browser’s site data deletes them, so download a backup now and then. You also use it to move to another computer."}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-main" onClick={async () => {
            try { await saveFile(await exportBackup(), `creator-os-backup-${new Date().toISOString().slice(0, 10)}.json`); toast("Backup downloaded"); } catch (e) { toast(errorText(e), true); }
          }}>Download backup</button>
          <button className="btn" onClick={() => file.current!.click()}>Restore backup</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = "";
            if (!f) return;
            try { const n = await importBackup(f); toast(`Backup restored: ${n.projects} ${n.projects === 1 ? "project" : "projects"}${n.ideas ? ` and ${n.ideas} saved ideas or collections` : ""} added or updated`); } catch (err) { toast(errorText(err), true); }
          }} />
        </div>
        <p className="hint mt-3">Restoring keeps newer versions of your projects and ideas and replaces the Brand Kit with the one in the backup.</p>
      </section>
    </div>
  );
}
