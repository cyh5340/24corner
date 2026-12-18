// First-person stand-ins for the overhead toy props. index.html tags a prop with userData.fp;
// night-store passes its replace() so these swap in and out with the view.
function createStreetProps({T,R,scene,replace,tex,rbox}){
  const PI=Math.PI;

  // A small night street baked into an environment map, so paint, chrome and glass have something to reflect.
  const sky=new T.Scene();sky.background=new T.Color(0x0a1220);
  const glow=(c,k,w,h,x,y,z,rx=0,ry=0)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));
    m.position.set(x,y,z);m.rotation.set(rx,ry,0);sky.add(m)
  };
  glow(0xd8f4ff,2.6,16,2.6,0,1.6,-7);              // shop window
  glow(0x15171b,1,60,60,0,-.5,0,PI/2);             // asphalt
  glow(0x34445e,1,60,12,0,5,16);                   // buildings across the lane
  glow(0xffffff,2,12,.4,0,3.3,0,PI/2);             // arcade strip light
  for(const x of [-9,0,9])glow(0xffcf8a,7,.7,.3,x,4.5,7,PI/2);
  const pm=new T.PMREMGenerator(R),env=pm.fromScene(sky,.035).texture;pm.dispose();

  const phys=o=>new T.MeshPhysicalMaterial({envMap:env,envMapIntensity:.85,...o});
  const paints={},paint=c=>paints[c]??=phys({color:c,roughness:.34,metalness:.2,clearcoat:1,clearcoatRoughness:.05});
  const M={
    rubber:phys({color:0x161616,roughness:.9,envMapIntensity:.2}),
    plastic:phys({color:0x1d1e20,roughness:.62,envMapIntensity:.4}),
    engine:phys({color:0x45474a,roughness:.5,metalness:.7}),
    alloy:phys({color:0xa3a8ad,roughness:.26,metalness:1}),
    chrome:phys({color:0xe3e5e7,roughness:.1,metalness:1}),
    seat:phys({color:0x1a1a1c,roughness:.48,clearcoat:.3,clearcoatRoughness:.45}),
    glass:phys({color:0x1c262d,roughness:.03,metalness:.5,clearcoat:1,clearcoatRoughness:0,envMapIntensity:1.6}),
    lamp:new T.MeshBasicMaterial({color:0xfff3d8}),
    tail:new T.MeshBasicMaterial({color:0xb0101a}),
    amber:new T.MeshBasicMaterial({color:0xff9d1c})
  };
  const sphere=new T.SphereGeometry(1,24,16);

  function add(p,geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
  }
  function oval(p,mat,x,y,z,a,b,c){const m=add(p,sphere,mat,x,y,z);m.scale.set(a,b,c);return m}
  function rod(p,a,b,r,mat){
    const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A);
    const m=add(p,new T.CylinderGeometry(r,r,d.length(),12),mat);
    m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m
  }
  // Side profile in the x/y plane, x forward. Each point is [x,y,cornerRadius].
  function outline(pts,r=0){
    const s=new T.Shape(),n=pts.length,P=pts.map(([x,y])=>new T.Vector2(x,y));
    for(let i=0;i<n;i++){
      const p=P[i],a=P[(i+n-1)%n],b=P[(i+1)%n],k=pts[i][2]??r;
      const p0=p.clone().add(a.clone().sub(p).setLength(Math.min(k,p.distanceTo(a)/2)));
      const p1=p.clone().add(b.clone().sub(p).setLength(Math.min(k,p.distanceTo(b)/2)));
      i?s.lineTo(p0.x,p0.y):s.moveTo(p0.x,p0.y);s.quadraticCurveTo(p.x,p.y,p1.x,p1.y)
    }
    return s
  }
  // Extrude a profile across the width, centred, with rounded side edges.
  function slab(p,shape,width,bevel,mat,z=0){
    const g=new T.ExtrudeGeometry(shape,{depth:width-2*bevel,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel*.7,bevelSegments:4,curveSegments:10});
    g.translate(0,0,-(width-2*bevel)/2);return add(p,g,mat,0,0,z)
  }
  function arc(p,cx,cy,r0,r1,a0,a1,width,mat){
    const s=new T.Shape();s.absarc(0,0,r1,a0,a1,false);s.absarc(0,0,r0,a1,a0,true);
    const g=new T.ExtrudeGeometry(s,{depth:width,bevelEnabled:true,bevelThickness:.008,bevelSize:.006,bevelSegments:2,curveSegments:28});
    g.translate(0,0,-width/2);return add(p,g,mat,cx,cy,0)
  }
  function arch(pts,cx,R,y=.34,steps=10){
    for(let i=0;i<=steps;i++){const a=PI-PI*i/steps;pts.push([cx+R*Math.cos(a),y+R*Math.sin(a),0])}
  }

  // Cast alloy rim: the spoke pattern is an alpha cut-out on both faces, so the dark drum shows between spokes.
  const rims={};
  function rimFace(spokes){
    return rims[spokes]??=tex(256,256,(g,w)=>{
      g.fillStyle='#000';g.fillRect(0,0,w,w);g.fillStyle=g.strokeStyle='#fff';
      g.lineWidth=22;g.beginPath();g.arc(128,128,116,0,7);g.stroke();
      g.beginPath();g.arc(128,128,30,0,7);g.fill();
      g.lineWidth=spokes>6?9:15;g.lineCap='round';
      for(let i=0;i<spokes;i++){const a=i*2*PI/spokes;g.beginPath();g.moveTo(128,128);g.lineTo(128+112*Math.cos(a),128+112*Math.sin(a));g.stroke()}
    })
  }
  function wheel(p,x,y,r,tire,width,spokes,rimColor=0xa3a8ad){
    const w=new T.Group();w.position.set(x,y,0);p.add(w);
    add(w,new T.TorusGeometry(r-tire,tire,14,48),M.rubber).scale.z=width/(2*tire);
    const face=phys({color:rimColor,roughness:.3,metalness:1,alphaMap:rimFace(spokes),alphaTest:.5,side:T.DoubleSide});
    const rim=add(w,new T.CylinderGeometry(r-tire*1.6,r-tire*1.6,width*.8,36,1,true),phys({color:rimColor,roughness:.3,metalness:1,side:T.DoubleSide}));
    rim.rotation.x=PI/2;
    for(const s of [-1,1]){const f=add(w,new T.CircleGeometry(r-tire*1.6,36),face,0,0,s*width*.38);f.rotation.y=s<0?PI:0}
    add(w,new T.CylinderGeometry(r*.55,r*.55,width*.55,24),M.engine).rotation.x=PI/2;
    return w
  }
  function plateTex(text){
    return tex(256,128,(g,w,h)=>{
      g.fillStyle='#f1f1ea';g.fillRect(0,0,w,h);g.strokeStyle='#1d1d1d';g.lineWidth=7;g.strokeRect(6,6,w-12,h-12);
      g.fillStyle='#1d1d1d';g.font='bold 66px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+5)
    })
  }
  let plates=0;
  const plateText=()=>{const L='ABCDEFGHJKLMNPRSTUVWXYZ',n=++plates*7919;return L[n%23]+L[(n>>3)%23]+L[(n>>6)%23]+'-'+String(1000+n%9000)}

  // 125cc step-through scooter, the kind parked in every Taipei arcade. Overhead +Z is the nose.
  const scooterColors={'#e8412c':0x7c1716,'#f3f3f3':0xe6e5df,'#2b6cb0':0x1d3554,'#7ac143':0x5b5f62,'#f2a93b':0xb9a27a,'#ff7aa8':0x1b1c1f};
  function scooter({c}){
    const root=new T.Group(),s=new T.Group();s.rotation.y=-PI/2;root.add(s);
    const body=paint(scooterColors[c]??0x8a8d90);
    for(const x of [-.62,.66])wheel(s,x,.23,.232,.055,.11,5,0x2b2d30);
    // Floorboard, legshield and nose, rear body, seat.
    slab(s,outline([[-.24,.37],[.4,.37],[.42,.22],[-.2,.2],[-.28,.3]],.03),.4,.03,body);
    add(s,rbox(.56,.012,.32,.004),M.rubber,.09,.378,0);
    slab(s,outline([[.34,.33,.05],[.56,.38],[.66,.6,.12],[.62,.92,.1],[.5,1.0,.06],[.42,.97],[.4,.6,.1]]),.46,.06,body);
    slab(s,outline([[-.2,.37],[-.13,.6,.05],[-.5,.66,.1],[-.9,.7,.06],[-.96,.6,.05],[-.86,.5,.08],[-.44,.48,.1],[-.3,.39]]),.38,.06,body);
    slab(s,outline([[-.07,.64],[-.11,.77,.05],[-.36,.81,.12],[-.84,.8,.05],[-.88,.7,.04],[-.5,.66]]),.32,.05,M.seat);
    arc(s,.66,.23,.255,.272,.35,2.45,.13,body);
    arc(s,-.62,.23,.25,.264,1.25,2.95,.12,M.plastic);
    // Drivetrain on one side, muffler on the other.
    add(s,rbox(.62,.17,.12,.045),M.engine,-.42,.28,-.13);
    rod(s,[-.4,.3,.17],[-.86,.36,.17],.052,M.plastic);
    rod(s,[-.84,.355,.17],[-.92,.37,.17],.03,M.chrome);
    for(const z of [-.07,.07])rod(s,[.66,.23,z],[.53,.64,z],.022,M.alloy);
    // Bars, grips, levers, mirrors and lights.
    add(s,rbox(.2,.13,.58,.05),body,.47,1.04,0);
    rod(s,[.45,1.08,-.38],[.45,1.08,.38],.015,M.plastic);
    for(const z of [-1,1]){
      rod(s,[.45,1.08,.29*z],[.45,1.08,.39*z],.022,M.rubber);
      rod(s,[.48,1.1,.2*z],[.5,1.08,.35*z],.007,M.alloy);
      rod(s,[.43,1.1,.2*z],[.4,1.28,.26*z],.008,M.plastic);
      oval(s,M.plastic,.4,1.3,.275*z,.022,.042,.07);
      oval(s,M.amber,.61,.9,.18*z,.015,.02,.04)
    }
    oval(s,M.lamp,.58,1.04,0,.018,.04,.11);
    oval(s,M.lamp,.655,.74,0,.015,.05,.09);
    add(s,rbox(.04,.05,.24,.015),M.tail,-.94,.62,0);
    for(const z of [-1,1])rod(s,[-.45,.74,.165*z],[-.83,.73,.14*z],.013,M.alloy);
    const plate=add(s,new T.PlaneGeometry(.2,.1),new T.MeshPhongMaterial({map:plateTex(plateText()),shininess:30}),-.925,.46,0);
    plate.rotation.y=-PI/2;
    return root
  }

  // Vans and box cars: one extruded side profile, a glass band, wheels and lights. +X is the nose.
  const carColors={'#f3f3f3':0xe8e8e4,'#d9342b':0x6e1414,'#2b6cb0':0x1e4b86,'#f4f6f8':0xeceeee,'#f2c200':0xe2b10e};
  function carBody(p,len,height,hood,color,width=1.7,axles=[len/2-.82,-len/2+.86]){
    const h=len/2,base=.36,belt=Math.min(1.15,height-.55),R=.41;
    const A=new T.Vector2(hood?h-hood:h-.04,hood?belt:belt-.12);
    const pts=[[h,base+.08,.06],[h+.02,.62,.1],[h-.04,belt-.12,.12]];
    if(hood)pts.push([A.x,A.y,.1]);
    const roofFront=A.x-(height-A.y)*(hood?.85:.45),Top=new T.Vector2(roofFront,height);
    pts.push([roofFront,height,.22],[-h+.12,height,.14],[-h,height-.25,.08],[-h,base+.05,.06]);
    for(const x of axles.slice().sort((a,b)=>a-b))arch(pts,x,R);
    slab(p,outline(pts),width,.07,paint(color));
    // The glass sits proud of the windscreen line and both flanks; pillars are painted strips over it.
    const dir=Top.clone().sub(A).normalize(),out=new T.Vector2(dir.y,-dir.x).multiplyScalar(.06);
    const a=A.clone().add(out).addScaledVector(dir,.06),b=Top.clone().add(out).addScaledVector(dir,-.16);
    slab(p,outline([[a.x,a.y],[b.x,b.y,.06],[-h+.2,height-.07,.05],[-h+.05,height-.3],[-h+.05,A.y+.02]]),width+.012,.03,M.glass);
    for(const x of [(roofFront-h)/2,-h+.3])add(p,new T.BoxGeometry(.09,height-A.y-.1,width+.02),paint(color),x,(A.y+height)/2,0);
    for(const z of [-1,1]){
      add(p,rbox(.05,.12,.3,.02),M.lamp,h+.06,.72,z*(width/2-.24));
      add(p,rbox(.05,.2,.16,.02),M.tail,-h-.055,.78,z*(width/2-.14));
      add(p,rbox(.12,.08,.05,.02),M.plastic,roofFront+.12,A.y+.08,z*(width/2+.05))
    }
    add(p,rbox(.14,.22,width+.04,.05),M.plastic,h+.01,.44,0);
    add(p,rbox(.14,.22,width+.04,.05),M.plastic,-h-.01,.44,0);
    const plate=add(p,new T.PlaneGeometry(.32,.16),new T.MeshPhongMaterial({map:plateTex(plateText())}),-h-.09,.5,0);
    plate.rotation.y=-PI/2;
    for(const x of axles)for(const z of [-1,1]){
      const w=wheel(p,x,.34,.34,.1,.22,6);w.position.z=z*(width/2-.16)
    }
  }
  function car({len,col,top}){
    const root=new T.Group(),color=carColors[col]??0x9aa0a6;
    if(len>5.5)carBody(root,len,2.2,0,color);           // high-roof minibus
    else if(len>4.5)carBody(root,len,1.62,.95,color);   // hatchback
    else carBody(root,len,2.0,.35,color);               // delivery van
    if(top&&len<4.5)add(root,new T.BoxGeometry(len-.5,.12,1.72),phys({color:new T.Color(top).getHex(),roughness:.4,clearcoat:1}),0,.95,0);
    return root
  }
  function cab(root,len,color,cx){
    const c=new T.Group();c.position.x=cx;root.add(c);
    carBody(c,1.5,2.05,0,color,1.72,[.15]);
    for(const z of [-1,1])add(c,rbox(.05,.42,.36,.04),M.plastic,.79,1.15,z*.92);
    return c
  }
  function flatbed({len,col,load}){
    const root=new T.Group(),cx=len/2-.75,deckLen=len-1.55;
    cab(root,len,carColors[col]??0x9aa0a6,cx);
    const deck=-.72,steel=phys({color:0xb8bdc2,roughness:.45,metalness:.8});
    add(root,new T.BoxGeometry(deckLen,.12,1.72),M.engine,deck,.68,0);
    for(const z of [-1,1])add(root,new T.BoxGeometry(deckLen,.34,.04),steel,deck,.9,z*.84);
    add(root,new T.BoxGeometry(.04,.34,1.72),steel,deck-deckLen/2,.9,0);
    add(root,new T.BoxGeometry(.06,.9,1.72),steel,deck+deckLen/2,1.15,0);
    for(const z of [-1,1]){const w=wheel(root,-len/2+.85,.34,.34,.1,.22,6);w.position.z=z*.7}
    if(load==='pipe')for(let i=0;i<6;i++){
      const p=add(root,new T.CylinderGeometry(.07,.07,deckLen-.15,20),i%2?steel:phys({color:0xdedcd4,roughness:.5}),deck,.82+(i>2?.14:0),-.3+(i%3)*.3);
      p.rotation.z=PI/2
    }else for(let i=0;i<4;i++){
      const b=add(root,rbox(.6,.42,.6,.01),phys({color:0xb08a5c,roughness:.85,map:cardboard}),-len/2+.6+i*.68,.95,i%2?.35:-.35);
      b.rotation.y=(i-1.5)*.05
    }
    return root
  }
  // Taipei refuse truck: white cab, yellow compactor body, open rear hopper.
  function garbage(){
    const root=new T.Group();
    cab(root,4.5,0xe9e9e4,2.2);
    const yellow=paint(0xe2b10e);
    add(root,rbox(3,1.85,1.9,.18),yellow,-.1,1.47,0);
    add(root,rbox(.7,1.4,1.84,.12),yellow,-1.85,1.15,0).rotation.z=-.22;
    add(root,new T.BoxGeometry(.5,.9,1.6),M.plastic,-2.02,1.15,0).rotation.z=-.22;
    for(const x of [-1,.9])for(const z of [-1,1]){const w=wheel(root,x,.34,.34,.1,.22,6);w.position.z=z*.7}
    return root
  }

  const cardboard=tex(128,128,(g,w)=>{
    g.fillStyle='#b48b5d';g.fillRect(0,0,w,w);
    for(let i=0;i<500;i++){g.fillStyle=Math.random()<.5?'#a07a4e40':'#c9a57a40';g.fillRect(Math.random()*w,Math.random()*w,2,1)}
    g.fillStyle='#d8cdb4cc';g.fillRect(0,56,w,16)
  });

  // Terracotta with a fired-clay grain, water marks and a chalky line of salts under the rim.
  const clay=tex(256,256,(g,w,h)=>{
    g.fillStyle='#93543a';g.fillRect(0,0,w,h);
    for(let i=0;i<5000;i++){const v=Math.random();g.fillStyle=v<.5?'#7a432e30':'#b0704e30';g.fillRect(Math.random()*w,Math.random()*h,2,2)}
    for(let i=0;i<14;i++){const x=Math.random()*w,l=g.createLinearGradient(0,h*.15,0,h);l.addColorStop(0,'#3d211520');l.addColorStop(1,'#3d211500');g.fillStyle=l;g.fillRect(x,h*.15,6+Math.random()*16,h)}
    const salt=g.createLinearGradient(0,h*.06,0,h*.24);salt.addColorStop(0,'#e8e2d200');salt.addColorStop(.5,'#e8e2d270');salt.addColorStop(1,'#e8e2d200');
    g.fillStyle=salt;g.fillRect(0,0,w,h*.3)
  });
  const soil=tex(128,128,(g,w)=>{
    g.fillStyle='#2b2119';g.fillRect(0,0,w,w);
    for(let i=0;i<900;i++){g.fillStyle=['#3a2d22','#1d1611','#58503f'][i%3];g.fillRect(Math.random()*w,Math.random()*w,2,2)}
  });
  function pot(){
    const root=new T.Group(),profile=[[0,0],[.19,0],[.205,.02],[.27,.39],[.3,.4],[.315,.49],[.3,.5],[.282,.49],[.276,.43],[0,.43]];
    const body=add(root,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),new T.MeshPhongMaterial({map:clay,shininess:6}),0,-.225,0);
    body.material.map.wrapS=T.RepeatWrapping;
    add(root,new T.CircleGeometry(.278,36),new T.MeshLambertMaterial({map:soil}),0,.255,0).rotation.x=-PI/2;
    return root
  }

  // Stackable bread crate: slotted walls, open top.
  const slots=tex(128,64,(g,w,h)=>{
    g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#000';
    for(let r=0;r<3;r++)for(let k=0;k<7;k++){g.beginPath();g.roundRect(8+k*17,10+r*16,11,9,4);g.fill()}
  });
  const crateMats={};
  function crate({c}){
    const root=new T.Group(),w=.42,h=.24,d=.6;
    const m=crateMats[c]??=new T.MeshPhongMaterial({color:c==='blue'?0x2c63a8:0xdba516,shininess:40,alphaMap:slots,alphaTest:.5,side:T.DoubleSide});
    const solid=new T.MeshPhongMaterial({color:m.color,shininess:40});
    for(const s of [-1,1]){
      add(root,new T.PlaneGeometry(d,h),m,s*w/2,0,0).rotation.y=PI/2;
      add(root,new T.PlaneGeometry(w,h),m,0,0,s*d/2)
    }
    add(root,new T.PlaneGeometry(w,d),solid,0,-h/2+.01,0).rotation.x=-PI/2;
    for(const s of [-1,1]){
      add(root,new T.BoxGeometry(.02,.03,d),solid,s*w/2,h/2-.015,0);
      add(root,new T.BoxGeometry(w,.03,.02),solid,0,h/2-.015,s*d/2)
    }
    return root
  }

  // Counter-side mints and gum: printed cartons instead of solid blocks. Generic designs, no brands.
  const candy=[['薄荷','MINT','#2f9e7a','#fff'],['喉糖','HERBAL','#b3262c','#ffd75e'],['口香糖','GUM','#2457a6','#fff'],['軟糖','GUMMY','#e8649a','#fff'],
    ['黑糖','BROWN SUGAR','#5a3420','#f3d2a0'],['無糖','XYLITOL','#f2f2ee','#16877a'],['檸檬','LEMON','#f4cf2a','#5a4300'],['咖啡糖','COFFEE','#2a211c','#e9c38f']];
  const packMats=[];
  function pack({i}){
    const [zh,en,bg,ink]=candy[i%candy.length];
    packMats[i]??=[new T.MeshPhongMaterial({shininess:60,map:tex(96,72,(g,w,h)=>{
      g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=ink;g.textAlign='center';
      g.font='900 17px "Noto Sans TC",sans-serif';g.fillText(zh,w/2,32);
      g.font='bold 11px Arial';g.fillText(en,w/2,50);g.fillRect(10,58,w-20,3)
    })}),...Array(5).fill(new T.MeshPhongMaterial({color:bg,shininess:60}))];
    return new T.Mesh(rbox(.05,.08,.11,.006),packMats[i])
  }
  // Countertop microwave: steel case, smoked door with a perforated screen, keypad on the left.
  function microwave(f,o){
    const front=new T.MeshPhongMaterial({shininess:50,map:tex(256,148,(g,w,h)=>{
      g.fillStyle='#2b2e33';g.fillRect(0,0,w,h);
      g.fillStyle='#14161a';g.fillRect(66,10,180,128);
      g.fillStyle='#3a3d42';for(let y=16;y<134;y+=4)for(let x=72;x<240;x+=4)g.fillRect(x,y,1.5,1.5);
      g.fillStyle='#0d1f12';g.fillRect(10,14,46,20);g.fillStyle='#62f28a';g.font='bold 14px monospace';g.fillText('0:30',15,29);
      for(let r=0;r<4;r++)for(let k=0;k<3;k++){g.fillStyle='#4a4e55';g.fillRect(10+k*16,46+r*16,12,11)}
      g.fillStyle='#b8bcc2';g.fillRect(10,116,46,14)
    })});
    const steel=new T.MeshPhongMaterial({color:0x8d9297,shininess:70,specular:0x555555});
    replace(o,'material',[front,steel,steel,steel,steel,steel])
  }

  // Disposable lighter: tinted plastic body, steel hood, flint wheel. Wide face to the customer.
  const hood=new T.MeshPhongMaterial({color:0xc9ccd0,shininess:90,specular:0x888888});
  function lighter({c}){
    const root=new T.Group();
    add(root,rbox(.012,.07,.026,.004),new T.MeshPhongMaterial({color:c,shininess:80,transparent:true,opacity:.88}),0,-.015,0);
    add(root,rbox(.013,.014,.026,.002),hood,0,.027,0);
    add(root,new T.CylinderGeometry(.005,.005,.008,12),M.plastic,0,.037,-.006).rotation.x=PI/2;
    return root
  }

  // Stump planters: weathered stone blocks, bark and sawn rings. Same meshes, real surfaces.
  const speck=(w,base,cols,n)=>tex(w,w,g=>{g.fillStyle=base;g.fillRect(0,0,w,w);for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.fillRect(Math.random()*w,Math.random()*w,1+Math.random()*2,1+Math.random()*2)}});
  const granite=speck(128,'#8f8b83',['#6d6a64','#a9a59c','#4a4843','#b8b3a8'],2600);
  const barkTex=tex(128,128,(g,w)=>{
    g.fillStyle='#4a3b2e';g.fillRect(0,0,w,w);
    for(let x=0;x<w;x+=5+Math.random()*5){g.strokeStyle=Math.random()<.5?'#2c221a':'#6e5a47';g.lineWidth=1+Math.random()*2;g.beginPath();g.moveTo(x,0);for(let y=0;y<=w;y+=16)g.lineTo(x+Math.sin(y*.09+x)*3,y);g.stroke()}
  });
  const ringTex=tex(128,128,(g,w)=>{
    g.fillStyle='#c4a57a';g.fillRect(0,0,w,w);
    for(let r=4;r<60;r+=3+Math.random()*3){g.strokeStyle='#9c7d55'+(Math.random()<.5?'90':'50');g.lineWidth=1;g.beginPath();g.arc(64+Math.random(),64,r,0,7);g.stroke()}
    g.strokeStyle='#5b4733';g.lineWidth=2;for(let i=0;i<3;i++){const a=Math.random()*7;g.beginPath();g.moveTo(64,64);g.lineTo(64+50*Math.cos(a),64+50*Math.sin(a));g.stroke()}
    g.strokeStyle='#3d2f23';g.lineWidth=7;g.beginPath();g.arc(64,64,61,0,7);g.stroke()
  });
  const skins={
    stone:o=>new T.MeshPhongMaterial({color:o.material.color.clone().lerp(new T.Color(1,1,1),.45),map:granite,bumpMap:granite,bumpScale:.012,shininess:4}),
    soilbox:()=>new T.MeshLambertMaterial({map:soil}),
    bark:()=>[new T.MeshPhongMaterial({map:barkTex,bumpMap:barkTex,bumpScale:.02,shininess:3}),new T.MeshLambertMaterial({map:ringTex}),new T.MeshLambertMaterial({map:barkTex})],
    rings:()=>[new T.MeshLambertMaterial({color:0x6e5a47}),new T.MeshLambertMaterial({map:ringTex}),new T.MeshLambertMaterial({map:ringTex})]
  };
  const skin=kind=>(f,o)=>{replace(o,'material',skins[kind](o))};

  const build={scooter,car,flatbed,garbage,pot,crate,pack,microwave,lighter,stone:skin('stone'),soilbox:skin('soilbox'),bark:skin('bark'),rings:skin('rings')};
  const tagged=[];scene.traverse(o=>{if(o.userData.fp)tagged.push(o)});
  for(const o of tagged){
    const f=o.userData.fp,kind=f.kind??f;
    if(kind==='hide'){replace(o,'visible',false);continue}
    if(kind==='show'){replace(o,'visible',true);continue}
    const real=build[kind](f,o);
    if(!real)continue;
    real.visible=false;replace(real,'visible',true);
    if(o.isMesh){
      real.position.copy(o.position);real.rotation.copy(o.rotation);o.parent.add(real);replace(o,'visible',false)
    }else{
      for(const c of o.children)replace(c,'visible',false);o.add(real)
    }
  }
}
