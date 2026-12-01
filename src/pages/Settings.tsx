import { useEffect, useRef, useState } from 'react';
import type { Level } from '../types';
import { LEVELS } from '../types';
import {
  displayedStreak,
  exportData,
  GOAL_OPTIONS,
  importData,
  resetAll,
  resetSections,
  setLevel,
  setName,
  updateDailyGoal,
  updateSettings,
  useAppState,
  type AppState,
  type DataSection,
  type Settings as S,
} from '../lib/store';
import { CEFR_INFO } from '../lib/placement';
import { say, tts } from '../lib/tts';
import { listen, webSpeechSupported } from '../lib/stt';
import { WEBLLM_MODELS, llm } from '../lib/llm';
import { navigate, notify, useService } from '../components/ui';
import { EnginePanel } from './Tutor';
import Icon, { ICONS, IconBadge } from '../components/Icon';
import { isIOS } from '../lib/device';
import { PIPER_VOICE } from '../lib/piper';
import { DiagnosticsPanel } from '../components/Diagnostics';
import { recentCrash } from '../lib/diagnostics';
import { traceTime } from '../lib/recover';

const KOKORO_VOICES: { id: string; label: string }[] = [
  { id: 'af_heart', label: 'Heart : américaine, chaleureuse (recommandée)' },
  { id: 'af_bella', label: 'Bella : américaine, expressive' },
  { id: 'af_nicole', label: 'Nicole : américaine, douce' },
  { id: 'bf_emma', label: 'Emma : britannique' },
  { id: 'bf_isabella', label: 'Isabella : britannique' },
  { id: 'am_michael', label: 'Michael : américain' },
  { id: 'bm_george', label: 'George : britannique' },
];

/** Détail du choix courant, sous la liste (les libellés restent courts : pas de texte tronqué sur mobile). */
const TTS_HINT: Record<S['ttsEngine'], string> = {
  kokoro: 'Voix neuronale très naturelle (Kokoro), calculée sur votre appareil ; la voix légère Piper prend le relais si l’appareil est lent.',
  piper: `Voix neuronale légère (Piper, ≈ ${PIPER_VOICE.mb} Mo) : rapide, même sur téléphone.`,
  system: 'Voix du système : instantanée, qualité variable selon l’appareil.',
};

const STT_HINT: Record<S['sttEngine'], string> = {
  webspeech:
    'Rapide et gratuite, mais Chrome envoie l’audio à un service en ligne de Google ; elle n’entend que l’anglais. Elle bascule seule sur Whisper si elle est indisponible.',
  whisper:
    'Whisper fonctionne entièrement sur votre appareil (≈ 80 à 200 Mo, une fois) et reconnaît aussi le français : Emma vous aide alors à le dire en anglais.',
};

export default function Settings() {
  const s = useAppState((st) => st.settings);
  const name = useAppState((st) => st.profile.name);
  const level = useAppState((st) => st.profile.level);
  const goal = useAppState((st) => st.profile.dailyGoal);
  const voices = useService(tts, () => tts.voices());
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<S>) => updateSettings(p);
  const [micTest, setMicTest] = useState<string>('');
  const testMic = async () => {
    setMicTest('Dites une phrase en anglais…');
    try {
      const t = await listen({
        silenceMs: 1300,
        noSpeechMs: 7000,
        onInterim: (x) => x && setMicTest(`« ${x} »`),
        onProcessing: () => setMicTest('Transcription…'),
      }).result;
      setMicTest(t ? `Entendu : « ${t} »` : 'Rien entendu. Vérifiez le micro et l’autorisation du navigateur.');
    } catch (err) {
      setMicTest(`Erreur : ${(err as Error).message}`);
    }
  };

  return (
    <div className="narrow">
      <div className="page-head">
        <h1 className="title-icon">
          <IconBadge icon={ICONS.settings} tone="neutral" />
          Réglages
        </h1>
        <p>Tout est gratuit et fonctionne dans votre navigateur. Aucun compte, aucune donnée envoyée à nos serveurs (il n’y en a pas).</p>
      </div>

      <div className="card stack">
        <h3 className="label-icon" style={{ margin: 0 }}>
          <Icon name="profile" /> Profil et objectif
        </h3>
        <label className="field">
          Prénom
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
        </label>
        <label className="field">
          Mon niveau
          <select className="input" value={level ?? ''} onChange={(e) => e.target.value && setLevel(e.target.value as Level)}>
            {!level && <option value="">À définir</option>}
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l} · {CEFR_INFO[l].name}
              </option>
            ))}
          </select>
          <span className="hint">
            Il règle la leçon conseillée et le niveau d’Emma.{' '}
            <a
              href="#/test"
              onClick={(e) => {
                e.preventDefault();
                navigate('/test');
              }}
            >
              Repasser le test de niveau
            </a>
          </span>
        </label>
        <label className="field">
          Objectif quotidien
          <select className="input" value={goal} onChange={(e) => updateDailyGoal(Number(e.target.value))}>
            {GOAL_OPTIONS.map((g) => (
              <option key={g.xp} value={g.xp}>
                {g.label} : {g.xp} XP, ≈ {g.minutes} min
              </option>
            ))}
            {!GOAL_OPTIONS.some((g) => g.xp === goal) && <option value={goal}>{goal} XP</option>}
          </select>
        </label>
        <label className="field">
          Thème
          <select className="input" value={s.theme} onChange={(e) => set({ theme: e.target.value as S['theme'] })}>
            <option value="auto">Automatique (système)</option>
            <option value="light">Clair</option>
            <option value="dark">Sombre</option>
          </select>
        </label>
        <label className="switch">
          <span>Effets sonores</span>
          <input type="checkbox" role="switch" checked={s.sfx} onChange={(e) => set({ sfx: e.target.checked })} />
        </label>
        <label className="switch">
          <span>
            Mini-jeux sans chronomètre
            <span className="tiny muted" style={{ display: 'block' }}>
              Un nombre fixe de questions, à votre rythme.
            </span>
          </span>
          <input type="checkbox" role="switch" checked={s.gamesUntimed} onChange={(e) => set({ gamesUntimed: e.target.checked })} />
        </label>
      </div>

      <h2 className="section-title">
        <Icon name="voice" /> Voix d’Emma
      </h2>
      <div className="card stack">
        <label className="field">
          Voix
          <select
            className="input"
            value={s.ttsEngine}
            onChange={(e) => {
              const engine = e.target.value as S['ttsEngine'];
              const before = s.ttsEngine;
              set({ ttsEngine: engine });
              // Kokoro <-> Piper : le worker de voix doit charger l’autre modèle.
              if (engine !== 'system' && before !== 'system' && tts.neural.status !== 'idle') tts.reloadNeural();
            }}
          >
            <option value="kokoro">Naturelle (recommandée)</option>
            <option value="piper">Naturelle légère</option>
            <option value="system">Voix du système</option>
          </select>
          <span className="hint">{TTS_HINT[s.ttsEngine]}</span>
          {isIOS() && s.ttsEngine === 'system' && (
            <span className="hint text-danger">
              Sur iPhone et iPad, la voix du système est coupée quand le bouton latéral est en mode silencieux, et peut se taire pendant que
              le micro est ouvert. Les voix naturelles passent par le lecteur audio : elles restent audibles.
            </span>
          )}
        </label>
        {s.ttsEngine === 'system' && (
          <label className="field">
            Voix du système
            <select className="input" value={s.systemVoice} onChange={(e) => set({ systemVoice: e.target.value })}>
              <option value="">Automatique (meilleure voix anglaise)</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          Vitesse de parole : {Math.round(s.speechRate * 100)} %
          <input type="range" min={0.7} max={1.2} step={0.05} value={s.speechRate} onChange={(e) => set({ speechRate: Number(e.target.value) })} />
        </label>
        <div>
          <button
            className="btn sm"
            onClick={() => {
              tts.unlockAudio();
              void say("Hello! I'm Emma, your English teacher. Shall we practise together?");
            }}
          >
            <Icon name="speaker" size={16} /> Tester la voix
          </button>
        </div>
      </div>

      <h2 className="section-title">
        <Icon name="mic" /> Micro
      </h2>
      <div className="card stack">
        <label className="field">
          Temps de réflexion avant qu’Emma réponde : {(s.silenceMs / 1000).toFixed(1)} s
          <input type="range" min={1200} max={5000} step={100} value={s.silenceMs} onChange={(e) => set({ silenceMs: Number(e.target.value) })} />
          <span className="hint">Augmentez-le si Emma vous coupe la parole quand vous cherchez vos mots.</span>
        </label>
        <div className="row">
          <button className="btn sm" onClick={() => void testMic()}>
            <Icon name="mic" size={16} /> Tester le micro
          </button>
          <span className="small" aria-live="polite">
            {micTest}
          </span>
        </div>
      </div>

      <h2 className="section-title">
        <Icon name="data" /> Mes données
      </h2>
      <div className="card">
        <p className="small muted">Votre progression est enregistrée uniquement dans ce navigateur. Exportez-la pour la sauvegarder ou la transférer.</p>
        <div className="row">
          <button
            className="btn"
            onClick={() => {
              const blob = new Blob([exportData()], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `tea-time-english-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            <Icon name="download" size={16} /> Exporter
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={16} /> Importer
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                importData(await f.text());
                notify('ok', 'Progression importée');
              } catch (err) {
                notify('warn', `Import impossible : ${(err as Error).message}`);
              }
            }}
          />
        </div>
        <DataReset />
      </div>

      <h2 className="section-title">
        <Icon name="cpu" /> Réglages avancés
      </h2>
      <AdvancedSettings />
    </div>
  );
}

/** Moteurs (voix, écoute, IA) et diagnostic : repliés, ouverts d’office après un plantage. */
function AdvancedSettings() {
  const s = useAppState((st) => st.settings);
  const set = (p: Partial<S>) => updateSettings(p);
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem('teatime:open-diag') === '1' || !!recentCrash();
    } catch {
      return !!recentCrash();
    }
  });
  return (
    <details className="card advanced" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="accordion-trigger">
        <span className="small">
          <strong>Moteurs de voix, d’écoute et d’IA</strong> · diagnostic audio
        </span>
        <Icon name="chevronDown" size={16} className="accordion-chevron" />
      </summary>
      {open && (
        <div className="stack mt">
          {s.ttsEngine === 'piper' && (
            <p className="small muted" style={{ margin: 0 }}>
              Voix : {PIPER_VOICE.label} · modèle Piper « {PIPER_VOICE.id} », calculé sur votre appareil.
            </p>
          )}
          {s.ttsEngine === 'kokoro' && (
            <>
              <label className="field">
                Voix naturelle
                <select className="input" value={s.kokoroVoice} onChange={(e) => set({ kokoroVoice: e.target.value })}>
                  {KOKORO_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Calcul de la voix
                <select className="input" value={s.kokoroDevice} onChange={(e) => set({ kokoroDevice: e.target.value as S['kokoroDevice'] })}>
                  <option value="auto">Automatique (recommandé)</option>
                  <option value="webgpu">Carte graphique (WebGPU)</option>
                  <option value="wasm">Processeur (WASM)</option>
                </select>
                <span className="hint">
                  Carte graphique : ≈ 320 Mo, voix fluide, 3 à 5 fois plus rapide. Processeur : ≈ 90 Mo, compatible partout, plus lent. Le
                  changement s’applique au prochain rechargement de la page.
                </span>
              </label>
            </>
          )}
          <label className="field">
            Reconnaissance vocale
            <select className="input" value={s.sttEngine} onChange={(e) => set({ sttEngine: e.target.value as S['sttEngine'] })}>
              <option value="webspeech" disabled={!webSpeechSupported()}>
                Navigateur{webSpeechSupported() ? '' : ' (non disponible ici)'}
              </option>
              <option value="whisper">Whisper, sur l’appareil</option>
            </select>
            <span className="hint">
              {STT_HINT[s.sttEngine]}
              {isIOS() && (
                <>
                  {' '}
                  <strong>Sur iPhone, Whisper est recommandé</strong> : la reconnaissance du navigateur n’y entend souvent plus rien après une
                  première réponse (bug d’iOS) ; Emma passe alors d’elle-même sur Whisper.
                </>
              )}
            </span>
          </label>
          {s.sttEngine === 'whisper' && (
            <label className="field">
              Modèle Whisper
              <select className="input" value={s.whisperModel} onChange={(e) => set({ whisperModel: e.target.value })}>
                <option value="onnx-community/whisper-tiny">Tiny : le plus rapide</option>
                <option value="onnx-community/whisper-base">Base : recommandé</option>
                <option value="onnx-community/whisper-small">Small : le plus précis</option>
              </select>
              <span className="hint">Tiny ≈ 40 à 100 Mo, Base ≈ 80 à 200 Mo, Small ≈ 250 à 600 Mo.</span>
            </label>
          )}
          <label className="field">
            Accent de référence
            <select className="input" value={s.sttLang} onChange={(e) => set({ sttLang: e.target.value as S['sttLang'] })}>
              <option value="en-US">Anglais américain</option>
              <option value="en-GB">Anglais britannique</option>
            </select>
          </label>
          <div>
            <strong className="small">Intelligence artificielle</strong>
            <EnginePanel compact aiOnly />
          </div>
          {s.llmProvider === 'webllm' && (
            <label className="field">
              Modèle WebLLM
              <select
                className="input"
                value={s.webllmModel}
                onChange={(e) => {
                  set({ webllmModel: e.target.value });
                  if (llm.status.status === 'ready') void llm.load();
                }}
              >
                {WEBLLM_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} · {m.size}
                  </option>
                ))}
              </select>
              <span className="hint">{WEBLLM_MODELS.find((m) => m.id === s.webllmModel)?.note}</span>
            </label>
          )}
          {s.llmProvider === 'ollama' && (
            <>
              <label className="field">
                Adresse d’Ollama
                <input className="input" value={s.ollamaUrl} onChange={(e) => set({ ollamaUrl: e.target.value })} />
              </label>
              <label className="field">
                Modèle
                <input className="input" value={s.ollamaModel} onChange={(e) => set({ ollamaModel: e.target.value })} />
                <span className="hint">
                  Ex. llama3.2:3b, qwen2.5:7b, gemma3:4b, mistral. Lancez Ollama avec la variable OLLAMA_ORIGINS=* pour autoriser l’application.
                </span>
              </label>
            </>
          )}
          <AudioDiagnostics />
        </div>
      )}
    </details>
  );
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Rubriques effaçables séparément, avec ce qu’elles contiennent en ce moment. */
const DATA_SECTIONS: { id: DataSection; label: string; detail: (s: AppState) => string }[] = [
  {
    id: 'path',
    label: 'Parcours',
    detail: (s) => {
      const n = Object.keys(s.units).length;
      const draft = s.lessonDraft ? ' · une leçon en cours' : '';
      return n ? `${count(n, 'leçon terminée', 'leçons terminées')}${draft}` : s.lessonDraft ? 'Une leçon en cours' : 'Aucune leçon terminée';
    },
  },
  {
    id: 'reviews',
    label: 'Révisions',
    detail: (s) => {
      const cards = Object.values(s.srs);
      const emma = cards.filter((c) => c.kind === 'phrase').length;
      return cards.length ? `${count(cards.length, 'carte')}${emma ? `, dont ${count(emma, 'correction')}` : ''}` : 'Aucune carte';
    },
  },
  {
    id: 'tutor',
    label: 'Emma : conversations et textes écrits',
    detail: (s) =>
      s.totals.tutorTurns || s.totals.tutorSeconds || s.totals.speakOk || s.conversations.length || Object.keys(s.writings).length
        ? `${count(s.totals.tutorTurns, 'échange')} · ${Math.round(s.totals.tutorSeconds / 60)} min · ${count(s.conversations.length, 'conversation gardée', 'conversations gardées')} · ${count(Object.keys(s.writings).length, 'texte')}`
        : 'Aucune conversation',
  },
  {
    id: 'games',
    label: 'Jeux',
    detail: (s) =>
      s.totals.games || Object.keys(s.bests).length
        ? `${count(s.totals.games, 'partie')} · ${count(Object.keys(s.bests).length, 'record')}`
        : 'Aucune partie',
  },
  {
    id: 'rewards',
    label: 'Points, série et badges',
    detail: (s) => {
      const streak = displayedStreak(s);
      const badges = Object.keys(s.badges).length;
      if (!s.xp && !streak && !badges) return 'Aucun point';
      return `${s.xp} XP · ${streak ? `série de ${count(streak, 'jour')}` : 'pas de série en cours'} · ${count(badges, 'badge')}`;
    },
  },
  {
    id: 'profile',
    label: 'Profil et niveau',
    detail: (s) =>
      [
        s.profile.name ? `Prénom « ${s.profile.name} »` : 'Sans prénom',
        s.profile.level ? `niveau ${s.profile.level}` : 'niveau à définir',
        s.profile.placements.length ? `test de niveau passé ${s.profile.placements.length > 1 ? `${s.profile.placements.length} fois` : 'une fois'}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
  },
  {
    id: 'settings',
    label: 'Réglages',
    detail: () => 'Voix, micro et IA reviennent aux valeurs par défaut (le thème, commun à vos applis, est gardé)',
  },
];

/** Effacer une partie des données, rubrique par rubrique (le reste est gardé), ou tout. */
function DataReset() {
  const st = useAppState((s) => s);
  const [picked, setPicked] = useState<DataSection[]>([]);
  const labels = DATA_SECTIONS.filter((d) => picked.includes(d.id)).map((d) => d.label);
  return (
    <div className="data-reset">
      <h4>Effacer une partie de mes données</h4>
      <p className="small muted">Cochez ce qu’il faut effacer : tout le reste est gardé.</p>
      <div className="check-list">
        {DATA_SECTIONS.map((d) => (
          <label key={d.id} className="check-row">
            <input
              type="checkbox"
              checked={picked.includes(d.id)}
              onChange={(e) => setPicked((p) => (e.target.checked ? [...p, d.id] : p.filter((x) => x !== d.id)))}
            />
            <span>
              <strong>{d.label}</strong>
              <span className="tiny muted">{d.detail(st)}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="row">
        <button
          className="btn danger"
          disabled={!picked.length}
          onClick={() => {
            if (!window.confirm(`Effacer : ${labels.join(', ')} ?\n\nTout le reste est gardé. Cette action est irréversible.`)) return;
            resetSections(picked);
            setPicked([]);
            notify('ok', `Effacé : ${labels.join(', ')}`);
            if (picked.includes('profile')) navigate('/');
          }}
        >
          <Icon name="trash" size={16} /> Effacer la sélection
        </button>
        <button
          className="btn danger"
          onClick={() => {
            if (window.confirm('Effacer toute votre progression ? Cette action est irréversible.')) {
              resetAll();
              navigate('/');
            }
          }}
        >
          <Icon name="trash" size={16} /> Tout effacer
        </button>
      </div>
    </div>
  );
}

/** État audio en direct : à capturer et envoyer si Emma reste muette. */
function AudioDiagnostics() {
  const crash = recentCrash();
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(() => {
    // Ouvert d’office après un plantage, ou quand on arrive du bouton « Voir le diagnostic ».
    let asked = false;
    try {
      asked = sessionStorage.getItem('teatime:open-diag') === '1';
      sessionStorage.removeItem('teatime:open-diag');
    } catch {
      /* navigation privée */
    }
    return asked || !!crash;
  });
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <details ref={ref} id="diagnostic" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="small accordion-trigger">
        <span>
          <strong>Diagnostic audio</strong> (si Emma reste muette ou si la page se recharge)
          {crash && <span className="chip accent" style={{ marginLeft: 6 }}>plantage à {traceTime(crash)}</span>}
        </span>
        <Icon name="chevronDown" size={16} className="accordion-chevron" />
      </summary>
      {open && <DiagnosticsPanel />}
    </details>
  );
}
