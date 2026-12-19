/** Mémoire du Parcours pour la session : onglet de niveau, recherche et défilement, retrouvés au retour d’une leçon. */
import type { Level } from '../types';
import { LEVELS } from '../types';

export interface PathMemory {
  tab: Level | 'all' | null;
  query: string;
  y: number;
}

const KEY = 'teatime-english:parcours';

export function readPathMemory(): PathMemory {
  try {
    const m = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<PathMemory> | null;
    const tab = m?.tab === 'all' || LEVELS.includes(m?.tab as Level) ? (m?.tab as Level | 'all') : null;
    return { tab, query: typeof m?.query === 'string' ? m.query : '', y: typeof m?.y === 'number' ? m.y : 0 };
  } catch {
    return { tab: null, query: '', y: 0 };
  }
}

export function writePathMemory(part: Partial<PathMemory>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...readPathMemory(), ...part }));
  } catch {
    /* stockage plein ou refusé */
  }
}
