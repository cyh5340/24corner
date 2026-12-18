// Dimensions in metres. A serving is one movable mesh assembled from separately
// shaped ingredients, keeping the refrigerated display to one draw per bite.
const BENTO_CYCLE=1.48,BENTO_START=1.12,BENTO_SECONDS=BENTO_START+12*BENTO_CYCLE+.58;
function createBentoBuilder(T){
  const map=new T.TextureLoader().load('models/ingredients.webp');map.anisotropy=8;
  const mat=new T.MeshPhongMaterial({map,vertexColors:true,shininess:28,specular:0x28211d,
    emissiveMap:map,emissive:0x29241e});
  const sizes=new Map();
  function form(n){
    if(!sizes.has(n))sizes.set(n,new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.65))));
    return sizes.get(n)
  }
  return function build(recipe){
    const meal=new T.Group();meal.name='portions';
    let seed=recipe.charCodeAt(0)*997+recipe.length;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const jitter=()=>2*rand()-1;
    function portion(type,x,z,idx,cook){
      const pos=[],uv=[],colors=[],indices=[];
      // Superellipsoid lobes with local UVs, turned and folded independently.
      function part(tile,X,Y,Z,w,h,d,angle=0,power=.85,rough=.055,n=12,fold=0){
        const shape=form(n),p=shape.attributes.position,start=pos.length/3;
        const a=Math.cos(angle),b=Math.sin(angle),phase=rand()*6.28;
        const zoom=n===6?.13:.6+.34*rand(),u0=rand()*(1-zoom),v0=rand()*(1-zoom);
        const pow=t=>Math.sign(t)*Math.pow(Math.abs(t)<1e-6?0:Math.abs(t),power);
        for(let k=0;k<p.count;k++){
          const u=pow(p.getX(k)),v=pow(p.getY(k)),q=pow(p.getZ(k));
          const ripple=Math.sin(5*u+phase)*Math.sin(4*q-3*v+phase);
          const scale=1+rough*ripple,xx=u*w*scale,zz=q*d*scale;
          const yy=h*v*scale+fold*(.65*Math.sin(u*4+phase)+.35*Math.sin(q*6));
          pos.push(X+a*xx+b*zz,Y+yy,Z-b*xx+a*zz);
          uv.push((tile%4+.023+.954*(u0+zoom*(.5+.485*u)))/4,
            (3-Math.floor(tile/4)+.023+.954*(v0+zoom*(.5-.48*q+.015*v)))/4);
          const tint=tile===0?.96+.046*v+.03*ripple:1.02*(.84+.16*v+.085*ripple);
          colors.push(tint,tint,tint)
        }
        for(const k of shape.index.array)indices.push(k+start)
      }
      cook(part);
      const geo=new T.BufferGeometry();
      for(const [key,data,n] of [['position',pos,3],['color',colors,3],['uv',uv,2]])
        geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
      geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingBox();
      const bite=new T.Mesh(geo,mat);bite.name=type+'-'+idx;
      bite.position.set(x,0,z);meal.add(bite)
    }
    for(let i=0;i<4;i++){
      const z=i<2?.079:-.007,x=i%2?.108:.039;
      portion('rice',-x,z,i,part=>{
        part(0,0,-.003,0,.036,.018,.044,.04*jitter(),.33,.045,16);
        for(let j=0;j<128;j++){
          const X=jitter()*.035,Z=jitter()*.042;
          const edge=((X-x+.073)/.074)**4+((Z+z-.036)/.088)**4;
          part(0,X,.016+.0015*jitter()-.005*edge,Z,
            .0045,.002,.0023,rand()*Math.PI,.93,.06,6)
        }
        for(let j=0;j<4;j++)part(14,jitter()*.027,.019,jitter()*.029,.0018,.0009,.001,rand()*3,.8,.04,6)
      });
      portion('main',x,z,i,part=>{
        const tile={leg:1,pork:2,chop:3,curry:8,mapo:9,gyu:10,egg:11}[recipe];
        if(tile<=3){
          part(tile,0,-.003,0,.034,.015,.041,.12*jitter(),.48,.09,16);
          const count=tile===3?3:tile===2?2:1;
          const slant=[-.24,.21,.17,-.12][i];
          for(let j=0;j<count;j++){
            const a=((j+.5)/count-.5)*.077;
            part(tile,.003*jitter(),.012+.003*jitter(),a,.034+.004*jitter(),.014,.042/count,slant+.08*jitter(),tile===1?.67:.43,.14,18)
          }
          if(tile===3)for(let j=0;j<22;j++)part(3,jitter()*.029,.027,jitter()*.034,.004,.003,.004,rand(),.71,.14,6)
        }else if(tile===8||tile===9){
          part(tile,0,-.001,0,.037,.018,.046,0,.31,.03);
          for(let j=0;j<4;j++)part(tile===9?12:[6,5,2,13][(j+i)%4],(j%2?.015:-.015)+.006*jitter(),.01+.005*jitter(),(j<2?.018:-.018)+.006*jitter(),
            .013,.013,.014,.82*jitter(),.34,.047)
        }else{
          for(let j=0;j<9;j++)part(j%4===1?13:tile===11&&j%2?10:tile,
            .008*jitter(),-.009+j*.0039,(j%3-1)*.024,.031,.006,.019,.35*jitter(),.71,.12,12,.008)
        }
        if(tile!==3)for(let j=0;j<3;j++)part(15,.02*jitter(),.029,.024*jitter(),.006,.002,.0025,jitter()*2,.5,.05,8)
      })
    }
    for(let i=0;i<4;i++)portion('side',-.1095+i*.073,-.088,i,part=>{
      if(i===1){
        part(5,0,-.001,0,.031,.017,.028,.05,.34,.05);
        part(14,0,.017,0,.026,.012,.023,.1,.89,.05,16)
      }else if(i===2){
        for(let j=0;j<5;j++)part(6,.013*jitter(),-.01+j*.008,(j%2-.5)*.019,.019,.006,.017,.4*jitter(),.71,.03)
      }else{
        for(let j=0;j<9;j++)part(i===0?7:4,.008*jitter(),-.01+j*.004,.012*jitter(),
          .022,.004,.015,.68*jitter(),.72,.1,12,.007);
        for(let j=0;j<3;j++)part(i===0?6:15,.01*jitter(),.025,.012*jitter(),.017,.002,.003,.5*jitter(),.7,.05,8)
      }
    });
    return meal
  }
}

// Use the same portion meshes in the box and between the tips. Everything
// below is evaluated from the gameplay timer, including after pause or view changes.
function createBentoDining(T,arms,fresh,grips){
  const root=new T.Group(),tray=new T.Group(),utensils=new T.Group();
  root.add(tray,utensils);arms.add(root);root.visible=false;
  const V=(...args)=>new T.Vector3(...args),smooth=T.MathUtils.smoothstep;
  const hands=grips.map(g=>g.clone());
  root.add(...hands);
  const rods=[-1,1].map(()=>{
    const stick=new T.Mesh(new T.CylinderGeometry(.023,.011,1,14),
      new T.MeshPhongMaterial({color:0xf5cd8a,specular:0x584328,shininess:23}));
    utensils.add(stick);return stick
  });
  // Alternate a piece of the main course, a cluster of rice and a side.
  const order=[1,0,10,3,2,8,5,4,11,7,6,9];
  let owner,model,pieces,lid;
  function open(o){
    owner=o;tray.clear();
    model=fresh(o.it).g.clone();
    tray.add(model);
    lid=new T.Group();model.add(lid);
    for(const part of model.children.slice())if(part.name==='bento-cover')lid.add(part);
    pieces=model.getObjectByName('portions').children.map(mesh=>{
      const pos=mesh.geometry.attributes.position;
      let min=Infinity,max=-Infinity;
      // Use the actual cross section through the bite, excluding stray garnish.
      for(let i=0;i<pos.count;i++){
        if(Math.abs(pos.getX(i))>.011||Math.abs(pos.getY(i)-.005)>.011)continue;
        min=Math.min(min,pos.getZ(i));max=Math.max(max,pos.getZ(i))
      }
      if(!isFinite(min)){min=mesh.geometry.boundingBox.min.z;max=mesh.geometry.boundingBox.max.z}
      return {mesh,start:mesh.position.clone(),min,max}
    })
  }
  const up=V(0,1,0);
  function pose(p,aspect,reduced){
    if(p.state!=='eating'||p.cur?.it?.k!=='bento'){
      root.visible=false;owner=null;return false
    }
    if(owner!==p.cur)open(p.cur);
    const t=Math.max(0,BENTO_SECONDS-p.t);
    const bare=owner.chop==='hand';
    root.visible=true;utensils.visible=!bare;
    const scale=Math.min(1,aspect*1.04);
    root.scale.setScalar(scale);
    root.position.set(aspect<1?0:-.29,-.36-3.1*(2-smooth(t,0,.42)-smooth(p.t,.02,.56)),0);
    const size=6.25;
    model.scale.setScalar(size);
    tray.rotation.set(.98,reduced?0:.026*Math.sin(1.76*t),-.038);
    const uncover=smooth(t,.33,.99);
    lid.visible=uncover<1;
    lid.position.set(.5*uncover*uncover,.14*uncover,-.06*uncover);
    lid.rotation.z=.25*uncover;
    const [right,left]=hands;left.visible=right.visible=true;
    left.position.set(-1.105,-.08,-.072);left.scale.z=.91;left.rotation.set(-.04,-.16,-.15);
    left.morphTargetInfluences[0]=.04;
    const cycle=Math.max(0,(t-BENTO_START)/BENTO_CYCLE);
    const index=Math.min(11,Math.floor(cycle)),f=Math.min(1,cycle-index);
    const approach=smooth(f,0,.225),close=smooth(f,.22,.34),lift=smooth(f,.34,.56);
    const eat=smooth(f,.54,.81),reset=smooth(f,.83,1);
    const empty=f>=.8;
    const meal=order[index],piece=pieces[meal];
    for(let j=0;j<order.length;j++){
      const item=pieces[order[j]];
      item.mesh.visible=j>index||j===index&&!empty;
      item.mesh.position.copy(item.start)
    }
    const mid=(piece.min+piece.max)/2;
    const local=V(0,.005,mid);
    const target=piece.start.clone().add(local).multiplyScalar(size).applyQuaternion(tray.quaternion);
    const rest=V(.59,.42,.65);
    const center=rest.clone().lerp(target,approach);
    center.y+=.48*lift;center.z+=.38*lift;
    const mouth=V(-root.position.x/scale,-1.47/scale,2.08/scale);
    center.lerp(mouth,eat).lerp(rest,reset);
    if(!empty&&f>=.34){
      piece.mesh.position.copy(center).applyQuaternion(tray.quaternion.clone().invert()).divideScalar(size).sub(local)
    }
    const axis=V(0,0,1).applyQuaternion(tray.quaternion);
    const half=(piece.max-piece.min)*size*.5+.005;
    const gap=T.MathUtils.lerp(.103,half+.072,smooth(f,.06,.2))-.072*close-(half-.103)*smooth(f,.8,.94);
    const wrist=center.clone().add(V(.98,.39,.52));
    const ready=smooth(t,.88,BENTO_START);
    wrist.addScaledVector(V(.78,-.44,.32),1-ready);
    for(let i=0;i<2;i++){
      const side=i*2-1,rod=rods[i];
      const tip=center.clone().addScaledVector(axis,side*gap);
      const pivot=wrist.clone().addScaledVector(axis,side*(.05+.17*gap));
      const dir=pivot.sub(tip).normalize();
      rod.scale.y=1.64;rod.quaternion.setFromUnitVectors(up,dir);
      rod.position.copy(tip).addScaledVector(dir,.82);
      rod.visible=ready>0
    }
    right.position.copy(bare?center.clone().add(V(.145,0,.01)):wrist);
    right.position.add(V(.027,-.052,bare?-.092:.084));
    right.scale.z=.63;right.rotation.set(-.16,-.12,.18-.095*close);
    right.morphTargetInfluences[0]=bare?1-close:.1+.17*(1-close);
    if(t<BENTO_START){
      const rim=V(.97,.083,.052).add(lid.position.clone().multiplyScalar(size).applyQuaternion(tray.quaternion));
      right.position.lerp(rim,1-ready)
    }
    return true
  }
  return {pose,reset(){root.visible=false;owner=null}}
}