import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.inspect-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
const report=console.error;console.error=(...args)=>{errors.push(args.join(' ').slice(0,1000));report(...args)};
window.makeWalk=()=>{
 startShift('walk');
 player.x=0;player.z=3.25;walkView.set(false);walkView.set(true);walkView.yaw=0;
 const cat=CATS.find(c=>c.id==='snack');
 const pack=cat.meshes.filter(m=>m.visible&&m.userData.side===1&&m.userData.it.k==='bag').sort((a,b)=>Math.abs(a.userData.z+.6)-Math.abs(b.userData.z+.6)||b.userData.t-a.userData.t)[0];
 window.stepWalk=i=>{
   if(i===1)goProduct(cat,pack);
   if(i===67)document.querySelector('[data-focus="add"]')?.click();
   updPlayer(.07);walkView.render(.07,W,H);
   return canvas.toDataURL('image/jpeg',.95).split(',')[1]
 };
 window.stats=()=>[player.x,player.z,pack.userData.it.n,player.basket.length,errors.slice(0,2)];
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9284','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9284/json',timeout=.5).json() if p['type']=='page' and 'inspect-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 def shot(n,width,height):
  d.call('Emulation.setDeviceMetricsOverride',dict(width=width,height=height,deviceScaleFactor=1,mobile=False))
  time.sleep(2)
  im=Image.open(io.BytesIO(d.screenshot()));im.thumbnail((1000,750));im.save(str(c.OUT/(n+'.jpg')),quality=94)
 for _ in range(120):
  if d.js("typeof makeWalk==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 def run(expr):
  print(d.js('(()=>{try{return '+expr+'}catch(e){return e.stack}})()'),flush=True)
 import base64
 d.call('Emulation.setDeviceMetricsOverride',dict(width=960,height=540,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')
 frames=[]
 for i in range(78):
  if i==38:d.call('Input.dispatchMouseEvent',dict(type='mousePressed',x=380,y=240,button='left',buttons=1,clickCount=1))
  if 39<=i<=58:
   import math
   d.call('Input.dispatchMouseEvent',dict(type='mouseMoved',x=380+96*math.sin((i-38)*math.pi/20),y=240,buttons=1))
  if i==59:d.call('Input.dispatchMouseEvent',dict(type='mouseReleased',x=380,y=240,button='left',clickCount=1))
  data=d.js('stepWalk('+str(i)+')')
  im=Image.open(io.BytesIO(base64.b64decode(data)))
  frames.append(im)
  if i in [0,20,32,39,42,48,59,68,71,76]:im.save(c.OUT/('inspect%d.jpg'%i),quality=95)
 run('stats()')
 assert d.js('errors.length===0 && stats()[3]===1')
 frames[0].save(c.OUT/'pickup.webp',save_all=True,append_images=frames[1:],duration=70,loop=0,quality=89,method=2)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
