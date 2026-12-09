import { playEvolution } from './evolutionFx';
import { enableHiRes, sharpTexts } from './hires';
sharpTexts();
import Phaser from 'phaser';
import { lockOrientation, setBase, forceLandscape } from './orient';
import { save, persist, restoreNative } from './save';
import './fonts/bzzpx.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import { W, H } from './config';
import { makeTextures } from './pixel/sprites';
import { makeSkinTextures, item, grant, owned } from './cosmetics';
import { PassScene } from './scenes/PassScene';
import { makeBoosterTextures, makeBoosterTokens } from './boosters';
import { ShopScene, ContinueScene, PauseScene, WheelScene, LivesScene } from './scenes/ShopScene';
import { MenuScene } from './scenes/MenuScene';
import { ChampionsScene } from './scenes/ChampionsScene';
import { BriefScene } from './scenes/BriefScene';
import { GameScene } from './scenes/GameScene';
import { EndScene } from './scenes/EndScene';
import { DexScene } from './scenes/DexScene';
import { LandingScene } from './scenes/LandingScene';
import { PrologueScene } from './scenes/PrologueScene';
import { AuthScene } from './scenes/AuthScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ProfileScene } from './scenes/ProfileScene';
import { OnlineScene } from './scenes/OnlineScene';
import { initAccount } from './net/account';
import { CAMPAIGN } from './data/campaign';
import { LEVELS } from './data/levels';
import { ChaptersScene, MapScene } from './scenes/MapScene';
import { SleeperTestScene } from './scenes/SleeperTestScene';

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.image('hd_ninja', 'chars/champs/ninja.png'); this.load.image('hd_ninja4', 'chars/champs/ninja4.png'); this.load.image('hd_ninja4_top', 'chars/champs/ninja4_top.png'); this.load.image('hd_ninja7', 'chars/champs/ninja7.png'); for (const n of ['sleep', 'pain', 'groggy', 'rage']) this.load.image('gerard_' + n, `chars/gerard/${n}.png`); for (const n of ['gb3','gb4','gb5','gb6','gb7','gb8','gb9','gb11','gbE','gTop','gt0','gt1','gt2','gt3','gt4','gi0','gi1','gi2','gi3','gi4','gi5','gi6']) this.load.image(n, `chars/gerard/${n}.png`); this.load.image('hd_ninja7_top', 'chars/champs/ninja7_top.png'); this.load.image('bzzlood', 'chars/bzzlood.png'); this.load.spritesheet('pass_ico', 'ui/pass_icons.png', { frameWidth: 64, frameHeight: 64 }); this.load.image('patrick', 'chars/champs/patrick.png'); this.load.image('bg_landing', 'chars/bg_landing.png'); this.load.image('bg_class', 'chars/classroom_bg.png'); for (let i = 1; i <= 4; i++) this.load.image('pro' + i, `chars/prologue/p${i}.png`); for (let i = 0; i < 9; i++) this.load.image('hd_ninja_top' + i, `chars/champs/ninja_top${i}.png`);
    for (const k of ['head_sleep', 'head_pain', 'head_open', 'head_groggy', 'head_rage', 'blanket', 'pillow', 'hand_fist', 'hand_open', 'arm_up', 'fore_fist', 'fore_open']) this.load.image('mm_' + k, `chars/mamie/${k}.png`);
  }
  create() {
    makeTextures(this); makeBoosterTextures(this); makeBoosterTokens(this); makeSkinTextures(this);
    // TEST : Kage (HD) offert pour pouvoir le choisir — à retirer avant la sortie.
    const kage = item('ninja', 'skin'); if (kage && !owned(kage)) grant(kage);
    // TEST : ouvrir le jeu avec ?kage3 remet Kage au niveau 3 avec de quoi l'améliorer (pour revoir l'animation d'évolution) — à retirer avant la sortie.
    if (new URLSearchParams(location.search).has('kage3')) {
      save.clvl = { ...(save.clvl || {}), ninja: 3 }; save.frags = { ...(save.frags || {}), ninja: Math.max(40, save.frags?.ninja || 0) }; save.gems = Math.max(2000, save.gems || 0); persist();
    }
    document.getElementById('loading')?.remove();
    this.scene.start(new URLSearchParams(location.search).has('mamie') ? 'SleeperTest' : 'Landing');
  }
}

async function start() {
  await restoreNative();
  // Reprend la session du joueur (sans bloquer plus d'1,5 s si le réseau traîne).
  // Le compte se charge en arrière-plan : l'écran d'accueil ne l'attend plus (avant : jusqu'à 1,5 s d'écran vide).
  void initAccount();
  // La police pixel doit être prête avant que Phaser ne dessine du texte.
  try { await Promise.all([document.fonts.load('400 20px "Pixelify Sans"'), document.fonts.load('400 20px "BzzPx"'), document.fonts.load('700 20px "Pixelify Sans"'), document.fonts.load('400 20px "Lilita One"'), document.fonts.load('800 20px "Nunito"'), document.fonts.load('900 20px "Nunito"')]); } catch { /* police de secours */ }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W, height: H,
    backgroundColor: '#0b0d1a',
    pixelArt: true,
    scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 5 },
    scene: [BootScene, LandingScene, PrologueScene, MenuScene, ChampionsScene, BriefScene, GameScene, EndScene, DexScene, ChaptersScene, MapScene, ShopScene, ContinueScene, PauseScene, WheelScene, LivesScene, PassScene, AuthScene, ProfileScene, OnlineScene, SettingsScene, SleeperTestScene],
  });
  // Paysage partout (façon Brawl Stars). Écran tenu en portrait : le jeu s'affiche déjà tourné.
  (window as any).__game = game;
  // Pendant que le joueur regarde l'accueil, on précharge en tâche de fond les modules réseau (écran de compte) pour éviter une pause au passage suivant.
  setTimeout(() => { void import('@supabase/supabase-js').catch(() => {}); void import('@capacitor/core').catch(() => {}); }, 600);
  enableHiRes(game);
  // Accès caché au banc d'essai des sprites : 5 touches rapides dans le coin haut-gauche de l'écran.
  { let n = 0, t0 = 0; document.addEventListener('pointerdown', (p: PointerEvent) => {
    const now = Date.now(); if (p.clientX > 90 || p.clientY > 90) { n = 0; return; }
    if (now - t0 > 2000) n = 0; t0 = n === 0 ? now : t0; if (++n >= 5) { n = 0; game.scene.getScenes(true).forEach(sc => { if (sc.scene.key !== 'SleeperTest') sc.scene.stop(); }); game.scene.start('SleeperTest'); }
  }); }
  lockOrientation('landscape');
  setBase(game, true);
  forceLandscape(game);
  (window as any).__evo = playEvolution; (window as any).__game = game; (window as any).__save = save; (window as any).__item = item; (window as any).__camp = CAMPAIGN; (window as any).__lv = LEVELS; // pratique pour déboguer depuis la console
}

start();
