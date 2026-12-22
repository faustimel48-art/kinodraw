import type { Profile } from '../types';

/** EU-Referenzmenge für Erwachsene (Lebensmittelinformations-Verordnung). Reine Planungsgröße, keine Empfehlung. */
export const REFERENCE_KCAL = 2000;
/** Darunter nimmt die App nur ein ärztlich festgelegtes Ziel an. */
export const MIN_KCAL_WITHOUT_DOCTOR = 1200;
export const VERY_LOW_KCAL = 800;

export interface Goals {
  kcal: number | null; carbs: number; protein: number | null; fat: number | null;
  source: 'arzt' | 'eigen';
}

export function getGoals(p: Profile): Goals {
  const m = p.medical;
  if (m.active) {
    return {
      kcal: m.kcal ?? p.kcalGoal, carbs: m.carbs ?? p.carbLimit,
      protein: m.protein ?? p.proteinGoal, fat: m.fat ?? p.fatGoal, source: 'arzt',
    };
  }
  return { kcal: p.kcalGoal, carbs: p.carbLimit, protein: p.proteinGoal, fat: p.fatGoal, source: 'eigen' };
}

export interface HealthWarning { level: 'block' | 'danger' | 'info'; field?: string; text: string }

export function bmi(p: Profile): number | null {
  if (!p.heightCm || !p.weightKg) return null;
  return p.weightKg / (p.heightCm / 100) ** 2;
}

export function checkHealth(p: Profile): HealthWarning[] {
  const w: HealthWarning[] = [];
  const g = getGoals(p);
  const medKcal = p.medical.active && p.medical.kcal != null;

  if (!medKcal && p.kcalGoal != null && p.kcalGoal < MIN_KCAL_WITHOUT_DOCTOR) {
    w.push({ level: 'block', field: 'kcalGoal', text: `Ein Ziel unter ${MIN_KCAL_WITHOUT_DOCTOR} kcal kann zu Nährstoffmangel und Muskelabbau führen und gehört in ärztliche Betreuung. Trage es bitte unten als ärztlich festgelegtes Ziel ein.` });
  } else if (!medKcal && p.kcalGoal != null && p.kcalGoal < 1500) {
    w.push({ level: 'info', field: 'kcalGoal', text: 'Dieses Ziel ist für viele Erwachsene niedrig. Kläre am besten ärztlich oder in einer Ernährungsberatung, ob es zu dir passt.' });
  }
  if (medKcal && !p.medical.doctor.trim()) {
    w.push({ level: 'block', field: 'medical', text: 'Bitte trage ein, welche Praxis oder welcher Arzt bzw. welche Ärztin das Ziel festgelegt hat.' });
  }
  if (medKcal && p.medical.kcal! < VERY_LOW_KCAL) {
    w.push({ level: 'danger', field: 'medical', text: 'Unter 800 kcal pro Tag ist nur zeitlich begrenzt und unter engmaschiger ärztlicher Kontrolle vertretbar. Mit normalen Mahlzeiten ist die Nährstoffversorgung kaum zu decken.' });
  } else if (medKcal && p.medical.kcal! < MIN_KCAL_WITHOUT_DOCTOR) {
    w.push({ level: 'danger', field: 'medical', text: 'Sehr niedriges Kalorienziel: Halte die vereinbarten Kontrolltermine ein und melde dich bei Schwindel, Schwäche oder Herzrasen sofort in der Praxis.' });
  }
  if (g.kcal != null && g.kcal > 4000) w.push({ level: 'info', field: 'kcalGoal', text: 'Dieses Kalorienziel ist ungewöhnlich hoch. Bitte prüfe die Eingabe.' });
  if (g.carbs < 20) w.push({ level: 'info', field: 'carbLimit', text: 'Unter 20 g Kohlenhydraten am Tag wird es schwer, genug Gemüse und Ballaststoffe zu essen. Eine ärztliche Begleitung ist sinnvoll.' });
  if (g.carbs > 50) w.push({ level: 'info', field: 'carbLimit', text: 'Über 50 g Kohlenhydraten am Tag gilt eine Ernährung meist nicht mehr als ketogen.' });
  if (g.protein != null && p.weightKg) {
    const perKg = g.protein / p.weightKg;
    if (perKg < 0.8) w.push({ level: 'danger', field: 'proteinGoal', text: 'Das Eiweißziel liegt unter 0,8 g je kg Körpergewicht, dem DGE-Referenzwert für Erwachsene bis 65 Jahre.' });
    if (perKg > 2.5) w.push({ level: 'info', field: 'proteinGoal', text: 'Das Eiweißziel liegt über 2,5 g je kg Körpergewicht. Bei Nierenproblemen kann das riskant sein.' });
  }
  if (p.age != null && p.age < 18) w.push({ level: 'danger', field: 'age', text: 'Unter 18 Jahren sollte eine ketogene oder kalorienreduzierte Ernährung nur mit ärztlicher Begleitung erfolgen.' });
  const b = bmi(p);
  if (b != null && b < 18.5) w.push({ level: 'danger', field: 'weightKg', text: 'Dein BMI liegt rechnerisch unter 18,5 (Untergewicht). Bitte reduziere keine Kalorien ohne ärztlichen Rat.' });
  if (p.healthRisk) w.push({ level: 'danger', field: 'healthRisk', text: 'Bei Diabetes-Medikamenten (besonders Insulin und SGLT2-Hemmern), Schwangerschaft, Stillzeit, Essstörungen sowie Nieren-, Leber-, Gallen- oder Bauchspeicheldrüsenerkrankungen kann Keto gefährlich sein. Bitte starte erst nach ärztlicher Freigabe.' });
  return w;
}
