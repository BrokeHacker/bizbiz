import Phaser from 'phaser';

/**
 * Affichage haute définition.
 *
 * Phaser dessine le jeu sur une toile de ~600 × 960 unités, que le navigateur agrandit ensuite
 * jusqu'à la taille de l'écran : sur un téléphone, chaque unité devient ~2 pixels réels, d'où
 * un rendu flou ou en gros blocs irréguliers (textes, contours, formes rondes).
 *
 * Ici, la toile garde ses unités pour toute la logique du jeu (positions, toucher, caméras),
 * mais sa mémoire d'image est agrandie au nombre réel de pixels de l'écran (facteur K).
 * On intercepte les appels WebGL qui visent l'écran (viewport, scissor) pour les multiplier
 * par K ; les rendus vers des textures (RenderTexture, cartes) ne sont pas touchés.
 * Désactivable avec ?lowres=1 dans l'adresse.
 */
const MAX_PIXELS = 4_500_000; // garde-fou pour les petits GPU (≈ 1290 × 2796 iPhone Pro Max = 3,6 M)

/**
 * Les textes Phaser sont dessinés sur une petite toile puis agrandis : on les rasterise
 * directement à la densité de l'écran pour qu'ils restent nets.
 */
export function sharpTexts() {
  if (/[?&]lowres=1/.test(location.search)) return;
  const css = Math.min(window.innerWidth / 600, window.innerHeight / 960) || 1;
  const res = Math.min(3, Math.max(1, Math.ceil(css * (window.devicePixelRatio || 1))));
  const proto = Phaser.GameObjects.TextStyle.prototype as unknown as { setStyle: (...a: unknown[]) => unknown; resolution: number };
  const set = proto.setStyle;
  proto.setStyle = function (this: { resolution: number }, ...a: unknown[]) {
    const out = set.apply(this, a);
    if (!this.resolution || this.resolution < res) this.resolution = res;
    return out;
  };
}

export function enableHiRes(game: Phaser.Game) {
  if (/[?&]lowres=1/.test(location.search)) return;
  const apply = () => {
    const r = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    if (!r || !(r as { gl?: WebGLRenderingContext }).gl) return; // rendu Canvas : rien à faire
    const gl = r.gl, canvas = game.canvas;
    let K = 1, screen = true;
    const vp = gl.viewport.bind(gl), sc = gl.scissor.bind(gl), bf = gl.bindFramebuffer.bind(gl);
    // Phaser règle parfois la zone de dessin AVANT de choisir sa cible (écran ou texture) :
    // on garde la dernière demande et on la réapplique à chaque changement de cible.
    const lastV = [0, 0, 1, 1], lastS = [0, 0, 1, 1];
    const setV = () => { const [x, y, w, h] = lastV; if (screen) vp(x * K, y * K, w * K, h * K); else vp(x, y, w, h); };
    const setS = () => { const [x, y, w, h] = lastS; if (screen) sc(x * K, y * K, w * K, h * K); else sc(x, y, w, h); };
    gl.viewport = (x: number, y: number, w: number, h: number) => { lastV[0] = x; lastV[1] = y; lastV[2] = w; lastV[3] = h; setV(); };
    gl.scissor = (x: number, y: number, w: number, h: number) => { lastS[0] = x; lastS[1] = y; lastS[2] = w; lastS[3] = h; setS(); };
    gl.bindFramebuffer = (t: number, fb: WebGLFramebuffer | null) => {
      bf(t, fb);
      if (t !== gl.FRAMEBUFFER) return;
      const now = !fb; if (now !== screen) { screen = now; setV(); setS(); }
    };

    const resize = r.resize.bind(r);
    r.resize = (w: number, h: number) => {
      // pixels réels de l'écran par unité de jeu
      const css = parseFloat(canvas.style.width) || game.scale.displaySize.width || w; // largeur CSS (insensible à la rotation)
      let k = Math.max(1, (css * (window.devicePixelRatio || 1)) / w);
      if (w * h * k * k > MAX_PIXELS) k = Math.sqrt(MAX_PIXELS / (w * h));
      K = Math.max(1, k);
      canvas.width = Math.round(w * K); canvas.height = Math.round(h * K);
      resize(w, h);
      (r as { drawingBufferHeight: number }).drawingBufferHeight = h;  // Phaser raisonne en unités de jeu ; on convertit dans gl.scissor
      gl.scissor(0, 0, w, h);
      return r;
    };
    const resetViewport = r.resetViewport.bind(r);
    r.resetViewport = () => { resetViewport(); (r as { drawingBufferHeight: number }).drawingBufferHeight = r.height; };
    // Phaser (mode EXPAND) remet le canevas en basse résolution à chaque recalcul d'échelle
    // (rotation, barre d'adresse…) sans rappeler resize si la taille de jeu ne change pas :
    // on réapplique la haute définition après chaque recalcul, sinon l'image est zoomée et coupée.
    const sm = game.scale as unknown as { updateScale: () => void };
    const upd = sm.updateScale.bind(sm);
    sm.updateScale = () => { upd(); r.resize(game.scale.width, game.scale.height); };
    window.addEventListener('orientationchange', () => setTimeout(() => game.scale.refresh(), 350));
    r.resize(game.scale.width, game.scale.height);
    // La taille affichée peut arriver un peu après (polices, barre d'adresse) : on recalcule.
    setTimeout(() => r.resize(game.scale.width, game.scale.height), 300);
  };
  if (game.isBooted) apply(); else game.events.once(Phaser.Core.Events.READY, apply);
}
