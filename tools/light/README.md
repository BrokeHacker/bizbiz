# Éclairage des pièces (pixelcore)

Les cartes de lumière de `public/light/` sont calculées par [pixelcore](https://github.com/xikhar/pixelcore)
(MIT, copie du moteur et de ses scripts dans `tools/pixelcore/`). Le jeu les pose par-dessus le décor à la place du
voile de nuit uniforme : `*_m.png` assombrit (nuit, ombres des meubles), `*_a.png` ajoute la lueur des lampes.

Refaire ou ajouter des niveaux (Node ≥ 22, Chrome, Python + Pillow + Playwright) :

```sh
npm run build && npx vite preview --port 4173 &
python3 tools/light/capture.py c1_1 n1 …   # décor de chaque niveau → tools/light/work/
python3 tools/light/build.py c1_1 n1 …     # cartes → public/light/, liste → src/data/lightmaps.ts
```

Lampes, fenêtres et meubles de chaque type de pièce : `tools/light/scenes.mjs`.
`LIGHT_K=2` (au lieu de 4) donne des ombres plus fines sur une machine avec carte graphique.
