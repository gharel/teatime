/* ------------------------------------------------------------------
 * Page « Mes progrès » : indicateurs calculés à partir des données
 * locales (temps de parole, mots mémorisés, erreurs corrigées, tests).
 * ------------------------------------------------------------------ */
import { addDays, dayKey, type AppState, type PlacementResult } from './store';

export interface Progress {
  /** Minutes de conversation avec Emma : 7 derniers jours, et depuis le début. */
  speakingMinutesWeek: number;
  speakingMinutesTotal: number;
  tutorTurnsWeek: number;
  /** Mots des leçons dans les révisions : mémorisés (boîte 4 ou 5), en cours (2-3), nouveaux (1). */
  words: { mastered: number; learning: number; fresh: number; total: number };
  /** Fautes repérées par Emma. */
  corrections: number;
  /** Erreurs (exercices ratés, phrases corrigées, prononciation) passées au moins en boîte 3. */
  mistakesFixed: number;
  mistakesTotal: number;
  lessonsDone: number;
  /** Leçons réussies à 2 étoiles ou plus. */
  lessonsMastered: number;
  placements: PlacementResult[];
  /** 14 derniers jours : XP et minutes avec Emma. */
  days: { key: string; xp: number; minutes: number }[];
  writings: number;
  missions: number;
}

export function computeProgress(s: AppState): Progress {
  const t = dayKey();
  const days = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(t, i - 13);
    const d = s.days[key];
    return { key, xp: d?.xp ?? 0, minutes: Math.round((d?.tutorSeconds ?? 0) / 60) };
  });
  const week = days.slice(-7).map((d) => s.days[d.key]);
  const cards = Object.values(s.srs);
  const vocab = cards.filter((c) => c.kind === 'vocab');
  const mistakes = cards.filter((c) => c.kind !== 'vocab');
  const units = Object.values(s.units);
  return {
    speakingMinutesWeek: Math.round(week.reduce((a, d) => a + (d?.tutorSeconds ?? 0), 0) / 60),
    speakingMinutesTotal: Math.round((s.totals.tutorSeconds ?? 0) / 60),
    tutorTurnsWeek: week.reduce((a, d) => a + (d?.tutorTurns ?? 0), 0),
    words: {
      mastered: vocab.filter((c) => c.box >= 4).length,
      learning: vocab.filter((c) => c.box === 2 || c.box === 3).length,
      fresh: vocab.filter((c) => c.box <= 1).length,
      total: vocab.length,
    },
    corrections: s.totals.corrections ?? 0,
    mistakesFixed: mistakes.filter((c) => c.box >= 3).length,
    mistakesTotal: mistakes.length,
    lessonsDone: units.length,
    lessonsMastered: units.filter((u) => u.stars >= 2).length,
    placements: s.profile.placements,
    days,
    writings: s.totals.writings ?? 0,
    missions: s.totals.missions ?? 0,
  };
}
