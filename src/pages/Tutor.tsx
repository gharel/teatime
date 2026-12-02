/* ------------------------------------------------------------------
 * Emma — conversation vocale avec avatar lip-sync.
 * Boucle mains-libres : Emma parle → micro auto → fin de parole
 * détectée → correction + réponse en flux → Emma parle → …
 * ------------------------------------------------------------------ */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Level, TutorTopic } from '../types';
import { LEVELS } from '../types';
import { TOPICS } from '../data/topics';
import { MISSIONS } from '../data/missions';
import Avatar, { type AvatarMood, type AvatarState } from '../tutor/Avatar';
import { isMission, TutorSession, type Correction } from '../tutor/engine';
import { reachedGoals } from '../tutor/goals';
import { looksFrench } from '../tutor/understand';
import { tts } from '../lib/tts';
import {
  ContinuousListener,
  listen,
  pageCapturesMic,
  primeMicCapture,
  resolveSttEngine,
  webSpeechSupported,
  whisper,
  whisperCached,
  type ContinuousState,
} from '../lib/stt';
import { llm, WEBLLM_MODELS } from '../lib/llm';
import { wordDiff } from '../lib/corrector';
import { pron } from '../lib/pron';
import type { PronResult } from '../lib/pronunciation';
import { speechScore, splitSentences } from '../lib/text';
import { interruptedLoads, isIOS } from '../lib/device';
import { PIPER_VOICE } from '../lib/piper';
import { semantic } from '../lib/semantic';
import { sharedModelWorker } from '../lib/modelWorker';
import { crashOnStartup, setActivity, traceTime } from '../lib/recover';
import { eventsBeforeCrash, journal, journalTime } from '../lib/journal';
import { CopyDiagnosticsButton, CopyJournalButton } from '../components/Diagnostics';
import { addConversation, addSrsCards, claimQuests, getState, reward, updateSettings, useAppState, type LlmProvider } from '../lib/store';
import { XP } from '../lib/xp';
import { navigate, notify, notifyBadges, ProgressBar, Rich, sfx, useImmersive, useService } from '../components/ui';
import { Popover } from '../components/Popover';
import Icon, { ICONS, IconBadge, topicIcon, type IconName } from '../components/Icon';
import { PronCard, PronRecap, PronText, pronCards } from '../components/Pron';
import SessionNext from '../components/SessionNext';
import WritingWorkshop from './EmmaWriting';
import ConversationHistory from './EmmaHistory';

interface Turn {
  id: number;
  role: 'tutor' | 'user';
  text: string;
  correction?: Correction | null;
  /** Analyse de prononciation : en cours, faite, ou indisponible. */
  pron?: PronResult | 'pending' | null;
}

let turnId = 1;

/* ------------------------------ Panneau moteurs ------------------------------ */

/** État et choix des moteurs. `aiOnly` : sans les lignes voix et écoute (déjà réglées dans Réglages). */
export function EnginePanel({ compact = false, aiOnly = false }: { compact?: boolean; aiOnly?: boolean }) {
  const settings = useAppState((s) => s.settings);
  const neural = useService(tts, () => ({ ...tts.neural, model: tts.neuralModel }));
  const llmStatus = useService(llm, () => ({ ...llm.status }));
  const whisperStatus = useService(whisper, () => ({ ...whisper.status }));
  const understanding = useService(semantic, () => ({ ...semantic.status }));
  const model = WEBLLM_MODELS.find((m) => m.id === settings.webllmModel);
  const sttLabel =
    settings.sttEngine === 'whisper' || !webSpeechSupported()
      ? `Whisper local · ${whisperStatus.status === 'ready' ? 'prêt' : whisperStatus.status === 'loading' ? whisperStatus.detail : 'chargé au premier usage (≈ 80 à 200 Mo)'}`
      : 'Reconnaissance du navigateur (Web Speech)';

  return (
    <div className={compact ? '' : 'card'}>
      {!compact && (
        <h3 className="label-icon">
          <Icon name="cpu" /> Moteurs (100 % gratuits)
        </h3>
      )}
      {!aiOnly && (
      <div className="engine-row">
        <span className={`status-dot ${settings.ttsEngine === 'system' || neural.status === 'unsupported' ? 'ready' : neural.status}`} />
        <div style={{ flex: 1 }}>
          <strong className="small">Voix d’Emma</strong>
          <div className="tiny muted">
            {settings.ttsEngine === 'system'
              ? 'Voix du système'
              : neural.status === 'ready'
                ? neural.model === 'piper'
                  ? `Voix neuronale légère Piper (locale, rapide)${settings.ttsEngine === 'kokoro' ? ' : Kokoro serait trop lente sur cet appareil' : ''}`
                  : tts.kokoroTooSlow
                    ? 'Voix neuronale Kokoro, lente sur cet appareil : Emma répond avec plusieurs secondes de retard'
                    : `Voix neuronale Kokoro (locale, ${tts.kokoroDevice === 'webgpu' ? 'GPU' : 'processeur'}), prête`
                : neural.status === 'loading'
                  ? neural.detail
                  : neural.status === 'unsupported'
                    ? neural.detail
                    : neural.status === 'error'
                      ? `Erreur : ${neural.detail} — voix du système utilisée`
                      : settings.ttsEngine === 'piper'
                        ? `Voix neuronale légère Piper (≈ ${PIPER_VOICE.mb} Mo, une seule fois)`
                        : `Voix neuronale : Kokoro (≈ 90 à 320 Mo) ou, sur appareil lent, Piper (≈ ${PIPER_VOICE.mb} Mo) — une seule fois`}
          </div>
          {neural.status === 'loading' && <Progress value={neural.progress} />}
          {isIOS() && tts.currentVoice() === 'system' && neural.status !== 'loading' && (
            <div className="tiny" style={{ color: 'var(--danger)', marginTop: 4 }}>
              Sur iPhone, la voix du système est muette en mode silencieux : basculez le bouton latéral, ou utilisez la voix
              neuronale (audible même en silencieux).
            </div>
          )}
        </div>
        {settings.ttsEngine !== 'system' && (neural.status === 'idle' || neural.status === 'error') && (
          <button className="btn sm" onClick={() => tts.loadNeural({ manual: true })}>
            {neural.status === 'error' ? 'Réessayer' : 'Télécharger'}
          </button>
        )}
        {settings.ttsEngine === 'kokoro' && neural.status === 'ready' && neural.model === 'piper' && !isIOS() && (
          <button
            className="btn sm"
            onClick={() => {
              updateSettings({ kokoroEvenIfSlow: true });
              tts.reloadNeural();
            }}
          >
            Kokoro quand même
          </button>
        )}
        {settings.ttsEngine === 'kokoro' && neural.status === 'ready' && neural.model === 'kokoro' && tts.kokoroTooSlow && (
          <button
            className="btn sm"
            onClick={() => {
              updateSettings({ kokoroEvenIfSlow: false });
              tts.reloadNeural();
            }}
          >
            Voix légère
          </button>
        )}
      </div>
      )}
      {!aiOnly && (
        <div className="engine-row">
          <span className="status-dot ready" />
          <div style={{ flex: 1 }}>
            <strong className="small">Écoute</strong>
            <div className="tiny muted">{sttLabel}</div>
          </div>
        </div>
      )}
      <PronEngineRow />
      <div className="engine-row">
        <span className={`status-dot ${understanding.status === 'idle' ? 'ready' : understanding.status}`} />
        <div style={{ flex: 1 }}>
          <strong className="small">Compréhension des réponses</strong>
          <div className="tiny muted">
            {understanding.status === 'idle'
              ? 'Emma vérifie que vous répondez à sa question et suit vos changements de sujet · modèle local ≈ 23 Mo, chargé au début de la conversation'
              : understanding.status === 'error'
                ? `Indisponible (${understanding.detail}) : Emma enchaîne ses questions`
                : understanding.detail}
          </div>
        </div>
      </div>
      <div className="engine-row">
        <span className={`status-dot ${settings.llmProvider === 'scripted' ? 'ready' : llmStatus.status}`} />
        <div style={{ flex: 1 }}>
          <strong className="small">Cerveau (IA)</strong>
          <select
            className="input"
            style={{ minHeight: 36, padding: '4px 8px', fontSize: '0.9rem', marginTop: 4 }}
            value={settings.llmProvider}
            onChange={(e) => updateSettings({ llmProvider: e.target.value as LlmProvider })}
            aria-label="Moteur de conversation"
          >
            <option value="webllm">IA locale dans le navigateur (WebLLM · {model?.label ?? 'modèle'})</option>
            <option value="ollama">Ollama sur cet ordinateur</option>
            <option value="chrome">IA intégrée de Chrome (Gemini Nano)</option>
            <option value="scripted">Sans IA (questions prédéfinies + correcteur)</option>
          </select>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            {settings.llmProvider === 'scripted'
              ? 'Fonctionne partout, instantané. Corrections par règles (fautes typiques des francophones).'
              : llmStatus.status === 'idle'
                ? settings.llmProvider === 'webllm'
                  ? `Non chargé · ${model?.size ?? ''} téléchargé une seule fois, puis en cache · nécessite WebGPU`
                  : 'Non connecté'
                : llmStatus.detail}
          </div>
          {llmStatus.status === 'loading' && <Progress value={llmStatus.progress} />}
        </div>
        {settings.llmProvider !== 'scripted' && llmStatus.status !== 'ready' && llmStatus.status !== 'loading' && (
          <button className="btn sm" onClick={() => void llm.load()}>
            {settings.llmProvider === 'webllm' ? 'Charger' : 'Connecter'}
          </button>
        )}
      </div>
    </div>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div className="progress thin" style={{ marginTop: 6 }}>
      <span style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

/* ------------------------------ Page ------------------------------ */

let crashNoticeDismissed = false;

type EmmaTab = 'conversation' | 'missions' | 'ecrire' | 'historique';
const TABS: { id: EmmaTab; path: string; label: string; icon: IconName }[] = [
  { id: 'conversation', path: '/emma', label: 'Discuter', icon: 'chat' },
  { id: 'missions', path: '/emma/missions', label: 'Missions', icon: 'mission' },
  { id: 'ecrire', path: '/emma/ecrire', label: 'Écrire', icon: 'write' },
  { id: 'historique', path: '/emma/historique', label: 'Historique', icon: 'history' },
];

export default function Tutor({ tab }: { tab?: string }) {
  const current: EmmaTab = tab === 'missions' || tab === 'ecrire' || tab === 'historique' ? tab : 'conversation';
  // Voix, écoute et compréhension ne se préparent que pour parler (pas pour écrire ni relire).
  const talk = current === 'conversation' || current === 'missions';
  const name = useAppState((s) => s.profile.name);
  const settings = useAppState((s) => s.settings);
  const [session, setSession] = useState<TutorSession | null>(null);

  // Recharge automatiquement depuis le cache ce qui a déjà été téléchargé.
  useEffect(() => {
    if (!talk) return;
    void (async () => {
      // La voix neuronale est l’essentiel de l’expérience : on la prépare dès l’arrivée sur la page.
      if (settings.ttsEngine !== 'system' && tts.neural.status === 'idle') tts.loadNeural();
      // Un chargement du LLM déjà interrompu (onglet planté faute de mémoire ?) : pas de relance
      // automatique, sinon la page replanterait à chaque visite. Le bouton « Charger » reste disponible.
      if (
        settings.llmProvider === 'webllm' &&
        llm.status.status === 'idle' &&
        interruptedLoads('webllm').count === 0 &&
        (await llm.isCached())
      )
        void llm.load();
      if (settings.llmProvider === 'scripted') void llm.load();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Un seul moteur de voix pour toute la page et la conversation (iPhone : jamais arrêté ici).
  useEffect(() => (talk ? tts.hold() : undefined), [talk]);

  // iPhone (moteur partagé, un seul thread) : Whisper s’initialise juste après la voix, avant la
  // conversation ; sinon son initialisation (plusieurs secondes) couperait Emma en pleine phrase.
  useEffect(() => {
    if (!talk || !sharedModelWorker() || resolveSttEngine() !== 'whisper') return;
    let started = false;
    const tryStart = () => {
      if (started || whisper.status.status !== 'idle') return;
      const st = tts.neural.status;
      if (getState().settings.ttsEngine !== 'system' && (st === 'idle' || st === 'loading')) return;
      started = true;
      // iPhone : Whisper est le seul moteur d’écoute fiable (voir stt.ts) : téléchargé ici au premier
      // passage, avant « Commencer » (le bouton attend, avec la progression).
      void whisperCached().then((cached) => {
        if ((cached || isIOS()) && whisper.status.status === 'idle') void whisper.load();
      });
    };
    tryStart();
    const un = tts.subscribe(tryStart);
    return () => {
      un();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // iPhone : la compréhension (petit modèle) se prépare ici, après la voix et Whisper et avant la
  // conversation, pour ne jamais se charger pendant qu’Emma parle.
  useEffect(() => {
    if (!talk || !sharedModelWorker()) return;
    const tryStart = () => {
      if (semantic.status.status !== 'idle') return;
      const st = tts.neural.status;
      if (getState().settings.ttsEngine !== 'system' && (st === 'idle' || st === 'loading')) return;
      if (whisper.status.status === 'loading') return;
      semantic.load();
    };
    tryStart();
    const unTts = tts.subscribe(tryStart);
    const unStt = whisper.subscribe(tryStart);
    return () => {
      unTts();
      unStt();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La page a été tuée pendant la dernière conversation (le navigateur l’a rechargée).
  const [crash, setCrash] = useState(() => {
    const c = crashOnStartup();
    return c?.label.startsWith('conversation') && Date.now() - c.t < 30 * 60_000 && !crashNoticeDismissed ? c : null;
  });

  useEffect(() => {
    // Changement de moteur : on (re)vérifie le statut
    if (talk && settings.llmProvider !== 'webllm') void llm.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.llmProvider]);

  if (session) return <Conversation session={session} onExit={() => setSession(null)} />;

  return (
    <div className="container">
      <div className="emma-head">
        <div className="avatar-mini" aria-hidden>
          <Avatar state="idle" mood="happy" />
        </div>
        <div style={{ minWidth: 0 }}>
          <h1>Parler avec Emma</h1>
          <p className="muted" style={{ margin: 0 }}>
            Votre prof d’anglais vocale : elle vous pose des questions, vous répondez à voix haute, elle vous corrige avec bienveillance.
          </p>
        </div>
      </div>
      {crash && (
        <div className="card crash-card" role="alert">
          <strong className="label-icon">
            <Icon name="warn" /> La page s’est rechargée pendant la dernière conversation
          </strong>
          <p className="small">
            À {traceTime(crash)}, pendant « {crash.label} ». Copiez le diagnostic et envoyez-le : il contient le journal des
            dernières secondes avant le plantage.
          </p>
          {eventsBeforeCrash().length > 0 && (
            <>
              <span className="tiny muted">Dernières secondes avant le plantage :</span>
              <ol className="diag-journal crash-events">
                {eventsBeforeCrash().map((e, i) => (
                  <li key={`${e.t}-${i}`}>
                    <time>{journalTime(e.t)}</time> {e.e}
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className="diag-actions" style={{ marginTop: 10 }}>
            <CopyDiagnosticsButton />
            <button
              className="btn sm"
              onClick={() => {
                try {
                  sessionStorage.setItem('teatime:open-diag', '1');
                } catch {
                  /* navigation privée */
                }
                navigate('/reglages');
              }}
            >
              Voir le diagnostic
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                crashNoticeDismissed = true;
                setCrash(null);
              }}
            >
              Fermer
            </button>
          </div>
        </div>
      )}
      <nav className="seg-tabs" aria-label="Activités avec Emma">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={`#${t.path}`}
            className="seg-tab"
            aria-current={current === t.id ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate(t.path);
            }}
          >
            <Icon name={t.icon} size={16} /> {t.label}
          </a>
        ))}
      </nav>
      {talk && (
        <TalkSetup
          key={current}
          missions={current === 'missions'}
          onStart={(topic, level) => {
            tts.unlockAudio();
            setSession(new TutorSession(topic, level, name));
          }}
        />
      )}
      {current === 'ecrire' && <WritingWorkshop />}
      {current === 'historique' && <ConversationHistory />}
    </div>
  );
}

/** Préparation d’une conversation ou d’une mission : choix, niveau, options et état des moteurs. */
function TalkSetup({ missions, onStart }: { missions: boolean; onStart: (topic: TutorTopic, level: Level) => void }) {
  const profileLevel = useAppState((s) => s.profile.level);
  const settings = useAppState((s) => s.settings);
  const list: TutorTopic[] = missions ? MISSIONS : TOPICS;
  const [topicId, setTopicId] = useState(list[0].id);
  const [level, setLevelState] = useState<Level>(profileLevel ?? 'A2');
  const topic = list.find((t) => t.id === topicId) ?? list[0];
  const mission = isMission(topic) ? topic : null;
  return (
    <div className="talk-setup">
      <div className="card">
        <h2 className="card-title">{missions ? 'Choisissez une mission' : 'Choisissez un thème'}</h2>
        {missions && (
          <p className="small muted">Un jeu de rôle : Emma joue un personnage et vous avez des objectifs à atteindre, en anglais.</p>
        )}
        <div className="choice-grid">
          {list.map((t) => {
            const TI = topicIcon(t.id);
            const sel = t.id === topic.id;
            return (
              <button key={t.id} className="topic-card compact" aria-pressed={sel} onClick={() => setTopicId(t.id)}>
                <IconBadge icon={TI} tone={sel ? 'primary' : 'neutral'} size={20} />
                <span style={{ minWidth: 0 }}>
                  <strong>{t.title}</strong>
                  <span className="tiny muted topic-desc">{isMission(t) ? `Emma : ${t.role.toLowerCase()}` : t.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        {mission && (
          <div className="mission-brief">
            <p className="small" style={{ margin: 0 }}>
              {mission.description}
            </p>
            <strong className="small label-icon">
              <Icon name="mission" size={16} /> Vos objectifs
            </strong>
            <ul className="goal-list">
              {mission.goals.map((g) => (
                <li key={g.id}>
                  <Icon name="target" size={16} /> {g.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="card">
        <h2 className="card-title">Niveau et options</h2>
        <div className="level-tabs" role="radiogroup" aria-label="Niveau de la conversation">
          {LEVELS.map((l) => (
            <button key={l} role="radio" data-lv={l} aria-checked={level === l} className="level-tab" onClick={() => setLevelState(l)}>
              {l}
              {l === profileLevel && <Icon name="star" size={13} style={{ fill: 'currentColor', marginLeft: 4 }} label="mon niveau" />}
            </button>
          ))}
        </div>
        <label className="switch">
          <span>
            <strong>Micro ouvert en permanence</strong>
            <span className="tiny muted" style={{ display: 'block' }}>
              Parlez quand vous voulez, la transcription s’affiche en direct. Emma répond après {(settings.silenceMs / 1000).toFixed(1)} s de
              silence.
            </span>
          </span>
          <input type="checkbox" role="switch" checked={settings.handsFree} onChange={(e) => updateSettings({ handsFree: e.target.checked })} />
        </label>
        <label className="switch">
          <span>
            <strong>Sous-titres</strong>
            <span className="tiny muted" style={{ display: 'block' }}>
              Afficher ce que dit Emma (désactivez pour entraîner votre oreille).
            </span>
          </span>
          <input type="checkbox" role="switch" checked={settings.subtitles} onChange={(e) => updateSettings({ subtitles: e.target.checked })} />
        </label>
      </div>
      <EngineSummary />
      <div className="start-bar">
        <StartButton onStart={() => onStart(topic, level)} label={mission ? `Commencer la mission « ${mission.title} »` : undefined} />
        <p className="tiny muted center" style={{ margin: '6px 0 0' }}>
          Astuce : avec un casque ou des écouteurs, le micro n’entend pas la voix d’Emma.
        </p>
      </div>
      {isIOS() && (
        <div className="row" style={{ justifyContent: 'center' }}>
          <CopyJournalButton className="btn ghost sm" />
        </div>
      )}
    </div>
  );
}

/** État des moteurs en une ligne ; le détail (téléchargements, choix de l’IA) se déplie. */
function EngineSummary() {
  const settings = useAppState((s) => s.settings);
  const neural = useService(tts, () => ({ ...tts.neural, model: tts.neuralModel }));
  const llmStatus = useService(llm, () => ({ ...llm.status }));
  const voice =
    settings.ttsEngine === 'system'
      ? 'voix du système'
      : neural.status === 'ready'
        ? neural.model === 'piper'
          ? 'voix naturelle légère'
          : 'voix naturelle'
        : neural.status === 'loading'
          ? 'voix en préparation'
          : neural.status === 'idle'
            ? 'voix naturelle à télécharger'
            : 'voix du système (repli)';
  const ear = resolveSttEngine() === 'whisper' ? 'écoute sur l’appareil' : 'écoute du navigateur';
  const brain =
    settings.llmProvider === 'scripted'
      ? 'sans IA (questions prévues)'
      : llmStatus.status === 'ready'
        ? 'IA locale prête'
        : llmStatus.status === 'loading'
          ? 'IA en chargement'
          : 'IA non chargée (questions prévues)';
  const busy = neural.status === 'loading' || llmStatus.status === 'loading';
  return (
    <details className="card engine-summary">
      <summary className="accordion-trigger">
        <span className="small">
          <span className={`status-dot ${busy ? 'loading' : 'ready'}`} /> <strong>{busy ? 'Préparation' : 'Prêt'}</strong> : {voice} · {ear} ·{' '}
          {brain}
        </span>
        <Icon name="chevronDown" size={16} className="accordion-chevron" />
      </summary>
      <div className="mt">
        <EnginePanel compact />
      </div>
    </details>
  );
}

/**
 * Démarre la conversation. Désactivé tant que la voix d’Emma se charge : sinon elle parlerait avec
 * la voix du système (muette sur iPhone en mode silencieux). Sur iPhone, on attend aussi la fin de
 * l’initialisation de Whisper (même moteur : elle couperait Emma).
 */
function StartButton({ onStart, label }: { onStart: () => void; label?: string }) {
  const engine = useAppState((s) => s.settings.ttsEngine);
  const neural = useService(tts, () => ({ ...tts.neural }));
  const stt = useService(whisper, () => ({ ...whisper.status }));
  const voiceLoading = engine !== 'system' && (neural.status === 'idle' || neural.status === 'loading');
  const sttLoading = sharedModelWorker() && stt.status === 'loading';
  const understanding = useService(semantic, () => ({ ...semantic.status }));
  // iPhone : la compréhension finit de se charger avant qu’Emma parle (jamais pendant).
  const undLoading = sharedModelWorker() && understanding.status === 'loading';

  if (voiceLoading || sttLoading || undLoading) {
    const progress = voiceLoading ? neural.progress : sttLoading ? stt.progress : understanding.progress;
    const pct = progress > 0 && progress < 1 ? ` ${Math.round(progress * 100)} %` : '';
    return (
      <div className="card center" aria-live="polite">
        <button className="btn primary lg block" disabled aria-busy="true">
          <Icon name="hourglass" />{' '}
          {voiceLoading ? `Emma s’échauffe la voix…${pct}` : sttLoading ? `Préparation de l’écoute…${pct}` : `Préparation de la compréhension…${pct}`}
        </button>
        <Progress value={progress} />
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>
          {voiceLoading
            ? 'Premier lancement uniquement : la voix est ensuite gardée en cache sur cet appareil.'
            : sttLoading
              ? 'La reconnaissance vocale (Whisper) s’initialise : quelques secondes.'
              : 'Emma prépare la compréhension de vos réponses : quelques secondes.'}
        </p>
        {voiceLoading && !isIOS() && (
          <button
            className="btn ghost sm"
            style={{ marginTop: 8 }}
            onClick={() => {
              tts.unlockAudio();
              onStart();
            }}
          >
            Commencer sans attendre (voix du système, moins naturelle)
          </button>
        )}
      </div>
    );
  }
  return (
    <button
      className="btn primary lg block"
      onClick={() => {
        tts.unlockAudio();
        primeMicCapture();
        onStart();
      }}
    >
      <Icon name="mic" /> {label ?? 'Commencer la conversation'}
    </button>
  );
}

/* ------------------------------ Conversation ------------------------------ */

function Conversation({ session, onExit }: { session: TutorSession; onExit: () => void }) {
  const settings = useAppState((s) => s.settings);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [state, setState] = useState<AvatarState>('idle');
  const [mood, setMood] = useState<AvatarMood>('neutral');
  const [subtitle, setSubtitle] = useState('');
  const [interim, setInterim] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [help, setHelp] = useState(false);
  const [typed, setTyped] = useState('');
  /** Téléphone : zone de saisie ouverte (bouton « Écrire »). */
  const [writing, setWriting] = useState(false);
  const typedInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [ended, setEnded] = useState(false);
  const [summary, setSummary] = useState<null | {
    turns: number;
    minutes: number;
    corrections: Correction[];
    xp: number;
    pron: PronResult[];
  }>(null);
  // Plein écran pendant la conversation (le bilan rend la navigation).
  useImmersive(!summary);
  /** Mission : objectifs atteints, d’après tout ce que l’apprenant a dit. */
  const mission = session.mission;
  const [goals, setGoals] = useState<boolean[]>(() => mission?.goals.map(() => false) ?? []);
  const goalsRef = useRef<boolean[]>(goals);
  const said = useRef<string[]>([]);
  const missionDone = useRef(false);

  const listener = useRef<ContinuousListener | null>(null);
  const [micOn, setMicOn] = useState(false);
  const micOnRef = useRef(false);
  const [micState, setMicState] = useState<ContinuousState>('stopped');
  const [micDetail, setMicDetail] = useState('');
  const alive = useRef(true);
  const busy = useRef(false);
  const startedAt = useRef(Date.now());
  const userTurns = useRef(0);
  const xpRef = useRef(0);
  const chatEnd = useRef<HTMLDivElement>(null);
  const chatBox = useRef<HTMLDivElement>(null);
  const abortCtl = useRef<AbortController | null>(null);
  /** Génération : toute action de l’utilisateur invalide les suites asynchrones en cours. */
  const gen = useRef(0);

  const rate = (() => {
    const base = settings.speechRate;
    return session.band === 'A' ? base * 0.88 : session.band === 'B' ? base * 0.95 : base;
  })();

  useEffect(() => {
    // Écran large : la page défile jusqu'au dernier message. Téléphone : seul le fil défile, Emma et le
    // micro restent à l'écran.
    if (window.matchMedia('(min-width: 1000px)').matches) chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    else if (chatBox.current) chatBox.current.scrollTop = chatBox.current.scrollHeight;
  }, [turns, interim, help, writing, micOn]);

  // Activité en cours, retrouvée au démarrage suivant si l’onglet est tué (mémoire) en pleine conversation.
  useEffect(() => {
    const what = { idle: 'en attente', listening: 'écoute', thinking: 'Emma réfléchit', speaking: 'Emma parle' }[state];
    // « Whisper » : un plantage pendant son écoute allège le modèle au démarrage suivant (iPhone, voir stt.ts).
    setActivity(`conversation (${what}${micState === 'transcribing' ? ', transcription' : ''}${resolveSttEngine() === 'whisper' ? ', Whisper' : ''})`);
  }, [state, micState]);
  useEffect(() => {
    journal(`conversation : ${{ idle: 'en attente', listening: 'écoute', thinking: 'Emma réfléchit', speaking: 'Emma parle' }[state]}`);
  }, [state]);
  useEffect(() => () => setActivity(null), []);

  /** Lit une suite de phrases en mettant à jour les sous-titres. */
  const speakQueue = useRef<Promise<void>>(Promise.resolve());
  /** Caractères confiés à la voix depuis la dernière attente (durée maximale de la lecture). */
  const queuedChars = useRef(0);
  const enqueueSpeech = (text: string) => {
    setState('speaking');
    // Le micro reste ouvert mais ignore ce qu’il capte pendant qu’Emma parle (pas d’écho).
    listener.current?.pause();
    // Une phrase = un job TTS : la voix démarre plus tôt et les sous-titres suivent phrase par phrase.
    for (const sentence of splitSentences(text)) {
      queuedChars.current += sentence.length;
      const p = tts.speak(sentence, rate);
      const prev = speakQueue.current;
      void prev.then(() => {
        if (alive.current) setSubtitle(sentence);
      });
      speakQueue.current = prev.then(() => p);
    }
  };

  const waitSpeech = async () => {
    // Filet : une lecture qui ne finit jamais (lecteur audio bloqué sur iPhone) ne doit pas figer la
    // conversation sur « Emma parle ». Large : génération comprise, ≈ 120 ms par caractère + 15 s.
    const capMs = 15_000 + queuedChars.current * 120;
    queuedChars.current = 0;
    let timer: number | undefined;
    const stuck = await Promise.race([
      speakQueue.current.then(() => false),
      new Promise<boolean>((r) => {
        timer = window.setTimeout(() => r(true), capMs);
      }),
    ]);
    window.clearTimeout(timer);
    if (stuck) {
      journal(`voix : lecture toujours en cours après ${Math.round(capMs / 1000)} s, abandonnée (Emma reprend l’écoute)`);
      tts.stop();
      speakQueue.current = Promise.resolve();
    }
    // laisse finir l’écho éventuel de la pièce avant d’ouvrir le micro
    await new Promise((r) => setTimeout(r, 250));
  };

  /** Fin du tour d’Emma : on rouvre l’écoute si le micro est actif. */
  const backToListening = () => {
    if (!alive.current) return;
    if (micOnRef.current) {
      listener.current?.resume();
      setState('listening');
    } else setState('idle');
  };

  const getListener = () => {
    if (!listener.current) {
      listener.current = new ContinuousListener({
        onLevel: (l) => setMicLevel(l),
        onState: (st, detail) => {
          setMicState(st);
          if (detail) setMicDetail(detail);
          if (st === 'hearing') setError('');
        },
        onInterim: (t) => setInterim(t),
        onFinal: (t, audio) => {
          setInterim('');
          void handleUserText(t, audio);
        },
        onError: (m) => {
          setError(m);
          micOnRef.current = false;
          setMicOn(false);
          setInterim('');
          setState((st) => (st === 'listening' ? 'idle' : st));
        },
      });
    }
    return listener.current;
  };

  /** Active / coupe le micro (il reste ouvert jusqu’à ce qu’on le coupe). */
  const setMic = (on: boolean) => {
    micOnRef.current = on;
    setMicOn(on);
    setError('');
    if (on) {
      // Toucher du micro : le lecteur de capture (Whisper, iPhone) démarre pendant le geste.
      primeMicCapture();
      const l = getListener();
      const emmaBusy = busy.current || tts.isSpeaking;
      if (emmaBusy) l.pause();
      else {
        l.resume();
        setState('listening');
      }
      void l.start();
    } else {
      listener.current?.stop();
      listener.current = null;
      setInterim('');
      setMicLevel(0);
      setState((st) => (st === 'listening' ? 'idle' : st));
    }
  };

  /** Mission : nouveaux objectifs atteints (XP, annonce), puis mission accomplie. */
  const checkGoals = (text: string) => {
    if (!mission) return;
    said.current = [...said.current, text];
    const now = reachedGoals(mission, said.current);
    const fresh = mission.goals.filter((_, i) => now[i] && !goalsRef.current[i]);
    if (!fresh.length) return;
    goalsRef.current = now;
    setGoals(now);
    xpRef.current += fresh.length * XP.missionGoal;
    reward({ xp: fresh.length * XP.missionGoal });
    fresh.forEach((g) => notify('ok', `Objectif atteint : ${g.label}`));
    sfx('win');
    if (now.every(Boolean) && !missionDone.current) {
      missionDone.current = true;
      notify('trophy', `Mission accomplie : ${mission.title} !`, 5000);
      notifyBadges(reward({ xp: 0, totals: { missions: 1 } }));
    }
  };

  const handleUserText = async (text: string, audio?: Float32Array) => {
    if (busy.current) return;
    busy.current = true;
    const g = ++gen.current;
    listener.current?.pause();
    setInterim('');
    const uid = turnId++;
    // Pas d’analyse de prononciation anglaise sur une phrase dite en français.
    const analyse = !!audio && getState().settings.pronAnalysis && audio.length > 8000 && !looksFrench(text);
    setTurns((t) => [...t, { id: uid, role: 'user', text, pron: analyse ? 'pending' : undefined }]);
    if (mission) checkGoals(text);
    if (analyse) {
      // Analyse en parallèle de la réponse d’Emma : les mots à retravailler se soulignent dès qu’elle est prête.
      void pron.analyze(audio!, text).then((res) => {
        if (alive.current || res) setTurns((t) => t.map((x) => (x.id === uid ? { ...x, pron: res } : x)));
      });
    }
    setState('thinking');
    setMood('neutral');
    abortCtl.current = new AbortController();
    try {
      const res = await session.respond(text, (s) => enqueueSpeech(s), abortCtl.current.signal);
      // La réponse est générée : l’apprenant peut de nouveau parler/écrire (et interrompre Emma).
      busy.current = false;
      if (!alive.current) return;
      setTurns((t) => {
        const copy = t.slice();
        const lastUser = copy.map((x) => x.role).lastIndexOf('user');
        if (lastUser >= 0 && res.correction) copy[lastUser] = { ...copy[lastUser], correction: res.correction };
        return [...copy, { id: turnId++, role: 'tutor', text: res.reply }];
      });
      // Une traduction (l’apprenant a parlé français) n’est pas une faute.
      const mistake = !!res.correction && !res.correction.translation;
      setMood(mistake ? 'concerned' : res.correction ? 'neutral' : 'happy');
      userTurns.current++;
      // Parler compte, se tromper aussi : même gain, corrigé ou non.
      const gained = XP.tutorTurn;
      xpRef.current += gained;
      const badges = reward({
        xp: gained,
        day: { tutorTurns: 1 },
        totals: { tutorTurns: 1, corrections: mistake ? 1 : 0 },
        topic: session.topic.id,
      });
      notifyBadges(badges);
      claimQuests().forEach((q) => notify('ok', `Quête accomplie : ${q.label} (+${q.reward} XP)`));
      if (!res.correction) sfx('pop');
      await waitSpeech();
      if (!alive.current || g !== gen.current) return;
      setMood('neutral');
      if (res.ended) {
        setEnded(true);
        setMic(false);
        setState('idle');
        return;
      }
      busy.current = false;
      backToListening();
    } catch (err) {
      setError(String((err as Error).message ?? err));
      backToListening();
    } finally {
      busy.current = false;
    }
  };

  // Démarrage : ouverture instantanée
  useEffect(() => {
    alive.current = true;
    const open = session.opening();
    setTurns([{ id: turnId++, role: 'tutor', text: open.reply }]);
    setSubtitle(open.spoken[0]);
    open.spoken.forEach((s) => enqueueSpeech(s));
    const g = gen.current;
    // Mains libres : le micro s’ouvre dès le début (il est en pause tant qu’Emma parle).
    // (après un chargement interrompu, le service attend un essai manuel : bouton « Réessayer »)
    // (iPhone + reconnaissance du navigateur : pas d’audio de l’énoncé, inutile de charger ce gros modèle)
    if (getState().settings.pronAnalysis && pageCapturesMic()) pron.load();
    // Compréhension des réponses (petit modèle local) : prête avant la première réponse.
    session.warmUp();
    if (getState().settings.handsFree) setMic(true);
    void (async () => {
      await waitSpeech();
      if (!alive.current || g !== gen.current) return;
      backToListening();
    })();
    return () => {
      alive.current = false;
      listener.current?.stop();
      listener.current = null;
      abortCtl.current?.abort();
      llm.interrupt();
      tts.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const replay = (slow = false) => {
    const g = ++gen.current;
    tts.stop();
    listener.current?.pause();
    speakQueue.current = Promise.resolve();
    setState('speaking');
    void tts.speak(session.lastSpoken, slow ? rate * 0.75 : rate).then(() => {
      if (!alive.current || g !== gen.current) return;
      window.setTimeout(backToListening, 250);
    });
    setSubtitle(session.lastSpoken);
  };

  const finish = () => {
    alive.current = false;
    listener.current?.stop();
    listener.current = null;
    tts.stop();
    const corrections = turns.filter((t) => t.correction).map((t) => t.correction!);
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    reward({ xp: 0, day: { tutorSeconds: seconds }, totals: { tutorSeconds: seconds } });
    if (corrections.length) {
      // En révision, l’apprenant retrouve sa phrase d’origine et doit la corriger lui-même.
      addSrsCards(
        corrections.map((c) => ({
          id: `p:${c.corrected.toLowerCase().slice(0, 80)}`,
          kind: 'phrase' as const,
          front: c.corrected,
          back: c.explanation || 'Phrase corrigée par Emma',
          note: `Vous aviez dit : ${c.original}`,
          prompt: c.original,
          translation: c.translation,
        })),
      );
    }
    const pronResults = turns.map((t) => t.pron).filter((x): x is PronResult => !!x && x !== 'pending');
    const cards = pronCards(pronResults);
    if (cards.length) addSrsCards(cards);
    // Conversation gardée pour la relire (Emma → Historique).
    if (userTurns.current > 0) {
      addConversation({
        id: String(startedAt.current),
        date: new Date(startedAt.current).toISOString(),
        topicId: session.topic.id,
        title: session.topic.title,
        level: session.level,
        minutes,
        turns: turns.map((t) => ({ role: t.role, text: t.text, corrected: t.correction?.corrected, explanation: t.correction?.explanation })),
        goals: mission ? mission.goals.map((g, i) => ({ label: g.label, done: goalsRef.current[i] })) : undefined,
      });
    }
    setSummary({ turns: userTurns.current, minutes, corrections, xp: xpRef.current, pron: pronResults });
  };

  const micClick = () => setMic(!micOnRef.current);

  if (summary) {
    return (
      <div className="narrow">
        <div className="card center">
          <div className="avatar-wrap" style={{ width: 180, margin: '0 auto' }}>
            <Avatar state="idle" mood="happy" />
          </div>
          <h1>{mission ? (goals.every(Boolean) ? 'Mission accomplie !' : 'Bien joué !') : 'Great job!'}</h1>
          <div className="row" style={{ justifyContent: 'center', gap: 28, margin: '14px 0' }}>
            <div className="stat">
              <IconBadge icon={ICONS.chat} tone="accent" />
              <div>
                <div className="big">{summary.turns}</div>
                <div className="tiny muted">réponses</div>
              </div>
            </div>
            <div className="stat">
              <IconBadge icon={ICONS.hourglass} tone="info" />
              <div>
                <div className="big">{summary.minutes}</div>
                <div className="tiny muted">min</div>
              </div>
            </div>
            <div className="stat">
              <IconBadge icon={ICONS.xp} tone="gold" />
              <div>
                <div className="big">+{summary.xp}</div>
                <div className="tiny muted">XP</div>
              </div>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <SessionNext current="emma" />
          </div>
          <div className="row mt" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={onExit}>
              {mission ? 'Autre mission' : 'Nouveau thème'}
            </button>
            <button className="btn" onClick={() => navigate('/revisions')}>
              <Icon name="review" size={18} /> Réviser mes corrections
            </button>
          </div>
        </div>
        {mission && (
          <>
            <h2 className="section-title">
              <Icon name="mission" /> Objectifs de la mission ({goals.filter(Boolean).length}/{goals.length})
            </h2>
            <GoalList mission={mission} goals={goals} />
          </>
        )}
        <h2 className="section-title">
          <Icon name="recap" /> Bilan correctif
        </h2>
        <PronRecap results={summary.pron} />
        <h3 className="mt label-icon">
          <Icon name="write" /> Grammaire et vocabulaire
        </h3>
        {summary.corrections.length > 0 ? (
          <div className="stack">
            {summary.corrections.map((c, i) => (
              <CorrectionCard key={i} c={c} />
            ))}
          </div>
        ) : (
          <p className="small muted">Aucune faute de grammaire relevée pendant cette conversation. Bravo !</p>
        )}
        {(summary.corrections.length > 0 || summary.pron.some((r) => r.words.some((w) => w.issues.length))) && (
          <p className="tiny muted mt">Les phrases corrigées et les mots à retravailler ont été ajoutés à vos révisions.</p>
        )}
      </div>
    );
  }

  const q = session.awaitingQuestion();
  const stateLabel =
    state === 'speaking'
      ? 'Emma parle…'
      : state === 'thinking'
        ? 'Emma réfléchit…'
        : !micOn
          ? 'Activez le micro pour parler'
          : micState === 'loading'
            ? `Préparation de l’écoute… ${micDetail}`
            : micState === 'hearing'
              ? 'Je vous entends…'
              : micState === 'transcribing'
                ? 'Transcription…'
                : 'Je vous écoute : parlez quand vous voulez';
  const qNum = Math.max(1, Math.min(session.qIndex, session.questions.length));
  const qTotal = session.questions.length;
  const TopicIcon = topicIcon(session.topic.id);
  const aiInfo = llm.ready ? 'Emma répond avec l’IA locale.' : 'Sans IA : Emma suit ses questions prévues et corrige par règles.';
  const micInfo = micOn
    ? `Micro ouvert en permanence (${resolveSttEngine() === 'whisper' ? 'Whisper local' : 'reconnaissance du navigateur'}) : Emma répond après ${(settings.silenceMs / 1000).toFixed(1).replace('.', ',')} s de silence.`
    : 'Micro coupé : vous pouvez aussi écrire votre réponse.';
  // Téléphone : la saisie s’affiche à la demande (ou d’office quand le micro est coupé).
  const inputShown = writing || !micOn;
  const interrupt = () => {
    gen.current++;
    tts.stop();
    speakQueue.current = Promise.resolve();
    backToListening();
  };
  const toggleWriting = () => {
    if (inputShown && micOn) {
      setWriting(false);
      return;
    }
    // Synchrone : la saisie doit être visible pour recevoir le focus pendant le toucher (clavier de l’iPhone).
    flushSync(() => setWriting(true));
    typedInput.current?.focus();
  };

  return (
    <div className={`container talk${inputShown ? ' writing' : ''}`}>
      <div className="talk-bar">
        <button className="btn ghost sm" onClick={finish}>
          <Icon name="check" size={16} /> Terminer
        </button>
        <span className="talk-title">
          <TopicIcon size={16} aria-hidden />
          <span className="talk-title-text">{session.topic.title}</span>
          <span className="chip lv" data-lv={session.level} aria-label={`Niveau ${session.level}`}>
            {session.level}
          </span>
        </span>
        <span className="chip primary talk-ai" title={aiInfo}>
          <Icon name={llm.ready ? 'ai' : 'quests'} size={14} /> {llm.ready ? 'IA locale' : 'Sans IA'}
        </span>
        <span className="chip talk-count" aria-hidden>
          {qNum}/{qTotal}
        </span>
        <Popover label="Infos sur la conversation" trigger={<Icon name="more" size={18} />} className="talk-more">
          <p className="popover-text label-icon">
            <Icon name={llm.ready ? 'ai' : 'quests'} size={16} /> {aiInfo}
          </p>
          <p className="popover-text label-icon">
            <Icon name={micOn ? 'mic' : 'micOff'} size={16} /> {micInfo}
          </p>
          {isIOS() && <CopyJournalButton className="btn ghost sm" />}
        </Popover>
      </div>
      <ProgressBar value={qNum / qTotal} label={`Question ${qNum} sur ${qTotal}`} thin />

      <div className="tutor-layout">
        <div className="card talk-left">
          <div className="tutor-stage">
            <div className={`avatar-wrap${state === 'listening' ? ' listening' : ''}`}>
              <Avatar state={state} mood={mood} />
            </div>
            <div className="stage-info">
              <span className={`state-pill ${state}`} aria-live="polite">
                <span className="dot" />
                {stateLabel}
              </span>
              {state === 'listening' ? (
                // Transcription provisoire : pas d’annonce (elle change sans arrêt).
                <p className="subtitle">{interim ? `« ${interim} »` : <span className="muted">…</span>}</p>
              ) : (
                settings.subtitles && <p className="subtitle">{subtitle}</p>
              )}
              <div className="stage-actions">
                {state === 'speaking' || state === 'thinking' ? (
                  <button className="btn ghost sm" onClick={interrupt} title="Interrompre Emma et parler">
                    <Icon name="hand" size={16} /> Interrompre
                  </button>
                ) : micOn && micState === 'hearing' ? (
                  <button className="btn sm" onClick={() => listener.current?.flush()}>
                    <Icon name="enter" size={16} /> J’ai fini ma phrase
                  </button>
                ) : (
                  micOn &&
                  state === 'listening' && (
                    <div className="level-meter" aria-hidden>
                      <span style={{ width: `${Math.round(micLevel * 100)}%` }} />
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
          <div className="controls">
            <button className="ctl" onClick={() => replay(false)} title="Répéter">
              <Icon name="replay" size={20} />
              <span>Répéter</span>
            </button>
            <button className="ctl" onClick={() => replay(true)} title="Répéter plus lentement">
              <Icon name="slow" size={20} />
              <span>Lentement</span>
            </button>
            <button
              className={`mic-btn${micOn ? ' listening' : ''}`}
              onClick={micClick}
              disabled={ended}
              aria-pressed={micOn}
              aria-label={micOn ? 'Couper le micro' : 'Activer le micro'}
              title={micOn ? 'Micro ouvert : touchez pour le couper' : 'Activer le micro'}
            >
              {micOn ? <Icon name="mic" size={32} /> : <Icon name="micOff" size={32} />}
            </button>
            <button className="ctl" onClick={() => setHelp(!help)} aria-pressed={help} title="Débuts de réponse et mots utiles">
              <Icon name="tip" size={20} />
              <span>Aide</span>
            </button>
            <button className="ctl ctl-write" onClick={toggleWriting} aria-pressed={inputShown} title="Écrire votre réponse">
              <Icon name="keyboard" size={20} />
              <span>Écrire</span>
            </button>
          </div>
          <p className="tiny muted center talk-tip">{micInfo}</p>
        </div>

        <div className="stack talk-main">
          {mission && <GoalList mission={mission} goals={goals} compact />}
          {help && q && (
            <div className="help-box">
              <strong className="label-icon">
                <Icon name="tip" size={18} /> Pour répondre à : « {q.q} »
              </strong>
              <ul className="small" style={{ margin: '6px 0', paddingLeft: 18 }}>
                {q.starters.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              {q.words && (
                <div className="tiny muted label-icon">
                  <Icon name="dictionary" size={14} /> {q.words.join(' · ')}
                </div>
              )}
            </div>
          )}
          <div className="chat" aria-live="polite" ref={chatBox}>
            {turns.map((t) => (
              <TurnView key={t.id} t={t} />
            ))}
            {interim && (
              <div className="bubble user interim" aria-hidden>
                {interim}
              </div>
            )}
            <div ref={chatEnd} />
          </div>
          {error && <p className="small talk-error">{error}</p>}
          {ended && (
            <button className="btn primary" onClick={finish}>
              Voir le bilan →
            </button>
          )}
          <form
            className="row chat-input"
            style={{ flexWrap: 'nowrap' }}
            onSubmit={(e) => {
              e.preventDefault();
              const v = typed.trim();
              if (!v) return;
              if (busy.current) {
                notify('hourglass', 'Emma prépare sa réponse, un instant…');
                return;
              }
              setTyped('');
              gen.current++;
              tts.stop();
              speakQueue.current = Promise.resolve();
              void handleUserText(v);
            }}
          >
            <input
              ref={typedInput}
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="…ou écrivez votre réponse en anglais"
              aria-label="Écrire une réponse"
              enterKeyHint="send"
            />
            <button className="btn primary" type="submit" disabled={!typed.trim()}>
              Envoyer
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function TurnView({ t }: { t: Turn }) {
  if (t.role === 'tutor')
    return (
      <div className="bubble tutor">
        <button className="round-btn sm" style={{ float: 'right', marginLeft: 8 }} onClick={() => void tts.speak(t.text)} aria-label="Réécouter">
          <Icon name="speaker" size={16} />
        </button>
        {t.text}
      </div>
    );
  const res = t.pron && t.pron !== 'pending' ? t.pron : null;
  return (
    <>
      <div className="bubble user">
        {res ? <PronText result={res} /> : t.text}
        {t.pron === 'pending' && <span className="pron-pending"> · analyse de la prononciation…</span>}
      </div>
      {res && <PronCard result={res} />}
      {t.correction && <CorrectionCard c={t.correction} />}
    </>
  );
}

/* ------------------------------ Prononciation ------------------------------ */

function PronEngineRow() {
  const enabled = useAppState((s) => s.settings.pronAnalysis);
  const st = useService(pron, () => ({ ...pron.status }));
  return (
    <div className="engine-row">
      <span className={`status-dot ${!enabled ? 'idle' : st.status === 'idle' ? 'ready' : st.status}`} />
      <div style={{ flex: 1 }}>
        <strong className="small">Analyse de prononciation</strong>
        <div className="tiny muted">
          {!enabled
            ? 'Désactivée'
            : !pageCapturesMic()
              ? 'Sans effet sur iPhone avec la reconnaissance du navigateur (choisissez Whisper pour l’activer)'
              : st.status === 'idle'
              ? 'Repère vos erreurs de prononciation (TH, H, R, voyelles…) · modèle local ≈ 320 Mo, chargé au début de la conversation'
              : st.status === 'error'
                ? `Erreur : ${st.detail}`
                : st.detail}
        </div>
        {st.status === 'loading' && (
          <div className="progress thin" style={{ marginTop: 6 }}>
            <span style={{ width: `${Math.round(st.progress * 100)}%` }} />
          </div>
        )}
      </div>
      {enabled && st.status === 'error' && (
        <button className="btn sm" onClick={() => pron.load({ manual: true })}>
          Réessayer
        </button>
      )}
      <input
        type="checkbox"
        role="switch"
        className="ui-switch"
        aria-label="Analyse de prononciation"
        checked={enabled}
        onChange={(e) => updateSettings({ pronAnalysis: e.target.checked })}
      />
    </div>
  );
}

/** Objectifs d’une mission, cochés au fil de la conversation. */
function GoalList({ mission, goals, compact = false }: { mission: NonNullable<TutorSession['mission']>; goals: boolean[]; compact?: boolean }) {
  return (
    <details className={`card goals-card${compact ? ' compact' : ''}`} aria-live="polite" open={!compact || window.matchMedia('(min-width: 1000px)').matches}>
      <summary className="accordion-trigger">
        <strong className="small label-icon">
          <Icon name="mission" size={16} /> Objectifs : {goals.filter(Boolean).length}/{goals.length}
          {compact && goals.some((g) => !g) && (
            <span className="tiny muted goal-next"> · {mission.goals[goals.findIndex((g) => !g)].label}</span>
          )}
        </strong>
        <Icon name="chevronDown" size={16} className="accordion-chevron" />
      </summary>
      <ul className="goal-list">
        {mission.goals.map((g, i) => (
          <li key={g.id} className={goals[i] ? 'done' : ''}>
            <Icon name={goals[i] ? 'ok' : 'target'} size={16} /> {g.label}
            {goals[i] && <span className="sr-only"> (atteint)</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Carte de correction : diff + explication + entraînement à redire la phrase. */
function CorrectionCard({ c }: { c: Correction }) {
  const [tryState, setTryState] = useState<'idle' | 'listening' | 'done'>('idle');
  const [score, setScore] = useState<number | null>(null);
  const rewarded = useRef(false);
  const diff = wordDiff(c.original, c.corrected);
  const retry = async () => {
    setTryState('listening');
    try {
      const heard = await listen({ silenceMs: 1400, noSpeechMs: 7000 }).result;
      const s = heard ? speechScore(c.corrected, heard).score : 0;
      setScore(s);
      if (s >= 0.8) {
        sfx('win');
        // XP une seule fois par correction (redire plusieurs fois ne rapporte plus).
        if (!rewarded.current) {
          rewarded.current = true;
          reward({ xp: XP.tutorRetry, day: { speakOk: 1 }, totals: { speakOk: 1 } });
        }
      }
    } catch {
      setScore(0);
    }
    setTryState('done');
  };
  return (
    <div className="correction">
      <div>
        <Icon name="write" size={16} className="inline-ico" />{' '}
        {c.translation ? (
          <>
            <span className="muted">{c.original}</span> → <ins>{c.corrected}</ins>
          </>
        ) : (
          diff.map((d, i) =>
          d.type === 'same' ? (
            <span key={i}>{d.text} </span>
          ) : d.type === 'del' ? (
            <del key={i}>{d.text} </del>
          ) : (
            <ins key={i}>{d.text} </ins>
          ),
          )
        )}
      </div>
      {c.explanation && (
        <div className="small" style={{ marginTop: 4 }}>
          <Icon name="tip" size={14} className="inline-ico" /> <Rich text={c.explanation} />
        </div>
      )}
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn ghost sm" onClick={() => void tts.speak(c.corrected)}>
          <Icon name="speaker" size={16} /> Écouter
        </button>
        <button className="btn ghost sm" onClick={() => void retry()} disabled={tryState === 'listening'}>
          {tryState === 'listening' ? (
            <>
              <Icon name="mic" size={16} /> Je vous écoute…
            </>
          ) : (
            <>
              <Icon name="replay" size={16} /> {c.translation ? 'Le dire en anglais' : 'Redire correctement'}
            </>
          )}
        </button>
        {score != null && <span className="small">{score >= 0.8 ? 'Parfait !' : `${Math.round(score * 100)} % — réessayez`}</span>}
      </div>
    </div>
  );
}
