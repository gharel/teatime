/* ------------------------------------------------------------------
 * Barème des XP : environ 10 XP par minute d'effort, quelle que soit
 * l'activité, pour ne pas favoriser les leçons au détriment de la parole.
 * Une erreur ne coûte rien : on gagne de l'XP en pratiquant.
 * ------------------------------------------------------------------ */

export const XP = {
  /** Leçon : bonne réponse du premier coup. */
  lessonCorrect: 10,
  /** Leçon : presque juste (faute de frappe, prononciation à peaufiner). */
  lessonTypo: 7,
  /** Leçon : exercice réussi quand il revient en fin de leçon. */
  lessonRetry: 5,
  /** Leçon terminée. */
  lessonDone: 20,
  /** Leçon sans faute (en plus). */
  lessonPerfect: 10,
  /** Cinq bonnes réponses d'affilée. */
  combo: 5,
  /** Échange avec Emma, corrigé ou non : parler compte, se tromper aussi. */
  tutorTurn: 10,
  /** Phrase corrigée par Emma redite correctement (une fois par correction). */
  tutorRetry: 5,
  /** Objectif de mission atteint. */
  missionGoal: 5,
  /** Révision : carte sue. */
  reviewGood: 3,
  /** Révision : carte à revoir (l'effort compte). */
  reviewAgain: 1,
  /** Atelier d'écriture : par tranche de 10 mots. */
  writingPer10Words: 3,
  /** Atelier d'écriture : plafond par texte. */
  writingMax: 60,
  /** Test de niveau terminé. */
  placement: 30,
} as const;

/** XP d'un texte de l'atelier d'écriture. */
export function writingXp(words: number): number {
  return Math.min(XP.writingMax, Math.max(XP.writingPer10Words, Math.floor(words / 10) * XP.writingPer10Words));
}
