import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.bag-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const cast=Array.from({length:2},()=>{
   const w=new Cust(false,false,true);delete w.g.userData.wardrobe.late;customers.push(w);
   w.holdM.visible=true;w.path=[];carryBento(w,{n:'test',h:1,k:'bento',c:'#e85d2c',m:'pork'});return w
 });
 player.x=0;player.z=4.15;walkView.set(false);walkView.set(true);walkView.yaw=0;player.ground=true;
 window.pose=(angle,step)=>{
   cast.forEach((w,i)=>{
    if(!step){w.x=(i-.5)*1.03;w.z=2.12;w.path=[v(w.x,4.8)];w.speed=2}
    if(step<=12)w.step(.065);
    else {w.path=[];w.face=angle;w.step(.085)}
    if(i===0)player.z=w.z+1.19;
   });
   walkView.render(.1,W,H);
   return canvas.toDataURL('image/jpeg',.97).split(',')[1]
 };
 window.restore=()=>{walkView.set(false);return cast.every(w=>w.bentoSling.parent===w.arms[0])};
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'bag-preview' in p['url'])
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
 d.call('Emulation.setDeviceMetricsOverride',dict(width=1280,height=768,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')

 run('typeof pose')
 frames=[]
 for i in range(27):
  data=d.js(f'pose({-max(0,i-12)*3.14159/6},{i})')
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((900,540));frames.append(im)
  if i%3==0:im.save(c.OUT/f'bag-{i}.jpg',quality=96)
 assert not d.js('errors'),d.js('errors')
 assert d.js('restore()')
 frames[0].save(c.OUT/'bags.webp',save_all=True,append_images=frames[1:],duration=115,loop=0,quality=88)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
