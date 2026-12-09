import Phaser from 'phaser';

/**
 * Plaque le monde 2D (vu de dessus, dessiné normalement par Phaser) sur un plan horizontal de la scène 3D :
 * pour chaque pixel de l'écran, on retrouve le point du plan visé par la caméra 3D et on y lit le monde 2D.
 */
const FRAG = `
precision highp float;
uniform sampler2D uMainSampler;
uniform mat4 uInv;
uniform float uPlaneY;
uniform vec4 uWin;   // x0, z0, largeur, hauteur de la fenêtre 2D, en coordonnées de la pièce
uniform float uFlip;
varying vec2 outTexCoord;
void main() {
  vec2 ndc = vec2(outTexCoord.x * 2.0 - 1.0, outTexCoord.y * 2.0 - 1.0);
  vec4 n = uInv * vec4(ndc, -1.0, 1.0); n /= n.w;
  vec4 f = uInv * vec4(ndc, 1.0, 1.0); f /= f.w;
  float t = (uPlaneY - n.y) / (f.y - n.y);
  vec3 P = n.xyz + t * (f.xyz - n.xyz);
  vec2 uv = vec2((P.x - uWin.x) / uWin.z, (P.z - uWin.y) / uWin.w);
  if (t < 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0); return; }
  if (uFlip > 0.5) uv.y = 1.0 - uv.y;
  gl_FragColor = texture2D(uMainSampler, uv);
}`;

export class WarpFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  inv = new Float32Array(16); planeY = 50; win = [0, 0, 1, 1]; flip = 0;
  constructor(game: Phaser.Game) { super({ game, name: 'Warp', fragShader: FRAG }); }
  onDraw(target: Phaser.Renderer.WebGL.RenderTarget) {
    this.set1f('uPlaneY', this.planeY); this.set1f('uFlip', this.flip);
    this.set4f('uWin', this.win[0], this.win[1], this.win[2], this.win[3]);
    this.setMatrix4fv('uInv', false, this.inv);
    this.bindAndDraw(target);
  }
}
