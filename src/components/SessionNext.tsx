/* Séance du jour : bouton vers l’étape suivante, en fin de leçon, de révisions ou de conversation. */
import { UNITS_BY_LEVEL } from '../data/lessons';
import { dailyPlan, nextStep, planProgress, type PlanStepId } from '../lib/plan';
import { useAppState, type AppState } from '../lib/store';
import Icon from './Icon';
import { navigate } from './ui';

/** Leçon conseillée : la première non maîtrisée du niveau de l’apprenant. */
export function recommendedUnitId(s: AppState): string {
  const units = UNITS_BY_LEVEL[s.profile.level ?? 'A1'];
  return (units.find((u) => !s.units[u.id] || s.units[u.id].stars < 2) ?? units[0]).id;
}

export const STEP_LABEL: Record<PlanStepId, string> = {
  review: 'Réviser mes cartes',
  lesson: 'Faire la leçon conseillée',
  emma: 'Parler 3 minutes avec Emma',
};

export function goToStep(id: PlanStepId, s: AppState) {
  if (id === 'review') navigate('/revisions/seance');
  else if (id === 'lesson') navigate(`/lecon/${recommendedUnitId(s)}`);
  else navigate('/emma');
}

/** Étape suivante de la séance du jour (rien si la séance est finie ou si c’est l’étape en cours). */
export default function SessionNext({ current }: { current: PlanStepId }) {
  const s = useAppState((st) => st);
  const plan = dailyPlan(s);
  const step = nextStep(plan);
  const { done, total } = planProgress(plan);
  if (!step) {
    return done > 0 ? (
      <p className="small label-icon session-done">
        <Icon name="session" size={16} /> Séance du jour terminée : bravo !
      </p>
    ) : null;
  }
  if (step.id === current) return null;
  return (
    <button className="btn primary" onClick={() => goToStep(step.id, s)}>
      <Icon name="session" size={18} /> Séance du jour ({done}/{total}) : {STEP_LABEL[step.id].toLowerCase()} →
    </button>
  );
}
