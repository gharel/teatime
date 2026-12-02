import { describe, expect, it } from 'vitest';
import { typographier } from './typographie';

const NB = '\u00a0';

describe('typographie française', () => {
  it('rend insécable l’espace avant : ; ! ? » et après «', () => {
    expect(typographier('Astuce : écoutez ; répétez ! Prêt ? « oui »')).toBe(
      `Astuce${NB}: écoutez${NB}; répétez${NB}! Prêt${NB}? «${NB}oui${NB}»`,
    );
  });

  it('nombres, unités et heures', () => {
    expect(typographier('100 % gratuit · 6 min · 14 h 05 · 1 200 mots')).toBe(
      `100${NB}% gratuit${NB}· 6${NB}min${NB}· 14${NB}h${NB}05${NB}· 1${NB}200${NB}mots`,
    );
  });

  it('laisse l’anglais tel quel et ne change rien la deuxième fois', () => {
    expect(typographier('Do you like tea? Yes: I do!')).toBe('Do you like tea? Yes: I do!');
    const une = typographier('Niveau : A1 · Unité 3');
    expect(typographier(une)).toBe(une);
  });
});
