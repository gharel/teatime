/* ------------------------------------------------------------------
 * Affichage de l’analyse de prononciation : mots soulignés, carte de
 * résultat, bilan regroupé par son. Partagé par Emma et les exercices oraux.
 * ------------------------------------------------------------------ */
import type { PronIssue, PronResult, WordAssessment } from '../lib/pronunciation';
import { say } from '../lib/tts';
import Icon from './Icon';

export function cleanWord(w: string) {
  return w.replace(/[^A-Za-z']/g, '');
}

/** Mots à retravailler, prêts à devenir des cartes de révision (« pron »). */
export function pronCards(results: PronResult[]) {
  const seen = new Set<string>();
  return results
    .flatMap((r) => r.words.filter((w) => w.issues.length))
    .filter((w) => {
      const k = cleanWord(w.word).toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 20)
    .map((w) => ({
      id: `pr:${cleanWord(w.word).toLowerCase()}`,
      kind: 'pron' as const,
      front: cleanWord(w.word),
      back: w.issues.map((i) => `${i.label} : ${i.tip}`).join(' '),
      note: `Prononciation attendue /${w.expected}/`,
    }));
}

/** Texte de l’apprenant avec les mots mal prononcés soulignés. */
export function PronText({ result }: { result: PronResult }) {
  return (
    <>
      {result.words.map((w, i) => {
        const sev = w.issues.some((x) => x.severity === 'major') ? 'major' : w.issues.length ? 'minor' : '';
        return (
          <span key={i}>
            {sev ? (
              <span className={`pron-word ${sev}`} title={w.issues.map((x) => x.label).join(' · ')}>
                {w.word}
              </span>
            ) : (
              w.word
            )}{' '}
          </span>
        );
      })}
    </>
  );
}

export function PronCard({ result }: { result: PronResult }) {
  const flagged = result.words.filter((w) => w.issues.length);
  const tone = result.score >= 85 ? 'good' : result.score >= 65 ? 'ok' : 'low';
  return (
    <div className={`pron-card ${tone}`}>
      <div className="row between">
        <strong className="label-icon">
          <Icon name="voice" size={18} /> Prononciation : {result.score} %
        </strong>
        {!flagged.length && (
          <span className="small label-icon">
            <Icon name="ok" size={16} /> Rien à signaler
          </span>
        )}
      </div>
      {flagged.map((w, i) => (
        <PronWordLine key={i} w={w} />
      ))}
    </div>
  );
}

function PronWordLine({ w }: { w: WordAssessment }) {
  return (
    <div className="pron-line">
      <button className="round-btn sm" onClick={() => void say(cleanWord(w.word), true)} aria-label={`Écouter ${cleanWord(w.word)}`}>
        <Icon name="speaker" size={16} />
      </button>
      <div style={{ flex: 1 }}>
        <span className={`pron-word ${w.issues.some((x) => x.severity === 'major') ? 'major' : 'minor'}`}>{cleanWord(w.word)}</span>{' '}
        <span className="tiny muted">
          attendu /{w.expected}/ · entendu /{w.heard || '—'}/
        </span>
        {w.issues.map((x) => (
          <div key={x.id} className="small">
            <strong>{x.label}</strong> : {x.tip}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Bilan de fin : erreurs de prononciation regroupées par son, avec les mots concernés. */
export function PronRecap({ results }: { results: PronResult[] }) {
  if (!results.length) {
    return (
      <div className="card flat small muted">
        <Icon name="voice" size={16} className="inline-ico" /> Prononciation : pas d’analyse pour cette conversation (activez « Analyse de
        prononciation » et répondez à voix haute).
      </div>
    );
  }
  const avg = Math.round(results.reduce((a, r) => a + r.score, 0) / results.length);
  const groups = new Map<string, { issue: PronIssue; words: WordAssessment[] }>();
  for (const r of results)
    for (const w of r.words)
      for (const is of w.issues) {
        const g = groups.get(is.id) ?? { issue: is, words: [] };
        if (!g.words.some((x) => cleanWord(x.word).toLowerCase() === cleanWord(w.word).toLowerCase())) g.words.push(w);
        groups.set(is.id, g);
      }
  const sorted = [...groups.values()].sort((a, b) =>
    a.issue.severity === b.issue.severity ? b.words.length - a.words.length : a.issue.severity === 'major' ? -1 : 1,
  );
  return (
    <div className="card">
      <div className="row between">
        <h3 style={{ margin: 0 }} className="label-icon">
          <Icon name="voice" /> Prononciation
        </h3>
        <span className={`chip ${avg >= 85 ? 'primary' : avg >= 65 ? 'gold' : 'accent'}`}>Score moyen : {avg} %</span>
      </div>
      {sorted.length === 0 ? (
        <p className="small" style={{ marginTop: 8 }}>
          Aucune erreur marquante : votre prononciation est claire.
        </p>
      ) : (
        <div className="stack mt">
          {sorted.map((g) => (
            <div key={g.issue.id} className="pron-group">
              <div className="row between">
                <strong>
                  <span className={`sev-dot ${g.issue.severity}`} aria-label={g.issue.severity === 'major' ? 'important' : 'mineur'} /> {g.issue.label}
                </strong>
                <span className="tiny muted">
                  {g.words.length} mot{g.words.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="small" style={{ margin: '4px 0' }}>
                {g.issue.tip}
              </p>
              <div className="row" style={{ gap: 6 }}>
                {g.words.slice(0, 12).map((w, i) => (
                  <button key={i} className="chip" onClick={() => void say(cleanWord(w.word), true)} title={`attendu /${w.expected}/ · entendu /${w.heard}/`}>
                    <Icon name="speaker" size={14} /> {cleanWord(w.word)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
