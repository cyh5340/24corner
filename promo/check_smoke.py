import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.smoke-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 const p=player;p.lighter=true;p.path=[];p.owned=[{it:{n:'test',k:'cig'},st:'cig',n:12}];
 window.testSmoke=(x,z)=>{
   p.x=x;p.z=z;p.state='walk';p.step(0);smoke(0);
   return [p.state,cop?.why||null,!!p.arrested]
 };
 window.walkOut=()=>{
   for(let i=0;i<25;i++)updCop(.04);
   p.x=5;p.z=5.12;updCop(.04);return [!!cop,!!p.arrested,p.z]
 };
 window.stay=()=>{
   for(let i=0;i<520&&!p.arrested;i++){updPlayer(.04);updCop(.04)}
   return [cop?.why,!!p.arrested,cop?.state]
 };
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'smoke-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 for _ in range(120):
  if d.js("typeof makeWalk==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 assert d.js('makeWalk()')
 for x,z in [(5,5.02),(5,4.92),(5,6.1),(8.2,3.7),(9,-2),(-8.3,6.1),(8.4,6)]:
  status=d.js(f'testSmoke({x},{z})');print(x,z,status)
  assert status==['smoking',None,False]
 assert d.js('testSmoke(5,4.2)')==['smoking','smoke',False]
 assert d.js('walkOut()')==[False,False,5.12]
 assert d.js('testSmoke(0,-.5)')==['smoking','smoke',False]
 assert d.js('stay()')==['smoke',True,'escort']
 assert not d.js('errors'),d.js('errors')
 print('Inside and outside smoke checks passed')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
