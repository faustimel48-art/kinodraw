import { Download, Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from '../components/Toast';
import { Confirm, Field, NumInput, Seg } from '../components/ui';
import { INGREDIENT_LIST } from '../data/ingredients';
import { saveProfile } from '../lib/actions';
import { n0, today } from '../lib/format';
import { checkHealth, REFERENCE_KCAL } from '../lib/health';
import { ALLERGEN_LABEL, INGREDIENTS, SLOT_LABEL } from '../lib/nutrition';
import { saveFile } from '../lib/pdf';
import { candidates, SLOTS_BY_COUNT } from '../lib/planner';
import { getMode, normalize, replaceAll, useApp } from '../lib/store';
import type { Allergen, AppState, Diet, MedicalGoal, Profile } from '../types';

const RANGES: Partial<Record<keyof Profile, [number, number, string]>> = {
  age: [10, 120, 'Alter'], heightCm: [100, 250, 'Körpergröße'], weightKg: [25, 400, 'Gewicht'], weeklyBudget: [5, 2000, 'Budget'],
  maxMinutes: [5, 240, 'Zubereitungszeit'], kcalGoal: [300, 8000, 'Kalorienziel'], carbLimit: [5, 200, 'Kohlenhydrate'], proteinGoal: [10, 500, 'Eiweißziel'], fatGoal: [10, 600, 'Fettziel'],
};

export function ProfilePage() {
  const s = useApp();
  const [p, setP] = useState<Profile>(s.profile);
  const [base, setBase] = useState(s.profile);
  // Stand von einem anderen Gerät übernehmen, solange nichts bearbeitet wurde
  if (s.profile !== base && JSON.stringify(s.profile) !== JSON.stringify(base) && JSON.stringify(p) === JSON.stringify(base)) { setBase(s.profile); setP(s.profile); }
  const [add, setAdd] = useState('');
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const med = (v: Partial<MedicalGoal>) => setP((x) => ({ ...x, medical: { ...x.medical, ...v } }));
  const err = (k: keyof Profile): string | undefined => {
    const v = p[k] as number | null, r = RANGES[k]!;
    if (v == null) return k === 'carbLimit' ? 'Bitte einen Wert eingeben.' : undefined;
    return Number.isNaN(v) || v < r[0] || v > r[1] ? `Bitte einen Wert zwischen ${r[0]} und ${n0(r[1])} eingeben.` : undefined;
  };
  const medBad = p.medical.active && (['kcal', 'carbs', 'protein', 'fat'] as const).some((k) => { const v = p.medical[k]; return v != null && (Number.isNaN(v) || v < (k === 'kcal' ? 300 : 0) || v > 8000); });
  const bad = (Object.keys(RANGES) as (keyof Profile)[]).some((k) => err(k)) || medBad;
  const warn = bad ? [] : checkHealth(p);
  const blocked = warn.some((w) => w.level === 'block');
  const dirty = JSON.stringify(p) !== JSON.stringify(s.profile);
  const thin = [...new Set(SLOTS_BY_COUNT[p.mealsPerDay].map(([x]) => x))].filter((x) => candidates(p, s.customRecipes, x).length < 5);
  const num = (k: 'age' | 'heightCm' | 'weightKg' | 'weeklyBudget' | 'maxMinutes' | 'kcalGoal' | 'proteinGoal' | 'fatGoal', label: string, unit: string, hint?: string) =>
    <Field label={label} hint={hint} error={err(k)}><NumInput value={p[k]} onChange={(v) => set(k, v)} unit={unit} /></Field>;
  const hints = (...f: string[]) => warn.filter((w) => f.includes(w.field ?? '')).map((w) => <p key={w.text} className={`note ${w.level === 'info' ? '' : 'danger'}`} role={w.level === 'block' ? 'alert' : undefined}>{w.text}</p>);
  const toggle = (a: Allergen) => set('allergies', p.allergies.includes(a) ? p.allergies.filter((x) => x !== a) : [...p.allergies, a]);

  return (
    <>
      <header className="page-head"><h1>Profil</h1></header>
      <form className="profile" onSubmit={(e) => { e.preventDefault(); if (!bad && !blocked) saveProfile(p); }}>
        <section className="card pad"><h2>Über dich</h2>
          <Field label="Name (optional)"><input value={p.name} maxLength={40} onChange={(e) => set('name', e.target.value)} /></Field>
          <div className="grid3">{num('age', 'Alter', 'Jahre')}{num('heightCm', 'Größe', 'cm')}{num('weightKg', 'Gewicht', 'kg')}</div>
          <label className="check"><input type="checkbox" checked={p.healthRisk} onChange={(e) => set('healthRisk', e.target.checked)} /><span>Auf mich trifft etwas davon zu: Diabetes-Medikamente, Schwangerschaft oder Stillzeit, Essstörung, Erkrankung von Niere, Leber, Galle oder Bauchspeicheldrüse</span></label>
          {hints('age', 'weightKg', 'healthRisk')}
        </section>

        <section className="card pad"><h2>Tagesziele</h2>
          <p className="muted">Die App schlägt dir kein Kalorienziel vor. Ohne Eingabe plant sie mit {n0(REFERENCE_KCAL)} kcal, der allgemeinen EU-Referenzmenge.</p>
          <div className="grid2">
            {num('kcalGoal', 'Kalorienziel', 'kcal', 'Leer lassen, wenn du keins hast')}
            <Field label="Kohlenhydrate höchstens" error={err('carbLimit')} hint="Keto liegt üblicherweise bei 20 bis 50 g am Tag"><NumInput value={p.carbLimit} onChange={(v) => set('carbLimit', v as number)} unit="g" /></Field>
            {num('proteinGoal', 'Eiweißziel (optional)', 'g')}{num('fatGoal', 'Fettziel (optional)', 'g')}
          </div>
          {hints('kcalGoal', 'carbLimit', 'proteinGoal')}
        </section>

        <section className="card pad"><h2>Ärztlich festgelegtes Ziel</h2>
          <label className="check"><input type="checkbox" checked={p.medical.active} onChange={(e) => med({ active: e.target.checked })} /><span>Ich habe eine Vorgabe von meiner Ärztin, meinem Arzt oder einer Klinik. Sie hat Vorrang vor den Zielen oben.</span></label>
          {p.medical.active && <>
            <div className="grid2"><Field label="Praxis oder Name"><input value={p.medical.doctor} maxLength={80} onChange={(e) => med({ doctor: e.target.value })} /></Field><Field label="Festgelegt am"><input type="date" value={p.medical.date} max={today()} onChange={(e) => med({ date: e.target.value })} /></Field>
              {([['kcal', 'Kalorien', 'kcal'], ['carbs', 'Kohlenhydrate höchstens', 'g'], ['protein', 'Eiweiß', 'g'], ['fat', 'Fett', 'g']] as const).map(([k, l, u]) => <Field key={k} label={l}><NumInput value={p.medical[k]} onChange={(v) => med({ [k]: v })} unit={u} /></Field>)}</div>
            {medBad && <p className="err" role="alert">Bitte prüfe die Zahlen. Kalorien müssen mindestens 300 betragen.</p>}
            <Field label="Weitere Vorgaben"><textarea rows={2} maxLength={1000} value={p.medical.note} onChange={(e) => med({ note: e.target.value })} placeholder="Nur als Notiz, die Planung wertet diesen Text nicht aus" /></Field>
          </>}
          {hints('medical')}
        </section>

        <section className="card pad"><h2>Essen</h2>
          <Field label="Ernährungsform"><select value={p.diet} onChange={(e) => set('diet', e.target.value as Diet)}><option value="alles">Ich esse alles</option><option value="vegetarisch">Vegetarisch</option><option value="pescetarisch">Pescetarisch (mit Fisch, ohne Fleisch)</option><option value="kein-schwein">Ohne Schweinefleisch</option><option value="kein-rind">Ohne Rindfleisch</option></select></Field>
          {p.diet === 'vegetarisch' && <p className="muted">Hinweis: Parmesan und manche andere Käse werden traditionell mit tierischem Lab hergestellt. Achte beim Einkauf auf mikrobielles Lab.</p>}
          <fieldset><legend>Allergien und Unverträglichkeiten</legend><div className="filters">{(Object.keys(ALLERGEN_LABEL) as Allergen[]).map((a) => <button type="button" key={a} className="chip-btn" aria-pressed={p.allergies.includes(a)} onClick={() => toggle(a)}>{ALLERGEN_LABEL[a]}</button>)}</div></fieldset>
          <Field label="Mag ich nicht"><select value={add} onChange={(e) => { if (e.target.value) set('dislikes', [...p.dislikes, e.target.value]); setAdd(''); }}><option value="">Lebensmittel auswählen …</option>{INGREDIENT_LIST.filter((i) => !p.dislikes.includes(i.id)).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
          {p.dislikes.length > 0 && <div className="filters">{p.dislikes.map((d) => <button type="button" key={d} className="chip-btn" aria-pressed="true" onClick={() => set('dislikes', p.dislikes.filter((x) => x !== d))} aria-label={`${INGREDIENTS[d].name} entfernen`}>{INGREDIENTS[d].name} ×</button>)}</div>}
        </section>

        <section className="card pad"><h2>Alltag</h2>
          <div className="field"><span>Mahlzeiten pro Tag</span><Seg label="Mahlzeiten pro Tag" value={p.mealsPerDay} onChange={(v) => set('mealsPerDay', v)} options={[[2, '2'], [3, '3'], [4, '4'], [5, '5']]} /><small>{SLOTS_BY_COUNT[p.mealsPerDay].map(([x]) => SLOT_LABEL[x]).join(', ')}</small></div>
          <div className="grid2">{num('weeklyBudget', 'Kochbudget pro Woche', '€', 'Leer = egal. Preise sind Schätzwerte')}{num('maxMinutes', 'Zeit pro Gericht höchstens', 'Min.', 'Leer = egal')}</div>
        </section>

        {!bad && thin.length > 0 && <p className="note">Mit diesen Einstellungen gibt es nur wenige passende Rezepte für: {thin.map((x) => SLOT_LABEL[x]).join(', ')}. Es kann zu Wiederholungen oder Lücken kommen.</p>}
        {dirty && <div className="save-bar"><span>{blocked || bad ? 'Bitte prüfe die markierten Hinweise.' : 'Der Plan ab heute wird angepasst.'}</span><button className="btn primary" disabled={bad || blocked}>Speichern</button></div>}
      </form>
      <Backup />
      <p className="fine">Diese App ersetzt keine medizinische Beratung. Nährwerte: USDA National Nutrient Database for Standard Reference, Release 28. Zutatenbilder: Microsoft Fluent Emoji (MIT-Lizenz) und eigene Zeichnungen.</p>
    </>
  );
}

function Backup() {
  const s = useApp();
  const [load, setLoad] = useState<AppState | null>(null);
  async function save() {
    try { await saveFile(`keto-sicherung-${today()}.json`, new Blob([JSON.stringify(s)], { type: 'application/json' })); }
    catch (e) { if ((e as { code?: string }).code !== 'declined') toast('Die Sicherung konnte nicht gespeichert werden.'); }
  }
  async function read(f?: File) {
    if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j?.profile || !j?.plans || !j?.log) throw 0; setLoad(normalize(j)); } catch { toast('Diese Datei ist keine gültige Sicherung.'); }
  }
  return (
    <section className="card pad"><h2>Deine Daten</h2>
      <p className="muted">{getMode() === 'cloud' ? 'Deine Daten liegen privat in deinem Claude-Konto und sind auf allen Geräten verfügbar.' : 'Deine Daten liegen nur in diesem Browser. Lade ab und zu eine Sicherung herunter, damit nichts verloren geht.'}</p>
      <div className="row gap wrap"><button className="btn" onClick={save}><Download size={17} />Sicherung herunterladen</button>
        <label className="btn"><Upload size={17} />Sicherung einspielen<input type="file" accept=".json,application/json" className="sr" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
      {load && <Confirm title="Sicherung einspielen?" text="Alle aktuellen Daten in der App werden durch die Sicherung ersetzt." yes="Ersetzen" onYes={() => { replaceAll(load); toast('Sicherung eingespielt'); }} onClose={() => setLoad(null)} />}
    </section>
  );
}
