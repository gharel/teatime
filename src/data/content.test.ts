/* Tests de cohérence des nouveaux contenus : phrasal verbs, registres, écriture, missions. */
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../types';
import { MISSIONS } from './missions';
import { PARTICLES, PHRASAL_VERBS, particleGap } from './phrasalVerbs';
import { REGISTER_PAIRS, REGISTER_SITUATIONS } from './registers';
import { WRITING_PROMPTS } from './writing';

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const countWholeWord = (text: string, word: string) =>
  (text.match(new RegExp(`\\b${word}\\b`, 'gi')) ?? []).length;
/** Même normalisation que l’appli : minuscules et apostrophe droite. */
const normalise = (s: string) => s.toLowerCase().replace(/’/g, "'");

describe('Phrasal verbs', () => {
  it('contient 48 verbes aux formes uniques', () => {
    expect(PHRASAL_VERBS).toHaveLength(48);
    expect(new Set(PHRASAL_VERBS.map((p) => p.verb)).size).toBe(48);
  });

  it('répartit les verbes sur les quatre niveaux', () => {
    for (const level of ['A2', 'B1', 'B2', 'C1']) {
      expect(PHRASAL_VERBS.filter((p) => p.level === level)).toHaveLength(12);
    }
  });

  it('utilise toutes les particules déclarées', () => {
    for (const particle of PARTICLES) {
      expect(PHRASAL_VERBS.some((p) => p.particle === particle), particle).toBe(true);
    }
  });

  it('a une particule connue qui termine le verbe', () => {
    for (const p of PHRASAL_VERBS) {
      expect(PARTICLES, p.verb).toContain(p.particle);
      expect(p.verb.endsWith(` ${p.particle}`), p.verb).toBe(true);
      expect(p.fr.length, p.verb).toBeGreaterThan(0);
    }
  });

  it('place la particule une seule fois dans un exemple de 12 mots au plus', () => {
    for (const p of PHRASAL_VERBS) {
      expect(countWholeWord(p.example, p.particle), p.verb).toBe(1);
      expect(wordCount(p.example), p.verb).toBeLessThanOrEqual(12);
    }
  });

  it('particleGap masque la particule et permet de reconstituer l’exemple', () => {
    for (const p of PHRASAL_VERBS) {
      const gap = particleGap(p);
      expect(gap.split('___').length - 1, p.verb).toBe(1);
      expect(gap.replace('___', p.particle), p.verb).toBe(p.example);
    }
  });
});

describe('Registres', () => {
  it('contient 40 paires complètes et différentes', () => {
    expect(REGISTER_PAIRS).toHaveLength(40);
    for (const pair of REGISTER_PAIRS) {
      expect(pair.informal.trim().length, pair.formal).toBeGreaterThan(0);
      expect(pair.formal.trim().length, pair.informal).toBeGreaterThan(0);
      expect(pair.fr.trim().length, pair.informal).toBeGreaterThan(0);
      expect(pair.formal, pair.informal).not.toBe(pair.informal);
    }
  });

  it('n’a aucun doublon', () => {
    expect(new Set(REGISTER_PAIRS.map((p) => p.informal)).size).toBe(40);
    expect(new Set(REGISTER_PAIRS.map((p) => p.formal)).size).toBe(40);
  });

  it('propose six situations formelles et six informelles', () => {
    expect(REGISTER_SITUATIONS.formal).toHaveLength(6);
    expect(REGISTER_SITUATIONS.informal).toHaveLength(6);
    for (const s of [...REGISTER_SITUATIONS.formal, ...REGISTER_SITUATIONS.informal]) {
      expect(s.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('Atelier d’écriture', () => {
  it('contient 24 sujets aux identifiants uniques', () => {
    expect(WRITING_PROMPTS).toHaveLength(24);
    expect(new Set(WRITING_PROMPTS.map((w) => w.id)).size).toBe(24);
  });

  it('propose quatre sujets par niveau, avec le bon seuil de mots', () => {
    const minWords = { A1: 25, A2: 40, B1: 60, B2: 90, C1: 120, C2: 150 };
    for (const level of LEVELS) {
      const prompts = WRITING_PROMPTS.filter((w) => w.level === level);
      expect(prompts, level).toHaveLength(4);
      for (const w of prompts) {
        expect(w.id.startsWith(`w-${level.toLowerCase()}-`), w.id).toBe(true);
        expect(w.minWords, w.id).toBe(minWords[level]);
      }
    }
  });

  it('fournit un modèle assez long et 4 à 6 expressions utiles', () => {
    for (const w of WRITING_PROMPTS) {
      expect(wordCount(w.model), w.id).toBeGreaterThanOrEqual(w.minWords);
      expect(w.hints.length, w.id).toBeGreaterThanOrEqual(4);
      expect(w.hints.length, w.id).toBeLessThanOrEqual(6);
      expect(w.title.length, w.id).toBeGreaterThan(0);
      expect(w.instruction.length, w.id).toBeGreaterThan(0);
    }
  });
});

describe('Missions', () => {
  const bands = ['A', 'B', 'C'] as const;
  const neutral = ['yes', 'no', 'ok', 'thank you', "i don't know", 'hello'];

  it('contient six missions aux identifiants uniques commençant par mission-', () => {
    expect(MISSIONS).toHaveLength(6);
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(6);
    for (const m of MISSIONS) {
      expect(m.id.startsWith('mission-'), m.id).toBe(true);
      expect(m.role.length, m.id).toBeGreaterThan(0);
      expect(m.topicEn.length, m.id).toBeGreaterThan(0);
      expect(m.scenario.length, m.id).toBeGreaterThan(0);
    }
  });

  it('pose six questions par bande, chacune terminée par un point d’interrogation', () => {
    for (const m of MISSIONS) {
      for (const band of bands) {
        expect(m.questions[band], `${m.id} ${band}`).toHaveLength(6);
        for (const question of m.questions[band]) {
          expect(question.q.trim().endsWith('?'), question.q).toBe(true);
          expect(question.starters.length, question.q).toBeGreaterThanOrEqual(2);
          expect(question.starters.length, question.q).toBeLessThanOrEqual(3);
          expect((question.words ?? []).length, question.q).toBeGreaterThan(0);
        }
      }
    }
  });

  it('donne une accroche sans question pour chaque bande', () => {
    for (const m of MISSIONS) {
      for (const band of bands) {
        expect(m.opening[band].trim().length, `${m.id} ${band}`).toBeGreaterThan(0);
        expect(m.opening[band], `${m.id} ${band}`).not.toContain('?');
      }
    }
  });

  it('définit 4 ou 5 objectifs aux identifiants uniques', () => {
    for (const m of MISSIONS) {
      expect(m.goals.length, m.id).toBeGreaterThanOrEqual(4);
      expect(m.goals.length, m.id).toBeLessThanOrEqual(5);
      expect(new Set(m.goals.map((g) => g.id)).size, m.id).toBe(m.goals.length);
    }
  });

  it('a des motifs valides, atteints par l’exemple de l’objectif', () => {
    for (const m of MISSIONS) {
      for (const g of m.goals) {
        expect(g.patterns.length, `${m.id}/${g.id}`).toBeGreaterThanOrEqual(2);
        const regexes = g.patterns.map((p) => new RegExp(p, 'i'));
        const text = normalise(g.example);
        expect(
          regexes.some((r) => r.test(text)),
          `${m.id}/${g.id} : « ${g.example} »`,
        ).toBe(true);
      }
    }
  });

  it('ne valide aucun objectif avec une réponse neutre', () => {
    for (const m of MISSIONS) {
      for (const g of m.goals) {
        for (const p of g.patterns) {
          const re = new RegExp(p, 'i');
          for (const n of neutral) {
            expect(re.test(normalise(n)), `${m.id}/${g.id} : /${p}/ valide « ${n} »`).toBe(false);
          }
        }
      }
    }
  });
});
