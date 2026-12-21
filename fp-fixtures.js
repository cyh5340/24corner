// Additional geometry for the playable eye-level camera. Nothing is parented
// to a shared prop, including the moving doors. Distances are in metres.
function createWalkFixtures({world,CATS,doors,grain,rbox}){
  const T=THREE,group=new T.Group(),quad=new T.PlaneGeometry(),cube=new T.BoxGeometry();
  const fittings=new T.MeshStandardMaterial({metalness:.58,roughness:.38});
  const enamel=new T.MeshStandardMaterial({roughness:.54});
  const lit=new T.MeshBasicMaterial();
  const batches=new Map(),matrix=new T.Matrix4(),color=new T.Color();
  const steel=0xa8b1b4,rubber=0x172126,ink=0x293336;
  // Batch the static trim into a handful of draws, including the painted parts.
  function bar(x,y,z,w,h,d,tone=steel,finish=fittings){
    if(!batches.has(finish))batches.set(finish,[]);
    batches.get(finish).push([x,y,z,w,h,d,tone])
  }
  function mesh(parent,geometry,material,x,y,z){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m
  }
  function paper(width,height,draw){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    draw(canvas.getContext('2d'),width,height);
    const map=new T.CanvasTexture(canvas);map.anisotropy=4;return map
  }
  function sheet(material,x,y,z,w,h,yaw=0,parent=group){
    const m=mesh(parent,quad,material,x,y,z);m.scale.set(w,h,1);m.rotation.y=yaw;return m
  }
  function print(map){return new T.MeshBasicMaterial({map})}
  function gradient(g,w,h,stops){
    const fill=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of stops)fill.addColorStop(t,c);
    g.fillStyle=fill;g.fillRect(0,0,w,h)
  }
  function barcode(g,x,y,w,h,id){
    g.fillStyle='#252428';
    for(let i=0;i<47;i++)g.fillRect(x+w*i/47,y,w*(1+(i*7+id)%4)/239,h)
  }

  // Fixed glazing has an outer gasket and a drainage channel under each pane.
  for(let i=0;i<6;i++){
    const x=-6.95+1.81*i;
    for(const s of [-1,1])bar(x+s*.032,1.505,5.081,.013,2.215,.011,rubber,enamel);
    bar(x,1.505,5.092,.046,2.215,.017);
    bar(x+.014,1.505,5.102,.012,2.2,.003,0x9daeb0);
    bar(x+.905,.373,5.108,1.8,.042,.04,0x606e72);
    bar(x+.905,.408,5.093,1.8,.026,.018,rubber,enamel);
    bar(x+.905,.036,5.102,1.805,.062,.034);
    for(const v of [.115,1.695])bar(x+v,.368,5.13,.058,.01,.005,rubber,enamel);
    bar(x,.196,5.083,.012,.273,.008,0x0c4342,enamel);
    bar(x+.905,2.602,5.08,1.81,.055,.045,0x536367)
  }
  // Anodised lightbox seams, under-lip, and a brushed transom around the sensor.
  for(const x of [-7.035,-4.6,-2.165,.27,2.705,6.345,7.535]){
    bar(x,3.109,5.136,.017,.676,.019,0x43535d);
    bar(x+.009,3.109,5.142,.004,.674,.009,0xc3c3b6)
  }
  for(const [x,w] of [[-1.69,10.71],[6.975,1.28]]){
    bar(x,3.465,5.133,w,.031,.034,0x646967);
    bar(x,2.77,5.14,w,.032,.048,ink);
    bar(x,2.745,5.132,w,.014,.039,0xd1c9ad,lit)
  }
  for(const y of [2.788,3.467])bar(5,y,5.18,2.68,.019,.031,0x69757a);
  bar(5,2.526,5.028,2.16,.145,.113,0x7b888c);
  bar(5,2.576,5.088,2.16,.006,.011,0xd9e1de,lit);
  bar(5,2.482,5.088,2.15,.012,.014,ink);
  bar(5,2.452,5.064,2.16,.006,.023,0xfff3d8,lit);
  for(const x of [3.85,6.15]){
    for(const y of [.103,1.29,2.374])bar(x,y,5.115,.009,.009,.004,ink);
    bar(x,.095,5.109,.152,.176,.04,0x697377)
  }

  // Matte prints seated just behind the reflecting outer pane, with retaining rails.
  const photos=new T.TextureLoader().load('models/fp-posters.webp');
  photos.anisotropy=4;
  const poster=print(photos);
  for(const [i,x] of [[0,1.235],[1,-.61]]){
    const w=.965,h=w*4/3,y=1.53;
    const geo=quad.clone(),uv=geo.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setX(k,.5*i+.003+.494*uv.getX(k));
    const panel=mesh(group,geo,poster,x,y,5.064);panel.scale.set(w,h,1);
    for(const s of [-1,1]){
      bar(x,y+s*h/2,5.064,w+.034,.019,.028);
      bar(x+s*.37,2.386,5.054,.005,.418,.005,0x616564);
      bar(x+s*.37,y+h/2,5.074,.044,.033,.014,rubber)
    }
    // Reverse face has its own readable print for customers looking out.
    const back=mesh(group,geo,poster,x,y,5.058);back.scale.copy(panel.scale);back.rotation.y=Math.PI
  }
  const plaque=paper(512,120,(g,w,h)=>{
    gradient(g,w,h,[[0,'#e7e7de'],[1,'#b5c3c5']]);
    g.fillStyle='#192a2c';g.font='bold 36px Microsoft JhengHei';g.fillText('台北街角店',22,49);
    g.font='bold 20px Arial';g.fillText('TAIPEI    /    No. 024',24,88);barcode(g,300,22,189,71,3)
  });
  sheet(print(plaque),3.48,1.187,5.104,.414,.097);
  // Reflected light at the threshold falls off along the arcade. Keep this
  // confined to the ground plane and below the raised entrance treads.
  const spill=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{grain:{value:grain},night:{value:0}},
    vertexShader:`varying vec3 p;
      void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
    fragmentShader:`uniform sampler2D grain;uniform float night;varying vec3 p;
      void main(){
        vec2 uv=p.xz;
        float d=max(.0,p.z-5.15);
        vec3 grit=texture2D(grain,uv*.53).rgb-.5;
        float f=exp(-d*.97)*smoothstep(0.,.16,d)*(1.-smoothstep(2.86,3.4,d));
        float lane=1.-smoothstep(1.02,1.76,abs(p.x-5.));
        float foot=abs(mod(p.x+6.95+.905,1.81)-.905);
        float pane=smoothstep(.03,.22,foot+.02*d);
        float reflectedX=p.x+(p.x-cameraPosition.x)*(3.4/(cameraPosition.y+.30));
        float blaze=exp(-abs(reflectedX-5.+.46*grit.g)*.87);
        float rim=1.-smoothstep(6.9,7.3,abs(p.x-.25));
        vec3 c=mix(vec3(.13,.21,.215)*(.34+pane*.66),vec3(.36,.26,.16),lane);
        c+=blaze*vec3(.29,.31,.23)*(.79+grit.g);
        gl_FragColor=vec4(c*f*rim*(.79+grit.r+grit.b*.56)*(.31+.69*night),1.);
      }`
  });
  sheet(spill,.25,-.297,6.875,14.6,3.45).rotation.x=-Math.PI/2;

  // Use the actual stock cartons' placement, including their random offsets.
  const kraft=print(paper(480,240,(g,w,h)=>{
    gradient(g,w,h,[[0,'#ad865b'],[.09,'#b4926b'],[1,'#987551']]);
    for(let i=0;i<w;i+=4){g.fillStyle='#492e1711';g.fillRect(i,0,1,h)}
    g.fillStyle='#cfad76';g.fillRect(w/2-24,0,48,82);
    g.fillStyle='#765b3d';g.fillRect(w/2,0,2,82);
    g.fillStyle='#3b3129';g.font='900 31px Arial';g.fillText('↑↑  24 PCS',22,69);
    g.font='bold 17px Arial';g.fillText('CORNER   /   TPE',22,99);
    g.fillStyle='#f1eee0';g.fillRect(259,73,207,151);
    g.fillStyle='#383733';g.font='bold 22px Arial';g.fillText('TC  021-24',272,100);
    barcode(g,271,112,184,76,9);g.font='13px monospace';g.fillText('8  4219 6461  14',292,207);
    g.fillStyle='#33251686';g.fillRect(24,152,122,3);g.fillRect(24,164,147,3)
  }));
  const metalSlots=print(paper(24,960,(g,w,h)=>{
    gradient(g,w,h,[[0,'#51585a'],[.47,'#9da5a3'],[1,'#404543']]);
    for(let i=0;i<40;i++){
      g.fillStyle='#c6ccc8';g.fillRect(9,5+i*24,7,14);
      g.fillStyle='#272d2e';g.fillRect(9,4+i*24,7,14)
    }
  }));
  const slats=print(paper(768,416,(g,w,h)=>{
    gradient(g,w,h,[[0,'#554f45'],[.2,'#ac9f81'],[1,'#8e8167']]);
    for(let y=8;y<h;y+=8)for(let x=5;x<w;x+=8){
      g.fillStyle='#d9ceb0';g.fillRect(x,y+1,2,2);
      g.fillStyle='#493b32';g.fillRect(x,y,2,2)
    }
  }));
  for(const cat of CATS.filter(c=>c.shelf!==undefined)){
    const x=cat.shelf,rack=cat.meshes[0].parent;
    for(const o of rack.children){
      if(Math.abs(o.position.y-2.32)>.001)continue;
      const cx=x+o.position.x,cz=rack.position.z+o.position.z;
      for(const s of [-1,1]){
        sheet(kraft,cx+s*.252,2.32,cz,.552,.253,s*Math.PI/2);
        sheet(kraft,cx,2.32,cz+s*.302,.448,.25,s<0?Math.PI:0)
      }
      bar(cx,2.471,cz,.055,.004,.566,0xcca36b,enamel);
      bar(cx,2.474,cz,.003,.002,.56,0x917254,enamel)
    }
    for(const s of [-1,1]){
      if(cat.id==='daily')sheet(slats,x+s*.062,1,-1.1,2.954,1.659,s*Math.PI/2);
      for(const z of [-2.58,-1.12,.38]){
        sheet(metalSlots,x+s*.471,1.016,z,.039,1.89,s*Math.PI/2);
        bar(x+s*.465,2.06,z,.083,.163,.012,0x657371)
      }
      bar(x+s*.487,2.14,-1.1,.019,.032,3.03,0xa7b7b3);
      bar(x+s*.49,1.986,-1.1,.016,.024,3.026,ink);
      bar(x+s*.491,2.021,-1.1,.011,.012,3.026,0xd9a449,lit);
      bar(x+s*.467,1.944,-1.1,.018,.014,2.962,0xd8dac3,lit);
      for(let t=0;t<5;t++)bar(x+s*.495,.083+t*.35,-1.1,.009,.009,3,0x83878a);
    }
    for(const z of [-2.619,.419]){
      bar(x,2.14,z,.968,.032,.021);
      bar(x,1.986,z,.98,.024,.02,ink);
      bar(x,2.021,z,.971,.012,.018,0xd9a449,lit)
    }
  }

  // Each bay's shelf tags use the same item and price as its clickable facing.
  const drinks=CATS.find(c=>c.id==='drink').meshes;
  const tickets=paper(4096,200,(g,w,h)=>{
    g.fillStyle='#243335';g.fillRect(0,0,w,h);
    for(const m of drinks){
      const {it,t}=m.userData,dx=(m.position.x-.5)/6*w,dy=(4-t)*40;
      g.fillStyle='#faf8e9';g.fillRect(dx-56,dy+2,112,36);
      g.fillStyle='#183332';g.font='bold 13px Microsoft JhengHei';
      g.fillText(it.n,dx-52,dy+19,63);
      barcode(g,dx-51,dy+23,56,10,t);
      g.fillStyle='#f9d35a';g.fillRect(dx+12,dy+2,44,36);
      g.fillStyle='#251f21';g.font='bold 20px Arial';g.fillText('$'+it.p,dx+15,dy+27,38)
    }
  });
  const tags=print(tickets);
  for(let t=0;t<5;t++){
    const y=.22+t*.33,geo=quad.clone(),uv=geo.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setY(k,(t+.015+.97*uv.getY(k))/5);
    const m=mesh(group,geo,tags,3.5,y-.006,-3.908);
    m.scale.set(5.94,.053,1);
    bar(3.5,y-.035,-3.913,5.97,.008,.018,0x586f77);
    bar(3.5,y-.045,-3.92,5.955,.009,.015,0xb9e1f0,lit)
  }
  const liner=print(paper(512,384,(g,w,h)=>{
    gradient(g,w,h,[[0,'#405669'],[.17,'#a5bbc3'],[.85,'#749198'],[1,'#405a64']]);
    for(let x=3;x<w;x+=8)for(let y=7;y<h;y+=16){
      g.fillStyle='#384f5c';g.fillRect(x,y,2,8);g.fillStyle='#cad8df';g.fillRect(x+1,y+8,2,1)
    }
  }));
  const thermostat=print(paper(512,104,(g,w,h)=>{
    gradient(g,w,h,[[0,'#444b4d'],[.1,'#191e21'],[1,'#2d383a']]);
    g.fillStyle='#090b0b';g.fillRect(14,12,165,79);
    g.fillStyle='#82ffd5';g.font='bold 49px monospace';g.fillText('3.5°C',24,71);
    g.fillStyle='#ecf0ed';g.font='bold 24px Microsoft JhengHei';g.fillText('冷 藏   /   CHILLED',204,45);
    g.font='bold 19px Arial';g.fillText('CORNER     24       •       01',206,77)
  }));
  for(let i=0;i<5;i++){
    const x=1.1+1.2*i;
    sheet(liner,x,1.24,-4.906,1.19,2.14);
    for(const s of [-1,1])bar(x+s*.569,1.17,-3.929,.016,2.004,.02,0x293437);
    bar(x,2.151,-3.915,1.16,.083,.083,ink);
    bar(x,2.093,-3.936,1.14,.019,.031,0xe1f9ff,lit);
    bar(x,2.045,-3.969,1.1,.01,.03,0xc4f0ff,lit)
  }
  for(const x of [1.1,5.9])sheet(thermostat,x,2.15,-3.867,.438,.089);
  // A second, anti-fog coating picks up elongated ceiling reflections as
  // the glass swings. The main panes and their hit geometry stay untouched.
  const coating=new T.ShaderMaterial({
    uniforms:{grain:{value:grain}},transparent:true,depthWrite:false,
    vertexShader:`varying vec3 pos,n;varying vec2 st;
      void main(){vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;
        n=mat3(modelMatrix)*normal;st=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D grain;varying vec3 pos,n;varying vec2 st;
      void main(){
        vec3 v=normalize(pos-cameraPosition),N=normalize(n),r=reflect(v,N);
        vec2 grit=texture2D(grain,st*vec2(1.3,2.2)).bg-.5;
        float tilt=1.-clamp(-dot(v,N),0.,1.);
        vec2 hit=pos.xz+r.xz*(3.04-pos.y)/max(r.y,.001);
        vec2 panel=abs(mod(hit+1.5,3.)-1.5);
        float l=length(max(panel-vec2(.22,.88),0.));
        float beam=exp(-l*12.)*smoothstep(.07,.24,r.y)*(1.-smoothstep(4.,5.,abs(hit.y)))*(1.-smoothstep(6.,7.,abs(hit.x)));
        vec2 edge=min(st,1.-st)*vec2(1.14,1.95);
        float haze=exp(-min(edge.x,edge.y)*17.)*(.61+grit.y);
        vec3 light=vec3(.24,.36,.42)+vec3(.76,.66,.58)*beam+vec3(.44)*haze;
        gl_FragColor=vec4(light,.055+.24*tilt*tilt+.34*beam+.25*haze+.029*grit.x);
      }`
  });
  const grip=rbox(.037,.635,.052,.014),gripMat=new T.MeshStandardMaterial({metalness:.78,roughness:.29,color:0xb9c4c6});
  const moving=doors.map(({g})=>{
    const pivot=new T.Group();group.add(pivot);
    sheet(coating,.57,1.18,.028,1.137,1.944,0,pivot);
    mesh(pivot,grip,gripMat,1.05,1.2,.106);
    for(const y of [.91,1.49])mesh(pivot,rbox(.042,.054,.089,.009),gripMat,1.05,y,.057);
    return {g,pivot}
  });

  for(const [material,parts] of batches){
    const batch=new T.InstancedMesh(cube,material,parts.length);
    parts.forEach(([x,y,z,w,h,d,tone],i)=>{
      batch.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      batch.setColorAt(i,color.setHex(tone))
    });
    group.add(batch)
  }
  group.traverse(o=>{o.layers.set(SHOP_EYE);o.raycast=()=>{}});
  group.visible=false;world.add(group);
  return {
    group,
    update(night){
      spill.uniforms.night.value=night;
      for(const {g,pivot} of moving){
        pivot.position.copy(g.position);pivot.quaternion.copy(g.quaternion)
      }
    }
  }
}

// Only the close-up hand rig uses this profile. The bottle in the shared
// stock atlas keeps its original dimensions, materials and draw batches.
function heldBottle(parent,item,cap,mesh,handLight){
  const T=THREE;
  const outline=[[0,-.479],[.12,-.484],[.18,-.509],[.218,-.518],[.248,-.513],
    [.269,-.496],[.281,-.467],[.282,-.448],[.277,-.441],[.268,-.435],
    [.266,-.427],[.272,-.42],[.282,-.412],[.282,-.38],[.277,-.373],
    [.268,-.367],[.268,-.359],[.277,-.35],[.285,-.34],[.285,.327],
    [.278,.337],[.269,.344],[.268,.355],[.278,.362],[.285,.371],
    [.285,.404],[.279,.412],[.271,.419],[.271,.426],[.28,.434],
    [.284,.441],[.282,.477],[.272,.512],[.254,.548],[.23,.579],
    [.195,.609],[.156,.635],[.132,.659],[.122,.681],[.12,.704],
    [.145,.708],[.145,.722],[.122,.727],[.121,.77],[0,.77]];
  const shape=new T.LatheGeometry(outline.map(([r,y])=>new T.Vector2(r,y)),72);
  const liquid=new T.Color(item.c);
  if(item.n==='茶裏王')liquid.setHex(0xb78635);
  const resin=new T.ShaderMaterial({
    uniforms:{liquid:{value:liquid},light:handLight},
    vertexShader:`varying vec3 v,n,p;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        v=-q.xyz;n=normalMatrix*normal;p=position;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`uniform vec3 liquid,light;
      varying vec3 v,n,p;
      void main(){
        vec3 V=normalize(v),N=normalize(n);
        // Tiny condensed drops on the PET rotate with the container.
        vec2 st=vec2(atan(p.z,p.x)*13.37,p.y*47.);
        vec2 cell=floor(st);
        vec2 seed=fract(sin(vec2(dot(cell,vec2(37.7,71.1)),dot(cell,vec2(81.3,15.9))))*4375.);
        vec2 d=fract(st)-.5-(seed-.5)*.54;
        float bead=(1.-smoothstep(.06,.18,length(d)))*smoothstep(.52,.87,seed.y);
        N=normalize(N+vec3(d*3.5*bead,0.));
        vec3 R=reflect(-V,N);
        float facing=clamp(dot(N,V),0.,1.);
        float fresnel=.044+.91*pow(1.-facing,4.);
        // Thin edges transmit more light. A clear neck sits above the fill line.
        vec3 tea=liquid*(.58+.54*(1.-facing)+.18*N.y);
        tea*=1.-.29*smoothstep(.635,.651,p.y);
        vec3 c=mix(tea,vec3(.27,.32,.32),smoothstep(.651,.658,p.y));
        c*=1.-.19*smoothstep(.47,.535,-p.y);
        c+=vec3(.36,.21,.063)*exp(-abs(p.y-.652)*310.);
        vec3 env=mix(vec3(.053,.065,.079),vec3(.77,.87,.93),smoothstep(-.23,.72,R.y));
        // Cooler light strips and the overhead diffuser reflected in the ribs.
        float strips=exp(-abs(R.x+.69)*17.)+.66*exp(-abs(R.x-.53)*37.);
        float ceiling=exp(-abs(R.y-.81)*22.)*(1.-smoothstep(.14,.57,abs(R.x)));
        c=mix(c,env,fresnel)+vec3(.84,.93,1.)*(.4*strips+.67*ceiling)*(.54+.46*R.z);
        c+=bead*(.24+.28*N.y);
        gl_FragColor=vec4(c*light,1.);
      }`
  });
  mesh(parent,shape,resin);
  mesh(parent,new T.CylinderGeometry(.132,.135,.145,48),cap,0,.8375);
  mesh(parent,new T.CylinderGeometry(.134,.134,.022,48),cap,0,.748);
  mesh(parent,new T.TorusGeometry(.127,.006,6,48),cap,0,.908).rotation.x=Math.PI/2
}
