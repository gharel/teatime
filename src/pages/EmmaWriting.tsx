/* ------------------------------------------------------------------
 * Atelier d’écriture (Emma → Écrire) : un sujet par niveau, un texte
 * court, la correction des fautes typiques des francophones (règles
 * vérifiées), une correction plus complète par l’IA locale si elle est
 * chargée, et un texte modèle pour comparer.
 * ------------------------------------------------------------------ */
import { useState } from 'react';
import type { Level } from '../types';
import { LEVELS } from '../types';
import { WRITING_PROMPTS, type WritingPrompt } from '../data/writing';
import { checkText, wordDiff, type Issue } from '../lib/corrector';
import { llm } from '../lib/llm';
import { splitSentences } from '../lib/text';
import { addSrsCards, claimQuests, dayKey, getState, reward, saveWriting, useAppState } from '../lib/store';
import { writingXp } from '../lib/xp';
import { notify, notifyBadges, Rich, sfx, useService } from '../components/ui';
import Icon, { IconBadge, ICONS } from '../components/Icon';

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export default function WritingWorkshop() {
  const profileLevel = useAppState((s) => s.profile.level);
  const writings = useAppState((s) => s.writings);
  const [level, setLevel] = useState<Level>(profileLevel ?? 'A2');
  const [promptId, setPromptId] = useState<string | null>(null);
  const prompt = WRITING_PROMPTS.find((p) => p.id === promptId);
  if (prompt) return <WritingEditor key={prompt.id} prompt={prompt} onBack={() => setPromptId(null)} />;
  const list = WRITING_PROMPTS.filter((p) => p.level === level);
  return (
    <div className="stack">
      <div className="card">
        <h2 className="card-title">Atelier d’écriture</h2>
        <p className="small muted">
          Écrivez un court texte en anglais : les fautes typiques des francophones sont relevées et corrigées, et un texte modèle vous permet de
          comparer. Les phrases corrigées rejoignent vos révisions.
        </p>
        <div className="level-tabs" role="radiogroup" aria-label="Niveau des sujets">
          {LEVELS.map((l) => (
            <button key={l} role="radio" data-lv={l} aria-checked={level === l} className="level-tab" onClick={() => setLevel(l)}>
              {l}
              {l === profileLevel && <Icon name="star" size={13} style={{ fill: 'currentColor', marginLeft: 4 }} label="mon niveau" />}
            </button>
          ))}
        </div>
      </div>
      <div className="choice-grid wide">
        {list.map((p) => {
          const done = writings[p.id];
          return (
            <button key={p.id} className="topic-card compact" onClick={() => setPromptId(p.id)}>
              <IconBadge icon={done ? ICONS.ok : ICONS.write} tone={done ? 'success' : 'neutral'} size={20} />
              <span style={{ minWidth: 0 }}>
                <strong>{p.title}</strong>
                <span className="tiny muted topic-desc">
                  {p.minWords} mots minimum{done ? ` · écrit le ${new Date(done.date + 'T12:00:00').toLocaleDateString('fr-FR')}` : ''}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface Checked {
  sentences: { original: string; corrected: string; issues: Issue[] }[];
  words: number;
  xp: number;
}

function WritingEditor({ prompt, onBack }: { prompt: WritingPrompt; onBack: () => void }) {
  const saved = useAppState((s) => s.writings[prompt.id]);
  const provider = useAppState((s) => s.settings.llmProvider);
  const llmStatus = useService(llm, () => ({ ...llm.status }));
  const [text, setText] = useState(saved?.text ?? '');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [ai, setAi] = useState<{ state: 'idle' | 'busy' | 'done' | 'error'; text: string }>({ state: 'idle', text: '' });
  const [showModel, setShowModel] = useState(false);
  const words = countWords(text);
  const enough = words >= prompt.minWords;

  const correct = () => {
    const sentences = splitSentences(text.trim()).map((original) => {
      const r = checkText(original);
      return { original, corrected: r.corrected, issues: r.issues };
    });
    const issues = sentences.reduce((a, x) => a + x.issues.length, 0);
    const before = getState().writings[prompt.id];
    // XP une fois par sujet et par jour (corriger plusieurs fois le même texte ne rapporte plus).
    const gained = !before || before.date !== dayKey() ? writingXp(words) : 0;
    saveWriting(prompt.id, { text, date: dayKey(), words, issues });
    if (gained) {
      notifyBadges(reward({ xp: gained, totals: { writings: before ? 0 : 1 } }));
      claimQuests().forEach((q) => notify('ok', `Quête accomplie : ${q.label} (+${q.reward} XP)`));
    }
    const fixes = sentences.filter((x) => x.issues.length);
    if (fixes.length)
      addSrsCards(
        fixes.map((x) => ({
          id: `p:${x.corrected.toLowerCase().slice(0, 80)}`,
          kind: 'phrase' as const,
          front: x.corrected,
          back: x.issues.map((i) => i.explanation).join(' '),
          note: `Vous aviez écrit : ${x.original}`,
          prompt: x.original,
        })),
      );
    sfx(issues ? 'pop' : 'ok');
    setChecked({ sentences, words, xp: gained });
  };

  const aiCorrect = async () => {
    setAi({ state: 'busy', text: '' });
    try {
      const out = await llm.generate(
        [
          {
            role: 'system',
            content:
              'You are an English teacher for French speakers. Correct the learner’s text. Answer with the corrected text only, then a line starting with "EXPLICATIONS :" followed by at most three short explanations in French of the main mistakes. If the text is already correct, write it unchanged and "EXPLICATIONS : aucune faute importante."',
          },
          { role: 'user', content: text.trim() },
        ],
        { temperature: 0.2, maxTokens: 500, onToken: (_d, full) => setAi({ state: 'busy', text: full }) },
      );
      setAi({ state: 'done', text: out });
    } catch {
      setAi({ state: 'error', text: '' });
    }
  };

  const issues = checked?.sentences.reduce((a, x) => a + x.issues.length, 0) ?? 0;

  return (
    <div className="stack">
      <div>
        <button className="btn ghost sm" onClick={onBack}>
          ← Sujets
        </button>
      </div>
      <div className="card">
        <div className="row between">
          <h2 className="card-title" style={{ margin: 0 }}>
            {prompt.title}
          </h2>
          <span className="chip lv" data-lv={prompt.level}>
            {prompt.level}
          </span>
        </div>
        <p className="mt">{prompt.instruction}</p>
        <div className="row" style={{ gap: 6 }}>
          {prompt.hints.map((h) => (
            <span key={h} className="chip">
              {h}
            </span>
          ))}
        </div>
        <label className="field mt">
          <span className="sr-only">Votre texte en anglais</span>
          <textarea
            className="input"
            rows={8}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setChecked(null);
            }}
            placeholder="Écrivez votre texte en anglais…"
            spellCheck={false}
            autoCapitalize="sentences"
          />
        </label>
        <div className="row between mt">
          <span className={`small ${enough ? '' : 'muted'}`} aria-live="polite">
            {words} / {prompt.minWords} mots{enough ? ' : c’est assez' : ''}
          </span>
          <button className="btn primary" disabled={words < 3} onClick={correct}>
            <Icon name="check" size={16} /> Corriger
          </button>
        </div>
      </div>

      {checked && (
        <div className="card" aria-live="polite">
          <h3 className="label-icon">
            <Icon name="recap" /> {issues ? `${issues} faute${issues > 1 ? 's' : ''} typique${issues > 1 ? 's' : ''} relevée${issues > 1 ? 's' : ''}` : 'Aucune faute typique relevée'}
          </h3>
          {checked.sentences
            .filter((x) => x.issues.length)
            .map((x, i) => (
              <div key={i} className="correction">
                <div>
                  {wordDiff(x.original, x.corrected).map((d, k) =>
                    d.type === 'same' ? <span key={k}>{d.text} </span> : d.type === 'del' ? <del key={k}>{d.text} </del> : <ins key={k}>{d.text} </ins>,
                  )}
                </div>
                {x.issues.map((is, k) => (
                  <div key={k} className="small" style={{ marginTop: 4 }}>
                    <Icon name="tip" size={14} className="inline-ico" /> <Rich text={is.explanation} />
                  </div>
                ))}
              </div>
            ))}
          <p className="tiny muted" style={{ marginTop: 10 }}>
            Le correcteur repère les fautes typiques des francophones ; il ne voit pas tout.
            {checked.xp ? ` +${checked.xp} XP.` : ''}
            {checked.words < prompt.minWords ? ` Visez ${prompt.minWords} mots pour ce sujet.` : ''}
          </p>
          {provider !== 'scripted' && (
            <div className="mt">
              {llm.ready ? (
                <button className="btn sm" disabled={ai.state === 'busy'} onClick={() => void aiCorrect()}>
                  <Icon name="ai" size={16} /> {ai.state === 'busy' ? 'Correction en cours…' : 'Correction complète par l’IA locale'}
                </button>
              ) : llmStatus.status === 'loading' ? (
                <p className="tiny muted">{llmStatus.detail}</p>
              ) : (
                <button className="btn ghost sm" onClick={() => void llm.load()}>
                  <Icon name="ai" size={16} /> Charger l’IA locale pour une correction complète
                </button>
              )}
              {ai.text && (
                <div className="ai-correction mt">
                  <Rich text={ai.text.replace(/\r/g, '')} />
                </div>
              )}
              {ai.state === 'error' && <p className="small text-danger">L’IA n’a pas pu corriger ce texte. Réessayez plus tard.</p>}
            </div>
          )}
        </div>
      )}

      <details className="card" open={showModel} onToggle={(e) => setShowModel((e.target as HTMLDetailsElement).open)}>
        <summary className="accordion-trigger">
          <strong className="small">Voir un texte modèle</strong>
          <Icon name="chevronDown" size={16} className="accordion-chevron" />
        </summary>
        {showModel && <p className="mt model-text">{prompt.model}</p>}
      </details>
    </div>
  );
}
