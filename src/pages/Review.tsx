/* ------------------------------------------------------------------
 * Révisions espacées (boîtes de Leitner), en rappel actif selon la carte :
 *  - mot nouveau : anglais → français, carte retournée et auto-évaluée ;
 *  - mot déjà vu : français → anglais, à écrire (ou à dire) ;
 *  - exercice raté : l’exercice revient tel quel ;
 *  - correction d’Emma : « Vous aviez dit… », à corriger soi-même ;
 *  - prononciation : le mot à redire au micro.
 * L’XP est gagnée à chaque carte : une séance interrompue compte aussi.
 * ------------------------------------------------------------------ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_UNITS } from '../data/lessons';
import type { Exercise } from '../types';
import ExerciseView from '../components/ExerciseView';
import SessionNext from '../components/SessionNext';
import {
  claimQuests,
  dayKey,
  dueCards,
  forecast,
  getState,
  gradeSrs,
  reward,
  useAppState,
  type SrsCard,
} from '../lib/store';
import { XP } from '../lib/xp';
import { checkAnswer, speechScore, type MatchResult } from '../lib/text';
import { wordDiff } from '../lib/corrector';
import { say } from '../lib/tts';
import { listen } from '../lib/stt';
import { celebrate, navigate, notify, notifyBadges, ProgressBar, Rich, sfx, useImmersive, useKey } from '../components/ui';
import Icon, { ICONS, IconBadge } from '../components/Icon';

const EX_INDEX = new Map<string, Exercise>(ALL_UNITS.flatMap((u) => u.exercises.map((e) => [e.id, e] as [string, Exercise])));
const SESSION_SIZE = 15;

type Mode = 'exercise' | 'recognize' | 'produce' | 'fix' | 'pron' | 'flip';

/** Ce que l’apprenant avait dit (correction d’Emma) : champ dédié, ou ancienne note « Vous aviez dit : … ». */
function saidBefore(c: SrsCard): string | null {
  if (c.prompt) return c.prompt;
  const m = c.note?.match(/^Vous aviez dit : (.+)$/);
  return m ? m[1] : null;
}

export function cardMode(c: SrsCard): Mode {
  if (c.kind === 'mistake') return c.ref && EX_INDEX.has(c.ref) ? 'exercise' : 'flip';
  if (c.kind === 'pron' || (c.kind === 'phrase' && c.id.startsWith('pr:'))) return 'pron';
  if (c.kind === 'phrase') return saidBefore(c) ? 'fix' : 'flip';
  // Mot : d’abord le reconnaître, ensuite le retrouver (plus difficile, plus durable).
  return c.box <= 1 ? 'recognize' : 'produce';
}

const INSTRUCTION: Record<Mode, string> = {
  exercise: 'Exercice à reprendre',
  recognize: 'Que signifie ce mot ?',
  produce: 'Comment dit-on en anglais ?',
  fix: 'Corrigez la phrase',
  pron: 'Prononcez ce mot',
  flip: 'Vous souvenez-vous ?',
};

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n > 1 ? many : one}`;
}

export default function Review({ autostart = false }: { autostart?: boolean }) {
  const srs = useAppState((s) => s.srs);
  const due = useMemo(() => dueCards(getState()), [srs]);
  const total = Object.keys(srs).length;
  const [session, setSession] = useState<SrsCard[] | null>(null);
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(0);
  const [ko, setKo] = useState(0);
  const graded = useRef(0);

  useImmersive(!!session && session.length > 0);

  const boxes = [1, 2, 3, 4, 5].map((b) => Object.values(srs).filter((c) => c.box === b).length);
  const next = useMemo(() => forecast(getState(), 8), [srs]);
  const tomorrow = next[1]?.count ?? 0;
  const week = next.slice(1).reduce((a, d) => a + d.count, 0);

  const start = (cards: SrsCard[]) => {
    graded.current = 0;
    setSession(cards.slice(0, SESSION_SIZE));
    setI(0);
    setOk(0);
    setKo(0);
  };

  // Séance du jour : les révisions commencent tout de suite.
  useEffect(() => {
    if (autostart && due.length) start(due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quêtes validées en quittant une séance commencée (l’XP a déjà été gagnée carte par carte).
  useEffect(
    () => () => {
      if (graded.current) claimQuests().forEach((q) => notify('ok', `Quête accomplie : ${q.label} (+${q.reward} XP)`));
    },
    [],
  );

  /** good = null : carte passée sans note (« Je ne peux pas parler maintenant »), elle reste à réviser. */
  const grade = (card: SrsCard, good: boolean | null) => {
    if (good !== null) {
      gradeSrs(card.id, good);
      graded.current++;
      if (good) setOk((n) => n + 1);
      else setKo((n) => n + 1);
      notifyBadges(reward({ xp: good ? XP.reviewGood : XP.reviewAgain, day: { reviews: 1 }, totals: { reviews: 1 } }));
    }
    if (session && i + 1 < session.length) setI(i + 1);
    else {
      claimQuests().forEach((q) => notify('ok', `Quête accomplie : ${q.label} (+${q.reward} XP)`));
      graded.current = 0;
      celebrate();
      setSession([]);
    }
  };

  if (session && session.length === 0) {
    return (
      <div className="narrow card center">
        <IconBadge icon={ICONS.review} tone="primary" size={34} className="hero-ico" />
        <h1>Révisions terminées !</h1>
        <p className="muted">
          {ok ? `${plural(ok, 'carte sue', 'cartes sues')}, elles reviendront plus tard (3, 7, 16 puis 35 jours). ` : ''}
          {ko ? `${plural(ko, 'carte', 'cartes')} à revoir, de retour demain. ` : ''}
          {!ok && !ko ? 'Les cartes passées restent à réviser. ' : ''}C’est la
          répétition espacée : chaque rappel au bon moment ancre le mot plus durablement.
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <SessionNext current="review" />
        </div>
        <div className="row mt" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => setSession(null)}>
            Retour
          </button>
          <button className="btn" onClick={() => navigate('/jeux')}>
            <Icon name="games" size={18} /> Jouer un peu
          </button>
        </div>
      </div>
    );
  }

  if (session) {
    const card = session[i];
    return (
      <div className="ex-shell">
        <div className="ex-top">
          <button className="btn ghost icon" aria-label="Arrêter (les cartes déjà notées sont gardées)" onClick={() => setSession(null)}>
            <Icon name="close" size={20} />
          </button>
          <ProgressBar value={i / session.length} label="Progression des révisions" />
          <span className="chip">
            {i + 1}/{session.length}
          </span>
        </div>
        <ReviewCard key={card.id} card={card} onGrade={(good) => grade(card, good)} />
      </div>
    );
  }

  // Rien de dû : on peut réviser en avance les cartes les plus fragiles.
  const ahead = Object.values(srs)
    .filter((c) => c.due > dayKey())
    .sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));

  return (
    <div className="narrow">
      <div className="page-head">
        <h1 className="title-icon">
          <IconBadge icon={ICONS.review} tone="primary" />
          Révisions
        </h1>
        <p>Répétition espacée : on revoit chaque mot et chaque erreur juste avant de l’oublier, en cherchant soi-même la réponse.</p>
      </div>
      <div className="card center">
        <div className="big" style={{ fontSize: '2.6rem', fontWeight: 600 }}>
          {due.length}
        </div>
        <p className="muted">
          {due.length > 1 ? 'cartes à réviser aujourd’hui' : 'carte à réviser aujourd’hui'} · {total} au total
        </p>
        {due.length > 0 ? (
          <button className="btn primary lg" onClick={() => start(due)}>
            Réviser {plural(Math.min(SESSION_SIZE, due.length), 'carte')}
          </button>
        ) : (
          <>
            <p className="small">
              {total === 0 ? 'Terminez une leçon : ses mots arriveront ici dès le lendemain.' : 'Rien à réviser pour le moment.'}
            </p>
            {ahead.length > 0 && (
              <button className="btn" onClick={() => start(ahead)}>
                <Icon name="replay" size={16} /> Réviser en avance les cartes les plus fragiles
              </button>
            )}
          </>
        )}
        {total > 0 && (
          <p className="tiny muted" style={{ margin: '12px 0 0' }}>
            À venir : {tomorrow ? `${plural(tomorrow, 'carte')} demain` : 'rien demain'} · {plural(week, 'carte')} sur 7 jours
          </p>
        )}
      </div>
      {total > 0 && (
        <div className="card mt">
          <h3>Boîtes de Leitner</h3>
          <div className="bars" style={{ height: 100 }}>
            {boxes.map((n, k) => (
              <div key={k} className="bar">
                <span className="tiny">{n}</span>
                <span className="fill" style={{ height: `${total ? (n / total) * 100 : 0}%` }} />
                <span>Boîte {k + 1}</span>
              </div>
            ))}
          </div>
          <p className="tiny muted">
            Une carte sue monte d’une boîte et revient plus tard ; une carte à revoir retourne en boîte 1. Les mots se reconnaissent d’abord (boîte 1),
            puis se retrouvent en anglais.
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Une carte ------------------------------ */

function ReviewCard({ card, onGrade }: { card: SrsCard; onGrade: (good: boolean | null) => void }) {
  const mode = cardMode(card);
  if (mode === 'exercise') {
    const ex = EX_INDEX.get(card.ref!)!;
    return <ExerciseView exercise={ex} onDone={(r) => onGrade(r === 'correct' || r === 'typo')} />;
  }
  if (mode === 'recognize' || mode === 'flip') return <FlipCard card={card} mode={mode} onGrade={onGrade} />;
  return <RecallCard card={card} mode={mode} onGrade={onGrade} />;
}

/** Carte à retourner, auto-évaluée (mot nouveau, ancienne carte sans phrase d’origine). */
function FlipCard({ card, mode, onGrade }: { card: SrsCard; mode: Mode; onGrade: (good: boolean) => void }) {
  const [flipped, setFlipped] = useState(false);
  const flip = () => {
    setFlipped(true);
    void say(card.front.replace(/^to /, ''));
  };
  useKey(
    (e) => {
      if (!flipped && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        flip();
      } else if (flipped && e.key === '1') onGrade(false);
      else if (flipped && (e.key === '2' || e.key === 'Enter')) {
        e.preventDefault();
        onGrade(true);
      }
    },
    [flipped, card],
  );
  return (
    <div className="ex-body">
      <p className="ex-instruction">{INSTRUCTION[mode]}</p>
      <button className="card flashcard" style={{ width: '100%' }} onClick={flip} aria-label={flipped ? 'Carte retournée' : 'Retourner la carte'}>
        {flipped ? (
          <div>
            <div>
              <Rich text={card.back} />
            </div>
            <div className="small muted mt" style={{ fontWeight: 600 }}>
              {card.front}
              {card.note && (
                <>
                  {' : '}
                  <Rich text={card.note} />
                </>
              )}
            </div>
          </div>
        ) : (
          <div>
            {card.front}
            <div className="tiny muted mt">Touchez pour voir la réponse</div>
          </div>
        )}
      </button>
      <div className="ex-spacer" aria-hidden />
      <div className="ex-actions">
        {flipped ? (
          <>
            <button className="btn danger lg" onClick={() => onGrade(false)}>
              <Icon name="replay" size={18} /> À revoir
            </button>
            <button className="btn primary lg" onClick={() => onGrade(true)}>
              <Icon name="check" size={18} /> Je savais
            </button>
          </>
        ) : (
          <button className="btn primary lg" onClick={flip}>
            Voir la réponse
          </button>
        )}
      </div>
    </div>
  );
}

/** Rappel actif : retrouver le mot en anglais, corriger sa phrase, prononcer un mot. */
function RecallCard({ card, mode, onGrade }: { card: SrsCard; mode: Mode; onGrade: (good: boolean | null) => void }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<MatchResult | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState('');
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const said = saidBefore(card);
  const target = card.front;
  // Un verbe se cherche aussi sans « to ».
  const answers = mode === 'produce' && /^to /i.test(target) ? [target, target.replace(/^to /i, '')] : [target];

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    if (mode === 'pron') void say(target);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (result) continueRef.current?.focus();
  }, [result]);

  const finish = (r: MatchResult) => {
    setResult(r);
    if (r === 'correct') sfx('ok');
    else if (r === 'wrong') sfx('ko');
  };
  const check = () => {
    if (result || !text.trim()) return;
    finish(checkAnswer(text, answers).result);
  };
  const speak = async () => {
    if (listening) return;
    setMicError('');
    setListening(true);
    try {
      const heard = await listen({ silenceMs: 1300, noSpeechMs: 7000 }).result;
      if (!heard) setMicError('Je n’ai rien entendu. Réessayez en parlant près du micro.');
      else {
        setText(heard);
        const s = speechScore(target, heard).score;
        finish(s >= 0.8 ? 'correct' : s >= 0.6 ? 'typo' : 'wrong');
      }
    } catch (err) {
      setMicError((err as Error).message);
    } finally {
      setListening(false);
    }
  };

  useKey(
    (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (result) onGrade(result !== 'wrong');
      else if (mode !== 'pron') check();
    },
    [result, text, mode],
  );

  const good = result === 'correct' || result === 'typo';
  const tone = result === 'correct' ? 'ok' : result === 'typo' ? 'almost' : gaveUp ? 'neutral' : 'ko';

  return (
    <div className="ex-body">
      <p className="ex-instruction">{mode === 'fix' && card.translation ? 'Dites-le en anglais' : INSTRUCTION[mode]}</p>

      {mode === 'produce' && (
        <p className="ex-prompt">
          « <Rich text={card.back} /> »
        </p>
      )}
      {mode === 'fix' && (
        <>
          <p className="muted small" style={{ marginBottom: 4 }}>
            {card.note?.startsWith('Vous aviez écrit') ? 'Vous aviez écrit :' : 'Vous aviez dit à Emma :'}
          </p>
          <p className="ex-prompt">« {said} »</p>
        </>
      )}
      {mode === 'pron' && (
        <>
          <div className="row" style={{ alignItems: 'center', marginBottom: 8 }}>
            <p className="ex-prompt" style={{ margin: 0 }}>
              {target}
            </p>
            <button className="round-btn" onClick={() => void say(target)} aria-label={`Écouter ${target}`}>
              <Icon name="speaker" size={18} />
            </button>
            <button className="round-btn" onClick={() => void say(target, true)} aria-label={`Écouter ${target} lentement`}>
              <Icon name="slow" size={18} />
            </button>
          </div>
          <p className="small">
            <Icon name="tip" size={16} className="inline-ico" /> <Rich text={card.back} />
          </p>
        </>
      )}

      {mode !== 'pron' &&
        (mode === 'fix' ? (
          <textarea
            ref={inputRef}
            className="input"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!!result}
            placeholder="Écrivez la phrase correcte…"
            aria-label="Phrase corrigée"
            spellCheck={false}
          />
        ) : (
          <input
            ref={inputRef}
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!!result}
            placeholder="En anglais…"
            aria-label="Le mot en anglais"
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
          />
        ))}

      {!result && (
        <div className="row mt" style={{ justifyContent: mode === 'pron' ? 'center' : 'flex-start' }}>
          <button className={mode === 'pron' ? `mic-btn${listening ? ' listening' : ''}` : 'btn ghost sm'} onClick={() => void speak()} aria-label="Répondre à voix haute">
            <Icon name="mic" size={mode === 'pron' ? 36 : 16} />
            {mode !== 'pron' && (listening ? ' Je vous écoute…' : ' Répondre à voix haute')}
          </button>
        </div>
      )}
      {listening && mode === 'pron' && <p className="muted center">Je vous écoute…</p>}
      {micError && <p className="small text-danger">{micError}</p>}

      <div className="ex-spacer" aria-hidden />
      {result ? (
        <div className={`feedback ${tone}`}>
          <h3>
            {result === 'correct' ? (
              <>
                <Icon name="ok" size={24} /> Bravo !
              </>
            ) : result === 'typo' ? (
              <>
                <Icon name="almost" size={24} /> Presque !
              </>
            ) : gaveUp ? (
              <>
                <Icon name="answer" size={24} /> Voici la réponse
              </>
            ) : (
              <>
                <Icon name="ko" size={24} /> Pas tout à fait
              </>
            )}
          </h3>
          {mode === 'fix' && said ? (
            <p>
              {card.translation ? (
                <ins>{target}</ins>
              ) : (
                wordDiff(said, target).map((d, k) =>
                  d.type === 'same' ? <span key={k}>{d.text} </span> : d.type === 'del' ? <del key={k}>{d.text} </del> : <ins key={k}>{d.text} </ins>,
                )
              )}
            </p>
          ) : (
            <p>
              <strong>{target}</strong>
              {mode === 'produce' && card.note && <span className="small muted"> · {card.note}</span>}
            </p>
          )}
          {mode !== 'pron' && mode !== 'produce' && (
            <p className="small">
              <Icon name="tip" size={16} className="inline-ico" /> <Rich text={card.back} />
            </p>
          )}
          {text && result !== 'correct' && mode !== 'pron' && !gaveUp && <p className="small muted">Votre réponse : « {text} »</p>}
          <div className="row between">
            <div className="row" style={{ gap: 8 }}>
              <button className="btn ghost sm" onClick={() => void say(target)}>
                <Icon name="speaker" size={16} /> Écouter
              </button>
              {!good && !gaveUp && text.trim() && mode !== 'pron' && (
                <button className="btn ghost sm" onClick={() => setResult('correct')}>
                  <Icon name="check" size={16} /> Ma réponse était juste
                </button>
              )}
            </div>
            <button ref={continueRef} className="btn primary lg" onClick={() => onGrade(good)}>
              Continuer
            </button>
          </div>
        </div>
      ) : (
        <div className="ex-actions">
          <button
            className="btn ghost"
            onClick={() => {
              // Sans micro, la carte de prononciation est passée sans note : elle reviendra.
              if (mode === 'pron') return onGrade(null);
              setGaveUp(true);
              setResult('wrong');
            }}
          >
            {mode === 'pron' ? 'Je ne peux pas parler maintenant' : 'Je ne sais pas'}
          </button>
          {mode !== 'pron' && (
            <button className="btn primary lg" disabled={!text.trim()} onClick={check}>
              Vérifier
            </button>
          )}
        </div>
      )}
    </div>
  );
}
