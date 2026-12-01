import { lazy, Suspense, useEffect, useRef, type ComponentType } from 'react';
import { useRoute, ToastZone, Confetti, navigate, notify, resolvedTheme, ThemeToggle, useImmersiveRequested } from './components/ui';
import { dueCards, useAppState, getState } from './lib/store';
import { autoReload } from './lib/recover';
import { checkForUpdate } from './lib/update';
import Home from './pages/Home';
import Icon, { type IconName } from './components/Icon';
import ErrorBoundary from './components/ErrorBoundary';

/** Page chargée à la demande ; module introuvable (appli mise à jour entre-temps) : rechargement. */
function page<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((err) => {
      autoReload('page introuvable (mise à jour de l’appli)');
      throw err;
    }),
  );
}

const Placement = page(() => import('./pages/Placement'));
const Path = page(() => import('./pages/Path'));
const Lesson = page(() => import('./pages/Lesson'));
const Review = page(() => import('./pages/Review'));
const Arcade = page(() => import('./pages/Arcade'));
const Tutor = page(() => import('./pages/Tutor'));
const Settings = page(() => import('./pages/Settings'));
const Method = page(() => import('./pages/Method'));
const Progress = page(() => import('./pages/Progress'));

const TITLES: Record<string, string> = {
  '': 'Accueil',
  test: 'Test de niveau',
  parcours: 'Parcours',
  lecon: 'Leçon',
  revisions: 'Révisions',
  jeux: 'Zone de jeu',
  emma: 'Parler avec Emma',
  reglages: 'Réglages',
  methode: 'Méthode',
  progres: 'Mes progrès',
};

const NAV: { path: string; icon: IconName; label: string }[] = [
  { path: '/', icon: 'home', label: 'Accueil' },
  { path: '/parcours', icon: 'path', label: 'Parcours' },
  { path: '/emma', icon: 'chat', label: 'Emma' },
  { path: '/jeux', icon: 'games', label: 'Jeux' },
  { path: '/revisions', icon: 'review', label: 'Révisions' },
];

function Page({ route }: { route: string }) {
  const [, seg, arg] = route.split('/');
  switch (seg) {
    case '':
      return <Home />;
    case 'test':
      return <Placement />;
    case 'parcours':
      return <Path />;
    case 'lecon':
      return <Lesson key={arg} unitId={arg ?? ''} />;
    case 'revisions':
      // « #/revisions/seance » : la séance du jour lance directement les révisions.
      return <Review autostart={arg === 'seance'} />;
    case 'jeux':
      return <Arcade key={arg ?? 'hub'} game={arg} />;
    case 'emma':
      return <Tutor tab={arg} />;
    case 'progres':
      return <Progress />;
    case 'reglages':
      return <Settings />;
    case 'methode':
      return <Method />;
    default:
      return <Home />;
  }
}

export default function App() {
  const route = useRoute();
  const theme = useAppState((s) => s.settings.theme);
  const due = useAppState((s) => dueCards(s).length);
  // Plein écran : leçon et test, et les pages qui le demandent (révisions, conversation en cours).
  const requested = useImmersiveRequested();
  const immersive = route.startsWith('/lecon/') || route === '/test' || requested;

  // Thème : attribut sur <html> + couleur de la barre du navigateur mobile, en suivant le système en mode auto.
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      if (theme === 'auto') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', theme);
      document.getElementById('meta-theme')?.setAttribute('content', resolvedTheme(theme) === 'dark' ? '#0a0a0a' : '#ffffff');
      // Mode sombre forcé (Brave, Chrome Android) : on déclare nos thèmes pour qu’il n’inverse rien.
      document
        .getElementById('meta-color-scheme')
        ?.setAttribute('content', theme === 'light' ? 'only light' : theme === 'dark' ? 'dark' : 'light dark');
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  // Titre de l’onglet + focus sur le contenu à chaque changement de page (lecteurs d’écran).
  const firstRender = useRef(true);
  useEffect(() => {
    const seg = route.split('/')[1] ?? '';
    document.title = `${TITLES[seg] ?? 'Tea Time English'} · Tea Time English`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [route]);

  // Onglet restauré avec une ancienne version en cache (Brave sur iPhone) : la nouvelle est chargée.
  useEffect(() => checkForUpdate((msg) => notify('info', msg, 8000)), []);

  // Bascule automatique de reconnaissance vocale (ex. service en ligne injoignable) : on prévient l’apprenant.
  // (voix et écoute sont chargées à la demande : elles ne pèsent pas sur le premier écran)
  useEffect(() => {
    let alive = true;
    const offs: (() => void)[] = [];
    void import('./lib/stt').then((m) => alive && offs.push(m.onSttNotice((msg) => notify('mic', msg, 6000))));
    // Lecteur de la voix bloqué (iPhone) : un toucher le rétablit.
    void import('./lib/tts').then((m) => alive && offs.push(m.onTtsNotice((msg) => notify('speaker', msg, 8000))));
    return () => {
      alive = false;
      offs.forEach((off) => off());
    };
  }, []);

  useEffect(() => {
    // Voix neuronale déjà téléchargée ? On la recharge depuis le cache en arrière-plan,
    // pour que leçons, dictées et jeux profitent aussi de la voix naturelle.
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const idle = (cb: () => void) => (w.requestIdleCallback ? w.requestIdleCallback(cb, { timeout: 4000 }) : w.setTimeout(cb, 1500));
    idle(() => {
      if (getState().settings.ttsEngine === 'system') return;
      void import('./lib/tts').then(({ tts }) => {
        if (tts.neural.status !== 'idle') return;
        void tts.neuralCached().then((cached) => cached && tts.loadNeural());
      });
    });
  }, []);

  const isActive = (p: string) => (p === '/' ? route === '/' : route.startsWith(p));
  const link = (n: { path: string; icon: IconName; label: string }) => (
    <a
      key={n.path}
      href={`#${n.path}`}
      className="nav-link"
      aria-current={isActive(n.path) ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        navigate(n.path);
      }}
    >
      <span className="ico" aria-hidden>
        <Icon name={n.icon} size={22} strokeWidth={isActive(n.path) ? 2.4 : 1.9} />
      </span>
      {n.label}
      {n.path === '/revisions' && due > 0 && <span className="nav-badge">{due > 99 ? '99+' : due}</span>}
    </a>
  );

  return (
    <div className={`app${immersive ? ' immersive' : ''}`}>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          // Le routeur lit le hash : « #main » afficherait l’accueil. On place seulement le focus.
          e.preventDefault();
          const main = document.getElementById('main');
          main?.focus();
          main?.scrollIntoView();
        }}
      >
        Aller au contenu
      </a>
      <nav className="sidebar" aria-label="Navigation principale">
        <a className="brand" href="#/" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
          <img src="./favicon.svg" alt="" />
          <span className="brand-name">Tea Time English</span>
        </a>
        {NAV.map(link)}
        {link({ path: '/progres', icon: 'progress', label: 'Mes progrès' })}
        {link({ path: '/test', icon: 'test', label: 'Test de niveau' })}
        {link({ path: '/methode', icon: 'method', label: 'Méthode' })}
        {link({ path: '/reglages', icon: 'settings', label: 'Réglages' })}
        <div className="sidebar-foot">
          100 % gratuit · IA locale
          <br />
          Vos données restent sur cet appareil.
        </div>
      </nav>
      <main id="main" className="main" tabIndex={-1}>
        {!immersive && (
          <header className="mobile-header row">
            <a className="brand" href="#/" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
              <img src="./favicon.svg" alt="" />
              <span className="brand-name">Tea Time</span>
            </a>
            <div className="row" style={{ gap: 6 }}>
              <a className="btn sm icon-sm seulement-mobile" href="#/progres" onClick={(e) => { e.preventDefault(); navigate('/progres'); }} aria-label="Mes progrès" title="Mes progrès"><Icon name="progress" size={16} /></a>
              <a className="btn sm icon-sm seulement-mobile" href="#/methode" onClick={(e) => { e.preventDefault(); navigate('/methode'); }} aria-label="Méthode" title="Méthode"><Icon name="method" size={16} /></a>
              <a className="btn sm icon-sm seulement-mobile" href="#/reglages" onClick={(e) => { e.preventDefault(); navigate('/reglages'); }} aria-label="Réglages" title="Réglages"><Icon name="settings" size={16} /></a>
              <ThemeToggle />
              <a className="btn sm icon-sm ui-gh" href="https://gharel.github.io/perso/" aria-label="Projets perso de Guillaume Harel" title="Projets perso de Guillaume Harel">
                <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                  <rect className="ui-gh__tuile" width="100" height="100" rx="24" />
                  <path className="ui-gh__lettres" d="M29.88 55.24Q25.46 55.24 22.6 54.51Q19.74 53.78 18.37 52.3Q17 50.82 17 48.58Q17 46.5 18.34 44.96Q19.68 43.42 22.52 42.55Q25.37 41.68 29.88 41.68Q30.78 41.68 31.71 41.68Q32.65 41.68 33.55 41.68H45.43V45.6Q43.41 45.69 41.34 45.4Q39.27 45.1 37.53 44.6L37.19 44.14Q38.59 44.57 39.85 45.26Q41.11 45.94 41.89 46.9Q42.66 47.87 42.66 49.21Q42.66 51.14 41.34 52.49Q40.02 53.84 37.21 54.54Q34.39 55.24 29.88 55.24ZM36.51 64.08V63.24Q36.51 62.3 35.68 62.13Q34.86 61.96 33.08 61.96H24.4Q22.2 61.96 20.84 61.65Q19.49 61.34 18.79 60.81Q18.09 60.28 17.86 59.64Q17.62 59.01 17.62 58.38Q17.62 57.05 18.62 56.28Q19.61 55.52 21.67 55.21Q23.72 54.9 26.89 54.9L29.88 55.24Q27.27 55.24 26.24 55.51Q25.21 55.77 25.21 56.55Q25.21 56.98 25.62 57.19Q26.02 57.39 26.71 57.39H35.88Q38.96 57.39 40.74 57.84Q42.51 58.29 43.24 59.36Q43.97 60.44 43.97 62.3V64.08ZM29.88 51.17Q31.93 51.17 33.19 50.84Q34.45 50.51 35.01 49.95Q35.57 49.39 35.57 48.71Q35.57 47.93 35.01 47.37Q34.45 46.81 33.21 46.5Q31.96 46.19 29.88 46.19Q27.83 46.19 26.55 46.5Q25.27 46.81 24.68 47.37Q24.09 47.93 24.09 48.71Q24.09 49.39 24.67 49.95Q25.24 50.51 26.52 50.84Q27.79 51.17 29.88 51.17ZM67.3 57.39V51.73Q67.3 50.33 66.74 49.36Q66.18 48.4 64.77 47.92Q63.35 47.43 60.77 47.43Q59.31 47.43 57.92 47.7Q56.54 47.96 55.43 48.34Q54.33 48.71 53.68 49.08L53.61 47.59Q53.74 47.12 54.47 46.17Q55.2 45.22 56.6 44.18Q58 43.14 60.13 42.41Q62.26 41.68 65.19 41.68Q67.02 41.68 68.73 42.02Q70.44 42.36 71.8 43.16Q73.15 43.95 73.96 45.29Q74.77 46.62 74.77 48.62V57.39ZM46.52 57.39V35.92H53.99V57.39Z" />
                  <circle className="ui-gh__point" cx="79.65" cy="54.03" r="3.35" />
                </svg>
              </a>
            </div>
          </header>
        )}
        {/* Une page en erreur garde la navigation ; changer de page repart de zéro (key). */}
        <ErrorBoundary key={route}>
          <Suspense
            fallback={
              <div className="page-loading" role="status" aria-live="polite">
                <span className="spinner" aria-hidden /> Chargement…
              </div>
            }
          >
            <Page route={route} />
          </Suspense>
        </ErrorBoundary>
      </main>
      <nav className="bottom-nav" aria-label="Navigation principale">
        {NAV.map(link)}
      </nav>
      <ToastZone />
      <Confetti />
    </div>
  );
}
