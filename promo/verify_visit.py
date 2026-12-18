import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.visit-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
const report=console.error;console.error=(...args)=>{errors.push(args.join(' ').slice(0,1000));report(...args)};

window.visit=(action='',until='true',limit=600)=>{
 const click=sel=>{const b=document.querySelector(sel);if(!b||b.disabled)throw Error('Unavailable '+sel);b.click();renderBasket()};
 const act=(o,v)=>click('[data-o="'+o+'"]'+(v?'[data-v="'+v+'"]':''));
 const pack=()=>{const cat=CATS.find(c=>c.id==='snack');goProduct(cat,cat.meshes.find(m=>m.visible&&m.userData.side===1&&m.userData.it.k==='bag'))};
 eval(action);
 let i=0;
 while(i++<limit){loop(last+50);if(i%20===0&&player.moving)walkView.render(.15,W,H);if(eval(until))break}
 walkView.render(.05,W,H);
 return {ok:!!eval(until),time:i/20,pos:[player.x,player.z],state:player.state,basket:player.basket.length,paid:spentP,queue:queue.length,traffic:customers.map(c=>[c.state,+c.x.toFixed(1),+c.z.toFixed(1)]),errors}
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook).replace('requestAnimationFrame(loop)','').replace('if(walkView.active)walkView.render(dt,W,H);else{renderCel();drawMagnifier()}',''),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9287','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9287/json',timeout=.5).json() if p['type']=='page' and 'visit-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 def shot(n,width,height):
  d.call('Emulation.setDeviceMetricsOverride',dict(width=width,height=height,deviceScaleFactor=1,mobile=False))
  time.sleep(.7)
  im=Image.open(io.BytesIO(d.screenshot()));im.thumbnail((1000,750));im.save(str(c.OUT/(n+'.jpg')),quality=94)
 for _ in range(120):
  if d.js("typeof visit==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 def run(expr):
  print(d.js('(()=>{try{return '+expr+'}catch(e){return e.stack}})()'),flush=True)

 import json,sys
 d.call('Emulation.setDeviceMetricsOverride',dict(width=1100,height=690,deviceScaleFactor=1,mobile=False))
 def step(name,action,until='true',limit=600):
  status=d.js('(()=>{try{return visit(...'+json.dumps([action,until,limit])+')}catch(e){return {ok:false,error:e.stack}}})()')
  print(name,status,flush=True)
  if name:
   time.sleep(.25)
   d.js("visit()")
   shot('visit-'+name,1100,690)
  assert status and status['ok'] and not status['errors']
 step('street',"startShift('walk')")
 step('door','', 'i>=310')
 step('inside',"click('[data-next=enter]')",'!player.path.length && player.z<4')
 step('shelf','pack()','!!shelfFocus?.mesh')
 step('basket', '''click('[data-focus="add"]');click('#walk-ui button:last-child')''','player.basket.length===1')
 step('checkout',"act('queue')",'pco?.scanned===1',1200)
 step('paid',"act('pay','card');act('paynow')",'receipts.length===1 && !player.path.length')
 step('meal',"click('[data-next=bag]');act('eat')","player.state==='walk'&&!player.owned.length")
 step('end',"click('[data-next=leaveVisit]')" ,'!running && !player.basket.length && spentP>0')
 step('',"startShift('walk-am')")
 step('',"click('[data-next=enter]')",'!player.path.length && player.z<4')
 step('morning','pack()','!!shelfFocus?.mesh')
 step('',"click('[data-focus=add]')",'player.basket.length===1')
 step('',"click('[data-next=pJoinQ]')",'pco?.scanned===1',1200)
 step('cash',"act('pay','cash');act('give','100');act('paynow')",'receipts.length===1 && player.wallet===500-spentP&&!player.path.length')
 step('seat',"click('[data-next=bag]');act('eat')","player.state==='eating' && player.sit")
 step('dining',"for(let i=0;i<11;i++){loop(last+50);walkView.render(.05,W,H)}","player.state==='eating'")
 step('',"","player.state==='walk'&&!player.owned.length")
 step('home',"click('[data-next=leaveVisit]')",'!running && !player.basket.length && spentP>0')
 step('',"startShift('walk-pm')")
 step('',"click('[data-next=enter]')",'!player.path.length && player.z<4')
 step('afternoon',"click('#walk-ui button:last-child');act('leave')",'!running && !receipts.length && !spentP')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
