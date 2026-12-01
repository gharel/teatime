/* ------------------------------------------------------------------
 * Séance du jour : réviser, apprendre, parler. Les étapes se déduisent
 * des statistiques du jour (rien de plus à enregistrer) : une étape faite
 * en dehors de la séance compte aussi.
 * ------------------------------------------------------------------ */
import { dueCards, today, type AppState } from './store';

export type PlanStepId = 'review' | 'lesson' | 'emma';

export interface PlanStep {
  id: PlanStepId;
  done: boolean;
  /** Rien à faire aujourd'hui (aucune carte à réviser). */
  skipped: boolean;
  /** Révisions : cartes à réviser en ce moment. */
  due?: number;
}

/** Seuils : 10 cartes (ou toutes celles du jour), une leçon, 3 échanges avec Emma (≈ 3 minutes). */
export const PLAN = { reviews: 10, lessons: 1, tutorTurns: 3 } as const;

export function dailyPlan(s: AppState): PlanStep[] {
  const d = today(s);
  const due = dueCards(s).length;
  return [
    {
      id: 'review',
      done: d.reviews >= PLAN.reviews || (due === 0 && d.reviews > 0),
      skipped: due === 0 && d.reviews === 0,
      due,
    },
    { id: 'lesson', done: d.lessons >= PLAN.lessons, skipped: false },
    { id: 'emma', done: d.tutorTurns >= PLAN.tutorTurns, skipped: false },
  ];
}

/** Prochaine étape à faire, ou null si la séance est terminée. */
export function nextStep(plan: PlanStep[]): PlanStep | null {
  return plan.find((p) => !p.done && !p.skipped) ?? null;
}

/** Étapes faites, sur les étapes utiles du jour. */
export function planProgress(plan: PlanStep[]): { done: number; total: number } {
  const useful = plan.filter((p) => !p.skipped);
  return { done: useful.filter((p) => p.done).length, total: useful.length };
}
