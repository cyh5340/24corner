import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.dinner-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk-am');
 walkView.set(false);walkView.set(true);
 const p=player;window.lastCharge=()=>p.basket.at(-1).p;
 p.x=1.4;p.z=4.1;p.path=[];walkView.yaw=Math.PI;
 window.meal=(i,hand=false)=>{
   p.state='walk';p.owned=[{it:fresh.items[i],st:'ready',chop:hand?'hand':true}];
   eatAt(0,{pose:'stand',x:p.x,z:p.z,face:0});updPlayer(.01);
   p.sit=true;return [p.state,p.t,p.cur.it.m]
 };
 window.frame=t=>{
   p.t=BENTO_SECONDS-t;
   walkView.render(.12,W,H);return canvas.toDataURL('image/jpeg',.94).split(',')[1]
 };
 window.finish=()=>{updPlayer(.8);walkView.render(.1,W,H);return [p.state,p.owned.length]};
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'dinner-preview' in p['url'])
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
 d.call('Emulation.setDeviceMetricsOverride',dict(width=720,height=432,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')

 frames=[]
 def shot(t,key=None):
  data=d.js(f'frame({t})')
  im=Image.open(io.BytesIO(base64.b64decode(data)))
  if key:im.save(c.OUT/f'dinner-{key}.jpg',quality=95)
  return im
 assert d.js('meal(10)')[0]=='eating'
 for j in range(163):
  frames.append(shot(.12*j,{4:'lid',9:'open',12:'aim',14:'pinch',16:'lift',18:'bite',26:'rice',29:'riceup',41:'side',75:'nine',125:'fifteen',146:'last',158:'empty'}.get(j)))
 print('Finished all bites',flush=True)
 assert d.js('finish()')[1]==0
 for i in [9,11,19,23,24,25]:
  assert d.js(f'meal({i})')[0]=='eating'
  shot(1.16,'sku'+str(i))
 assert d.js('meal(10,true)')[0]=='eating'
 shot(1.96,'hand')
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'bento.webp',save_all=True,append_images=frames[1:],duration=120,loop=0,quality=87)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
