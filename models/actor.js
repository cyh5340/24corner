// Local TripoSR meshes. Bind each A-pose in its own coordinates and retarget
// the CC0 reference clips by limb directions, preserving the shopper's proportions.
const makeStoreActor=(()=>{
  const T=THREE,V=(...a)=>new T.Vector3(...a),cache=new Map();
  function decode(value,type){
    const s=atob(value),bytes=new Uint8Array(s.length);
    for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
    return new type(bytes.buffer)
  }
  // Skull sections in portrait coordinates: row, width, face and occiput.
  // Rear skull and jaw converge toward the neck instead of the chin.
  function portraitHead(texture,denim){
    const profile=[
      [14,1,1,1],[24,39,40,44],[40,57,64,68],[65,70,78,88],
      [90,75,85,97],[110,76,87,99],[127,75,85,97],[143,74,87,90],
      [157,71,87,79],[170,67,86,67],[184,63,85,52],[196,57,84,32],
      [207,47,85,12],[216,37,86,-12],[222,26,82,-34],[226,14,75,-51],[227,0,63,-63]
    ];
    const W=denim?1024:995,H=denim?1536:1580,C=denim?506:499;
    const gauss=(x,w)=>Math.exp(-x*x/(w*w)),smooth=T.MathUtils.smoothstep;
    const mix=T.MathUtils.lerp;
    const line=new T.CatmullRomCurve3(profile.map(([y,x,z])=>V(x,y,z)));
    const back=new T.CatmullRomCurve3(profile.map(([y,,,z])=>V(0,y,z)));
    function surface(columns,rows,point){
      const pos=[],uv=[],tri=[],tint=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
        const [x,y,z,u,v,r,g,b]=point((i/columns-.5)*Math.PI*2,j/rows);
        pos.push(x*.00109,(225-y)*.00111+.003,z*.00109);
        uv.push(u/W,1-v/H);tint.push(r,g,b);
        const k=j*(columns+1)+i;
        if(i&&j)tri.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1)
      }
      const geo=new T.BufferGeometry();
      for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',tint,3]])
        geo.setAttribute(key,new T.Float32BufferAttribute(values,size));
      geo.setIndex(tri);geo.computeVertexNormals();
      const normal=geo.attributes.normal;
      for(let i=0;i<=rows;i++){
        const k=i*(columns+1),n=V().fromBufferAttribute(normal,k).add(V().fromBufferAttribute(normal,k+columns)).normalize();
        normal.setXYZ(k,n.x,n.y,n.z);normal.setXYZ(k+columns,n.x,n.y,n.z)
      }
      return geo
    }
    const profileBlend=[];
    const face=surface(128,108,(a,t)=>{
      const {x:r,y,z:f}=line.getPoint(t),b=back.getPoint(t).z;
      const c=Math.cos(a),x=Math.sin(a)*r*(denim?.955:1),ax=Math.abs(x);
      let z=(f-b)*.5+(f+b)*.5*c;
      const nose=gauss(x,9)*(7*gauss(y-142,22)+9*gauss(y-156,10));
      const bridge=gauss(x,17)*gauss(y-150,15)*3;
      const eyes=gauss(ax-28,15)*gauss(y-125,8);
      const brow=gauss(ax-28,21)*gauss(y-114,6);
      const cheek=gauss(ax-37,23)*gauss(y-145,17);
      const lips=gauss(x,18)*(3*gauss(y-180,4)+3*gauss(y-186,4));
      z+=smooth(c,.45,.85)*(nose+bridge-4*eyes+3*brow+6*cheek+lips);
      // Keep the cheek sampling on skin, and fade to a neutral side tone by the ears.
      const maxX=55-16*smooth(y,145,197);
      const sx=Math.min(ax*(denim?.96:.92),maxX);
      const shade=1-.24*smooth(y,196,226)-.13*(1-smooth(c,-.25,.4));
      profileBlend.push(smooth(c,.13,.66)*(1-smooth(ax,maxX-2,maxX+9)),
        (C+Math.sin(a)*28)/W,1-(245+9*c+.08*(y-145))/H);
      return [x,y,z,C+Math.sign(x)*sx,y+(denim?4:0),shade,shade,shade]
    });
    face.setAttribute('profileBlend',new T.Float32BufferAttribute(profileBlend,3));
    const skin=new T.MeshLambertMaterial({map:texture,vertexColors:true,side:T.DoubleSide});
    skin.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec3 profileBlend; varying vec3 vBlend;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nvBlend=profileBlend;');
      shader.fragmentShader='varying vec3 vBlend;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(texture2D(map,vBlend.yz).rgb,diffuseColor.rgb,vBlend.x);'
      ).replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.40;')
    };
    const skull=new T.Mesh(face,skin);
    const ears=new T.MeshLambertMaterial({map:texture,emissiveMap:texture,emissive:0x474747});
    for(const s of [-1,1]){
      const earGeo=new T.SphereGeometry(1,32,24),ep=earGeo.attributes.position;
      for(let i=0;i<ep.count;i++){
        const y=ep.getY(i),z=ep.getZ(i);
        earGeo.attributes.uv.setXY(i,(C+s*((denim?63:66)-6*z))/W,1-(144-21*y)/H);
        ep.setX(i,ep.getX(i)*(1+.17*y)-s*.25*gauss(y,.42)*gauss(z,.44))
      }
      earGeo.computeVertexNormals();
      const ear=new T.Mesh(earGeo,ears);
      ear.scale.set(.011,.026,.016);ear.position.set(s*(denim?.070:.075),.093,.005);
      ear.rotation.z=-s*.16;skull.add(ear)
    }
    // A separate swept cap gives the hair its own silhouette, strand direction
    // and nape. Only the frontal locks use the original photograph.
    const hair=surface(192,72,(a,t)=>{
      const phi=Math.abs(a),side=Math.sin(a),c=Math.cos(a);
      const swept=a+.16*Math.sin(t*3.5)+.062*Math.sin(4*a+t*2);
      const wave=Math.sin(18*swept)+.46*Math.sin(37*swept+.3);
      const rear=smooth(phi,1.12,2.64);
      const temple=smooth(phi,.61,1.29);
      const end=denim?
        55+55*smooth(phi,.08,.91)+110*smooth(phi,.82,1.18)+6*Math.sin(a*4):
        84+11*Math.sin(6*a+.6)*(1-temple)+44*temple+63*rear+17*gauss(phi-1.22,.12);
      const y=mix(denim?13:5,end+wave*1.6+Math.sin(67*a)*.9,t);
      const depth=Math.max(.001,(y-(denim?13:5))/(denim?105:97));
      const radius=Math.sqrt(Math.max(.0001,1-Math.pow(Math.min(depth,1)-1,2)));
      const fall=smooth(y,110,205);
      const volume=denim?1+.08*fall-.13*smooth(y,184,229):1-.28*fall-.19*rear*smooth(t,.84,1);
      const locks=(1.8*wave+Math.sin(7*a+3*t)*2)*smooth(t,0,.45);
      const x=side*((denim?89:85)*volume+locks)*radius;
      const z=c*((denim?111:107)*volume+locks)*radius-6;
      const strand=.91+.08*wave+.05*Math.sin(swept*67);
      return [x,y,z,C+x*.92,Math.max(y,24),strand,strand,strand]
    });
    const hairMat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:18,specular:0x191718});
    hairMat.customProgramCacheKey=()=>denim?'bob':'crop';
    hairMat.onBeforeCompile=shader=>{
      shader.uniforms.photo={value:texture};
      shader.vertexShader='varying vec3 strand;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nstrand=position;');
      shader.fragmentShader='uniform sampler2D photo;varying vec3 strand;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        float q=atan(strand.x,strand.z+.006);
        float t=strand.y*8.;
        float line=q+.18*sin(2.3*t+q)+.055*cos(t*2.+q*5.);
        float glints=.11*sin(line*93.)+.09*sin(line*166.+1.7)+.05*sin(line*223.);
        vec3 base=${denim?'vec3(.206,.151,.132)':'vec3(.145,.131,.129)'};
        vec4 ref=texture2D(photo,vec2((${C}.+strand.x*840.)/${W}.,1.-max(26.,225.-(strand.y-.003)/.00111)/${H}.));
        float mask=smoothstep(.032,.082,strand.z)*smoothstep(.75,1.,ref.a);
        vec3 hair=mix(base*(1.+glints),min(ref.rgb,base*1.65),mask);
        diffuseColor.rgb*=hair;
        totalEmissiveRadiance+=hair*.32;
      `)
    };
    skull.add(new T.Mesh(hair,hairMat));
    const neckGeo=new T.CylinderGeometry(.048,.056,.112,48,16),np=neckGeo.attributes.position;
    const neckTint=[];
    for(let i=0;i<np.count;i++){
      const y=np.getY(i),k=1-smooth(y,-.042,.009);
      neckGeo.attributes.uv.setXY(i,(C+np.getX(i)*651)/W,1-(248-180*y)/H);
      const tone=1+(denim?.08:.22)*k;
      neckTint.push(tone,tone,tone);
      np.setZ(i,np.getZ(i)+.009*k)
    }
    neckGeo.computeVertexNormals();
    neckGeo.setAttribute('color',new T.Float32BufferAttribute(neckTint,3));
    const neckMat=ears.clone();neckMat.vertexColors=true;
    const neck=new T.Mesh(neckGeo,neckMat);
    neck.position.set(0,.005,-.009);skull.add(neck);
    neck.name="collar";
    return skull
  }
  // Camera-facing photographic views, anchored at the neck joint. Share the atlas
  // but give each actor its own transform so opposite directions can coexist.
  const useViews=new URLSearchParams(location.search).get('heads')!=='mesh';
  const loader=new T.TextureLoader();
  const waiting=[[],[],[],[]];
  const sheets=useViews?['angles','locals','regulars','officer'].map((k,i)=>loader.load(storeCast[k],()=>waiting[i].splice(0).forEach(fn=>fn()))):[];
  // Boundaries and neck centres in the original portrait sheets. Align the
  // base of each skull instead of the centre of its hair or the tip of a cap.
  const frames=[
    [0,0,434,[0,350,699,1068,1427,1774],[177,520,870,1241,1603]],
    [0,449,870,[0,350,699,1068,1427,1774],[182,521,872,1240,1599]],
    [1,0,280,[25,295,562,841,1112,1395],[164,428,693,972,1250]],
    [1,282,556,[24,298,556,838,1111,1394],[164,437,699,973,1252]],
    [1,557,832,[25,294,552,844,1118,1397],[168,419,690,972,1253]],
    [1,836,1119,[25,290,560,846,1110,1396],[163,421,685,970,1253]],
    [2,0,275,[30,293,569,846,1116,1395],[163,420,672,956,1242]],
    [2,282,551,[28,292,555,838,1117,1394],[162,422,675,960,1242]],
    [2,556,835,[31,296,548,827,1101,1390],[165,422,671,959,1241]],
    [2,838,1118,[31,297,556,831,1107,1393],[163,436,694,960,1240]],
    [3,37,640,[0,421,855,1326,1765,2172],[210,592,1024,1477,1967]]
  ];
  // Height, chest breadth, waist fullness, head height and neck tone.
  const bodies=new Map();
  const build=[
    [1,.98,.97,.254,0xca977a],[.94,.94,.91,.249,0xd9a989],
    [.99,.97,1.04,.245,0xc49270],[.90,1.02,1.13,.245,0xcd987a],
    [.938,.925,.90,.247,0xd7a184],[1.025,1.12,1.20,.248,0xb17d60],
    [.982,.96,.96,.254,0xc69070],[.952,.96,.94,.251,0xc59071],
    [.984,1.12,1.23,.244,0xb57e60],[1.022,.94,.92,.266,0xd39871],
    [1.022,1.079,.98,.277,0xb27b58]
  ];
  // Eye centres, eye line and mouth centre in the original portrait pixels.
  // Keep separate landmarks for the foreshortened three-quarter views.
  const landmarks=[
    [[131,224,211,179,321],[559,636,210,601,317]],
    [[134,231,640,184,751],[566,645,637,610,750]],
    [[132,197,138,165,210],[466,514,135,491,207]],
    [[134,197,416,166,485],[470,518,413,490,480]],
    [[135,202,693,169,769],[460,512,690,488,766]],
    [[125,195,960,163,1035],[454,511,958,492,1029]],
    [[131,195,125,164,193],[453,505,124,481,192]],
    [[133,196,402,165,473],[457,506,401,481,471]],
    [[134,200,674,166,746],[458,509,673,486,745]],
    [[135,198,964,165,1035],[468,518,962,494,1031]],
    [[145,280,320,211,469],[663,770,318,725,460]]
  ];
  // Smile, brow lift, inner brow tension, one-sided hesitation.
  const moods={
    welcome:[.71,.35,0,0],thanks:[1,.18,0,0],total:[.15,-.08,.16,0],
    glance:[-.29,.96,0,1],awkward:[.82,.65,0,.92],ignore:[-.54,-.23,.58,0],
    stern:[-.36,-.19,.51,0],refuse:[-.56,-.15,.63,.16],alarm:[-.68,.15,.9,0]
  };
  // The portrait captures already contain detailed pores and hair. Curve their
  // support around the temples, crown and jaw so those details receive changing
  // light as the wearer moves past the freezers or through the front door.
  const portraitSurface=new T.PlaneGeometry(1,1,64,88);
  const vertex=portraitSurface.attributes.position;
  for(let i=0;i<vertex.count;i++){
    const x=vertex.getX(i),y=vertex.getY(i);
    vertex.setZ(i,-.71*x*x-.42*(y-.032)**2-.51*Math.max(0,-y-.15)**2)
  }
  portraitSurface.computeVertexNormals();
  const skullVolume=new T.SphereGeometry(1,14,10);
  const occluder=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  function addViews(bone,head,id,late){
    const pos=V(),eye=V(),forward=V(),scale=V(),rotation=new T.Quaternion();
    const [sheet,top,bottom,cols,anchors]=frames[id];
    const map=sheets[sheet].clone();
    map.needsUpdate=true;
    const [,,full,h,tone]=build[id];
    const radius=(id===10?.056:.049)*Math.sqrt(full);
    // Flare into the trapezius and taper just below the jaw.
    const rows=[[id===10?1.15:1.56,-.109],[id===10?1.18:1.36,-.086],[1.15,-.065],[1.015,-.042],[.98,-.02],[1.012,.003],[1.044,.022],[.91,.048]];
    const geo=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(radius*r,y)),40);
    const points=geo.attributes.position,colors=[];
    for(let i=0;i<points.count;i++){
      const y=points.getY(i),x=points.getX(i);
      points.setZ(i,points.getZ(i)*1.01+.012+y*.22);
      const shade=.98-.26*T.MathUtils.smoothstep(y,-.047,.021)-.12*Math.abs(x)/radius;
      if(id===10)points.setZ(i,points.getZ(i)-.007);
      colors.push(shade,shade,shade);
    }
    geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const neck=new T.Mesh(geo,new T.MeshLambertMaterial({color:tone,emissive:new T.Color(tone).multiplyScalar(.405),vertexColors:true}));
    neck.receiveShadow=true;
    if(late!==5)bone.add(neck);
    // A camera-facing portrait would cast a paper-thin shadow. A skull locked
    // to the neck gives the collar and shoulders a stable silhouette instead.
    const shadow=new T.Mesh(skullVolume,occluder);
    shadow.scale.set(h*.36,h*.445,h*.426);
    shadow.position.set(0,h*.34,.002);shadow.castShadow=true;
    bone.add(shadow);
    const collar=new T.Mesh(new T.LatheGeometry([[1.04,-.109],[1.31,-.078],[1.3,-.066],[1.23,-.054],[1.19,-.051],[1.11,-.052],[1.05,-.058]].map(([r,y])=>new T.Vector2(radius*r,y)),48),
      new T.MeshPhongMaterial({color:[0x929eb3,0x383639,0x28322f,0x893e33,0x591226,0x241e1c][late]??0xb5aea2,emissive:late>=0?0x090706:0x2c2721,side:T.DoubleSide,shininess:4}));
    const rim=collar.geometry.attributes.position;
    for(let i=0;i<rim.count;i++){
      const x=rim.getX(i),z=rim.getZ(i);
      rim.setY(i,rim.getY(i)-Math.max(0,z)*.33+Math.sin(i*.61)*.0006)
    }
    collar.geometry.computeVertexNormals();
    if(id===10){
      collar.material.color.setHex(0x142238);collar.material.emissive.setHex(0x060911);
      collar.scale.y=1.44;collar.position.y=.051
    }
    collar.scale.z=1.10;collar.position.z=.001;if(late!==0&&late!==5)bone.add(collar);
    const mat=new T.MeshPhongMaterial({map,transparent:true,alphaTest:.27,emissiveMap:map,
      emissive:0x747170,color:0xbababa,specular:0x080707,shininess:22});
    const expression=new T.Vector4(0,0,0,0),eyes=new T.Vector4(),lips=new T.Vector4();
    bone.userData.expression=expression;
    const gaze=bone.userData.gaze=new T.Vector3();
    bone.userData.performance=new T.Vector4();
    // Displace cheeks, lips and brows on a subdivided facial surface. Both
    // the albedo and emissive layers follow the same vertices.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.reaction={value:expression};
      shader.uniforms.eyes={value:eyes};
      shader.uniforms.lips={value:lips};
      shader.uniforms.eyeMotion={value:gaze};
      shader.vertexShader='uniform vec4 reaction,eyes,lips;uniform vec3 eyeMotion;varying float edge;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        edge=uv.y;transformed.x*=.81+.19*smoothstep(.0,.15,uv.y);
        transformed.z-=.097*(1.-smoothstep(.024,.19,edge));
        if(lips.w>0.){
          vec2 pt=vec2(uv.x,1.-uv.y);
          vec2 q=(pt-lips.xy)/lips.z;
          float halfEye=mix(eyes.x,eyes.y,step((eyes.x+eyes.y)*.5,pt.x));
          float side=sign(halfEye-(eyes.x+eyes.y)*.5);
          vec2 e=(pt-vec2(halfEye,eyes.z))/lips.z;
          float brow=exp(-pow(abs((e.y+.29)*5.6),2.)-pow(abs(e.x*3.),2.));
          float lid=exp(-e.y*e.y*61.-e.x*e.x*11.);
          float corner=exp(-pow(abs((abs(q.x)-.405)*3.55),2.)-q.y*q.y*14.);
          float cheek=exp(-pow(abs((abs(q.x)-.51)*3.2),2.)-pow(abs((q.y+.36)*3.6),2.));
          float smile=reaction.x+reaction.w*sign(q.x)*.31;
          float lift=(.112*corner+.042*cheek)*smile;
          lift+=brow*(reaction.y*.118+side*reaction.w*.066-reaction.z*(.058-.322*side*e.x));
          float squint=.32*max(reaction.x,0.)+.19*reaction.z-.18*reaction.y;
          float closeLid=eyeMotion.z*(1.-smoothstep(.105,.236,abs(e.x)));
          lift+=mix(lid*e.y*squint,(e.y-.028)*(1.-smoothstep(.078,.175,abs(e.y))),closeLid);
          float iris=exp(-e.x*e.x*75.-e.y*e.y*180.)*(1.-closeLid);
          transformed.xy+=lips.z*iris*eyeMotion.xy;
          transformed.y+=lift*lips.z;
          transformed.x+=(q.x*corner*.103*max(0.,smile)-brow*side*reaction.z*.045)*lips.z;
          float nose=exp(-q.x*q.x*22.-pow(abs(q.y+.43)*3.6,2.));
          transformed.z+=lips.z*(.065*cheek*smile+.041*brow*reaction.z+.12*nose-.023*lid);
          vNormal=normalize(vNormal+normalMatrix*vec3(1.25*q.x*nose,-.83*(q.y+.43)*nose,0.));
        }`);
      shader.fragmentShader='varying float edge;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\nif(edge<.048)discard; diffuseColor.a=smoothstep(.05,.162,edge)*smoothstep(.27,.73,diffuseColor.a);');
    };
    const plane=new T.Mesh(portraitSurface,mat);
    plane.receiveShadow=true;
    bone.add(plane);
    plane.frustumCulled=false;
    // Keep the title camera's portrait and original neck intact. Build the
    // walk model only when this person enters a first-person frame.
    const collarBase=collar.position.clone(),shoulderFrame=new T.Quaternion();
    let solid;
    bone.userData.updateHead=enabled=>{
      if(!enabled&&!solid)return;
      if(!solid){
        solid=makeWalkHead(sheets[sheet],frames[id],landmarks[id],id,h,radius,bone.userData,shoulderFrame,late===5);
        bone.add(solid)
      }
      solid.visible=enabled;plane.visible=neck.visible=!enabled;
      collar.position.copy(collarBase);
      if(enabled){
        collar.quaternion.copy(bone.quaternion).invert();
        collar.position.applyQuaternion(collar.quaternion);
        solid.rotation.z=bone.userData.tilt||0;
        shoulderFrame.copy(solid.quaternion).invert().multiply(collar.quaternion);
        bone.userData.faceY=solid.localToWorld(pos.set(0,.41*h-.021,.071)).y
      }else collar.quaternion.identity()
    };
    
    const orientation=new T.Euler(),roll=new T.Quaternion();
    let last=-1;
    plane.onBeforeRender=(renderer,scene,camera)=>{
      // Work from the camera-to-actor ray, including off-centre perspective.
      pos.set(0,h*.5-.049,.006).applyMatrix4(bone.matrixWorld);
      bone.userData.faceY=pos.y;
      eye.setFromMatrixPosition(camera.matrixWorld).sub(pos);
      forward.set(0,0,1).transformDirection(bone.matrixWorld);
      const yaw=Math.atan2(eye.x,eye.z);
      const angle=Math.atan2(forward.x,forward.z)-yaw;
      const sector=angle*4/Math.PI;
      // Resist view changes caused by shoulder sway, and let the card turn
      // slightly with the skull within each captured direction.
      if(last<0||Math.abs(T.MathUtils.euclideanModulo(sector-last+4,8)-4)>.64)
        last=T.MathUtils.euclideanModulo(Math.round(sector),8);
      const col=Math.min(last,8-last),flip=last>4;
      const left=cols[col]+2,right=cols[col+1]-2;
      const height=bottom-top;
      const W=map.image.width,H=map.image.height;
      map.offset.set((flip?right:left)/W,1-bottom/H);
      map.repeat.set((flip?-1:1)*(right-left)/W,height/H);
      const unit=bone.matrixWorld.getMaxScaleOnAxis()*(h+.007)/height;
      scale.set((right-left)*unit,height*unit,height*unit);
      if(col<2){
        const [a,b,y,m,n]=landmarks[id][col],u=x=>(flip?right-x:x-left)/(right-left);
        eyes.set(u(flip?b:a),u(flip?a:b),(y-top)/height,0);
        lips.set(u(m),(n-top)/height,(n-y)/height,1)
      }else lips.w=0;
      const d=eye.length();
      const pitch=Math.atan2(eye.y,Math.hypot(eye.x,eye.z));
      rotation.setFromEuler(orientation.set(-pitch,yaw+.34*(T.MathUtils.euclideanModulo(sector-last+4,8)-4),0,'YXZ'));
      // Keep the image in front of the neck without enlarging it at close range.
      const pivot=((left+right)*.5-anchors[col])*unit*(flip?-1:1);
      pos.x+=Math.cos(yaw)*pivot;
      pos.z-=Math.sin(yaw)*pivot;
      const shift=Math.min(id===10?.096:.083,d*.22);
      pos.addScaledVector(eye,shift/Math.max(.0001,d));
      scale.multiplyScalar(1-shift/Math.max(.0001,d));
      if(bone.userData.tilt)rotation.multiply(roll.setFromEuler(orientation.set(0,0,bone.userData.tilt)));
      plane.matrixWorld.compose(pos,rotation,scale)
    }
  }
  function gripHands(root){
    const skin=new T.MeshPhongMaterial({color:0xa97258,specular:0x201c18,shininess:18,emissive:0x1f110d});
    const rib=new T.MeshPhongMaterial({color:0x656454,shininess:9,emissive:0x111009});
    const sphere=new T.SphereGeometry(1,24,16);
    for(const s of [-1,1]){
      const hand=new T.Group();root.add(hand);hand.position.set(.181*s,1.07,.537);
      function pad(x,y,z,a,b,c,material=skin){
        const m=new T.Mesh(sphere,material);hand.add(m);m.scale.set(a,b,c);m.position.set(x,y,z);return m
      }
      pad(0,.036,-.07,.034,.023,.058).rotation.x=.09;

      pad(0,.033,-.031,.043,.024,.058).rotation.x=.09;
      const section=[[.037,-.058],[.042,-.041],[.047,-.033],[.049,-.014],[.047,-.011],[.048,-.006],[.044,.022],[.045,.024],[.044,.029],[.033,.03]];
      const cuff=new T.Mesh(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),48),rib);
      cuff.rotation.x=Math.PI/2+.35;cuff.position.set(.003*s,.049,-.111);hand.add(cuff);
      function digit(points,r){
        const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(s*x,y,z)));
        const tube=new T.Mesh(new T.TubeGeometry(path,24,r,12,false),skin);hand.add(tube);
        const [x,y,z]=points.at(-1);pad(s*x,y,z,r,r,r)
      }
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.0195,r=.0103-.00055*i;
        digit([[x,.032,-.032],[x,.039,.001],[x,.027,.023],[x,.003,.035],
          [x,-.019,.028],[x,-.031,.002+i*.005]],r)
      }
      digit([[-.022,.027,-.056],[-.041,.014,-.036],[-.044,-.011,-.025],[-.032,-.024,-.014]],.014)
    }
  }

  // The body scans merge the fingers. Replace the scan below each cuff with
  // a tapered palm and five articulated curves, sharing geometry across actors.
  const handShapes=new Map(),skinMats=new Map(),ribMats=new Map();
  function handGeometry(side,pinch){
    const key=side+':'+pinch;
    if(handShapes.has(key))return handShapes.get(key);
    const geo=new T.BufferGeometry(),color=[],tri=[],poses=[[],[]];
    const sides=12;
    for(let flex=0;flex<=1;flex++){
      const xyz=poses[flex];
      // Cross sections normal to the centre line. Darken the folds between digits.
      function section(rows){
        rows.forEach(([x,y,z,rx,rz,tint],j)=>{
          const a=rows[Math.max(0,j-1)],b=rows[Math.min(j+1,rows.length-1)];
          const tangent=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
          const u=V(0,0,1).cross(tangent).normalize(),v=tangent.clone().cross(u);
          const start=xyz.length/3;
          for(let i=0;i<sides;i++){
            const angle=i*2*Math.PI/sides;
            const p=V(x,y,z).addScaledVector(u,rx*Math.cos(angle)).addScaledVector(v,rz*Math.sin(angle));
            xyz.push(side*p.x,p.y,p.z);
            if(flex)continue;
            const k=tint*(.95+.05*Math.cos(angle));
            color.push(k,k*.98,k*.955);
            if(!j)continue;
            const l=start+i,r=start+(i+1)%sides;
            if(side>0)tri.push(l-sides,r-sides,l,l,r-sides,r);
            else tri.push(l-sides,l,r-sides,l,r,r-sides);
          }
        })
      }
      section([[0,.029,0,.025,.032,.73],[0,0,0,.023,.031,.81],
        [0,-.022,0,.021,.03,.97],[0,-.046,.003,.022,.037,1],
        [-.002,-.066,.004,.019,.041,.96],[-.004,-.083,.003,.014,.038,.93],
        [-.007,-.091,.004,.007,.033,.78],[-.007,-.093,.004,.001,.026,.67]]);
      for(let f=0;f<4;f++){
        const z=.032-f*.0193,r=[.0102,.0104,.0097,.0085][f];
        const len=[.075,.082,.076,.061][f];
        const fold=pinch&&f<2?.12:.23+f*.12+flex*.93;
        let x=-.004,y=-.077+(f===3?.007:0);
        const rows=[];
        for(const [u,thick,shade,angle] of [[0,.94,.72,0],[.13,1.04,.92,.22],[.35,.96,1,.33],
          [.45,1,.93,.56],[.52,.91,.89,1.1],[.72,.86,.99,1.19],[.78,.88,.91,1.38],
          [.91,.82,1,1.6],[.97,.63,.99,1.63],[1,.09,.93,1.63]]){
          const delta=len*u-(rows.at(-1)?.[6]||0);
          x-=Math.sin(fold*angle)*delta;y-=Math.cos(fold*angle)*delta;
          rows.push([x,y,z+(1.5-f)*u*(pinch?.0002:.0014),r*thick,r*thick*.93,shade,len*u])
        }
        section(rows)
      }
      const close=flex*.014;
      section([[0,-.024,.015,.014,.015,.84],[-.008,-.041,.028,.016,.015,.9],
        [-.021,-.058,.036,.014,.013,.98],[-.03,-.074,.038-close,.012,.011,.92],
        [-.034,-.088,.036-close,.011,.01,1],[-.034,-.099,.032-close,.009,.009,.98],
        [-.033,-.104,.03-close,.001,.001,.92]]);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(poses[0],3));
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
    geo.morphAttributes.position=[new T.Float32BufferAttribute(poses[1],3)];
    geo.setIndex(tri);geo.computeVertexNormals();handShapes.set(key,geo);return geo
  }
  function fitHand(bone,side,denim,id,late){
    const wrist=new T.Group(),pinch=late<0&&id>=8&&id<10&&side>0;
    const offset=denim?V(side*(side>0?.051:.061),-.172,-.013):V(side*.077,-.172,side>0?.065:.025);
    wrist.position.copy(offset);bone.add(wrist);
    wrist.quaternion.setFromUnitVectors(V(0,-1,0),offset.clone().normalize());
    const tone=new T.Color(build[id][4]);
    if(!skinMats.has(id)){
      skinMats.set(id,new T.MeshPhongMaterial({color:tone,vertexColors:true,specular:0x191211,
        shininess:14,emissive:tone.clone().multiplyScalar(.18)}));
      ribMats.set(id,new T.MeshPhongMaterial({color:[0x514e41,0x405675,0x2e3745,0x743d36,0x365752,0x474638,0x17473a,0x1a5b51,0x272929,0x343a44,0x112336][id],shininess:5}))
    }
    const hand=new T.Mesh(handGeometry(side,pinch),skinMats.get(id));wrist.add(hand);
    if(id===10){
      const seam=new T.Mesh(new T.SphereGeometry(.029,20,12),new T.MeshPhongMaterial({color:tone,emissive:tone.clone().multiplyScalar(.14)}));
      wrist.add(seam);
      const lining=new T.Mesh(new T.CylinderGeometry(.041,.037,.044,28),ribMats.get(id));
      lining.position.y=.019;wrist.add(lining)
    }
    const cuff=new T.Mesh(cuffShape,ribMats.get(id));if(late<0)wrist.add(cuff);
    cuff.scale.set(denim?1.06:1,1,1.07);
    hand.scale.setScalar(denim?.925:1);
    hand.rotation.z=-side*.07;
    return hand
  }
  const cuffShape=new T.LatheGeometry([[.023,-.012],[.036,-.012],[.04,-.009],[.041,-.004],[.039,0],
    [.043,.004],[.045,.025],[.046,.031],[.041,.034],[.034,.04]].map(a=>new T.Vector2(...a)),32);

  // Decode the two body textures once, before a walker first comes into view.
  const loaded=new Map(),load=src=>{
    if(!loaded.has(src)){
      const map=loader.load(src);map.anisotropy=4;
      loaded.set(src,map)
    }
    return loaded.get(src)
  };
  // A shared mipmapped weave keeps the fine fibres from flickering at a distance.
  // Sample in the unposed garment so it bends with the elbow and never swims.
  const weave=(()=>{
    const size=128,bytes=new Uint8Array(size*size*4);
    let seed=7821;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      seed=Math.imul(seed,1664525)+1013904223>>>0;
      const fibre=(x+y*2)%8,thread=(x*2-y+size)%4;
      const value=128+39*Math.cos(fibre*Math.PI/4)+17*Math.cos(thread*Math.PI/2)+64*(seed/4294967296-.5);
      const i=(y*size+x)*4;
      bytes[i]=bytes[i+1]=bytes[i+2]=value;bytes[i+3]=255
    }
    const t=new T.DataTexture(bytes,size,size);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;
    return t
  })();
  const closeCloth={value:false};
  function fabricFinish(shader,coverage){
    shader.uniforms.clothGrain={value:weave};
    shader.uniforms.closeCloth=closeCloth;
    shader.vertexShader='uniform bool closeCloth;varying vec3 garment;varying float vBend;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngarment=position;').replace('#include <skinning_vertex>',`
      // Tuck the original scan under the ribbed neckline. The separate neck
      // turns with the head while the shoulders follow the spine.
      if(closeCloth){
        float tuck=smoothstep(1.444,1.488,garment.y)*(1.-smoothstep(.068,.114,length(garment.xz)));
        transformed.xz*=1.-.56*tuck;
        transformed.y-=.012*tuck;
      }
      #include <skinning_vertex>
      vBend=min(1.,length(transformed-position)*3.3);`);
    shader.fragmentShader='uniform sampler2D clothGrain;uniform bool closeCloth;varying vec3 garment;varying float vBend;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 threadUV=vec2(garment.x+garment.z*.72,garment.y+garment.z*.36);
      float fibres=texture2D(clothGrain,threadUV*12.).r-.5;
      float coverage=${coverage};
      float neckShade=exp(-dot(garment.xz,garment.xz)*83.)*smoothstep(1.32,1.47,garment.y);
      float underHem=exp(-pow(abs(garment.y-.903)*49.,2.))*(1.-smoothstep(.14,.24,abs(garment.x)));
      diffuseColor.rgb*=1.+coverage*(fibres*.38-.22*neckShade-.15*underHem);
      if(closeCloth){
        // Folds compress as a sleeve swings or a knee bends. Garment-space
        // coordinates keep the weave attached to the seam throughout.
        float sleeve=smoothstep(.18,.28,abs(garment.x));
        float elbow=exp(-pow(abs(garment.y-1.115)*11.,2.))*sleeve;
        float knee=exp(-pow(abs(garment.y-.47)*9.,2.));
        float crease=(elbow+knee)*(.38+.62*vBend);
        float line=garment.y*128.+sin(garment.z*25.)*2.8+abs(garment.x)*31.+vBend*1.55;
        float seam=exp(-pow(abs(garment.y-.961+.039*sin(garment.x*12.))*94.,2.))*(1.-sleeve);
        float cavity=exp(-pow(abs(abs(garment.x)-.181)*24.,2.)-pow(abs(garment.y-1.24)*10.,2.));
        diffuseColor.rgb*=1.+coverage*(.105*crease*(sin(line)-.5*cos(2.*line))-.18*seam-.27*cavity-.12*neckShade);
      }
    `).replace('#include <output_fragment>',`
      // Brushed fibres catch a faint broad highlight at grazing angles.
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=coverage*grazing*grazing*(.035*diffuseColor.rgb+.022*reflectedLight.directDiffuse);
      if(closeCloth){
        float fuzz=coverage*grazing*grazing*(.4+.6*max(0.,normal.y));
        outgoingLight+=fuzz*(vec3(.057,.065,.076)+diffuseColor.rgb*.16);
      }
      #include <output_fragment>
    `)
  }
  const wardrobe={};
  for(const name of ['shopper','denim']){
    const data=storeCast[name],map=load(data.texture);
    map.flipY=false;
    wardrobe[name]={map,front:load(data.front)}
  }
  // Fit the bare parts of the limbs inside the original jacket and jean silhouette.
  const shirts=load(storeCast.late),backs=load(storeCast.lateBack),partyMats=new Map();
  function tailor(shape,look,base){
    const arm=new Float32Array(base.count);
    const p=shape.attributes.position,s=T.MathUtils.smoothstep;
    const sleeve=look===0?1.127:1.204;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.sign(x);
      arm[i]=y>.95&&Math.abs(base.getX(i))>.211+.42*(1.19-y)?1:0;
      if(arm[i]&&y<sleeve+.012){
        const t=(y-.97)/.172,dx=side*(.396-.077*t),dz=.009+(side>0?.065:.025)*(1-t);
        const f=(.69-.085*t)*(1-s(y,sleeve-.013,sleeve+.012));
        const r=Math.hypot(x-dx,z-dz)||1;
        const m=1+f*((.027+.014*Math.sin(t*1.69))/r-1);
        p.setXYZ(i,dx+(x-dx)*m,y,dz+(z-dz)*m)
      }else if((look===1||look===3)&&y>.106&&y<.545){
        const dx=side*.14,dz=.019;
        const r=Math.hypot(x-dx,z-dz)||1;
        const m=1+s(y,.106,.149)*(1-s(y,.511,.545))*(.86*((.036+.022*Math.exp(-((y-.32)**2)/.012))/r-1));
        p.setXYZ(i,dx+(x-dx)*m,y,dz+(z-dz)*m)
      }
    }
    shape.setAttribute('sleeve',new T.BufferAttribute(arm,1));
  }
  const knit=load(storeCast.evening);
  // Unpadded silhouettes in bone bind space. Interpolate section profiles
  // independently so wrists, knee creases and boot soles stay on the rig.
  function eveningBody(look){
    const pos=[],ids=[],weights=[],indices=[],arms=[],geo=new T.BufferGeometry();
    const s=T.MathUtils.smoothstep;
    function loft(rows,kind,side=1){
      const start=pos.length/3,N=40,steps=(rows.length-1)*3;
      for(let j=0;j<=steps;j++){
        const k=Math.min(rows.length-2,Math.floor(j/3)),t=j/3-k;
        const [y,cx,cz,rx,rz]=rows[k].map((b,i)=>{
          const a=rows[Math.max(0,k-1)][i],c=rows[k+1][i],d=rows[Math.min(rows.length-1,k+2)][i];
          return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        });
        const arm=kind==='arm',base=side>0?3:8;
        let bone=0,w=s(y,.93,1.16);
        if(kind==="top"&&y>1.46){bone=1;w=s(y,1.46,1.535)}
        if(arm){bone=base+3;w=1-s(y,1.093,1.193)}
        if(kind==='leg'){bone=base;w=1-s(y,.408,.513);if(y<.18){bone++;w=1-s(y,.073,.153)}}
        for(let i=0;i<N;i++){
          const a=2*Math.PI*i/N,u=Math.sin(a),v=Math.cos(a);
          let x=cx*side+rx*u,z=cz+rz*v;
          if(kind==='top'){
            const chest=Math.exp(-((y-1.296)**2)/.0052);
            z+=Math.max(0,v)*chest*(.019+.009*Math.exp(-((Math.abs(x)-.068)**2)/.0016));
            x*=look===4?1.035:.986;
          }
          pos.push(x,y,z);arms.push(arm?1:0);
          ids.push(bone,bone+1,0,0);weights.push(1-w,w,0,0);
          if(j<steps&&(kind!=='leg'||y<(look===4?.324:.724))){
            const f=start+j*N+i,b=start+j*N+(i+1)%N;
            indices.push(f,b,f+N,b,b+N,f+N)
          }
        }
      }
    }
    loft([[.964,0,-.009,.112,.065],[.999,0,-.012,.122,.081],[1.029,0,-.01,.132,.091],
      [1.097,0,-.008,.121,.084],[1.17,0,-.009,.132,.093],[1.237,0,-.009,.146,.105],
      [1.306,0,-.012,.155,.109],[1.357,0,-.014,.16,.093],[1.392,0,-.015,.178,.083],
      [1.418,0,-.014,.185,.075],[1.443,0,-.012,.147,.066],[1.463,0,-.012,.086,.058],
      [1.483,0,-.012,.053,.052],
      ...(look===5?[[1.506,0,-.009,.048,.049],[1.541,0,.001,.046,.044],[1.563,0,.002,.039,.04]]:[[1.481,0,-.012,.032,.031]])],'top');
    for(const side of [1,-1]){
      const wrist=side>0?.401:.411;
      loft([[.952,wrist,-.004,.029,.029],[.969,wrist,-.004,.032,.032],[.993,wrist-.006,-.003,.031,.03],
        [1.066,.377,.003,.042,.041],[1.141,.35,.009,.04,.041],[1.21,.306,.003,.046,.045],
        [1.31,.246,-.003,.051,.052],[1.367,.208,-.009,.056,.058],
        [1.394,.172,-.011,.053,.053],[1.415,.155,-.012,.043,.043],[1.429,.143,-.012,.008,.01]],'arm',side);
      loft([[.002,.14,.054,.001,.003],[.004,.14,.052,.046,.122],[.024,.14,.052,.049,.125],
        [.049,.14,.049,.048,.119],[.071,.14,.02,.042,.083],[.104,.14,0,.038,.05],
        [.154,.139,-.004,.035,.04],[.214,.137,-.007,.041,.045],[.277,.136,-.011,.051,.053],
        [.329,.134,-.008,.053,.058],[.399,.132,.009,.044,.047],[.456,.13,.022,.046,.051],
        [.515,.126,.017,.05,.059],[.61,.116,.012,.063,.074],[.723,.107,0,.074,.089],
        [.806,.1,-.009,.077,.094],[.884,.092,-.011,.072,.088],[.923,.088,0,.04,.055]],'leg',side);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geo.setAttribute('sleeve',new T.Float32BufferAttribute(arms,1));
    geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  function eveningMaterial(look){
    if(partyMats.has(look))return partyMats.get(look);
    const m=new T.MeshPhongMaterial({side:T.DoubleSide,specular:0x171318,shininess:14});
    m.customProgramCacheKey=()=>'evening'+look;
    m.onBeforeCompile=shader=>{
      shader.uniforms.knit={value:knit};
      shader.vertexShader='attribute float sleeve;varying vec4 clothPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPoint=vec4(position,sleeve);');
      shader.fragmentShader='varying vec4 clothPoint;uniform sampler2D knit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        float x=clothPoint.x,y=clothPoint.y,z=clothPoint.z;
        float v=clamp((1.48-y)*1.28+.142,.135,.779);
        float u=clamp(x*1.13,-.167,.167);
        if(clothPoint.w>.5){
          v=clamp((1.48-y)*1.36+.134,.165,.815);
          u=sign(x)*(.178+.312*v+clamp((abs(x)-(.405-.53*(y-.974)))*.28,-.018,.018));
        }
        vec3 front=texture2D(knit,vec2(.25+.5*u,1.-.5*v)).rgb;
        vec3 back=texture2D(knit,vec2(.25-.5*u,.5-.5*v)).rgb;
        vec3 yarn=mix(back,front,smoothstep(-.076,.02,z));
        yarn=mix(yarn,vec3(.37,.067,.127),smoothstep(.28,.50,yarn.g));
        diffuseColor.rgb=${look===4?'yarn':'vec3(.104,.094,.123)*(.9+.055*cos(y*118.))'};
        float neckline=closeCloth?1.471-1.28*abs(x)*abs(x):1.451;
        if(${look===5?'true':'false'} && clothPoint.w<.5 && (y>neckline || (y>1.366+10.6*x*x && z>-.012))){
          diffuseColor.rgb=vec3(.833,.62,.488)*(1.03+.105*smoothstep(1.38,1.46,y)-.17*smoothstep(1.48,1.53,y));
          if(closeCloth){
            // Match the light under the jaw, carrying it out along both
            // clavicles so the bare neckline meets the turning neck.
            float shadow=1.-smoothstep(.032,.112,length(vec2(x,z-.004)));
            float ridge=(y-1.447+.28*abs(x))/.013;
            float clavicle=exp(-ridge*ridge)*smoothstep(.024,.056,z);
            diffuseColor.rgb*=vec3(.77,.795,.784)*(.96-.17*shadow+.09*clavicle);
          }
          float chain=abs(y-(1.408+6.8*x*x));
          if(z>.034 && y<1.461 && chain<.0022)diffuseColor.rgb=vec3(.89,.723,.438);
        }
        if(y<.94 && clothPoint.w<.5){
          diffuseColor.rgb=${look===4?'vec3(.105,.085,.074)':'vec3(.52,.37,.31)*(.91+.06*sin(y*26.))'};
          if(y<${look===4?'.194':'.286'})diffuseColor.rgb=vec3(.087,.075,.074)*(.93+.07*sin(y*154.));
        }
      `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.21;');
      fabricFinish(shader,look===4?'1.':'1.-smoothstep(1.34,1.39,clothPoint.y)');
    };
    partyMats.set(look,m);return m;
  }
  // Sweep cloth rings around the moving legs in pelvis space. When seated,
  // the long skirt follows the thighs and then drops over the knees.
  function makeSkirt(bones,look){
    const long=look===4,N=80,M=long?24:14,geo=new T.BufferGeometry(),idx=[],colors=[];
    const p=new T.BufferAttribute(new Float32Array((M+1)*N*3),3);
    const fabric=new T.Color(long?0x756357:0x1a181f);
    for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
      const a=j*N+i,b=j*N+(i+1)%N;
      if(j<M)idx.push(a,a+N,b,b,a+N,b+N);
      const shade=(j===M||j===1?.76:1)*(long?.94+.055*Math.cos(i*Math.PI*.4):1);
      colors.push(fabric.r*shade,fabric.g*shade,fabric.b*shade);
    }
    geo.setIndex(idx);geo.setAttribute('position',p);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:long?5:14,
      specular:long?0x0c0907:0x171318,emissive:fabric.clone().multiplyScalar(.2)});
    const skirt=new T.Mesh(geo,m);skirt.frustumCulled=false;bones[0].add(skirt);
    const s=T.MathUtils.smoothstep;
    return (seated,phase,w)=>{
      const joints=[4,5,9,10].map(i=>bones[0].worldToLocal(bones[i].getWorldPosition(V())));
      for(let j=0;j<=M;j++){
        const t=j/M,d=t*(long?.832:.357)-.116,h=s(d,-.116,.038);
        const leg=k=>joints[k].z*Math.min(1,Math.max(0,d/.46))+
          (joints[k+1].z-joints[k].z)*Math.max(0,(d-.46)/.35);
        const l=leg(0),r=leg(2);
        for(let i=0;i<N;i++){
          const angle=i*Math.PI*2/N,side=Math.sin(angle),face=Math.cos(angle);
          const ripple=(long?.015:.003)*t*Math.cos(angle*(long?16:8)+w*Math.sin(phase)*t);
          const width=.139+.048*h+(long?.079:.014)*t*t+ripple;
          let y=-d,z=-.012+(.098+.035*h+ripple)*face;
          if(seated){
            const bend=s(d,-.115,.072),drop=Math.max(0,d-.47);
            const wrap=Math.sign(face)*Math.pow(Math.abs(face),.54);
            const knee=s(drop,0,.14);
            z=z*(1-bend)+(.054+Math.min(.47,Math.max(0,d))+.104*wrap*knee)*bend;
            y=y*(1-bend)+bend*(-.028-drop+.131*wrap*(1-knee)-.07*d);
          }else{
            z+=(l+r)*.5+.5*(l-r)*side+face*(Math.abs(l-r)*.34+.018*t);
            y+=.014*w*t*Math.sin(phase+angle);
          }
          p.setXYZ(j*N+i,width*side,y,z);
        }
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    };
  }
  function partyMaterial(look,id,map){
    if(partyMats.has(look))return partyMats.get(look);
    const m=new T.MeshPhongMaterial({map,side:T.DoubleSide,specular:0x0d0c0b,shininess:7});
    m.customProgramCacheKey=()=>'nightOut';
    m.onBeforeCompile=shader=>{
      shader.uniforms.shirts={value:shirts};shader.uniforms.backs={value:backs};
      shader.uniforms.look={value:look};
      shader.uniforms.skinTone={value:new T.Color(build[id][4])};
      shader.vertexShader='attribute float sleeve;varying float limb;varying vec3 restPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrestPoint=position;limb=sleeve;');
      shader.fragmentShader='uniform sampler2D backs;varying float limb;varying vec3 restPoint;uniform sampler2D shirts;uniform float look;uniform vec3 skinTone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float y=restPoint.y,x=abs(restPoint.x),z=restPoint.z;
        bool shorts=look==1.||look==3.;
        bool arm=limb>.5;
        if(arm && y<(look==0.?1.127:1.204)){
          diffuseColor.rgb=skinTone*(.95+.045*sin(y*36.));
        }else if(y>.902+.08*x){
          // Project in bind space so the fabric follows every bone.
          vec2 offset=vec2(mod(look,2.),floor(look/2.))*.5;
          float v=clamp((1.49-y)*1.48+.092,.106,.944);
          float u=restPoint.x*(look==0.?1.17:1.42);
          float panel=look==0.?.207:.265;
          u=clamp(u,-panel,panel);
          if(arm){
            float outer=.21+v*.45;
            u=sign(u)*min(x*1.19,min(.406,outer));
            v=min(v,.448);
          }
          // Sample uninterrupted side fabric for the back, keeping prints on the chest.
          float back=1.-smoothstep(-.034,.034,z);
          
          vec2 uv=vec2(.5+u,v);
          vec2 rear=vec2(.5-u,v);
          vec3 cloth=texture2D(shirts,vec2(0.,1.)+(offset+uv*.5)*vec2(1.,-1.)).rgb;
          vec3 plain=texture2D(backs,vec2(0.,1.)+(offset+rear*.5)*vec2(1.,-1.)).rgb;
          diffuseColor.rgb=mix(cloth,plain,back);
          if(look==0.&&z>0.&&y>1.343+abs(restPoint.x)*2.54)diffuseColor.rgb=skinTone*.84;
          diffuseColor.rgb*=.82+.18*smoothstep(.908,.94,y);
        }else if(shorts&&y<.534&&y>.142){
          diffuseColor.rgb=y<(look==1.?.216:.165)?vec3(.72,.69,.62):skinTone*.91;
        }else if(look==1.&&y>.525){
          diffuseColor.rgb=vec3(.65,.54,.397)*(.55+diffuseColor.r*2.);
        }else if(look==0.)diffuseColor.rgb*=y>.12?vec3(.54,.57,.64):vec3(.28,.23,.21);
        else if(look==3.&&y<.136)diffuseColor.rgb=mix(vec3(.56,.515,.44),diffuseColor.rgb,.5);
      `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.18;');
      fabricFinish(shader,'(arm && y<1.204 || shorts && y<.534) ? 0. : 1.');
    };
    partyMats.set(look,m);return m
  }
  // Refit normals after changing the shape of a shoulder, waist or sleeve.
  // The reconstructed mesh duplicates vertices at its texture island edges.
  function garmentNormals(geo,seams){
    geo.computeVertexNormals();
    const normal=geo.attributes.normal,tmp=V(),sum=V();
    for(const group of seams){
      sum.set(0,0,0);
      for(const i of group)sum.add(tmp.fromBufferAttribute(normal,i));
      sum.normalize();
      for(const i of group)normal.setXYZ(i,sum.x,sum.y,sum.z)
    }
  }
  function asset(name,owner){
    const variant=owner?'stroller':name;
    if(cache.has(variant))return cache.get(variant);
    const data=storeCast[name],denim=name==='denim';
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(decode(data.position,Float32Array),3));
    geo.setAttribute('uv',new T.BufferAttribute(decode(data.uv,Float32Array),2));
    geo.setIndex(new T.BufferAttribute(decode(data.index,Uint32Array),1));
    if(denim)geo.rotateY(-Math.PI/2);
    geo.computeBoundingBox();
    const scale=1.8/geo.boundingBox.max.y;
    geo.scale(scale,scale,scale);
    const p=geo.attributes.position,n=p.count,ids=new Uint16Array(n*4),weights=new Float32Array(n*4);
    const smooth=T.MathUtils.smoothstep;
    {
      // Trim reconstructed head and (for the fixed grip) hands at the cuffs.
      const keep=[],index=geo.index.array;
      for(let j=0;j<index.length;j+=3){
        const a=index[j],b=index[j+1],c=index[j+2];
        const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
        const x=Math.abs(p.getX(a)+p.getX(b)+p.getX(c))/3;
        if(y>(useViews?1.495:denim?1.521:1.558)||y<(owner?.977:.976)&&x>.283)continue;
        keep.push(a,b,c)
      }
      geo.setIndex(keep);
      for(let i=0;i<n;i++){
        const y=p.getY(i),t=denim?smooth(y,1.469,1.521):smooth(y,1.501,1.558);
        if(useViews&&y>1.437){
          const q=smooth(y,1.437,1.498);
          const radius=Math.hypot(p.getX(i),p.getZ(i))||1;
          const m=1-q+q*Math.min(1,.042/radius);
          p.setXYZ(i,p.getX(i)*m,y,p.getZ(i)*m)
        }else if(t>0)p.setXYZ(i,p.getX(i)*(1-.4*t),y+(denim?.012:-.006)*t,p.getZ(i)*(1-.51*t)+(denim?.014:-.006)*t)
      }
    }
    for(let i=0;i<n;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i),side=p.getX(i)>0?3:8;
      const armLine=denim?.211+.59*(1.21-y):.213+.42*(1.19-y);
      const arm=smooth(y,.72,.79)*(1-smooth(y,1.41,1.535))*smooth(x,Math.max(.116,armLine-.035),Math.max(.182,armLine+.029));
      const leg=(1-smooth(y,.785,.966))*(1-arm);
      const head=smooth(y,1.47,1.57),spine=smooth(y,.85,1.24),knee=smooth(y,.37,.545);
      const ankle=1-smooth(y,.08,.175),elbow=smooth(y,1.055,1.225);
      const values=[[0,(1-arm-leg)*(1-spine)],[1,(1-arm-leg)*spine*(1-head)],[2,head*(1-arm-leg)],
        [side,leg*knee],[side+1,leg*(1-knee)*(1-ankle)],[side+2,leg*ankle],
        [side+3,arm*elbow],[side+4,arm*(1-elbow)]].sort((a,b)=>b[1]-a[1]);
      const sum=values.slice(0,4).reduce((total,e)=>total+e[1],0);
      for(let j=0;j<4;j++){ids[4*i+j]=values[j][0];weights[4*i+j]=values[j][1]/sum}
    }
    geo.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
    geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    const groups=new Map();
    for(let i=0;i<n;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i)
    }
    const seams=[...groups.values()].filter(group=>group.length>1);
    garmentNormals(geo,seams);
    const {map,front}=wardrobe[name];
    const mat=new T.MeshPhongMaterial({map,shininess:7,specular:0x111111,emissive:0x090909,side:T.DoubleSide});
    // Recover small fabric details on the front using the original reference.
    mat.onBeforeCompile=function(shader){
      shader.uniforms.dye={value:this.userData.dye};
      shader.uniforms.reference={value:front};
      shader.vertexShader='varying vec3 portrait;varying float jacket;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        jacket=smoothstep(.94,1.02,position.y)*(1.-smoothstep(1.49,1.535,position.y)*(1.-smoothstep(.064,.104,abs(position.x))));
        jacket*=mix(1.,smoothstep(.081,.124,abs(position.x)),smoothstep(.045,.115,position.z));
        float h=smoothstep(1.51,1.59,position.y);
        vec2 uvBody=vec2(position.x*${denim?'.81':'.876'}+.50,position.y*.545+.008);
        vec2 uvHead=vec2((position.x-${denim?'0.0':'.007'})*${denim?'.81':'1.00'}+.5,
           ${denim?'.99-(1.8-position.y)*.563':'.996-(1.8-position.y)*.656'});
        portrait=vec3(mix(uvBody,uvHead,h),mix(smoothstep(.06,.62,normal.z),
            smoothstep(${denim?'-.014,.044':'.048,.107'},position.z),h));
      `);
      shader.fragmentShader='varying vec3 portrait;varying float jacket;uniform vec3 dye;uniform sampler2D reference;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec4 cloth=texture2D(reference,portrait.xy);
        diffuseColor.rgb=mix(diffuseColor.rgb,cloth.rgb,portrait.z*smoothstep(.7,1.,cloth.a));
        float coverageJacket=jacket;
        if(closeCloth){
          float shirt=smoothstep(.031,.076,garment.z)*(1.-smoothstep(.041,.085,abs(garment.x)));
          coverageJacket*=1.-shirt;
        }
        diffuseColor.rgb*=mix(vec3(1.),dye,coverageJacket);
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*(.18+.16*smoothstep(.82,.90,portrait.y)*portrait.z);
      `);
      fabricFinish(shader,'smoothstep(.108,.162,garment.y)');
    };
    mat.customProgramCacheKey=()=>name;
    const outfits=[[1,1,1],[.46,.62,.83],[1.12,.62,.51],[.48,.51,.55],[.48,.8,.68],[.19,.89,.85]].map(rgb=>{
      const m=mat.clone();m.userData.dye=V(...rgb);
      m.onBeforeCompile=mat.onBeforeCompile;m.customProgramCacheKey=mat.customProgramCacheKey;
      return m
    });
    cache.set(variant,{geo,seams,outfits,head:portraitHead(front,denim)});return cache.get(variant)
  }
  const sample=(clip,t,i)=>{
    const u=(t%1)*clip.length,j=Math.floor(u);
    return V(...clip[j][i]).lerp(V(...clip[(j+1)%clip.length][i]),u-j)
  };
  // One continuous forearm, wrist and palm. UVs follow the dorsal tendons and
  // each phalanx instead of projecting the fingers onto the palm as they bend.
  let wristAsset;
  function escortHand(){
    if(wristAsset)return new T.Mesh(wristAsset.geo,wristAsset.mat);
    const geo=new T.BufferGeometry(),uv=[],colors=[],indices=[],states=[[],[]],N=32;
    const s=T.MathUtils.smoothstep;
    for(let flex=0;flex<2;flex++){
      const xyz=states[flex];
      const pose=new T.Quaternion().setFromEuler(new T.Euler(.245+.128*flex,.22+.055*flex,-.145));
      function ring(row,center,rx,ry,q,project){
        const first=xyz.length/3;
        for(let i=0;i<N;i++){
          const a=i*2*Math.PI/N,dx=Math.cos(a),dy=Math.sin(a);
          const [u,v,shade,bump=0]=project(dx,dy);
          const pt=V(dx*rx,dy*ry+bump,0).applyQuaternion(q).add(center);
          const turn=s(pt.z,20,102);
          const local=pt.clone().sub(V(0,0,48)).applyQuaternion(pose).add(V(0,0,48));
          pt.lerp(local,turn).multiplyScalar(.001);
          xyz.push(...pt.toArray());
          if(flex)continue;
          uv.push(u/1254,1-v/1254);
          colors.push(shade,shade,shade);
          if(row){
            const j=first+i,k=first+(i+1)%N;
            indices.push(j-N,k-N,j,j,k-N,k)
          }
        }
      }
      const straight=new T.Quaternion();
      // Axial station, lateral offset, height, half width, half depth, texture row.
      const arm=[[-168,0,0,51,45,1040],[-145,-1,0,50,44,944],[-115,-2,1,46,40,792],
        [-96,-3,1,43,36,692],[-70,-2,0,39,33,565],[-42,-1,0,36,30,434],
        [-27,0,0,33,27,352],[-8,0,0,32,26,255],[14,0,0,31,25,140],[27,0,0,31,24,76],
        [36,0,0,31,24,35],[42,0,0,31,23,18]];
      const palm=[[42,0,0,31,23,931],[52,0,0,32,22,888],[61,1,0,33,21,843],
        [75,2,0,36,20,787],[90,3,-1,39,20,716],[105,3,-1,42,20,642],[118,2,0,44,18,572],
        [129,2,0,43,16,517],[134,2,-1,41,14,490],[139,3,-3,39,10,466],[143,4,-5,34,2,448]];
      for(const rows of [arm,palm])rows.forEach(([z,x,y,r,d,pixel],j)=>{
        ring(j,V(x,y,z),r,d,straight,(a,b)=>{
          const upper=Math.max(0,b),fore=rows===arm;
          const vein=Math.pow(.5+.5*Math.cos(a*13+z*.021),5)*upper;
          const knuckle=Math.exp(-(((z-131)/10)**2));
          const ridge=Math.pow(.5+.5*Math.cos(a*13.1-3),3);
          const bump=fore?.65*vein:(1.05+2.8*knuckle)*ridge*upper;
          const shade=(.76+.24*upper)*(.56+.44*s(Math.abs(z),32,60))*(.7+.3*s(z,-121,-86));
          const u=fore?918-a*(z< -70?128:101):337-a*(z<65?104:137);
          return [u,pixel,shade,bump]
        })
      });
      const segments=[0,.1,.22,.34,.41,.46,.5,.55,.63,.7,.74,.78,.82,.9,.945,.979,1];
      for(let f=0;f<4;f++){
        const length=[79,85,79,67][f],radius=[10.4,10.6,9.95,9.15][f];
        const p=V([32,11,-10,-29][f],-1, f===3?120:126);
        const spread=[.062,.012,-.028,-.104][f];
        const q=new T.Quaternion();
        segments.forEach((t,j)=>{
          const angle=.087+.085*f+flex*(.31+f*.05)+(.225+flex*.62)*s(t,.36,.52)+(.12+.22*flex)*s(t,.69,.8);
          q.setFromEuler(new T.Euler(angle,spread,0));
          if(j)p.add(V(0,0,length*(t-segments[j-1])).applyQuaternion(q));
          const joint=Math.exp(-(((t-.45)/.061)**2))+.66*Math.exp(-(((t-.735)/.048)**2));
          const size=radius*(1.03-.231*t+.086*joint)*Math.sqrt(1-s(t,.9,1)*.998);
          ring(j,p,size,size*.925,q,(a,b)=>{
            const u=[236,327,404,479][f]+[26,7,-5,-13][f]*t-a*size*2.6;
            const v= [490,494,502,531][f]*(1-t)+[62,19,65,187][f]*t;
            return [u,v,(.75+.25*Math.max(0,b))*(.78+.22*s(t,.035,.23)),Math.max(0,b)*joint*.89]
          })
        })
      }
      const thumb=[[24,-5,74,14],[33,-6,84,16],[42,-8,97,15],[48,-9,108,13],
        [52,-10,119,12],[53,-12,128,11],[53,-15,138,10],[52,-17,144,8],[51,-19,148,3],[51,-19,149,.1]];
      thumb.forEach(([x,y,z,r],j)=>{
        const t=j/(thumb.length-1);
        ring(j,V(x-flex*5*t*t,y-12*flex*t,z),r,r*.94,new T.Quaternion().setFromEuler(new T.Euler(.18+flex*t*.45,.45-.63*t,0)),
          (a,b)=>[121+53*(1-t)**3-a*r*1.61,719-350*t,.79+.21*Math.max(0,b)])
      });
    }
    geo.setIndex(indices);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const normals=[];
    for(const xyz of states){
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.computeVertexNormals();
      normals.push(geo.attributes.normal.clone())
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(states[0],3));geo.setAttribute('normal',normals[0]);
    geo.morphAttributes.position=[new T.Float32BufferAttribute(states[1],3)];
    geo.morphAttributes.normal=[normals[1]];
    const map=load(storeCast.wrist);map.anisotropy=8;
    const mat=new T.MeshPhongMaterial({map,vertexColors:true,specular:0x16100e,shininess:19,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.31,.267,.254);')
    };
    wristAsset={geo,mat};
    return new T.Mesh(geo,mat)
  }
  function makeEscortRig(root,hands){
    const rig=new T.Group(),glove=new T.Group(),playerArm=new T.Group();
    root.add(rig);rig.add(glove,playerArm);rig.visible=false;
    const material=(color,glow,specular=0x222226)=>new T.MeshPhongMaterial({
      color,emissive:glow,specular,shininess:19,side:T.DoubleSide
    });
    const leather=material(0x25282a,0x080809,0x363536),rubber=material(0x17191d,0x050505);
    const piping=material(0x555554,0x121211),denim=material(0x364353,0x0a0d14);
    function grain(mat,amount){
      mat.customProgramCacheKey=()=>'grain'+amount;
      mat.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 clothPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothPos=position;');
        s.fragmentShader='varying vec3 clothPos;\n'+s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          vec3 cell=floor(clothPos*1450.);
          float grain=fract(sin(dot(cell,vec3(13.31,57.31,29.78)))*15466.);
          diffuseColor.rgb*=1.+(grain-.5)*${amount};
        `)
      }
    }
    grain(leather,.26);grain(denim,.23);
    const gloveIdle=leather.clone();gloveIdle.vertexColors=true;
    const hide=load(storeCast.glove);hide.anisotropy=8;
    leather.map=hide;leather.color.setHex(0xa8afbc);
    leather.shininess=11;leather.specular.setHex(0x212224);
    for(const h of hands){
      h.material=gloveIdle;
      for(const part of h.parent.children)if(part.geometry?.type==='SphereGeometry')part.material=leather
    }
    function part(parent,geometry,mat){
      const m=new T.Mesh(geometry,mat);parent.add(m);return m
    }
    function section(parent,rows,mat){
      const geo=new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),40);
      return part(parent,geo,mat)
    }
    // Cross sections in millimetres. Use an elliptical spine for the palm,
    // with independent curved fingers rolling around the outside of the wrist.
    function sweep(rows,mat){
      const curve=new T.CatmullRomCurve3(rows.map(([x,y,z])=>V(x,y,z)));
      const p=[],idx=[],uv=[],count=rows.length*4,N=20;
      for(let i=0;i<=count;i++){
        const t=i/count,u=t*(rows.length-1),j=Math.min(rows.length-2,Math.floor(u));
        const lerp=k=>T.MathUtils.lerp(rows[j][k],rows[j+1][k],u-j);
        const center=curve.getPoint(t),dir=curve.getTangent(t);
        const wide=V(0,0,1).addScaledVector(dir,-dir.z).normalize();
        const high=wide.clone().cross(dir);
        for(let l=0;l<N;l++){
          const a=l*2*Math.PI/N,pt=center.clone().addScaledVector(high,Math.cos(a)*lerp(3)).addScaledVector(wide,Math.sin(a)*lerp(4));
          p.push(pt.x*.001,pt.y*.001,pt.z*.001);
          const palm=rows[0][0]===-76;
          uv.push(palm?.5+Math.sin(a)*.49:.5+pt.z*.006,palm?t:.09+.82*t);
          const k=i*N+l,b=i*N+(l+1)%N;
          if(i<count)idx.push(k,b,k+N,b,b+N,k+N)
        }
      }
      const geo=new T.BufferGeometry();geo.setIndex(idx);
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      return part(glove,geo,mat)
    }
    sweep([[-76,22,57,18,19],[-61,25,38,28,32],[-43,32,16,25,40],[-23,43,6,21,44],[-5,47,1,18,43],[10,45,-1,14,40],[19,41,0,7,33],[21,40,0,1,23]],leather);
    const digits=[];
    for(let i=0;i<4;i++){
      const z=-31+i*20.5,r=[11.6,11.6,11.1,10.2][i],k=[0,-4,-2,5][i],bend=[1,1,0,-3][i];
      const f=sweep([[2,46,z,r,r],[15,42,z,r+1,r],[28+bend,30,z,r,r-.7],
        [36+bend,16,z,r*.97,r*.97],[39+bend,4,z,r,r*.98],[36+bend,-9+k,z,r*.9,r*.91],
        [29+bend,-19+k,z,r*.9,r*.89],[21,-25+k,z,r*.78,r*.8],[14,-28+k,z,5,6],[12,-28+k,z,.3,.4]],leather);
      f.geometry.translate(-.006,-.046,0);f.position.set(.006,.046,0);
      digits.push(f);
      sweep([[-28,59,z*.74,.5,.5],[-12,63,z*.9,1,1],[2,62,z,.7,.7],[10,59,z,.4,.4]],rubber)
    }
    sweep([[-57,26,22,19,20],[-50,12,32,17,17],[-44,-7,35,14,15],[-31,-22,36,13,13],[-17,-29,32,10,12],[-11,-28,30,2,4]],leather);
    sweep([[-45,50,-14,1,1],[-39,55,0,1.2,1.2],[-34,54,17,1,1],[-32,51,28,.9,.9]],piping);
    const gauntlet=section(glove,[[ -.04,.001],[-.035,.024],[-.033,.036],[-.028,.039],[-.021,.041],[-.015,.041],[-.013,.038],[.012,.036],[.029,.033]],rubber);
    gauntlet.position.set(-.063,.027,.045);
    const playerHand=escortHand();playerArm.add(playerHand);
    const cloth=section(playerArm,[[-.5,.078],[-.39,.076],[-.21,.073],[-.09,.077],[.015,.069],[.09,.072],[.2,.065],[.29,.068],[.33,.061],[.36,.062],[.4,.059],[.46,.058],[.48,.061],[.5,.048]],denim);
    const folds=cloth.geometry.attributes.position;
    for(let i=0;i<folds.count;i++){
      const a=Math.atan2(folds.getZ(i),folds.getX(i)),y=folds.getY(i);
      folds.setY(i,y+.014*Math.sin(a*3+y*6)+.018*Math.cos(a*2-y*8));
      folds.setX(i,folds.getX(i)*(1+.044*Math.sin(a*7+y*10)))
    }
    cloth.geometry.computeVertexNormals();
    const cuff=section(playerArm,[[-.14,.049],[-.135,.056],[-.13,.055],[-.115,.054],[-.109,.054],[-.107,.052],[-.107,.042]],denim);
    cuff.rotation.x=Math.PI/2;
    const warp=section(playerArm,[[-.113,.0544],[-.111,.0544]],material(0x263340,0x06090d));
    warp.rotation.x=Math.PI/2;
    const end=V(0,0,-.128);
    return (e,world,wrist)=>{
      rig.visible=e.time>1.34;
      hands[1].visible=!rig.visible;
      if(!rig.visible)return;
      const close=T.MathUtils.smoothstep(e.time,1.9,2.2);
      const lift=T.MathUtils.smoothstep(e.time,1.34,1.91);
      const tug=Math.exp(-(((e.time-3.32)/.19)**2));
      const basis=world.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(
        -.29+.055*tug+.028*e.turn*Math.sin(e.time*4.6),.34+.17*(1-e.turn),.034*e.turn*Math.cos(e.time*4.6),'YXZ')));
      // Keep the glove anchored at its cuff throughout the reach.
      basis.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),-1.37*(1-lift)));
      const contact=V(.063,-.027,-.045).applyQuaternion(basis).add(wrist.getWorldPosition(V()));
      rig.position.copy(root.worldToLocal(contact));
      rig.quaternion.copy(root.getWorldQuaternion(new T.Quaternion()).invert().multiply(basis));
      const foreAxis=V(0,1,0).applyQuaternion(wrist.getWorldQuaternion(new T.Quaternion())).applyQuaternion(basis.clone().invert());
      gauntlet.quaternion.setFromUnitVectors(V(0,1,0),foreAxis);
      digits.forEach((digit,i)=>{
        const fold=T.MathUtils.smoothstep(e.time,1.87+.024*i,2.12+.024*i);
        digit.rotation.z=(1-fold)*(.995-i*.062)
      });
      // Approach from below the player's own sight line. Never rotate the
      // approaching forearm with the glove before the fingers make contact.
      const arrival=T.MathUtils.smoothstep(e.time,1.6,2.015);
      playerArm.visible=e.time>1.6;
      playerArm.quaternion.setFromAxisAngle(V(0,0,1),1.37*(1-lift));
      playerArm.position.set(-.23,-.41,-.31).applyQuaternion(world)
        .applyQuaternion(basis.clone().invert()).multiplyScalar(1-arrival);
      const elbow=V(0,0,-.74);

      const delta=end.clone().sub(elbow);
      cloth.position.copy(end).lerp(elbow,.5);cloth.scale.y=delta.length()+.009;
      cloth.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());
      playerHand.morphTargetInfluences[0]=.12+.34*close+.22*tug+.135*Math.sin(e.time*3.37)+.065*Math.sin(e.time*6.88);
    }
  }
  function policeCloth(map){
    const m=new T.MeshPhongMaterial({map,side:T.DoubleSide,shininess:12,specular:0x191d25});
    m.customProgramCacheKey=()=>'officer';
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=276;
    const c=canvas.getContext('2d');
    c.textAlign='center';c.fillStyle='white';
    c.font='900 120px Microsoft JhengHei';c.fillText('警　察',384,117);
    c.font='900 141px Arial';c.fillText('POLICE',384,255);
    const print=new T.CanvasTexture(canvas);print.anisotropy=4;
    m.onBeforeCompile=shader=>{
      shader.uniforms.lettering={value:print};
      shader.vertexShader='varying vec3 suit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsuit=position;');
      shader.fragmentShader='varying vec3 suit;uniform sampler2D lettering;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float x=abs(suit.x), y=suit.y, z=suit.z;
        float fold=clamp(dot(diffuseColor.rgb,vec3(.34)),.0,.72);
        vec3 dye=vec3(.083,.124,.188)*(.73+fold*1.13);
        if(y<1.008 && x<.277){
          dye=vec3(.138,.171,.228)*(.71+fold*1.32);
          if(z<-.058){
            float seam=abs(y-(.922-.17*x));
            if(x<.0025 || (x>.045&&x<.159&&seam<.005))dye*=.41;
            if(x>.045&&x<.159&&seam>.005&&seam<.008)dye*=1.35;
            if(distance(vec2(x,y),vec2(.099,.887))<.006)dye=vec3(.29);
          }
          if(y<.139)dye=vec3(.073,.068,.076);
        }else if(z>.065 && x<.175){
          if(x<.007)dye*=.46;
          if(distance(vec2(x,mod(y-.012,.082)),vec2(.0,.041))<.006)dye=vec3(.27);
          if(y>1.2&&y<1.242&&x>.043&&x<.15)dye*=.69;
        }
        if(abs(y-1.01)<.033&&x<.26)dye=vec3(.048,.05,.059);
        if(abs(y-1.01)<.023&&x<.036&&z>.06)dye=vec3(.42,.398,.32);
        if(z<-.065&&x<.15&&y>1.244&&y<1.376){
          vec2 uvPatch=vec2(.5-suit.x/.294,(y-1.251-.012*cos(x*15.))/.109);
          float ink=texture2D(lettering,uvPatch).a;
          dye=mix(dye,vec3(.85,.89,.91)*(.86+.45*fold),ink);
        }
        diffuseColor.rgb=dye*.93;
      `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.28;');
      fabricFinish(shader,'smoothstep(.138,.162,garment.y)');
    };
    return m
  }
  return function(name,owner,style=0,uniform=false,identity=name==='denim'?1:0,late=-1){
    const officer=identity===10,smoking=identity>=8&&!officer&&late<0,key=late<0?identity:'late'+late;
    const denim=name==='denim',{geo,seams,outfits,head}=asset(name,owner);
    const mat=officer?policeCloth(outfits[0].map):late<0?outfits[uniform?5:style%5]:late>=4?eveningMaterial(late):partyMaterial(late,identity,outfits[0].map);
    const body=new T.SkinnedMesh(geo,mat),bones=[],rest=[];
    function bone(parent,x,y,z){
      const b=new T.Bone();b.position.set(x,y,z);
      if(parent>=0)b.position.sub(rest[parent]);
      (bones[parent]||body).add(b);bones.push(b);rest.push(V(x,y,z))
    }
    bone(-1,0,.91,0);bone(0,0,1.04,0);bone(1,0,denim?1.535:1.54,denim?-.012:.012);
    for(const s of [1,-1]){
      const i=bones.length;
      bone(0,s*.105,.91,0);bone(i,s*.13,.452,.022);bone(i+1,s*.14,.098,0);
      bone(1,s*.197,1.409,-.008);bone(i+3,s*(denim?.35:.319),1.142,.009)
    }
    body.bind(new T.Skeleton(bones));body.frustumCulled=false;
    body.castShadow=body.receiveShadow=true;
    const [height,breadth,fullness]=build[identity];
    body.scale.setScalar(height);
    // Shape the torso independently of the skull, wrists and legs.
    if(!owner&&bodies.has(key))body.geometry=bodies.get(key);
    else if(late>=4){
      body.geometry=eveningBody(late);bodies.set(key,body.geometry)
    }else if(!owner){
      const shape=geo.clone(),p=shape.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=T.MathUtils.smoothstep;
        const armFit=late<0?1:1-s(.177,.225,Math.abs(x)-.42*(1.19-y))*s(y,.92,.96)*(1-s(y,1.205,1.41));
        const chest=armFit*s(y,.68,1.14)*(1-s(y,1.37,1.49));
        const waist=armFit*s(y,.72,.91)*(1-s(y,1.,1.31))*(1-s(Math.abs(x),.2,.29));
        const shoulder=s(y,1.15,1.42)*s(Math.abs(x),.079,.245);
        p.setXYZ(i,x*(1+(breadth-1)*chest+.62*(fullness-1)*waist-.065*shoulder),
          y-.039*shoulder,z*(1+(breadth-1)*chest+(fullness-1)*waist))
      }
      if(officer){
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=T.MathUtils.smoothstep;
          if(y>.94&&y<1.17&&Math.abs(x)>.275){
            const f=1-s(y,.976,1.16),side=Math.sign(x);
            const dx=side*(.396-(y-.97)*.448),dz=.009+(side>0?.065:.025)*(1-(y-.97)/.172);
            const radius=Math.hypot(x-dx,z-dz)||1;
            const taper=1-f+f*.036/radius;
            p.setXYZ(i,dx+(x-dx)*taper,y,dz+(z-dz)*taper);continue
          }
          if(y<.48||y>1.24||Math.abs(x)>.25)continue;
          const seat=Math.exp(-(((Math.abs(x)-.093)/.095)**2+((y-.868)/.112)**2))*s(-z,.005,.095);
          const waist=Math.exp(-(((y-1.027)/.119)**2));
          p.setXYZ(i,x*(1-.146*waist+.074*seat),y+.013*seat,z*(1-.193*waist)-.061*seat)
        }
      }
      if(late>=0)tailor(shape,late,geo.attributes.position);
      garmentNormals(shape,seams);
      body.geometry=shape;bodies.set(key,shape)
    }
    const root=new T.Group();root.add(body);
    const hem=late>=4?makeSkirt(bones,late):null;
    if(head){
      const copy=head.clone();
      bones[2].add(copy);
      if(useViews){
        const sheet=frames[identity][0];
        const ready=()=>{copy.visible=false;addViews(bones[2],copy,identity,late)};
        if(sheets[sheet].image)ready();else waiting[sheet].push(ready)
      }
    }
    if(owner)gripHands(root);
    const hands=owner?[]:[fitHand(bones[7],1,denim,identity,late),fitHand(bones[12],-1,denim,identity,late)];
    function turn(i,from,to){
      const q=bones[i].parent.getWorldQuaternion(new T.Quaternion()).invert();
      to.applyQuaternion(body.getWorldQuaternion(new T.Quaternion())).applyQuaternion(q);
      bones[i].quaternion.setFromUnitVectors(from.normalize(),to.normalize())
    }
    const palm=new T.Group();
    bones[7].add(palm);palm.position.set(denim?.143:.109,-.254,.025);
    // Both carriers pivot inside the curled fingers. Keep their weight vertical
    // while the handle follows the knuckles through changes of heading.
    const slingGrip=new T.Group();
    if(hands.length&&!smoking){
      hands[0].add(palm);palm.position.set(-.027,-.09,.003);
      hands[1].add(slingGrip);slingGrip.position.set(.027,-.09,.003);
    }
    function hang(grip,swing){
      const q=grip.parent.getWorldQuaternion(new T.Quaternion());
      const axis=V(0,0,1).applyQuaternion(q);
      grip.quaternion.copy(q).invert().multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.atan2(-axis.z,axis.x)));
      grip.rotateZ(swing)
    }
    const fingers=V(.118,-.31,.102);
    if(smoking){
      hands[0].add(palm);palm.position.set(-.016,-.124,.0225);
      fingers.copy(palm.position).applyQuaternion(hands[0].quaternion)
        .applyQuaternion(hands[0].parent.quaternion).add(hands[0].parent.position);
    }
    // Use the player's wrist as a shared coordinate frame. +Z runs from
    // elbow to fingertips, +Y is the back of the player's hand.
    const escortRig=officer?makeEscortRig(root,hands):null;
    function pullArm(e,g,hand,arm,fore){
      const wrist=hand.parent;
      const facing=Math.atan2(g.position.x-e.px,g.position.z-e.pz);
      const world=new T.Quaternion().setFromAxisAngle(V(0,1,0),facing);
      const shoulder=bones[11].getWorldPosition(V());
      const grip=V(-.087,0,-.365).applyQuaternion(world).add(shoulder);
      grip.y=g.position.y+1.213+.017*Math.cos(e.time*5);
      const axis=body.worldToLocal(grip).sub(body.worldToLocal(shoulder));
      const d=axis.length(),a=bones[12].position.length(),b=wrist.position.length();
      axis.normalize();
      const along=(a*a-b*b+d*d)/(2*d),pole=V(-.62,-1,.08);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const upper=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      const lower=axis.multiplyScalar(d).sub(upper);
      turn(11,bones[12].position.clone(),arm.normalize().lerp(upper.normalize(),e.grip));
      turn(12,wrist.position.clone(),fore.normalize().lerp(lower.normalize(),e.grip));
      escortRig(e,world,wrist)
    }
    const stepLength=late>=0?[.59,.55,.61,.565,.522,.545][late]:denim?.602:.636;
    const scale=body.scale.x,baseGeometry=body.geometry;
    // Aim the knuckles at the merchandise. Keep the elbow below and outside
    // the wrist, including when the target is beyond a comfortable reach.
    function reachFor(i,hand,arm,fore,target,weight,sign){
      const axis=target.sub(body.worldToLocal(bones[i].getWorldPosition(V())));
      const a=bones[i+1].position.length(),b=hand.parent.position.length()+.09;
      const d=T.MathUtils.clamp(axis.length(),.09,a+b-.004);
      axis.normalize();
      const along=(a*a-b*b+d*d)/(2*d),pole=V(.37*sign,-1,-.18);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const upper=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      const lower=axis.multiplyScalar(d).sub(upper);
      arm.normalize().lerp(upper.normalize(),weight);
      fore.normalize().lerp(lower.normalize(),weight*(.76+.24*weight))
    }
    function pose(rig,time,g,frame){
      closeCloth.value=!!frame;
      body.geometry=frame&&!owner?walkBodyShape(baseGeometry,identity,denim,late,garmentNormals,seams):baseGeometry;
      const riding=g.userData.riding;
      const w=riding?0:rig.stride,phase=rig.phase;
      const seated=rig.limbs[0].hip.rotation.x< -1;
      if(!frame||riding)rig.behavior=null;
      const act=frame&&!riding?walkBehavior(rig,g,frame,time,seated,identity):null;
      const reachAmount=act?act.reach:g.userData.reach||0;
      const cycle=phase/(Math.PI*2);
      const natural=act&&!seated&&!owner&&!g.userData.escort;
      const walking=natural&&w>.002;
      const walk=i=>sample(shopperMotion.Walk_Loop,cycle,i);
      const swing=Math.cos(phase),transfer=Math.sin(phase);
      const idle=i=>sample(shopperMotion.Idle_Loop,time/3,i);
      const sway=.031*transfer*w+.009*Math.sin(time*1.63)*(1-w);
      const high=.899-.042*swing*swing;
      const lift=seated?.91:.902+(high-.902)*w+.002*Math.sin(time*2)*(1-w);
      const twist=-.106*swing*w;
      bones[0].position.set(sway,lift,0);
      bones[0].rotation.set(0,twist,.026*transfer*w);
      bones[1].rotation.set(.014+.052*w+.11*reachAmount,-twist*1.82+.033*Math.sin(time*.9)*(1-w),-.044*transfer*w);
      bones[2].rotation.set(-.04*w+.13*reachAmount,twist*.79+.068*Math.sin(time*.84),.019*transfer*w);
      if(riding){
        bones[0].position.set(0,T.MathUtils.lerp(lift,.905/scale,riding),0);
        bones[1].rotation.set(.33*riding,0,0);
        bones[2].rotation.set(-.31*riding,0,0)
      }
      if(late>=0){
        const beat=time*(1.18+late*.16)+late*2.4;
        const drift=(.052*Math.sin(beat)+.024*Math.sin(beat*.57))*(seated?.46:1);
        bones[1].rotation.z+=drift;
        bones[1].rotation.x+=[.101,.047,.068,.133,.073,.045][late]+.018*Math.cos(beat);
        bones[2].rotation.z-=drift*.54;
        bones[2].rotation.y+=.124*Math.sin(.72*beat);
      }
      const escort=g.userData.escort;
      if(officer){
        bones[0].position.x+=.014*transfer*w;
        bones[0].rotation.y+=.042*swing*w;
        bones[1].rotation.x+=.034;
        if(escort)bones[2].rotation.y+=.38*escort.turn*(.5+.5*Math.cos(escort.time*2.2))
      }
      const face=bones[2].userData,action=g.userData.reaction;
      if(face.performance){
        const warm=act?Math.exp(-Math.abs(g.position.x+4.72)*.92):0;
        const cool=act?Math.exp(-Math.abs(g.position.z+3.85)*.79):0;
        face.performance.set(frame?1:0,act?.mouth||0,warm,cool)
      }
      if(face.expression){
        // pose time is offset for each walker. Close quickly and reopen slowly,
        // with a changing interval so a queue never blinks in unison.
        const blinkPhase=time+.21*Math.sin(time*.83+identity)+.11*Math.sin(time*.37);
        const since=T.MathUtils.euclideanModulo(blinkPhase,3.28+identity*.087);
        const blink=T.MathUtils.smoothstep(since,0,.071)*(1-T.MathUtils.smoothstep(since,.087,.206));
        const glance=Math.tanh(4*Math.sin(time*1.28+identity))*Math.sin(time*.54);
        face.gaze.set(glance*(action?.006:.018),-.018*reachAmount+.006*Math.sin(time*1.81),blink*.91);
        const elapsed=action?action.duration-action.left:0;
        const intensity=action?T.MathUtils.smoothstep(elapsed,0,.23)*T.MathUtils.smoothstep(action.left,0,.42):0;
        const kind=action?.kind;
        if(intensity&&moods[kind])face.expression.fromArray(moods[kind]).multiplyScalar(intensity);
        else face.expression.set(0,0,0,0);
        const nod=Math.sin(Math.PI*Math.min(1,elapsed/.68))*intensity;
        face.tilt=intensity*(kind==='awkward'?.078:kind==='glance'?-.069:kind==='alarm'?-.027:0);
        if(kind==='thanks'||kind==='welcome')bones[2].rotation.x+=nod*.19;
        if(kind==='total')bones[2].rotation.x+=nod*.125;
        if(kind==='alarm')bones[1].rotation.x-=intensity*.11;
        if(kind==='refuse'){
          bones[2].rotation.y+=Math.sin(elapsed*11)*intensity*.33*(1-T.MathUtils.smoothstep(elapsed,.7,1.35));
          bones[1].rotation.y+=intensity*.16
        }
        if(kind==='ignore'){
          bones[2].rotation.y+=intensity*.85;
          bones[1].rotation.y+=intensity*.28;
          bones[2].rotation.x+=intensity*.09
        }
        if(kind==='glance'||kind==='awkward'){
          bones[2].rotation.y-=nod*.207;
          bones[1].rotation.x-=intensity*.065;
          bones[2].rotation.x+=kind==='awkward'?nod*.17:-nod*.09
        }
      }
      if(owner){
        bones[0].position.x=0;bones[0].rotation.y=0;
        bones[1].rotation.set(.032+.004*Math.sin(time*1.56),0,0);
        bones[2].rotation.set(-.028+.025*Math.sin(time),-.1+.13*Math.sin(time*.48),0)
      }
      if(act){
        if(natural){
          // The recorded shoulder line leads the arm. The hips counter-turn
          // below it while the leg solver keeps the planted sole in place.
          if(walking){
            const shoulder=walk(2),hips=walk(3),spine=walk(1);
            bones[0].rotation.y+=.46*w*hips.z;
            bones[1].rotation.y+=w*(-.46*shoulder.z-.35*twist);
            bones[1].rotation.z-=w*spine.x*.52;
            bones[2].rotation.y+=w*shoulder.z*.32
          }
          bones[0].position.x+=act.weight;
          bones[0].rotation.z-=act.weight*.67;
          bones[1].rotation.z+=act.weight*.88+.012*act.turn*w;
          bones[0].position.y-=.178*act.low+.043*act.stepIn;
          bones[0].position.z+=.207*act.stepIn-.035*act.low;
          bones[1].rotation.x+=act.lean+.105*act.reach+.28*act.low+.29*act.scanning+.19*act.stepIn;
          bones[1].rotation.y+=act.look*.18-.023*act.turn-.13*act.reach+.064*act.sweep
        }else if(seated)act.feet=null;
        if(!escort&&!owner){
          bones[1].rotation.x+=act.breath;
          bones[2].rotation.x+=act.pitch*.63-act.breath*.65-.09*act.reach+.029*act.voice-.21*act.low-.17*act.scanning-.17*act.stepIn;
          bones[2].rotation.y+=.74*act.look+.024*act.turn;
          bones[2].rotation.z+=.014*act.look-.006*act.turn;
          if(face.gaze){
            face.gaze.x=face.gaze.x*(1-.72*act.attention)+act.eyeX*.11;
            face.gaze.y-=act.eyeY*.12
          }
        }
      }
      face.updateHead?.(!!frame);
      for(const i of [3,8]){
        const sign=i===3?1:-1,k=i+1;
        // During stance the sole travels backwards exactly as far as the root moves.
        // In swing, Hermite tangents match that velocity at toe-off and heel strike.
        const t=(phase/(2*Math.PI)+(sign<0?.5:0))%1;
        const span=stepLength/scale;
        const u=T.MathUtils.clamp((t-.6)/.4,0,1),ease=u*u*(3-2*u);
        const roll=T.MathUtils.smoothstep(t,.41,.65);
        const toeOff=natural?.71:.52;
        const pitch=w*(-.18*(1-T.MathUtils.smoothstep(t,0,.105))+toeOff*roll-(toeOff+.18)*T.MathUtils.smoothstep(t,.65,.95));
        const z=span*(.46-2*t+2*ease);
        const clearance=.079*Math.sin(Math.PI*u)**2;
        const toe=pitch>0?.153:-.042;
        const y=.095*Math.cos(pitch)+toe*Math.sin(pitch)+w*clearance;
        const ankle=V(sign*(.132-.059*w),y,w*(z+toe*(1-Math.cos(pitch))+.095*Math.sin(pitch)));
        const origin=body.worldToLocal(bones[i].getWorldPosition(V()));
        if(natural){
          act.feet??=[{},{}];
          plantWalkFoot(act.feet[sign>0?0:1],g,ankle,scale,t,w,pitch,frame.dt,origin);
          if(sign<0&&act.stepIn){
            // Keep the back foot planted. Step in, load the front foot,
            // then return it to the same floor mark as the hand withdraws.
            const step=T.MathUtils.smoothstep(act.stepIn,0,.84);
            ankle.z+=.302*step;
            ankle.y+=.046*Math.sin(Math.PI*step)
          }
        }
        const axis=ankle.clone().sub(origin),len=axis.length();axis.normalize();
        const a=bones[i+1].position.length(),b=bones[i+2].position.length();
        const along=Math.min(a,(a*a-b*b+len*len)/(2*len));
        const pole=V(.05*sign,0,1);
        pole.addScaledVector(axis,-axis.dot(pole)).normalize();
        const upper=axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
        const lower=ankle.clone().sub(origin).sub(upper);
        const foot=V(.009*sign,-.054,.137).applyAxisAngle(V(1,0,0),pitch);
        if(riding){
          const bend=T.MathUtils.smoothstep(riding,sign>0?.05:.28,sign>0?.74:.98);
          upper.normalize().lerp(V(.17*sign,-.26,1),bend);lower.normalize().lerp(V(0,-1,-.17),bend)
        }else if(seated){upper.set((late>=4?-.033:.09)*sign,-.1,1);lower.set(0,-1,.07);foot.set(0,-.36,1)}
        turn(i,bones[i+1].position.clone(),upper);
        turn(i+1,bones[i+2].position.clone(),lower);
        turn(i+2,V(0,-.054,.137),foot);
        const contact=rig.contacts[sign>0?0:1];
        contact.visible=!seated;
        contact.position.set(ankle.x*scale,.009,(ankle.z+.06+.055*Math.sin(pitch))*scale);
        const air=natural?Math.max(0,ankle.y-.095*Math.cos(pitch)-toe*Math.sin(pitch)):clearance;
        contact.material.opacity=Math.max(.1,.84-.67*air/.079);
        const reach=sign<0?reachAmount:0;
        const lag=-sign*Math.cos(phase-.19);
        const arm=idle(k+3).normalize().lerp(V(sign*.16,-1,-.082),.91)
          .lerp(V(sign*.153,-1,.315*lag-.065),w);
        const fore=idle(k+4).normalize().lerp(V(-sign*.086,-1,.216+.045*Math.sin(time*1.2)),.86)
          .lerp(V(sign*.012,-1,.39*lag+.204+.07*Math.sin(phase)*sign),w);
        if(owner)continue;
        if(natural){
          if(walking){
            const upperClip=walk(k+3),lowerClip=walk(k+4);
            // Keep lateral sleeve clearance specific to the two body meshes.
            arm.z+=(upperClip.z-arm.z)*.61*w;
            fore.z+=(lowerClip.z-fore.z)*.63*w;
            arm.x+=sign*.048*w*(1-lag);
            fore.x-=sign*.018*w;
          }
          arm.z+=.017*act.turn*sign+act.breath;
          fore.z+=act.breath*2.3
        }
        if(late>=4){
          arm.x=sign*(.082+.026*w);fore.x=sign*(.129+.018*w);
          arm.z-=.026;fore.z-=.066;
        }
        if(late>=0){
          const loose=Math.sin(time*1.8+late*1.7+sign*.6);
          arm.x+=sign*((late===1?.15:late>=4?.006:.043)+.029*loose);
          fore.z+=.115*loose+.092*(sign>0?1:0);
        }
        const hand=hands[sign>0?0:1];
        hand.rotation.y=0;
        if(riding){
          // Aim the curled knuckles at the grips, relative to the seat.
          const shoulder=body.worldToLocal(bones[i+3].getWorldPosition(V()));
          const target=V(sign*.32,1.08,.71).divideScalar(scale).sub(shoulder);
          const length=target.length(),axis=target.clone().normalize();
          const a=bones[i+4].position.length(),b=hand.parent.position.length()+.10;
          const along=Math.min(a,(length*length+a*a-b*b)/(2*length));
          const pole=V(sign*.6,-1,0);
          pole.addScaledVector(axis,-pole.dot(axis)).normalize();
          arm.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
          fore.copy(target).sub(arm);
          const release=1-T.MathUtils.smoothstep(riding,.25,.98);
          arm.normalize().lerp(V(sign*.12,-1,.13),release);
          fore.normalize().lerp(V(.01,-1,.24),release);
          turn(i+3,bones[i+4].position.clone(),arm);
          turn(i+4,hand.parent.position.clone(),fore);
          hand.morphTargetInfluences[0]=.97-.82*release;hand.rotation.x=0;
          continue
        }
        const carrying=sign>0?rig.held.visible:rig.sling?.visible;
        hand.morphTargetInfluences[0]=carrying?.98:
          smoking&&sign>0?.57:.14+.055*Math.sin(time*1.7+sign)+reach*.55;
        hand.rotation.x=.079*lag*w+.026*Math.sin(time*1.64+sign);
        if(officer&&escort?.grip&&sign<0){pullArm(escort,g,hand,arm,fore);continue}
        if(late<0&&(identity===2||identity===4)&&sign<0){
          // Keep the wrist outside the satchel throughout the swing.
          arm.x-=.17;
          fore.x-=.105;
        }
        if(smoking&&sign>0){
          const puff=T.MathUtils.smoothstep(Math.sin(time*1.11+identity),.23,.84);
          // Solve against the centre of the photographed hand, not the cuff.
          const shoulder=body.worldToLocal(bones[6].getWorldPosition(V()));
          const target=V(.256,.838,.165).lerp(V(.038,1.55,.149),puff);
          target.z+=.231*Math.sin(puff*Math.PI);
          const axis=target.sub(shoulder),d=axis.length();axis.normalize();
          const a=bones[7].position.length(),b=fingers.length();
          const along=(a*a-b*b+d*d)/(2*d),pole=V(.13,-1,.19+.63*puff);
          pole.addScaledVector(axis,-pole.dot(axis)).normalize();
          arm.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
          fore.copy(axis).multiplyScalar(d).sub(arm);
          turn(6,bones[7].position.clone(),arm);turn(7,fingers.clone(),fore);continue
        }
        if(carrying){
          const spread=sign>0?.18:.32;
          arm.set(sign*spread,-.98,.04+.13*lag*w);
          fore.set(sign*.13,-.95,.22+.09*lag*w)
        }
        else if(natural){
          if(reach>.002){
            const target=V(-.134,act.height/scale,.67-.06*act.low+.28*act.stepIn);
            reachFor(i+3,hand,arm,fore,target,reach,sign);
            hand.rotation.x+=.09*reach;
            hand.morphTargetInfluences[0]=.12+.59*T.MathUtils.smoothstep(reach,.71,1)
          }else if(act.arm>.002){
            // One hand passes an item over the reader, the other receives it.
            const lead=sign>0,pass=act.scanning,slide=act.sweep;
            const x=sign*(lead?.19-.084*pass:.218)+slide*(lead?.135:.055);
            const z=.45+pass*(lead?.25:.128);
            const y=1.141+pass*(lead?.239:.185)+.035*Math.abs(slide);
            reachFor(i+3,hand,arm,fore,V(x,y,z).divideScalar(scale),act.arm,sign);
            hand.rotation.y=-sign*act.arm*(.52+.47*pass);
            hand.morphTargetInfluences[0]=.16+.33*pass+sign*.23*slide
          }
        }else {arm.lerp(V(-.08,-.23,1),reach);fore.lerp(V(.02,.08,1),reach)}
        turn(i+3,bones[i+4].position.clone(),arm);
        const reaching=natural&&!carrying?Math.max(reach,act.arm):0;
        const from=V(sign*(denim?.153:.12),-.31,.025);
        if(reaching)from.normalize().lerp(hand.parent.position.clone().normalize(),reaching);
        turn(i+4,from,fore)
      }
      if(hem)hem(seated,phase,w);
      body.position.y=0;
      if(owner){
        // Solve both elbows in body space every frame against the same fixed bar.
        for(const i of [6,11]){
          const s=i===6?1:-1;
          const shoulder=body.worldToLocal(bones[i].getWorldPosition(V()));
          const wrist=V(.181*s,1.117-body.position.y,.429);
          const axis=wrist.clone().sub(shoulder),d=axis.length();axis.normalize();
          const restFore=V(s*.087,-.18,.069);
          const l=bones[i+1].position.length(),r=restFore.length();
          const along=Math.min(l,(d*d+l*l-r*r)/(2*d));
          const pole=V(.55*s,-1,0);
          pole.addScaledVector(axis,-pole.dot(axis)).normalize();
          const upper=axis.multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
          const fore=wrist.sub(shoulder).sub(upper);
          turn(i,bones[i+1].position.clone(),upper);
          turn(i+1,restFore,fore)
        }
      }
      root.position.y=-(g.userData.walkBounce||0);
      if(smoking){
        palm.quaternion.copy(palm.parent.getWorldQuaternion(new T.Quaternion())).invert();
        palm.quaternion.multiply(body.getWorldQuaternion(new T.Quaternion()))
      }else if(!owner){
        if(rig.held.visible)hang(palm,.11*w*Math.sin(phase-.5));
        if(rig.sling?.visible)hang(slingGrip,-.065*w*Math.sin(phase-.5))
      }
    }
    return {root,pose,palm,slingGrip,stepLength,torso:body.geometry,neck:bones[2],chest:bones[1]}
  }
})();
