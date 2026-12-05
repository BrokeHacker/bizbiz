"""Fabrique les cartes de lumière des niveaux avec pixelcore.

  1. npm run build && npx vite preview --port 4173      (le jeu doit tourner)
  2. python3 tools/light/capture.py c1_1 c1_2 …          (décor de chaque niveau → tools/light/work/)
  3. python3 tools/light/build.py c1_1 c1_2 …            (cartes → public/light/, liste → src/data/lightmaps.ts)

Pour chaque pièce : le décor est réduit d'un facteur K, pixelcore l'éclaire (tools/light/page), puis on compare
l'image éclairée au décor nu : « mul » assombrit (la nuit, les ombres), « add » ajoute la lumière des lampes.
K = 4 suffit pour une lumière (douce par nature) et reste rapide même sans carte graphique ; K = 2 sur une machine
avec GPU donne des ombres plus fines.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
WORK, JOBS = os.path.join(HERE, 'work'), os.path.join(HERE, 'work', 'jobs')
OUT = os.path.join(ROOT, 'public', 'light'); TS = os.path.join(ROOT, 'src', 'data', 'lightmaps.ts')
K = int(os.environ.get('LIGHT_K', 4)); PORT = os.environ.get('PX_PORT', '8741')
FLOOR = 0.4          # le plus sombre possible dans l'ombre : le sol reste lisible
STEP = 12            # paliers de lumière (rendu pixel plutôt qu'un dégradé lisse)

SCENES = json.loads(subprocess.check_output(['node', '-e', "import('./scenes.mjs').then(m=>console.log(JSON.stringify(m.SCENES)))"], cwd=HERE))

def person_solids(p):
  if p['furn'] == 'bed': return [[p['x'] - 128, p['y'] - 64, 256, 128]]
  if p['furn'] == 'couch': return [[p['x'] - 132, p['y'] - 60, 264, 120]]
  return []

RW = 600 + 40  # pièce + mur (GAP de rooms.ts)
_BR = [{'x': 110, 'y': 560, 'color': 0x5fb8ff, 'intensity': 1.1, 'radius': 190, 'e': 170, 'er': 26},
       {'x': 2 * RW + 490, 'y': 560, 'color': 0xff6f91, 'intensity': 1.1, 'radius': 190, 'e': 170, 'er': 26},
       {'x': RW + 300, 'y': 540, 'color': 0xffc94a, 'intensity': 1.6, 'radius': 260, 'soft': True},
       {'x': RW + 150, 'y': 470, 'color': 0xffc94a, 'intensity': 1.2, 'radius': 200, 'e': 230, 'er': 9},
       {'x': RW + 450, 'y': 470, 'color': 0xffc94a, 'intensity': 1.2, 'radius': 200, 'e': 230, 'er': 9}]
EXTRA = {'brawl_festin': _BR, 'brawl_roi': _BR}

def inside(x, y, b): return b[0] <= x < b[0] + b[2] and b[1] <= y < b[1] + b[3]

def job_for(info, i):
  r = info['rooms'][i]; ox, oy = r['x0'], r['y0']
  pre = SCENES.get(r['scene']) or SCENES['room']
  ppl = [{**p, 'x': p['x'] - ox, 'y': p['y'] - oy} for p in info['people'] if 0 <= p['x'] - ox < 600 and 0 <= p['y'] - oy < 960]
  beds = [b for p in ppl for b in person_solids(p)]
  covered = lambda x, y: any(inside(x, y, b) for b in beds)       # un lit posé sur une lampe la cache
  emit = [e for e in pre['emit'] if not covered(*(e['rect'][:2] if 'rect' in e else (e['x'], e['y'])))]
  lights = [l for l in pre['lights'] if l.get('soft') or not covered(l['x'], l['y'])]
  # Bzzrawl! : meubles qui bloquent (ombres), lueur de chaque nid aux couleurs de l'équipe, halo doré du lit du Roi.
  blocks = [[b['x'] - ox, b['y'] - oy, b['w'], b['h']] for b in info.get('blocks', []) if 0 <= b['x'] - ox < 600 and 0 <= b['y'] - oy < 960]
  for l in EXTRA.get(info['id'], []):
    x, y = l['x'] - ox, l['y'] - oy
    if 0 <= x < 600 and 0 <= y < 960:
      lights.append({**l, 'x': x, 'y': y})
      if l.get('e'): emit.append({'x': x, 'y': y, 'r': l['er'], 'e': l['e']})
  return {'K': K, 'solids': pre['solids'] + beds + blocks, 'emit': emit, 'lights': lights, 'window': pre.get('window')}

def maps(final, albedo):
  f = np.asarray(Image.open(final).convert('RGB')).astype(float) / 255
  a = np.asarray(Image.open(albedo).convert('RGB')).astype(float) / 255
  L = np.clip((f + 0.03) / (a + 0.03), 0, 2.5) / 2.5
  L = np.stack([np.asarray(Image.fromarray((L[..., c] * 255).astype('uint8')).filter(ImageFilter.MedianFilter(3))).astype(float) / 255 * 2.5 for c in range(3)], 2)
  mul = FLOOR + (1 - FLOOR) * np.clip(L, 0, 1)
  add = np.clip(f - a, 0, 1) * 0.8
  def up(x):
    q = np.asarray(Image.fromarray((x * 255).astype('uint8')).resize((600, 960), Image.BILINEAR)).astype(float)
    return Image.fromarray(np.clip(np.round(q / STEP) * STEP, 0, 255).astype('uint8'))
  return up(mul), up(add)

def main(ids):
  os.makedirs(JOBS, exist_ok=True); os.makedirs(OUT, exist_ok=True)
  done = json.load(open(os.path.join(WORK, 'done.json'))) if os.path.exists(os.path.join(WORK, 'done.json')) else {}
  for lid in ids:
    info = json.load(open(os.path.join(WORK, f'{lid}.json')))
    if info['day']: print(lid, 'jour : pas de carte'); continue
    src = Image.open(os.path.join(WORK, f'{lid}.png')).convert('RGB')
    pad = info['pad'] if info['plan'] else 0
    for i, r in enumerate(info['rooms']):
      name = f'{lid}_{i}'
      crop = src.crop((r['x0'] + pad, r['y0'] + pad, r['x0'] + pad + 600, r['y0'] + pad + 960))
      crop.resize((600 // K, 960 // K), Image.BOX).save(os.path.join(JOBS, f'{name}.png'))
      json.dump(job_for(info, i), open(os.path.join(JOBS, f'{name}.json'), 'w'))
      shot = os.path.join(JOBS, f'{name}_lit.png')
      subprocess.run(['node', 'pixelcore/scripts/shot.mjs', f'light/page/index.html?job={name}', '--out', shot, '--view', 'final,albedo', '--timeout', '300000'],
                     cwd=os.path.dirname(HERE), env={**os.environ, 'PX_PORT': PORT}, check=True, stdout=subprocess.DEVNULL)
      m, a = maps(shot, shot.replace('.png', '_albedo.png'))
      m.save(os.path.join(OUT, f'{name}_m.png'), optimize=True); a.save(os.path.join(OUT, f'{name}_a.png'), optimize=True)
      print(name, r['scene'], 'ok')
    done[lid] = len(info['rooms'])
  json.dump(done, open(os.path.join(WORK, 'done.json'), 'w'), indent=1)
  with open(TS, 'w') as fh:
    fh.write('// Généré par tools/light/build.py — ne pas modifier à la main.\n')
    fh.write('/** Niveaux qui ont un éclairage calculé (pixelcore) : id → nombre de pièces. Cartes dans public/light/. */\n')
    fh.write('export const LIGHTMAPS: Record<string, number> = ' + json.dumps(dict(sorted(done.items()))).replace('"', "'").replace("':", "':").replace(', ', ', ') + ';\n')
  import base64, glob
  with open(os.path.join(ROOT, 'src', 'data', 'lightmapsData.ts'), 'w') as fd:
    fd.write('// Généré par tools/light/build.py : cartes de lumière en base64 (secours si light/*.png ne charge pas).\n')
    fd.write('const D: Record<string, string> = {\n')
    for f in sorted(glob.glob(os.path.join(OUT, '*.png'))):
      fd.write("  '%s': '%s',\n" % (os.path.basename(f)[:-4], base64.b64encode(open(f, 'rb').read()).decode()))
    fd.write('};\nexport default D;\n')

if __name__ == '__main__': main(sys.argv[1:])
