// Per-actor motion history exists only during a first-person visit. Gameplay
// owns the path, dialogue and inventory. This layer only reads their timing.
function walkBehavior(rig,g,frame,time,seated,identity){
  const {clamp,smoothstep}=THREE.MathUtils;
  const w=frame.people.get(g),dt=frame.dt,yaw=g.rotation.y;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const seed=identity*1.23+g.id*.714;
  let m=rig.behavior;
  if(!m||m.visit!==frame||Math.hypot(g.position.x-m.x,g.position.z-m.z)>.65){
    m=rig.behavior={visit:frame,feet:[{},{}],yaw,turn:0,look:0,pitch:0,lean:0,speed:0,weight:0,
      breath:0,mouth:0,voice:0,word:'',attention:0,eyeX:0,eyeY:0,arm:0,reach:0,height:1.28,
      scanning:0,sweep:0,low:0,stepIn:0};
    m.x=g.position.x;m.z=g.position.z
  }
  if(!dt)return m;
  const follow=(k,target,rate)=>m[k]+=(target-m[k])*(1-Math.exp(-dt*rate));
  const speed=Math.min(2.4,Math.hypot(g.position.x-m.x,g.position.z-m.z)/dt);
  const delta=wrap(yaw-m.yaw),accel=clamp((speed-m.speed)*.1,-.085,.085);
  follow('speed',speed,10);follow('turn',clamp(delta/dt,-4,4),12);
  follow('lean',accel,7);
  m.yaw=yaw;m.x=g.position.x;m.z=g.position.z;
  const talk=!!w?.chat||frame.player?.conversation?.w?.g===g;
  const active=w?.sayT>0&&w.sayText&&!/^[（(…]/.test(w.sayText);
  // A syllable opens the jaw after the consonant. Vary the vowel length
  // and leave the mouth closed through punctuation and silent reactions.
  if(active&&(m.word!==w.sayText||w.speechOrder!==m.line||w.sayT>m.remaining+.001)){
    m.word=w.sayText;m.line=w.speechOrder;m.speech=[...w.sayText].filter(c=>c.trim());
    // Some lines stay on screen until the player acts. Speak those once.
    m.length=Number.isFinite(w.sayT)?w.sayT:clamp(m.speech.length*.21,.65,3.4);
    m.elapsed=0
  }
  let jaw=0,stress=0;
  if(active){
    const elapsed=m.elapsed=Number.isFinite(w.sayT)?m.length-w.sayT:Math.min(m.length,m.elapsed+dt);
    const u=clamp(elapsed/m.length,0,1);
    const count=clamp(m.speech.length,2,Math.max(2,Math.floor(m.length*6.1)));
    const beat=u*count,idx=Math.min(m.speech.length-1,Math.floor(Math.floor(beat)*m.speech.length/count));
    if(!/[，。、!！?？….,]/.test(m.speech[idx])){
      const f=beat%1;
      stress=(.76+.24*Math.cos(4.31*Math.floor(beat)+seed))*smoothstep(m.length-elapsed,0,.16);
      jaw=stress*smoothstep(f,.02,.36)*(1-smoothstep(f,.49,.98));
      stress*=smoothstep(elapsed,0,.14)
    }
  }else m.word='';
  m.remaining=w?.sayT||0;
  follow('mouth',jaw,32);follow('voice',stress,9);

  const task=w?.job,working=task?.phase==='work',shopping=w?.state==='shop'&&!w.path?.length;
  const staff=g.userData.wardrobe?.staff;
  const atRegister=staff&&!task&&!w?.moving&&w?.home&&Math.hypot(w.x-w.home.x,w.z-w.home.z)<.24;
  // Look into the turn before the feet stop at a shelf.
  const target=w?.path?.[0];
  const arriving=w?.state==='shop'&&w.path?.length===1
    ?1-smoothstep(Math.hypot(target.x-w.x,target.z-w.z),.06,.71):0;
  const browsing=shopping?1:arriving;
  if(browsing&&m.pick!==w.cur){
    m.pick=w.cur;
    const cat=w.cur?.cat,stock=cat?.meshes;
    // Match takeItem's preferred stock and fallback order. The meshes have
    // different shelf spacings in the aisle, fridges and magazine stand.
    let item=stock?.[cat.stock-1];
    if(stock&&w.cur.pref)for(let i=cat.stock-1;i>=0;i--){
      if(stock[i].userData.it===w.cur.pref){item=stock[i];break}
    }
    const centre=item?.getWorldPosition?.(new THREE.Vector3());
    m.height=clamp(centre?.y??(.27+(item?.userData.t??3)*.35),.64,1.65)
  }else if(!browsing){
    m.pick=null;
    if(m.reach<.02)m.height=1.28
  }
  const work=working?Math.sin(Math.PI*clamp(task.t/(task.pack?2.6:task.help?2.2:1.3),0,1))**2:0;
  follow('reach',Math.max(g.userData.reach||0,work*.91),22);
  follow('low',m.reach*(1-smoothstep(m.height,.64,1.21)),12);
  const step=shopping&&w.cur?.cat?.shelf!=null&&!rig.sling?.visible;
  follow('stepIn',step?smoothstep(m.reach,.02,.86):0,23);
  // Each pass across the main scan bed ends at the game's actual scan beep.
  // Other customers use the staffed register's automatic checkout timing.
  const till=atRegister&&staff===6?frame.checkout:null;
  const serving=atRegister&&(staff===6?frame.atTill:w.reg&&!w.reg.c.path.length);
  const scanning=till?till.scanned<frame.player.basket.length:!!serving;
  const stroke=till?till.t/.45:time*(staff===7?1/.6:1.4);
  follow('scanning',scanning?1:0,10);
  follow('sweep',scanning?Math.sin(stroke*Math.PI*2):0,20);
  follow('arm',atRegister?(scanning?1:serving?.76:talk?.35:.24+.13*Math.sin(time*.9+seed)):0,7);
  const dx=frame.camera.position.x-g.position.x,dz=frame.camera.position.z-g.position.z;
  const range=Math.hypot(dx,dz),bearing=wrap(Math.atan2(dx,dz)-yaw);
  const notices=range<2.8&&Math.abs(bearing)<1.05&&!shopping&&!working&&!w?.moving;
  const engage=talk||active&&w.directSpeech;
  const interest=engage?1:notices&&atRegister?.73:notices?.29:0;
  follow('attention',interest*(1-.87*m.scanning),engage?10:5);
  const shift=time*(.41+.045*Math.sin(seed))+seed;
  const scan=Math.sin(shift*1.6)*.144+.049*Math.sin(shift*3.21);
  const ahead=target?wrap(Math.atan2(target.x-w.x,target.z-w.z)-yaw):0;
  const moving=rig.stride;
  const shelf=browsing&&w.look?wrap(Math.atan2(w.look.x-w.x,w.look.z-w.z)-yaw):0;
  const aim=scan*(1-.77*moving)+.34*clamp(ahead,-1,1)+.044*m.turn;
  // Eyes acquire a new target first, then the head, then the shoulders.
  const gaze=clamp(bearing,-.84,.84)*m.attention+
    (1-m.attention)*(aim*(1-.85*browsing)+.55*clamp(shelf,-1,1)*browsing+.1*m.sweep);
  const incline=browsing?Math.atan2(1.53-m.height,.95)*browsing:working?.36:atRegister?.26+.16*m.scanning:.038;
  const level=clamp(Math.atan2((g.userData.faceY||1.59)-frame.camera.position.y,Math.max(.65,range)),-.32,.32);
  const down=incline*(1-m.attention)+level*m.attention;
  follow('eyeX',clamp(gaze-m.look,-.28,.28),29);
  follow('eyeY',clamp(down-m.pitch,-.22,.22),25);
  follow('look',gaze,8);follow('pitch',down,8);
  follow('weight',seated?0:Math.tanh(Math.sin(shift)*2.1)*(1-moving)*.019,2.4);
  m.breath=(.006+.002*Math.sin(seed))*Math.sin(time*(1.48+.18*Math.sin(seed))+seed);
  return m
}
