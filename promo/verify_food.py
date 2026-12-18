import create_x_video as c
import time,subprocess,tempfile,requests,io
from PIL import Image
profile=tempfile.mkdtemp()
pagefile=c.ROOT/'.food-preview.html'
hook="""
window.foodStats=()=>[player.basket.map(o=>o.p),player.grill,EGGS.pot.length,errors];window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.frameFood=dt=>{walkView.render(dt,W,H);return canvas.toDataURL('image/jpeg',.95).split(',')[1]};
window.contact=(key,index,dt)=>{
 const result=aim(key,index);walkView.render(dt,W,H);
 return [result,canvas.toDataURL('image/jpeg',.96).split(',')[1]]
};
window.launch=()=>{startShift('walk');return true};
window.approach=()=>{
 document.querySelector('#find-hot').click();
 for(let i=0;i<400&&player.path.length;i++)updPlayer(.04);
 return [player.x,player.z,walkView.hot.active,errors]
};
window.boil=()=>{
 player.owned.push({it:CATS.find(c=>c.id==='noodle').items[0],st:'dry'});
 return approach()
};
window.results=()=>[player.basket.at(-1)?.soup,player.basket.at(-1)?.covered,player.owned.at(-1)?.fillL,player.owned.at(-1)?.st,player.fillL,errors];
window.aim=(key,index)=>{
  let obj;scene.traverseVisible(m=>{const q=m.userData.serve;if(q?.key===key&&q.index===index&&(index!=null||m.geometry.type==='PlaneGeometry')&&!obj)obj=m});
  const v=obj.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,key==='oden'?.035:0,0)).project(walkView.camera),r=canvas.getBoundingClientRect();
  interactCanvas({clientX:r.left+(1+v.x)*r.width/2,clientY:r.top+(1-v.y)*r.height/2});
  return [key,v.x,v.y,walkView.hot.active,player.path.length,player.basket.map(o=>o.n),errors]
};
window.pickFood=id=>{document.querySelector('[data-pick="'+id+'"]').click();return true};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze){requestAnimationFrame(loop);last=now;return}'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9261','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile,pagefile.as_uri()],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9261/json',timeout=.5).json() if p['type']=='page' and 'food-preview' in p['url'])
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 def shot(n,width,height):
  d.call('Emulation.setDeviceMetricsOverride',dict(width=width,height=height,deviceScaleFactor=1,mobile=False))
  time.sleep(2)
  im=Image.open(io.BytesIO(d.screenshot()));im.thumbnail((1000,750));im.save(str(c.OUT/(n+'.jpg')),quality=94)
 for _ in range(120):
  if d.js("typeof launch==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 def run(expr):
  print(d.js('(()=>{try{return '+expr+'}catch(e){return e.stack}})()'),flush=True)
 def contact(expr,name):
  import base64
  result,data=d.js('contact('+expr+')')
  print(result,flush=True)
  (c.OUT/(name+'.jpg')).write_bytes(base64.b64decode(data))
 def pickup(key,index,name):
  import base64
  frames=[]
  run('window.freeze=true')
  run("aim('%s',%d)"%(key,index))
  for i in range(22):
   data=d.js('frameFood(.05)')
   im=Image.open(io.BytesIO(base64.b64decode(data)))
   im.load();frames.append(im)
   if i in (3,6,10,15,17):
    im.save(c.OUT/(name+('' if i==10 else '-%d'%i)+'.jpg'),quality=95)
  run('window.freeze=false')
  frames[0].save(c.OUT/(name+'.webp'),save_all=True,append_images=frames[1:],duration=50,loop=0,quality=91,method=2)
 run('launch()')
 shot('front-night',960,540)
 run('approach()')
 shot('serve',960,540)
 pickup('egg',0,'tong-grip')
 time.sleep(2)
 run("pickFood('dog')")
 time.sleep(3)
 pickup('dog',1,'dog-grip')
 time.sleep(2)
 run("pickFood('oden')")
 shot('oden',960,540)
 pickup('oden',0,'oden-grip')
 time.sleep(2)
 run("pickFood('small')")
 run("pickFood('3')")
 time.sleep(1)
 run("pickFood('soup')")
 shot('oden-bowl',960,540)
 run("pickFood('lid')")
 run("pickFood('done')")
 run("foodStats()")
 run('boil()')
 time.sleep(2)
 contact("'water','unlock',.23",'button-press')
 run("aim('water','pour')")
 shot('boiler',960,540)
 for i in range(60):
  if d.js("results()[3]==='soak'"):break
  time.sleep(.25)
 run('results()')
 assert d.js('results().slice(0,4)')==[True,True,1,'soak']
 assert d.js('foodStats()[0].join()')=='13,35,27'
 assert d.js('foodStats()[1][1]')==3
 assert d.js('errors.length')==0
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
