// Typographie française à l'affichage : les espaces qui ne doivent pas couper une ligne deviennent insécables.
// Seules des espaces déjà présentes sont changées : un texte anglais (« Do you like tea? ») reste tel quel.

const INSECABLE = '\u00a0';

/**
 * Avant `: ; ! ? » · % €`, après `«`, après « n° », entre un nombre et ce qui le suit (unité, mot), dans les
 * grands nombres (150 000) et dans les heures (14 h 05). Idempotente.
 */
export function typographier(texte: string): string {
  return texte
    .replace(/ ([:;!?»·%€])/g, `${INSECABLE}$1`)
    .replace(/« /g, `«${INSECABLE}`)
    .replace(/n° /g, `n°${INSECABLE}`)
    .replace(/(\d) (?=\d{3}\b)/g, `$1${INSECABLE}`)
    .replace(/(\d) (?=[^\s\d])/g, `$1${INSECABLE}`)
    .replace(/\u00a0h (\d)/g, `${INSECABLE}h${INSECABLE}$1`);
}

const IGNORES = 'script, style, textarea, code, pre';
// Attributs lus ou affichés (lecteur d'écran, info-bulle, champ vide) : même typographie que le texte.
const ATTRIBUTS = ['aria-label', 'title', 'placeholder'];
const AVEC_ATTRIBUT = ATTRIBUTS.map((a) => `[${a}]`).join(', ');

function corrigerTexte(noeud: Text) {
  const parent = noeud.parentElement;
  if (!parent || parent.closest(IGNORES)) return;
  const corrige = typographier(noeud.data);
  if (corrige !== noeud.data) noeud.data = corrige;
}

function corrigerAttributs(el: Element) {
  if (el.closest('script, style, code, pre')) return;
  for (const nom of ATTRIBUTS) {
    const valeur = el.getAttribute(nom);
    if (!valeur) continue;
    const corrige = typographier(valeur);
    if (corrige !== valeur) el.setAttribute(nom, corrige);
  }
}

function corrigerArbre(racine: Node) {
  if (racine instanceof Text) return corrigerTexte(racine);
  if (racine instanceof Element) {
    corrigerAttributs(racine);
    racine.querySelectorAll(AVEC_ATTRIBUT).forEach(corrigerAttributs);
  }
  const parcours = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  for (let n = parcours.nextNode(); n; n = parcours.nextNode()) corrigerTexte(n as Text);
}

/** Applique la typographie au texte et aux attributs affichés, puis à chaque ajout ou modification par React. */
export function demarrerTypographie(racine: HTMLElement) {
  corrigerArbre(racine);
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'characterData' && m.target instanceof Text) corrigerTexte(m.target);
      else if (m.type === 'attributes' && m.target instanceof Element) corrigerAttributs(m.target);
      else m.addedNodes.forEach(corrigerArbre);
    }
  }).observe(racine, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
}
