import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.lighting-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const a=new Cust(true,false,true),b=new Cust(true,false,true);
 for(const [i,w] of [a,b].entries()){
   w.x=-.52+i*.96;w.z=1.42-i*.62;w.face=w.rot=i?-.8:1.09;w.path=[];w.step(0);w.g.visible=true
 }
 window.crossAisle=()=>{
   a.x=-1.18;a.z=2.03;a.path=[v(3,2.03)];a.rot=a.face=Math.PI/2;
   b.x=1.18;b.z=1.25;b.path=[v(-3,1.25)];b.rot=b.face=-Math.PI/2;
   for(const w of [a,b]){w.step(0);customers.push(w)}
   return true
 };
 window.snap=(x,z,y,move=0)=>{
   if(!move){walkView.set(false);player.x=x;player.z=z;walkView.set(true);walkView.yaw=y}
   else{
     player.z-=.094;
     for(const w of [a,b])w.step(.075)
   }
   walkView.render(.075,W,H);
   return canvas.toDataURL('image/jpeg',.95).split(',')[1]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9292','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9292/json',timeout=.5).json() if p['type']=='page' and 'lighting-preview' in p['url'])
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
 import base64,sys
 d.call('Emulation.setDeviceMetricsOverride',dict(width=1280,height=768,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')
 def frame(args):
  return Image.open(io.BytesIO(base64.b64decode(d.js('snap('+args+')'))))
 frame('5.55,7.21,.56')
 time.sleep(1)
 for i,args in enumerate(['5.55,7.21,.56','3,3.68,.31','-3.44,1.6,1.42','0,2.35,0','3,-.3,-1.27','2,4.15,3.14']):
  im=frame(args)
  im.thumbnail((900,540));im.save(c.OUT/(sys.argv[-1]+'%d.jpg'%i),quality=96)
 if 'after' in sys.argv:
  d.js('crossAisle()')
  images=[frame('0,4.4,0')]+[frame('0,0,0,1') for i in range(26)]
  for k in [5,12,19,26]:
   im=images[k].copy();im.thumbnail((720,432));im.save(c.OUT/('stride-light%d.jpg'%k),quality=94)
  images[0].save(c.OUT/'walking-light.webp',save_all=True,append_images=images[1:],duration=75,loop=0,quality=89)
 assert not d.js('errors'),d.js('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
