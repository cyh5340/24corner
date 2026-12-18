import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.face-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const guest=new Cust(false,true,true);guest.g.userData.wardrobe.late=4;customers.push(guest);
 const cast=[clerk,mate,guest,smokers[0]];
 player.x=0;player.z=3;walkView.set(false);walkView.set(true);walkView.yaw=0;
 window.pose=(index,kind,angle=0)=>{
   cast.forEach((w,i)=>{
    w.g.visible=index===i;if(!w.g.visible)return;
    w.x=0;w.z=2.43;w.rot=w.face=angle;w.path=[];delete w.g.userData.reaction;w.react(kind,2);w.step(.64);
    w.rot=w.g.rotation.y=angle
   });
   walkView.render(.04,W,H);
   return canvas.toDataURL('image/jpeg',.97).split(',')[1]
 };
 window.testTalk=()=>{guest.talked=3;talkTo(guest)};
 window.checkFace=()=>[guest.g.userData.reaction?.kind,!!cop,clerk.g.userData.reaction?.kind];
 window.testCheck=()=>{askCheckout();return clerk.g.userData.reaction?.kind};
 window.testPay=()=>{
   player.basket=[drink.items[0]];pco={pay:'card',add:[],scanned:1,ht:0};
   queue.push(player);pPay();const kind=clerk.g.userData.reaction?.kind;clerk.step(3);
   return [kind,!clerk.g.userData.reaction,!pco];
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'face-preview' in p['url'])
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

 d.js('pose(0,"idle")')
 time.sleep(.8)
 for i,kind,angle in [(0,'idle',0),(0,'thanks',0),(0,'total',0),(2,'awkward',0),(2,'ignore',0),(2,'alarm',0),(1,'thanks',.67),(3,'alarm',.66),(0,'alarm',0)]:
  for _ in range(2):data=d.js(f'pose({i},"{kind}",{angle})')
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((850,510));im.save(c.OUT/('face-'+str(i)+kind+'.jpg'),quality=96)
  print(i,kind,flush=True)
 d.js('pose(0,"idle");testTalk()')
 time.sleep(.95)
 run('checkFace()')
 assert d.js('checkFace()')[:2]==['alarm',True]
 assert d.js('testCheck()')=='welcome'
 assert d.js('testPay()')==['thanks',True,True]
 assert not d.js('errors'),d.js('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
