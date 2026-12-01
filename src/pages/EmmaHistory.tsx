/* ------------------------------------------------------------------
 * Historique (Emma → Historique) : les dernières conversations, à
 * relire avec leurs corrections et, pour une mission, ses objectifs.
 * ------------------------------------------------------------------ */
import { useState } from 'react';
import { useAppState, type ConversationLog } from '../lib/store';
import { say } from '../lib/tts';
import { navigate, Rich } from '../components/ui';
import Icon, { IconBadge, topicIcon } from '../components/Icon';

function when(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

export default function ConversationHistory() {
  const logs = useAppState((s) => s.conversations);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = logs.find((l) => l.id === openId);
  if (open) return <Transcript log={open} onBack={() => setOpenId(null)} />;
  if (!logs.length) {
    return (
      <div className="card center">
        <p className="muted">Vos conversations avec Emma s’afficheront ici, avec leurs corrections, pour les relire quand vous voulez.</p>
        <button className="btn primary" onClick={() => navigate('/emma')}>
          <Icon name="mic" size={18} /> Commencer une conversation
        </button>
      </div>
    );
  }
  return (
    <div className="stack">
      <p className="small muted" style={{ margin: 0 }}>
        Les {logs.length > 1 ? `${logs.length} dernières conversations` : 'dernière conversation'}, gardées sur cet appareil.
      </p>
      {logs.map((l) => {
        const fixes = l.turns.filter((t) => t.corrected).length;
        const goals = l.goals ? `${l.goals.filter((g) => g.done).length}/${l.goals.length} objectifs` : null;
        return (
          <button key={l.id} className="card unit-card history-row" onClick={() => setOpenId(l.id)}>
            <IconBadge icon={topicIcon(l.topicId)} tone="primary" size={22} className="unit-ico" />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="tiny muted">{when(l.date)}</span>
              <strong style={{ display: 'block' }}>{l.title}</strong>
              <span className="small muted">
                {l.minutes} min · {l.turns.filter((t) => t.role === 'user').length} réponses · {fixes ? `${fixes} correction${fixes > 1 ? 's' : ''}` : 'aucune correction'}
                {goals ? ` · ${goals}` : ''}
              </span>
            </span>
            <span className="chip lv" data-lv={l.level}>
              {l.level}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Transcript({ log, onBack }: { log: ConversationLog; onBack: () => void }) {
  return (
    <div className="stack">
      <div>
        <button className="btn ghost sm" onClick={onBack}>
          ← Historique
        </button>
      </div>
      <div className="card">
        <div className="row between">
          <h2 className="card-title" style={{ margin: 0 }}>
            {log.title}
          </h2>
          <span className="chip lv" data-lv={log.level}>
            {log.level}
          </span>
        </div>
        <p className="small muted" style={{ margin: '4px 0 0' }}>
          {when(log.date)} · {log.minutes} min
        </p>
        {log.goals && (
          <ul className="goal-list mt">
            {log.goals.map((g) => (
              <li key={g.label} className={g.done ? 'done' : ''}>
                <Icon name={g.done ? 'ok' : 'target'} size={16} /> {g.label}
                <span className="sr-only">{g.done ? ' (atteint)' : ' (pas atteint)'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="chat">
        {log.turns.map((t, i) =>
          t.role === 'tutor' ? (
            <div key={i} className="bubble tutor">
              <button className="round-btn sm" style={{ float: 'right', marginLeft: 8 }} onClick={() => void say(t.text)} aria-label="Écouter">
                <Icon name="speaker" size={16} />
              </button>
              {t.text}
            </div>
          ) : (
            <div key={i} className="stack" style={{ gap: 6 }}>
              <div className="bubble user">{t.text}</div>
              {t.corrected && (
                <div className="correction">
                  <div>
                    <Icon name="write" size={16} className="inline-ico" /> <ins>{t.corrected}</ins>
                  </div>
                  {t.explanation && (
                    <div className="small" style={{ marginTop: 4 }}>
                      <Icon name="tip" size={14} className="inline-ico" /> <Rich text={t.explanation} />
                    </div>
                  )}
                </div>
              )}
            </div>
          ),
        )}
      </div>
    </div>
  );
}
