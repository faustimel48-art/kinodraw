# Mein Keto-Plan

Persönliche Keto-Ernährungs-App: Tagesübersicht, Wochenplan, Rezepte, Einkaufsliste, Tracker und Fortschritt. Unabhängig vom restlichen Repository.

```bash
npm install
npm run dev      # lokal starten
npm test         # Rezept-, Planungs-, Einkaufs- und Gesundheitslogik prüfen
npm run build    # fertige App in dist/ (statische Dateien, läuft auf jedem Webspace)
```

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/data` | Zutaten (generiert), Rezepte, optionale Fotos |
| `src/lib/planner.ts`, `generator.ts` | Automatische Planung, Tauschvorschläge, neue Rezepte |
| `src/lib/shopping.ts` | Einkaufsliste, direkt aus dem Wochenplan abgeleitet |
| `src/lib/health.ts` | Ziele und gesundheitliche Warnungen |
| `src/lib/store.ts`, `cloud.ts` | Speicherung im Browser bzw. im Claude-Konto |
| `src/pages`, `src/components` | Oberfläche |

## Daten

- **Nährwerte:** USDA National Nutrient Database for Standard Reference, Release 28 (gemeinfrei). `scripts/build_ingredients.py` erzeugt daraus `ingredients.ts`. Kohlenhydrate sind ohne Ballaststoffe angegeben. Einträge mit `est: true` sind Schätzwerte.
- **Preise:** grobe Schätzungen.
- **Zutatenbilder:** Microsoft Fluent Emoji 3D (MIT-Lizenz) und eigene Zeichnungen, erzeugt mit `scripts/build_images.py`.
- **Eigene Fotos:** Datei nach `public/photos` legen und in `src/data/photos.ts` eintragen.

Die App ersetzt keine medizinische Beratung.
