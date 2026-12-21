// Both cameras share the same detailed shop. Logical product meshes stay pickable.
function createNightStore({counter,scene,world,CATS,tex,rbox,tile,R,camera,surfaces,stock}){
  const T=THREE,PI=Math.PI,changes=[],people=new WeakMap(),dressings=new T.Group();
  world.add(dressings);
  const loader=new T.TextureLoader(),maps={};
  for(const key of ['faces','labels','street','homes']){
    const t=loader.load('models/'+key+'.webp');t.anisotropy=4;maps[key]=t
  }
  const metal=surfaces.lit(new T.MeshStandardMaterial({color:0xa5aba9,metalness:.46,roughness:.32}));
  const black=new T.MeshPhongMaterial({color:0x252827,shininess:14});
  const warm=new T.MeshBasicMaterial({color:0xffe8b0}),led=new T.MeshBasicMaterial({color:0xc7fcff});
  const simple=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,24,18);
  function mesh(parent,geo,mat,x,y,z){
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o
  }
  function box(p,m,x,y,z,w,h,d){const a=mesh(p,simple,m,x,y,z);a.scale.set(w,h,d);return a}
  function oval(p,m,x,y,z,w,h,d){const a=mesh(p,sphere,m,x,y,z);a.scale.set(w,h,d);return a}
  function replace(o,key,value){changes.push([o,key,key==='scale'?o.scale.clone():o[key],value])}
  const converted=new Map();
  function finish(m){
    if(m?.isMeshStandardMaterial&&!m.transparent){
      if(!converted.has(m))converted.set(m,surfaces.lit(m.clone()));
      return converted.get(m)
    }
    return m
  }
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.userData.overheadLabel)o.layers.set(SHOP_MAP);
    // Recess the endcap backing behind the real bowls and cartons.
    if(o.userData.endPanel){
      const panel=rbox(.95,1.25,.16,.016).clone().translate(0,0,-.08);
      o.layers.set(SHOP_MAP);
      mesh(o,panel,o.material,0,0,0).layers.set(SHOP_EYE)
    }
    const mat=Array.isArray(o.material)?o.material.map(finish):finish(o.material);
    if(mat!==o.material)replace(o,'material',mat)
  });
  const scooterView=createStreetProps({T,R,scene,replace,tex,rbox});
  // Stone aggregate with recessed grout joints and worn edges on the arcade.
  const paving=tex(512,512,(g,w,h)=>{
    const pixels=g.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,d=Math.min(x%128,y%128,127-x%128,127-y%128);
      const n=Math.random(),speck=n>.986?55:n<.019?-51:n*36-18;
      const l=132+speck+Math.sin(x*.043+Math.sin(y*.067))*5+Math.sin(y*.13+x*.055)*4+
        7*Math.sin(Math.floor(x/128)+Math.floor(y/128)*3)+(d<2?-52:d===2?17:0);
      pixels.data.set([l+7,l+4,l,255],i)
    }
    g.putImageData(pixels,0,0)
  });
  paving.wrapS=paving.wrapT=T.RepeatWrapping;paving.repeat.set(12,2);
  replace(counter.walk,'material',new T.MeshPhongMaterial({map:paving,bumpMap:paving,bumpScale:.003,shininess:21,specular:0x353638}));
  const tread=paving.clone();tread.repeat.set(1.5,.5);tread.needsUpdate=true;
  // Operating-hours decal and stamped aluminium storefront track.
  const decal=tex(480,312,g=>{
    g.fillStyle='#0d4540';g.fillRect(0,0,480,312);
    g.fillStyle='#f5bd5d';g.fillRect(0,0,12,312);
    g.fillStyle='#fff8dc';g.font='bold 96px Arial';g.fillText('24',40,116);
    g.font='bold 40px Microsoft JhengHei';g.fillText('小時營業',182,87);
    g.font='bold 24px Arial';g.fillText('OPEN EVERY DAY',185,120);
    g.fillRect(43,155,392,3);g.font='bold 34px Microsoft JhengHei';g.fillText('歡迎光臨　店內禁菸',42,217,390);
    g.font='bold 21px Arial';g.fillText('WELCOME    /    NO SMOKING',43,265);
  });
  mesh(dressings,new T.PlaneGeometry(.415,.27),new T.MeshBasicMaterial({map:decal}),3.48,1.42,5.103);
  box(dressings,metal,5,.022,5.101,2.18,.021,.08);
  box(dressings,black,5,.035,5.103,2.18,.005,.02);
  const granite=new T.MeshPhongMaterial({map:tread,bumpMap:tread,bumpScale:.002,shininess:13});
  for(const [y,z,d] of [[0,5.55,.69],[-.15,6.075,.34]]){
    box(dressings,granite,5,y+.003,z,2.38,.005,d);
    for(let i=0;i<4;i++)box(dressings,i%2?black:metal,5,y+.008,z+d/2-.027-i*.014,2.35,.006,.011)
  }
  const mat=tex(512,256,g=>{
    g.fillStyle='#242b29';g.fillRect(0,0,512,256);
    for(let y=6;y<250;y+=4){g.fillStyle='#151919';g.fillRect(6,y,500,2)}
    g.fillStyle='#d6c39e92';g.font='bold 48px Arial';g.textAlign='center';g.fillText('CORNER   24',256,146)
  });
  mesh(dressings,new T.PlaneGeometry(1.89,.98),new T.MeshPhongMaterial({map:mat}),5,.024,4.3).rotation.x=-PI/2;
  for(const [door,s] of [[counter.doorL,1],[counter.doorR,-1]]){
    const trim=new T.Group();door.add(trim);trim.visible=false;replace(trim,'visible',true);
    box(trim,metal,s*.539,0,0,.022,2.5,.068);
    box(trim,metal,0,-1.208,0,1.1,.081,.068);
    const stripe=tex(512,80,g=>{
      g.fillStyle='#143e39';g.fillRect(0,0,512,80);
      g.fillStyle='#dfae58';g.fillRect(0,68,512,7);
      g.fillStyle='#fff9da';g.font='bold 26px Microsoft JhengHei';g.textAlign='center';
      g.fillText(s>0?'◀     自動門     AUTOMATIC':'AUTOMATIC     自動門     ▶',256,45)
    });
    for(const dir of [-1,1])mesh(trim,new T.PlaneGeometry(1.08,.157),new T.MeshBasicMaterial({map:stripe}),0,-.25,.029*dir).rotation.y=dir<0?PI:0
  }
  const dirt=tex(384,512,g=>{
    for(let i=0;i<2400;i++){
      const x=Math.random()*384,y=Math.random()*512,r=Math.random()**6*1.4+.17;
      g.fillStyle='#cee5ff50';g.fillRect(x,y,r,r*1.45);
      if(r>1.4){g.fillStyle='#cde5ff1c';g.fillRect(x,y,.55,Math.random()*40)}
    }
  });
  const mist=new T.MeshBasicMaterial({map:dirt,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide});
  const windowStart=dressings.children.length;
  for(let i=0;i<6;i++)mesh(dressings,new T.PlaneGeometry(1.77,2.2),mist,-6.02+i*1.785,1.5,5.084);
  for(let i=0;i<5;i++)mesh(dressings,new T.PlaneGeometry(1.95,2.2),mist,7.484,1.5,-4+i*2).rotation.y=-PI/2;
  for(const o of dressings.children.slice(windowStart))o.layers.set(SHOP_EYE);
  // Shared package fronts also appear on the item in the player's hands.
  const names=['RAIN  /  UMBRELLA','RAINCOAT','FACIAL TISSUE','ALKALINE AA','SOFT COTTON','MINT DROPS','SKIN CARE','PROTECTION'];
  const daily=CATS.find(c=>c.id==='daily');
  daily.items.forEach((it,i)=>{
    const sheet=tex(384,496,g=>{
      const base=['#153958','#e68b21','#497eb1','#292728','#89395d','#135844','#318092','#492341'][i];
      const hue=g.createLinearGradient(0,0,388,465);
      hue.addColorStop(0,base);hue.addColorStop(.52,it.c);hue.addColorStop(1,base);
      g.fillStyle=hue;g.fillRect(0,0,384,496);
      g.fillStyle='#ffffff24';
      for(let j=0;j<9;j++){g.beginPath();g.arc(324,427,55+j*18,0,6.29);g.lineWidth=4;g.strokeStyle='#ffffff2a';g.stroke()}
      g.fillStyle='#fff9e9';g.font='bold 26px Arial';g.fillText('24   /   DAILY',22,52);
      g.fillRect(22,74,340,2);
      g.fillStyle='#fffdf0ed';g.fillRect(0,110,384,134);
      g.fillStyle=base;g.font='900 63px Microsoft JhengHei';g.fillText(it.n,20,184,340);
      g.font='bold 24px Arial';g.fillText(names[i],23,222);
      g.fillStyle='#ffffff';g.font='bold 76px Arial';g.fillText(['UV','01','100','AA','24','涼','+','03'][i],24,372);
      g.font='bold 20px Arial';g.fillText('TAIPEI     •     CORNER',22,464);
      g.fillStyle='#f7f4e8';g.fillRect(269,420,95,56);g.fillStyle='#202227';
      for(let k=0;k<30;k++)g.fillRect(275+k*2.7,425,1+(k%3)*.5,44);
      for(let j=0;j<6;j++){g.fillStyle='#12151838';g.fillRect(0,3*j,384,1)}
    });
    surfaces.daily.set(it,sheet)
  });
  const labelMats=new Map();
  function label(row,col){
    const id=row*4+col;
    if(!labelMats.has(id)){
      const t=maps.labels.clone();t.repeat.set(.238,.238);t.offset.set(col*.25+.006,(3-row)*.25+.006);
      const mat=surfaces.lit(new T.MeshStandardMaterial({map:t,roughness:.42,emissive:0x090806}));
      labelMats.set(id,mat)
    }
    return labelMats.get(id)
  }
  // Clones share the image source but each cell owns its UV transform.
  function updateAtlas(){
    if(!maps.labels.image?.complete)return;
    for(const mat of labelMats.values())mat.map.needsUpdate=true;
    atlasReady=true
  }
  let atlasReady=false;
  const can=new T.CylinderGeometry(.072,.072,.16,24),tin=new T.MeshPhongMaterial({color:0x969a93,shininess:65});
  // Rounded boxes move vertices toward the corners. Reproject the print
  // in local metres so an entire label fills the face, including its margins.
  const cartons=new Map();
  function printedBox(w,h,d,r){
    const key=[w,h,d,r].join('/');
    if(cartons.has(key))return cartons.get(key);
    const geo=rbox(w,h,d,r).clone(),{position:p,uv}=geo.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)/w,y=p.getY(i)/h,z=p.getZ(i)/d;
      const face=Math.floor(i/(p.count/6));
      const u=[-z,z,x,x,x,-x][face],v=[y,y,-z,z,y,y][face];
      uv.setXY(i,.5+u,.5+v)
    }
    cartons.set(key,geo);return geo
  }
  // Bags keep the hand model's proportions (foil 1.04 x 1.29 x .43) at shelf size.
  const photoMats=new Map(),packetGeo=surfaces.foil(.236,.293,.098).rotateY(Math.PI/2),endcapPacket=surfaces.foil(.2,.248,.083);
  const hiddenPack=new T.MeshBasicMaterial({visible:false});
  // Noodles, drinks and snack boxes are the hand-held model at shelf scale:
  // cups and bowls stacked, rows behind the front. One InstancedMesh per item
  // and material; a sold facing collapses its copies before each render.
  const stockKinds=['cup','bowl','can','bottle','carton','box'],placements=new Map(),stockRefs=[];
  const span=new T.Box3(),extent=new T.Vector3(),centre=new T.Vector3(),zero=new T.Matrix4().makeScale(0,0,0);
  function shelve(cat,m){
    const {it,side}=m.userData,{box}=stock(it),size=box.getSize(new T.Vector3()),cooler=cat.id==='drink';
    // The first frame can be a close-up. Resolve the rack's world transform
    // before measuring any of its stocked facings, even if it hasn't drawn yet.
    m.updateWorldMatrix(true,true);
    span.setFromObject(m).getSize(extent);span.getCenter(centre);
    const s=Math.min((side?extent.z:extent.x)*.95/size.x,.29/size.y),d=size.z*s,h=size.y*s;
    const stack=it.k==='cup'||it.k==='bowl'||it.tin?Math.max(1,Math.min(3,Math.floor(.31/h))):1; // boards leave .32 m between tiers
    // Gondola stock starts at the board edge; endcaps and the cooler at the old package front.
    const front=side?m.parent.position.x+side*.44:span.max.z,budget=side?.41:cooler?front+4.88:.28;
    const rows=Math.max(1,Math.min(cooler?4:3,Math.floor(budget/(d+.01))));
    const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),side?side*PI/2:0),scale=new T.Vector3().setScalar(s);
    if(!placements.has(it))placements.set(it,[]);
    for(let r=0;r<rows;r++)for(let k=0;k<stack;k++){
      const inset=d/2+r*(d+.01),y=span.min.y+k*(h+.002)-box.min.y*s;
      const at=side?new T.Vector3(front-side*inset,y,centre.z):new T.Vector3(centre.x,y,front-inset);
      // Rows behind the cooler front are display depth and stay when the front is taken.
      placements.get(it).push({root:cooler&&r?null:m,owner:m,matrix:new T.Matrix4().compose(at,turn,scale)})
    }
  }
  function stockFinish(m){
    const c=m.clone();
    if(c.transparent&&!c.depthWrite){c.transparent=false;c.alphaTest=.5}
    return surfaces.lit(c)
  }
  for(const cat of CATS){
    for(const m of cat.meshes){
      const {it,side,endcap}=m.userData;
      if(cat.id==='fresh'){
        replace(m,'material',hiddenPack);
        for(const child of m.children)replace(child,'visible',false);
        const shell=new T.Group(),food=surfaces.fresh(it).g.clone();
        // Original triangle roots lie on their side with a compressed local Y.
        m.updateMatrix();
        const inv=m.matrix.clone().setPosition(0,0,0).invert();
        shell.matrixAutoUpdate=false;shell.matrix.copy(inv);
        shell.add(food);m.add(shell);shell.visible=false;replace(shell,'visible',true);
        food.position.y=({vac:-.007,congee:-.019,roll:.044,onsen:.022,tri:.034,sandwich:.032})[it.k]??-.001;
        if(it.k==='vac'||it.k==='onsen')food.position.z=.079;
        continue
      }
      const row=cat.id==='noodle'?0:cat.id==='snack'?1:cat.id==='drink'?2:cat.id==='daily'?3:-1;
      if(row<0)continue;
      if(stockKinds.includes(it.k)){
        shelve(cat,m);replace(m,'material',hiddenPack);
        for(const child of m.children)replace(child,'visible',false);
        continue
      }
      const photo=surfaces.label(it);
      if(photo&&!photoMats.has(photo))photoMats.set(photo,surfaces.lit(new T.MeshStandardMaterial({
        map:photo,roughness:it.k==='bag'?.34:.54,metalness:.035,emissiveMap:photo,emissive:0x303030})));
      const print=photo?photoMats.get(photo):label(row,cat.items.indexOf(it)%4);
      if(m.geometry.type==='PlaneGeometry'&&cat.id==='noodle'){
        // Keep the selectable root and replace its upright lid with a standing container.
        const w=m.geometry.parameters.width;
        replace(m,'geometry',new T.CylinderGeometry(w*.49,w*.395,w*.94,28));
        replace(m,'material',[print,tin,tin]);
        for(const child of m.children)replace(child,'visible',false);
        const lip=mesh(m,new T.TorusGeometry(w*.48,.005,6,32),tin,0,w*.47,0);lip.rotation.x=PI/2;
        lip.visible=false;replace(lip,'visible',true);
        const front=mesh(m,new T.CylinderGeometry(w*.494,w*.406,w*.89,20,1,true,-1.35,2.7),print,0,0,0);
        front.visible=false;replace(front,'visible',true)
      }else if(m.geometry.type==='PlaneGeometry'&&row===2){
        replace(m,'geometry',can);replace(m,'material',[print,tin,tin])
      }else if(m.geometry.type==='PlaneGeometry'){
        replace(m,'geometry',printedBox(.215,.275,.048,.011));replace(m,'material',print)
      }else if(it.k==='bag'&&side){
        for(const child of m.children)replace(child,'visible',false);
        replace(m,'geometry',packetGeo);replace(m,'scale',new T.Vector3(1,1,1));
        replace(m,'material',print)
      }else if(endcap&&it.k==='bag'){
        replace(m,'geometry',endcapPacket);replace(m,'material',print)
      }else if(m.geometry.type==='CylinderGeometry'){
        const wrap=mesh(m,new T.CylinderGeometry(.081,.081,.199,22,1,true,-1.44,2.88),print,0,-.016,0);
        wrap.visible=false;replace(wrap,'visible',true)
      }else if(endcap||side||row===2){
        if(endcap)replace(m,'geometry',printedBox(.2,.28,.1,.009));
        else if(side&&m.geometry.type==='BoxGeometry')replace(m,'geometry',printedBox(.34,.27,.3,.012));
        replace(m,'material',print)
      }
    }
  }
  const finishes=new Map();
  for(const [it,list] of placements)for(const {geometry,material} of stock(it).parts){
    if(!finishes.has(material))finishes.set(material,stockFinish(material));
    const inst=new T.InstancedMesh(geometry,finishes.get(material),list.length);
    inst.frustumCulled=false;inst.receiveShadow=true;
    // A click on any copy picks the shelf product it stands for.
    inst.userData.owners=list.map(p=>p.owner);
    list.forEach(({root,matrix},i)=>{inst.setMatrixAt(i,matrix);if(root)stockRefs.push({root,inst,i,matrix,shown:true})});
    dressings.add(inst)
  }
  // The overhead game's display rows behind each cooler front are replaced by the instances.
  for(const o of scene.children)if(o.userData.decor)replace(o,'visible',false);
  const beforeRender=scene.onBeforeRender;
  scene.onBeforeRender=function(...args){
    for(const r of stockRefs){
      const on=r.root.visible;if(on===r.shown)continue;
      r.shown=on;r.inst.setMatrixAt(r.i,on?r.matrix:zero);r.inst.instanceMatrix.needsUpdate=true
    }
    return beforeRender.apply(this,args)
  };
  // Powder-coated racking, rail inserts, shelf lights, chiller seals and kick vents.
  for(const x of [-1.5,1.5,4.5]){
    for(const sign of [-1,1]){
      for(const z of [-2.58,-1.12,.38])box(dressings,metal,x+sign*.45,1.02,z,.038,1.96,.04);
      for(let j=0;j<5;j++){
        const y=.12+j*.35;
        if(x===4.5){
          // Fit a shallow shelf under the recessed blister packs.
          box(dressings,metal,x+sign*.244,y+.044,-1.1,.458,.029,3);
        }
        box(dressings,black,x+sign*.485,y-.012,-1.1,.021,.061,3.01);
        box(dressings,metal,x+sign*.486,y+.024,-1.1,.022,.012,3.01);
        box(dressings,warm,x+sign*.446,y-.046,-1.1,.018,.009,2.99)
      }
    }
    for(let j=0;j<4;j++){
      box(dressings,metal,x,.105+j*.38,.727,.955,.029,.184);
      box(dressings,black,x,.088+j*.38,.81,.955,.056,.026)
    }
    box(dressings,black,x,.047,.777,.978,.088,.13)
  }
  for(let i=0;i<=5;i++){
    const x=.5+1.2*i;
    box(dressings,black,x,1.22,-3.914,.066,2.31,.072);
    box(dressings,led,x+.04,1.24,-3.939,.014,2.07,.012)
  }
  for(let i=0;i<10;i++)box(dressings,i%2?black:metal,1.5,.016+i*.017,-3.863,10.02,.016,.05);
  for(let i=0;i<5;i++){
    box(dressings,black,1.5,2.235+i*.026,-3.885,10.02,.014,.04);
    box(dressings,led,3.5,.21+i*.33,-3.917,5.96,.009,.016)
  }
  // One commercial block across the lane. The side street is residential.
  const rack=tex(1200,480,g=>{
    g.fillStyle='#191c1c';g.fillRect(0,0,1200,480);
    for(let i=0;i<40;i++){
      const x=i%10*120,y=Math.floor(i/10)*120;
      const color=['#524e43','#944a38','#2a4453','#335853','#654130'][i*13%5];
      for(let k=0;k<3;k++){
        const left=x+6+k*36;
        g.fillStyle='#cec9ba';g.fillRect(left,y+7,33,78);
        g.fillStyle=color;g.fillRect(left,y+9,33,28);g.fillRect(left,y+61,33,20);
        g.fillStyle='#393830';g.fillRect(left+3,y+44,27,4);g.fillRect(left+6,y+51,21,2)
      }
      g.fillStyle='#d7dbce';g.fillRect(x+2,y+89,116,27);
      g.fillStyle='#25272b';g.font='bold 25px Arial';g.fillText(String(i+1).padStart(2,'0'),x+40,y+112)
    }
  });
  mesh(dressings,new T.PlaneGeometry(2.31,.88),new T.MeshPhongMaterial({map:rack}),-6.81,1.97,1.085).rotation.y=PI/2;
  // Laminated stone, a rubber reader pad and a brushed edge along the till.
  const laminate=tex(384,384,(g,w,h)=>{
    g.fillStyle='#344040';g.fillRect(0,0,w,h);
    for(let i=0;i<20500;i++){
      const l=Math.random()*145|0;
      g.fillStyle='rgba('+l+','+(l+4)+','+(l+4)+',.52)';
      g.fillRect(Math.random()*w,Math.random()*h,Math.random()*2.8,1.5)
    }
  });
  laminate.wrapS=laminate.wrapT=T.RepeatWrapping;laminate.repeat.set(2,8);laminate.anisotropy=8;
  const stone=new T.MeshPhongMaterial({map:laminate,bumpMap:laminate,bumpScale:.0011,specular:0x434748,shininess:23,
    polygonOffset:true,polygonOffsetUnits:-1});
  mesh(dressings,new T.PlaneGeometry(1.08,4.56),stone,-5,1.071,1.25).rotation.x=-PI/2;
  box(dressings,metal,-4.438,1.037,1.25,.008,.036,4.56);
  box(dressings,black,-4.455,.966,1.25,.022,.033,4.49);
  box(dressings,warm,-4.45,.944,1.25,.013,.007,4.49);
  const paypad=tex(512,340,g=>{
    g.fillStyle='#112323';g.fillRect(0,0,512,340);
    g.strokeStyle='#88f4dd';g.lineWidth=9;
    for(let j=0;j<4;j++){
      g.beginPath();g.arc(199,134,39+j*25,-.71,.71);g.stroke()
    }
    g.fillStyle='#d8f5ed';g.font='bold 38px Microsoft JhengHei';g.textAlign='center';g.fillText('感應區   TAP HERE',256,284)
  });
  const reader=mesh(dressings,new T.PlaneGeometry(.215,.141),new T.MeshBasicMaterial({map:paypad}),-4.75,1.132,.55);
  reader.rotation.order='YXZ';reader.rotation.set(-PI/2,PI/2,0);
  for(let j=0;j<4;j++)box(dressings,led,-4.841,1.113,.49+j*.041,.01,.008,.023);
  const trim=tex(960,216,g=>{
    g.fillStyle='#065149';g.fillRect(0,0,960,216);
    g.fillStyle='#eab864';g.fillRect(0,0,9,216);
    g.fillStyle='#f7eed9';g.font='900 70px Microsoft JhengHei';g.fillText('轉角咖啡',48,101);
    g.font='bold 27px Arial';g.fillText('CORNER   /   FRESHLY BREWED',51,163);
    g.font='bold 36px Microsoft JhengHei';g.fillText('美式     45',585,89);g.fillText('拿鐵     55',585,153);
    g.fillStyle='#f2cb88';g.fillRect(516,38,2,142);
    g.font='bold 29px Arial';g.fillText('NT$',808,89);g.fillText('NT$',808,153)
  });
  const poster=new T.MeshBasicMaterial({map:trim});
  // The stock rack covers the centre of the overhead wall logo.
  for(const o of scene.children){
    if(o.geometry?.type==='PlaneGeometry'&&Math.abs(o.position.x+6.98)<.001&&o.position.y===1.95)
      replace(o,'visible',false)
  }
  box(dressings,metal,-6.939,1.983,3.34,.065,.427,1.72);
  mesh(dressings,new T.PlaneGeometry(1.68,.38),poster,-6.902,1.983,3.34).rotation.y=PI/2;
  const kraft=new T.MeshPhongMaterial({color:0xb99b71,shininess:3,side:T.DoubleSide});
  const rimPaper=new T.MeshLambertMaterial({color:0xf8edd3});
  const cupWall=new T.CylinderGeometry(.075,.055,.134,20,1,true);
  const cupLip=new T.TorusGeometry(.075,.004,5,22);
  for(const z of [2.96,3.24,3.52]){
    for(let j=0;j<11;j++){
      mesh(dressings,cupWall,kraft,-6.61,1.026+j*.023,z);
      mesh(dressings,cupLip,rimPaper,-6.61,1.093+j*.023,z).rotation.x=PI/2
    }
  }
  const mapPanel=tex(512,192,g=>{
    g.fillStyle='#0b2225';g.fillRect(0,0,512,192);g.fillStyle='#95e8cc';
    g.font='bold 37px monospace';g.fillText('CORNER 24   /   01',28,53);
    g.fillRect(28,73,455,3);g.font='bold 56px monospace';g.fillText('歡迎光臨',28,149);
    g.font='24px monospace';g.fillText('WELCOME',365,148)
  });
  const welcome=mesh(dressings,new T.PlaneGeometry(.36,.133),new T.MeshBasicMaterial({map:mapPanel}),-4.794,1.184,1.2);
  welcome.rotation.y=PI/2;welcome.layers.set(SHOP_MAP);
  const scannerStart=dressings.children.length;
  // The customer-facing display follows optional add-ons, discounts and bag fees.
  let total=null;
  const panel=tex(512,192,g=>{
    g.fillStyle='#0b2225';g.fillRect(0,0,512,192);g.fillStyle='#95e8cc';
    g.font='bold 37px monospace';g.fillText('CORNER 24   /   01',28,53);
    g.fillRect(28,73,455,3);
    g.font='bold 56px monospace';g.fillText(total===null?'歡迎光臨':'NT$ '+total,28,149,308);
    g.font='24px monospace';g.fillText(total===null?'WELCOME':'TOTAL',365,148);
    g.fillStyle='#04151b38';for(let y=0;y<192;y+=4)g.fillRect(0,y,512,1)
  });
  box(dressings,black,-4.798,1.184,1.2,.006,.15,.377);
  box(dressings,metal,-4.797,1.104,1.2,.004,.004,.36);
  box(dressings,black,-5.015,1.291,1.187,.355,.006,.312);
  box(dressings,metal,-5.015,1.294,1.187,.32,.004,.29);
  const scanBed=tex(512,440,(g,w,h)=>{
    const glass=g.createLinearGradient(0,0,w,h);
    for(const [stop,color] of [[0,'#101414'],[.24,'#274249'],[.28,'#36484c'],[.56,'#101b20'],[1,'#152022']])glass.addColorStop(stop,color);
    g.fillStyle=glass;g.fillRect(0,0,w,h);
    g.shadowBlur=24;g.shadowColor='#ff2a29';g.fillStyle='#ed5147';g.fillRect(42,227,428,4);
    g.shadowBlur=0;g.fillStyle='#d3d3ce';g.font='bold 20px Arial';g.fillText('C24   •   SCAN',30,402)
  });
  mesh(dressings,new T.PlaneGeometry(.268,.295),new T.MeshBasicMaterial({map:scanBed}),-5.015,1.297,1.187).rotation.set(-PI/2,PI/2,0,'YXZ');
  mesh(dressings,new T.PlaneGeometry(.36,.133),new T.MeshBasicMaterial({map:panel}),-4.794,1.184,1.2).rotation.y=PI/2;
  for(const o of dressings.children.slice(scannerStart))o.layers.set(SHOP_EYE);
  // The glass reflects the opposite facade along the camera ray, with a
  // much weaker reflection of the ceiling lights when viewed from indoors.
  const glazing=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{shops:{value:maps.street},flats:{value:maps.homes}},
    vertexShader:`varying vec3 pos;
      void main(){vec4 q=modelMatrix*vec4(position,1.);pos=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader:`uniform sampler2D shops,flats;varying vec3 pos;
      void main(){
        vec3 v=normalize(pos-cameraPosition);
        bool side=pos.x>7.4;
        vec3 n=side?vec3(1.,0.,0.):vec3(0.,0.,1.);
        vec3 r=reflect(v,n);
        float f=pow(1.-abs(dot(v,n)),3.);
        vec3 color=vec3(.23,.33,.38);float opacity=.045+f*.14;
        if(dot(r,n)>.001){
          vec3 hit=pos+r*((side?12.15-pos.x:12.96-pos.z)/dot(r,n));
          float u=1.-(hit.x+16.)/20.;
          vec2 uv=side?vec2(.5+hit.z/26.,.5+(hit.y-4.15)/13.):vec2(fract(u),.5+(hit.y-3.15)/10.);
          color=side||u<0.||u>1.?texture2D(flats,uv).rgb:texture2D(shops,uv).rgb;
          opacity=(.105+.21*f)*smoothstep(-.04,.14,uv.y)*(1.-smoothstep(.93,1.06,uv.y));
          color*=vec3(.9,1.09,1.15);
        }else if(r.y>.02){
          vec2 light=pos.xz+r.xz*(3.05-pos.y)/r.y;
          vec2 cell=abs(mod(light+1.5,3.)-1.5);
          float d=length(max(cell-vec2(.23,.87),0.));
          float beam=exp(-d*24.)*(1.-smoothstep(4.,5.,abs(light.y)))*(1.-smoothstep(6.6,7.3,abs(light.x)));
          color+=vec3(.66,.7,.69)*beam;opacity+=.21*beam;
        }
        gl_FragColor=vec4(color,opacity);
      }`
  });
  glazing.userData.pickThrough=true;
  const outsideStart=dressings.children.length;
  for(const [x,z,w,yaw] of [[-1.55,5.087,10.8,0],[6.85,5.087,1.3,0],[7.49,0,10,-PI/2]]){
    mesh(dressings,new T.PlaneGeometry(w,2.22),glazing,x,1.52,z).rotation.y=yaw
  }
  for(const door of [counter.doorL,counter.doorR]){
    replace(door,'material',glazing);
  }
  // Brushed-aluminium cap, automatic door sensor and the illuminated shop band.
  const band=tex(2048,128,(g,w,h)=>{
    const fade=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,'#024c48'],[.11,'#048577'],[.36,'#0baf99'],[.73,'#088c7e'],[.74,'#fff4bd'],[.82,'#fffce2'],[.83,'#ffcc59'],[1,'#ff9c23']])fade.addColorStop(t,c);
    g.fillStyle=fade;g.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){
      const x=Math.round(i*w/12);
      g.fillStyle='#172c3170';g.fillRect(x,0,2,h);
      g.fillStyle='#fff3';g.fillRect(x+2,0,1,h);
      const gleam=g.createRadialGradient(x+82,48,1,x+82,48,95);
      gleam.addColorStop(0,'#ffffe429');gleam.addColorStop(1,'#f4fffe00');
      g.fillStyle=gleam;g.fillRect(x,0,174,h)
    }
  });
  box(dressings,metal,.25,3.12,5,14.65,.74,.25);
  mesh(dressings,new T.PlaneGeometry(14.61,.682),new T.MeshBasicMaterial({map:band}),.25,3.12,5.128);
  box(dressings,metal,5,3.12,5.14,2.66,.716,.082);
  const logo=tex(1024,256,(g,w,h)=>{
    const glow=g.createLinearGradient(0,0,0,h);
    glow.addColorStop(0,'#06675e');glow.addColorStop(.45,'#149f88');glow.addColorStop(1,'#01695f');
    g.fillStyle=glow;g.fillRect(0,0,w,h);
    g.fillStyle='#ffe29c';g.fillRect(0,222,w,20);
    g.fillStyle='#fffef2';g.font='900 154px Microsoft JhengHei,sans-serif';g.fillText('轉角',45,167);
    g.font='900 111px Arial,sans-serif';g.fillText('CORNER',382,154,429);
    g.fillStyle='#ffe193';g.font='900 139px Arial,sans-serif';g.fillText('24',830,160,164)
  });
  mesh(dressings,new T.PlaneGeometry(2.62,.68),new T.MeshBasicMaterial({map:logo}),5,3.12,5.183);
  box(dressings,black,5,2.633,5.123,.236,.065,.044);
  oval(dressings,black,5,2.61,5.147,.073,.048,.048);
  box(dressings,led,5.085,2.633,5.15,.009,.006,.004);
  for(const x of [3.85,6.15]){
    box(dressings,metal,x,1.31,5.096,.125,2.62,.025);
    for(const e of [-1,1])box(dressings,black,x+e*.054,1.31,5.11,.005,2.62,.003)
  }
  const street=new T.MeshBasicMaterial({map:maps.street,fog:false});
  const homes=new T.MeshBasicMaterial({map:maps.homes,fog:false});
  mesh(dressings,new T.PlaneGeometry(20,10),street,-6,3.15,12.96).rotation.y=PI;
  for(const x of [-26,14])mesh(dressings,new T.PlaneGeometry(20,10),homes,x,3.15,12.96).rotation.y=PI;
  mesh(dressings,new T.PlaneGeometry(26,13),homes,12.15,4.15,0).rotation.y=-PI/2;
  // Close the two sight lines beyond the playable block and carry the paving
  // right up to the side apartments. Reuse the arcade map at its original scale.
  mesh(dressings,new T.PlaneGeometry(26,13),homes,-18,4.15,0).rotation.y=PI/2;
  mesh(dressings,new T.PlaneGeometry(31,10),homes,-3,3.15,-12.9);
  const apron=new T.PlaneGeometry(30.3,21.8);
  const uv=apron.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*30.3-8.7)/19.6,(uv.getY(i)*21.8-.2)/3.6);
  mesh(dressings,apron,new T.MeshBasicMaterial({map:paving,color:0x888e95}),-2.85,-.312,-2.1).rotation.x=-PI/2;
  // A textured carriageway with broken reflections in the wet aggregate.
  const asphalt=tex(1024,256,(g,w,h)=>{
    const pixels=g.createImageData(w,h);
    for(let j=0;j<w*h;j++){
      const l=92+Math.random()*103+23*Math.sin(j*.049);
      pixels.data.set([l,l,l,255],4*j)
    }
    g.putImageData(pixels,0,0)
  });
  asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;
  const wet=new T.ShaderMaterial({
    uniforms:{lane:{value:maps.street},noiseMap:{value:asphalt},dark:{value:1}},
    vertexShader:`varying vec3 p;void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
    fragmentShader:`uniform sampler2D lane,noiseMap;uniform float dark;varying vec3 p;
      void main(){
        vec3 d=p-cameraPosition;
        vec2 hit=p.xy+vec2(d.x,-d.y)*(12.96-p.z)/max(.01,d.z);
        float grain=texture2D(noiseMap,p.xz*vec2(.26,.92)).r;
        vec2 uv=vec2(1.-(hit.x+16.)/20.,.5+(hit.y-3.15)/10.);
        uv+=vec2(.021,.12)*(grain-.58);
        vec3 neon=texture2D(lane,clamp(uv,.002,.998)).rgb;
        vec3 c=vec3(.068,.086,.104)*(.56+grain)+vec3(.08)*(1.-dark);
        c+=neon*(.24+.25*dark)*smoothstep(.2,.72,grain);
        gl_FragColor=vec4(c,1.);
      }`
  });
  counter.road.layers.set(SHOP_MAP);
  mesh(dressings,new T.PlaneGeometry(30.3,4.2),wet,-2.85,-.298,10.9).rotation.x=-PI/2;
  for(const o of dressings.children.slice(outsideStart))o.layers.set(SHOP_EYE);
  const porch=new T.PointLight(0xffdfb8,1.12,4,1.4);porch.position.set(4.05,2.09,6.58);dressings.add(porch);
  const light=new T.PointLight(0xa3e1ff,.54,4.4,1.6);light.position.set(3.3,1.95,-3.28);dressings.add(light);
  const till=new T.PointLight(0xffb772,.68,5,1.7);till.position.set(-4.7,2.45,.98);dressings.add(till);
  const weave=tex(256,256,(g,w,h)=>{
    g.fillStyle='#e8e7e5';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=2){
      g.fillStyle='#0d132917';g.fillRect(0,y,w,1);
      for(let x=y%6;x<w;x+=6){g.fillStyle=Math.random()<.5?'#14191e32':'#ffffff85';g.fillRect(x,y,3,1)}
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,2);
  const cloth=color=>new T.MeshPhongMaterial({color,emissive:new T.Color(color).multiplyScalar(.24).addScalar(.027),emissiveMap:weave,map:weave,bumpMap:weave,bumpScale:.002,shininess:9,specular:0x181717});
  const shade=tex(128,128,g=>{
    const f=g.createRadialGradient(64,64,0,64,64,64);f.addColorStop(0,'#040404ba');f.addColorStop(.42,'#08080660');f.addColorStop(1,'#08080800');g.fillStyle=f;g.fillRect(0,0,128,128)
  });
  const shadeMat=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),shadowGeo=new T.PlaneGeometry(.97,.77);
  function cut(profile){
    const geo=new T.LatheGeometry(profile.slice().reverse().map(([y,r])=>new T.Vector2(r,-y)),28);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),a=i%profile.length;
      pos.setY(i,y+.007*Math.sin(pos.getX(i)*22+4*a)+.007*Math.cos(pos.getZ(i)*28+a))
    }
    geo.computeVertexNormals();return geo
  }
  const thigh=cut([[-.08,.033],[-.02,.093],[.1,.091],[.25,.079],[.31,.084],[.333,.072],[.36,.083],[.409,.068]]);
  const shin=cut([[-.04,.065],[.014,.078],[.041,.069],[.06,.078],[.155,.076],[.255,.06],[.29,.069],[.306,.058],[.337,.071],[.356,.067]]);
  const sleeve=cut([[-.078,.012],[-.061,.051],[0,.083],[.065,.082],[.18,.07],[.25,.076],[.278,.064],[.307,.075],[.35,.059]]);
  const lower=cut([[-.035,.063],[.027,.07],[.06,.059],[.087,.069],[.2,.055],[.23,.062],[.265,.042]]);
  const cuff=new T.CylinderGeometry(.05,.043,.055,20),sole=rbox(.143,.038,.266,.018),soleMat=cloth(0x53514b);
  const carryMat=new T.MeshPhongMaterial({color:0xf2ebd9,emissive:0x27241e,side:T.DoubleSide,shininess:9});
  // Pleats run down from the gathered lip to the rectangular load.
  const carryShape=cut([[0,.093],[.014,.101],[.048,.115],[.107,.131],[.18,.133],[.228,.13],[.24,.117],[.243,0]]);
  const bagVertices=carryShape.attributes.position;
  for(let i=0;i<bagVertices.count;i++){
    const x=bagVertices.getX(i),z=bagVertices.getZ(i),a=Math.atan2(x,z),y=bagVertices.getY(i);
    const gather=Math.max(0,1+y/.24);
    const fold=1+gather*(.051*Math.sin(11*a+y*13)+.036*Math.sin(8*a-y*9));
    const square=v=>Math.sign(v)*Math.pow(Math.abs(v),.57);
    const r=Math.hypot(x,z)*fold;
    bagVertices.setXYZ(i,r*square(Math.sin(a)),y+gather*.006*Math.cos(6*a),r*square(Math.cos(a))*(1-.27*gather))
  }
  carryShape.computeVertexNormals();
  const handles=[-1,1].map(s=>new T.TubeGeometry(new T.CatmullRomCurve3([
    [-.074,-.089,s*.035],[-.057,-.021,s*.009],[-.037,0,s*.004],
    [.037,0,s*.004],[.057,-.021,s*.009],[.074,-.089,s*.035]
  ].map(p=>new T.Vector3(...p))),32,.006,8,false));
  let poseTime=0,poseDelta=0;
  const hair=cloth(0x241e1b),denim=cloth(0x29313a),shirt=cloth(0x194d48),skin=cloth(0xbd8868);
  const heads=[];
  function headGeometry(id){
    if(heads[id])return heads[id];
    const vertices=[],uv=[],indices=[];
    // Horizontal skull sections. Taper at the jaw, project the bridge of the nose,
    // recess the eye sockets, and wrap the temple UVs behind the ears.
    const rings=[
      [-.13,.021,.035,.049],[-.116,.047,.063,.022],[-.088,.068,.083,.005],
      [-.055,.077,.091,0],[-.022,.083,.098,-.003],[.012,.084,.099,-.006],
      [.043,.086,.105,-.009],[.082,.084,.098,-.012],[.115,.068,.082,-.012],
      [.138,.042,.05,-.012],[.148,.002,.004,-.012]];
    for(let r=0;r<rings.length;r++){
      const [y,rx,rz,z0]=rings[r];
      for(let j=0;j<=48;j++){
        const a=(j/48-.5)*2*PI,x=Math.sin(a)*rx;
        let z=z0+Math.cos(a)*rz;
        if(Math.cos(a)>0){
          z+=.025*Math.exp(-((x/.016)**2)-((y+.023)/.04)**2);
          z-=.009*Math.exp(-(((Math.abs(x)-.032)/.019)**2)-((y-.012)/.019)**2)
        }
        vertices.push(x,y,z);
        const u=.5+Math.sin(Math.max(-1.5,Math.min(1.5,a)))*.396;
        const v=Math.max(.035,Math.min(.985,(y+.131)/.236));
        uv.push(((id%2)+u)*.5,(1-(id>>1)+v)*.5);
        const k=r*49+j;if(j&&r)indices.push(k-50,k-49,k,k-50,k,k-1)
      }
    }
    const shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    shape.setIndex(indices);shape.computeVertexNormals();heads[id]=shape;return shape
  }
  const faceMat=new T.MeshPhongMaterial({map:maps.faces,shininess:9,specular:0x14100c,emissive:0x110d0b});
  const capMat=cloth(0x163832);
  const smokeMap=tex(128,128,g=>{
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#ffffffe0');grad.addColorStop(.45,'#ffffff66');grad.addColorStop(1,'#ffffff00');
    g.fillStyle=grad;g.fillRect(0,0,128,128)
  });
  const strapCache=new Map();
  let serial=0,shopperIndex=0;
  const fabric=new Map();
  function personView(g,on,frame){
    let rig=people.get(g);
    if(!rig&&!on)return;
    if(!rig){
      const spec=g.userData.wardrobe,id=spec.cap?0:++serial%4;
      const original=g.children.slice(0,8),parts=new T.Group();
      const [legL,legR,,, ,armL,armR,face]=original;
      if(face?.name!=='character-face')return;
      const tint=new T.Color(spec.uniform||spec.shirt).lerp(new T.Color(0x77756e),.37).multiplyScalar(.86);
      if(!fabric.has(spec.uniform||spec.shirt))fabric.set(spec.uniform||spec.shirt,cloth(tint));
      const jacket=spec.cap?shirt:fabric.get(spec.uniform||spec.shirt);
      g.add(parts);
      const head=new T.Group();parts.add(head);head.position.set(0,1.612,.018);
      mesh(head,headGeometry(id),faceMat,0,0,0);
      oval(head,hair,0,.007,-.053,.089,.141,.079);
      oval(head,hair,0,.105,-.016,.089,.056,.104);
      for(const s of [-1,1]){
        oval(head,skin,s*.085,-.008,-.002,.013,.031,.018);
        oval(head,hair,s*.079,.056,-.027,.014,.068,.064);
        if(id===1||id===2)oval(head,hair,s*.078,-.035,-.056,.026,.15,.063)
      }
      if(spec.cap){
        oval(head,capMat,0,.111,-.008,.101,.067,.121);
        oval(head,capMat,0,.084,.095,.103,.009,.099);
        box(head,warm,0,.113,.111,.041,.014,.005)
      }
      mesh(parts,new T.CylinderGeometry(.059,.078,.18,20),skin,0,1.44,0);
      const coat=new T.LatheGeometry([[0,.81],[.19,.81],[.203,.845],[.184,.93],[.178,1.03],[.21,1.24],[.224,1.34],[.19,1.38],[.09,1.435],[0,1.435]].map(v=>new T.Vector2(...v)),32);
      mesh(parts,coat,jacket,0,0,0).scale.z=.66;
      oval(parts,denim,0,.828,0,.187,.132,.126);
      const collar=mesh(parts,new T.TorusGeometry(.092,.016,8,32),jacket,0,1.423,0);collar.rotation.x=PI/2;
      box(parts,black,0,1.12,.133,.009,.52,.011);
      for(let i=0;i<5;i++)oval(parts,metal,.008,1.31-i*.094,.142,.007,.007,.004);
      if(spec.cap){
        box(parts,capMat,0,1.004,.142,.337,.445,.021);
        box(parts,warm,.104,1.292,.148,.105,.048,.009);
        box(parts,black,.104,1.294,.154,.067,.007,.003)
      }
      if(spec.uniform){
        const bag=cloth(0x49565a);
        mesh(parts,rbox(.314,.397,.16,.066),bag,0,1.154,-.176);
        mesh(parts,rbox(.266,.177,.077,.036),jacket,0,1.077,-.263);
        box(parts,metal,0,1.136,-.303,.224,.006,.004);
        for(const s of [-1,1]){
          const strap=mesh(parts,rbox(.045,.425,.029,.012),bag,s*.128,1.198,.109);
          strap.rotation.z=s*.085;
          oval(parts,bag,s*.139,1.376,-.004,.032,.042,.136);
          box(parts,metal,s*.124,1.184,.127,.046,.028,.007);
          mesh(parts,new T.CylinderGeometry(.083,.084,.036,24),soleMat,s*.214,1.239,0)
        }
      }
      const limbs=[];
      const trouser=cloth(new T.Color(spec.pants||0x37373c).lerp(new T.Color(0x2c3034),.6));
      const shoe=cloth(id%2?0x38322b:0x191b21);
      const jacketTrim=cloth(tint.clone().multiplyScalar(.56));
      for(const s of [-1,1]){
        // Folded pocket flaps and narrow bands around the cuffs.
        if(!spec.cap){
          box(parts,jacket,s*.104,1.035,.102,.121,.135,.022).rotation.y=s*.31;
          box(parts,jacketTrim,s*.104,1.097,.114,.127,.014,.016).rotation.y=s*.31
        }
        const leg=new T.Group(),arm=new T.Group(),knee=new T.Group(),foot=new T.Group(),elbow=new T.Group();
        parts.add(leg,arm);leg.add(knee);knee.add(foot);arm.add(elbow);
        leg.position.set(s*.096,.826,0);knee.position.y=-.376;foot.position.y=-.374;
        arm.position.set(s*.208,1.319,0);arm.rotation.z=s*.081;elbow.position.y=-.317;
        mesh(leg,thigh,trouser,0,0,0).scale.z=1.13;
        mesh(knee,shin,trouser,0,0,0);
        oval(foot,shoe,0,-.014,.048,.071,.054,.142);
        oval(foot,shoe,0,.021,.004,.067,.063,.085);
        mesh(foot,sole,soleMat,0,-.052,.042);
        mesh(arm,sleeve,jacket,0,0,0);
        mesh(elbow,lower,jacket,0,0,0);
        mesh(elbow,cuff,jacketTrim,0,-.268,0);
        oval(elbow,skin,0,-.329,0,.034,.069,.047);
        for(let j=0;j<4;j++)oval(elbow,skin,0,-.387+.005*Math.abs(j-1),.029-j*.019,.015,.04,.012);
        oval(elbow,skin,-s*.022,-.341,.037,.016,.042,.017).rotation.x=-.55;
        limbs.push({s,leg,knee,foot,arm,elbow,ref:s<0?armL:armR,hip:s<0?legL:legR})
      }
      const carry=new T.Group();limbs[1].elbow.add(carry);
      carry.position.set(0,-.37,.018);
      mesh(carry,carryShape,carryMat,0,-.08,0).scale.z=.71;
      for(const handle of handles)mesh(carry,handle,carryMat,0,0,0);
      const shadow=mesh(parts,shadowGeo,shadeMat,0,.004,0);
      shadow.rotation.x=-PI/2;
      rig={original,parts,limbs,head,shadow,carry,held:g.children[8],phase:0,stride:0,last:g.position.clone()};
      if(spec.shopper||spec.stroller||spec.staff||spec.smoker||spec.officer){
        let id=spec.officer?10:spec.staff||spec.smoker||0;
        if(spec.late!=null)id=[2,5,0,9,1,4][spec.late];
        else if(spec.shopper){
          const occupied=new Set(scene.children.filter(o=>o.userData.wardrobe?.shopper).map(o=>people.get(o)?.identity));
          const roster=[2,4,5,3,1,0];
          for(let i=0;i<roster.length;i++){
            id=roster[shopperIndex++%roster.length];
            if(!occupied.has(id))break
          }
        }
        rig.identity=id;
        const actor=makeStoreActor([1,3,4,7].includes(id)?'denim':'shopper',!!spec.stroller,[0,1,1,2,4,0,0,0,3,1][id],!!spec.staff,id,spec.late);
        if(id===3){
          // Two softly folded layers of a wool cowl, attached at the shoulder.
          const wool=cloth(0x6a3b47);
          for(let j=0;j<2;j++){
            const loop=new T.TorusGeometry(.098+j*.012,.025,15,64);
            const p=loop.attributes.position;
            for(let k=0;k<p.count;k++){
              const x=p.getX(k),y=p.getY(k);
              p.setZ(k,p.getZ(k)+.008*Math.sin(x*48+j)-.42*Math.max(0,y)+x*(j?.14:-.17))
            }
            loop.computeVertexNormals();
            mesh(actor.chest,loop,wool,0,.429-j*.028,0).rotation.x=PI/2
          }
        }
        if(spec.late==null&&(id===2||id===4)){
          const leather=cloth(id===2?0x282325:0x583b31);
          const shoulder=id===4?[[.114,.406,-.082],[.112,.416,-.018],[.108,.401,.052],[.098,.355,.11]]:
            [[.15,.39,-.062],[.15,.427,.01],[.126,.37,.113]];
          const path=new T.CatmullRomCurve3([...shoulder,[.064,.258,.16],[-.077,.024,.17],[-.169,-.112,.114],[-.19,-.104,.015],[-.175,-.074,-.099],[.03,.19,-.154],id===4?[.103,.35,-.128]:[.144,.38,-.085]].map(a=>new T.Vector3(...a)),true);
          // Conform the diagonal to the garment in its bind pose. The two body
          // scans have very different chest depths and shoulder heights.
          let belt=strapCache.get(id);
          if(!belt){
          const mannequin=new T.Mesh(actor.torso,leather);
          const ray=new T.Raycaster(),verts=[],faces=[];
          for(let j=0;j<=64;j++){
            const u=j/64,c=path.getPoint(u),t=path.getTangent(u);
            const axis=new T.Vector3(1,0,0).addScaledVector(t,-t.x).normalize();
            const sign=Math.sign(c.z),blend=T.MathUtils.smoothstep(Math.abs(c.z),.05,.125);
            if(id===4&&c.y>.305){
              // Project over the shoulder as the surface turns from chest to back.
              const out=new T.Vector3(0,c.y-.305,c.z).normalize();
              const center=new T.Vector3(c.x,1.345,0);
              ray.set(center.clone().addScaledVector(out,.32),out.clone().negate());
              const hit=ray.intersectObject(mannequin,false)[0];
              if(hit)c.copy(hit.point).addScaledVector(out,.014).sub(new T.Vector3(0,1.04,0))
            }else if(blend>0){
              ray.set(new T.Vector3(c.x,1.04+c.y,sign*.35),new T.Vector3(0,0,-sign));
              const hit=ray.intersectObject(mannequin,false)[0];
              if(hit)c.z=T.MathUtils.lerp(c.z,hit.point.z+sign*.012,blend);
            }
            for(const side of [-1,1])verts.push(...c.clone().addScaledVector(axis,side*.019).toArray());
            if(j){const i=2*j;faces.push(i-2,i-1,i,i-1,i+1,i)}
          }
          belt=new T.BufferGeometry();belt.setAttribute('position',new T.Float32BufferAttribute(verts,3));belt.setIndex(faces);belt.computeVertexNormals();
          strapCache.set(id,belt)
          }
          const strap=new T.MeshPhongMaterial({color:id===2?0x302929:0x684438,side:T.DoubleSide,shininess:8});
          mesh(actor.chest,belt,strap,0,0,0);
          mesh(actor.chest,rbox(.101,.201,.222,.033),leather,-.188,-.136,.081);
          mesh(actor.chest,rbox(.109,.088,.23,.02),leather,-.192,-.092,.083);
          box(actor.chest,metal,-.191,-.109,.202,.035,.018,.009)
        }
        if(spec.smoker){
          const cigarette=mesh(actor.palm,new T.CylinderGeometry(.004,.004,.079,10),warm,.003,.002,.03);
          cigarette.rotation.x=1.62;
          oval(cigarette,new T.MeshBasicMaterial({color:0xff7540}),0,.04,0,.004,.005,.004);
          rig.smoke=[];
          for(let k=0;k<7;k++){
            const puff=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false,color:0xdce6ec}));
            actor.root.add(puff);rig.smoke.push(puff)
          }
        }
        if(spec.officer){
          const patch=tex(512,192,g=>{
            g.fillStyle='#112335';g.fillRect(0,0,512,192);
            g.fillStyle='#f4f5ee';g.textAlign='center';g.font='900 86px Microsoft JhengHei';g.fillText('警　察',256,84);
            g.font='900 91px Arial';g.fillText('POLICE',256,175)
          });
          const label=new T.MeshBasicMaterial({map:patch});
          mesh(actor.chest,new T.PlaneGeometry(.115,.043),label,-.094,.255,.149).rotation.y=-.19;
          const crest=tex(192,224,g=>{
            g.fillStyle='#101d2b';g.fillRect(0,0,192,224);
            g.beginPath();g.moveTo(96,7);g.lineTo(176,39);g.lineTo(169,126);
            g.quadraticCurveTo(161,175,96,211);g.quadraticCurveTo(31,175,23,126);g.lineTo(16,39);g.closePath();
            g.fillStyle='#ad813e';g.fill();g.strokeStyle='#ffe2a1';g.lineWidth=9;g.stroke();
            g.fillStyle='#233958';g.beginPath();g.arc(96,84,43,0,Math.PI*2);g.fill();
            g.fillStyle='#fff4d1';g.textAlign='center';g.font='bold 59px Arial';g.fillText('✦',96,104);
            g.font='bold 25px Arial';g.fillText('POLICE',96,160)
          });
          mesh(actor.chest,new T.PlaneGeometry(.061,.072),new T.MeshBasicMaterial({map:crest}),.101,.265,.145).rotation.y=.16;
          for(const sign of [-1,1]){
            box(actor.chest,cloth(0x192533),sign*.149,.367,-.008,.092,.016,.092).rotation.z=-sign*.24;
          }
        }
        if(spec.staff){
          const badge=tex(384,152,g=>{
            g.fillStyle='#f9f6df';g.fillRect(0,0,384,152);
            g.fillStyle='#006452';g.fillRect(0,0,384,44);
            g.fillStyle='#ffffff';g.font='bold 28px Arial';g.fillText('CORNER    24',16,33);
            g.fillStyle='#183b32';g.font='bold 48px Microsoft JhengHei';g.fillText('門市人員',18,116);
            g.fillRect(326,64,28,64)
          });
          mesh(actor.chest,new T.PlaneGeometry(.126,.05),new T.MeshLambertMaterial({map:badge}),.112,.281,.143).rotation.y=.21
        }
        rig.contacts=[1,-1].map(()=>{
          const foot=mesh(actor.root,shadowGeo,shadeMat.clone(),0,.009,0);
          foot.rotation.x=-PI/2;foot.scale.set(.265,.51,1);return foot
        });
        g.add(actor.root);actor.root.add(shadow);actor.palm.add(carry);carry.position.set(0,0,0);rig.actor=actor
      }
      people.set(g,rig)
    }
    for(const o of rig.original)o.visible=!on;
    for(const item of g.userData.uniformPieces||[])item.visible=!on;
    if(g.userData.raincoat)g.userData.raincoat.layers.set(on?2:0);
    rig.parts.visible=on&&!rig.actor;
    if(rig.actor)rig.actor.root.visible=on;
    if(rig.held?.isMesh)rig.held.layers.set(on?2:0);
    rig.carry.visible=!!rig.held?.visible;
    const sling=g.userData.bentoSling;
    if(sling&&rig.actor?.slingGrip?.parent){
      rig.sling=sling;
      const anchor=on?rig.actor.slingGrip:rig.original[5];
      if(sling.parent!==anchor){
        anchor.add(sling);
        sling.scale.setScalar(on?.72:1);
        if(on)sling.position.set(0,-.009,0);
        else sling.position.set(-.035,-.57,.035)
      }
    }
    if(!on){rig.last.copy(g.position);rig.stride=0;return}
    const distance=Math.hypot(g.position.x-rig.last.x,g.position.z-rig.last.z);
    rig.last.copy(g.position);
    const time=poseTime+g.id*1.42,dt=poseDelta;
    const travelling=distance<.7&&distance>.00001;
    if(travelling)rig.phase=(rig.phase+distance*PI/(rig.actor?.stepLength||.69))%(2*PI);
    rig.stride+=((travelling?1:0)-rig.stride)*(1-Math.exp(-dt*15));
    const a=rig.phase,w=rig.stride,sway=Math.sin(a)*w;
    const seated=rig.limbs[0].hip.rotation.x< -1;
    // Cancel the overhead walk bounce; move the pelvis above the planted foot.
    const bounce=g.userData.walkBounce||0;
    const lift=-.007-.087*Math.pow(1-2*(a%PI)/PI,2)*w+.0035*Math.sin(time*2)*(1-w);
    rig.parts.position.set(.022*sway,lift-bounce,0);
    rig.parts.rotation.y=-.071*Math.cos(a)*w+.019*Math.sin(time*.94);
    rig.parts.rotation.z=.018*sway;
    rig.shadow.position.y=.006-lift;
    rig.shadow.visible=!seated;
    if(rig.actor){
      rig.shadow.position.y=.007;rig.shadow.scale.set(.68,.71,1);
      rig.actor.pose(rig,time,g,frame);
      g.userData.faceY=rig.actor.neck.userData.faceY;
      if(rig.smoke)rig.smoke.forEach((p,i)=>{
        const u=(time*.34+i/7)%1;
        const drift=Math.sin(6.283*u+time*.92);
        p.position.set(.05+u*.31+.06*drift,1.57+u*.72,.19+u*.16);
        p.scale.set(.053+.22*u,.13+.31*u,1);
        p.material.opacity=.29*Math.sin(PI*u)*T.MathUtils.smoothstep(Math.sin((time-u*2.94)*1.11+rig.identity),-.42,.6)
      });
      return
    }
    rig.head.rotation.set(.19*(g.userData.reach||0)+.024*Math.sin(time*1.8)+.045*w,.15*Math.sin(time*.72)*(1-w)-rig.parts.rotation.y,.025*Math.cos(time));
    for(const {s,leg,knee,foot,arm,elbow,ref} of rig.limbs){
      const phase=a+(s>0?0:PI),forward=Math.cos(phase)*w;
      const swing=Math.max(0,-Math.sin(phase))*w;
      // In stance the foot retreats at walking speed. Solve the two leg segments
      // for that contact point, then clear the ground on the return stroke.
      const t=(phase%PI)/PI,stance=Math.sin(phase)>=0;
      const z=.362*w*(stance?1-2*t:-Math.cos(PI*t));
      const y=.749+lift-.115*swing;
      const bend=2*Math.acos(Math.min(1,Math.hypot(y,z)/.75));
      leg.rotation.x=seated?-1.49:-Math.atan2(z,y)-bend*.5;
      knee.rotation.x=seated?1.43:bend;
      foot.rotation.x=-(leg.rotation.x+knee.rotation.x)+.27*swing;
      const reaching=ref.rotation.x<-.5;
      const pick=s<0?(g.userData.reach||0):0;
      arm.rotation.x=reaching?ref.rotation.x*.84:.32*forward+.067+.034*Math.sin(time+s)-pick*1.32;
      elbow.rotation.x=reaching?ref.rotation.x*.28:-.17-.22*w-.12*forward-pick*.18;
      if(s>0)rig.carry.rotation.x=-arm.rotation.x-elbow.rotation.x+.19*sway
    }
  }
  function set(on){
    for(const [o,k,before,after] of on?changes:changes.slice().reverse()){
      if(k==='scale')o.scale.copy(on?after:before);else o[k]=on?after:before
    }
    for(const g of scene.children){
      if(g.userData.wardrobe)personView(g,on);
      else if(g.userData.fp?.kind==='scooter')scooterView(g,on)
    }
  }
  function tick(dt,night,frame){
    poseDelta=dt;poseTime+=dt;wet.uniforms.dark.value=night;
    const amount=counter.registerTotal();
    if(amount!==total){total=amount;panel.redraw()}
    if(!atlasReady)updateAtlas();
    for(const g of scene.children)if(g.visible){
      if(g.userData.wardrobe)personView(g,true,frame);
      else if(g.userData.fp?.kind==='scooter')scooterView(g,true)
    }
  }
  return {set,tick}
}

// Local +Z points from the push bar to the nose of the carriage.
function makePetStroller(){
  const T=THREE,st=new T.Group(),ball=new T.SphereGeometry(1,24,16);
  const finish=(color,shininess=8)=>new T.MeshPhongMaterial({color,shininess,side:T.DoubleSide});
  const wheels=[];
  const frame=finish(0x34373a,48),rubber=finish(0x151618,3),steel=finish(0x96928c,64);
  const binding=finish(0x262629,4),leather=finish(0x724332,12);
  function shape(p,g,m,x,y,z){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o
  }
  function oval(p,m,x,y,z,a,b,c){
    const o=shape(p,ball,m,x,y,z);o.scale.set(a,b,c);return o
  }
  const V=(...a)=>new T.Vector3(...a);
  function rail(a,b,r=.016,m=frame){
    const v=V(...a),d=V(...b).sub(v);
    const o=shape(st,new T.CylinderGeometry(r,r,d.length(),12),m,...v.addScaledVector(d,.5).toArray());
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
  }
  function seam(points,r,mat,closed=false){
    const curve=new T.CatmullRomCurve3(points,closed);
    shape(st,new T.TubeGeometry(curve,points.length*2,r,6,closed),mat,0,0,0)
  }
  function textile(color,net=false){
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const ctx=cv.getContext('2d');
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const grain=12*Math.sin(31*x+9*y+x*y);
      const n=net?((x%8<2||y%8<2)?205:74):218+grain+15*Math.sin((x+y)*Math.PI/2);
      ctx.fillStyle='rgb('+n+','+n+','+n+')';ctx.fillRect(x,y,1,1)
    }
    const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.repeat.set(17,2.6);tex.anisotropy=4;
    return new T.MeshPhongMaterial({map:tex,bumpMap:tex,bumpScale:.0008,color,side:T.DoubleSide,shininess:3,specular:0x090909})
  }
  const linen=textile(0xb4a895),lining=textile(0x605b54),meshCloth=textile(0x595859,true);
  // A single continuous piping path and a stitched panel share the same cross sections.
  const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/n));
  function panel(rows,material,closed=true){
    const pos=[],uv=[],ix=[],n=rows[0].length,w=closed?n+1:n;
    rows.forEach((row,j)=>{
      for(let k=0;k<w;k++){
        pos.push(...row[k%n].toArray());uv.push(k/(w-1),j/(rows.length-1));
        const a=j*w+k;
        if(j&&k)ix.push(a-w-1,a-w,a,a-w-1,a,a-1)
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
    shape(st,geo,material,0,0,0)
  }
  function ring(y,w,d,mid=1.12,sag=0){
    const round=t=>Math.sign(t)*Math.pow(Math.abs(t),.51);
    return around(64,u=>{
      const a=u*2*Math.PI,z=round(Math.cos(a)),x=round(Math.sin(a));
      const fold=.002*Math.sin(19*a+43*y)+.0018*Math.sin(41*a-28*y);
      return V(x*(w+fold),y-sag*Math.max(0,z)**3,mid+z*(d+fold))
    })
  }
  const base=ring(.467,.196,.324),bottom=ring(.504,.214,.351),top=ring(.814,.224,.365,1.12,.043);
  panel([ring(.454,.001,.001),base,bottom],binding);
  panel([bottom,ring(.539,.217,.354),ring(.607,.213,.355),ring(.711,.223,.361,1.12,.021),top],linen);
  panel([top,ring(.797,.205,.345,1.12,.043),ring(.565,.193,.321)],lining);
  oval(st,lining,0,.536,1.12,.213,.034,.365);
  seam(top,.012,binding,true);seam(bottom,.006,binding,true);
  seam(ring(.79,.226,.367,1.12,.043),.0035,leather,true);
  // Front ventilation insert follows the rounded nose of the carrier.
  const vent=[.548,.56,.62,.69,.707].map((y,j)=>around(19,u=>{
    const x=(u*2*19/18-1)*(j===0||j===4?.135:.154);
    return V(x,y,1.12+(.36+.01*j/4)*Math.pow(1-(x/.22)**4,.25))
  }));
  panel(vent,meshCloth,false);seam([...vent[0],...vent[4].slice().reverse()],.006,binding,true);
  // Rear hood bows and fabric folds above the carrier hinge.
  function bow(t,slack=0){
    return around(33,u=>{
      const a=u*33/32*Math.PI,h=Math.sin(a)**.72;
      return V(.223*Math.cos(a),.803+h*(.28*Math.sin(t)-slack),.99-(.235+.055*h)*Math.cos(t)+.005*Math.sin(a*7))
    })
  }
  const bows=[.01,.39,.8,1.29];
  for(let i=1;i<bows.length;i++){
    const a=bows[i-1],b=bows[i];
    panel([bow(a),bow(a*.7+b*.3,.009),bow(a*.36+b*.64,.014),bow(b)],linen,false);
    seam(bow(b),i===3?.009:.004,binding)
  }
  for(const s of [-1,1]){
    const x=s*.245;
    for(const z of [.795,1.415]){
      const front=z>1,r=front?.088:.119;
      for(const offset of [-.009,.009])
        shape(st,new T.TorusGeometry(r-.019,.019,10,36),rubber,x+offset,r,z).rotation.y=Math.PI/2;
      shape(st,new T.TorusGeometry(r-.039,.009,8,32),frame,x,r,z).rotation.y=Math.PI/2;
      const spokes=new T.Group();spokes.position.set(x,r,z);
      for(let i=0;i<3;i++){
        shape(spokes,new T.CylinderGeometry(.008,.008,2*(r-.04),8),frame,0,0,0).rotation.x=i*Math.PI/3
      }
      wheels.push({spokes,r});
      rail([x-.027,r,z],[x+.027,r,z],.024,rubber);
      rail([x,r,z],[x+s*.033,r,z],.011,steel);
      if(front){
        for(const q of [-1,1])rail([x+.032*q,r,z],[x+.015*q,.203,z-.032],.011,frame);
        rail([x,.197,z-.032],[x,.25,z-.032],.022,rubber)
      }
    }
    rail([x,.119,.795],[x,.523,1.326],.014);
    rail([x,.232,1.383],[x,.522,.996],.018);
    rail([x,.522,.996],[x,1.07,.537],.017);
    rail([x,.686,.86],[x,.772,.785],.021,rubber);
    rail([x,.498,.836],[x,.498,1.374],.012);
    for(const [y,z] of [[.4,1.16],[.52,.996],[.5,1.33]]){
      rail([x-s*.045,y,z],[x+s*.019,y,z],.034,binding);
      rail([x+s*.019,y,z],[x+s*.022,y,z],.011,steel)
    }
    // Webbing, buckle and articulating canopy brackets.
    for(const z of [.917,1.313]){
      shape(st,new T.BoxGeometry(.009,.291,.035),binding,s*.223,.65,z);
      shape(st,new T.BoxGeometry(.016,.051,.049),frame,s*.231,.709,z);
      shape(st,new T.BoxGeometry(.019,.013,.033),leather,s*.232,.712,z)
    }
    rail([s*.229,.804,.755],[s*.229,.805,.934],.013,binding);
    rail([s*.21,.793,.926],[s*.242,.793,.926],.028,rubber);
    rail([s*.24,.793,.926],[s*.244,.793,.926],.011,steel)
  }
  rail([-.245,.119,.795],[.245,.119,.795],.014);
  rail([-.245,.239,1.383],[.245,.239,1.383],.012);
  rail([-.25,1.07,.537],[.25,1.07,.537],.021,leather);
  for(const x of [-.235,.235])oval(st,rubber,x,1.068,.539,.027,.025,.026);
  const rack=ring(.374,.193,.231,1.076);
  panel([ring(.193,.001,.001),ring(.198,.164,.189,1.076),ring(.24,.177,.207,1.076),rack],meshCloth);
  seam(rack,.008,binding,true);
  // Tension straps suspend the basket below each folding joint.
  for(const s of [-1,1]){
    for(const z of [.91,1.24]){
      rail([s*.184,.374,z],[s*.242,.487,z],.009,binding)
    }
    const pocket=[.54,.558,.643,.671].map((y,j)=>around(13,u=>{
      const k=u*13/12;
      return V(s*(.221+[.004,.014,.021,.016][j]*Math.sin(Math.PI*k)),y-.009*Math.sin(Math.PI*k),.969+k*.291)
    }));
    panel(pocket,linen,false);
    seam(pocket[3],.005,binding);
    seam(pocket[2],.0015,lining);
    shape(st,new T.BoxGeometry(.005,.032,.071),leather,s*.243,.606,1.112);
    for(let j=0;j<3;j++)shape(st,new T.BoxGeometry(.006,.009,.003),steel,s*.244,.607,1.102+j*.01).rotation.x=.42
  }
  for(const z of [.854,1.326])rail([-.245,.489,z],[.245,.489,z],.013);
  // Bake static fabric and chassis parts by material so the extra fittings stay cheap.
  const groups=new Map();
  for(const o of [...st.children]){
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    o.updateMatrix();g.applyMatrix4(o.matrix);
    if(!groups.has(o.material))groups.set(o.material,[]);
    groups.get(o.material).push(g);st.remove(o)
  }
  for(const [material,parts] of groups){
    const g=new T.BufferGeometry();
    for(const key of ['position','normal','uv']){
      const data=new Float32Array(parts.reduce((n,p)=>n+p.attributes[key].array.length,0));
      let off=0;
      for(const p of parts){data.set(p.attributes[key].array,off);off+=p.attributes[key].array.length}
      g.setAttribute(key,new T.BufferAttribute(data,key==='uv'?2:3))
    }
    shape(st,g,material,0,0,0)
  }
  for(const wheel of wheels)st.add(wheel.spokes);
  const ground=shape(st,new T.PlaneGeometry(.92,1.34),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      void main(){
        float shade=.42*(1.-smoothstep(.12,1.,length(p/vec2(.445,.656))));
        vec2 wheel=abs(p)-vec2(.245,.31);
        shade+=.69*(1.-smoothstep(.16,1.,length(wheel/vec2(.069,.103))));
        gl_FragColor=vec4(.026,.022,.019,shade);
      }`
  }),0,.009,1.105);
  ground.rotation.x=-Math.PI/2;
  // Photographic turntable. The carrier supplies real depth occlusion at the rim.
  let atlas=null;
  // Pixel landmarks per view: body centre, eyes, nose, chin and ears.
  const frames=[
    [270,235,271,302,84,121,174,148,383],
    [253,166,166,226,84,116,171,109,336],
    [278,144,111,189,87,114,169,92,315],
    [282,144,100,168,80,101,158,87,309],
    [262,126,154,203,80,112,166,97,307],
    [244,211,244,277,84,121,174,131,354]
  ];
  const angles=[0,30,60,90,135,180];
  const geo=new T.PlaneGeometry(1,1,6,8),pos=geo.attributes.position;
  const texA=geo.attributes.uv,texB=texA.clone();
  geo.setAttribute('uvB',texB);
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.lights),atlas:{value:atlas},blend:{value:0},pantAmount:{value:0},coat:{value:0}};
  // Soft occlusion on the seat, concentrated under the paws.
  const shadow=shape(st,new T.PlaneGeometry(.39,.49),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      void main(){
        float weight=1.-smoothstep(.18,1.,length(p));
        gl_FragColor=vec4(.047,.018,.014,.74*weight);
      }`
  }),0,.572,1.19);
  shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-1;
  const dog=shape(st,geo,new T.ShaderMaterial({
    uniforms,lights:true,side:T.DoubleSide,transparent:true,depthWrite:true,
    vertexShader:`
      attribute vec2 uvB;
      varying vec2 a,b;
      varying vec3 viewPos,N;
      varying float height;
      void main(){
        a=uv;b=uvB;height=position.y;
        // Approximate the rounded head and torso separately in each registered view.
        float head=smoothstep(.35,.415,height);
        float x=position.x;
        float slope=mix((height-.22)*1.45,(height-.511)*6.2,head);
        N=normalMatrix*normalize(vec3(x*6.7,slope,.89));
        viewPos=(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(viewPos,1.);
      }`,
    fragmentShader:`
      #include <common>
      #include <lights_pars_begin>
      uniform sampler2D atlas;
      uniform float blend;
      // Stretch the existing photographed tongue along its own axis. Each
      // angle has a different mouth corner and tip in atlas pixel space.
      uniform float pantAmount,coat;
      vec2 mouthUV(vec2 coord,out float mouth){
        mouth=0.;
        vec2 p=vec2(coord.x,1.-coord.y)*vec2(1536.,1024.);
        vec2 root,tip;
        if(p.y<512.){
          if(p.x<512.){root=vec2(270.,150.);tip=vec2(270.,175.);}
          else if(p.x<1024.){root=vec2(691.,148.);tip=vec2(680.,171.);}
          else {root=vec2(1159.,150.);tip=vec2(1139.,170.);}
        }else if(p.x<512.){root=vec2(126.,650.);tip=vec2(107.,671.);}
        else return coord;
        vec2 axis=normalize(tip-root);
        vec2 rel=p-root;
        float along=dot(rel,axis);
        float across=abs(dot(rel,vec2(-axis.y,axis.x)));
        mouth=(1.-smoothstep(23.,42.,across))*smoothstep(-15.,0.,along)*(1.-smoothstep(46.,66.,along));
        float width=mix(7.,15.,smoothstep(.8,1.,axis.y));
        float extension=pantAmount*(1.-smoothstep(width,width+10.,across));
        // Fix the root to the lip, taper displacement out before the collar.
        float stretch=smoothstep(0.,length(tip-root)+extension,along);
        float weight=stretch*(1.-smoothstep(42.,62.,along));
        vec2 pull=normalize(axis+vec2(0.,.36*stretch));
        return coord+pull*vec2(-1./1536.,1./1024.)*extension*weight;
      }
      varying vec2 a,b;
      varying vec3 viewPos,N;
      varying float height;
      void main(){
        float ma,mb;
        vec4 l=texture2D(atlas,mouthUV(a,ma),-.65),r=texture2D(atlas,mouthUV(b,mb),-.65);
        // Never superimpose two tongue silhouettes during an angle transition.
        float weight=mix(blend,step(.5,blend),max(ma,mb));
        float alpha=mix(l.a,r.a,weight);
        if(alpha<.09)discard;
        vec3 c=mix(l.rgb*l.a,r.rgb*r.a,weight)/alpha;
        // Normalize the brighter teddy cut to the same arcade-shade midtones.
        c*=mix(vec3(1.),vec3(.75,.79,.83),smoothstep(.10,.34,c.r));
        // Preserve dark eyes, nose, pink tongue and red collar across coat variants.
        if(coat>.5){
          float luma=dot(c,vec3(.299,.587,.114));
          float fur=smoothstep(.105,.25,luma)*(1.-smoothstep(.005,.042,c.b-c.g));
          // Isolate the neutral eyes and nose from the warm apricot curls.
          float face=smoothstep(.427,.468,height)*(1.-smoothstep(.544,.56,height));
          fur*=mix(1.,smoothstep(.022,.115,c.r-c.b),face);
          float collar=(1.-smoothstep(.012,.033,abs(height-.376)))*smoothstep(.09,.19,c.r-c.g);
          vec3 dyed=coat<1.5 ? vec3(1.,.99,.955)*(.18+1.16*luma)
                   :coat<2.5 ? vec3(.97,.99,1.)*(.05+1.03*luma)
                   :vec3(.97,.95,.94)*(.058+.54*luma*luma);
          c=mix(c,dyed,fur*(1.-collar));
        }
        vec3 n=normalize(N);
        vec3 light=ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          for(int i=0;i<NUM_HEMI_LIGHTS;i++)
            light+=getHemisphereLightIrradiance(hemisphereLights[i],n);
        #endif
        #if NUM_DIR_LIGHTS > 0
          for(int i=0;i<NUM_DIR_LIGHTS;i++)
            light+=directionalLights[i].color*max(0.,dot(n,directionalLights[i].direction));
        #endif
        #if NUM_POINT_LIGHTS > 0
          for(int i=0;i<NUM_POINT_LIGHTS;i++){
            vec3 delta=pointLights[i].position-viewPos;
            float attenuation=getDistanceAttenuation(length(delta),pointLights[i].distance,pointLights[i].decay);
            light+=pointLights[i].color*attenuation*max(0.,.18+.82*dot(n,normalize(delta)));
          }
        #endif
        // Retain the photographic curl detail while replacing the studio fill.
        c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,.81);
        // Match the renderer's legacy Lambert irradiance scale. Roll off
        // bright curls that already carry a highlight in the source image.
        vec3 diffuse=light*RECIPROCAL_PI;
        c*=sqrt(.14+.85*diffuse);
        float seat=smoothstep(.02,.30,height);
        c*=mix(vec3(.68,.63,.59),vec3(1.),seat);
        c*=.84+.16*smoothstep(.0,.043,abs(height-.362));
        gl_FragColor=vec4(c,smoothstep(.32,.67,alpha));
      }`
  }),0,.566,1.238);
  dog.frustumCulled=false;
  const local=new T.Vector3();
  let time=0,moving=true;
  function watch(dt,reduced){
    moving=!reduced;
    if(moving)time+=dt
  }
  // Register the features before blending. Independently offset the upper
  // rows so the dog can follow a passer-by while its feet stay on the seat.
  const rows=frames.map(([cx,l,n,r,y,ny,m,left,right],i)=>{
    const mid=(left+right)/2,wide=[6,left-7,mid-38,mid,mid+38,right+7,506];
    const eyes=[6,left-7,l,(l+r)/2,r,right+7,506];
    const muzzle=[6,left-7,n-11,n,n+18,right+7,506];
    const outline=[
      [[196,343],[175,367],[158,380],[161,374]],
      [[165,300],[141,339],[154,381],[150,387]],
      [[173,304],[150,365],[167,414],[149,419]],
      [[184,325],[168,398],[193,446],[167,441]],
      [[167,303],[141,357],[158,402],[143,399]],
      [[184,318],[155,343],[145,364],[137,366]]
    ][i].map(([a,b])=>[6,a-4,a+(b-a)*.27,(a+b)/2,b-(b-a)*.27,b+4,506]);
    return [wide,wide,eyes,muzzle,muzzle,...outline].map((xs,j)=>
      xs.map(x=>({x:x-cx,u:(512*(i%3)+x)/1536,v:1-(Math.floor(i/3)*512+[3,44,y,ny,m,209,285,392,506][j])/1024})))
  });
  function orient(camera){
    if(!st.visible||!st.parent?.visible)return;
    st.updateWorldMatrix(true,false);
    local.setFromMatrixPosition(camera.matrixWorld);st.worldToLocal(local);
    local.sub(dog.position);
    const d=Math.hypot(local.x,local.z),yaw=Math.atan2(local.x,local.z);
    const sign=yaw<0?-1:1;
    const tilt=Math.min(.34,Math.atan2(local.y-.31,d)*.32);
    dog.rotation.set(-tilt,yaw,0,'YXZ');
    dog.updateMatrixWorld(true);
    const angle=Math.abs(yaw)*180/Math.PI;
    const attention=(1-T.MathUtils.smoothstep(d,1.25,2.8))*(1-T.MathUtils.smoothstep(angle,75,136));
    const look=angle-Math.min(angle,21)*attention;
    let i=0;while(i<4&&look>angles[i+1])i++;
    const f=(look-angles[i])/(angles[i+1]-angles[i]);
    uniforms.blend.value=T.MathUtils.smoothstep(f,.36,.64);
    const size=.00127;
    const phase=12.4*time+.62*Math.sin(1.95*time);
    const strength=moving?T.MathUtils.smoothstep(Math.cos(1.12*time),-.98,-.52):0;
    const breath=strength*Math.sin(phase+.57);
    const jaw=strength*(.5+.5*Math.sin(phase))*(1-T.MathUtils.smoothstep(look,92,110));
    for(let j=0;j<9;j++){
      const h=[503,462,424,392,344,297,221,114,0][j];
      const upper=T.MathUtils.smoothstep(h,235,405);
      for(let k=0;k<7;k++){
        const idx=7*j+k,A=rows[i][j][k],B=rows[i+1][j][k];
        texA.setXY(idx,A.u,A.v);texB.setXY(idx,B.u,B.v);
        const x=(A.x+(B.x-A.x)*f)*sign*size;
        const lean=upper*(.005*Math.sin(time*1.4)+attention*.012*Math.sin(2*yaw));
        const chest=j===6||j===5?1:0;
        const lip=j===4?Math.max(0,1-Math.abs(k-3.4)/2.5):0;
        const rise=upper*(.003*Math.sin(time*3.1)+.0023*breath+x*.038*Math.sin(time*1.7));
        pos.setXYZ(idx,x*(1+.019*breath*chest)+lean,h*size+rise-.007*lip*jaw,0)
      }
    }
    uniforms.pantAmount.value=strength*(5+8*Math.sin(phase-.56));
    pos.needsUpdate=texA.needsUpdate=texB.needsUpdate=true
  };
  function ready(){
    if(!atlas){
      atlas=new T.TextureLoader().load('models/poodle-teddy.webp',texture=>{
        texture.anisotropy=4;uniforms.atlas.value=texture
      });
    }
    return !!uniforms.atlas.value
  }
  function setCoat(index){uniforms.coat.value=index}
  function roll(distance){for(const {spokes,r} of wheels)spokes.rotation.x+=distance/r}
  return {st,watch,orient,setCoat,roll,ready}
}
