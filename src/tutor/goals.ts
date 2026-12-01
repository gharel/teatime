/* ------------------------------------------------------------------
 * Missions : objectifs atteints d'après ce que l'apprenant a dit.
 * Un objectif est atteint dès qu'une de ses phrases correspond à l'un
 * des motifs (minuscules, apostrophe typographique ramenée à ').
 * ------------------------------------------------------------------ */
import type { Mission, MissionGoal } from '../data/missions';

export function goalText(t: string): string {
  return t.toLowerCase().replace(/[’‘`´]/g, "'");
}

export function goalReached(goal: MissionGoal, said: string[]): boolean {
  const res = goal.patterns.map((p) => new RegExp(p, 'i'));
  return said.some((t) => {
    const n = goalText(t);
    return res.some((re) => re.test(n));
  });
}

/** État de chaque objectif de la mission, dans l'ordre. */
export function reachedGoals(m: Mission, said: string[]): boolean[] {
  return m.goals.map((g) => goalReached(g, said));
}
