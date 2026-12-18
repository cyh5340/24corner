import create_x_video as c
import sys,time,subprocess,tempfile,requests
profile=tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
pagefile=c.ROOT/'.walk-profile.html'
hook="""
window.errors=[];window.onerror=(m,s,l,c,e)=>errors.push(e?.stack||m);
window.freeze=true;
window.makeWalk=async()=>{
  const t=performance.now();dogOut.ready();await walkView.prepare();
  const loaded=performance.now();startShift('walk-am');stepDogOut(.04);
  const start=performance.now();
  R.info.autoReset=false;
  const frame=()=>{
    const before=performance.now();
    R.info.reset();walkView.render(.033,W,H);
    const gl=R.getContext();
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    const {calls,triangles}=R.info.render;
    return {ms:Math.round(performance.now()-before),calls,triangles,...R.info.memory,programs:R.info.programs.length}
  };
  const first=frame(),repeat=frame(),dogReady=dogOut.ready()&&dogOut.w.g.visible;
  player.x=5;player.z=3.9;walkView.yaw=.25;stepDogOut(.033);
  const inside=frame(),steady=frame();
  const before=gmin;
  window.freeze=false;
  const render=walkView.render;
  const samples=[];
  walkView.render=(...args)=>{
    samples.push(performance.now());
    render(...args);
    if(samples.length===5)window.freeze=true
  };
  requestAnimationFrame(loop);
  await new Promise((resolve,reject)=>{
    const deadline=performance.now()+15000;
    function done(){
      if(samples.length>=5)resolve();
      else if(performance.now()>deadline)reject(new Error('live loop stalled: '+JSON.stringify(errors)));
      else requestAnimationFrame(done)
    }
    done()
  });
  walkView.render=render;
  walkView.set(false);
  const restored=R.shadowMap.autoUpdate;
  return {dogReady,restored,advanced:gmin>before,liveFrames:samples.length,screen:[canvas.width,canvas.height],prepare:Math.round(loaded-t),start:Math.round(start-loaded),first,repeat,inside,steady,compactGPU,errors};
};
"""
pagefile.write_text((c.ROOT/'index.html').read_text(encoding='utf8').replace('<head>','<head><script>let seedVisual=3241;Math.random=()=>((seedVisual=Math.imul(1664525,seedVisual)+1013904223>>>0)/4294967296)</script>').replace('/* ---------- loop ---------- */',hook).replace('function loop(now){','function loop(now){if(window.freeze)return;'),encoding='utf8')
edge=subprocess.Popen([str(c.EDGE),'--headless=new','--remote-debugging-port=9304','--allow-file-access-from-files','--enable-unsafe-swiftshader','--no-first-run','--user-data-dir='+profile.name,'about:blank'],creationflags=subprocess.CREATE_NO_WINDOW,stderr=subprocess.DEVNULL)
try:
 for i in range(100):
  try:
   page=next(p for p in requests.get('http://localhost:9304/json',timeout=.5).json() if p['type']=='page')
   break
  except Exception:time.sleep(.25)
 d=c.CDP(page['webSocketDebuggerUrl'])
 mobile='--mobile' in sys.argv
 d.call('Emulation.setDeviceMetricsOverride',dict(width=390,height=780,deviceScaleFactor=2 if mobile else 1,mobile=mobile))
 d.call('Emulation.setTouchEmulationEnabled',dict(enabled=mobile))
 d.call('Page.navigate',dict(url=pagefile.as_uri()))
 for _ in range(120):
  if d.js("typeof makeWalk==='function' && document.readyState==='complete'"):break
  time.sleep(.25)
 else:raise TimeoutError('Game failed to initialize')
 d.ws.settimeout(100)
 result=d.js("makeWalk().catch(e=>e.stack)")
 print(result,flush=True)
 assert isinstance(result,dict) and not result['errors'] and result['repeat']['calls']<result['first']['calls']
 assert all(result[k] for k in ('dogReady','restored','advanced'))
 assert not mobile or result['compactGPU']
finally:
 edge.terminate()
 pagefile.unlink(missing_ok=True)
