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
  // Window mullions, strip lighting and lit apartments break up reflections
  // on curved panels. Only the baked cubemap is used in play.
  for(let x=-7;x<=7;x+=2)glow(0x324342,1,.095,2.6,x,1.6,-6.97);
  glow(0x088c75,1.2,16,.31,0,2.65,-6.96);
  glow(0xffbf4d,1.55,16,.064,0,2.48,-6.96);
  for(let i=0;i<15;i++)for(let j=0;j<3;j++){
    if((i*7+j*3)%5<2)continue;
    glow((i+j)%3?0xffdead:0xcce4e9,1.45,1.42,1.04,-21+i*3,1.9+j*3,15.96)
  }
  const pm=new T.PMREMGenerator(R),env=pm.fromScene(sky,.035).texture;pm.dispose();
  for(const light of sky.children){light.geometry.dispose();light.material.dispose()}

  const phys=o=>new T.MeshPhysicalMaterial({envMap:env,envMapIntensity:.85,...o});
  const paints={},paint=c=>paints[c]??=phys({color:c,roughness:.34,metalness:.2,clearcoat:1,clearcoatRoughness:.05});
  const vinyl=tex(128,128,(c,w,h)=>{
    c.fillStyle='#868686';c.fillRect(0,0,w,h);
    for(let i=0;i<2048;i++){
      c.fillStyle=i%2?'#dddddd85':'#2a2a2a75';c.fillRect((i*73)%w,(i*37+Math.floor(i/w)*17)%h,1.5,1)
    }
  });
  vinyl.wrapS=vinyl.wrapT=T.RepeatWrapping;vinyl.repeat.set(3,3);
  const lensMap=tex(128,64,(c,w,h)=>{
    const ramp=c.createLinearGradient(0,0,0,h);
    ramp.addColorStop(0,'#aaa');ramp.addColorStop(.4,'#fff');ramp.addColorStop(1,'#777');
    c.fillStyle=ramp;c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=5){c.fillStyle='#20283638';c.fillRect(x,0,2,h);c.fillStyle='#ffffff58';c.fillRect(x+2,0,1,h)}
    for(let y=0;y<h;y+=8){c.fillStyle='#32394533';c.fillRect(0,y,w,1)}
  });
  const lens=(color,power)=>phys({color,map:lensMap,emissive:color,emissiveMap:lensMap,emissiveIntensity:power,
    clearcoat:1,clearcoatRoughness:.09,roughness:.33,metalness:.14});
  const M={
    rubber:phys({color:0x161616,roughness:.9,envMapIntensity:.2}),
    plastic:phys({color:0x1d1e20,roughness:.62,envMapIntensity:.4}),
    engine:phys({color:0x45474a,roughness:.5,metalness:.7}),
    alloy:phys({color:0xa3a8ad,roughness:.26,metalness:1}),
    chrome:phys({color:0xe3e5e7,roughness:.1,metalness:1}),
    seat:phys({color:0x1a1a1c,roughness:.5,clearcoat:.26,clearcoatRoughness:.45,bumpMap:vinyl,bumpScale:.0006}),
    glass:phys({color:0x1c262d,roughness:.03,metalness:.5,clearcoat:1,clearcoatRoughness:0,envMapIntensity:1.6}),
    lamp:lens(0xfff3d8,.83),
    reflector:lens(0xd6dcd8,.12),
    tail:lens(0xb0101a,.36),
    amber:lens(0xf6951c,.15)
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
    oval(s,M.reflector,.58,1.04,0,.018,.04,.11);
    oval(s,M.reflector,.655,.74,0,.015,.05,.09);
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
  // Rounding the box moves the edge loops inward. Re-project the UVs from the
  // final vertices so print stays square, including the folded side panels.
  function printedCase(w,h,d,r,faces){
    const geo=rbox(w,h,d,r).clone(),p=geo.attributes.position,uv=geo.attributes.uv;
    for(let i=0;i<p.count;i++){
      const side=Math.floor(i*6/p.count);
      const x=p.getX(i)/w,y=p.getY(i)/h,z=p.getZ(i)/d;
      const [u,v]=[[-z,y],[z,y],[x,-z],[x,z],[x,y],[-x,y]][side];
      const [left,top,width,height]=faces[side];
      uv.setXY(i,left+(.5+u)*width,1-top-(.5-v)*height)
    }
    geo.clearGroups();return geo
  }
  const carton=printedCase(.05,.08,.11,.003,[
    [0,0,1,.675],[0,0,1,.675],[0,.68,1,.32],[0,.68,1,.32],
    [.016,.05,.065,.6],[.92,.05,.065,.6]
  ]);
  const packMats=[];
  function pack({i}){
    const [zh,en,bg,ink]=candy[i%candy.length];
    packMats[i]??=phys({roughness:.37,clearcoat:.25,clearcoatRoughness:.23,map:tex(288,312,(g,w,h)=>{
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      const gloss=g.createLinearGradient(5,0,65,208);
      for(const [t,c] of [[0,'#fff4'],[.21,'#fff0'],[.49,'#15202e35'],[.53,'#fff2'],[1,'#12182950']])gloss.addColorStop(t,c);
      g.fillStyle=gloss;g.fillRect(0,0,w,211);
      g.fillStyle='#ffffff26';g.beginPath();g.moveTo(0,134);g.quadraticCurveTo(164,66,288,78);g.lineTo(288,89);g.quadraticCurveTo(156,83,0,176);g.fill();
      g.textAlign='center';g.fillStyle=ink;g.font='bold 13px Arial';g.fillText('C O R N E R   ·   2 4',144,28);
      g.save();g.translate(144,104);g.rotate(-.095);
      g.font='900 italic 61px "Microsoft JhengHei",sans-serif';g.fillStyle='#0b243b52';g.fillText(zh,2,8,209);
      g.fillStyle=ink;g.fillText(zh,0,5,209);g.font='italic 900 24px Arial';g.fillText(en,0,34,199);g.restore();
      for(const x of [5,9,14,272,277,282]){g.fillStyle='#ffffff46';g.fillRect(x,2,1,204)}
      g.fillStyle=ink;g.font='bold 14px Arial';g.fillText('NET WT.  24 g',149,191);
      // The folded lid faces the player more often than the front when looking down.
      g.fillStyle='#0d162c3b';g.fillRect(0,211,w,5);g.fillRect(3,301,w-6,2);
      g.fillStyle=ink;g.font='bold 22px "Microsoft JhengHei",sans-serif';g.fillText(zh,99,247);
      g.font='bold 17px Arial';g.fillText(en,99,273,145);
      g.fillStyle='#fffcf3';g.fillRect(194,226,82,60);g.fillStyle='#191b20';
      for(let x=200;x<269;x+=3+(x+i)%3)g.fillRect(x,230,1+(x*i)%3,39);
      g.font='10px monospace';g.fillText('2401730'+i,235,281)
    })});
    return new T.Mesh(carton,packMats[i])
  }
  // Brushed casing and fascia share a single draw. The hot window remains a
  // separate mesh so the register can turn on the lamp during a heating cycle.
  function microwave(f,o){
    const finish=tex(620,720,(g,w,h)=>{
      const metal=g.createLinearGradient(0,0,w,60);
      for(const [t,c] of [[0,'#939797'],[.14,'#c6cbca'],[.32,'#969c9c'],[.71,'#babfbe'],[1,'#888f91']])metal.addColorStop(t,c);
      g.fillStyle=metal;g.fillRect(0,0,w,h);
      for(let y=0;y<h;y++){
        g.fillStyle=y%3?'#fffee51b':'#020d1825';g.fillRect(0,y,w,Math.sin(y*7)*.35+.55);
      }
      for(let n=0;n<22;n++){
        g.fillStyle='#e3e5de';g.fillRect(38+n*10,453,5,64);
        g.fillStyle='#384042';g.fillRect(38+n*10,452,5,63)
      }
      const slot=(x,y,sx,sy,c,r=5)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,sx,sy,r);g.fill()};
      slot(8,9,127,340,'#26292d');slot(141,9,471,339,'#191c20');
      slot(147,15,459,327,'#484e53');slot(149,17,455,323,'#23272b');
      slot(168,58,384,245,'#121317',13);
      slot(20,27,103,44,'#10191b');
      g.fillStyle='#93f8ca';g.font='bold 35px monospace';g.textAlign='center';g.fillText('0:00',71,61);
      for(let i=0;i<12;i++){
        const x=18+i%3*36,y=96+Math.floor(i/3)*43;
        slot(x,y+2,33,39,'#101216');slot(x,y,33,38,i===11?'#337568':i===9?'#8d473c':'#51565b');
        g.fillStyle='#f6f6ec';g.font='bold 19px Arial';g.fillText('123456789×0▶'[i],x+16,y+26)
      }
      g.fillStyle='#e7e8e6';g.font='bold 13px Arial';g.fillText('PRO   /   1500 W',72,289);
      slot(20,304,103,27,'#b4b9b7');g.fillStyle='#303736';g.font='bold 13px Arial';g.fillText('OPEN',72,322);
      g.fillStyle='#d0d5d6';g.font='bold 14px Arial';g.fillText('COMMERCIAL MICROWAVE',364,329)
    });
    const blank=[.5,.52,.49,.46],side=[0,.51,1,.48];
    replace(o,'geometry',printedCase(.56,.36,.62,.009,[[0,0,1,.5],side,blank,blank,side,side]));
    replace(o,'material',phys({map:finish,roughness:.37,metalness:.32}));
    const handle=new T.Group();handle.visible=false;o.add(handle);replace(handle,'visible',true);
    for(const y of [-.118,.118])add(handle,rbox(.051,.022,.023,.004),M.plastic,.303,y,.15);
    add(handle,rbox(.026,.261,.024,.008),M.alloy,.329,0,.15)
  }
  function microwaveWindow(f,o){
    const screen=tex(432,264,(g,w,h)=>{
      g.fillStyle='#101719';g.fillRect(0,0,w,h);
      g.fillStyle='#657073';
      for(let y=6;y<h-4;y+=5)for(let x=6+y%2*2;x<w-4;x+=5)g.fillRect(x,y,2.6,2.6);
      const pane=g.createLinearGradient(0,0,230,380);
      for(const [t,c] of [[0,'#d1e0e533'],[.24,'#c0d8ec11'],[.25,'#090f150a'],[1,'#070d1550']])pane.addColorStop(t,c);
      g.fillStyle=pane;g.fillRect(0,0,w,h)
    });
    const panel=[0,0,1,1];
    replace(o,'geometry',printedCase(.03,.22,.36,.006,Array(6).fill(panel)));
    replace(o,'material',phys({map:screen,roughness:.18,clearcoat:.6,clearcoatRoughness:.12,
      emissive:0xffb347,emissiveMap:screen,emissiveIntensity:o.material.emissiveIntensity}))
  }

  // Commercial bean-to-cup machine. The dispenser recess is open geometry,
  // allowing the spouts and the drip tray to read from either end of the till.
  function coffeeMachine(){
    const root=new T.Group(),enamel=phys({color:0x232629,roughness:.32,metalness:.18}),
      brushed=phys({color:0xb7bbbc,roughness:.32,metalness:.69});
    const block=(x,y,z,w,h,d,mat,r=.005)=>add(root,rbox(w,h,d,r),mat,x,y,z);
    block(-.083,0,0,.392,.712,.495,enamel,.017);
    block(.19,.187,0,.182,.335,.498,enamel,.012);
    block(.19,-.315,0,.2,.087,.493,M.plastic,.008);
    for(const s of [-1,1]){
      block(.162,-.124,.222*s,.11,.304,.04,brushed,.008);
      block(.284,.185,.231*s,.009,.308,.012,brushed,.003);
      block(.075,.352,.107*s,.28,.013,.196,M.plastic);
      add(root,new T.CylinderGeometry(.012,.014,.049,16),M.chrome,.224,-.048,.023*s)
    }
    block(.212,.002,0,.11,.053,.119,brushed,.008);
    const controls=tex(512,336,(g,w,h)=>{
      g.fillStyle='#101515';g.fillRect(0,0,w,h);
      const screen=g.createLinearGradient(20,40,372,255);
      screen.addColorStop(0,'#284840');screen.addColorStop(1,'#132321');
      g.fillStyle=screen;g.fillRect(47,50,418,213);
      g.textAlign='center';g.fillStyle='#ecd8b6';g.font='bold 20px Arial';g.fillText('C O R N E R   /   C O F F E E',256,32);
      for(const [x,color,zh,en] of [[158,'#573424','美式','AMERICANO'],[354,'#cc9461','拿鐵','CAFFÈ LATTE']]){
        g.fillStyle='#0b1a18';g.beginPath();g.roundRect(x-84,69,164,176,7);g.fill();
        g.strokeStyle='#ebede4';g.lineWidth=9;g.beginPath();g.arc(x+43,128,13,0,7);g.stroke();
        const glaze=g.createRadialGradient(x-10,113,10,x,129,50);
        glaze.addColorStop(0,'#fff');glaze.addColorStop(.8,'#b9bdb7');glaze.addColorStop(1,'#fff');
        g.fillStyle=glaze;g.beginPath();g.arc(x,128,47,0,7);g.fill();
        g.fillStyle=color;g.beginPath();g.arc(x,128,37,0,7);g.fill();
        g.strokeStyle='#e7b772';g.lineWidth=3;g.stroke();
        if(x>200)for(let i=0;i<4;i++){
          g.strokeStyle='#fff7d8';g.lineWidth=4;g.beginPath();g.arc(x,118+i*3,23-4*i,.31,2.84);g.stroke()
        }
        g.fillStyle='#f5eddc';g.font='bold 23px "Microsoft JhengHei",sans-serif';g.fillText(zh,x,207);
        g.font='bold 13px Arial';g.fillText(en,x,228)
      }
      g.fillStyle='#546862';g.fillRect(255,71,2,170);
      g.fillStyle='#95ebba';g.beginPath();g.arc(182,294,5,0,7);g.fill();
      g.font='bold 15px Arial';g.fillText('READY   •   93 °C',266,300)
    });
    add(root,new T.PlaneGeometry(.427,.28),new T.MeshBasicMaterial({map:controls}),.2825,.189,0).rotation.y=PI/2;
    const drip=tex(256,112,(g,w,h)=>{
      g.fillStyle='#8e9494';g.fillRect(0,0,w,h);
      for(let x=9;x<249;x+=8){g.fillStyle='#e5e5e2';g.fillRect(x+1,10,4,93);g.fillStyle='#101617';g.fillRect(x,10,4,92)}
    });
    add(root,new T.PlaneGeometry(.39,.164),phys({map:drip,metalness:.52,roughness:.34}),.205,-.27,0).rotation.set(-PI/2,PI/2,0,'YXZ');
    return root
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

  const build={scooter,car,flatbed,garbage,pot,crate,pack,microwave,microwaveWindow,coffeeMachine,lighter,stone:skin('stone'),soilbox:skin('soilbox'),bark:skin('bark'),rings:skin('rings')};
  // Arrivals are created after the initial scene pass. Reuse the same meshes
  // and materials for each paint colour without retaining departed riders.
  const bikes=new Map(),mounted=new WeakMap();
  function scooterView(group,on){
    let detail=mounted.get(group);
    if(!detail){
      if(!on)return;
      const spec=group.userData.fp;
      if(!bikes.has(spec.c))bikes.set(spec.c,scooter(spec));
      detail=bikes.get(spec.c).clone();
      mounted.set(group,detail);group.add(detail)
    }
    if(detail.visible===on&&group.children[0].visible!==on)return;
    for(const child of group.children)child.visible=child===detail?on:!on
  }
  const tagged=[];scene.traverse(o=>{if(o.userData.fp)tagged.push(o)});
  for(const o of tagged){
    const f=o.userData.fp,kind=f.kind??f;
    if(kind==='scooter')continue;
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
  return scooterView
}
