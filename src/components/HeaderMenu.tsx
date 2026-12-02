import type { MouseEvent } from 'react';
import { displayedStreak, playerLevel, today, updateSettings, useAppState, type Settings } from '../lib/store';
import { CEFR_INFO } from '../lib/placement';
import { navigate } from './ui';
import Icon, { type IconName } from './Icon';
import { Popover } from './Popover';

/** En-tête du téléphone : série et objectif du jour, qui mènent à « Mes progrès ». */
export function HeaderStatus() {
  const s = useAppState((st) => st);
  const d = today(s);
  const goal = s.profile.dailyGoal;
  const streak = displayedStreak(s);
  const pct = Math.round(Math.min(1, d.xp / goal) * 100);
  return (
    <a
      className="header-status seulement-mobile"
      href="#/progres"
      onClick={(e) => {
        e.preventDefault();
        navigate('/progres');
      }}
      aria-label={`Série de ${streak} jour${streak > 1 ? 's' : ''}. Objectif du jour : ${d.xp} sur ${goal} XP. Voir mes progrès`}
    >
      <span className="label-icon">
        <Icon name="flame" size={16} className="flame" /> {streak}
      </span>
      <span className="label-icon">
        <span className="ring xs" style={{ ['--p' as string]: pct }} aria-hidden>
          <span />
        </span>
        {d.xp}/{goal}
      </span>
    </a>
  );
}

const THEMES: { value: Settings['theme']; label: string }[] = [
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
  { value: 'auto', label: 'Auto' },
];

const LINKS: { path: string; icon: IconName; label: string }[] = [
  { path: '/progres', icon: 'progress', label: 'Mes progrès' },
  { path: '/test', icon: 'test', label: 'Test de niveau' },
  { path: '/methode', icon: 'method', label: 'Méthode' },
  { path: '/reglages', icon: 'settings', label: 'Réglages' },
];

/** Menu du profil (téléphone) : pages secondaires, thème, projets perso. */
export function ProfileMenu() {
  const s = useAppState((st) => st);
  const pl = playerLevel(s.xp);
  const { name, level } = s.profile;
  const initial = name.trim().charAt(0).toUpperCase();
  const go = (path: string) => (e: MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };
  const setTheme = (theme: Settings['theme']) => {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    window.setTimeout(() => root.classList.remove('theme-anim'), 400);
    updateSettings({ theme });
  };
  return (
    <Popover
      label="Profil et menu"
      className="profile-menu seulement-mobile"
      triggerClass="profile-btn"
      trigger={initial ? <span aria-hidden>{initial}</span> : <Icon name="profile" size={18} />}
    >
      <div className="menu-head">
        <strong>{name || 'Mon profil'}</strong>
        <span className="tiny muted">
          {level ? `${level} ${CEFR_INFO[level].name}` : 'Niveau à évaluer'} · {s.xp} XP · rang {pl.level}
        </span>
      </div>
      {LINKS.map((l) => (
        <a key={l.path} className="menu-item" href={`#${l.path}`} onClick={go(l.path)}>
          <Icon name={l.icon} size={18} /> {l.label}
        </a>
      ))}
      <div className="menu-item menu-theme">
        <span className="label-icon" id="menu-theme-label">
          <Icon name="auto" size={18} /> Thème
        </span>
        <span className="segmented" role="group" aria-labelledby="menu-theme-label">
          {THEMES.map((t) => (
            <button key={t.value} type="button" aria-pressed={s.settings.theme === t.value} onClick={() => setTheme(t.value)}>
              {t.label}
            </button>
          ))}
        </span>
      </div>
      <a className="menu-item" href="https://gharel.github.io/perso/">
        <Icon name="external" size={18} /> Projets perso de Guillaume Harel
      </a>
    </Popover>
  );
}
