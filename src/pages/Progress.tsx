/* ------------------------------------------------------------------
 * Mes progrès : temps de parole, mots mémorisés, erreurs corrigées,
 * objectifs « Je peux… » par niveau et historique des tests. Tout est
 * calculé à partir des données de cet appareil.
 * ------------------------------------------------------------------ */
import { LEVELS } from '../types';
import { UNITS_BY_LEVEL } from '../data/lessons';
import { CEFR_INFO } from '../lib/placement';
import { computeProgress } from '../lib/progress';
import { useAppState } from '../lib/store';
import { LevelBadge, navigate, ProgressBar } from '../components/ui';
import Icon, { ICONS, IconBadge } from '../components/Icon';

const DAY = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export default function Progress() {
  const s = useAppState((st) => st);
  const p = computeProgress(s);
  const max = Math.max(1, ...p.days.map((d) => d.xp));
  const level = s.profile.level ?? 'A1';
  const last = p.placements[p.placements.length - 1];

  return (
    <div className="container">
      <div className="page-head">
        <h1 className="title-icon">
          <IconBadge icon={ICONS.progress} />
          Mes progrès
        </h1>
        <p>Ce que vous avez pratiqué et retenu, calculé sur cet appareil.</p>
      </div>

      <div className="tiles-4">
        <div className="card stat-tile">
          <IconBadge icon={ICONS.chat} tone="primary" />
          <div>
            <div className="big">{p.speakingMinutesWeek} min</div>
            <div className="tiny muted">avec Emma ces 7 jours · {p.speakingMinutesTotal} min au total</div>
          </div>
        </div>
        <div className="card stat-tile">
          <IconBadge icon={ICONS.vocab} tone="primary" />
          <div>
            <div className="big">{p.words.mastered}</div>
            <div className="tiny muted">
              mots mémorisés sur {p.words.total} · {p.words.learning} en cours
            </div>
          </div>
        </div>
        <div className="card stat-tile">
          <IconBadge icon={ICONS.ok} tone="primary" />
          <div>
            <div className="big">
              {p.mistakesFixed}/{p.mistakesTotal}
            </div>
            <div className="tiny muted">erreurs corrigées en révision · {p.corrections} relevées par Emma</div>
          </div>
        </div>
        <div className="card stat-tile">
          <IconBadge icon={ICONS.path} tone="primary" />
          <div>
            <div className="big">{p.lessonsDone}/24</div>
            <div className="tiny muted">
              leçons faites · {p.lessonsMastered} réussies à 2 étoiles ou plus
            </div>
          </div>
        </div>
      </div>

      <h2 className="section-title">
        <Icon name="trend" /> Les 14 derniers jours
      </h2>
      <div className="card">
        <div className="bars" style={{ height: 120 }} role="img" aria-label={`XP par jour sur 14 jours, de ${p.days[0].xp} à ${p.days[13].xp} XP aujourd’hui`}>
          {p.days.map((d, i) => {
            const dte = new Date(d.key + 'T12:00:00');
            return (
              <div key={d.key} className={`bar${i === 13 ? ' today' : ''}`} title={`${dte.toLocaleDateString('fr-FR')} : ${d.xp} XP, ${d.minutes} min avec Emma`}>
                <span className="tiny">{d.xp || ''}</span>
                <span className="fill" style={{ height: `${(d.xp / max) * 100}%` }} />
                <span>{DAY[dte.getDay()]}</span>
              </div>
            );
          })}
        </div>
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>
          XP par jour. Textes écrits : {p.writings} · missions accomplies : {p.missions}.
        </p>
      </div>

      <h2 className="section-title">
        <Icon name="target" /> Ce que je sais faire
      </h2>
      <div className="stack">
        {LEVELS.map((l) => {
          const units = UNITS_BY_LEVEL[l];
          const done = units.filter((u) => s.units[u.id]?.stars >= 2).length;
          return (
            <details key={l} className="card can-do" open={l === level}>
              <summary className="accordion-trigger">
                <span className="row" style={{ gap: 10, flexWrap: 'nowrap', minWidth: 0 }}>
                  <LevelBadge level={l} />
                  <span style={{ minWidth: 0 }}>
                    <strong>{CEFR_INFO[l].name}</strong>
                    <span className="tiny muted" style={{ display: 'block' }}>
                      {done}/{units.length} objectifs atteints
                    </span>
                  </span>
                </span>
                <Icon name="chevronDown" size={16} className="accordion-chevron" />
              </summary>
              <ProgressBar thin value={done / units.length} label={`Objectifs atteints en ${l}`} />
              <ul className="goal-list mt">
                {units.map((u) => {
                  const ok = s.units[u.id]?.stars >= 2;
                  return (
                    <li key={u.id} className={ok ? 'done' : ''}>
                      <Icon name={ok ? 'ok' : 'target'} size={16} />
                      <a
                        href={`#/lecon/${u.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/lecon/${u.id}`);
                        }}
                      >
                        {u.canDo}
                      </a>
                      <span className="sr-only">{ok ? ' (atteint)' : ''}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </div>

      <h2 className="section-title">
        <Icon name="test" /> Tests de niveau
      </h2>
      <div className="card">
        {p.placements.length ? (
          <ul className="placement-list">
            {[...p.placements].reverse().map((r, i) => (
              <li key={`${r.date}-${i}`}>
                <LevelBadge level={r.level} />
                <span>
                  {new Date(r.date + 'T12:00:00').toLocaleDateString('fr-FR')} · {r.correct}/{r.total} bonnes réponses
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">Pas encore de test : il estime votre niveau en 20 questions.</p>
        )}
        <div className="row mt">
          <button className="btn" onClick={() => navigate('/test')}>
            <Icon name="test" size={16} /> {last ? 'Repasser le test de niveau' : 'Passer le test de niveau'}
          </button>
        </div>
      </div>
    </div>
  );
}
