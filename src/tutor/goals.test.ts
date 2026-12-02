import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../data/missions';
import { TOPICS } from '../data/topics';
import { isMission, TutorSession, withoutGreeting } from './engine';
import { goalReached, reachedGoals } from './goals';

describe('missions avec Emma', () => {
  it('une mission se distingue d’un thème de conversation', () => {
    expect(MISSIONS.every(isMission)).toBe(true);
    expect(TOPICS.some(isMission)).toBe(false);
  });

  it('Emma entre dans son rôle dès l’ouverture, au niveau choisi', () => {
    for (const m of MISSIONS) {
      const s = new TutorSession(m, 'A2', 'Tom');
      const open = s.opening();
      expect(open.reply.startsWith(m.opening.A)).toBe(true);
      expect(open.reply.endsWith(withoutGreeting(m.questions.A[0].q))).toBe(true);
      expect(s.systemPrompt()).toContain(m.topicEn);
      expect(s.mission).toBe(m);
    }
  });

  it('chaque exemple atteint son objectif ; une réponse neutre n’en atteint aucun', () => {
    for (const m of MISSIONS) {
      for (const g of m.goals) expect(goalReached(g, [g.example]), `${m.id} / ${g.id}`).toBe(true);
      expect(reachedGoals(m, ['Yes.', 'OK, thank you!', 'I don’t know.'])).toEqual(m.goals.map(() => false));
    }
  });

  it('l’apostrophe typographique de la reconnaissance vocale est acceptée', () => {
    const m = MISSIONS[0];
    const g = m.goals.find((x) => x.example.includes("'")) ?? m.goals[0];
    expect(goalReached(g, [g.example.replace(/'/g, '’')])).toBe(true);
  });
});
