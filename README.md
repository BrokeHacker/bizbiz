# Bizzbizz

Tu es un moustique. Ils veulent dormir. Pas question.

Jeu de navigateur en pixel art (Phaser 3 + TypeScript + Vite), pensé pour mobile (portrait) et jouable sur ordinateur.

## Lancer le jeu en local

Prérequis : [Node.js](https://nodejs.org) 18 ou plus.

```bash
npm install
npm run dev
```

Ouvre l'adresse affichée (http://localhost:5173). Pour tester sur ton téléphone sur le même wifi : `npm run dev -- --host`, puis ouvre l'adresse « Network » sur le téléphone.

## Construire la version en ligne

```bash
npm run build     # vérifie les types puis génère le dossier dist/
npm run preview   # sert dist/ en local pour vérifier
```

## Mettre en ligne

Le dépôt est prêt pour **Netlify** (`netlify.toml`) et **Vercel** (`vercel.json`) :

1. Sur netlify.com (ou vercel.com), « Add new site » → « Import from GitHub » → choisis le dépôt `bizzbizz`.
2. Les réglages sont détectés automatiquement (build : `npm run build`, dossier : `dist`).
3. Chaque `git push` redéploie le jeu.

## Commandes

| Action | Tactile | Ordinateur |
|---|---|---|
| Voler | glisser le doigt | souris |
| Piquer | bouton PIQUER | Espace, clic droit ou bouton |
| Menu | maison en haut à droite | Échap |

## Organisation du code

```
src/
  main.ts              démarrage (police, config Phaser)
  config.ts            résolution, palette
  data/levels.ts       objets lancés, niveaux, répliques   ← l'équilibrage se fait ici
  game/world.ts        simulation pure (aucun rendu)
  game/render.ts       dessin du monde et du HUD
  game/backgrounds.ts  décors
  pixel/painter.ts     dessin de formes sur la grille pixel
  pixel/sprites.ts     sprites en texte → textures
  scenes/              Menu, Brief, Game, End
  audio.ts             sons synthétisés (WebAudio, aucun fichier)
  save.ts              sauvegarde locale (étoiles, record, son)
```

Pour ajouter une nuit : ajoute une entrée dans `LEVELS` (`src/data/levels.ts`) et, si besoin, un décor dans `backgrounds.ts`.
