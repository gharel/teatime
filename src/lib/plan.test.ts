import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stockage du navigateur simulé : le store lit et écrit localStorage.
const mem = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
});
const store = await import('./store');
const { dailyPlan, nextStep, planProgress } = await import('./plan');
const { computeProgress } = await import('./progress');
const { writingXp, XP } = await import('./xp');

const today = () => store.getState().days[store.dayKey()];

describe('révisions espacées', () => {
  beforeEach(() => store.resetAll());

  it('mots et exercices ratés : première révision le lendemain ; corrections d’Emma : tout de suite', () => {
    const t = store.dayKey();
    store.addSrsCards([
      { id: 'v:a1-u1:cat', kind: 'vocab', front: 'cat', back: 'chat' },
      { id: 'x:a1-u1-e01', kind: 'mistake', front: 'a', back: 'b', ref: 'a1-u1-e01' },
      { id: 'p:i went', kind: 'phrase', front: 'I went to Rome.', back: 'Prétérit', prompt: 'I go to Rome yesterday.' },
      { id: 'pr:think', kind: 'pron', front: 'think', back: 'Le son TH' },
    ]);
    const srs = store.getState().srs;
    expect(srs['v:a1-u1:cat'].due).toBe(store.addDays(t, 1));
    expect(srs['x:a1-u1-e01'].due).toBe(store.addDays(t, 1));
    expect(srs['p:i went'].due).toBe(t);
    expect(srs['pr:think'].due).toBe(t);
    expect(store.dueCards().map((c) => c.id).sort()).toEqual(['p:i went', 'pr:think']);
    expect(store.forecast(store.getState(), 3).map((f) => f.count)).toEqual([2, 2, 0]);
  });

  it('carte sue : une boîte de plus (3 jours) ; carte à revoir : boîte 1, le lendemain', () => {
    store.addSrsCards([{ id: 'p:a', kind: 'phrase', front: 'a', back: 'b' }]);
    store.gradeSrs('p:a', true);
    expect(store.getState().srs['p:a']).toMatchObject({ box: 2, due: store.addDays(store.dayKey(), 3) });
    store.gradeSrs('p:a', false);
    expect(store.getState().srs['p:a']).toMatchObject({ box: 1, due: store.addDays(store.dayKey(), 1) });
  });

  it('chaque carte notée, sue ou à revoir, quitte les révisions du jour (pastille du menu)', () => {
    store.addSrsCards([
      { id: 'p:x', kind: 'phrase', front: 'x', back: 'y' },
      { id: 'p:y', kind: 'phrase', front: 'y', back: 'z' },
      { id: 'p:z', kind: 'phrase', front: 'z', back: 'w' },
    ]);
    const avant = store.dueCards().length;
    store.gradeSrs('p:x', true);
    expect(store.dueCards()).toHaveLength(avant - 1);
    store.gradeSrs('p:y', false);
    expect(store.dueCards()).toHaveLength(avant - 2);
  });

  it('erreurs d’un mini-jeu : carte ajoutée ou remise en boîte 1, révision le lendemain', () => {
    store.addSrsCards([{ id: 'v:a1-u1:cat', kind: 'vocab', front: 'cat', back: 'chat' }]);
    store.setState((s) => ({ ...s, srs: { ...s.srs, 'v:a1-u1:cat': { ...s.srs['v:a1-u1:cat'], box: 4 } } }));
    store.relearnCards([
      { id: 'v:a1-u1:cat', kind: 'vocab', front: 'cat', back: 'chat' },
      { id: 'pv:give up', kind: 'vocab', front: 'give up', back: 'abandonner' },
    ]);
    const tomorrow = store.addDays(store.dayKey(), 1);
    expect(store.getState().srs['v:a1-u1:cat']).toMatchObject({ box: 1, due: tomorrow });
    expect(store.getState().srs['pv:give up']).toMatchObject({ box: 1, due: tomorrow, front: 'give up' });
  });

  it('jour enregistré par une ancienne version : les nouveaux compteurs partent de 0', () => {
    const k = store.dayKey();
    store.setState((s) => ({ ...s, days: { [k]: { xp: 5, lessons: 0, games: 0, tutorTurns: 1, reviews: 0, speakOk: 0, perfect: 0 } as never } }));
    store.reward({ xp: 10, day: { tutorTurns: 1, tutorSeconds: 90 } });
    expect(today()).toMatchObject({ xp: 15, tutorTurns: 2, tutorSeconds: 90 });
  });
});

describe('objectifs quotidiens recalés', () => {
  it('ancienne version : chaque palier garde son nom (Régulier 50 → 100)', async () => {
    mem.clear();
    mem.set('teatime-english:v1', JSON.stringify({ version: 1, profile: { name: 'Ana', level: 'A2', dailyGoal: 50, onboarded: true, placements: [] } }));
    vi.resetModules();
    const fresh = await import('./store');
    expect(fresh.getState().profile).toMatchObject({ name: 'Ana', dailyGoal: 100, goalRev: 2 });
  });

  it('déjà migré : rien ne change', async () => {
    mem.clear();
    mem.set('teatime-english:v1', JSON.stringify({ version: 1, profile: { dailyGoal: 100, goalRev: 2 } }));
    vi.resetModules();
    const fresh = await import('./store');
    expect(fresh.getState().profile.dailyGoal).toBe(100);
  });

  it('import d’une ancienne sauvegarde : migré aussi', () => {
    store.importData(JSON.stringify({ version: 1, profile: { dailyGoal: 150, onboarded: true } }));
    expect(store.getState().profile.dailyGoal).toBe(300);
    store.updateDailyGoal(50);
    expect(store.getState().profile).toMatchObject({ dailyGoal: 50, goalRev: 2 });
  });
});

describe('leçon en cours, réponses acceptées, conversations', () => {
  beforeEach(() => store.resetAll());

  it('leçon commencée gardée, puis effacée avec le parcours', () => {
    store.saveLessonDraft({ unitId: 'a1-u1', ids: ['a', 'b'], pos: 1, attempts: { a: 'correct' }, xp: 10, combo: 1, savedAt: '2026-12-02T10:00:00Z' });
    store.acceptAnswer('a1-u1-e05', 'I am fine ');
    store.acceptAnswer('a1-u1-e05', 'I am fine');
    expect(store.getState().lessonDraft?.pos).toBe(1);
    expect(store.getState().accepted).toEqual({ 'a1-u1-e05': ['I am fine'] });
    store.resetSections(['path']);
    expect(store.getState().lessonDraft).toBeNull();
    expect(store.getState().accepted).toEqual({});
  });

  it('conversations : les 30 plus récentes, effacées avec Emma comme les textes écrits', () => {
    for (let i = 0; i < 35; i++)
      store.addConversation({ id: `c${i}`, date: '2026-12-02T10:00:00Z', topicId: 'travel', title: 'Voyages', level: 'A2', minutes: 3, turns: [] });
    const c = store.getState().conversations;
    expect(c).toHaveLength(store.MAX_CONVERSATIONS);
    expect(c[0].id).toBe('c34');
    store.saveWriting('w-a1-1', { text: 'Hello Tom', date: '2026-12-02', words: 2, issues: 0 });
    store.resetSections(['tutor']);
    expect(store.getState().conversations).toEqual([]);
    expect(store.getState().writings).toEqual({});
  });
});

describe('séance du jour', () => {
  beforeEach(() => store.resetAll());

  it('rien à réviser : l’étape est sautée, on commence par la leçon', () => {
    const p = dailyPlan(store.getState());
    expect(p.map((x) => [x.id, x.done, x.skipped])).toEqual([
      ['review', false, true],
      ['lesson', false, false],
      ['emma', false, false],
    ]);
    expect(nextStep(p)?.id).toBe('lesson');
    expect(planProgress(p)).toEqual({ done: 0, total: 2 });
  });

  it('réviser d’abord, puis une leçon, puis 3 échanges avec Emma', () => {
    store.addSrsCards([{ id: 'p:a', kind: 'phrase', front: 'a', back: 'b' }]);
    expect(nextStep(dailyPlan(store.getState()))?.id).toBe('review');
    store.gradeSrs('p:a', true);
    store.reward({ xp: XP.reviewGood, day: { reviews: 1 } });
    expect(dailyPlan(store.getState())[0]).toMatchObject({ done: true });
    store.reward({ xp: 150, day: { lessons: 1 } });
    expect(nextStep(dailyPlan(store.getState()))?.id).toBe('emma');
    store.reward({ xp: 30, day: { tutorTurns: 3 } });
    const p = dailyPlan(store.getState());
    expect(nextStep(p)).toBeNull();
    expect(planProgress(p)).toEqual({ done: 3, total: 3 });
  });
});

describe('mes progrès et barème', () => {
  beforeEach(() => store.resetAll());

  it('minutes de parole, mots mémorisés, erreurs corrigées', () => {
    store.reward({ xp: 50, day: { tutorTurns: 5, tutorSeconds: 300 }, totals: { tutorTurns: 5, tutorSeconds: 300, corrections: 2 } });
    store.addSrsCards([
      { id: 'v:1', kind: 'vocab', front: 'a', back: 'a' },
      { id: 'v:2', kind: 'vocab', front: 'b', back: 'b' },
      { id: 'p:1', kind: 'phrase', front: 'c', back: 'c' },
    ]);
    store.setState((s) => ({ ...s, srs: { ...s.srs, 'v:1': { ...s.srs['v:1'], box: 4 }, 'p:1': { ...s.srs['p:1'], box: 3 } } }));
    store.saveUnitProgress('a1-u1', 95);
    store.saveUnitProgress('a1-u2', 50);
    const p = computeProgress(store.getState());
    expect(p).toMatchObject({ speakingMinutesWeek: 5, speakingMinutesTotal: 5, tutorTurnsWeek: 5, corrections: 2, mistakesFixed: 1, mistakesTotal: 1, lessonsDone: 2, lessonsMastered: 1 });
    expect(p.words).toEqual({ mastered: 1, learning: 0, fresh: 1, total: 2 });
    expect(p.days).toHaveLength(14);
    expect(p.days[13]).toMatchObject({ key: store.dayKey(), minutes: 5 });
  });

  it('atelier d’écriture : 3 XP par tranche de 10 mots, plafonnés', () => {
    expect(writingXp(4)).toBe(XP.writingPer10Words);
    expect(writingXp(65)).toBe(18);
    expect(writingXp(1000)).toBe(XP.writingMax);
  });
});
