"""Capture le décor de chaque niveau (sans le voile de nuit) + la place des meubles des dormeurs.
Usage : python3 tools/light/capture.py c1_1 c1_2 …  (le jeu doit tourner sur http://localhost:4173)"""
import asyncio, base64, json, sys, os
from playwright.async_api import async_playwright
OUT = os.path.join(os.path.dirname(__file__), 'work')
async def main(ids):
  async with async_playwright() as p:
    b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 600, 'height': 960}, device_scale_factor=1)
    for id in ids:
      pg = await c.new_page(); await pg.goto('http://localhost:4173/?nolight=1'); await pg.wait_for_timeout(1800)
      await pg.evaluate("(id)=>{const g=window.__game; g.scene.getScenes(true).forEach(s=>s.scene.stop()); g.scene.start('Game',{id});}", id)
      await pg.wait_for_timeout(2200)
      info = await pg.evaluate("""()=>{const s=window.__game.scene.getScene('Game'), w=s.world;
        return {id:w.L.id, scene:w.L.scene, day:!!w.L.day, plan:!!w.plan, pad:160, rooms:w.plan?w.plan.rooms.map((r,i)=>({x0:r.x0,y0:r.y0,scene:w.plan.def.rooms[i].scene})):[{x0:0,y0:0,scene:w.L.scene}], people:w.people.map(p=>({x:p.x,y:p.y,dir:p.dir,furn:p.furn,seat:p.seat,vip:!!p.vip})), blocks:(w.plan&&w.plan.def.blocks)||[]}}""")
      data = await pg.evaluate("()=>new Promise(r=>window.__game.scene.getScene('Game').rend.bg.snapshot(img=>r(img.src)))")
      open(f'{OUT}/{id}.png', 'wb').write(base64.b64decode(data.split(',')[1]))
      json.dump(info, open(f'{OUT}/{id}.json', 'w')); print(id, info['scene'], len(info['people'])); await pg.close()
    await b.close()
asyncio.run(main(sys.argv[1:]))
