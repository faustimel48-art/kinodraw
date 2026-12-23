import Link from "next/link";
import { formatLabel, REEL_TEMPLATES } from "@/lib/reel/options";

export default function Page() {
  return (
    <>
      <h1 className="text-4xl mb-2">Reel Templates</h1>
      <p className="text-soft mb-6">A template sets format, length and structure. You only add the topic.</p>
      <ul className="grid md:grid-cols-2 gap-x-12">
        {REEL_TEMPLATES.map((t) => (
          <li key={t.id} className="border-t border-line py-6 flex flex-col items-start">
            <h2 className="text-2xl">{t.name}</h2>
            <p className="mt-1.5">{t.text}</p>
            <p className="hint mt-1.5 mb-4">{formatLabel(t.format)}, {t.length} s, {t.category}. For example: {t.example}</p>
            <Link href={`/reels/new?template=${t.id}`} className="btn mt-auto" aria-label={`Use ${t.name}`}>Use template</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
