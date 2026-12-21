/* Eye-level customer camera. All shop actions use the game's existing ray and path planner. */
function createWalkView({walkers,coolerDoors,counter,scene,stage,canvas,R,hemi,sun,LAMPS,sky,floor,tex,packTex,CATS,resize,interactCanvas,updateHover,noise,gy,selfMenu,state,art,lidArt,rbox}){
  const walkingFov=aspect=>76+12*THREE.MathUtils.smoothstep(1.25-aspect,0,.75);
  // Keep both ends of the entrance light box in frame on a tall phone.
  function entryFov(aspect,z){
    const normal=walkingFov(aspect);
    const wide=THREE.MathUtils.clamp(2*Math.atan(.51/aspect)*180/Math.PI,normal,104);
    return THREE.MathUtils.lerp(normal,wide,THREE.MathUtils.smoothstep(z,6.1,7.7))
  }
  let manualFov=null;
  const camera=new THREE.PerspectiveCamera(76,1,.10,85),body=document.body;
  const world=new THREE.Group(),originalFloor=floor.material;
  camera.layers.enable(SHOP_EYE);
  let tile;
  world.visible=false;scene.add(world);
  stage.insertAdjacentHTML('beforeend','<div id="walk-ui"><button>第一人稱 · First person</button><button>自己 · Me</button><button>購物籃 · Basket</button></div><div id="walk-help"></div>');
  const [toggle,me,bag]=stage.querySelectorAll('#walk-ui button'),help=stage.querySelector('#walk-help');
  let built=false,drag=null,step=0,lastStep=0,x=0,z=0,height=1.55,pitch=-.08,hint,wasPaying=false;
  let fx,store,surfaces,fixtures,actorFrame;
  const view={active:false,ready:false,camera,yaw:0,set,prepare,render,preview,overhead,packImage,flip:()=>fx?.flip(),gesture:(it,action)=>{if(view.active)fx.gesture(it,action)}};
  const hotButton=document.createElement('button');
  hotButton.textContent='熱食 · Hot food';hotButton.id='find-hot';bag.before(hotButton);
  // Action names remain visible in Chinese. Keyboard hints disappear on touchscreens.
  const glyph=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const icon={
    view:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
    me:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2z',
    food:'M2 12h20c-1 6-5 8-10 8S3 18 2 12M8 22h8M7 9c2-3-2-3 0-6M12 8c2-3-2-3 0-6M17 9c2-3-2-3 0-6',
    bag:'M2 10h20l-3 10H5zM6 10l4-7m8 7-4-7M9 14v3m6-3v3',
    clock:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0M12 6v6l4 2',
    money:'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h4',
    wallet:'M19 8V5L5 7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16V9H4m17 4h-6v4h6'
  };
  for(const key of ['clock','money','wallet']){
    stage.querySelector('#'+key).parentElement.insertAdjacentHTML('afterbegin',glyph(icon[key]))
  }
  function actionLabel(el,key,cn,en,shortcut){
    el.innerHTML=glyph(icon[key])+'<span>'+cn+'<small>'+en+'</small></span>'+(shortcut?'<kbd>'+shortcut+'</kbd>':'');
    el.title=cn+' · '+en+(shortcut?' ('+shortcut+')':'')
  }
  actionLabel(me,'me','自己','Me');
  actionLabel(hotButton,'food','熱食','Hot food','H');
  actionLabel(bag,'bag','購物籃','Basket','B');
  const badge=document.createElement('b');bag.append(badge);
  function visitHot(key){
    const {running,player:p,shelfFocus,pco}=state();
    if(!view.active||!running||shelfFocus||pco||p.state!=='walk')return;
    body.classList.remove('bag-open');view.hot.close();
    counter.goSpot({self:key,n:counter.SELF[key].n})
  };
  hotButton.onclick=()=>visitHot(counter.dryCup(state().player)?'water':'egg');
  toggle.onclick=()=>set(!view.active);
  me.onclick=()=>{body.classList.remove('bag-open');selfMenu()};
  bag.onclick=()=>body.classList.toggle('bag-open');
  const visit=document.createElement('div');
  visit.id='visit';
  stage.append(visit);
  let lastVisit='',routeState='',freeLook=false;
  function updateVisit(p,paid,pco,running){
    let text='',action='',extra='';
    if(running&&!pco){
      if(p.state==='walk'){
        if(p.basket.length){
          action='pJoinQ';text='結帳 · Check out';
        }else if(paid||p.entered&&p.z>5.45){
          action='leaveVisit';text=p.z>5.45?'結束 · Finish visit':'離店 · Leave';
          if(p.owned.length)extra='<button data-next="bag">已購商品 · Purchases</button>';
        }else if(!p.entered&&p.z>5.2&&!p.path.length){
          action='enter';text='進店 · Enter';
        }else if(!p.path.length&&!p.target){
          text='點選商品 · Select a product';
        }
      }else if(p.state==='queue'){action='bag';text='排隊中 · In line  '+(p.slot+1)}
      else if(['resting','floorsit'].includes(p.state)){action='standFloor';text='起身 · Stand up'}
      else text=({leaving:'離店中 · Leaving',trash:'垃圾分類 · Recycling',toseat:'前往座位 · Finding a seat',eating:'用餐中 · Eating',reading:'閱讀中 · Reading'})[p.state]||'';
    }
    const html=extra+(action?'<button data-next="'+action+'">'+text+'  →</button>':text?'<span>'+text+'</span>':'');
    if(lastVisit!==html){visit.innerHTML=html;lastVisit=html}
  }
  visit.onclick=e=>{
    const k=e.target.dataset.next,s=state();
    if(!k||!s.running||!view.active)return;
    if(k==='bag')bag.click();
    else {counter[k]();freeLook=false}
  };
  // First person loads only when chosen. A loading card appears at once and
  // names each step; the bar follows the bytes of the scripts, then the textures.
  const loading=document.createElement('div');loading.id='fp-loading';loading.hidden=true;
  loading.innerHTML='<div class="fp-card" role="status"><i class="fp-spin"></i><b></b><small></small><div class="fp-bar"><span></span></div><em></em></div>';
  body.append(loading);
  const [stepZh,stepEn,fill,percent]=['b','small','.fp-bar span','em'].map(s=>loading.querySelector(s));
  let shown=0;
  function progress(p,zh,en){
    if(zh){stepZh.textContent=zh;stepEn.textContent=en}
    shown=Math.max(shown,Math.min(1,p));fill.style.width=(shown*100).toFixed(1)+'%';percent.textContent=Math.round(shown*100)+'%'
  }
  const frame=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  // XHR progress counts transferred (compressed) bytes against Content-Length, so the
  // fraction stays right on GitHub Pages' gzip. Scripts run in order once all arrive.
  function download(src,bytes){
    return new Promise((ok,fail)=>{
      const x=new XMLHttpRequest();x.open('GET',src);
      x.onprogress=e=>{
        bytes.set(src,[e.loaded,e.lengthComputable?e.total:e.loaded]);
        let got=0,all=0;for(const [a,b] of bytes.values()){got+=a;all+=b}
        progress(.55*got/all)
      };
      x.onload=()=>x.status<300?ok(x.responseText):fail(Error(src+' '+x.status));
      x.onerror=()=>fail(Error(src));x.send()
    })
  }
  let preparing,scriptsReady=false,texturesBusy=false,texturesDone=null;
  THREE.DefaultLoadingManager.onStart=()=>texturesBusy=true;
  THREE.DefaultLoadingManager.onProgress=(url,done,total)=>{if(!view.ready&&shown>=.6&&shown<.78)progress(.6+.18*done/total)};
  THREE.DefaultLoadingManager.onLoad=()=>{texturesBusy=false;texturesDone?.()};
  function prepare(){
    return preparing??=(async()=>{
      shown=0;progress(0,'下載人物與商品','Downloading people and products');loading.hidden=false;
      if(!scriptsReady){
        const bytes=new Map(),code=await Promise.all(['models/cast.js','models/motion.js','models/footing.js','models/behavior.js','models/head.js','models/shape.js','models/actor.js','fp-fixtures.js'].map(src=>download(src,bytes)));
        for(const text of code){const s=document.createElement('script');s.textContent=text;document.head.append(s)}
        scriptsReady=true
      }
      progress(.56,'擺設商店','Setting up the shop');await frame();
      if(!built)build();
      progress(.6,'載入貼圖','Loading textures');
      if(texturesBusy)await new Promise(ok=>texturesDone=ok);
      progress(.78,'準備光影','Preparing lighting');await frame();
      // Start every shader against the final materials, lights and reflections, then
      // put the overhead scene back while the GPU builds them in parallel.
      shopReflections(R,scene);const reflections=scene.environment;
      store.set(true);world.visible=true;floor.material=tile;fixtures.group.visible=true;
      const programs=issueShaders(),maps=new Set();
      const materials=new Set();
      scene.traverseVisible(o=>{
        for(const m of [].concat(o.material||[]))if(m.visible)materials.add(m)
      });
      for(const m of materials)for(const v of Object.values(m))if(v?.isTexture)maps.add(v);
      fixtures.group.visible=false;
      store.set(false);world.visible=false;floor.material=originalFloor;scene.environment=null;
      await shadersBuilt(programs,f=>progress(.78+.1*f));
      // Upload textures in slices of ~25 ms so the card keeps moving.
      let slice=performance.now(),uploaded=0;
      progress(.88,'上傳貼圖','Uploading textures');
      for(const map of maps){
        R.initTexture(map);uploaded++;
        if(performance.now()-slice>25){
          progress(.88+.1*uploaded/maps.size);
          await new Promise(ok=>requestAnimationFrame(ok));slice=performance.now()
        }
      }
      progress(.99,'準備畫面','Preparing the view');await frame();
      scene.environment=reflections;store.set(true);world.visible=true;floor.material=tile;
      R.compile(scene,camera);fx.compile(R.compile.bind(R));floor.material=originalFloor;
      counter.oldFood.forEach(m=>m.visible=false);warm=true;
      progress(1);view.ready=true;loading.hidden=true
    })().catch(e=>{
      if(fixtures)fixtures.group.visible=false;
      preparing=null;loading.hidden=true;console.error('First-person load failed',e);throw e
    })
  }
  // three r149 reads a program's uniforms straight after linking it, which waits for
  // that one shader, so 96 programs compile one after another (~15 s on Direct3D).
  // With KHR_parallel_shader_compile, link everything first: the uniform read is
  // aborted while a program is still building, and repeated once all are done.
  const gl=R.getContext(),parallel=gl.getExtension('KHR_parallel_shader_compile');
  function issueShaders(){
    if(!parallel)return [];
    const pending={},checks=R.debug.checkShaderErrors,read=gl.getProgramParameter.bind(gl);
    R.debug.checkShaderErrors=false;
    gl.getProgramParameter=(p,k)=>{if(k===gl.ACTIVE_UNIFORMS&&!read(p,parallel.COMPLETION_STATUS_KHR))throw pending;return read(p,k)};
    // One material per call, so an aborted read skips nothing else. The abort is
    // caught inside the proxy scene's traverse, so R.compile still unwinds its
    // render-state stack. Objects that would build the same program are skipped.
    const issue=(sc,cam)=>{
      const lights=[],seen=new Set();sc.traverseVisible(o=>{if(o.isLight)lights.push(o)});
      let view;
      const one={isScene:true,fog:sc.fog,environment:sc.environment,traverseVisible:f=>lights.forEach(f),
        traverse:f=>{try{f(view)}catch(e){if(e!==pending)throw e}}};
      sc.traverse(o=>{for(const m of [].concat(o.material||[])){
        const g=o.geometry?.attributes||{},key=m.uuid+[o.isInstancedMesh,o.isSkinnedMesh,!!o.morphTargetInfluences,!!g.color,!!g.tangent,!!g.uv2].join();
        if(seen.has(key))continue;seen.add(key);
        view=Object.create(o);view.material=m;
        // Like three, draw transparent double-sided surfaces as a back pass and a front pass.
        if(m.transparent&&m.side===THREE.DoubleSide){
          for(const side of [THREE.BackSide,THREE.FrontSide]){m.side=side;R.compile(one,cam)}
          m.side=THREE.DoubleSide;m.needsUpdate=true
        }else R.compile(one,cam)
      }})
    };
    try{issue(scene,camera);fx.compile(issue)}
    finally{delete gl.getProgramParameter;R.debug.checkShaderErrors=checks}
    return R.info.programs.map(p=>p.program)
  }
  async function shadersBuilt(programs,report){
    for(;;){
      const done=programs.filter(p=>gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)).length;
      report(programs.length?done/programs.length:1);
      if(done===programs.length)break;
      await new Promise(ok=>requestAnimationFrame(ok))
    }
    for(const p of programs)if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error('THREE.WebGLProgram: link failed',gl.getProgramInfoLog(p))
  }
  function build(){
    surfaces=storeSurfaces(THREE,CATS);surfaces.fresh=freshPackages(THREE,CATS.find(c=>c.id==='fresh').items,tex,rbox);dressShop();
    // The shelf stock is built from the hand-held models, so the item rig comes first.
    fx=createImmersion({R,scene,camera,stage,noise,art,lidArt,rbox,state,surfaces});
    store=createNightStore({counter,scene,world,CATS,tex,rbox,tile,R,camera,surfaces,stock:fx.stock});view.terminal=createTerminal(counter,state,tex,fx,camera,noise);view.hot=createHotCounter(world,stage,fx,tex,state,counter,surfaces);
    fixtures=createWalkFixtures({world,CATS,doors:coolerDoors,grain:tile.uniforms.stoneMap.value,rbox});
    built=true
  }
  // Compile every shader and upload every texture on the first frame, not when each object first turns into view.
  let warm=false,shadowAge=0;
  const touch=matchMedia('(pointer:coarse)');
  function warmUp(){
    warm=true;R.compile(scene,camera);
    scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const v of Object.values(m))if(v?.isTexture)R.initTexture(v)})
  }
  function set(on){
    if(on===view.active)return;
    const {player}=state();
    if(on&&!view.ready){
      toggle.textContent='載入中 · Loading…';
      prepare().then(()=>state().running&&state().player&&set(true),()=>toggle.textContent='第一人稱 · First person');
      return
    }
    view.terminal?.close();fx?.reset();view.hot?.close();
    view.active=on;
    actorFrame?.people.clear();
    actorFrame=on?{people:new Map(),camera,dt:0}:null;
    shadowAge=Infinity;
    floor.material=on?tile:originalFloor;
    body.classList.toggle('walking',on);body.classList.remove('bag-open');
    if(on)actionLabel(toggle,'view','俯視','Overhead','V');
    else toggle.textContent='第一人稱 · First person';
    canvas.setAttribute('aria-label',on?'First person convenience store':'Isometric convenience store');
    drag=null;wasPaying=false;manualFov=null;camera.fov=walkingFov(stage.clientWidth/stage.clientHeight);routeState='';freeLook=false;
    stage.querySelector('#hover-tip').classList.add('hide');
    if(player)player.g.visible=!on;
    if(on){
      x=player.x;z=player.z;height=1.55+gy(z,x);
      const aspect=stage.clientWidth/stage.clientHeight;
      camera.fov=entryFov(aspect,z);
      const entranceYaw=THREE.MathUtils.lerp(.173,.51,THREE.MathUtils.smoothstep(aspect,.5,1.28));
      view.yaw=z>6?entranceYaw:z>3?.52:Math.atan2(x,z+1);pitch=z>6?(aspect>1?.205:.135):-.06;
      help.textContent=matchMedia('(pointer:coarse)').matches?'滑動環視 · Drag to look · Tap floor to walk':'WASD  Move    /    Drag  Look    /    E  Interact    /    B  Basket    /    V  View';
      help.style.opacity=1;clearTimeout(hint);hint=setTimeout(()=>help.style.opacity=0,6500)
    }else{scene.background=sky;scene.fog=clearFog}
    resize()
  }
  addEventListener('blur',()=>drag=null);
  addEventListener('keydown',e=>{
    const s=state();
    if(!s.running||s.mode!=='cust'||e.repeat||s.shelfFocus||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    if(e.code==='KeyV')toggle.click();
    if(!view.active)return;
    if(e.code==='Escape')view.terminal.close();
    if(e.code==='KeyB')bag.click();
    if(e.code==='KeyH')hotButton.click();
    if(e.code==='KeyU')visitHot('water');
    if(e.code==='KeyO')visitHot('oden');
    if(e.code==='Escape'){body.classList.remove('bag-open');view.hot.close()}
    if(e.code==='KeyE'){const r=canvas.getBoundingClientRect();interactCanvas({clientX:r.left+r.width/2,clientY:r.top+r.height/2})}
  });
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','wheel']){
    canvas.addEventListener(type,e=>{
      if(!view.active)return;
      e.stopImmediatePropagation();
      if(type==='wheel'){e.preventDefault();if(view.terminal.active)return;const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
        manualFov=THREE.MathUtils.clamp((manualFov??camera.fov)+delta*.045,40,Math.max(86,walkingFov(camera.aspect)));return}
      if(!state().running)return;
      if(type==='pointerdown'&&!drag){
        body.classList.remove('bag-open');canvas.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch,moved:false};
      }else if(!drag){if(type==='pointermove'&&!view.terminal.active)updateHover(e)}
      else if(e.pointerId===drag.id){
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(type==='pointermove'&&(drag.moved||Math.hypot(dx,dy)>5)){
          drag.moved=true;
          const p=state().player;if(p)p.conversation=null;
          view.terminal.close();view.hot.close();stage.querySelector('#hover-tip').classList.add('hide');
          const speed=3.4/Math.max(500,canvas.clientWidth);
          view.yaw=drag.yaw-dx*speed;pitch=THREE.MathUtils.clamp(drag.pitch-dy*speed,-1.35,1.21);
        }
        if(type==='pointerup'||type==='pointercancel'){
          const tap=!drag.moved&&type==='pointerup'&&e.button===0;drag=null;
          if(tap)interactCanvas(e)
        }
      }
    },{capture:true,passive:false})
  }
  const bulbs=[[0xffdfae,0xf1fffd,0xb6e4ff,0xffe2b9,0xc8f4ff],
               [0xffd6af,0xb8e1fd,0x95f8ff,0xffbf9e,0xaeeaff],
               [0xffcd96,0xffdbcd,0xf8c6ce,0xffb48d,0xbbd9ea]];
  let gait=0;
  const fog=new THREE.FogExp2(0x14243c,.043),back=new THREE.Color();
  // Zero-density fog of the same kind: overhead and eye level share one set of shader programs.
  const clearFog=new THREE.FogExp2(0,0);scene.fog=clearFog;
  function render(dt,w,h){
    const {player:p,cop,pco,night,reduced,running,shelfFocus,paid}=state();
    if(!p){set(false);return}
    const escort=p.arrested&&cop?.g.userData.escort;
    const dist=Math.hypot(x-p.x,z-p.z);x=p.x;z=p.z;
    // A close look belongs to the current stop. Ease back when walking resumes.
    if(dist>.001||escort)manualFov=null;
    view.terminal.tick(dt,p,running,reduced);
    if(view.terminal.active)manualFov=null;
    const conversation=p.conversation;
    if(conversation){
      const {w:person,chat}=conversation;
      if(person.chat!==chat||!person.g.parent||!person.g.visible||p.path.length||p.goal||p.target||shelfFocus||
        escort||p.state!=='walk'||view.terminal.active||view.hot.active)p.conversation=null;
      else if(!drag&&running&&!reduced&&chat.left>.36){
        const dx=x-person.x,dz=z-person.z,turn=Math.atan2(dx,dz)-view.yaw;
        const blend=1-Math.exp(-dt*6);
        view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
        const faceY=person.g.userData.faceY??(1.5+gy(person.z,person.x)-(person.sit?.38:0));
        const angle=Math.atan2(faceY-height,Math.max(.5,Math.hypot(dx,dz)));
        // Keep eyes in the upper third, clear of subtitles and the touch bar.
        pitch+=(angle-(w<h?.145:.139)-pitch)*blend
      }
    }
    const framing=p.conversation&&!reduced&&conversation.chat.left>.36?(w<h?54:43):entryFov(w/h,z);
    if(!escort&&!view.terminal.active)camera.fov+=((manualFov??framing)-camera.fov)*(reduced?1:1-Math.exp(-dt*6));
    step+=Math.min(dist,.17);
    if(step-lastStep>.68&&running){lastStep=step;noise(.085,330,.034)}
    height+=(1.55+gy(z,x)-(p.ground?.89:p.sit?.32:0)-height)*Math.min(1,dt*10);
    // Follow a tapped package as the shopper walks around the end of an aisle.
    if(escort){if(view.hot.active)view.hot.close();drag=null;body.classList.remove("bag-open")}
    view.hot.tick(dt,p);
    const key=p.target?.self||view.hot.active;
    const target=p.target?.mesh||shelfFocus?.mesh;
    // Follow automated errands. Looking around releases the camera until the next leg.
    const leg=pco?'register':p.state==='walk'&&p.goal&&!p.goal.w?'approach':p.state;
    if(leg!==routeState){routeState=leg;freeLook=false}
    if(drag?.moved)freeLook=true;
    if(!freeLook&&!drag&&!key&&!target&&running&&!reduced&&
       ['approach','queue','register','leaving','toseat','trash','eating','reading'].includes(leg)){
      let aim=p.path[0];
      // After crossing the threshold turn toward the stocked aisles.
      if(leg==='approach'&&p.goal?.entry&&z<4.98)aim={x:1.52,z:.3};
      if(leg==='register'||leg==='queue'&&!aim)aim={x:-5.9,z:1.2};
      if(p.sit&&!aim)aim={x,z:z+1};
      if(aim){
        const turn=Math.atan2(x-aim.x,z-aim.z)-view.yaw;
        const blend=1-Math.exp(-dt*5);
        view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
        pitch+=((p.sit?-.1:-.105)-pitch)*blend
      }
    }
    if(counter.SELF[key]&&!drag&&running){
      const waypoint=p.path.length&&Math.hypot(x+5,z-counter.SELF[key].spot.z)>1.65?p.path[0]:null;
      const aimZ=counter.SELF[key].spot.z+(key==='oden'?(w<h?.23:.064):0);
      const turn=Math.atan2(x-(waypoint?waypoint.x:-5),z-(waypoint?waypoint.z:aimZ))-view.yaw;
      const blend=reduced?1:1-Math.exp(-dt*6);
      view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      pitch+=((waypoint?-.1:Math.atan2((key==='water'?1.12:key==='oden'?1.01:1.14)-height,Math.hypot(x+5,z-counter.SELF[key].spot.z)))-pitch)*blend
    }
    if(target&&running&&!drag&&!reduced){
      const point=target.getWorldPosition(new THREE.Vector3()),dx=point.x-x,dz=point.z-z;
      const turn=Math.atan2(-dx,-dz)-view.yaw,blend=1-Math.exp(-dt*6);
      view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      pitch+=(Math.atan2(point.y-height,Math.hypot(dx,dz))-pitch)*blend
    }
    if(view.terminal.active){
      const point=view.terminal.aim,dx=point.x-x,dz=point.z-z;
      const turn=Math.atan2(-dx,-dz)-view.yaw,blend=reduced?1:1-Math.exp(-dt*10);
      view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      pitch+=(Math.atan2(point.y-height,Math.hypot(dx,dz))-pitch)*blend;
      const width=view.terminal.width;
      const distance=Math.hypot(dx,dz,point.y-height);
      const fov=2*Math.atan(width/(2*distance*Math.min(.81*w/h,.89)))*180/Math.PI;
      camera.fov+=(fov-camera.fov)*blend;
      stage.querySelector('#hover-tip').classList.add('hide')
    }
    if(escort){
      const dx=x-cop.x,dz=z-cop.z;
      const turn=Math.atan2(dx,dz)-view.yaw;
      const pull=escort.grip,wide=Math.min(1,w/h);
      const blend=reduced?1:1-Math.exp(-dt*(pull?16:6));
      view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      const lower=THREE.MathUtils.smoothstep(1.02-Math.hypot(dx,dz),.16,.45);
      pitch+=(-.026-pull*(.46+.096*lower)-pitch)*blend;
      camera.fov+=((75+pull*7+(1-wide)*13)-camera.fov)*blend;
    }
    gait+=((reduced?0:Math.min(1,dist/Math.max(.0001,dt*1.48)))-gait)*(1-Math.exp(-dt*11));
    const sway=.021*Math.sin(step*4.62)*gait;
    camera.position.set(x+sway*Math.cos(view.yaw),height+.016*Math.sin(step*9.24)*gait,z-sway*Math.sin(view.yaw));
    camera.rotation.set(pitch,view.yaw,-sway*.21,'YXZ');camera.aspect=w/h;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    p.g.visible=false;
    if(pco&&!wasPaying){body.classList.add('bag-open');document.querySelector('#panel').scrollTop=0}
    if(!pco&&wasPaying||shelfFocus)body.classList.remove('bag-open');
    wasPaying=!!pco;
    updateVisit(p,paid,pco,running);
    const count=String(p.basket.length);
    if(badge.textContent!==count)badge.textContent=count;
    bag.setAttribute('aria-expanded',String(body.classList.contains('bag-open')));
    shoot(dt,w,h,night,false)
  }
  function overhead(dt){
    if(!view.ready)return;
    floor.material=originalFloor;
    scene.background=sky;scene.fog=clearFog;
    view.hot.tick(dt,state().player||{});
    store.tick(dt,state().night)
  }
  // Compose the three menu shots in the playable store. No input, HUD or hand rig.
  const shots=[
    [4.84,1.43,4.23, .09,1.25,-.62, 61,.06],
    [5.74,1.31,8.06, 3.45,1.44,4.6, 60,1],
    [-3.29,1.48,3.1, -4.94,1.36,.91, 59,.81]
  ];
  function preview(dt,w,h){
    const [x,y,z,tx,ty,tz,fov,dusk]=shots[state().look];
    camera.position.set(x,y,z);
    camera.lookAt(tx,ty,tz);
    camera.aspect=w/h;
    camera.fov=fov+Math.max(0,1.2-w/h)*18;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    view.hot.tick(dt,{});
    shoot(dt,w,h,dusk,true)
  }
  function shoot(dt,w,h,night,title){
    floor.material=tile;
    back.copy(sky).lerp(fog.color,night*.8);scene.background=back;scene.fog=fog;
    const power=hemi.intensity,shade=hemi.color.getHex(),ground=hemi.groundColor.getHex(),sunPower=sun.intensity;
    hemi.color.setHex(0xc4ddfa);hemi.groundColor.setHex(0x976d59);hemi.intensity=.43-night*.115;sun.intensity=.41-night*.29;
    const profile=title?0:state().look;
    const lamps=LAMPS.map(l=>[l.intensity,l.color.getHex(),l.distance]);
    LAMPS.forEach((l,i)=>{l.distance=6.2;l.intensity=profile===2?.43:.49;l.color.setHex(bulbs[profile][i])});
    // Preview shares the camera, but only the player sees close-up performances.
    const frame=title?null:actorFrame;
    if(frame){
      const {running,player,pco}=state();
      frame.dt=running?dt:0;frame.player=player;frame.checkout=pco;
      frame.people.clear();
      frame.atTill=null;
      for(const w of walkers()){
        frame.people.set(w.g,w);
        if(w.state==='queue'&&w.slot===0&&!w.path.length)frame.atTill=w
      }
    }
    store.tick(dt,night,frame);
    if(!title&&!warm)warmUp();
    // The sun's projection is independent of head turns. On touch screens,
    // refresh moving shadows at 20 Hz while the camera still renders every frame.
    const shadow=sun.shadow,automatic=shadow.autoUpdate;
    if(touch.matches&&automatic){
      shadowAge+=dt;
      shadow.autoUpdate=false;
      if(shadowAge>=.05){
        shadow.needsUpdate=true;
        shadowAge=Number.isFinite(shadowAge)?shadowAge%.05:0;
      }
    }
    // The menu preview uses this same camera. Limit the close-up fixtures to
    // the actual walk, even after a switch back to the map or the title.
    try{
      if(title)fx.renderScene(dt,night);
      else{
        fixtures.update(night);
        fixtures.group.visible=view.active;
        fx.render(dt,w,h,step)
      }
    }finally{
      fixtures.group.visible=false;
      shadow.autoUpdate=automatic;
      hemi.color.setHex(shade);hemi.groundColor.setHex(ground);hemi.intensity=power;sun.intensity=sunPower;
      LAMPS.forEach((l,i)=>{l.distance=lamps[i][2];l.intensity=lamps[i][0];l.color.setHex(lamps[i][1])})
    }
  }
  // Crop the same atlas cells used by the physical packages for basket rows.
  // Keep the original illustrated fallback for unprinted items and low detail.
  const productImages=new WeakMap();
  function packImage(it){
    if(!view.active)return null;
    if(productImages.has(it))return productImages.get(it);
    const map=surfaces.label(it)??surfaces.fresh(it)?.print;
    if(!map?.image?.width)return null;
    const {image,repeat,offset}=map,w=image.width*repeat.x,h=image.height*repeat.y;
    const cv=document.createElement('canvas');cv.width=cv.height=256;
    const scale=256/Math.max(w,h),g=cv.getContext('2d');
    g.fillStyle='#f5f2eb';g.fillRect(0,0,256,256);
    g.drawImage(image,offset.x*image.width,(1-offset.y-repeat.y)*image.height,w,h,
      (256-w*scale)/2,(256-h*scale)/2,w*scale,h*scale);
    const url=cv.toDataURL('image/webp',.92);
    productImages.set(it,url);return url
  }
  function dressShop(){
    tile=new THREE.ShaderMaterial({
      extensions:{derivatives:true},
      uniforms:{storeLight:{value:surfaces.light},stoneMap:{value:shopGrain(THREE)}},
      vertexShader:`varying vec3 pos;
        void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
      fragmentShader:`uniform sampler2D storeLight,stoneMap;varying vec3 pos;
        float rect(vec2 p,vec2 b){return length(max(abs(p)-b,0.));}
        void main(){
          vec2 p=pos.xz, uv=p/.72, edge=abs(fract(uv)-.5);
          vec2 footprint=max(fwidth(uv),vec2(.001));
          vec2 width=max(footprint*.5,vec2(.004));
          vec2 grout=smoothstep(.495-width,.495+width,edge)*min(vec2(1.),.010/footprint);
          float seam=max(grout.x,grout.y);
          vec3 stone=texture2D(stoneMap,p/1.7).rgb-.5;
          float tint=texture2D(stoneMap,floor(uv)*.133).r-.5;
          vec3 c=vec3(.343,.34,.314)+.047*stone.r+.081*stone.b+.051*tint;
          float d=rect(vec2(mod(p.x+3.,3.)-1.5,p.y+.9),vec2(.48,1.7));
          if(p.x< -3.||p.x>6.)d=9.;
          d=min(d,min(abs(p.y+4.05),rect(p-vec2(-5.,1.2),vec2(.5,2.3))));
          c*=1.-.53*exp(-d*4.3)-.23*seam;
          vec2 refl=p+(p-cameraPosition.xz)*(3.05/cameraPosition.y);
          float lamp=rect(mod(refl+1.5,3.)-1.5,vec2(.23,.91));
          float glint=exp(-lamp*(8.+4.*stone.g))*.155+exp(-lamp*1.8)*.081;
          float waterline=abs(p.y+3.72);
          float stripe=abs(mod(refl.x-.5,1.2)-.6);
          c+=vec3(.024,.091,.126)*exp(-waterline*.86)*(1.+exp(-stripe*6.))*smoothstep(.5,1.,p.x);
          c*=.81+texture2D(storeLight,p/16.+.5).rgb*.82;
          glint*=(1.-seam)*(1.-stone.g*.56);
          c+=vec3(.027)*4.*seam*(1.-seam);
          c+=vec3(.035,.067,.09)*exp(-abs(p.y+3.65)*1.8);
          c+=vec3(.19,.092,.024)*exp(-length(p-vec2(-4.6,-2.55))*1.6);
          c+=vec3(.09,.058,.02)*exp(-length(p-vec2(-4.,1.))*.7);
          c+=vec3(.9,1.,1.)*glint*smoothstep(.05,1.2,d);
          c+=vec3(.025,.06,.095)*smoothstep(2.,5.,p.y);
          gl_FragColor=vec4(c,1.);
        }`
    });
    const cube=new THREE.BoxGeometry(),quad=new THREE.PlaneGeometry(),palette=new Map();
    function box(x,y,z,w,h,d,color){
      if(!palette.has(color))palette.set(color,new THREE.MeshBasicMaterial({color}));
      const m=new THREE.Mesh(cube,palette.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);world.add(m);return m
    }
    function print(map,x,y,z,w,h,angle=0,parent=world){
      const m=new THREE.Mesh(quad,new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,alphaTest:.35}));
      m.position.set(x,y,z);m.scale.set(w,h,1);m.rotation.y=angle;parent.add(m);return m
    }
    function sign(title,sub,bg,fg='#fff8df'){
      return tex(768,192,g=>{
        g.fillStyle=bg;g.fillRect(0,0,768,192);g.fillStyle=fg;
        g.fillRect(24,22,6,148);g.font='900 78px Microsoft JhengHei, sans-serif';g.fillText(title,56,104,680);
        g.font='bold 34px Arial';g.fillText(sub,60,158,670)
      })
    }
    // Diffuser ribs and powder-coated steel, recessed above the acoustic tiles.
    const diffuser=tex(96,384,(g,w,h)=>{
      g.fillStyle='#aeb7b6';g.fillRect(0,0,w,h);
      for(const x of [1,49]){
        const light=g.createLinearGradient(x,0,x+46,0);
        light.addColorStop(0,'#a1b1a8');light.addColorStop(.13,'#f2faf5');
        light.addColorStop(.47,'#ffffff');light.addColorStop(.8,'#fefff8');light.addColorStop(1,'#c8d3d0');
        g.fillStyle=light;g.fillRect(x,2,46,h-4)
      }
      g.fillStyle='#b1b9bd52';for(let i=0;i<h;i+=6)g.fillRect(0,i,w,1)
    });
    // Suspended acoustic ceiling with recessed luminous panels and ventilation grilles.
    const ceiling=tex(512,512,g=>{
      g.fillStyle='#aebebb';g.fillRect(0,0,512,512);
      for(let i=0;i<4;i++){g.fillStyle=['#e1e5dd','#e9eae1','#d9e1dc','#e2e7df'][i];g.fillRect(i%2*256+2,(i>>1)*256+2,252,252)}
      g.fillStyle='#64767633';for(let i=0;i<4200;i++)g.fillRect(i*171%509,i*i*37%503,1.6,1.6)
    });
    ceiling.wrapS=ceiling.wrapT=THREE.RepeatWrapping;ceiling.repeat.set(7,5);
    print(ceiling,.25,3.12,0,14.6,10.1).rotation.x=Math.PI/2;
    for(const x of [-5.9,-3,0,3,6])for(const z of [-3,-.05,2.92]){
      box(x,3.085,z,.55,.06,1.95,0x879794);
      box(x,3.05,z,.51,.024,1.89,0x66706e);
      print(diffuser,x,3.035,z,.49,1.87).rotation.x=Math.PI/2
    }
    for(const x of [-4.5,1.5,4.5])for(let j=0;j<9;j++)box(x,3.105,1.4+j*.042,.61,.02,.018,0x667471);
    box(.25,2.91,5,14.6,.44,.14,0x086e64);box(.25,2.7,5,14.6,.055,.16,0xffc349);
    box(7.49,2.91,0,.14,.44,10,0x086e64);
    for(let i=0;i<6;i++)box(-6.95+i*1.81,1.55,5,.048,2.35,.08,0x839798);
    for(let i=-5;i<=5;i+=2)box(7.46,1.55,i,.065,2.35,.065,0x839798);
    // Only the eye-level camera should see the roof and window structure.
    for(const mesh of world.children)mesh.layers.set(SHOP_EYE);
    const tags=new Map();
    for(const [i,cat] of CATS.filter(c=>c.shelf!==undefined).entries()){
      const x=cat.shelf;
      for(const dx of [-.48,.48])box(x+dx,2.8,.89,.012,.62,.012,0x485954);
      box(x,2.49,.89,1.48,.38,.05,0x16383b);
      print(sign('0'+(i+1)+'  '+cat.n,cat.en.toUpperCase(),['#b13728','#08675f','#245075'][i]),x,2.49,.922,1.46,.365);
      for(const mesh of world.children.slice(-4))mesh.layers.set(SHOP_EYE);
      const promo=tex(920,232,g=>{
        const shade=['#982e21','#a33a20','#15405a'][i];
        g.fillStyle=shade;g.fillRect(0,0,920,232);
        g.fillStyle='#fff6df';g.fillRect(0,0,244,232);
        g.fillStyle=shade;g.font='bold 68px Arial';g.fillText('24',29,105);
        g.font='bold 29px Arial';g.fillText('CORNER',31,151);
        g.fillStyle='#fff7df';g.font='900 74px Microsoft JhengHei';g.fillText(['人氣零食','深夜食堂','生活補給'][i],289,111);
        g.font='bold 27px Arial';g.fillText(['SNACK SELECTION','HOT NOODLES','EVERYDAY GOODS'][i],292,170);
        g.fillStyle='#ffce68';g.fillRect(813,0,17,232);g.fillRect(840,0,5,232)
      });
      print(promo,x,1.39,.768,.921,.24);
      for(let t=0;t<3;t++){
        const strip=tex(960,64,g=>{
          g.fillStyle='#293132';g.fillRect(0,0,960,64);
          for(let k=0;k<4;k++){
            const it=cat.items[(k+t)%cat.items.length];
            g.fillStyle='#fff8dc';g.fillRect(240*k+6,4,224,56);
            g.fillStyle='#262622';g.font='bold 24px Microsoft JhengHei';g.fillText(it.n,240*k+13,39,130);
            g.fillStyle='#9f2716';g.font='bold 34px Arial';g.fillText('$'+it.p,k*240+150,44,78)
          }
        });
        print(strip,x,.092+t*.38,.825,.91,.056)
      }
      for(const m of cat.meshes){
        const {it,side,t}=m.userData;
        if(side){
          if(!tags.has(it))tags.set(it,tex(160,48,g=>{g.fillStyle='#fffcdf';g.fillRect(0,0,160,48);g.fillStyle='#17353a';g.font='bold 22px Arial';g.fillText(it.n,3,29,91);g.fillStyle='#b3251e';g.font='bold 30px Arial';g.fillText('$'+it.p,96,34,63)}));
          print(tags.get(it),x+side*.499,.115+t*.35,m.userData.z,.185,.055,side*Math.PI/2)
        }
      }
    }
    // Printed covers on the window rack. Photos come from images the shop already loads.
    const pics={};for(const k of ['fresh-atlas','homes','street','evening'])(pics[k]=new Image()).src='models/'+k+'.webp';
    const issues={
      '日報':['street',[.12,.05,.5,.8],['北市捷運 新線明年通車','寒流來襲 週末探 9 度']],
      '晚報':['homes',[.4,.1,.5,.8],['老公寓 都更 有望','夜市 人潮 回流']],
      '財經週刊':['homes',[.62,0,.24,.6],['台股 站上新高','年終 怎麼存','2027 房市展望'],'#ffd23f','#1f3a5f'],
      '時尚月刊':['evening',[.52,.01,.4,.5],['冬季穿搭 120 款','皮衣這樣挑','街拍特輯'],'#c2185b'],
      '漫畫週刊':[null,0,['新連載！','超人氣 3 篇','附錄 貼紙'],'#ffe94d'],
      '美食雜誌':['fresh-atlas',[.005,.25,.2,.25],['巷弄小吃 50 選','便當之最'],'#ffe2a8'],
      '八卦週刊':['homes',[.445,.02,.12,.3],['獨家直擊','深夜現身巷口超商','本刊 全程跟拍'],'#ffe600']
    };
    const covers=new Map(),zh='"Microsoft JhengHei","Noto Sans TC",sans-serif';
    function photo(g,key,[sx,sy,sw,sh],w,h,y=0){
      const im=pics[key];if(!im?.naturalWidth)return;
      g.drawImage(im,sx*im.naturalWidth,sy*im.naturalHeight,sw*im.naturalWidth,sh*im.naturalHeight,0,y,w,h)
    }
    function cover(it){
      const [key,crop,lines,accent,tint]=issues[it.n],light=key==='evening';
      if(it.k==='paper')return tex(300,250,(g,w,h)=>{
        g.fillStyle='#efebdf';g.fillRect(0,0,w,h);g.fillStyle='#16181b';
        g.font='900 46px '+zh;g.fillText(it.n,12,48);g.font='bold 10px Arial';g.fillText('2026 · 12 · 19   /   NT$'+it.p,150,44);
        g.fillRect(12,58,w-24,3);g.font='900 21px '+zh;g.fillText(lines[0],12,88,w-24);
        g.save();g.filter='grayscale(1) contrast(1.1)';g.translate(12,0);photo(g,key,crop,150,112,100);g.restore();
        g.font='bold 13px '+zh;g.fillText(lines[1],170,114,w-182);
        g.fillStyle='#8d8a82';for(let y=124;y<h-8;y+=7)g.fillRect(y<212?170:12,y,y<212?w-182:w-24,2)
      });
      return tex(256,320,(g,w,h)=>{
        g.fillStyle=it.c;g.fillRect(0,0,w,h);
        if(key){
          photo(g,key,crop,w,h);
          if(tint){g.globalCompositeOperation='color';g.globalAlpha=.55;g.fillStyle=tint;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';g.globalAlpha=1}
        }else{
          // Comic issue: speed lines and a halftone field instead of a photo.
          g.fillStyle='#fff6';for(let a=0;a<6.28;a+=.13){g.beginPath();g.moveTo(128,190);g.lineTo(128+400*Math.cos(a),190+400*Math.sin(a));g.lineTo(128+400*Math.cos(a+.05),190+400*Math.sin(a+.05));g.fill()}
          g.fillStyle='#c2410c66';for(let y=96;y<h;y+=9)for(let x=(y/9%2)*4.5;x<w;x+=9){g.beginPath();g.arc(x,y,1+y/90,0,7);g.fill()}
          g.strokeStyle='#1b1b1b';g.lineWidth=5;g.strokeRect(14,98,104,96);g.strokeRect(126,98,116,150)
        }
        const shade=g.createLinearGradient(0,0,0,h);
        for(const [t,c] of [[0,'#0000006b'],[.3,'#0000'],[.62,'#0000'],[1,'#000000b0']])shade.addColorStop(t,c);
        if(!light){g.fillStyle=shade;g.fillRect(0,0,w,h)}
        g.fillStyle=light?'#2a0d18':'#fff';g.font='900 62px '+zh;g.fillText(it.n.slice(0,2),12,66,w-24);
        g.font='bold 11px Arial';g.fillText('2026 · 12   /   NO.'+(1100+it.p),14,84);
        g.shadowColor=light?'#fff':'#000b';g.shadowBlur=5;
        lines.forEach((s,i)=>{g.fillStyle=i?light?'#2a0d18':'#fff':accent;g.font=(i?'bold 19px ':'900 31px ')+zh;g.fillText(s,14,h-110+i*30+(i?6:0),w-28)});
        g.shadowBlur=0;g.fillStyle='#fff';g.fillRect(w-62,h-44,50,34);g.fillStyle='#111';
        for(let x=w-58;x<w-16;x+=2+x%3)g.fillRect(x,h-41,1+x%2,20);
        g.font='bold 9px Arial';g.fillText('NT$'+it.p,w-58,h-13)
      })
    }
    for(const im of Object.values(pics))im.onload=()=>covers.forEach(m=>m.map.redraw());
    for(const m of CATS.find(c=>c.id==='mag').meshes){
      const it=m.userData.it;
      if(!covers.has(it))covers.set(it,new THREE.MeshStandardMaterial({map:cover(it),roughness:it.k==='paper'?.85:.36}));
      const page=new THREE.Mesh(quad,covers.get(it));
      page.scale.set(.35,m.userData.t?.392:.292,1);page.position.z=-.0158;page.rotation.y=Math.PI;m.add(page)
    }
    const overheadStart=world.children.length;
    print(sign('收銀台','CHECKOUT   /   24H','#106455'),-4.82,2.38,1.2,2,.5,Math.PI/2);
    for(const z of [.4,2])box(-4.82,2.88,z,.013,.48,.013,0x365153);
    print(sign('冷 藏 飲 品','CHILLED DRINKS','#084e54'),3.5,2.49,-3.88,1.24,.3);
    box(0,-.35,6,62,.04,52,0x242c3a);
    print(sign('轉角 24','OPEN ALL NIGHT','#086e65'),7.38,2.32,1.5,1.45,.36,-Math.PI/2);
    for(const mesh of world.children.slice(overheadStart))mesh.layers.set(SHOP_EYE)
  }
  return view
}
