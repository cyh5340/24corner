// Self-service counter for the eye-level camera. Inventory is shared with the overhead shift.
function createHotCounter(world,stage,fx,tex,state,{dryCup,waterDone,SELF,EGGS,EGG_N,ODEN,DOGS,ODCAP,SACK_CAP,bagged,toast,spotAct,goSpot},surfaces){
  const $=q=>stage.querySelector(q);
  const T=THREE,root=new T.Group(),foods=[],eggs=[],dogs=[],steam=[];
  world.add(root);
  const panel=document.createElement('div');
  panel.id='serve';panel.hidden=true;stage.append(panel);
  const steel=new T.MeshPhongMaterial({color:0x858989,specular:0xe8eff9,shininess:72});
  const broth=new T.MeshPhongMaterial({color:0x734017,specular:0xffdea9,shininess:95});
  const sphere=new T.SphereGeometry(1,22,16),cube=new T.BoxGeometry();
  function part(geo,mat,x,y,z,a,b,c,key,index){
    const m=new T.Mesh(geo,mat);root.add(m);m.position.set(x,y,z);m.scale.set(a,b,c);
    if(key){m.userData.serve={key,index};foods.push(m)}
    return m
  }
  function food(color){
    const map=tex(256,128,(g,w,h)=>{
      g.fillStyle=color;g.fillRect(0,0,w,h);
      for(let i=0;i<3400;i++){
        g.fillStyle=i%2?'#24090435':'#ffdfbf25';
        g.fillRect(Math.random()*w,Math.random()*h,2,1.5)
      }
    });
    return new T.MeshPhongMaterial({map,bumpMap:map,bumpScale:.001,shininess:29,specular:0x674932})
  }
  const shells=['#bb7c46','#95592f','#d39960','#714125'].map(food);
  part(new T.CylinderGeometry(.226,.23,.012,48),broth,-5,1.238,-3.05,1,1,1,'egg');
  part(new T.TorusGeometry(.238,.012,10,64),steel,-5,1.252,-3.05,1,1,1,'egg').rotation.x=Math.PI/2;
  for(let i=0;i<EGG_N;i++){
    const r=i<9?.163:.076,a=i<9?i*2*Math.PI/9:(i-9)*2*Math.PI/5;
    const m=part(sphere,shells[i%4],-5+Math.cos(a)*r,1.251,-3.05+Math.sin(a)*r,.037,.039,.049,'egg',i);
    m.rotation.set(i*.31,-a,.21);eggs.push(m)
  }
  const links=['#ae4826','#ca6537','#803720'].map(food);
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const m=part(new T.CapsuleGeometry(.032,.158,8,18),links[i],-5.16+j*.107,1.163,-4.002+i*.202,1,.86,1,'dog',i);
    m.rotation.x=Math.PI/2;dogs.push({m,i,j})
  }
  part(cube,broth,-5,1.151,-2.35,.413,.018,.65,'oden');
  const pieces=['#ebdabe','#482313','#e19d52','#c69b74','#ffe2b7','#ffba29','#dfa655','#bd7033'].map(food);
  const trays=[];
  const pink=food('#e78375');
  const disk=new T.CylinderGeometry(1,1,1.5,24);
  for(let i=0;i<8;i++){
    const x=-5.103+(i%2)*.206,z=-2.594+Math.floor(i/2)*.163;
    for(let j=0;j<2;j++){
      const geometry=i===1||i===6?cube:i===0||i===4||i===5?disk:sphere;
      const m=part(geometry,pieces[i],x+j*.09-.045,1.17,z,.044,.037,.061,'oden',i);
      trays.push(m);
      if(geometry===cube)m.scale.multiplyScalar(1.65);
      if(i===4){
        const ring=new T.Mesh(new T.TorusGeometry(.50,.09,6,24),pink);
        ring.position.y=.76;ring.rotation.x=Math.PI/2;ring.userData.serve=m.userData.serve;m.add(ring)
      }
      m.rotation.y=.13*Math.sin(j+i)
    }
  }
  for(let i=0;i<5;i++)part(cube,steel,-5,1.18,-2.676+i*.163,.428,.066,.008,'oden');
  for(let i=0;i<3;i++)part(cube,steel,-5.21+.21*i,1.18,-2.35,.008,.066,.658,'oden');
  const vapor=tex(64,64,g=>{
    const grad=g.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'white');grad.addColorStop(1,'transparent');g.fillStyle=grad;g.fillRect(0,0,64,64)
  });
  for(let i=0;i<18;i++){
    const puff=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,depthWrite:false}));
    root.add(puff);steam.push(puff)
  }
  for(const [key,title,en,price] of [['dog','熱狗','HOT DOGS','30+'],['egg','茶葉蛋','TEA EGGS','13'],['oden','關東煮','ODEN','12+']]){
    const z=SELF[key].spot.z;
    const label=tex(512,175,g=>{
      g.fillStyle='#171e1c';g.fillRect(0,0,512,175);
      g.fillStyle='#f7deaf';g.font='bold 65px Microsoft JhengHei';g.fillText(title,26,83);
      g.font='bold 29px Arial';g.fillText(en,28,138);
      g.fillStyle='#e4ac65';g.font='bold 54px Arial';g.fillText('$'+price,350,103)
    });
    part(new T.PlaneGeometry(.641,.215),new T.MeshBasicMaterial({map:label}),-5.33,1.608,z,1,1,1,key).rotation.y=Math.PI/2;
    part(cube,steel,-5.36,1.26,z,.026,.622,.028);
    part(cube,steel,-4.637,.914,z,.021,.065,.69,key)
  }
  const heat=new T.PointLight(0xffba68,.81,2.95,1.5);
  heat.position.set(-4.74,1.94,-2.97);root.add(heat);
  // Boiler front faces +X, with both controls on the actual machine.
  let flow=false,unlocked=0;
  const black=new T.MeshPhongMaterial({color:0x202428,shininess:48});
  const ivory=new T.MeshPhongMaterial({color:0xfff3d6,side:T.DoubleSide});
  const metal=tex(512,512,g=>{
    g.fillStyle='#a5abad';g.fillRect(0,0,512,512);
    for(let i=0;i<512;i++){g.fillStyle=i%3?'#090f191a':'#ffffff24';g.fillRect(0,i,512,1)}
  });
  const brushed=new T.MeshPhongMaterial({map:metal,shininess:62,specular:0x9ca1a7});
  const face=(x,y,z,w,h,draw,action)=>{
    const map=tex(512,192,draw);
    const m=part(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z,1,1,1,'water',action);
    m.rotation.y=Math.PI/2;return m
  };
  const unit=(x,y,z,w,h,d,m=brushed)=>part(cube,m,x,y,z,w,h,d,'water');
  unit(-5.076,1.303,-1.6,.386,.7,.515);
  unit(-4.865,1.452,-1.6,.173,.38,.52);
  unit(-4.817,.978,-1.6,.286,.046,.455,black);
  unit(-5,1.659,-1.6,.54,.029,.54,black);
  for(let i=0;i<15;i++)unit(-4.788,1.006,-1.8+i*.028,.206,.009,.01);
  for(const s of [-1,1])unit(-4.898,1.12,-1.6+s*.229,.067,.29,.021);
  face(-4.776,1.54,-1.6,.475,.177,g=>{
    g.fillStyle='#0c171a';g.fillRect(0,0,512,192);
    g.fillStyle='#e4f3ed';g.font='bold 57px Microsoft JhengHei';g.fillText('熱水器',23,82);
    g.font='bold 25px Arial';g.fillText('HOT WATER',27,127);
    g.fillStyle='#ffbc61';g.font='bold 73px monospace';g.fillText('98°C',270,101);
    g.fillRect(24,155,460,4)
  });
  const controls={};
  for(const [action,z,name,sub] of [['unlock',-1.48,'解鎖','UNLOCK'],['pour',-1.72,'出水','DISPENSE']]){
    controls[action]=face(-4.775,1.377,z,.217,.096,g=>{
      g.fillStyle=action==='unlock'?'#234346':'#992e20';g.fillRect(0,0,512,192);g.fillStyle='#fff8eb';
      g.textAlign='center';g.font='bold 87px Microsoft JhengHei';g.fillText(name,256,103);
      g.font='bold 41px Arial';g.fillText(sub,256,163)
    },action)
  }
  const lamp=part(sphere,new T.MeshBasicMaterial({color:0x9b4132}),-4.773,1.292,-1.48,.009,.01,.01,'water');
  unit(-4.801,1.259,-1.6,.121,.065,.106,black);
  part(new T.CylinderGeometry(.025,.021,.052,20),steel,-4.777,1.217,-1.6,1,1,1,'water');
  const stream=part(new T.CylinderGeometry(.007,.011,.156,14),new T.MeshPhongMaterial({color:0xccefff,transparent:true,opacity:.82,shininess:96}),-4.777,1.115,-1.6,1,1,1);
  const cup=new T.Group();root.add(cup);cup.position.set(-4.777,1.014,-1.6);
  function add(parent,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
  }
  const paper=new T.MeshPhongMaterial({side:T.DoubleSide});
  add(cup,new T.CylinderGeometry(.079,.057,.111,48,1,true),paper,0,.056,0);
  for(const h of [.011,.09,.111])add(cup,new T.TorusGeometry(.057+.192*h,.003,8,48),ivory,0,h,0).rotation.x=Math.PI/2;
  const wrap=new T.MeshStandardMaterial({roughness:.49,emissive:0x434343});
  const sleeve=add(cup,new T.CylinderGeometry(.0788,.0598,.094,48,1,true,.21,2.72),wrap,0,.057,0);
  const ripples=Array.from({length:3},()=>{
    const ring=add(cup,new T.TorusGeometry(.024,.0011,6,36),new T.MeshBasicMaterial({
      color:0xfbd599,transparent:true,depthWrite:false}),0,0,0);
    ring.rotation.x=-Math.PI/2;
    return ring
  });
  const liquid=add(cup,new T.CylinderGeometry(.072,.072,.004,48),broth,0,.05,0);
  const steamCup=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,depthWrite:false}));
  cup.add(steamCup);steamCup.position.set(0,.175,0);steamCup.scale.set(.091,.18,1);
  function waterMenu(p,button){
    const cup=dryCup(p);
    return cup?'<span class="fill-status">'+cup.it.n+' <meter min="0" max="1"></meter> <b></b></span>'+
      button('unlock',unlocked>clock?'已解鎖 ✓':'① 解鎖',flow)+button('pour',flow?'停止出水':'② 出水至水位線',!flow&&unlocked<=clock):
      '<span class="fill-status">請先購買泡麵並結帳 · Buy a cup of noodles first</span>'
  }
  function waterAction(action){
    const p=state().player;
    if(!dryCup(p)){toast('請先購買泡麵並結帳');return}
    if(action==='unlock'&&!flow){unlocked=clock+5;fx.press(-.28,controls.unlock);sync();return}
    if(action!=='pour')return;
    if(!flow&&clock>=unlocked){toast('請先解鎖 · Unlock first');return}
    flow=!flow;unlocked=0;fx.press(.28,controls.pour);sync()
  }
  function updateWater(dt,p){
    const order=active==='water'&&dryCup(p);
    cup.visible=!!order;
    stream.visible=!!order&&flow;
    lamp.material.color.setHex(flow||clock<unlocked?0x6effaa:0xbc4124);
    if(!order){flow=false;return}
    const print=surfaces.label(order.it);
    sleeve.visible=!!print;
    if(print&&wrap.map!==print){wrap.map=wrap.emissiveMap=print;wrap.needsUpdate=true}
    paper.color.set(order.it.c||'#923628');
    if(flow&&state().running)p.fillL=Math.min(1,(p.fillL||0)+dt*.44);
    const f=p.fillL||0;
    liquid.position.y=.045+f*.048;
    liquid.scale.setScalar(.915+.115*f);
    steamCup.material.opacity=f*(.38+.14*Math.sin(clock*6));
    stream.scale.y=(.164-.048*f)/.156;
    stream.position.y=1.203-stream.scale.y*.078;
    stream.scale.x=.82+.09*Math.sin(clock*29);
    stream.scale.z=.82+.11*Math.sin(clock*41);
    for(let i=0;i<ripples.length;i++){
      const ring=ripples[i],t=(clock*2.1+i/3)%1;
      ring.visible=flow;ring.position.y=liquid.position.y+.0035;
      ring.scale.setScalar(.25+2.2*t);ring.material.opacity=.57*(1-t)
    }
    const meter=panel.querySelector('meter');
    if(meter){meter.value=f;meter.nextElementSibling.textContent=Math.round(100*f)+'%'}
    if(flow&&f>=1){
      close();waterDone(p);fx.gesture(order.it,'fill');toast('剛好到線！泡麵開始計時 · Steeping')
    }
  }

  const bowl=new T.Group();root.add(bowl);
  bowl.position.set(-4.729,1.052,-1.938);
  part(cube,steel,-4.735,1.006,-1.938,.287,.089,.28,'oden');
  add(bowl,new T.CylinderGeometry(.13,.09,.108,48,1,true),ivory,0,.054,0);
  add(bowl,new T.TorusGeometry(.13,.005,8,48),ivory,0,.108,0).rotation.x=Math.PI/2;
  add(bowl,new T.CylinderGeometry(.093,.09,.012,48),ivory,0,.006,0);
  const soup=add(bowl,new T.CylinderGeometry(.119,.118,.012,48),broth,0,.078,0);
  const lid=add(bowl,new T.CylinderGeometry(.123,.135,.019,48),ivory,0,.119,0);
  const bowlItems=Array.from({length:10},(_,i)=>add(bowl,sphere,ivory,0,0,0));
  const ladle=new T.Group();root.add(ladle);
  const scoop=add(ladle,sphere,steel,0,0,0);scoop.scale.set(.064,.029,.064);
  add(ladle,new T.CylinderGeometry(.009,.009,.36,12),steel,.136,.109,0).rotation.z=-.89;
  add(ladle,new T.CylinderGeometry(.016,.016,.124,12),black,.278,.223,0).rotation.z=-.89;
  let ladleAt=-2,transferring=-1;
  function updateBowl(p){
    bowl.visible=active==='oden'&&p.odBowl!=null;
    const t=Math.min(1,(clock-ladleAt)/.94);
    ladle.visible=bowl.visible&&t<1;
    if(!bowl.visible)return;
    bowl.scale.setScalar(p.odBowl===0?.82:1);
    const arc=Math.sin(t*Math.PI);
    ladle.position.set(-4.995+t*.266,1.19+.19*arc,-2.37+t*.432);
    ladle.rotation.x=.92*t;
    lid.visible=!!p.odLid;
    soup.visible=!!p.odSoup&&t>.52;
    let n=0;
    for(let i=0;i<8;i++)for(let j=0;j<p.od[i];j++){
      const item=bowlItems[n],sample=trays[2*i];
      item.visible=!p.odLid&&!(i===transferring&&j===p.od[i]-1&&fx.transferring);item.geometry=sample.geometry;item.material=pieces[i];
      const angle=n*2.4,r=n===0?0:.073;
      item.position.set(r*Math.cos(angle),.076+.012*Math.sin(n*3),r*Math.sin(angle));
      item.scale.copy(sample.scale).multiplyScalar(.69);item.rotation.y=angle;n++
    }
    for(;n<10;n++)bowlItems[n].visible=false
  }
  let active='',last='',clock=0,lock=0;
  const near=(k)=>Math.hypot(state().player.x+5,state().player.z-SELF[k].spot.z)<1.38;
  function close(){flow=false;unlocked=0;active='';panel.hidden=true;last=''}
  function open(k){
    if(!SELF[k]||!near(k))return;
    if(active!==k){flow=false;unlocked=0}
    active=k;panel.hidden=false;last='';sync()
  }
  function select(k,index,mesh){
    if(!state().running||state().player.state!=='walk')return;
    if(!near(k)||index==null&&active!==k){close();goSpot({self:k,n:SELF[k].n});return}
    open(k);
    if(k==='water'){if(index)waterAction(index);return}
    if(index!=null)take(index,mesh)
  }
  function sync(){
    if(!active)return;
    const p=state().player,k=active;
    p.grill??=[4,4,4];p.od??=ODEN.map(()=>0);p.odSoup??=false;
    const count=p.od.reduce((a,b)=>a+b,0),sum=p.od.reduce((a,b,i)=>a+b*ODEN[i][1],0);
    const sig=[k,p.grill,p.od,p.odSoup,p.odLid,EGGS.pot.length,p.sack,p.odBowl,flow,unlocked>clock,dryCup(p)?.it.n].join('|');
    if(sig===last)return;last=sig;
    const button=(id,name,off=false)=>'<button data-pick="'+id+'" '+(off?'disabled':'')+'>'+name+'</button>';
    panel.innerHTML='<div>'+['water','oden','egg','dog'].map(key=>button(key,SELF[key].n+(key===k?' •':''))).join('')+button('exit','離開 ×')+'</div><div>'+
      (k==='water'?waterMenu(p,button):k==='egg'?button('0',EGGS.pot.length?'夾茶葉蛋  $13  ·  '+EGGS.pot.length+' 顆':'烹煮中 · Boiling',!EGGS.pot.length):
       k==='dog'?DOGS.map((d,i)=>button(i,d.n+' $'+d.p+' ×'+p.grill[i],!p.grill[i])).join(''):
       ODEN.map(([name,price],i)=>button(i,name+' $'+price+(p.od[i]?' ×'+p.od[i]:''))).join('')+
       button('small','小碗 5'+(p.odBowl===0?' ✓':''),count>5)+button('large','大碗 10'+(p.odBowl===1?' ✓':''))+
       button('soup',p.odSoup?'去湯':'舀湯',!count||p.odLid)+button('lid',p.odLid?'開蓋':'加蓋',!count)+button('done','裝碗 '+count+'/'+ODCAP[p.odBowl??1]+' · $'+sum,!count))+'</div>'
  }
  function take(i,mesh){
    if(clock<lock||!state().running||!active||!near(active))return;
    const k=active,p=state().player;
    const source=mesh||foods.find(m=>m.visible&&m.userData.serve.key===k&&m.userData.serve.index===i)||(k==='oden'?trays[i*2]:null);
    const act=(s,v)=>spotAct({dataset:{s,v},direct:true});
    if(k==='oden'){
      if(p.odLid){toast('先開蓋再夾料 · Remove the lid first');return}
      if(p.odBowl==null)p.odBowl=1;
      if(p.od.reduce((a,b)=>a+b,0)>=ODCAP[p.odBowl]){toast('碗滿了 · Finish this bowl first');return}
      act('od',i);
      const piece=trays.find(m=>m===source||m===source?.parent);
      if(piece){piece.visible=false;piece.userData.restock=clock+3.5}
    }else{
      if(k==='egg'&&!EGGS.pot.length||k==='dog'&&!p.grill[i])return;
      if(!bagged(p)||p.sack+(k==='egg'?1:2)>SACK_CAP)p.sack=0;
      act(k,i)
    }
    // Keep the empty space where the tongs picked up the food.
    if(k==='egg'&&source){
      eggs.splice(i,1);eggs.push(source);
      eggs.forEach((egg,index)=>egg.userData.serve.index=index)
    }
    if(k==='dog'&&source){
      const taken=dogs.find(d=>d.m===source),last=dogs.find(d=>d.i===i&&d.j===p.grill[i]);
      if(taken&&last)[taken.j,last.j]=[last.j,taken.j]
    }
    transferring=k==='oden'?i:-1;
    fx.serve(k==='oden'&&trays.includes(source?.parent)?source.parent:source,k,k==='oden'?bowl:null);
    lock=clock+.83;sync()
  }
  panel.onclick=e=>{
    const id=e.target.dataset.pick;
    if(id==null||!state().running)return;
    if(id==='exit')close();
    else if(SELF[id])select(id);
    else if(id==='unlock'||id==='pour')waterAction(id);
    else if(id==='small'||id==='large'){state().player.odBowl=Number(id==='large');sync()}
    else if(id==='done'){spotAct({dataset:{s:'oddone'},direct:true});state().player.odSoup=false;close()}
    else if(id==='soup'||id==='lid'){if(id==='soup')ladleAt=clock;spotAct({dataset:{s:'od'+id},direct:true});sync()}
    else take(+id)
  };
  function tick(dt,p){
    if(state().running)clock+=dt;
    if(active&&(p.state!=='walk'||p.path.length||!near(active)||!$('#shelfv').classList.contains('hide')))close();
    if(p.grill?.every(n=>n===0)){
      if(!p.refillAt)p.refillAt=clock+12;
      if(clock>=p.refillAt){p.grill=[4,4,4];p.refillAt=null}
    }
    for(const m of trays)if(!m.visible&&m.userData.restock<=clock)m.visible=true;
    updateWater(dt,p);updateBowl(p);
    if(active)sync();
    eggs.forEach((m,i)=>{const e=EGGS.pot[i];m.visible=!!e;if(e)m.material=shells[Math.min(3,Math.floor(e.d*4))]});
    for(const {m,i,j} of dogs){m.visible=j<(p.grill?.[i]??4);m.rotation.y=clock*.52}
    steam.forEach((m,i)=>{
      const t=(clock*.48+i*.618)%1;
      m.position.set(-5+.12*Math.cos(i+3*t),1.205+t*.51,(i%2?-3.05:-2.35)+.18*Math.sin(i*17+t));
      m.scale.set(.06+t*.19,.17+t*.26,1);m.material.opacity=.14*Math.sin(Math.PI*t)
    })
  }
  return {tick,open,select,close,get active(){return active}}
}
