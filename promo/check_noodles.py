import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.noodle-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk-am');
 walkView.set(false);walkView.set(true);
 const p=player;
 p.x=1.4;p.z=4.1;p.path=[];walkView.yaw=Math.PI;
 window.meal=(i,hand=false,age=9)=>{
  p.state='walk';p.owned=[{it:CATS[1].items[i],st:'dry',chop:!hand}];
  p.cur=p.owned[0];p.cur.fillL=1;p.cur.el=age;p.cur.st='ready';p.lid=false;p.state='steep';p.sit=true;p.perch={pose:'stand'};
  openSteep();return p.cur.it.n
 };
 window.peek=a=>{steepAct(a);updPlayer(.016)};
 window.eat=()=>{steepAct('eat');if(p.state==='nochop')ncAct('hand');return [p.state,p.t,p.cur.result]};
 window.frame=t=>{
   if(p.state==='eating')p.t=NOODLE_SECONDS-t;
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
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'noodle-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 for _ in range(120):
  if d.js("typeof makeWalk==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 def run(expr):
  print(d.js('(()=>{try{return '+expr+'}catch(e){return e.stack}})()'),flush=True)
 import base64
 d.call('Emulation.setDeviceMetricsOverride',dict(width=720,height=432,deviceScaleFactor=1,mobile=False))
 run('makeWalk()')

 frames=[]
 def shot(t,key=None):
  data=d.js(f'(()=>{{try{{return frame({t})}}catch(e){{return e.stack}}}})()');assert len(data)>2000,data[:600]
  im=Image.open(io.BytesIO(base64.b64decode(data)))
  if key:im.save(c.OUT/f'noodle-{key}.jpg',quality=95)
  return im
 run('meal(0)')
 frames.append(shot(0,'closed'))
 d.js("peek('peek')")
 for j in range(6):frames.append(shot(0,'open' if j==5 else None))
 Image.open(io.BytesIO(d.screenshot())).save(c.OUT/'noodle-peek.png')
 assert d.js('eat()')[0]=='eating'
 for j in range(113):
  frames.append(shot(.12*j,{4:'lid',9:'ready',12:'aim',14:'pinch',16:'lift',18:'noodles',20:'sip',22:'bite',39:'second',59:'third',78:'fourth',97:'last',108:'empty'}.get(j)))
 assert d.js('finish()')[1]==0
 for i,age,hand in [(3,9,False),(4,1,False),(8,16,False),(6,9,True)]:
  run(f'meal({i},{str(hand).lower()},{age})')
  run('eat()')
  for j in range(4):im=shot(2.18,'sku'+str(i) if j==3 else None)
 assert not d.js('errors'),d.js('errors')
 frames[0].save(c.OUT/'noodles.webp',save_all=True,append_images=frames[1:],duration=120,loop=0,quality=87)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
