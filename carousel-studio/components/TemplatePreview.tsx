"use client";
import { useEffect, useState } from "react";
import { fontsReady } from "@/lib/fonts";
import { buildSlides } from "@/lib/templates";
import type { BrandKit, Slide, SlideCopy } from "@/lib/types";
import { SlideThumb, Strip } from "./SlideThumb";

const SAMPLE: SlideCopy[] = [
  { kind: "hook", headline: "Schöne Brows. Und wo bucht man die jetzt?", body: "Genau da springen sie dir ab." },
  { kind: "problem", headline: "Sie will buchen. Und findet nichts.", body: "Kein Preis, kein Ort, kein Link. Also schreibt sie dem Studio, bei dem alles dasteht." },
  { kind: "value", headline: "Ein Link. Ein Ziel.", body: "Dein Bio-Link führt direkt zur Buchung. Alles andere ist ein Umweg, auf dem du Leute verlierst." },
  { kind: "cta", headline: "Speichern. Sonst ist’s weg.", body: "Und beim nächsten Leerlauf Punkt eins abhaken." },
];

export function useSample(id: string, brand: BrandKit) {
  const [slides, set] = useState<Slide[] | null>(null);
  useEffect(() => {
    let live = true;
    fontsReady().then(() => live && set(buildSlides(SAMPLE, id, brand)));
    return () => { live = false; };
  }, [id, brand]);
  return slides;
}

export function TemplatePreview({ id, brand, width }: { id: string; brand: BrandKit; width: number }) {
  const slides = useSample(id, brand);
  return slides ? <SlideThumb slides={slides} index={0} width={width} /> : <span className="block aspect-4/5 bg-cream" />;
}

export function TemplateStrip({ id, brand, height }: { id: string; brand: BrandKit; height: number }) {
  const slides = useSample(id, brand);
  return slides ? <Strip slides={slides} height={height} /> : <div style={{ height }} className="bg-cream" />;
}
