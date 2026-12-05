import Phaser from 'phaser';
import { T, C, BODY } from '../config';
import { CHAPTERS, chapterLevels, chapterOpen, levelOpen, starsTotal, CAMPAIGN, partStars, partOpen, partLevels, prevPart, PART_NEED, PART_SIZE } from '../data/campaign';
import type { Level } from '../data/levels';
import { responsiveMenu, view } from '../view';
import { save, persist } from '../save';
import { sfx } from '../audio';
import { music } from '../music';
import { Painter } from '../pixel/painter';
import { text, starfield, fadeIn } from '../ui';

const MAX = CAMPAIGN.length * 3;
const lift = (c: number, k: number) => Phaser.Display.Color.IntegerToColor(c).lighten(k).color;

/** Texte « moderne » : police ronde, sans contour. */
function tx(s: Phaser.Scene, x: number, y: number, str: string, size: number, color: string, o: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return text(s, x, y, str, size, color, { fontFamily: BODY, fontStyle: '900', stroke: undefined, strokeThickness: 0, ...o });
}
/** Petite étiquette en capitales espacées. */
function cap(s: Phaser.Scene, x: number, y: number, str: string, color = '#8f88c2', size = 11) {
  return tx(s, x, y, str.toUpperCase(), size, color).setLetterSpacing(2);
}

/** Bouton retour rond, discret. */
function backBtn(s: Phaser.Scene, x: number, y: number, go: () => void) {
  const c = s.add.container(x, y), p = new Painter(s.add.graphics());
  p.circle(0, 0, 22, 0xffffff, 0.08);
  c.add([p.g, tx(s, -1, -2, '‹', 30, T.white)]);
  c.setSize(48, 48).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.92));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); sfx.unlock(); sfx.play('click'); go(); });
  return c;
}

/** Bouton pilule principal ; renvoie un setter (libellé, actif). */
function cta(s: Phaser.Scene, x: number, y: number, w: number, h: number, onTap: () => void) {
  const c = s.add.container(x, y), g = s.add.graphics(), p = new Painter(g);
  const t = tx(s, 0, 0, '', 18, '#1a1530');
  let on = true;
  c.add([g, t]);
  const set = (label: string, active: boolean) => {
    on = active; g.clear();
    if (active) { p.rrect(-w / 2, -h / 2 + 4, w, h, h / 2, 0xc99a2e); p.rrect(-w / 2, -h / 2, w, h, h / 2, C.gold); }
    else p.rrect(-w / 2, -h / 2, w, h, h / 2, 0xffffff, 0.06);
    t.setText(label).setColor(active ? '#1a1530' : '#8f88c2').setFontSize(active ? 18 : 14);
  };
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => on && s.tweens.add({ targets: c, scale: 0.95, duration: 60 }));
  c.on('pointerout', () => s.tweens.add({ targets: c, scale: 1, duration: 90 }));
  c.on('pointerup', () => { s.tweens.add({ targets: c, scale: 1, duration: 90 }); if (on) { sfx.unlock(); sfx.play('click'); onTap(); } });
  return { c, set };
}

/** Choix du chapitre : carrousel horizontal, un chapitre au centre, un seul bouton. */
export class ChaptersScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Chapters'); }

  create() {
    responsiveMenu(this); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1, MX = (v.x0 + v.x1) / 2;
    const back = () => this.scene.start('Menu');
    backBtn(this, L + 22, Y0 + 34, back);
    const ttl = tx(this, L + 58, Y0 + 34, 'Campagne', 24, T.white).setOrigin(0, 0.5).setInteractive();
    let taps = 0, last = 0;  // mode test caché : 5 tapes rapides sur le titre
    ttl.on('pointerdown', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now;
      if (taps >= 5) { save.all = !save.all; persist(); this.scene.restart(); }
    });
    const tot = tx(this, R, Y0 + 34, `${starsTotal(save.stars)} / ${MAX}`, 17, T.gold).setOrigin(1, 0.5);
    this.add.image(R - tot.width - 16, Y0 + 34, 'star').setScale(0.45);

    const stats = CHAPTERS.map(ch => {
      const lv = chapterLevels(ch.id);
      return { open: chapterOpen(ch.id, save.stars), got: lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0), done: lv.filter(l => save.done[l.id]).length };
    });
    let curI = stats.findIndex(s => s.open && s.done < 10);
    if (curI < 0) curI = Math.max(0, stats.map(s => s.open).lastIndexOf(true));

    // Cartes
    const n = CHAPTERS.length, ch0 = Y0 + 72, cb = B - 104, chh = Math.min(380, cb - ch0), cw = Math.min(300, chh * 0.8), sp = cw + 36, cy = ch0 + chh / 2;
    const cards = CHAPTERS.map((ch, i) => {
      const { open, got, done } = stats[i], c = this.add.container(MX, cy), hw = cw / 2, hh = chh / 2;
      const col = open ? ch.color : 0x2a2648, top = chh * 0.5, p = new Painter(this.add.graphics());
      p.rrect(-hw, -hh + 12, cw, chh, 24, 0x000000, 0.35);
      p.rrect(-hw, -hh, cw, chh, 24, col);
      p.ellipse(0, -hh + top * 0.55, cw * 0.36, top * 0.36, 0xffffff, 0.1);
      p.rrect(-hw, -hh + top, cw, chh - top, 24, 0x141127);
      p.rect(-hw, -hh + top, cw, 24, 0x141127);
      c.add(p.g);
      const key = open ? ch.icon : 'lock', src = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
      const ic = this.add.image(0, -hh + top * 0.55, key).setScale(Math.min(6, cw * 0.42 / Math.max(src.width, src.height), top * 0.62 / Math.max(src.width, src.height))).setAlpha(open ? 1 : 0.45);
      c.add(ic);
      if (open) this.tweens.add({ targets: ic, y: ic.y - 6, duration: 1100 + i * 80, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (done >= 10) {
        const k = new Painter(this.add.graphics()); k.circle(hw - 24, -hh + 24, 13, 0x3fcf74);
        c.add([k.g, tx(this, hw - 24, -hh + 24, '✓', 15, T.white)]);
      }
      const bx = -hw + 22, by = -hh + top + 26;
      c.add(cap(this, bx, by, `Chapitre ${ch.id}`).setOrigin(0, 0.5));
      c.add(tx(this, bx, by + 28, ch.name, 26, open ? T.white : '#6b6596').setOrigin(0, 0.5));
      c.add(tx(this, bx, by + 56, open ? ch.sub : `${PART_NEED} ★ en partie 2 du chapitre ${ch.id - 1}`, 13, '#8f88c2', { fontStyle: '800', wordWrap: { width: cw - 44 }, align: 'left' }).setOrigin(0, 0));
      const pb = hh - 30, f = open ? done / 10 : Math.min(1, partStars(ch.id - 1, 2) / PART_NEED), q = new Painter(this.add.graphics());
      q.rrect(bx, pb, cw - 44, 6, 3, 0xffffff, 0.08);
      if (f > 0) q.rrect(bx, pb, Math.max(6, (cw - 44) * f), 6, 3, open ? (done >= 10 ? 0x3fcf74 : lift(ch.color, 14)) : 0x6b5fb0);
      c.add(q.g);
      if (open) {
        c.add(this.add.image(bx + 7, pb - 16, 'star').setScale(0.38));
        c.add(tx(this, bx + 20, pb - 16, `${got} / 30`, 14, T.gold).setOrigin(0, 0.5));
        c.add(tx(this, hw - 22, pb - 16, `${done} / 10 niveaux`, 13, '#8f88c2', { fontStyle: '800' }).setOrigin(1, 0.5));
      } else c.add(tx(this, bx, pb - 16, `${partStars(ch.id - 1, 2)} / ${PART_NEED} ★`, 13, '#8f88c2').setOrigin(0, 0.5));
      return c;
    });

    // Points de pagination + bouton unique
    const dots = this.add.graphics(), dp = new Painter(dots), dy = B - 86;
    const btn = cta(this, MX, B - 44, 240, 52, () => open(sel));
    let pos = curI, sel = curI;
    const open = (i: number) => { if (stats[i].open) this.scene.start('Map', { ch: CHAPTERS[i].id }); };
    const layout = () => {
      cards.forEach((c, i) => {
        const d = i - pos, a = Math.min(1, Math.abs(d));
        c.x = MX + d * sp; c.setScale(1 - a * 0.14); c.setAlpha(1 - a * 0.5).setDepth(10 - Math.abs(d));
      });
    };
    const refresh = () => {
      dots.clear();
      CHAPTERS.forEach((_, i) => { const x = MX + (i - (n - 1) / 2) * 16; i === sel ? dp.rrect(x - 9, dy - 3, 18, 6, 3, C.gold) : dp.circle(x, dy, 3, 0xffffff, 0.25); });
      const s = stats[sel];
      btn.set(s.open ? (sel === curI && s.done ? 'CONTINUER' : s.done >= 10 ? 'REJOUER' : 'JOUER') : `Verrouillé · ${partStars(sel, 2)}/${PART_NEED} ★ au chap. ${sel}`, s.open);
    };
    const prox = { p: pos };
    const snap = (i: number) => {
      sel = Phaser.Math.Clamp(i, 0, n - 1); refresh();
      this.tweens.killTweensOf(prox); prox.p = pos;
      this.tweens.add({ targets: prox, p: sel, duration: 280, ease: 'Cubic.out', onUpdate: () => { pos = prox.p; layout(); } });
    };
    layout(); refresh();

    // Glisser / toucher
    let drag = false, sx = 0, p0 = 0, moved = false;
    this.input.on('pointerdown', (pt: Phaser.Input.Pointer) => {
      if (Math.abs(pt.worldY - cy) > chh / 2) return;
      drag = true; moved = false; sx = pt.worldX; p0 = pos; this.tweens.killTweensOf(prox);
    });
    this.input.on('pointermove', (pt: Phaser.Input.Pointer) => {
      if (!drag) return;
      const dx = pt.worldX - sx; if (Math.abs(dx) > 8) moved = true;
      pos = Phaser.Math.Clamp(p0 - dx / sp, -0.35, n - 0.65); layout();
    });
    this.input.on('pointerup', (pt: Phaser.Input.Pointer) => {
      if (!drag) return; drag = false;
      if (moved) { const vx = pt.velocity.x; snap(Math.round(pos - (Math.abs(vx) > 6 ? Math.sign(vx) * 0.4 : 0))); return; }
      const i = Math.round(pos + (pt.worldX - MX) / sp);
      if (i === sel) { sfx.unlock(); sfx.play('click'); open(i); } else if (i >= 0 && i < n) { sfx.play('click'); snap(i); }
    });
    const k = this.input.keyboard;
    k?.on('keydown-LEFT', () => snap(sel - 1));
    k?.on('keydown-RIGHT', () => snap(sel + 1));
    k?.once('keydown-ENTER', () => open(sel));
    k?.once('keydown-ESC', back);
    cards.forEach((c, i) => { c.setAlpha(0); this.tweens.add({ targets: c, alpha: 1 - Math.min(1, Math.abs(i - pos)) * 0.5, duration: 300, delay: 60 + Math.abs(i - curI) * 70 }); });
  }
}

/** Carte d'un chapitre : frise de 10 niveaux + fiche du niveau choisi. */
export class MapScene extends Phaser.Scene {
  landscapeReady = true;
  constructor() { super('Map'); }

  create(data: { ch: number }) {
    const ch = CHAPTERS[(data.ch || 1) - 1], lv = chapterLevels(ch.id);
    responsiveMenu(this, data); fadeIn(this); starfield(this); music.play('campagne');
    const v = view(this), L = v.x0 + 24, R = v.x1 - 24, Y0 = v.y0, B = v.y1, MX = (v.x0 + v.x1) / 2;
    const back = () => this.scene.start('Chapters');
    backBtn(this, L + 22, Y0 + 34, back);
    cap(this, L + 58, Y0 + 22, `Chapitre ${ch.id}`).setOrigin(0, 0.5);
    tx(this, L + 58, Y0 + 44, ch.name, 22, T.white).setOrigin(0, 0.5);
    const got = lv.reduce((a, l) => a + (save.stars[l.id] || 0), 0);
    const tot = tx(this, R, Y0 + 34, `${got} / ${lv.length * 3}`, 17, T.gold).setOrigin(1, 0.5);
    this.add.image(R - tot.width - 16, Y0 + 34, 'star').setScale(0.45);

    // Frise : 10 nœuds, une porte entre les deux parties
    const gate = 76, x0 = L + 50, step = (R - L - 100 - gate) / 9, ly = Y0 + 70 + (B - 140 - Y0 - 70) / 2 + 6;
    const nx = (i: number) => x0 + i * step + (i >= PART_SIZE ? gate : 0);
    const line = new Painter(this.add.graphics());
    for (let i = 0; i < lv.length - 1; i++) {
      const doneSeg = !!save.done[lv[i].id] && i !== PART_SIZE - 1;
      line.rrect(nx(i), ly - 2, nx(i + 1) - nx(i), 4, 2, doneSeg ? lift(ch.color, 10) : 0xffffff, doneSeg ? 1 : 0.1);
    }
    // Libellés de partie
    [1, 2].forEach(part => {
      const a = nx((part - 1) * PART_SIZE), b = nx(part * PART_SIZE - 1), ps = partStars(ch.id, part), op = partOpen(ch.id, part);
      cap(this, (a + b) / 2, ly - 72, `Partie ${part}  ·  ${ps} / ${PART_SIZE * 3} ★`, op ? '#8f88c2' : '#55507a');
    });
    // Porte
    const p2 = partOpen(ch.id, 2), gx = (nx(PART_SIZE - 1) + nx(PART_SIZE)) / 2, gp = new Painter(this.add.graphics());
    gp.rrect(gx - 26, ly - 15, 52, 30, 15, p2 ? 0x1f3a2c : 0x221d40);
    if (p2) tx(this, gx, ly, '✓', 15, T.green);
    else { this.add.image(gx - 10, ly, 'lock').setScale(0.5); tx(this, gx + 10, ly, `${PART_NEED}`, 13, T.gold); }

    // Fiche du niveau choisi
    const pw = Math.min(680, R - L), ph = 104, py = B - 18 - ph / 2;
    const fp = new Painter(this.add.graphics());
    fp.rrect(MX - pw / 2, py - ph / 2, pw, ph, 22, 0xffffff, 0.06);
    const fx = MX - pw / 2 + 28;
    const fCap = cap(this, fx, py - 30, '').setOrigin(0, 0.5);
    const fName = tx(this, fx, py - 4, '', 24, T.white).setOrigin(0, 0.5);
    const fStars = [0, 1, 2].map(j => this.add.image(fx + 10 + j * 26, py + 30, 'star').setScale(0.42));
    const fInfo = tx(this, fx, py + 30, '', 13, '#8f88c2', { fontStyle: '800' }).setOrigin(0, 0.5);
    let sel: Level | null = null;
    const btn = cta(this, MX + pw / 2 - 28 - 95, py, 190, 52, () => sel && this.scene.start('Brief', { id: sel.id }));

    let current: Level | null = null;
    const ring = new Painter(this.add.graphics().setDepth(2));
    const nodes: { L: Level; x: number; r: number }[] = [];
    lv.forEach((Lv, i) => {
      const lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], boss = Lv.num === 10 || Lv.num === PART_SIZE * 2;
      const isCur = lo && !dn && !current; if (isCur) current = Lv;
      const x = nx(i), r = Math.min(boss ? 36 : 29, step * (boss ? 0.42 : 0.36)), c = this.add.container(x, ly).setDepth(3), p = new Painter(this.add.graphics());
      if (isCur) { const h = this.add.circle(x, ly, r + 8, C.gold, 0.25).setDepth(1); this.tweens.add({ targets: h, scale: 1.3, alpha: 0, duration: 1100, repeat: -1 }); }
      p.circle(0, 0, r, !lo ? 0x17142c : isCur ? C.gold : dn ? (boss ? 0xd0142f : ch.color) : 0x2a2350);
      if (lo && !dn && !isCur) p.ring(0, 0, r, 2, 0xffffff, 0.25);
      c.add(p.g);
      if (lo) c.add(tx(this, 0, 1, boss ? '★' : String(Lv.num), boss ? 26 : 21, isCur ? '#1a1530' : T.white));
      else c.add(this.add.image(0, 0, 'lock').setScale(0.55).setAlpha(0.5));
      if (boss) c.add(this.add.image(0, -r - 6, 'crown').setAlpha(lo ? 1 : 0.4));
      if (lo && (dn || (save.stars[Lv.id] || 0))) {
        const st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0;
        [0, 1, 2].forEach(j => c.add(this.add.image((j - 1) * 17, r + 18, (bits ? bits & (1 << j) : j < st) ? 'star' : 'star_off').setScale(0.34)));
      }
      c.setSize(Math.max(step, r * 2 + 10), r * 2 + 40).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => { sfx.unlock(); sfx.play('click'); if (sel === Lv && lo) this.scene.start('Brief', { id: Lv.id }); else select(Lv); });
      c.setScale(0); this.tweens.add({ targets: c, scale: 1, duration: 260, delay: 80 + i * 40, ease: 'Back.out' });
      nodes.push({ L: Lv, x, r });
    });

    const select = (Lv: Level) => {
      sel = Lv;
      const nd = nodes.find(n => n.L === Lv)!, lo = levelOpen(Lv, save.stars), dn = !!save.done[Lv.id], part = Lv.num! <= PART_SIZE ? 1 : 2;
      ring.clear(); ring.ring(nd.x, ly, nd.r + 6, 3, 0xffffff, 0.85);
      const boss = /^BOSS/.test(Lv.name);
      fCap.setText(`NIVEAU ${Lv.num}  ·  PARTIE ${part}${boss ? '  ·  BOSS' : ''}`).setColor(boss ? T.rose : '#8f88c2');
      fName.setText(Lv.name.replace(/^BOSS( FINAL)? · /, ''));
      const st = save.stars[Lv.id] || 0, bits = save.sbits[Lv.id] || 0;
      fStars.forEach((im, j) => { const on = bits ? !!(bits & (1 << j)) : j < st; im.setTexture(on ? 'star' : 'star_off').setAlpha(on ? 1 : 0.4).setVisible(lo); });
      if (!lo) {
        const pp = prevPart(ch.id, part);
        fInfo.setText(!partOpen(ch.id, part) && pp ? `${PART_NEED} ★ en partie ${pp[1]}${pp[0] !== ch.id ? ` du chapitre ${pp[0]}` : ''} pour débloquer` : 'Termine le niveau précédent').setVisible(true);
      } else fInfo.setVisible(false);
      btn.set(!lo ? 'Verrouillé' : dn ? 'REJOUER' : 'JOUER ▶', lo);
    };
    select(current ?? lv[0]);

    const k = this.input.keyboard;
    k?.on('keydown-LEFT', () => { const i = lv.indexOf(sel!); if (i > 0) select(lv[i - 1]); });
    k?.on('keydown-RIGHT', () => { const i = lv.indexOf(sel!); if (i < lv.length - 1) select(lv[i + 1]); });
    k?.once('keydown-ENTER', () => sel && levelOpen(sel, save.stars) && this.scene.start('Brief', { id: sel.id }));
    k?.once('keydown-ESC', back);
  }
}
