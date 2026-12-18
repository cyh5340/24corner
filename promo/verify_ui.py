import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.ui-preview.html'
hook="""
window.crossing=(stationary,door)=>{
 startShift('walk');
 const a=player,b=new Cust(true,false,true);customers.push(b);
 a.x=b.x=door?5:3;a.z=door?6.6:1.8;b.z=door?3.4:-2;
 a.path=stationary?[]:[v(b.x,b.z)];b.path=[v(a.x,stationary?3.6:a.z)];
 if(stationary)a.z=0;
 let gap=10;
 for(let i=0;i<240;i++){
  a.step(.04);b.step(.04);
  gap=Math.min(gap,Math.hypot(a.x-b.x,a.z-b.z))
 }
 return {gap,remaining:a.path.length+b.path.length,x:a.x,z:a.z,bx:b.x,bz:b.z}
};
window.testWalk=()=>{
 startShift('cust-am');player.path=[];player.x=5;player.z=4;
 const people=[];
 for(let i=0;i<6;i++){
 const a=new Cust(true,false,true);a.x=i%2?3:0;a.z=-2+i*.4;a.ax=a.x;a.state='shop';a.got=[CATS[0].items[0]];a.wants=[];a.path=[];a.ok=null;a.errand=null;
 customers.push(a);people.push(a);a.joinQ()}
 let closest=100,served=0;
 for(let i=0;i<1200;i++){
   for(const a of people)if(!a.dead)a.update(.04);
   updQueue(.04);
   const group=[player,...people.filter(a=>!a.dead)];
   for(let j=0;j<group.length;j++)for(let k=0;k<j;k++)closest=Math.min(closest,Math.hypot(group[j].x-group[k].x,group[j].z-group[k].z))
 }
 const result={closest,served:stats.served,people:people.map(a=>[a.state,a.x,a.z,a.path[0]])};
 startShift('walk');return result
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9256','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9256/json',timeout=.5).json() if p['type']=='page' and 'ui-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 def shot(n,width,height):
  d.call('Emulation.setDeviceMetricsOverride',dict(width=width,height=height,deviceScaleFactor=1,mobile=False))
  time.sleep(2)
  im=Image.open(io.BytesIO(d.screenshot()));im.thumbnail((1000,750));im.save(str(c.OUT/(n+'.jpg')),quality=94)
 for _ in range(120):
  if d.js("typeof crossing==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 results=d.js("[crossing(false,false),crossing(true,false),crossing(false,true)]")
 for result in results:
  assert result['gap']>=.6399 and result['remaining']==0,result
 checkout=d.js("testWalk()")
 assert checkout['closest']>=.6399 and checkout['served']==6,checkout
 print('Crossings and checkout passed',results,checkout,flush=True)
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
