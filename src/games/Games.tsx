/* ------------------------------------------------------------------
 * Mini-jeux de la zone gamifiée. Records personnels (pas de faux
 * classements), XP proportionnels au score, combos.
 * ------------------------------------------------------------------ */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Level, OrderExercise, VocabItem } from '../types';
import { LEVELS } from '../types';
import { UNITS_BY_LEVEL } from '../data/lessons';
import { FALSE_FRIENDS } from '../data/falseFriends';
import { MINIMAL_PAIRS, TONGUE_TWISTERS } from '../data/pronunciation';
import { IRREGULAR_VERBS, formMatches, type IrregularVerb } from '../data/irregularVerbs';
import { COMMON_MISTAKES, type CommonMistake } from '../data/commonMistakes';
import { PREPOSITIONS, PREPOSITION_ITEMS, fillGap, type Preposition, type PrepositionItem } from '../data/prepositions';
import { PARTICLES, PHRASAL_VERBS, particleGap, type Particle, type PhrasalVerb } from '../data/phrasalVerbs';
import { REGISTER_PAIRS, REGISTER_SITUATIONS, type RegisterPair } from '../data/registers';
import { checkAnswer, normalize, pick, shuffle, speechScore } from '../lib/text';
import { claimQuests, getState, relearnCards, reward, saveBest, type SrsCard } from '../lib/store';
import { say } from '../lib/tts';
import { listen } from '../lib/stt';
import { celebrate, navigate, notify, notifyBadges, Rich, sfx, useKey } from '../components/ui';
import Icon, { ICONS, IconBadge, gameIcon } from '../components/Icon';

export const GAMES = [
  { id: 'chrono', title: 'Chrono-Vocab', desc: '60 secondes pour traduire un maximum de mots. Les combos doublent les points !' },
  { id: 'faux-amis', title: 'Faux amis', desc: '« Actually » veut-il dire « actuellement » ? Déjouez les pièges du français.' },
  { id: 'puzzle', title: 'Puzzle de phrases', desc: 'Remettez un maximum de phrases dans l’ordre en 90 secondes.' },
  { id: 'dictee', title: 'Dictée éclair', desc: 'Écoutez et écrivez 8 phrases. Précision et rapidité !' },
  { id: 'prononciation', title: 'Défi prononciation', desc: 'Ship ou sheep ? Think ou sink ? Entraînez votre oreille et votre bouche.' },
  { id: 'verbes', title: 'Verbes irréguliers', desc: 'Go, went, gone ! 90 secondes pour écrire un maximum de prétérits et de participes.' },
  { id: 'phrase-juste', title: 'Phrase juste ?', desc: '« I am agree » ? Repérez en 60 secondes les fautes typiques des francophones.' },
  { id: 'memory', title: 'Memory des mots', desc: 'Retrouvez les paires anglais–français en retournant le moins de cartes possible.' },
  { id: 'prepositions', title: 'In, on ou at ?', desc: 'At 9 o’clock, on Monday, in July… 60 secondes pour placer la bonne préposition.' },
  { id: 'particules', title: 'Verbes à particule', desc: 'Give up, look after, turn down… Retrouvez la particule qui donne son sens au verbe.' },
  { id: 'registres', title: 'Formel ou familier ?', desc: '« Purchase » ou « buy » ? Choisissez le mot juste selon la situation, du SMS à l’e-mail client.' },
] as const;

/** Carte de révision créée par une erreur dans un jeu. */
type MissCard = Omit<SrsCard, 'box' | 'due'>;

/** Mode « sans chronomètre » : nombre de questions par partie. */
export const UNTIMED_QUESTIONS = 15;

const untimedMode = () => getState().settings.gamesUntimed;

/** Clé du record : les parties sans chronomètre ont leurs propres records. */
export const bestKey = (game: string, untimed = untimedMode()) => (untimed ? `${game}-libre` : game);

export type GameId = (typeof GAMES)[number]['id'];

function levelsUpTo(): Level[] {
  const lv = getState().profile.level ?? 'A2';
  const idx = Math.max(1, LEVELS.indexOf(lv)); // au moins A1 + A2
  return LEVELS.slice(0, idx + 1);
}

/** Mots des leçons, par identifiant de carte de révision (« v:unité:mot »). */
const VOCAB_BY_CARD = new Map<string, VocabItem>(
  LEVELS.flatMap((l) => UNITS_BY_LEVEL[l].flatMap((u) => u.vocab.map((v) => [`v:${u.id}:${v.en}`, v] as [string, VocabItem]))),
);
const CARD_OF_WORD = new Map<string, string>([...VOCAB_BY_CARD].map(([id, v]) => [v.en, id]));

function levelVocab(): VocabItem[] {
  return levelsUpTo().flatMap((l) => UNITS_BY_LEVEL[l].flatMap((u) => u.vocab));
}

/**
 * Vocabulaire des jeux : d’abord les mots déjà rencontrés dans les leçons (les plus fragiles deux fois
 * plus souvent), complétés par ceux du niveau tant qu’il y en a moins de 12.
 */
function vocabPool(): VocabItem[] {
  const studied: VocabItem[] = [];
  for (const c of Object.values(getState().srs)) {
    const v = c.kind === 'vocab' ? VOCAB_BY_CARD.get(c.id) : undefined;
    if (!v) continue;
    studied.push(v);
    if (c.box <= 2) studied.push(v);
  }
  return new Set(studied.map((v) => v.en)).size < 12 ? [...studied, ...levelVocab()] : studied;
}

/** Carte de révision d’un mot raté (celle de sa leçon quand il en vient). */
function vocabMiss(v: VocabItem): MissCard {
  return { id: CARD_OF_WORD.get(v.en) ?? `v:jeu:${v.en}`, kind: 'vocab', front: v.en, back: v.fr, note: v.example };
}

/** Un seul exemplaire de chaque mot (pour les mauvaises réponses proposées). */
function uniqueWords(list: VocabItem[]): VocabItem[] {
  const seen = new Set<string>();
  return list.filter((v) => !seen.has(v.fr) && !!seen.add(v.fr));
}

function orderPool(): OrderExercise[] {
  return levelsUpTo().flatMap((l) =>
    UNITS_BY_LEVEL[l].flatMap((u) => u.exercises.filter((e): e is OrderExercise => e.type === 'order')),
  );
}

function dictationPool(): string[] {
  const fromEx = levelsUpTo().flatMap((l) =>
    UNITS_BY_LEVEL[l].flatMap((u) => u.exercises.flatMap((e) => (e.type === 'listen' && !e.options ? [e.audio] : []))),
  );
  const fromVocab = levelVocab()
    .map((v) => v.example)
    .filter((s) => s.split(' ').length <= 9 && !/\d/.test(s));
  return [...fromEx, ...fromVocab];
}

/* ------------------------------ Coque commune ------------------------------ */

function GameOver({
  game,
  score,
  unit,
  onReplay,
  xpFactor = 1,
  misses = [],
}: {
  game: GameId;
  score: number;
  unit: string;
  onReplay: () => void;
  xpFactor?: number;
  /** Erreurs de la partie : elles rejoignent les révisions (le lendemain). */
  misses?: MissCard[];
}) {
  const [res] = useState(() => {
    const key = bestKey(game);
    const prev = getState().bests[key] ?? 0;
    const record = saveBest(key, score);
    const unique = [...new Map(misses.map((m) => [m.id, m])).values()].slice(0, 10);
    relearnCards(unique);
    const xp = Math.max(5, Math.round(score * xpFactor));
    const badges = reward({ xp, day: { games: 1 }, totals: { games: 1 } });
    const quests = claimQuests();
    return { prev, record, xp, badges, quests, missed: unique.length };
  });
  useEffect(() => {
    notifyBadges(res.badges);
    res.quests.forEach((q) => notify('ok', `Quête accomplie : ${q.label} (+${q.reward} XP)`));
    if (res.record && score > 0) {
      celebrate();
      sfx('win');
    }
  }, [res, score]);
  return (
    <div className="card center">
      <IconBadge icon={res.record && score > 0 ? ICONS.trophy : ICONS.target} tone="gold" size={34} className="hero-ico" />
      <h2>{res.record && score > 0 ? 'Nouveau record !' : 'Partie terminée'}</h2>
      <p style={{ fontSize: '2.4rem', fontWeight: 600, margin: 0 }}>
        {score} <span className="small muted">{unit}</span>
      </p>
      <p className="muted">
        Record précédent{untimedMode() ? ' (sans chronomètre)' : ''} : {res.prev} · +{res.xp} XP
      </p>
      {res.missed > 0 && (
        <p className="small">
          <Icon name="review" size={16} className="inline-ico" /> {res.missed > 1 ? `${res.missed} erreurs rejoignent` : 'Une erreur rejoint'} vos révisions
          dès demain.
        </p>
      )}
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn" onClick={() => navigate('/jeux')}>
          ← Tous les jeux
        </button>
        <button className="btn primary" onClick={onReplay}>
          <Icon name="replay" size={18} /> Rejouer
        </button>
      </div>
    </div>
  );
}

function useCountdown(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    if (!running) return;
    setLeft(seconds);
    const start = performance.now();
    const t = window.setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((performance.now() - start) / 1000));
      setLeft(l);
      if (l <= 5 && l > 0) sfx('tick');
      if (l === 0) {
        window.clearInterval(t);
        endRef.current();
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [seconds, running]);
  return left;
}

/**
 * Chronomètre de la partie ; en mode « sans chronomètre », la partie s’arrête après UNTIMED_QUESTIONS
 * questions (answered() à chaque réponse ou question passée).
 */
function useGameClock(seconds: number, running: boolean, onEnd: () => void) {
  const untimed = untimedMode();
  const left = useCountdown(seconds, running && !untimed, onEnd);
  const [done, setDone] = useState(0);
  const doneRef = useRef(0);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    if (!running) return;
    doneRef.current = 0;
    setDone(0);
  }, [running]);
  const answered = () => {
    if (!untimed) return;
    doneRef.current += 1;
    setDone(doneRef.current);
    if (doneRef.current >= UNTIMED_QUESTIONS) window.setTimeout(() => endRef.current(), 900);
  };
  return { left: untimed ? undefined : left, progress: untimed ? `${Math.min(done + 1, UNTIMED_QUESTIONS)}/${UNTIMED_QUESTIONS}` : undefined, answered };
}

function Hud({ left, progress, score, combo, label = 'pts' }: { left?: number; progress?: string; score: number; combo?: number; label?: string }) {
  return (
    <div className="row between mb">
      {left != null ? (
        <span className={`chip hud${left <= 10 ? ' urgent' : ''}`} aria-live="off">
          <Icon name="hourglass" size={16} /> {left}s
        </span>
      ) : progress ? (
        <span className="chip hud" aria-label={`Question ${progress}`}>
          <Icon name="untimed" size={16} /> {progress}
        </span>
      ) : (
        <span />
      )}
      {combo != null && combo >= 3 && (
        <span className="combo" key={combo}>
          <Icon name="flame" size={18} /> x{combo >= 5 ? 2 : 1} · {combo}
        </span>
      )}
      <span className="chip hud gold">
        <Icon name="star" size={16} style={{ fill: 'currentColor' }} /> {score} {label}
      </span>
    </div>
  );
}

function StartCard({
  title,
  icon,
  desc,
  onStart,
  extra,
  timed = false,
}: {
  title: string;
  icon: GameId;
  desc: string;
  onStart: () => void;
  extra?: React.ReactNode;
  /** Jeu chronométré : le mode « sans chronomètre » le remplace par un nombre de questions. */
  timed?: boolean;
}) {
  return (
    <div className="card center">
      <IconBadge icon={gameIcon(icon)} tone="primary" size={34} className="hero-ico" />
      <h1>{title}</h1>
      <p className="muted">{desc}</p>
      {timed && untimedMode() && (
        <p className="chip primary" style={{ display: 'inline-flex' }}>
          <Icon name="untimed" size={14} /> Sans chronomètre : {UNTIMED_QUESTIONS} questions, à votre rythme
        </p>
      )}
      {extra}
      <button className="btn primary lg" onClick={onStart} autoFocus>
        C’est parti !
      </button>
    </div>
  );
}

/* ------------------------------ Chrono-Vocab ------------------------------ */

export function ChronoVocab() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [round, setRound] = useState(0);
  const [flash, setFlash] = useState<null | number>(null);
  const misses = useRef<MissCard[]>([]);
  const pool = useMemo(() => vocabPool(), []);
  const q = useMemo(() => {
    const item = pick(pool);
    const wrong = shuffle(uniqueWords(pool.filter((v) => v.fr !== item.fr))).slice(0, 3);
    const enToFr = Math.random() < 0.7;
    const options = shuffle([item, ...wrong]);
    return { item, options, enToFr };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, pool]);
  const clock = useGameClock(60, phase === 'play', () => setPhase('end'));

  const answer = (i: number) => {
    if (flash != null) return;
    const ok = q.options[i].fr === q.item.fr;
    setFlash(i);
    clock.answered();
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setScore((s) => s + (c >= 5 ? 2 : 1));
      sfx('ok');
    } else {
      setCombo(0);
      sfx('ko');
      misses.current.push(vocabMiss(q.item));
    }
    window.setTimeout(() => {
      setFlash(null);
      setRound((r) => r + 1);
    }, ok ? 220 : 700);
  };

  useKey(
    (e) => {
      if (phase === 'play' && /^[1-4]$/.test(e.key)) answer(Number(e.key) - 1);
    },
    [phase, q, flash, combo],
  );

  if (phase === 'start')
    return <StartCard timed icon="chrono" title="Chrono-Vocab" desc="Trouvez la bonne traduction, parmi vos mots des leçons. 5 bonnes réponses d’affilée = points doublés. Touches 1 à 4 au clavier." onStart={() => { misses.current = []; setScore(0); setCombo(0); setPhase('play'); }} />;
  if (phase === 'end') return <GameOver game="chrono" score={score} unit="points" misses={misses.current} onReplay={() => { misses.current = []; setScore(0); setCombo(0); setRound((r) => r + 1); setPhase('play'); }} />;

  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} />
      <div className="card center" style={{ padding: 28 }}>
        <p className="muted small">{q.enToFr ? 'Traduisez en français' : 'Traduisez en anglais'}</p>
        <p style={{ fontSize: '2rem', fontWeight: 600, margin: 0 }}>{q.enToFr ? q.item.en : q.item.fr}</p>
      </div>
      <div className="options mt">
        {q.options.map((o, i) => (
          <button
            key={i}
            className={'option' + (flash != null ? (o.fr === q.item.fr ? ' correct' : i === flash ? ' wrong' : '') : '')}
            onClick={() => answer(i)}
          >
            <span className="key">{i + 1}</span>
            {q.enToFr ? o.fr : o.en}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Faux amis ------------------------------ */

export function FauxAmis() {
  const ROUNDS = 10;
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState(() => shuffle(FALSE_FRIENDS).slice(0, ROUNDS));
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const misses = useRef<MissCard[]>([]);
  const ff = deck[i];
  const options = useMemo(() => {
    if (!ff) return [];
    const others = shuffle(FALSE_FRIENDS.filter((f) => f.en !== ff.en))
      .slice(0, 2)
      .map((f) => f.realMeaning);
    return shuffle([ff.realMeaning, ff.looksLike, ...others]);
  }, [ff]);

  const restart = () => {
    setDeck(shuffle(FALSE_FRIENDS).slice(0, ROUNDS));
    setI(0);
    setScore(0);
    setPicked(null);
    misses.current = [];
    setPhase('play');
  };

  if (phase === 'start')
    return <StartCard icon="faux-amis" title="Faux amis" desc={`${ROUNDS} mots anglais qui ressemblent au français… mais ne veulent pas dire la même chose. Saurez-vous éviter le piège ?`} onStart={restart} />;
  if (phase === 'end') return <GameOver game="faux-amis" score={score} unit={`/ ${ROUNDS}`} xpFactor={3} misses={misses.current} onReplay={restart} />;

  const choose = (k: number) => {
    if (picked != null) return;
    setPicked(k);
    if (options[k] === ff.realMeaning) {
      setScore((s) => s + 1);
      sfx('ok');
    } else {
      sfx('ko');
      misses.current.push({ id: `ff:${ff.en}`, kind: 'vocab', front: ff.en, back: `${ff.realMeaning} (et non « ${ff.looksLike} »)`, note: ff.example });
    }
    void say(ff.example);
  };

  return (
    <div className="narrow">
      <Hud score={score} label={`/ ${ROUNDS}`} />
      <div className="card center" style={{ padding: 24 }}>
        <p className="muted small">
          Mot {i + 1}/{ROUNDS} : que signifie
        </p>
        <p style={{ fontSize: '2.2rem', fontWeight: 600, margin: 0 }}>{ff.en}</p>
      </div>
      <div className="options mt">
        {options.map((o, k) => (
          <button
            key={k}
            className={'option' + (picked != null ? (o === ff.realMeaning ? ' correct' : k === picked ? ' wrong' : '') : '')}
            onClick={() => choose(k)}
          >
            {o}
          </button>
        ))}
      </div>
      {picked != null && (
        <div className={`feedback ${options[picked] === ff.realMeaning ? 'ok' : 'ko'}`}>
          <p style={{ margin: 0 }}>
            <strong>{ff.en}</strong> = {ff.realMeaning}. « {ff.looksLike} » se dit <strong>{ff.frWordInEnglish}</strong>.
          </p>
          <p className="small muted label-icon">
            <Icon name="speaker" size={14} /> {ff.example}
          </p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button
              className="btn primary"
              autoFocus
              onClick={() => {
                setPicked(null);
                if (i + 1 >= ROUNDS) setPhase('end');
                else setI(i + 1);
              }}
            >
              Suivant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Puzzle de phrases ------------------------------ */

export function Puzzle() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const pool = useMemo(() => orderPool(), []);
  const [ex, setEx] = useState<OrderExercise>(() => pick(pool));
  const [tiles, setTiles] = useState<string[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [shake, setShake] = useState(false);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(90, phase === 'play', () => setPhase('end'));

  useEffect(() => {
    setTiles(shuffle(ex.answer.split(/\s+/)));
    setPicked([]);
  }, [ex]);

  const next = () => setEx(pick(pool.filter((p) => p.id !== ex.id)));

  useEffect(() => {
    if (picked.length !== tiles.length || !tiles.length) return;
    const built = picked.map((k) => tiles[k]).join(' ');
    const ok = [ex.answer, ...(ex.alternatives ?? [])].some((a) => normalize(a) === normalize(built));
    if (ok) {
      sfx('ok');
      setScore((s) => s + 1);
      clock.answered();
      window.setTimeout(next, 250);
    } else {
      sfx('ko');
      if (!misses.current.some((m) => m.ref === ex.id)) misses.current.push({ id: `x:${ex.id}`, kind: 'mistake', front: ex.answer, back: ex.explanation, ref: ex.id });
      setShake(true);
      window.setTimeout(() => {
        setShake(false);
        setPicked([]);
      }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  if (phase === 'start')
    return <StartCard timed icon="puzzle" title="Puzzle de phrases" desc="90 secondes. Touchez les mots dans le bon ordre. Une erreur ? La phrase se remet à zéro." onStart={() => { misses.current = []; setScore(0); next(); setPhase('play'); }} />;
  if (phase === 'end') return <GameOver game="puzzle" score={score} unit="phrases" xpFactor={4} misses={misses.current} onReplay={() => { misses.current = []; setScore(0); next(); setPhase('play'); }} />;

  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} label="phrases" />
      <div className="card">
        <p className="muted">« {ex.translation} »</p>
        <div className="tiles answer-line" style={shake ? { animation: 'pop .3s' } : undefined}>
          {picked.map((k, j) => (
            <button key={j} className="tile" onClick={() => setPicked(picked.filter((_, x) => x !== j))}>
              {tiles[k]}
            </button>
          ))}
        </div>
        <div className="tiles">
          {tiles.map((w, k) => (
            <button key={k} className={`tile${picked.includes(k) ? ' used' : ''}`} disabled={picked.includes(k)} onClick={() => setPicked([...picked, k])}>
              {w}
            </button>
          ))}
        </div>
        <div className="row mt" style={{ justifyContent: 'flex-end' }}>
          <button
            className="btn ghost sm"
            onClick={() => {
              clock.answered();
              next();
            }}
          >
            Passer <Icon name="skip" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Dictée éclair ------------------------------ */

export function Dictee() {
  const ROUNDS = 8;
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [list, setList] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [score, setScore] = useState(0);
  const [shown, setShown] = useState<null | { ok: boolean; pts: number }>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const restart = () => {
    setList(shuffle(dictationPool()).slice(0, ROUNDS));
    setI(0);
    setScore(0);
    setText('');
    setShown(null);
    setPhase('play');
  };

  useEffect(() => {
    if (phase === 'play' && list[i]) {
      void say(list[i]);
      inputRef.current?.focus();
    }
  }, [phase, i, list]);

  const submit = () => {
    if (shown) {
      setShown(null);
      setText('');
      if (i + 1 >= ROUNDS) setPhase('end');
      else setI(i + 1);
      return;
    }
    const target = list[i];
    const r = checkAnswer(text, [target]);
    const pts = r.result === 'correct' ? 10 : Math.round(speechScore(target, text).score * 7);
    setScore((s) => s + pts);
    setShown({ ok: r.result !== 'wrong', pts });
    sfx(r.result === 'wrong' ? 'ko' : 'ok');
  };

  if (phase === 'start') return <StartCard icon="dictee" title="Dictée éclair" desc={`${ROUNDS} phrases à écouter et écrire. 10 points par phrase parfaite, des points partiels sinon.`} onStart={restart} />;
  if (phase === 'end') return <GameOver game="dictee" score={score} unit="points" xpFactor={0.5} onReplay={restart} />;

  return (
    <div className="narrow">
      <Hud score={score} label={`pts · ${i + 1}/${ROUNDS}`} />
      <div className="card">
        <div className="row" style={{ justifyContent: 'center', marginBottom: 16 }}>
          <button className="speaker-btn" onClick={() => void say(list[i])} aria-label="Réécouter">
            <Icon name="speaker" size={32} />
          </button>
          <button className="speaker-btn slow" onClick={() => void say(list[i], true)} aria-label="Écouter lentement">
            <Icon name="slow" size={26} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            ref={inputRef}
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            readOnly={!!shown}
            placeholder="Écrivez ce que vous entendez…"
            aria-label="Dictée"
            autoComplete="off"
            spellCheck={false}
          />
          {shown && (
            <div className={`feedback ${shown.ok ? 'ok' : 'ko'}`} style={{ position: 'static', margin: '14px 0 0', borderRadius: 14 }}>
              <strong>{list[i]}</strong> <span className="chip gold">+{shown.pts}</span>
            </div>
          )}
          <div className="row mt" style={{ justifyContent: 'flex-end' }}>
            <button className="btn primary" type="submit" disabled={!shown && !text.trim()}>
              {shown ? 'Suivant →' : 'Valider'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------ Défi prononciation ------------------------------ */

export function Prononciation() {
  const ROUNDS = 8;
  const [phase, setPhase] = useState<'start' | 'ear' | 'mouth' | 'end'>('start');
  const [pairs, setPairs] = useState(() => shuffle(MINIMAL_PAIRS).slice(0, ROUNDS));
  const [i, setI] = useState(0);
  const [target, setTarget] = useState<'a' | 'b'>('a');
  const [picked, setPicked] = useState<null | 'a' | 'b'>(null);
  const [score, setScore] = useState(0);
  const [twister, setTwister] = useState(() => pick(TONGUE_TWISTERS));
  const [heard, setHeard] = useState<{ text: string; score: number } | null>(null);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState('');
  const p = pairs[i];

  useEffect(() => {
    if (phase !== 'ear' || !p) return;
    const t: 'a' | 'b' = Math.random() < 0.5 ? 'a' : 'b';
    setTarget(t);
    setPicked(null);
    const id = window.setTimeout(() => void say(p[t]), 300);
    return () => window.clearTimeout(id);
  }, [phase, i, p]);

  const restart = () => {
    setPairs(shuffle(MINIMAL_PAIRS).slice(0, ROUNDS));
    setTwister(pick(TONGUE_TWISTERS));
    setI(0);
    setScore(0);
    setHeard(null);
    setPhase('ear');
  };

  const record = async () => {
    setErr('');
    setListening(true);
    try {
      const t = await listen({ silenceMs: 1500, noSpeechMs: 8000 }).result;
      if (!t) setErr('Je n’ai rien entendu, réessayez.');
      else {
        const s = speechScore(twister.text, t).score;
        setHeard({ text: t, score: s });
        sfx(s >= 0.8 ? 'win' : s >= 0.5 ? 'ok' : 'ko');
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setListening(false);
    }
  };

  if (phase === 'start')
    return (
      <StartCard
        icon="prononciation"
        title="Défi prononciation"
        desc={`Manche 1 : écoutez et reconnaissez le bon mot parmi ${ROUNDS} paires minimales (ship/sheep, think/sink…). Manche 2 : un virelangue à prononcer au micro.`}
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="prononciation" score={score} unit="points" xpFactor={2} onReplay={restart} />;

  if (phase === 'mouth')
    return (
      <div className="narrow">
        <Hud score={score} />
        <div className="card center">
          <p className="muted small">Manche 2 · Dites ce virelangue (bonus jusqu’à 10 points)</p>
          <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{twister.text}</p>
          <span className="chip primary">
            <Icon name="target" size={14} /> {twister.focus}
          </span>
          <div className="row mt" style={{ justifyContent: 'center' }}>
            <button className="speaker-btn slow" onClick={() => void say(twister.text, true)} aria-label="Écouter le modèle">
              <Icon name="speaker" size={32} />
            </button>
            <button className={`mic-btn${listening ? ' listening' : ''}`} onClick={() => void record()} disabled={listening} aria-label="Parler">
              <Icon name="mic" size={38} />
            </button>
          </div>
          {heard && (
            <p className="mt">
              Entendu : « {heard.text} » — <strong>{Math.round(heard.score * 100)} %</strong>
            </p>
          )}
          {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
          <div className="row mt" style={{ justifyContent: 'center' }}>
            <button
              className="btn primary"
              onClick={() => {
                setScore((s) => s + Math.round((heard?.score ?? 0) * 10));
                setPhase('end');
              }}
            >
              {heard ? 'Terminer' : 'Passer'}
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="narrow">
      <Hud score={score} label={`pts · ${i + 1}/${ROUNDS}`} />
      <div className="card center">
        <p className="muted small">Manche 1 · Quel mot avez-vous entendu ?</p>
        <button className="speaker-btn" onClick={() => void say(p[target])} aria-label="Réécouter">
          <Icon name="speaker" size={32} />
        </button>
        <p className="small muted mt">{p.focus}</p>
      </div>
      <div className="grid-2 mt">
        {(['a', 'b'] as const).map((k) => (
          <button
            key={k}
            className={'option' + (picked ? (k === target ? ' correct' : k === picked ? ' wrong' : '') : '')}
            style={{ justifyContent: 'center', fontSize: '1.5rem', minHeight: 80 }}
            onClick={() => {
              if (picked) return;
              setPicked(k);
              if (k === target) {
                setScore((s) => s + 2);
                sfx('ok');
              } else sfx('ko');
            }}
          >
            {p[k]}
          </button>
        ))}
      </div>
      {picked && (
        <div className="row mt" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            <button className="btn ghost sm" onClick={() => void say(p.a)}>
              <Icon name="speaker" size={16} /> {p.a}
            </button>
            <button className="btn ghost sm" onClick={() => void say(p.b)}>
              <Icon name="speaker" size={16} /> {p.b}
            </button>
          </div>
          <button
            className="btn primary"
            autoFocus
            onClick={() => {
              if (i + 1 >= ROUNDS) setPhase('mouth');
              else setI(i + 1);
            }}
          >
            Suivant →
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Verbes irréguliers ------------------------------ */

/** Verbes indispensables jusqu’en A2, tous ensuite. */
function verbPool(): IrregularVerb[] {
  const lv = getState().profile.level ?? 'A2';
  return LEVELS.indexOf(lv) <= 1 ? IRREGULAR_VERBS.filter((v) => v.band === 'A') : IRREGULAR_VERBS;
}

const firstForm = (forms: string) => forms.split('|')[0];

export function VerbesIrreguliers() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState<IrregularVerb[]>(() => shuffle(verbPool()));
  const [i, setI] = useState(0);
  const [past, setPast] = useState('');
  const [part, setPart] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [shown, setShown] = useState<null | { past: boolean; part: boolean }>(null);
  const pastRef = useRef<HTMLInputElement>(null);
  const partRef = useRef<HTMLInputElement>(null);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(90, phase === 'play', () => setPhase('end'));
  const v = deck[i % deck.length];
  const iRef = useRef(i);
  iRef.current = i;

  const restart = () => {
    setDeck(shuffle(verbPool()));
    setI(0);
    setScore(0);
    setCombo(0);
    setPast('');
    setPart('');
    setShown(null);
    misses.current = [];
    setPhase('play');
  };

  useEffect(() => {
    if (phase === 'play' && !shown) pastRef.current?.focus();
  }, [phase, i, shown]);

  const next = () => {
    setShown(null);
    setPast('');
    setPart('');
    setI((x) => x + 1);
  };

  const submit = () => {
    if (shown) return next();
    if (!past.trim() || !part.trim()) {
      (past.trim() ? partRef : pastRef).current?.focus();
      return;
    }
    const okPast = formMatches(past, v.past);
    const okPart = formMatches(part, v.participle);
    const both = okPast && okPart;
    const c = both ? combo + 1 : 0;
    setCombo(c);
    setScore((s) => s + (Number(okPast) + Number(okPart)) * (c >= 5 ? 2 : 1));
    setShown({ past: okPast, part: okPart });
    clock.answered();
    if (!both)
      misses.current.push({ id: `vb:${v.base}`, kind: 'vocab', front: `${v.base}, ${firstForm(v.past)}, ${firstForm(v.participle)}`, back: v.fr });
    void say(`${v.base}, ${firstForm(v.past)}, ${firstForm(v.participle)}`);
    if (both) {
      sfx('ok');
      // Sans faute : verbe suivant automatiquement (sauf si l’apprenant a déjà avancé).
      const at = i;
      window.setTimeout(() => iRef.current === at && next(), 700);
    } else sfx('ko');
  };

  if (phase === 'start')
    return (
      <StartCard
        timed
        icon="verbes"
        title="Verbes irréguliers"
        desc="90 secondes. Pour chaque verbe, écrivez le prétérit puis le participe passé (go → went → gone). 1 point par forme juste, points doublés à partir de 5 verbes parfaits d’affilée."
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="verbes" score={score} unit="formes" xpFactor={1} misses={misses.current} onReplay={restart} />;

  const status = (ok: boolean | undefined) => (shown ? (ok ? ' ok' : ' ko') : '');
  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} label="formes" />
      <div className="card center" style={{ padding: 24 }}>
        <p className="muted small" style={{ margin: 0 }}>
          {v.fr}
        </p>
        <p style={{ fontSize: '2.2rem', fontWeight: 600, margin: '4px 0 0' }}>
          to {v.base}{' '}
          <button className="round-btn sm" style={{ verticalAlign: 'middle' }} onClick={() => void say(v.base)} aria-label={`Écouter ${v.base}`}>
            <Icon name="speaker" size={16} />
          </button>
        </p>
      </div>
      <form
        className="card mt"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="verb-forms">
          <label className="field">
            Prétérit
            <input
              ref={pastRef}
              className={`input${status(shown?.past)}`}
              value={past}
              onChange={(e) => setPast(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !shown && !part.trim()) {
                  e.preventDefault();
                  partRef.current?.focus();
                }
              }}
              readOnly={!!shown}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="went"
            />
          </label>
          <label className="field">
            Participe passé
            <input
              ref={partRef}
              className={`input${status(shown?.part)}`}
              value={part}
              onChange={(e) => setPart(e.target.value)}
              readOnly={!!shown}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="gone"
            />
          </label>
        </div>
        {shown && !(shown.past && shown.part) && (
          <div className="feedback ko" style={{ position: 'static', margin: '14px 0 0', borderRadius: 14 }}>
            <strong>
              {v.base} → {v.past.replace('|', ' / ')} → {v.participle.replace('|', ' / ')}
            </strong>
          </div>
        )}
        <div className="row mt" style={{ justifyContent: 'flex-end' }}>
          <button className="btn primary" type="submit">
            {shown ? 'Suivant →' : 'Valider'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------ Phrase juste ? ------------------------------ */

interface MistakeRound {
  m: CommonMistake;
  /** La phrase affichée est-elle la version fautive ? */
  wrong: boolean;
}

function mistakeDeck(): MistakeRound[] {
  return shuffle(COMMON_MISTAKES).map((m) => ({ m, wrong: Math.random() < 0.55 }));
}

export function PhraseJuste() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState<MistakeRound[]>(() => mistakeDeck());
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [answer, setAnswer] = useState<null | { saidCorrect: boolean; ok: boolean }>(null);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(60, phase === 'play', () => setPhase('end'));
  const r = deck[i % deck.length];
  const iRef = useRef(i);
  iRef.current = i;

  const restart = () => {
    setDeck(mistakeDeck());
    setI(0);
    setScore(0);
    setCombo(0);
    setAnswer(null);
    misses.current = [];
    setPhase('play');
  };

  const next = () => {
    setAnswer(null);
    setI((x) => x + 1);
  };

  const choose = (saidCorrect: boolean) => {
    if (answer) return;
    const ok = saidCorrect === !r.wrong;
    setAnswer({ saidCorrect, ok });
    clock.answered();
    // En révision : retrouver la phrase correcte à partir de la faute.
    if (!ok)
      misses.current.push({
        id: `cm:${r.m.right.toLowerCase().slice(0, 60)}`,
        kind: 'phrase',
        front: r.m.right,
        back: r.m.tip,
        prompt: r.m.wrong,
        note: 'Faute fréquente (jeu « Phrase juste ? »)',
      });
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setScore((s) => s + (c >= 5 ? 2 : 1));
      sfx('ok');
      // Bonne réponse : on enchaîne (un peu plus tard si la correction est affichée).
      const at = i;
      window.setTimeout(() => iRef.current === at && next(), r.wrong ? 1300 : 450);
    } else {
      setCombo(0);
      sfx('ko');
    }
  };

  useKey(
    (e) => {
      if (phase !== 'play') return;
      if (e.key === '1' || e.key === 'ArrowLeft') choose(true);
      else if (e.key === '2' || e.key === 'ArrowRight') choose(false);
      else if (e.key === 'Enter' && answer && !answer.ok) next();
    },
    [phase, answer, r, combo, i],
  );

  if (phase === 'start')
    return (
      <StartCard
        timed
        icon="phrase-juste"
        title="Phrase juste ?"
        desc="60 secondes. Chaque phrase est-elle correcte ou fautive ? Les pièges viennent des fautes les plus fréquentes des francophones. Touches 1 et 2 (ou ← →) au clavier."
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="phrase-juste" score={score} unit="points" xpFactor={2} misses={misses.current} onReplay={restart} />;

  const shownText = r.wrong ? r.m.wrong : r.m.right;
  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} />
      <div className="card center" style={{ padding: 28 }}>
        <p className="muted small">Cette phrase est-elle correcte ?</p>
        <p style={{ fontSize: '1.6rem', fontWeight: 600, margin: 0 }}>{shownText}</p>
      </div>
      <div className="grid-2 mt">
        {[true, false].map((c) => (
          <button
            key={String(c)}
            className={'option' + (answer ? (c === !r.wrong ? ' correct' : c === answer.saidCorrect ? ' wrong' : '') : '')}
            style={{ justifyContent: 'center', minHeight: 70 }}
            onClick={() => choose(c)}
          >
            <span className="key">{c ? 1 : 2}</span>
            <Icon name={c ? 'ok' : 'ko'} size={20} /> {c ? 'Correcte' : 'Fautive'}
          </button>
        ))}
      </div>
      {answer && (r.wrong || !answer.ok) && (
        <div className={`feedback ${answer.ok ? 'ok' : 'ko'}`}>
          <p style={{ margin: 0 }}>
            {r.wrong ? (
              <>
                <del>{r.m.wrong}</del> → <strong>{r.m.right}</strong>
              </>
            ) : (
              <>
                <strong>{r.m.right}</strong> était correcte (la faute fréquente : <del>{r.m.wrong}</del>).
              </>
            )}
          </p>
          <p className="small" style={{ margin: '6px 0 0' }}>
            <Rich text={r.m.tip} />
          </p>
          {!answer.ok && (
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button className="btn primary" autoFocus onClick={next}>
                Suivant →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Memory des mots ------------------------------ */

interface MemoryCard {
  key: number;
  pair: number;
  text: string;
  lang: 'en' | 'fr';
}

function memoryDeck(pairs: number): MemoryCard[] {
  const seen = new Set<string>();
  const items = shuffle(vocabPool()).filter((v) => {
    const k1 = v.en.toLowerCase();
    const k2 = v.fr.toLowerCase();
    if (v.en.length > 18 || v.fr.length > 20 || seen.has(k1) || seen.has(k2)) return false;
    seen.add(k1);
    seen.add(k2);
    return true;
  });
  const chosen = items.slice(0, pairs);
  return shuffle(
    chosen.flatMap((v, p) => [
      { key: p * 2, pair: p, text: v.en, lang: 'en' as const },
      { key: p * 2 + 1, pair: p, text: v.fr, lang: 'fr' as const },
    ]),
  );
}

/** Score du Memory : 100 pour un sans-faute rapide, −4 par paire ratée, −1 toutes les 5 s. */
export function memoryScore(pairs: number, moves: number, seconds: number): number {
  return Math.max(10, 100 - 4 * Math.max(0, moves - pairs) - Math.floor(seconds / 5));
}

export function MemoryMots() {
  const PAIRS = 8;
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [found, setFound] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [final, setFinal] = useState(0);
  const startedAt = useRef(0);

  const restart = () => {
    setCards(memoryDeck(PAIRS));
    setFlipped([]);
    setFound(new Set());
    setMoves(0);
    setElapsed(0);
    startedAt.current = performance.now();
    setPhase('play');
  };

  useEffect(() => {
    if (phase !== 'play') return;
    const t = window.setInterval(() => setElapsed(Math.floor((performance.now() - startedAt.current) / 1000)), 500);
    return () => window.clearInterval(t);
  }, [phase]);

  const flip = (k: number) => {
    const c = cards[k];
    if (!c || flipped.length >= 2 || flipped.includes(k) || found.has(c.pair)) return;
    if (c.lang === 'en') void say(c.text);
    const now = [...flipped, k];
    setFlipped(now);
    if (now.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = now.map((x) => cards[x]);
    if (a.pair === b.pair) {
      sfx('ok');
      const nextFound = new Set(found).add(a.pair);
      setFound(nextFound);
      window.setTimeout(() => setFlipped([]), 250);
      if (nextFound.size === PAIRS) {
        const secs = Math.floor((performance.now() - startedAt.current) / 1000);
        setFinal(memoryScore(PAIRS, moves + 1, secs));
        window.setTimeout(() => setPhase('end'), 600);
      }
    } else {
      sfx('ko');
      window.setTimeout(() => setFlipped([]), 950);
    }
  };

  if (phase === 'start')
    return (
      <StartCard
        icon="memory"
        title="Memory des mots"
        desc={`${PAIRS} paires anglais–français cachées sous ${PAIRS * 2} cartes. Retournez-en deux à la fois : chaque paire ratée et chaque seconde coûtent des points.`}
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="memory" score={final} unit="points" xpFactor={0.3} onReplay={restart} />;

  return (
    <div className="narrow">
      <div className="row between mb">
        <span className="chip hud" aria-live="off">
          <Icon name="hourglass" size={16} /> {elapsed}s
        </span>
        <span className="chip hud gold">
          <Icon name="star" size={16} style={{ fill: 'currentColor' }} /> {found.size}/{PAIRS} paires · {moves} coup{moves > 1 ? 's' : ''}
        </span>
      </div>
      <div className="memory-grid" role="grid" aria-label="Cartes du Memory">
        {cards.map((c, k) => {
          const isFound = found.has(c.pair);
          const visible = isFound || flipped.includes(k);
          return (
            <button
              key={c.key}
              className={`memory-card${visible ? ' up' : ''}${isFound ? ' found' : ''} ${c.lang}`}
              onClick={() => flip(k)}
              disabled={isFound}
              aria-label={visible ? `${c.lang === 'en' ? 'Anglais' : 'Français'} : ${c.text}` : `Carte ${k + 1}, cachée`}
            >
              {visible ? (
                <>
                  <span className="lang">{c.lang === 'en' ? 'EN' : 'FR'}</span>
                  <span className="txt">{c.text}</span>
                </>
              ) : (
                <span className="back" aria-hidden>
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ In, on ou at ? ------------------------------ */

export function Prepositions() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState<PrepositionItem[]>(() => shuffle(PREPOSITION_ITEMS));
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [answer, setAnswer] = useState<null | { word: Preposition; ok: boolean }>(null);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(60, phase === 'play', () => setPhase('end'));
  const item = deck[i % deck.length];
  const iRef = useRef(i);
  iRef.current = i;

  const restart = () => {
    setDeck(shuffle(PREPOSITION_ITEMS));
    setI(0);
    setScore(0);
    setCombo(0);
    setAnswer(null);
    misses.current = [];
    setPhase('play');
  };

  const next = () => {
    setAnswer(null);
    setI((v) => v + 1);
  };

  const choose = (word: Preposition) => {
    if (answer) return;
    const ok = word === item.answer;
    setAnswer({ word, ok });
    clock.answered();
    if (!ok)
      misses.current.push({
        id: `prep:${fillGap(item).toLowerCase().slice(0, 60)}`,
        kind: 'phrase',
        front: fillGap(item),
        back: item.tip,
        prompt: fillGap(item, word),
        note: 'Préposition (jeu « In, on ou at ? »)',
      });
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setScore((s) => s + (c >= 5 ? 2 : 1));
      sfx('ok');
      const at = i;
      window.setTimeout(() => iRef.current === at && next(), 700);
    } else {
      setCombo(0);
      sfx('ko');
    }
  };

  useKey(
    (e) => {
      if (phase !== 'play') return;
      const k = Number(e.key);
      if (k >= 1 && k <= PREPOSITIONS.length) choose(PREPOSITIONS[k - 1]);
      else if (e.key === 'Enter' && answer && !answer.ok) next();
    },
    [phase, answer, item, combo, i],
  );

  if (phase === 'start')
    return (
      <StartCard
        timed
        icon="prepositions"
        title="In, on ou at ?"
        desc="60 secondes pour compléter un maximum de phrases avec la bonne préposition de temps ou de lieu : at 9 o’clock, on Monday, in July… Touches 1, 2 et 3 au clavier."
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="prepositions" score={score} unit="points" xpFactor={2} misses={misses.current} onReplay={restart} />;

  const [before, after] = item.text.split('___');
  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} />
      <div className="card center" style={{ padding: 28 }}>
        <p className="muted small">Complétez avec in, on ou at.</p>
        <p className="prep-sentence">
          {before}
          {/* Une fois répondu, le trou montre toujours la bonne réponse, donc en vert. */}
          <span className={'prep-gap' + (answer ? ' ok' : '')}>{answer ? item.answer : '…'}</span>
          {after}
        </p>
      </div>
      <div className="prep-options mt">
        {PREPOSITIONS.map((p, k) => (
          <button
            key={p}
            className={'option' + (answer ? (p === item.answer ? ' correct' : p === answer.word ? ' wrong' : '') : '')}
            style={{ justifyContent: 'center', minHeight: 70, fontSize: '1.3rem' }}
            onClick={() => choose(p)}
          >
            <span className="key">{k + 1}</span>
            <strong>{p}</strong>
          </button>
        ))}
      </div>
      {answer && !answer.ok && (
        <div className="feedback ko">
          <p style={{ margin: 0 }}>
            <del>{fillGap(item, answer.word)}</del> → <strong>{fillGap(item)}</strong>
            <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => void say(fillGap(item))} aria-label="Écouter la phrase">
              <Icon name="speaker" size={16} />
            </button>
          </p>
          <p className="small" style={{ margin: '6px 0 0' }}>
            <Rich text={item.tip} />
          </p>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
            <button className="btn primary" autoFocus onClick={next}>
              Suivant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Verbes à particule ------------------------------ */

/** Verbes à particule du niveau de l’apprenant (au moins jusqu’à B1, un cran au-dessus de son niveau). */
function phrasalPool(): PhrasalVerb[] {
  const lv = getState().profile.level ?? 'A2';
  const max = Math.max(LEVELS.indexOf(lv) + 1, LEVELS.indexOf('B1'));
  return PHRASAL_VERBS.filter((v) => LEVELS.indexOf(v.level) <= max);
}

export function Particules() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState<PhrasalVerb[]>(() => shuffle(phrasalPool()));
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [answer, setAnswer] = useState<null | { p: Particle; ok: boolean }>(null);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(60, phase === 'play', () => setPhase('end'));
  const pv = deck[i % deck.length];
  const options = useMemo(() => shuffle([pv.particle, ...shuffle(PARTICLES.filter((p) => p !== pv.particle)).slice(0, 3)]), [pv]);
  const iRef = useRef(i);
  iRef.current = i;

  const restart = () => {
    setDeck(shuffle(phrasalPool()));
    setI(0);
    setScore(0);
    setCombo(0);
    setAnswer(null);
    misses.current = [];
    setPhase('play');
  };
  const next = () => {
    setAnswer(null);
    setI((v) => v + 1);
  };
  const choose = (p: Particle) => {
    if (answer) return;
    const ok = p === pv.particle;
    setAnswer({ p, ok });
    clock.answered();
    void say(pv.example);
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setScore((s) => s + (c >= 5 ? 2 : 1));
      sfx('ok');
      const at = i;
      window.setTimeout(() => iRef.current === at && next(), 1100);
    } else {
      setCombo(0);
      sfx('ko');
      misses.current.push({ id: `pv:${pv.verb}`, kind: 'vocab', front: pv.verb, back: pv.fr, note: pv.example });
    }
  };

  useKey(
    (e) => {
      if (phase !== 'play') return;
      const k = Number(e.key);
      if (k >= 1 && k <= options.length) choose(options[k - 1]);
      else if (e.key === 'Enter' && answer && !answer.ok) next();
    },
    [phase, answer, pv, combo, i, options],
  );

  if (phase === 'start')
    return (
      <StartCard
        timed
        icon="particules"
        title="Verbes à particule"
        desc="60 secondes. Le sens est donné en français : choisissez la particule qui complète le verbe (give up, look after…). Touches 1 à 4 au clavier."
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="particules" score={score} unit="points" xpFactor={2} misses={misses.current} onReplay={restart} />;

  const [before, after] = particleGap(pv).split('___');
  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} />
      <div className="card center" style={{ padding: 28 }}>
        <p className="muted small">« {pv.fr} »</p>
        <p className="prep-sentence">
          {before}
          <span className={'prep-gap' + (answer ? ' ok' : '')}>{answer ? pv.particle : '…'}</span>
          {after}
        </p>
      </div>
      <div className="options mt particle-options">
        {options.map((p, k) => (
          <button
            key={p}
            className={'option' + (answer ? (p === pv.particle ? ' correct' : p === answer.p ? ' wrong' : '') : '')}
            style={{ justifyContent: 'center' }}
            onClick={() => choose(p)}
          >
            <span className="key">{k + 1}</span>
            <strong>{p}</strong>
          </button>
        ))}
      </div>
      {answer && !answer.ok && (
        <div className="feedback ko">
          <p style={{ margin: 0 }}>
            <strong>{pv.verb}</strong> : {pv.fr}
          </p>
          <p className="small" style={{ margin: '6px 0 0' }}>
            {pv.example}
          </p>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
            <button className="btn primary" autoFocus onClick={next}>
              Suivant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Formel ou familier ? ------------------------------ */

interface RegisterRound {
  pair: RegisterPair;
  formal: boolean;
  situation: string;
  options: string[];
}

function registerDeck(): RegisterRound[] {
  return shuffle(REGISTER_PAIRS).map((pair) => {
    const formal = Math.random() < 0.5;
    return { pair, formal, situation: pick(formal ? REGISTER_SITUATIONS.formal : REGISTER_SITUATIONS.informal), options: shuffle([pair.formal, pair.informal]) };
  });
}

export function Registres() {
  const [phase, setPhase] = useState<'start' | 'play' | 'end'>('start');
  const [deck, setDeck] = useState<RegisterRound[]>(() => registerDeck());
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [answer, setAnswer] = useState<null | { text: string; ok: boolean }>(null);
  const misses = useRef<MissCard[]>([]);
  const clock = useGameClock(60, phase === 'play', () => setPhase('end'));
  const r = deck[i % deck.length];
  const right = r.formal ? r.pair.formal : r.pair.informal;
  const iRef = useRef(i);
  iRef.current = i;

  const restart = () => {
    setDeck(registerDeck());
    setI(0);
    setScore(0);
    setCombo(0);
    setAnswer(null);
    misses.current = [];
    setPhase('play');
  };
  const next = () => {
    setAnswer(null);
    setI((v) => v + 1);
  };
  const choose = (text: string) => {
    if (answer) return;
    const ok = text === right;
    setAnswer({ text, ok });
    clock.answered();
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setScore((s) => s + (c >= 5 ? 2 : 1));
      sfx('ok');
      const at = i;
      window.setTimeout(() => iRef.current === at && next(), 1100);
    } else {
      setCombo(0);
      sfx('ko');
      misses.current.push({
        id: `rg:${r.pair.formal.toLowerCase().slice(0, 60)}`,
        kind: 'vocab',
        front: r.pair.formal,
        back: `${r.pair.fr} (soutenu ; courant : ${r.pair.informal})`,
      });
    }
  };

  useKey(
    (e) => {
      if (phase !== 'play') return;
      if (e.key === '1' || e.key === '2') choose(r.options[Number(e.key) - 1]);
      else if (e.key === 'Enter' && answer && !answer.ok) next();
    },
    [phase, answer, r, combo, i],
  );

  if (phase === 'start')
    return (
      <StartCard
        timed
        icon="registres"
        title="Formel ou familier ?"
        desc="60 secondes. Pour chaque situation, choisissez l’expression qui convient : courante entre amis, soutenue à l’écrit professionnel. Touches 1 et 2 au clavier."
        onStart={restart}
      />
    );
  if (phase === 'end') return <GameOver game="registres" score={score} unit="points" xpFactor={2} misses={misses.current} onReplay={restart} />;

  return (
    <div className="narrow">
      <Hud left={clock.left} progress={clock.progress} score={score} combo={combo} />
      <div className="card center" style={{ padding: 24 }}>
        <span className={`chip ${r.formal ? 'primary' : 'gold'}`}>{r.formal ? 'Situation formelle' : 'Situation familière'}</span>
        <p style={{ fontSize: '1.2rem', fontWeight: 600, margin: '10px 0 4px' }}>{r.situation}</p>
        <p className="muted small" style={{ margin: 0 }}>
          Pour dire « {r.pair.fr} », vous écrivez :
        </p>
      </div>
      <div className="grid-2 mt">
        {r.options.map((o, k) => (
          <button
            key={o}
            className={'option' + (answer ? (o === right ? ' correct' : o === answer.text ? ' wrong' : '') : '')}
            style={{ justifyContent: 'center', minHeight: 70 }}
            onClick={() => choose(o)}
          >
            <span className="key">{k + 1}</span>
            {o}
          </button>
        ))}
      </div>
      {answer && !answer.ok && (
        <div className="feedback ko">
          <p style={{ margin: 0 }}>
            Soutenu : <strong>{r.pair.formal}</strong> · courant : <strong>{r.pair.informal}</strong>
          </p>
          <p className="small" style={{ margin: '6px 0 0' }}>
            {r.formal
              ? 'À l’écrit professionnel, on choisit le registre soutenu.'
              : 'Entre proches, le registre soutenu sonne raide : les francophones l’emploient souvent par réflexe (mots d’origine latine).'}
          </p>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
            <button className="btn primary" autoFocus onClick={next}>
              Suivant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function GameRouter({ id }: { id: string }) {
  switch (id) {
    case 'particules':
      return <Particules />;
    case 'registres':
      return <Registres />;
    case 'prepositions':
      return <Prepositions />;
    case 'verbes':
      return <VerbesIrreguliers />;
    case 'phrase-juste':
      return <PhraseJuste />;
    case 'memory':
      return <MemoryMots />;
    case 'chrono':
      return <ChronoVocab />;
    case 'faux-amis':
      return <FauxAmis />;
    case 'puzzle':
      return <Puzzle />;
    case 'dictee':
      return <Dictee />;
    case 'prononciation':
      return <Prononciation />;
    default:
      return (
        <div className="card">
          Jeu introuvable.{' '}
          <button className="btn" onClick={() => navigate('/jeux')}>
            Retour
          </button>
        </div>
      );
  }
}
