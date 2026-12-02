# AGENTS.md : Tea Time English (apprentissage de l’anglais)

Consignes pour les agents de code (Claude Code, Codex, Copilot…) et pour les humains qui travaillent sur ce dépôt. Le produit et ses choix techniques sont décrits dans `README.md`, la recherche et le benchmark pédagogiques dans `docs/ANALYSE.md`.

Les demandes explicites de l’utilisateur priment sur ce document.

## Le produit

Webapp gratuite d’apprentissage de l’anglais pour francophones, publiée sur https://gharel.github.io/teatime/ : test de niveau adaptatif, séance du jour, parcours de 24 leçons (A1 à C2), révisions espacées en rappel actif, mini-jeux, page « Mes progrès », et Emma, prof d’anglais vocale (conversations, missions, atelier d’écriture). Toute l’IA (dialogue, voix, reconnaissance vocale, prononciation) tourne dans le navigateur ; aucune donnée ne quitte l’appareil.

## Organisation

```
index.html          Page unique et écran de démarrage (surveillance du chargement, thème avant le premier rendu)
src/main.tsx        Démarrage, import des feuilles de style
src/App.tsx         Coque : navigation, thème, routeur par ancre (#/parcours…)
src/pages/          Un module par écran (accueil, test, parcours, leçon, révisions, jeux, Emma et ses onglets, mes progrès, réglages, méthode)
src/components/     Exercices et composants partagés (ui.tsx, Icon.tsx)
src/games/          Les 11 mini-jeux
src/tutor/          Avatar SVG et moteur pédagogique d’Emma
src/lib/            Store (localStorage) et gamification (barème xp.ts, séance plan.ts, progrès progress.ts), test adaptatif, correcteur, voix, micro, LLM
src/workers/        Moteurs IA en Web Worker (Kokoro, Piper, Whisper, MiniLM, WebLLM)
src/data/           Contenus pédagogiques
src/socle-shadcn.css  Socle commun des applis perso (ne pas modifier ici)
src/styles.css      Couleur de marque, couleurs de données et composants propres à Tea Time
docs/ANALYSE.md     Benchmark et justification pédagogique (aussi affiché dans l’appli, menu « Méthode »)
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm ci` | Installer les dépendances |
| `npm run dev` | Développement sur http://localhost:5173 |
| `npm run dev:mobile` | Développement en HTTPS sur le Wi-Fi, pour tester sur un téléphone |
| `npm test` | Tests unitaires (Vitest) |
| `npm run build` | Vérification TypeScript puis construction dans `dist/` |
| `npm run preview` | Servir `dist/` pour tester la version construite |

## Déploiement

Automatique : chaque push sur `main` lance les tests, construit et publie sur GitHub Pages (`.github/workflows/deploy.yml`). Suivre la publication avec `gh run list -R gharel/teatime`, puis vérifier le site en ligne.

## Façon de travailler

1. **Lire avant d’écrire** : `README.md` et les fichiers touchés.
2. **Petits changements ciblés**, un sujet par commit ; garder `npm run build` et `npm test` verts, ajouter un test pour toute logique modifiée dans `src/lib/`.
3. **Ne pas toucher** aux contenus pédagogiques (`src/data/`) ni au moteur d’IA sans demande explicite.
4. **Rendre compte honnêtement** : ce qui a changé, ce qui a été vérifié, ce qui ne l’a pas été.

## Règles

- **Français partout** : commentaires, textes affichés, messages de commit au format Conventional Commits (`fix(lecon): …`, `feat(emma): …`, `style(interface): …`). Typographie soignée : apostrophe ’, guillemets « », espace avant `: ; ! ?` ; écrire des espaces ordinaires, `src/lib/typographie.ts` les rend insécables à l’affichage (texte et attributs `aria-label`, `title`, `placeholder`, depuis le 2 décembre 2026), sans toucher l’anglais.
- **Socle commun des applis perso** (décidé le 1er décembre 2026) : `src/socle-shadcn.css` est une copie du maître `perso/socle/socle-shadcn.css`. **Ne pas le modifier ici** : le changer dans `perso`, puis le recopier dans chaque appli. shadcn/ui en CSS pur (classes `ui-*`), police Inter, contrôles de 36 px (44 px au doigt), rayons 8 px (contrôles), 14 px (cartes) et 12 px (pastilles). Tea Time ne pose que sa couleur de marque, vert thé (`--marque`, `--marque-sombre`), et ses couleurs de données (niveaux CECRL, or, corail). Liste des corrections : `perso/docs/harmonisation-shadcn.md`.
- **Une seule couleur de marque** : pas de deuxième couleur dominante, pas de couleur en dur hors des jetons de `:root` ; boutons plats, sans relief.
- **Pilules** : rayon égal à la moitié d’une ligne (12 px pour une pastille), **jamais 999px** ; elles doivent rester propres sur deux lignes à 360 px.
- **Pas d’emoji** : icônes Lucide (`src/components/Icon.tsx`), décoratives (`aria-hidden`).
- **Thème** : clé commune aux applis perso `skazy-outils:theme` (`"light"`, `"dark"`, ou absente pour suivre le système), `darkreader-lock` ; jamais dans `teatime-english:v1`.
- **Données** : `localStorage`, clé `teatime-english:v1` ; export et import JSON.
- **Accessibilité** : WCAG 2.2 AA, navigation au clavier, focus visible, `prefers-reduced-motion` respecté.

## Vérification

- Interface : 360, 390 (WebKit, comme Brave sur iPhone) et 1440 px, clair et sombre ; aucune erreur dans la console, aucun débordement horizontal.
- L’utilisateur teste sur iPhone avec Brave : vérifier aussi en WebKit.

## Git

- Branche `main`, dépôt `gharel/teatime`.
- Ne pas committer `node_modules/`, `dist/`, `.cert/` ni identifiants.
- Pas de `push --force`, de `--no-verify` ni de réécriture d’historique sans demande explicite.
