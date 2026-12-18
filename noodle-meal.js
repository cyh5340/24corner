// The cooking timer and the five mouthfuls share one bowl and one set of strands.
const noodleDoneness=o=>o.el<4?'hard':o.el<7.5?'soft':o.el<13?'good':'soggy';
const NOODLE_CYCLE=2.38,NOODLE_START=.95,NOODLE_SECONDS=NOODLE_START+5*NOODLE_CYCLE+.75;
function createNoodleMeal(T,arms,grips,surfaces,lidArt,noise){
  const V=(...args)=>new T.Vector3(...args),up=V(0,1,0),smooth=T.MathUtils.smoothstep;
  const group=parent=>{const g=new T.Group();parent.add(g);return g};
  const root=group(arms),cup=group(root),soup=group(cup),lid=group(cup);
  const [right,left]=grips.map(h=>h.clone());root.add(left,right);root.visible=false;
  // Keep the cuff extending past the frame even when reaching over the lid.
  right.geometry=right.geometry.clone();
  for(const pos of [right.geometry.attributes.position,...right.geometry.morphAttributes.position]){
    for(let i=0;i<pos.count;i++){
      const extra=Math.max(0,pos.getX(i)-.86);
      pos.setZ(i,pos.getZ(i)+extra*.86)
    }
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
  }
  const paint=(color,shininess=27)=>new T.MeshPhongMaterial({color,shininess,specular:0x322b20});
  const white=paint(0xfff6df),side=paint(0xffffff),broth=paint(0x963b11,80),pasta=paint(0xffdd82,48);
  const print=new T.MeshBasicMaterial({side:T.DoubleSide});
  side.side=T.DoubleSide;
  const wall=mesh(cup,new T.CylinderGeometry(.81,.644,.69,80,1,true),side);
  const inside=white.clone();inside.side=T.BackSide;
  const lining=mesh(cup,new T.CylinderGeometry(.799,.637,.69,80,1,true),inside);
  const rim=mesh(cup,new T.TorusGeometry(.81,.022,12,80),white,0,.347);
  rim.rotation.x=Math.PI/2;
  const foot=mesh(cup,new T.CylinderGeometry(.65,.647,.04,64),white,0,-.342);
  lid.position.set(0,.365,-.8);
  mesh(lid,new T.CircleGeometry(.818,80),print,0,0,.8).rotation.x=-Math.PI/2;
  const foil=paint(0xc4bdab,64);
  mesh(lid,new T.CircleGeometry(.818,80),foil,0,-.006,.8).rotation.x=Math.PI/2;
  mesh(lid,new T.BoxGeometry(.16,.009,.087),white,0,0,1.625);
  const liquid=mesh(soup,new T.CircleGeometry(1,80),broth);liquid.rotation.x=-Math.PI/2;
  const stickMat=paint(0xe3b77a);
  const sticks=[0,1].map(()=>mesh(root,new T.CylinderGeometry(.023,.009,1,16),stickMat));
  const scoop=group(root);
  for(const sign of [-1,1]){
    mesh(scoop,new T.BoxGeometry(.134,.012,.89),foil,.056*sign).rotation.z=.53*sign;
    mesh(scoop,new T.BoxGeometry(.025,.015,.89),white,.116*sign,.033).rotation.z=.53*sign
  }
  const sphere=new T.SphereGeometry(1,14,9),cube=new T.BoxGeometry();
  const slice=new T.SphereGeometry(1,32,16);
  const verts=slice.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i);
    const ridge=Math.sin(x*18+z*4)*.11+Math.cos(27*z+x)*.09;
    verts.setXYZ(i,x*(1+ridge),y+.32*Math.sin(x*4)+ridge,z*(1+ridge))
  }
  slice.computeVertexNormals();
  const beef=paint(0x8b4123,6),green=paint(0x478636),pale=paint(0x98be45),pink=paint(0xfe885e);
  const oil=paint(0xff9e31,96);oil.transparent=true;oil.opacity=.49;
  const puddles=Array.from({length:52},(_,j)=>{
    const r=.715*Math.sqrt((j+.6)/52),a=j*2.4,m=mesh(soup,sphere,oil,r*Math.cos(a),.002,r*Math.sin(a));
    m.scale.set(.008+.011*(j%4),.003,.012+.007*(j%3));return m
  });
  const batches=[],count=5,segments=64,sides=6;
  // The middle of each tube is the fold over the tips. Both free ends
  // uncoil from the surface independently as the chopsticks rise.
  function strand(parent){
    const geo=new T.BufferGeometry(),indices=[];
    const p=new T.BufferAttribute(new Float32Array((segments+1)*sides*3),3);
    p.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',p);
    for(let j=0;j<segments;j++)for(let k=0;k<sides;k++){
      const a=j*sides+k,b=j*sides+(k+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides)
    }
    geo.setIndex(indices);
    const m=mesh(parent,geo,pasta);m.frustumCulled=false;
    const points=Array.from({length:segments+1},()=>V());
    const tangent=V(),normal=V(),binormal=V();
    return {points,update(radius){
      normal.set(0,1,0);
      for(let j=0;j<=segments;j++){
        tangent.subVectors(points[Math.min(segments,j+1)],points[Math.max(0,j-1)]).normalize();
        if(Math.abs(normal.dot(tangent))>.99)normal.set(1,0,0);
        binormal.crossVectors(tangent,normal).normalize();normal.crossVectors(binormal,tangent);
        for(let k=0;k<sides;k++){
          const a=k*Math.PI*2/sides,u=radius*Math.cos(a),v=radius*Math.sin(a),pt=points[j];
          p.setXYZ(j*sides+k,pt.x+normal.x*u+binormal.x*v,pt.y+normal.y*u+binormal.y*v,pt.z+normal.z*u+binormal.z*v)
        }
      }
      p.needsUpdate=true;geo.computeVertexNormals()
    }}
  }
  for(let i=0;i<count;i++){
    const g=group(soup),a=i*2.4+.43,r=i===2?.06:.374;
    const anchor=V(r*Math.cos(a),.038,r*Math.sin(a));
    const garnish=group(g);
    for(let j=0;j<9;j++){
      const leaf=mesh(g,cube,j%2?green:pale,anchor.x+.225*Math.sin(j*5+i),.063,anchor.z+.21*Math.cos(j*3+i));
      leaf.scale.set(.04+.017*(j%3),.013,.026);leaf.rotation.set(.3*j,j*2,.33)
    }
    const meat=mesh(garnish,slice,beef,.016,.003,-.014);
    meat.scale.set(.129,.029,.071);meat.rotation.y=i*1.2;
    const shrimp=mesh(garnish,new T.TorusGeometry(.073,.031,9,18,4.32),pink,.024,.008,-.018);
    shrimp.rotation.set(1.18,i*.6,.4);
    garnish.position.copy(anchor);
    batches.push({g,anchor,garnish,meat,shrimp,lines:Array.from({length:6},()=>strand(g))})
  }
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const ctx=cv.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const mist=new T.CanvasTexture(cv);
  const steam=Array.from({length:9},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false}));
    root.add(sprite);return sprite
  });
  let owner=null,peel=0,clock=0,lastSound=-1;
  const lids=new WeakMap();
  function setup(o){
    owner=o;peel=0;lastSound=-1;
    const it=o.it,tall=it.k==='cup';
    if(!lids.has(it)){lidArt(it);lids.set(it,new T.CanvasTexture(it._lidCv))}
    print.map=lids.get(it);print.needsUpdate=true;
    side.map=surfaces.label(it)||print.map;side.needsUpdate=true;
    side.emissiveMap=side.map;side.emissive.setHex(0x262626);
    wall.scale.y=lining.scale.y=tall?1.36:1;
    wall.position.y=lining.position.y=tall?-.124:0;foot.position.y=tall?-.593:-.342;
    const seafood=it.n.includes('蝦'),chicken=it.n.includes('雞');
    broth.color.setHex(seafood?0xc98734:chicken?0xb56524:it.n.includes('辣')?0xae2911:0x883511);
    beef.color.setHex(chicken?0xd79957:0x803824);
    for(const b of batches){b.shrimp.visible=seafood;b.meat.visible=!seafood}
  }
  const center=V(),pin=V(),aim=V(),temp=V(),axis=V(),wrist=V(),dir=V();
  const inverse=new T.Quaternion();
  function pose(p,aspect,dt,running,reduced){
    const o=p.cur,eat=p.state==='eating';
    if(!o||!['cup','bowl'].includes(o.it.k)||(!eat&&p.state!=='steep')){
      root.visible=false;owner=null;return false
    }
    if(o!==owner)setup(o);
    if(running)clock+=dt;
    const time=eat?Math.max(0,NOODLE_SECONDS-p.t):0;
    const cycle=Math.max(0,(time-NOODLE_START)/NOODLE_CYCLE),index=Math.floor(cycle),f=cycle-index;
    const approach=smooth(f,0,.18),close=smooth(f,.18,.26),lift=smooth(f,.26,.52);
    const sip=smooth(f,.55,.85),reset=smooth(f,.86,1),bare=o.chop==='hand';
    if(eat&&index<count&&f>=.58&&lastSound!==index&&running){
      noise(.28,1140,.017);noise(.15,1850,.009,.2);lastSound=index
    }
    const amount=eat?Math.min(count,index+smooth(f,.3,.8)):0;
    const cooked=o.result||noodleDoneness(o);
    const firm=cooked==='hard',soggy=cooked==='soggy';
    const scale=Math.min(1,aspect*1.07);
    root.visible=true;root.scale.setScalar(scale);
    const view=eat?smooth(time,0,.58):0;
    root.position.set(aspect<1?0:-.46+.18*view,-.21-.37*view-3*(eat?1-smooth(p.t,.02,.72):0),0);
    cup.rotation.x=.74+.055*view;inverse.copy(cup.quaternion).invert();
    const water=.205+T.MathUtils.clamp((o.fillL||1)-1,-.5,.15)*.25-(soggy?.10:0)-amount*.041;
    soup.position.y=water;liquid.scale.setScalar(.708+.213*water);
    pasta.color.setHex(soggy?0xf4e3b5:firm?0xe7b853:0xffd671);
    const target=eat||p.lid?1:0;
    if(running)peel+=T.MathUtils.clamp(target-peel,-dt*2.6,dt*2.6);
    const open=smooth(peel,0,1),remove=smooth(time,.39,.79);
    lid.visible=remove<1;lid.rotation.x=-1.88*open;
    lid.position.set(3.6*remove*remove,.365+.29*remove,-.8);
    const batch=batches[Math.min(count-1,index)];
    const orig=firm?V((Math.min(index,count-1)-2)*.148,.042,0):batch.anchor;
    const rest=V(.43,1.04,.52);
    aim.copy(orig).add(soup.position).applyQuaternion(cup.quaternion);
    center.copy(rest).lerp(aim,approach);
    center.y+=lift*1.05;center.z+=.43*lift;center.x+=lift*.08;
    center.lerp(temp.set(-root.position.x/scale,-1.25/scale,2.12/scale),sip).lerp(rest,reset);
    pin.copy(center).applyQuaternion(inverse).sub(soup.position);
    axis.set(0,0,1).applyQuaternion(cup.quaternion);
    const ready=smooth(time,.77,NOODLE_START);
    wrist.copy(center).add(bare?temp.set(.67,.14,.34):temp.set(.99,.19,.43));wrist.x+=1.86*(1-ready);
    for(let j=0;j<2;j++){
      const sign=j*2-1,m=sticks[j];
      m.visible=eat&&!bare&&ready>0;
      const tip=temp.copy(center).addScaledVector(axis,sign*(.143-.118*close));
      dir.copy(wrist).addScaledVector(axis,.046*sign).sub(tip).normalize();
      m.scale.y=1.61;m.quaternion.setFromUnitVectors(up,dir);
      m.position.copy(tip).addScaledVector(dir,.805)
    }
    scoop.visible=eat&&bare&&ready>0;
    dir.subVectors(wrist,center).normalize();
    scoop.quaternion.setFromUnitVectors(temp.set(0,0,1),dir);
    scoop.position.copy(center).addScaledVector(dir,.365);
    left.visible=true;left.position.set(-.77,-.19,-.31);left.rotation.z=-.15;
    right.visible=eat||peel>0&&peel<1;
    right.position.copy(wrist).add(temp.set(.02,-.05,.06));right.rotation.z=.18;
    if(ready<1){
      temp.set(0,0,1.62).applyQuaternion(lid.quaternion).add(lid.position).applyQuaternion(cup.quaternion);
      right.position.lerp(temp,1-ready)
    }
    right.morphTargetInfluences[0]=.17*(1-close);
    for(let i=0;i<batches.length;i++){
      const b=batches[i],active=eat&&i===index&&f>=.26;
      b.g.visible=i>=index&&!(i===index&&f>=.85);
      if(!b.g.visible)continue;
      b.garnish.position.copy(active?pin:b.anchor);
      b.garnish.position.y-=active?.024:0;
      b.garnish.visible=!firm||active;
      for(const child of b.g.children)if(child.geometry===cube)child.position.y=firm?.005:.063;
      if(!active&&b.lastPose===cooked)continue;
      b.lastPose=active?null:cooked;
      for(let j=0;j<b.lines.length;j++){
        const line=b.lines[j];
        for(let k=0;k<=segments;k++){
          const s=(k/segments-.5)*2,u=Math.abs(s),a=s*6.4+j*1.23+i+.05*Math.sin(26*s+j);
          const wave=Math.sin(s*38+j*2.3);
          const r=u*(.29+.026*wave);
          const pt=line.points[k];
          pt.set(b.anchor.x+r*Math.cos(a),.016+.021*Math.sin(3*a)+j*.004,b.anchor.z+r*Math.sin(a));
          if(firm)pt.set((i-2)*.148+.022*(j-2.5)+.012*wave,.044+.013*Math.cos(s*38),s*.42);
          if(active){
            const pull=smooth(lift,0,.31+.84*u);
            const strand=(j-2.5)*.026;
            const hang=(.78+.069*j)*(1-smooth(f,.6,.85));
            const sway=reduced?0:.048*Math.sin(5*clock+j)*u;
            temp.set(strand+.019*wave*u+sway,-hang*u+.024*Math.cos(s*22)*u,
              .023*Math.sign(s)+.031*Math.sin(a*3)*u).applyQuaternion(inverse).add(pin);
            temp.y=Math.max(.004,temp.y);
            pt.lerp(temp,pull)
          }
        }
        line.update(soggy?.022:firm?.012:.015)
      }
    }
    for(let i=0;i<steam.length;i++){
      const v=(clock*.59+i/9)%1,m=steam[i];
      m.position.set(.31*Math.cos(7*i)+.11*Math.sin(4*v+i),.35+v*.98,.22);
      m.scale.set(.17+.28*v,.37+.29*v,1);
      m.material.opacity=(reduced?0:.117)*open*Math.sin(Math.PI*v)
    }
    return true
  }
  return {pose,reset(){owner=null;root.visible=false}}
}
