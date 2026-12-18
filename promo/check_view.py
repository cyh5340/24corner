import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.view-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 walkView.set(false);walkView.set(true);
 const cat=CATS.find(c=>c.id==='snack'),m=cat.meshes.filter(m=>m.userData.side===1&&!m.userData.endcap&&m.visible).sort((a,b)=>Math.abs(a.position.y-1.35)-Math.abs(b.position.y-1.35))[0];
 const stop=productFront(cat,m);
 window.measure=()=>{
  const gaps=[];
  for(const c of CATS)for(const item of c.meshes||[]){
    const s=productFront(c,item),dest=navTo(s.x,s.z).at(-1);
    if(!dest||Math.hypot(dest.x-s.x,dest.z-s.z)>.23)gaps.push([c.id,s.x,s.z]);
  }
  return [stop,gaps.length,gaps.slice(0,4)]
 };
 window.frame=kind=>{
   player.target={mesh:m,cat};player.z=stop.z;
   player.x=kind==='near'?cat.shelf+.8:stop.x;
   if(kind==='zoom')canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-800}));
   if(kind==='resume')player.z+=.12;
   walkView.render(.85,W,H);
   return [walkView.camera.fov,canvas.toDataURL('image/jpeg',.96).split(',')[1]]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'view-preview' in p['url'])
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

 run('measure()')
 for kind in ['near','normal','zoom','resume']:
  fov,data=d.js(f'frame("{kind}")')
  print(kind,fov,flush=True)
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((960,576));im.save(c.OUT/f'view-{kind}.jpg',quality=95)
  if kind=='zoom':assert fov<45
  if kind=='resume':assert abs(fov-76)<.1
 assert not d.js('errors'),d.js('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
