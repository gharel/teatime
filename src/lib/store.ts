/* ------------------------------------------------------------------
 * État global persistant (localStorage) + logique de gamification.
 * Store minimaliste basé sur useSyncExternalStore : zéro dépendance.
 * ------------------------------------------------------------------ */
import { useSyncExternalStore } from 'react';
import type { Level, Skill } from '../types';
import { constrainedDevice, isIOS } from './device';
import { hashString, seeded } from './text';

export type TtsEngine = 'kokoro' | 'piper' | 'system';
export type SttEngine = 'webspeech' | 'whisper';
export type LlmProvider = 'webllm' | 'ollama' | 'chrome' | 'scripted';

export interface Settings {
  ttsEngine: TtsEngine;
  kokoroVoice: string;
  kokoroDevice: 'auto' | 'wasm' | 'webgpu';
  /** Garder la voix neuronale même quand l'appareil la produit plus lentement qu'elle ne se parle. */
  kokoroEvenIfSlow: boolean;
  /** Révision des réglages (migrations). */
  settingsRev: number;
  systemVoice: string;
  speechRate: number; // 0.7 .. 1.2
  sttEngine: SttEngine;
  sttLang: 'en-US' | 'en-GB';
  whisperModel: string;
  silenceMs: number; // temps de réflexion avant fin de tour
  llmProvider: LlmProvider;
  webllmModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  handsFree: boolean;
  /** Analyse de la prononciation pendant les conversations (modèle local). */
  pronAnalysis: boolean;
  subtitles: boolean;
  sfx: boolean;
  /** Mini-jeux sans chronomètre : un nombre fixe de questions, à son rythme. */
  gamesUntimed: boolean;
  theme: 'auto' | 'light' | 'dark';
}

export interface PlacementResult {
  date: string;
  level: Level;
  theta: number; // 0.5 .. 6.5
  nextProgress: number; // 0..1 vers le niveau suivant
  bySkill: Record<Skill, { correct: number; total: number }>;
  correct: number;
  total: number;
}

export interface UnitProgress {
  bestScore: number; // 0..100
  stars: number; // 1..3
  attempts: number;
  completedAt: string;
}

export interface SrsCard {
  id: string;
  /** vocab : mot d'une leçon ; mistake : exercice raté ; phrase : correction d'Emma ; pron : mot à mieux prononcer. */
  kind: 'vocab' | 'mistake' | 'phrase' | 'pron';
  front: string; // anglais (ou exercice)
  back: string; // français / correction
  note?: string;
  /** Correction d'Emma : la phrase que l'apprenant avait dite (à corriger en révision). */
  prompt?: string;
  /** La phrase dite était en français : en révision, on la redit en anglais. */
  translation?: boolean;
  box: number; // 1..5
  due: string; // YYYY-MM-DD
  ref?: string; // id d'exercice
}

/** Résultat d'un exercice. */
export type ExerciseResult = 'correct' | 'typo' | 'wrong' | 'skip';

/** Leçon commencée et pas terminée : on peut la reprendre où on l'a laissée. */
export interface LessonDraft {
  unitId: string;
  /** Ordre des exercices (ids), répétitions de fin de leçon comprises. */
  ids: string[];
  pos: number;
  /** Premier résultat de chaque exercice déjà fait. */
  attempts: Record<string, ExerciseResult>;
  xp: number;
  combo: number;
  savedAt: string;
}

/** Conversation avec Emma gardée pour la relire (les plus récentes). */
export interface ConversationLog {
  id: string;
  /** Date et heure ISO. */
  date: string;
  topicId: string;
  title: string;
  level: Level;
  minutes: number;
  turns: { role: 'user' | 'tutor'; text: string; corrected?: string; explanation?: string }[];
  /** Mission : objectifs et leur état à la fin. */
  goals?: { label: string; done: boolean }[];
}

/** Texte écrit dans l'atelier d'écriture (le dernier, par sujet). */
export interface WritingEntry {
  text: string;
  date: string;
  words: number;
  /** Fautes relevées par le correcteur. */
  issues: number;
}

export interface DayStats {
  xp: number;
  lessons: number;
  games: number;
  tutorTurns: number;
  /** Durée des conversations avec Emma (secondes). */
  tutorSeconds: number;
  reviews: number;
  speakOk: number;
  perfect: number;
}

export interface AppState {
  version: 1;
  profile: {
    name: string;
    level: Level | null;
    dailyGoal: number;
    /** Révision des objectifs quotidiens (migrations). */
    goalRev?: number;
    onboarded: boolean;
    placements: PlacementResult[];
  };
  xp: number;
  days: Record<string, DayStats>;
  streak: { current: number; best: number; lastDay: string | null; freezes: number };
  units: Record<string, UnitProgress>;
  srs: Record<string, SrsCard>;
  badges: Record<string, string>;
  bests: Record<string, number>;
  questsClaimed: Record<string, string[]>; // jour -> ids
  lessonDraft: LessonDraft | null;
  /** Réponses refusées à tort que l'apprenant a validées (« Ma réponse était juste »), par exercice. */
  accepted: Record<string, string[]>;
  conversations: ConversationLog[];
  writings: Record<string, WritingEntry>;
  totals: {
    lessons: number;
    perfect: number;
    exercises: number;
    correct: number;
    games: number;
    reviews: number;
    speakOk: number;
    tutorTurns: number;
    tutorSeconds: number;
    corrections: number;
    topics: Record<string, number>;
    missions: number;
    writings: number;
  };
  settings: Settings;
}

const KEY = 'teatime-english:v1';

/**
 * Thème commun aux applis perso : "light", "dark" (en JSON) ou clé absente pour suivre le système.
 * Il est rangé hors de KEY : choisi dans une appli, il vaut pour les autres. Effacer les données de
 * Tea Time (une rubrique ou tout) ne le touche donc pas.
 */
export const THEME_KEY = 'skazy-outils:theme';
type Theme = Settings['theme'];

/** Thème commun enregistré, ou undefined si la clé est absente (thème du système). */
function readSharedTheme(): Theme | undefined {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw == null) return undefined;
    const t = JSON.parse(raw);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return undefined;
  }
}

function writeSharedTheme(theme: Theme) {
  try {
    if (theme === 'light' || theme === 'dark') localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    else localStorage.removeItem(THEME_KEY);
  } catch {
    /* stockage interdit : le thème vaut pour cette visite */
  }
}

/**
 * Thème au chargement. Ancienne version : le thème était dans settings.theme de KEY. S'il était
 * clair ou sombre et que la clé commune n'existe pas encore, il y est recopié (aucune perte).
 */
function loadTheme(legacy: unknown): Theme {
  const shared = readSharedTheme();
  if (shared !== undefined) return shared;
  if (legacy === 'light' || legacy === 'dark') {
    writeSharedTheme(legacy);
    return legacy;
  }
  return 'auto';
}

export const DEFAULT_SETTINGS: Settings = {
  ttsEngine: 'kokoro',
  kokoroVoice: 'af_heart',
  kokoroDevice: 'auto',
  kokoroEvenIfSlow: false,
  settingsRev: 5,
  systemVoice: '',
  speechRate: 1,
  // iPhone : la reconnaissance du navigateur n'entend que la première réponse (voir stt.ts).
  sttEngine: isIOS() ? 'whisper' : 'webspeech',
  sttLang: 'en-US',
  // Multilingue (pas « .en ») : il reconnaît le français au lieu de le traduire en anglais.
  whisperModel: 'onnx-community/whisper-base',
  silenceMs: 2200,
  llmProvider: 'webllm',
  webllmModel: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.2:3b',
  handsFree: true,
  // Modèle lourd (≈ 320 Mo, ~1 Go en mémoire) : désactivé par défaut sur téléphone, activable à la main.
  pronAnalysis: !constrainedDevice(),
  subtitles: true,
  sfx: true,
  gamesUntimed: false,
  theme: 'auto',
};

/** Objectifs quotidiens : ≈ 10 XP par minute (une leçon en rapporte ≈ 150, un échange avec Emma 10). */
export const GOAL_OPTIONS = [
  { xp: 50, label: 'Détente', minutes: 5 },
  { xp: 100, label: 'Régulier', minutes: 10 },
  { xp: 200, label: 'Sérieux', minutes: 20 },
  { xp: 300, label: 'Intensif', minutes: 30 },
] as const;

const GOAL_REV = 2;

/** v2 : objectifs recalés (20, 50, 100, 150 → 50, 100, 200, 300) ; chacun garde son palier. */
function migrateGoal(p: AppState['profile']): AppState['profile'] {
  if ((p.goalRev ?? 1) >= GOAL_REV) return p;
  const map: Record<number, number> = { 20: 50, 50: 100, 100: 200, 150: 300 };
  return { ...p, dailyGoal: map[p.dailyGoal] ?? p.dailyGoal, goalRev: GOAL_REV };
}

function initialState(): AppState {
  return {
    version: 1,
    profile: { name: '', level: null, dailyGoal: 100, goalRev: GOAL_REV, onboarded: false, placements: [] },
    xp: 0,
    days: {},
    streak: { current: 0, best: 0, lastDay: null, freezes: 1 },
    units: {},
    srs: {},
    badges: {},
    bests: {},
    questsClaimed: {},
    lessonDraft: null,
    accepted: {},
    conversations: [],
    writings: {},
    totals: {
      lessons: 0,
      perfect: 0,
      exercises: 0,
      correct: 0,
      games: 0,
      reviews: 0,
      speakOk: 0,
      tutorTurns: 0,
      tutorSeconds: 0,
      corrections: 0,
      topics: {},
      missions: 0,
      writings: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Données enregistrées (ou importées) complétées par les valeurs par défaut, migrations faites. */
function hydrate(parsed: Partial<AppState>, theme: Settings['theme']): AppState {
  const base = initialState();
  return {
    ...base,
    ...parsed,
    // Sans révision : ancienne version, l'objectif quotidien est à migrer.
    profile: migrateGoal({ ...base.profile, ...parsed.profile, goalRev: parsed.profile?.goalRev ?? 1 }),
    streak: { ...base.streak, ...parsed.streak },
    totals: { ...base.totals, ...parsed.totals },
    settings: { ...migrateSettings({ ...base.settings, ...parsed.settings }), theme },
  } as AppState;
}

function migrateSettings(st: Settings): Settings {
  let s = st;
  // v2 : la voix neuronale choisit automatiquement le GPU (bien plus fluide) quand il est disponible.
  if ((s.settingsRev ?? 1) < 2) s = { ...s, kokoroDevice: 'auto', settingsRev: 2 };
  // v3 : sur téléphone, l'analyse de prononciation (gros modèle) saturait la mémoire avec la voix et
  // Whisper : l'onglet plantait et se rechargeait en boucle. Désactivée par défaut, activable à la main.
  if (s.settingsRev < 3) s = { ...s, pronAnalysis: s.pronAnalysis && !constrainedDevice(), settingsRev: 3 };
  // v4 : les modèles Whisper « .en » traduisaient en anglais ce que l'apprenant disait en français.
  if (s.settingsRev < 4) s = { ...s, whisperModel: s.whisperModel.replace(/\.en$/, ''), settingsRev: 4 };
  // v5 : sur iPhone, la reconnaissance du navigateur relancée peu après la précédente reste sourde
  // (bug WebKit 321436) : Emma n'entendait jamais la 2e réponse. Whisper (sur l'appareil) d'office.
  if (s.settingsRev < 5) s = { ...s, sttEngine: isIOS() ? 'whisper' : s.sttEngine, settingsRev: 5 };
  return s;
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    const base = initialState();
    if (!raw) return { ...base, settings: { ...base.settings, theme: loadTheme(undefined) } };
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return hydrate(parsed, loadTheme(parsed.settings?.theme));
  } catch {
    return initialState();
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      // Le thème est dans la clé commune (THEME_KEY), pas dans les données de Tea Time.
      const { theme: _theme, ...settings } = state.settings;
      localStorage.setItem(KEY, JSON.stringify({ ...state, settings }));
    } catch {
      /* quota / navigation privée : on continue en mémoire */
    }
  }, 150);
}

export function getState(): AppState {
  return state;
}

export function setState(updater: (s: AppState) => AppState) {
  const before = state.settings.theme;
  state = updater(state);
  if (state.settings.theme !== before) writeSharedTheme(state.settings.theme);
  persist();
  listeners.forEach((l) => l());
}

/** Thème changé dans une autre appli ou un autre onglet (ou page restaurée) : on le suit. */
function syncSharedTheme() {
  const theme = readSharedTheme() ?? 'auto';
  if (theme === state.settings.theme) return;
  state = { ...state, settings: { ...state.settings, theme } };
  listeners.forEach((l) => l());
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY || e.key === null) syncSharedTheme();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) syncSharedTheme();
  });
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAppState<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export function updateSettings(patch: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
}

export function resetAll() {
  // Le thème, commun aux applis perso, est gardé.
  const theme = state.settings.theme;
  state = initialState();
  state.settings.theme = theme;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Rubriques de l'appli dont les données s'effacent séparément (Réglages → Mes données). */
export type DataSection = 'path' | 'reviews' | 'tutor' | 'games' | 'rewards' | 'profile' | 'settings';

/** Compteurs du jour propres à chaque rubrique (l'XP du jour va avec « rewards »). */
const SECTION_DAY_FIELDS: Partial<Record<DataSection, DayField[]>> = {
  path: ['lessons', 'perfect'],
  reviews: ['reviews'],
  tutor: ['tutorTurns', 'tutorSeconds', 'speakOk'],
  games: ['games'],
};

/**
 * Efface les données des rubriques choisies et garde tout le reste : par exemple les révisions et les
 * conversations avec Emma, en gardant le prénom et le niveau du test. Les badges qui reposaient sur des
 * données effacées disparaissent.
 */
export function resetSections(sections: readonly DataSection[]) {
  if (!sections.length) return;
  const has = (x: DataSection) => sections.includes(x);
  setState((s0) => {
    const base = initialState();
    const s: AppState = { ...s0, totals: { ...s0.totals } };
    if (has('path')) {
      s.units = {};
      s.lessonDraft = null;
      s.accepted = {};
      Object.assign(s.totals, { lessons: 0, perfect: 0, exercises: 0, correct: 0 });
    }
    if (has('reviews')) {
      s.srs = {};
      s.totals.reviews = 0;
    }
    if (has('tutor')) {
      Object.assign(s.totals, { tutorTurns: 0, tutorSeconds: 0, corrections: 0, speakOk: 0, topics: {}, missions: 0, writings: 0 });
      s.conversations = [];
      s.writings = {};
    }
    if (has('games')) {
      s.bests = {};
      s.totals.games = 0;
    }
    const fields = sections.flatMap((x) => SECTION_DAY_FIELDS[x] ?? []);
    if (fields.length) {
      const zero = Object.fromEntries(fields.map((f) => [f, 0]));
      s.days = Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, { ...d, ...zero }]));
    }
    if (has('rewards')) Object.assign(s, { xp: 0, days: {}, streak: base.streak, badges: {}, questsClaimed: {} });
    if (has('profile')) s.profile = base.profile;
    // Le thème, commun aux applis perso, est gardé.
    if (has('settings')) s.settings = { ...base.settings, theme: s0.settings.theme };
    s.badges = Object.fromEntries(Object.entries(s.badges).filter(([id]) => BADGES.find((b) => b.id === id)?.test(s) ?? true));
    return s;
  });
}

export function exportData(): string {
  return JSON.stringify(state, null, 2);
}

export function importData(json: string) {
  const parsed = JSON.parse(json) as AppState;
  if (parsed?.version !== 1) throw new Error('Fichier non reconnu');
  const imported = parsed.settings?.theme;
  const theme = imported === 'auto' || imported === 'light' || imported === 'dark' ? imported : state.settings.theme;
  state = hydrate(parsed, theme);
  writeSharedTheme(theme);
  persist();
  listeners.forEach((l) => l());
}

/* ------------------------------ Dates ------------------------------ */

export function dayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return dayKey(dt);
}

function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

const emptyDay = (): DayStats => ({ xp: 0, lessons: 0, games: 0, tutorTurns: 0, tutorSeconds: 0, reviews: 0, speakOk: 0, perfect: 0 });

export function today(s: AppState = state): DayStats {
  return s.days[dayKey()] ?? emptyDay();
}

/* --------------------------- Niveaux joueur --------------------------- */

/** XP requis pour atteindre le niveau n (n >= 1). */
export function xpForLevel(n: number): number {
  return 50 * n * (n - 1);
}

export function playerLevel(xp: number): { level: number; progress: number; current: number; next: number } {
  let n = 1;
  while (xp >= xpForLevel(n + 1)) n++;
  const cur = xpForLevel(n);
  const next = xpForLevel(n + 1);
  return { level: n, progress: (xp - cur) / (next - cur), current: xp - cur, next: next - cur };
}

/* ------------------------------ Événements ------------------------------ */

/** Signale l'activité du jour : met à jour la série (avec jokers). */
function touchStreak(s: AppState): AppState {
  const t = dayKey();
  const st = { ...s.streak };
  if (st.lastDay === t) return s;
  if (!st.lastDay) {
    st.current = 1;
  } else {
    const gap = daysBetween(st.lastDay, t);
    if (gap === 1) st.current += 1;
    else if (gap > 1 && gap - 1 <= st.freezes) {
      // Les jokers couvrent les jours manqués.
      st.freezes -= gap - 1;
      st.current += 1;
    } else st.current = 1;
  }
  st.lastDay = t;
  // Un joker gagné tous les 7 jours de série (max 2).
  if (st.current > 0 && st.current % 7 === 0) st.freezes = Math.min(2, st.freezes + 1);
  st.best = Math.max(st.best, st.current);
  return { ...s, streak: st };
}

/** Série « effective » affichée : retombe à 0 si un jour a été manqué sans joker. */
export function displayedStreak(s: AppState): number {
  const st = s.streak;
  if (!st.lastDay) return 0;
  const gap = daysBetween(st.lastDay, dayKey());
  if (gap <= 1) return st.current;
  if (gap - 1 <= st.freezes) return st.current;
  return 0;
}

type DayField = Exclude<keyof DayStats, 'xp'>;

export interface XpEvent {
  xp: number;
  day?: Partial<Record<DayField, number>>;
  totals?: Partial<Omit<AppState['totals'], 'topics'>>;
  topic?: string;
}

/** Point d'entrée unique pour récompenser l'apprenant. Retourne les badges débloqués. */
export function reward(ev: XpEvent): Badge[] {
  const before = new Set(Object.keys(state.badges));
  setState((s0) => {
    let s = touchStreak(s0);
    const k = dayKey();
    const d = { ...(s.days[k] ?? emptyDay()) };
    d.xp += ev.xp;
    // Compteur absent d'un jour enregistré par une ancienne version : il part de 0.
    for (const [f, v] of Object.entries(ev.day ?? {})) d[f as DayField] = (d[f as DayField] ?? 0) + (v ?? 0);
    const totals = { ...s.totals, topics: { ...s.totals.topics } };
    for (const [f, v] of Object.entries(ev.totals ?? {})) {
      const t = totals as unknown as Record<string, number>;
      t[f] = (t[f] ?? 0) + (v ?? 0);
    }
    if (ev.topic) totals.topics[ev.topic] = (totals.topics[ev.topic] ?? 0) + 1;
    s = { ...s, xp: s.xp + ev.xp, days: { ...s.days, [k]: d }, totals };
    return checkBadges(s);
  });
  return BADGES.filter((b) => state.badges[b.id] && !before.has(b.id));
}

/* ------------------------------ Badges ------------------------------ */

export interface Badge {
  id: string;
  title: string;
  desc: string;
  test: (s: AppState) => boolean;
}

export const BADGES: Badge[] = [
  { id: 'placement', title: 'Boussole', desc: 'Passer le test de niveau', test: (s) => s.profile.placements.length > 0 },
  { id: 'first-lesson', title: 'Premier pas', desc: 'Terminer une première leçon', test: (s) => s.totals.lessons >= 1 },
  { id: 'perfect', title: 'Sans-faute', desc: 'Réussir une leçon sans erreur', test: (s) => s.totals.perfect >= 1 },
  { id: 'streak-3', title: 'Ça chauffe', desc: '3 jours de série', test: (s) => s.streak.best >= 3 },
  { id: 'streak-7', title: 'Une semaine !', desc: '7 jours de série', test: (s) => s.streak.best >= 7 },
  { id: 'streak-30', title: 'Habitude ancrée', desc: '30 jours de série', test: (s) => s.streak.best >= 30 },
  { id: 'xp-100', title: 'Centurion', desc: 'Gagner 100 XP', test: (s) => s.xp >= 100 },
  { id: 'xp-1000', title: 'Mille mercis', desc: 'Gagner 1 000 XP', test: (s) => s.xp >= 1000 },
  { id: 'xp-5000', title: 'Fusée', desc: 'Gagner 5 000 XP', test: (s) => s.xp >= 5000 },
  { id: 'chat-10', title: 'Bavard·e', desc: '10 échanges avec Emma', test: (s) => s.totals.tutorTurns >= 10 },
  { id: 'chat-100', title: 'Moulin à paroles', desc: '100 échanges avec Emma', test: (s) => s.totals.tutorTurns >= 100 },
  { id: 'travel', title: 'Globe-trotter', desc: 'Parler voyages avec Emma', test: (s) => (s.totals.topics['travel'] ?? 0) >= 3 },
  { id: 'topics-5', title: 'Curieux·se', desc: 'Aborder 5 thèmes différents', test: (s) => Object.keys(s.totals.topics).length >= 5 },
  { id: 'games-5', title: 'Joueur·se', desc: 'Jouer 5 parties', test: (s) => s.totals.games >= 5 },
  { id: 'speed-20', title: 'Éclair', desc: '20 points au Chrono-Vocab', test: (s) => (s.bests['chrono'] ?? 0) >= 20 },
  { id: 'reviews-50', title: 'Mémoire d’éléphant', desc: '50 révisions', test: (s) => s.totals.reviews >= 50 },
  { id: 'speak-10', title: 'Belle voix', desc: '10 phrases bien prononcées', test: (s) => s.totals.speakOk >= 10 },
  { id: 'level-done', title: 'Diplômé·e', desc: 'Terminer les 4 unités d’un niveau', test: (s) => levelCompleted(s) },
  { id: 'mission', title: 'Mission accomplie', desc: 'Atteindre tous les objectifs d’une mission avec Emma', test: (s) => (s.totals.missions ?? 0) >= 1 },
  { id: 'writer', title: 'Plume', desc: 'Écrire 3 textes dans l’atelier d’écriture', test: (s) => (s.totals.writings ?? 0) >= 3 },
];

function levelCompleted(s: AppState): boolean {
  const byLevel: Record<string, number> = {};
  for (const id of Object.keys(s.units)) {
    const lv = id.slice(0, 2);
    byLevel[lv] = (byLevel[lv] ?? 0) + 1;
  }
  return Object.values(byLevel).some((n) => n >= 4);
}

function checkBadges(s: AppState): AppState {
  let badges = s.badges;
  for (const b of BADGES) {
    if (!badges[b.id] && b.test(s)) badges = { ...badges, [b.id]: dayKey() };
  }
  return badges === s.badges ? s : { ...s, badges };
}

export function refreshBadges() {
  setState(checkBadges);
}

/* ------------------------------ Quêtes ------------------------------ */

export interface Quest {
  id: string;
  label: string;
  target: number;
  metric: (d: DayStats, s: AppState) => number;
  reward: number;
}

const QUEST_POOL: Quest[] = [
  { id: 'goal', label: 'Atteindre votre objectif du jour', target: 1, metric: (d, s) => (d.xp >= s.profile.dailyGoal ? 1 : 0), reward: 20 },
  { id: 'lesson-1', label: 'Terminer 1 leçon', target: 1, metric: (d) => d.lessons, reward: 15 },
  { id: 'lesson-2', label: 'Terminer 2 leçons', target: 2, metric: (d) => d.lessons, reward: 25 },
  { id: 'tutor-3', label: 'Échanger 3 fois avec Emma', target: 3, metric: (d) => d.tutorTurns, reward: 20 },
  { id: 'tutor-6', label: 'Échanger 6 fois avec Emma', target: 6, metric: (d) => d.tutorTurns, reward: 30 },
  { id: 'game-1', label: 'Jouer à un mini-jeu', target: 1, metric: (d) => d.games, reward: 10 },
  { id: 'game-3', label: 'Jouer 3 parties', target: 3, metric: (d) => d.games, reward: 20 },
  { id: 'review-10', label: 'Réviser 10 cartes', target: 10, metric: (d) => d.reviews, reward: 15 },
  { id: 'speak-3', label: 'Bien prononcer 3 phrases', target: 3, metric: (d) => d.speakOk, reward: 15 },
  { id: 'perfect-1', label: 'Faire une leçon sans faute', target: 1, metric: (d) => d.perfect, reward: 25 },
];

export function questsOfDay(key = dayKey()): Quest[] {
  const rand = seeded(hashString(key));
  const pool = QUEST_POOL.slice(1);
  const picked: Quest[] = [QUEST_POOL[0]];
  while (picked.length < 3) {
    const q = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    // évite deux quêtes de la même famille
    if (!picked.some((p) => p.id.split('-')[0] === q.id.split('-')[0])) picked.push(q);
  }
  return picked;
}

/** Réclame automatiquement les quêtes terminées. Retourne celles qui viennent d'être validées. */
export function claimQuests(): Quest[] {
  const k = dayKey();
  const done: Quest[] = [];
  const s = state;
  const d = today(s);
  const claimed = s.questsClaimed[k] ?? [];
  for (const q of questsOfDay(k)) {
    if (!claimed.includes(q.id) && q.metric(d, s) >= q.target) done.push(q);
  }
  if (done.length) {
    const bonus = done.reduce((a, q) => a + q.reward, 0);
    setState((st) => {
      const days = { ...st.days, [k]: { ...(st.days[k] ?? emptyDay()) } };
      days[k].xp += bonus;
      return checkBadges({
        ...st,
        xp: st.xp + bonus,
        days,
        questsClaimed: { ...st.questsClaimed, [k]: [...claimed, ...done.map((q) => q.id)] },
      });
    });
  }
  return done;
}

/* ------------------------- Répétition espacée ------------------------- */

const INTERVALS = [0, 1, 3, 7, 16, 35]; // jours, par boîte de Leitner

/**
 * Première révision : le lendemain pour les mots et les exercices ratés d'une leçon (ils viennent d'être
 * travaillés : les revoir le jour même n'espace rien) ; tout de suite pour les corrections et la
 * prononciation d'Emma, que le bilan propose de réviser aussitôt.
 */
export function firstDue(kind: SrsCard['kind'], today = dayKey()): string {
  return kind === 'vocab' || kind === 'mistake' ? addDays(today, 1) : today;
}

export function addSrsCards(cards: Omit<SrsCard, 'box' | 'due'>[]) {
  setState((s) => {
    const srs = { ...s.srs };
    for (const c of cards) {
      if (!srs[c.id]) srs[c.id] = { ...c, box: 1, due: firstDue(c.kind) };
      else if (c.kind === 'mistake') srs[c.id] = { ...srs[c.id], box: 1, due: firstDue(c.kind) };
    }
    return { ...s, srs };
  });
}

/**
 * Erreurs d'un mini-jeu : nouvelles cartes ajoutées, cartes déjà connues remises en boîte 1. Dans les
 * deux cas, révision le lendemain (pas le jour même : l'erreur vient d'être corrigée dans le jeu).
 */
export function relearnCards(cards: Omit<SrsCard, 'box' | 'due'>[]) {
  if (!cards.length) return;
  const due = addDays(dayKey(), 1);
  setState((s) => {
    const srs = { ...s.srs };
    for (const c of cards) srs[c.id] = srs[c.id] ? { ...srs[c.id], box: 1, due } : { ...c, box: 1, due };
    return { ...s, srs };
  });
}

/** Cartes à réviser chacun des prochains jours (aujourd'hui compte aussi les cartes en retard). */
export function forecast(s: AppState = state, days = 7): { key: string; count: number }[] {
  const t = dayKey();
  return Array.from({ length: days }, (_, i) => {
    const key = addDays(t, i);
    const count = Object.values(s.srs).filter((c) => (i === 0 ? c.due <= key : c.due === key)).length;
    return { key, count };
  });
}

/**
 * Carte sue : une boîte de plus, revue plus tard. Carte à revoir : boîte 1, revue le lendemain (intervalle
 * de la boîte 1, comme les erreurs des mini-jeux). Dans les deux cas, elle quitte les révisions du jour et
 * la pastille du menu baisse : la revoir le jour même ne l'espacerait pas.
 */
export function gradeSrs(id: string, ok: boolean) {
  setState((s) => {
    const c = s.srs[id];
    if (!c) return s;
    const box = ok ? Math.min(5, c.box + 1) : 1;
    const due = addDays(dayKey(), INTERVALS[box]);
    return { ...s, srs: { ...s.srs, [id]: { ...c, box, due } } };
  });
}

export function dueCards(s: AppState = state): SrsCard[] {
  const t = dayKey();
  return Object.values(s.srs)
    .filter((c) => c.due <= t)
    .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
}

/* ------------------------------ Divers ------------------------------ */

export function updateDailyGoal(dailyGoal: number) {
  setState((s) => ({ ...s, profile: { ...s.profile, dailyGoal, goalRev: GOAL_REV } }));
}

export function saveLessonDraft(draft: LessonDraft) {
  setState((s) => ({ ...s, lessonDraft: draft }));
}

export function clearLessonDraft() {
  if (state.lessonDraft) setState((s) => ({ ...s, lessonDraft: null }));
}

/** « Ma réponse était juste » : la réponse est acceptée pour cet exercice, ici et à l'avenir. */
export function acceptAnswer(exerciseId: string, answer: string) {
  const a = answer.trim();
  if (!a) return;
  setState((s) => {
    const list = s.accepted[exerciseId] ?? [];
    if (list.includes(a)) return s;
    return { ...s, accepted: { ...s.accepted, [exerciseId]: [...list, a] } };
  });
}

/** Nombre de conversations gardées pour la relecture. */
export const MAX_CONVERSATIONS = 30;

export function addConversation(log: ConversationLog) {
  setState((s) => ({ ...s, conversations: [log, ...s.conversations.filter((c) => c.id !== log.id)].slice(0, MAX_CONVERSATIONS) }));
}

export function saveWriting(promptId: string, entry: WritingEntry) {
  setState((s) => ({ ...s, writings: { ...s.writings, [promptId]: entry } }));
}

export function setName(name: string) {
  setState((s) => ({ ...s, profile: { ...s.profile, name } }));
}

export function setLevel(level: Level) {
  setState((s) => ({ ...s, profile: { ...s.profile, level, onboarded: true } }));
}

export function savePlacement(r: PlacementResult) {
  setState((s) =>
    checkBadges({
      ...s,
      profile: { ...s.profile, level: r.level, onboarded: true, placements: [...s.profile.placements, r] },
    }),
  );
}

export function saveUnitProgress(unitId: string, score: number) {
  const stars = score >= 90 ? 3 : score >= 70 ? 2 : 1;
  setState((s) => {
    const prev = s.units[unitId];
    return {
      ...s,
      units: {
        ...s.units,
        [unitId]: {
          bestScore: Math.max(prev?.bestScore ?? 0, score),
          stars: Math.max(prev?.stars ?? 0, stars),
          attempts: (prev?.attempts ?? 0) + 1,
          completedAt: dayKey(),
        },
      },
    };
  });
}

export function saveBest(game: string, score: number): boolean {
  const prev = state.bests[game] ?? 0;
  if (score > prev) {
    setState((s) => checkBadges({ ...s, bests: { ...s.bests, [game]: score } }));
    return true;
  }
  return false;
}

export function lastDays(n: number, s: AppState = state): { key: string; xp: number }[] {
  const out: { key: string; xp: number }[] = [];
  const t = dayKey();
  for (let i = n - 1; i >= 0; i--) {
    const k = addDays(t, -i);
    out.push({ key: k, xp: s.days[k]?.xp ?? 0 });
  }
  return out;
}
