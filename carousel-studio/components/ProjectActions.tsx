"use client";
import { Copy, Download, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { downloadZip } from "@/lib/export";
import { errorText } from "@/lib/hooks";
import { deleteProject, duplicateProject } from "@/lib/storage";
import type { Project } from "@/lib/types";
import { Confirm, toast } from "./ui";

export function ProjectActions({ p, onChange }: { p: Project; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  return (
    <div className="flex">
      <button className="btn btn-icon" disabled={busy} title="Export as ZIP" aria-label={`Export ${p.name}`} onClick={async () => {
        setBusy(true);
        try { await downloadZip(p); toast("ZIP downloaded"); } catch (e) { toast(errorText(e), true); }
        setBusy(false);
      }}>{busy ? <LoaderCircle size={17} className="animate-spin" /> : <Download size={17} />}</button>
      <button className="btn btn-icon" title="Duplicate" aria-label={`Duplicate ${p.name}`} onClick={async () => { await duplicateProject(p); toast("Project duplicated"); onChange(); }}><Copy size={17} /></button>
      <button className="btn btn-icon" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => setAsk(true)}><Trash2 size={17} /></button>
      {ask && <Confirm title="Delete project?" text={`“${p.name}” and its ${p.slides.length} slides will be gone for good.`} action="Delete project"
        onClose={() => setAsk(false)} onYes={async () => { await deleteProject(p.id); toast("Project deleted"); onChange(); }} />}
    </div>
  );
}
