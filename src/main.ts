import { enableHiRes, sharpTexts } from './hires';
sharpTexts();
import Phaser from 'phaser';
import { lockOrientation, setBase, forceLandscape } from './orient';
import { save, restoreNative } from './save';
import './fonts/bzzpx.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import { W, H } from './config';
import { makeTextures } from './pixel/sprites';
import { makeSkinTextures, item } from './cosmetics';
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
import { AuthScene } from './scenes/AuthScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ProfileScene } from './scenes/ProfileScene';
import { OnlineScene } from './scenes/OnlineScene';
import { initAccount } from './net/account';
import { CAMPAIGN } from './data/campaign';
import { LEVELS } from './data/levels';
import { ChaptersScene, MapScene } from './scenes/MapScene';

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    makeTextures(this); makeBoosterTextures(this); makeBoosterTokens(this); makeSkinTextures(this);
    document.getElementById('loading')?.remove();
    this.scene.start('Landing');
  }
}

async function start() {
  await restoreNative();
  // Reprend la session du joueur (sans bloquer plus d'1,5 s si le réseau traîne).
  await Promise.race([initAccount(), new Promise(r => setTimeout(r, 1500))]);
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
    scene: [BootScene, LandingScene, MenuScene, ChampionsScene, BriefScene, GameScene, EndScene, DexScene, ChaptersScene, MapScene, ShopScene, ContinueScene, PauseScene, WheelScene, LivesScene, PassScene, AuthScene, ProfileScene, OnlineScene, SettingsScene],
  });
  // Paysage partout (façon Brawl Stars). Écran tenu en portrait : le jeu s'affiche déjà tourné.
  enableHiRes(game);
  lockOrientation('landscape');
  setBase(game, true);
  forceLandscape(game);
  (window as any).__game = game; (window as any).__save = save; (window as any).__item = item; (window as any).__camp = CAMPAIGN; (window as any).__lv = LEVELS; // pratique pour déboguer depuis la console
}

start();
