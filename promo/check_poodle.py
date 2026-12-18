import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.poodle-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.prepareWalk=()=>{dogOut.ready();return walkView.prepare().then(()=>window.readyWalk=true)};
window.makeWalk=()=>{
 startShift('walk-am');
 walkView.set(false);walkView.set(true);
 const p=player;
 p.path=[];p.state='walk';stepDogOut(.1);
 window.passTest=()=>{
   const d=dogOut,w=d.w;
   p.x=5.55;p.z=7.21;
   const results=[];if(!document.body.classList.contains('walking'))throw Error('body '+document.body.className);
   for(const h of [26,7,7.5,14.5,22]){
     resetDogOut();lighting(h);raining=false;
     const xs=[],coats=new Set();
     for(let j=0;j<580;j++){
       stepDogOut(.05);
       if(w.g.visible){xs.push(w.x);coats.add(d.coat);if(Math.abs(d.cart.x-w.x-d.dir*1.11)>.001)throw Error(JSON.stringify([d.dir,d.cart.x,w.x,h]))}
     }
     results.push([h,xs.length,xs[0],xs.at(-1),w.g.visible,coats.size,!!d.cart])
   }
   resetDogOut();lighting(8);raining=true;stepDogOut(.05);
   if(w.g.visible)throw Error('rain');
   raining=false;stepDogOut(.05);
   return results
 };
 window.walkPast=j=>{
   if(!j){
     resetDogOut();p.x=5.55;p.z=7.21;
     walkView.set(false);walkView.set(true);stepDogOut(.05);dogOut.setCoat(1);
   }
   stepDogOut(.05);stepDogOut(.05);
   walkView.yaw=Math.atan2(p.x-dogOut.cart.x,p.z-dogOut.cart.z);
   walkView.render(.1,W,H);
   return canvas.toDataURL('image/jpeg',.94).split(',')[1]
 };
 window.poseDog=coat=>{
   const d=dogOut,w=d.w;
   w.x=2.18;w.z=6.27;w.g.position.set(w.x,-.3,w.z);w.g.rotation.y=Math.PI/2;
   d.setCoat(coat);
 };
 window.lighting=h=>{gmin=h*60;updSky();return night};
 window.frame=(x,z,steps=18,zoom=false)=>{
   p.x=x;p.z=z;walkView.set(false);walkView.set(true);
   walkView.yaw=Math.atan2(x-3.42,z-6.27);
   if(zoom)canvas.dispatchEvent(new WheelEvent("wheel",{deltaY:-1200}));
   for(let i=0;i<steps;i++)dogOut.watch(.06,false);
   walkView.render(.04,W,H);return canvas.toDataURL('image/jpeg',.96).split(',')[1]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9298','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9298/json',timeout=.5).json() if p['type']=='page' and 'poodle-preview' in p['url'])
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
 d.call('Emulation.setDeviceMetricsOverride',dict(width=1024,height=640,deviceScaleFactor=1,mobile=False))
 d.js('prepareWalk();true')
 for _ in range(200):
  if d.js('!!window.readyWalk'):break
  time.sleep(.2)
 else:raise TimeoutError('Walk assets failed to load')
 run('makeWalk()')

 if '--route' in sys.argv:
  results=d.js('(()=>{try{return passTest()}catch(e){return e.stack}})()')
  print(results,flush=True)
  for i in range(4):
   d.js(f'poseDog({i})')
   data=d.js('(()=>{try{return frame(4.36,6.27,2,true)}catch(e){return e.stack}})()');assert len(data)>2000,data[:400]
   Image.open(io.BytesIO(base64.b64decode(data))).save(c.OUT/f'coat-{i}.jpg',quality=96)
  frames=[]
  for j in range(49):
   im=Image.open(io.BytesIO(base64.b64decode(d.js(f'walkPast({j})'))))
   if j in (12,28,37):im.save(c.OUT/f'passing-{j}.jpg',quality=96)
   frames.append(im)
  assert all(not visible and not cart and ((n==0) if h not in [7.5,14.5] else start<1 and stop>11 and count==1) for h,n,start,stop,visible,count,cart in results)
  assert not d.js('errors'),d.js('errors')
  frames[0].save(c.OUT/'poodle-passing.webp',save_all=True,append_images=frames[1:],duration=100,loop=0,quality=88)
  sys.exit(0)
 d.js('poseDog(0)')
 if '--pant' in sys.argv:
  for key,x,z in [('pant',4.37,6.27),('pant-side',3.64,7.22),('pant-turn',3.89,7.13),('pant-rear',2.72,7.2)]:
   frames=[]
   for j in range(60 if key=='pant' else (14 if key=='pant-side' else 1)):
    data=d.js(f'frame({x},{z},1,true)')
    im=Image.open(io.BytesIO(base64.b64decode(data)))
    if j in (0,4,6,9):im.save(c.OUT/f'{key}-{j}.jpg',quality=96)
    frames.append(im)
   if len(frames)>1:frames[0].save(c.OUT/f'{key}.webp',save_all=True,append_images=frames[1:],duration=60,loop=0,quality=93)
  assert not d.js('errors'),d.js('errors')
  sys.exit(0)
 if '--light' in sys.argv:
  for hour in (8,22):
   assert d.js(f'lighting({hour})')==int(hour==22)
   for key,x,z in [('street',5.2,7.05),('front',4.36,6.29),('side',3.66,7.26),('door',4.75,5.39)]:
    data=d.js(f'frame({x},{z})')
    Image.open(io.BytesIO(base64.b64decode(data))).save(c.OUT/f'poodle-{sys.argv[-1]}-{hour}-{key}.jpg',quality=96)
  assert not d.js('errors'),d.js('errors')
  sys.exit(0)
 for key,x,z in [('street',5.2,7.05),('front',4.36,6.29),('side',3.66,7.26),('door',4.75,5.39),('rear',2.72,7.2),('profile',3.32,7.25)]:
  data=d.js(f'(()=>{{try{{return frame({x},{z})}}catch(e){{return e.stack}}}})()')
  assert len(data)>2000,data[:500]
  Image.open(io.BytesIO(base64.b64decode(data))).save(c.OUT/f'poodle-{key}.jpg',quality=96)
 frames=[]
 for j in range(45):
  data=d.js(f'frame(4.55,{5.4+j*.043},2)')
  frames.append(Image.open(io.BytesIO(base64.b64decode(data))))
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'poodle-walk.webp',save_all=True,append_images=frames[1:],duration=120,loop=0,quality=90)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
