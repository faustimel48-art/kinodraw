"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TemplateStrip } from "@/components/TemplatePreview";
import { toast } from "@/components/ui";
import { getBrand, saveBrand } from "@/lib/storage";
import { TEMPLATES } from "@/lib/templates";
import type { BrandKit } from "@/lib/types";

export default function Page() {
  const [brand, setBrand] = useState<BrandKit | null>(null);
  useEffect(() => { getBrand().then(setBrand); }, []);
  if (!brand) return null;
  return (
    <>
      <h1 className="text-4xl mb-2">Templates</h1>
      <p className="text-soft mb-10 max-w-[60ch]">All eight use your Brand Kit. You can switch the template of a finished carousel at any time in the editor.</p>
      <div className="grid xl:grid-cols-2 gap-x-10 gap-y-12">
        {TEMPLATES.map((t) => (
          <section key={t.id}>
            <div className="shadow-slide w-fit max-w-full"><TemplateStrip id={t.id} brand={brand} height={185} /></div>
            <h2 className="text-xl mt-4">{t.name}</h2>
            <p className="text-soft">{t.note}</p>
            <div className="flex gap-2 mt-3">
              <Link href={`/create?template=${t.id}`} className="btn btn-main">Use template</Link>
              <button className="btn" disabled={brand.templateId === t.id} onClick={async () => {
                const b = { ...brand, templateId: t.id };
                await saveBrand(b); setBrand(b); toast(`${t.name} is now your default`);
              }}>{brand.templateId === t.id ? "Your default" : "Make default"}</button>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
