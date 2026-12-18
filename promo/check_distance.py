import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.distance-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 player.x=0;player.z=10;walkView.set(false);walkView.set(true);walkView.yaw=0;
 const shopper=new Cust(true,false,true),other=new Cust(true,false,true);
 other.x=3;other.z=6.55;other.face=other.rot=-Math.PI/2;other.path=[v(-3,6.55)];other.speed=1.38;
 other.step(0);other.g.visible=true;
 shopper.x=-3;shopper.z=5.54;shopper.face=shopper.rot=Math.PI/2;shopper.path=[v(3,5.54)];shopper.speed=1.38;
 shopper.step(0);shopper.g.visible=true;
 window.stepWalk=()=>{
   other.step(.065);shopper.step(.065);walkView.render(.065,W,H);
   return canvas.toDataURL('image/jpeg',.93).split(',')[1]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9267','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9267/json',timeout=.5).json() if p['type']=='page' and 'distance-preview' in p['url'])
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
 for i in range(57):
  data=d.js('stepWalk()')
  im=Image.open(io.BytesIO(base64.b64decode(data)))
  frames.append(im)
  if i in [14,30,49]:im.save(c.OUT/('distance%d.jpg'%i),quality=95)
 frames[0].save(c.OUT/'street-walk.webp',save_all=True,append_images=frames[1:],duration=65,loop=0,quality=89,method=2)
 run('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
