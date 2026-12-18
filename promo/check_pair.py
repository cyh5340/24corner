import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.actor-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 player.x=3;player.z=4;walkView.yaw=0;
 const a=new Cust(false,false,true),b=new Cust(false,false,true);
 for(const [i,p] of [a,b].entries()){
  p.x=2.5+i;p.z=1.88;p.face=p.rot=0;p.path=[];p.step(0);p.g.visible=true;
 }
 window.stepWalk=()=>{walkView.render(.04,W,H);return canvas.toDataURL('image/jpeg',.97).split(',')[1]};
 window.flipBoth=y=>{a.g.rotation.y=b.g.rotation.y=y;return true};
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9283','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9283/json',timeout=.5).json() if p['type']=='page' and 'actor-preview' in p['url'])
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
 for i in range(20):
  if i%5==0:run('flipBoth('+str([0,.57,1.57,3.14][i//5])+')')
  data=d.js('stepWalk()')
  if i%5==4:Image.open(io.BytesIO(base64.b64decode(data))).save(c.OUT/('pair%d.jpg'%i),quality=95)
 run('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
