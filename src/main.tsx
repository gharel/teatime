import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './socle-shadcn.css';
import './styles.css';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { autoReload } from './lib/recover';
import { demarrerTypographie } from './lib/typographie';

// Le code de l'appli est arrivé : l'écran de démarrage (index.html) ne surveille plus le chargement.
if (window.teatimeBoot) window.teatimeBoot.ok = true;

// Module d'une page introuvable : l'appli a été mise à jour pendant que cette page était ouverte (ou en
// cache). Un rechargement récupère la nouvelle version.
window.addEventListener('vite:preloadError', (e) => {
  if (autoReload('module introuvable (mise à jour de l’appli)')) e.preventDefault();
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary full>
    <App />
  </ErrorBoundary>,
);

// Écran de lancement (index.html) : retiré en fondu, barre complétée, dès que la première page est
// affichée (page chargée à la demande comprise), au plus tard après 10 s. En cas d'échec du démarrage,
// il reste, avec son message et « Recharger ».
const root = document.getElementById('root')!;
const lancement = document.getElementById('boot');
function retirerLancement() {
  if (!lancement?.isConnected || lancement.classList.contains('fini')) return;
  lancement.setAttribute('aria-hidden', 'true');
  lancement.classList.add('fini');
  setTimeout(() => lancement.remove(), 300);
}
function pageAffichee() {
  return root.childElementCount > 0 && !root.querySelector('.page-loading');
}
const guet = new MutationObserver(() => {
  if (!pageAffichee()) return;
  guet.disconnect();
  requestAnimationFrame(retirerLancement);
});
guet.observe(root, { childList: true, subtree: true });
setTimeout(() => {
  guet.disconnect();
  retirerLancement();
}, 10_000);

// Espaces insécables du français (avant : ; ! ?, après «…) sur tout le texte affiché, fenêtres comprises.
demarrerTypographie(document.body);
