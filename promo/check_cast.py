import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.cast-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const cast=[...Array.from({length:6},()=>new Cust(false,false,true)),clerk,mate,...smokers];
 player.x=0;player.z=3;walkView.set(false);walkView.set(true);walkView.yaw=0;
 window.group=(i,angle,near=false)=>{
  const num=near?2:4;
  cast.forEach((w,j)=>{
   w.g.visible=j>=i&&j<i+num;
   if(!w.g.visible)return;
   w.x=(j-i-(num-1)/2)*.73;w.z=near?2.19:1.64;
   w.rot=w.face=angle-Math.atan2(w.x,3-w.z);w.path=[];w.step(0)
  });
  walkView.render(.04,W,H);
  return canvas.toDataURL('image/jpeg',.95).split(',')[1]
 };
 window.passing=(i)=>{
   const a=cast[0],b=cast[1];
   if(!i){
     for(const w of cast)w.g.visible=w===a||w===b;
     a.x=-1.46;a.z=2.1;a.path=[v(3,2.1)];a.rot=a.face=Math.PI/2;
     b.x=1.77;b.z=1.25;b.path=[v(-3,1.25)];b.rot=b.face=-Math.PI/2;
     customers.push(a,b);
     player.z=4.15;player.x=0;walkView.set(false);walkView.set(true);walkView.yaw=0;
   }
   a.step(.065);b.step(.065);player.z-=.032;walkView.render(.065,W,H);
   return canvas.toDataURL('image/jpeg',.94).split(',')[1]
 };
 window.outside=(x,z,yaw)=>{
   player.x=x;player.z=z;walkView.set(false);walkView.set(true);walkView.yaw=yaw;
   cast.forEach((w,i)=>{
     w.g.visible=i===6||i===8||i===9;
     if(!w.g.visible)return;
     w.x=i===6?-5.9:i===8?-8.3:8.4;w.z=i===6?1.2:i===8?6.1:6;
     w.face=w.rot=i===6?Math.PI/2:i===8?.6:-.7;w.step(0)
   });
   walkView.render(.048,W,H);return true
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'cast-preview' in p['url'])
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

 def shot(name,args):
  for _ in range(2):data=d.js('group('+args+')')
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((1080,650));im.save(c.OUT/('cast-'+name+'.jpg'),quality=95)
 d.js('group(0,0)')
 time.sleep(1)
 for name,args in [('first','0,0'),('second','4,0'),('staff','6,0'),('side','0,1.57,true'),('back','2,3.14,true'),('smoke','8,.6,true'),('counter','6,1.57,true')]:
  shot(name,args)
  print(name,flush=True)
  if name=='first':
   Image.open(io.BytesIO(d.screenshot())).save(c.OUT/'cast-ui.jpg',quality=95)
 frames=[]
 for i in range(42):
  frame=Image.open(io.BytesIO(base64.b64decode(d.js('passing('+str(i)+')'))))
  frame.thumbnail((960,576));frames.append(frame)
  if i in [9,19,28]:frame.save(c.OUT/('pass%d.jpg'%i),quality=94)

 for name,view in [('register','-3.89,1.2,1.57'),('street','7.42,7.18,-.66')]:
  d.js('outside('+view+')')
  time.sleep(.3)
  Image.open(io.BytesIO(d.screenshot())).save(c.OUT/('cast-'+name+'.jpg'),quality=94)
 d.call('Emulation.setDeviceMetricsOverride',dict(width=390,height=844,deviceScaleFactor=1,mobile=True))
 time.sleep(.6)
 d.js("outside(-3.89,1.2,1.57)")
 Image.open(io.BytesIO(d.screenshot())).save(c.OUT/'cast-mobile.jpg',quality=94)
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'shoppers.webp',save_all=True,append_images=frames[1:],duration=65,quality=88,method=2,loop=0)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
