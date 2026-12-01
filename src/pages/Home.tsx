import { lazy, Suspense, useEffect, useState } from 'react';
import type { Level, Unit } from '../types';
import { LEVELS } from '../types';
import { CEFR_INFO } from '../lib/placement';
import { dailyPlan, nextStep, planProgress, type PlanStepId } from '../lib/plan';
import { dueCards, GOAL_OPTIONS, setLevel, setName, updateDailyGoal, useAppState, type AppState } from '../lib/store';
import { LevelBadge, navigate } from '../components/ui';
import { Quests, StatsStrip } from '../components/Stats';
import Icon, { ICONS, IconBadge, unitIcon, type IconName } from '../components/Icon';

// Emma (dessin vectoriel de ≈ 100 ko) n'apparaît qu'à l'accueil des nouveaux venus : chargée à part.
const Avatar = lazy(() => import('../tutor/Avatar'));

function Onboarding() {
  const name = useAppState((s) => s.profile.name);
  const goal = useAppState((s) => s.profile.dailyGoal);
  return (
    <div className="container">
      <div className="card highlight" style={{ padding: 24 }}>
        <div className="grid-2" style={{ alignItems: 'center' }}>
          <div>
            <span className="chip primary">Gratuit · Sans compte · 100 % dans votre navigateur</span>
            <h1 className="mt">Parlez anglais avec confiance</h1>
            <p>
              Un parcours pensé <strong>pour les francophones</strong> : on part de vos difficultés réelles (le « th », le present perfect,
              les faux amis…), on pratique un peu chaque jour et on <strong>parle</strong> avec Emma, une prof vocale qui vous corrige
              avec bienveillance.
            </p>
            <label className="field" style={{ maxWidth: 320 }}>
              Comment vous appelez-vous ? <span className="hint">(facultatif : Emma vous appellera ainsi)</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Votre prénom" autoComplete="given-name" />
            </label>
            <fieldset className="goal-choice mt">
              <legend className="small">Combien de temps par jour ?</legend>
              <div className="row" style={{ gap: 8 }}>
                {GOAL_OPTIONS.map((g) => (
                  <button key={g.xp} type="button" className="level-tab" aria-pressed={goal === g.xp} onClick={() => updateDailyGoal(g.xp)}>
                    {g.minutes} min
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="row mt">
              <button className="btn primary lg" onClick={() => navigate('/test')}>
                <Icon name="test" /> Trouver mon niveau (6 min)
              </button>
            </div>
          </div>
          <div className="avatar-wrap" style={{ margin: '0 auto', width: 'min(60vw, 300px)' }}>
            <Suspense fallback={null}>
              <Avatar state="idle" mood="happy" />
            </Suspense>
          </div>
        </div>
      </div>

      <h2 className="section-title">Je connais déjà mon niveau</h2>
      <div className="grid-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
        {LEVELS.map((l) => (
          <button
            key={l}
            className="game-card"
            onClick={() => {
              setLevel(l);
              navigate('/');
            }}
          >
            <LevelBadge level={l} />
            <strong>{CEFR_INFO[l].name}</strong>
            <span className="tiny muted">{CEFR_INFO[l].summary}</span>
          </button>
        ))}
      </div>

      <h2 className="section-title">Comment ça marche ?</h2>
      <div className="cards-3">
        {[
          ['test', 'Test adaptatif', '20 questions qui s’ajustent à vos réponses pour estimer votre niveau CECRL (A1 → C2).'],
          ['session', 'Séance du jour', 'Réviser, apprendre, parler : quelques minutes guidées chaque jour, à votre rythme.'],
          ['chat', 'Conversation vocale', 'Emma vous pose des questions et joue des scènes du quotidien ; elle reformule vos erreurs.'],
          ['review', 'Révisions espacées', 'Vos mots et vos erreurs reviennent au bon moment : vous cherchez la réponse, elle s’ancre.'],
          ['progress', 'Progrès visibles', 'Minutes de parole, mots mémorisés, objectifs « Je peux… » : vous voyez ce que vous savez faire.'],
          ['lock', 'Privé et gratuit', 'Vos données restent dans votre navigateur. L’IA tourne sur votre appareil.'],
        ].map(([i, t, d]) => (
          <div key={t} className="card flat feature">
            <IconBadge icon={ICONS[i as IconName]} size={22} />
            <strong>{t}</strong>
            <p className="small muted" style={{ margin: 0 }}>
              {d}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const STEP: Record<PlanStepId, { icon: IconName; title: string }> = {
  review: { icon: 'review', title: 'Réviser' },
  lesson: { icon: 'grammar', title: 'Apprendre' },
  emma: { icon: 'chat', title: 'Parler' },
};

/** Séance du jour : réviser, apprendre, parler. Un bouton mène à l’étape suivante. */
function DailySession({ s, next }: { s: AppState; next?: Unit }) {
  const plan = dailyPlan(s);
  const step = nextStep(plan);
  const { done, total } = planProgress(plan);
  const detail = (id: PlanStepId, isDone: boolean, skipped: boolean) => {
    if (id === 'review') return skipped ? 'Rien à réviser' : isDone ? 'Fait' : `${plan[0].due} carte${(plan[0].due ?? 0) > 1 ? 's' : ''}`;
    if (id === 'lesson') return isDone ? 'Fait' : next ? next.title : 'Leçon conseillée';
    return isDone ? 'Fait' : '3 minutes avec Emma';
  };
  const go = () => {
    if (!step) return;
    if (step.id === 'review') navigate('/revisions/seance');
    else if (step.id === 'lesson') navigate(next ? `/lecon/${next.id}` : '/parcours');
    else navigate('/emma');
  };
  return (
    <div className="card highlight session-card">
      <div className="row between">
        <h2 className="card-title label-icon" style={{ margin: 0 }}>
          <Icon name="session" /> Séance du jour
        </h2>
        <span className="chip primary">
          {done}/{total}
        </span>
      </div>
      <ol className="session-steps">
        {plan.map((p) => (
          <li key={p.id} className={p.done ? 'done' : p.skipped ? 'skipped' : step?.id === p.id ? 'current' : ''}>
            <span className="step-ico" aria-hidden>
              <Icon name={p.done ? 'check' : STEP[p.id].icon} size={18} />
            </span>
            <span style={{ minWidth: 0 }}>
              <strong>{STEP[p.id].title}</strong>
              <span className="tiny muted" style={{ display: 'block' }}>
                {detail(p.id, p.done, p.skipped)}
              </span>
            </span>
            <span className="sr-only">{p.done ? ' (fait)' : p.skipped ? ' (rien à faire)' : ''}</span>
          </li>
        ))}
      </ol>
      {step ? (
        <button className="btn primary lg block" onClick={go}>
          <Icon name="play" size={18} /> {done === 0 ? 'Commencer ma séance' : 'Continuer ma séance'}
        </button>
      ) : (
        <p className="small label-icon" style={{ margin: 0 }}>
          <Icon name="ok" size={18} /> Séance terminée : bravo ! Envie de plus ? Un mini-jeu ou une mission avec Emma.
        </p>
      )}
    </div>
  );
}

export default function Home() {
  const s = useAppState((st) => st);
  // Les leçons (≈ 50 ko gzip) sont chargées après le premier affichage.
  const [byLevel, setByLevel] = useState<Record<Level, Unit[]> | null>(null);
  useEffect(() => {
    void import('../data/lessons').then((m) => setByLevel(m.UNITS_BY_LEVEL));
  }, []);
  if (!s.profile.onboarded || !s.profile.level) return <Onboarding />;
  const level = s.profile.level as Level;
  const units = byLevel?.[level] ?? [];
  const next: Unit | undefined = units.find((u) => !s.units[u.id] || s.units[u.id].stars < 2) ?? units[0];
  const allDone = units.length > 0 && units.every((u) => s.units[u.id]);
  const due = dueCards(s).length;
  const hello = new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir';
  const draft = s.lessonDraft;

  return (
    <div className="container">
      <div className="page-head row between">
        <div>
          <h1>
            {hello}
            {s.profile.name ? ` ${s.profile.name}` : ''} !
          </h1>
          <p>Quelques minutes par jour suffisent : la régularité bat l’intensité.</p>
        </div>
        <button className="btn ghost sm" onClick={() => navigate('/parcours')} title="Voir le parcours et changer de niveau">
          <LevelBadge level={level} /> {CEFR_INFO[level].name} <Icon name="next" size={14} />
        </button>
      </div>

      <StatsStrip />

      <div className="home-main mt">
        <DailySession s={s} next={next} />
        <div className="quick-grid">
          {next ? (
            <button className="card unit-card" onClick={() => navigate(`/lecon/${draft?.unitId ?? next.id}`)}>
              <IconBadge icon={unitIcon(draft?.unitId ?? next.id)} tone="primary" size={26} className="unit-ico" />
              <span className="quick-text">
                <span className="tiny muted">{draft ? 'Leçon en cours' : allDone ? 'Niveau terminé : à consolider' : 'Continuer mon parcours'}</span>
                <strong>{draft ? (byLevel ? Object.values(byLevel).flat().find((u) => u.id === draft.unitId)?.title : '…') : next.title}</strong>
                <span className="small muted">{draft ? `Reprendre à l’exercice ${draft.pos + 1} sur ${draft.ids.length}` : next.canDo}</span>
              </span>
              <Icon name="next" size={18} className="quick-chevron" />
            </button>
          ) : (
            <div className="card" aria-busy="true">
              <span className="muted">Chargement du parcours…</span>
            </div>
          )}
          <button className="card unit-card" onClick={() => navigate('/emma')}>
            <IconBadge icon={ICONS.chat} tone="primary" size={26} className="unit-ico" />
            <span className="quick-text">
              <span className="tiny muted">Pratique orale</span>
              <strong>Parler avec Emma</strong>
              <span className="small muted">Conversations, missions et atelier d’écriture.</span>
            </span>
            <Icon name="next" size={18} className="quick-chevron" />
          </button>
          <button className="card unit-card" onClick={() => navigate('/revisions')}>
            <IconBadge icon={ICONS.review} tone="primary" size={26} className="unit-ico" />
            <span className="quick-text">
              <span className="tiny muted">Répétition espacée</span>
              <strong>{due ? `${due} carte${due > 1 ? 's' : ''} à réviser` : 'Révisions à jour'}</strong>
              <span className="small muted">Mots et erreurs, au bon moment.</span>
            </span>
            <Icon name="next" size={18} className="quick-chevron" />
          </button>
          <button className="card unit-card" onClick={() => navigate('/jeux')}>
            <IconBadge icon={ICONS.games} tone="gold" size={26} className="unit-ico" />
            <span className="quick-text">
              <span className="tiny muted">Zone de jeu</span>
              <strong>Mini-jeux et badges</strong>
              <span className="small muted">Chrono-Vocab, verbes irréguliers, particules…</span>
            </span>
            <Icon name="next" size={18} className="quick-chevron" />
          </button>
        </div>
      </div>

      <div className="row mt small">
        <span className="muted">Envie d’un autre sujet ? Toutes les leçons sont en accès libre.</span>
        <button className="btn ghost sm" onClick={() => navigate('/parcours')}>
          <Icon name="library" size={16} /> Choisir n’importe quelle leçon
        </button>
      </div>

      <h2 className="section-title">
        <Icon name="quests" /> Quêtes du jour
      </h2>
      <Quests />

      {s.profile.placements.length === 0 && (
        <div className="card flat mt">
          <div className="row between">
            <span className="small">Vous n’avez pas encore passé le test de niveau.</span>
            <button className="btn sm" onClick={() => navigate('/test')}>
              <Icon name="test" size={16} /> Passer le test
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
