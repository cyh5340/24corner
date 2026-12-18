import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.package-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk-am');
 walkView.set(false);walkView.set(true);
 const p=player;window.lastCharge=()=>p.basket.at(-1).p;
 window.pick=i=>{
   const m=fresh.meshes.filter(m=>m.visible&&m.userData.it===fresh.items[i]).sort((a,b)=>Math.abs(a.position.y-1.4)-Math.abs(b.position.y-1.4))[0];
   p.z=-2.9;p.x=m.position.x;walkView.yaw=0;p.target={cat:fresh,mesh:m};
   walkView.render(.92,W,H);showProduct(fresh,m);return m.userData.it.n
 };
 window.button=a=>document.querySelector('[data-focus="'+a+'"]').click();
 window.frame=dt=>{
   walkView.render(dt,W,H);
   return [p.wallet,p.invoiceClaim,p.basket.length,walkView.terminal.active,canvas.toDataURL('image/jpeg',.96).split(',')[1]]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'package-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 for _ in range(120):
  if d.js("typeof makeWalk==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 def run(expr):
  print(d.js('(()=>{try{return '+expr+'}catch(e){return e.stack}})()'),flush=True)
 import base64,sys
 d.call('Emulation.setDeviceMetricsOverride',dict(width=800,height=480,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')

 frames=[]
 def frame(key,dt=.01):
  *status,data=d.js(f'frame({dt})')
  if key:print(key,status,flush=True)
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((960,576))
  if key:im.save(c.OUT/f'package-{key}.jpg',quality=95)
  if key not in ['fresh','trays','chicken']:frames.append(im)
  return status
 for i in [26,18,10,17,16,27]:
  assert d.js(f'pick({i})')
  if i in [16,27]:
   frame(str(i),.01); frame(f'front{i}',.82)
  else:
   for j in range(8):frame(f'front{i}' if j==7 else None,.11)
   d.js('button("flip")')
   for j in range(7):frame(f'side{i}' if j==2 else f'back{i}' if j==6 else None,.1)
  d.js('button("dismiss")')
  for j in range(8):frame(f'return{i}' if j==7 else None,.105)
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'packages.webp',save_all=True,append_images=frames[1:],duration=125,loop=0,quality=88)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
