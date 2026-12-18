import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.escort-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const p=player;p.x=0;p.z=-.5;p.path=[];p.state='walk';
 walkView.set(false);walkView.set(true);walkView.yaw=0;
 callCops('theft');window.advance=(steps,shot=true)=>{
   for(let i=0;i<steps&&running;i++){updPlayer(.04);updCop(.04);
    const near=[p,cop].some(a=>Math.hypot(a.x-5,a.z-5)<1.7);door+=((near?1:0)-door)*.28;doorL.position.x=4.45-door;doorR.position.x=5.55+door}
   const e=cop.g.userData.escort;
   if(shot){walkView.render(.04*steps,W,H)}
   return [cop.state,p.state,p.x,p.z,cop.x,cop.z,e?.time,running]
 };
 window.photo=(dt)=>{walkView.render(dt,W,H);return canvas.toDataURL('image/jpeg',.96).split(',')[1]};
 window.routeCheck=(x,z)=>{
   running=true;cop.state='door';cop.path=[];cop.x=5;cop.z=4;cop.speed=2.6;
   delete cop.g.userData.escort;
   p.x=x;p.z=z;p.state='walk';p.path=[];p.arrested=false;
   return advance(1100,false)
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'escort-preview' in p['url'])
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
 d.call('Emulation.setDeviceMetricsOverride',dict(width=960,height=576,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')

 for i in range(70):
  state=d.js('advance(8,false)')
  if i%6==0: print(state,flush=True)
  if state[0]=='escort':break
 assert state[0]=='escort',state
 frames=[];durations=[]
 for j in range(10):d.js('advance(1)')
 for name,t in [('face',1.12),('lift',1.51),('opening',1.78),('reach',2.13),('turn',2.75),('back',3.4),('walk',4.25),('aisle',5.4),('door',8.3),('end',10.4)]:
  while state[6]<t and state[-1]:
   steps=2 if 1.2<=state[6]<3.42 else 3
   state=d.js(f'advance({steps},false)')
   if state[-1] and "--quick" not in sys.argv:
    captured=d.js(f'photo({steps*.04})');durations.append(steps*40)
    frame=Image.open(io.BytesIO(base64.b64decode(captured)))
    frame.thumbnail((864,518));frames.append(frame)
  print(name,state,flush=True)
  if not state[-1]:break
  data=d.js('photo(.12)') if not frames else captured
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((960,576));im.save(c.OUT/('escort-'+name+'.jpg'),quality=95)
 run('advance(500,false)')
 assert not d.js('errors'),d.js('errors')
 assert not d.js('advance(0,false)')[-1]
 for x,z in [(-4,1.2),(6.35,3.6),(6.92,-3.25),(3,-1.9),(4.86,5.23),(5.3,6.32),(-6,6.55)]:
  result=d.js(f'routeCheck({x},{z})')
  print(x,z,result,flush=True)
  assert not result[-1]
 if frames:
  frames[0].save(c.OUT/'escort.webp',save_all=True,append_images=frames[1:],duration=durations,quality=91,method=2,loop=0)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
