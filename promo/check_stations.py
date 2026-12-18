import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.station-preview.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.makeWalk=()=>{
 startShift('walk');
 window.focusStation=(x,z,yaw)=>{
 player.x=x;player.z=z;walkView.set(false);walkView.set(true);walkView.yaw=yaw;
 walkView.render(.04,W,H);return true};
 window.photo=()=>{walkView.render(.04,W,H);return canvas.toDataURL('image/jpeg',.96).split(',')[1]};
 window.freeze=true;return true
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9296','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9296/json',timeout=.5).json() if p['type']=='page' and 'station-preview' in p['url'])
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

 for name,x,z,yaw,dy in [('atm',6.92,-3.25,0,93),('ibon',5.72,3.6,-1.571,93),('service',5.18,4.14,-1.06,110),('cash',6.50,-3.09,-.34,120)]:
  run(f'focusStation({x},{z},{yaw})')
  for kind,off in [('mousePressed',0),('mouseMoved',dy),('mouseReleased',dy)]:
   d.call('Input.dispatchMouseEvent',dict(type=kind,x=530,y=240+off,button='left',buttons=0 if off and kind=='mouseReleased' else 1,clickCount=1))
  for _ in range(2):data=d.js('photo()')
  im=Image.open(io.BytesIO(base64.b64decode(data)));im.thumbnail((1080,650));im.save(c.OUT/(name+'.jpg'),quality=95)
 assert not d.js('errors'),d.js('errors')
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
