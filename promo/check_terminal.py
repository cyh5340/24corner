import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.terminal-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk-am');
 walkView.set(false);walkView.set(true);
 const p=player;window.lastCharge=()=>p.basket.at(-1).p;
 window.arrive=k=>{
   goSpot({kiosk:k});const end=p.path.at(-1);
   p.x=end.x;p.z=end.z;p.path=[];p.target=null;openSpot({kiosk:k});
   walkView.render(.95,W,H);return [p.x,p.z,p.wallet,p.invoiceClaim]
 };
 window.tapKey=(u,v)=>{
   const s=screens[walkView.terminal.active],g=s.geometry.parameters;
   const q=s.localToWorld(new THREE.Vector3((u-.5)*g.width,(.5-v)*g.height,0)).project(walkView.camera);
   const b=canvas.getBoundingClientRect();
   interactCanvas({clientX:b.x+(q.x+1)*b.width/2,clientY:b.y+(1-q.y)*b.height/2});
   return [q.x,q.y]
 };
 window.foodView=(x,k)=>{
   walkView.terminal.close();p.z=-2.9;p.x=x;walkView.yaw=0;
   const m=fresh.meshes.find(m=>m.visible&&m.userData.it.k===k&&(k!=='vac'||m.userData.it===fresh.items[26]));
   p.target=k?{cat:fresh,mesh:m}:null;
   if(k)showProduct(fresh,m);
   walkView.render(.91,W,H);return m?.userData.it.n
 };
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
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'terminal-preview' in p['url'])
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
  if key:im.save(c.OUT/f'terminal-{key}.jpg',quality=95)
  if key not in ['fresh','trays','chicken']:frames.append(im)
  return status
 def sequence(name,times,marks):
  last=0
  for t in times:
   status=frame(marks.get(t),t-last)
   if name=='withdraw':assert status[0]==initial+(1000 if t>=3.58 else 0)
   if name=='document' and t<5.07:assert status[2]==1
   last=t
  return status
 def touch(x,y):
  assert d.js(f'tapKey({x},{y})')
 auth=[.25,.5,.7,1,1.16,1.53,1.88,2,2.15,2.38,2.6,2.95,3.4]
 steps=[.24,.42,.8,1,1.42,1.72,2,2.15,2.45,2.8,3.1,3.45,3.85,4.1,4.4]
 run("arrive('atm')")
 initial=frame('atm')[0]
 touch(.28,.54)
 sequence('card',auth,{1.16:'card',2.15:'return',3.4:'amounts'})
 touch(.28,.37)
 assert sequence('withdraw',[.24,.42,.8,1,1.35,1.65,1.85,2.15,2.42,2.65,2.9,3.12,3.29,3.54,3.82,4.15,4.65,5,5.55,5.83,6.16,6.35,6.7,7],{.24:'press',.8:'process',2.15:'money',2.9:'grab',3.12:'take',4.65:'atmfeed',5.55:'receipt',6.16:'collect'})[0]==initial+1000
 run("arrive('atm')")
 frame('atm')
 touch(.73,.54)
 sequence('scan',auth,{.7:'qr',1.53:'phone',2:'verified'})
 run("arrive('ibon')")
 frame('ibon')
 touch(.25,.81)
 assert frame('winner',.62)[1]=='winner'
 touch(.25,.81)
 assert sequence('proof',steps,{2.8:'proof'})[1]=='printed'
 touch(.73,.57)
 assert sequence('ticket',steps,{2:'ibonfeed',3.1:'slip'})[2]==1
 run("arrive('ibon')")
 frame('ibon')
 touch(.74,.81)
 frame('setup',.66)
 touch(.72,.4)
 frame('color',.66)
 d.js("window.oldRandom=Math.random;Math.random=()=>.75")
 touch(.6,.83)
 assert sequence('document',steps[:-3]+[3.78,4,4.4,4.7,4.99,5.3,5.6],{1:'prepare',2.15:'page',3.45:'pages',4:'printed'})[2]==2
 assert d.js('lastCharge()')==30
 d.js("Math.random=window.oldRandom")
 run("foodView(-2.45,null)")
 frame('fresh')
 run("foodView(-.63,null)")
 frame('trays')
 assert d.js("foodView(-.3,'vac')")
 frame('chicken',.83)
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'terminal.webp',save_all=True,append_images=frames[1:],duration=150,loop=0,quality=86)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
