// First-person scene pass and camera-space item rig. The overhead game owns inventory.
function createImmersion({R,scene,camera,stage,noise,art,lidArt,rbox,state,surfaces}){
  const T=THREE, clamp=T.MathUtils.clamp, smooth=t=>T.MathUtils.smoothstep(t,0,1);
  const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  // Keep bright package print and polished highlights distinct until exposure
  // has been applied. The menu always uses its original 8-bit target.
  const hdr=R.capabilities.isWebGL2&&R.extensions.has('EXT_color_buffer_float');
  const walkRT=hdr?new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)}):rt;
  const pass=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={inv:{value:new T.Matrix4()},vp:{value:new T.Matrix4()},eye:{value:camera.position},image:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()},focus:{value:0},night:{value:0}};
  uniforms.clipRange={value:new T.Vector2(camera.near,camera.far)};
  uniforms.depthUnit={value:0};
  uniforms.profile={value:0};
  uniforms.walking={value:false};
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform mat4 inv,vp;uniform vec3 eye;uniform sampler2D image;uniform highp sampler2D depth;uniform vec2 px,clipRange;uniform float focus,night,depthUnit,profile;varying vec2 uv0;
    uniform bool walking;
    ${shopFilm}
    vec3 expose(vec3 c,vec3 p){
      // Hold back the cool backlight behind the drink labels. Breathing room
      // above white prevents different colours clipping to the same cyan.
      float bay=(1.-smoothstep(-3.89,-3.49,p.z))*smoothstep(-5.1,-4.9,p.z)
               *smoothstep(.24,.62,p.x)*(1.-smoothstep(6.41,6.63,p.x))
               *(1.-smoothstep(2.04,2.31,p.y));
      c*=mix(vec3(1.),vec3(.81,.74,.69),bay);
      // Shelves shade the stock directly below them. Fade to the light at
      // the lip of the board so the printed shelf-edge strips stay legible.
      vec2 rack=vec2(abs(mod(p.x,3.)-1.5),abs(p.z+1.1));
      float inside=(1.-smoothstep(.32,.51,rack.x))*(1.-smoothstep(1.48,1.57,rack.y))
                  *smoothstep(-2.16,-1.89,p.x)*(1.-smoothstep(4.98,5.14,p.x))
                  *(1.-smoothstep(1.88,1.95,p.y))*smoothstep(.06,.15,p.y);
      float recess=fract((p.y-.15)/.35);
      c*=1.-inside*(.085+.23*smoothstep(.64,.93,recess)+.16*(1.-smoothstep(0.,.09,recess)));
      // Reflector below the sign and fluorescent panels above the aisles.
      vec2 cell=abs(mod(p.xz+1.5,3.)-1.5);
      float ceiling=smoothstep(2.98,3.025,p.y)*(1.-smoothstep(3.13,3.21,p.y))
                   *(1.-smoothstep(4.,4.9,abs(p.z)))*(1.-smoothstep(6.7,7.3,abs(p.x)));
      float source=(1.-smoothstep(.21,.29,cell.x))*(1.-smoothstep(.85,1.,cell.y));
      c*=1.+ceiling*(.48*source-.17);
      float sign=smoothstep(2.65,2.83,p.y)*(1.-smoothstep(3.45,3.51,p.y))
                *(1.-smoothstep(.075,.18,abs(p.z-5.14)))*(1.-smoothstep(7.23,7.45,abs(p.x-.25)));
      c*=1.+sign*(.06+.42*night);
      vec3 shoulder=max(c-.68,0.);
      return min(c,vec3(.68))+shoulder/(1.+shoulder*1.73);
    }
    // Coordinates are in metres. The spill follows the fixtures when the camera turns.
    vec3 fixtureLight(vec3 p,vec3 c,float l){
      vec2 q=p.xz;
      float store=(1.-smoothstep(4.92,5.18,abs(p.z)))*(1.-smoothstep(7.33,7.56,abs(p.x)));
      vec2 span=abs(mod(q+1.5,3.)-1.5);
      float lamps=exp(-dot(span*vec2(1.1,.63),span));
      float till=exp(-.52*length((q-vec2(-4.85,1.3))*vec2(1.,.7)));
      float ice=exp(-1.03*abs(p.z+3.94))*smoothstep(-.25,.8,p.x);
      float hood=exp(-.88*abs(p.z+2.55)-.75*abs(p.x+4.7));
      float window=exp(-abs(p.z-5.)*.72);
      float porch=exp(-length((q-vec2(4.55,5.9))*vec2(.6,1.2)));
      vec3 shop=vec3(.88,.908,.92)+lamps*vec3(.26,.27,.258);
      shop+=vec3(.39,.145,-.04)*(till+hood)+vec3(-.085,.14,.26)*ice;
      shop+=window*mix(vec3(.17,.157,.127),vec3(-.095,-.034,.026),night);
      // Darker ceiling recesses between the diffuser panels.
      shop*=1.-smoothstep(2.76,3.13,p.y)*(.45-.35*lamps);
      float road=smoothstep(7.,11.,p.z);
      vec3 street=mix(vec3(1.08,1.07,1.03),vec3(.54,.67,.81)+road*vec3(.25,.16,.08),night);
      street+=night*(porch*vec3(.68,.42,.14)+window*vec3(.21,.25,.26));
      vec3 light=mix(street,shop,store);
      return c*mix(light,vec3(1.),smoothstep(.66,.96,l));
    }
    // The target has only level zero. Explicit sampling keeps the divergent
    // reflection march independent of screen derivatives on WebGL 2.
    #if __VERSION__ >= 300
      #define readBuffer(tex,coord) textureLod(tex,coord,0.)
    #else
      #define readBuffer(tex,coord) texture2D(tex,coord)
    #endif
    float distanceAt(vec2 p){return clipRange.x/(1.-readBuffer(depth,p).r*(1.-clipRange.x/clipRange.y));}
    void main(){
      vec2 uv=uv0;vec3 c=texture2D(image,uv).rgb;
      // Depth is nearest-filtered. Centre both sides of each occlusion pair
      // on the same texel when resolving a higher-resolution colour buffer.
      vec2 depthUV=walking?(floor(uv/px)+.5)*px:uv;
      float z=distanceAt(depthUV),ao=0.;
      // One depth code spans increasingly large distances on oblique, distant surfaces.
      float uncertainty=z*z*depthUnit/clipRange.x;
      // Blend only across high-contrast subpixel edges, leaving label interiors sharp.
      vec3 lum=vec3(.2126,.7152,.0722);
      vec3 a0=texture2D(image,uv-px*.5).rgb,a1=texture2D(image,uv+px*.5).rgb;
      vec3 a2=texture2D(image,uv+vec2(.5,-.5)*px).rgb,a3=texture2D(image,uv+vec2(-.5,.5)*px).rgb;
      float edge=smoothstep(.065,.29,max(abs(dot(a1-a0,lum)),abs(dot(a2-a3,lum))));
      c=mix(c,(a0+a1+a2+a3)*.25,edge*.61);
      vec3 blur=vec3(0.),glow=vec3(0.);
      for(int i=0;i<12;i++){
        float f=float(i),a=f*2.39996;vec2 dir=vec2(cos(a),sin(a));
        float radius=(f+1.)/12.;
        vec2 d=dir*px*radius;
        vec2 tap=d*clamp(.024/px.y/z,3.,34.);
        if(walking)tap=floor(tap/px+.5)*px;
        float dz=z-distanceAt(depthUV+tap);
        // Reject flat slopes with the opposite sample rather than shading all oblique faces.
        float other=z-distanceAt(depthUV-tap);
        ao+=smoothstep(.007,.064,dz-uncertainty)*smoothstep(.003,.03,dz+other-2.*uncertainty)*(1.-smoothstep(.09,.38,dz));
        vec3 s=texture2D(image,uv+d*22.).rgb;
        glow+=min(s,vec3(1.32))*smoothstep(.785,1.,dot(s,lum));
        if(focus>.001){
          vec2 disk=dir*px*sqrt(radius)*(1.+5.*focus);
          blur+=texture2D(image,uv+disk).rgb+texture2D(image,uv-disk).rgb;
        }
      }
      if(focus>.001)c=mix(c,blur/24.,focus);
      c*=1.-min(.39,ao*(walking?.094:.079));
      // March only on the polished tile, reflecting actual feet, shelf edges and coolers.
      vec4 surface=inv*vec4(depthUV*2.-1.,texture2D(depth,depthUV).x*2.-1.,1.);
      vec3 p=surface.xyz/surface.w;
      c=fixtureLight(p,c,dot(c,lum));
      if(walking)c=expose(c,p);
      float tileError=abs(p.y-.001);
      float tileWeight=1.-smoothstep(.004,.009,tileError+uncertainty*eye.y/z);
      if(tileWeight>0. && abs(p.z)<5. && abs(p.x-.25)<7.25 && eye.y>.1){
        p=eye+(p-eye)*((eye.y-.001)/(eye.y-p.y));
        vec3 ray=normalize(p-eye);ray.y=-ray.y;
        float t=.06;
        for(int j=0;j<20;j++){
          vec4 q=vp*vec4(p+t*ray,1.);
          vec2 hit=q.xy/q.w*.5+.5;
          if(q.w<=0.||any(greaterThan(abs(hit-.5),vec2(.5))))break;
          float diff=q.w-distanceAt(hit);
          if(diff>.001+q.w*q.w*depthUnit/clipRange.x&&diff<.14+.18*t){
            vec2 delta=px*vec2(1.6,4.)*(.5+t);
            vec3 color=(readBuffer(image,hit).rgb*2.+readBuffer(image,hit+delta).rgb+
                        readBuffer(image,hit-delta).rgb)*.25;
            float fade=smoothstep(0.,.07,min(min(hit.x,1.-hit.x),min(hit.y,1.-hit.y)));
            if(walking)color=min(color,vec3(1.));
            c=mix(c,color,tileWeight*fade*((walking?.124:.18)+.34*pow(1.-ray.y,3.))*exp(-.14*t));
            break;
          }
          t=t*1.16+.052;
        }
      }
      c+=glow*(walking?.015:.013)*(1.-.68*c);
      gl_FragColor=vec4(film(c,uv,profile,night)*(1.-focus*.57),1.);
    }`
  })));
  const arms=new T.Scene(),lens=new T.PerspectiveCamera(43,1,.03,16);
  lens.position.z=4.2;
  const light=new T.DirectionalLight(0xffe7d4,.65);light.position.set(-3,5,4);
  const edge=new T.DirectionalLight(0x98eaff,.39);edge.position.set(3,2,-3);
  arms.add(light,edge,new T.HemisphereLight(0xfff6e9,0x887276,.43));
  const group=p=>{const o=new T.Group();p.add(o);return o};
  const material=(color,shine=16)=>new T.MeshPhongMaterial({color,shininess:shine,specular:0x292828});
  function mesh(p,geo,m,x=0,y=0,z=0){
    const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);return o
  }
  const sphere=new T.SphereGeometry(1,20,14);
  function oval(p,m,x,y,z,a,b,c){const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o}
  const cloth=new T.MeshStandardMaterial({color:0x314145,roughness:.92}),rib=material(0x19272a);
  cloth.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nweave=uv*vec2(260.,352.);');
    s.fragmentShader='varying vec2 weave;\n'+s.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=1.+.095*sin(weave.x+weave.y)*sin(weave.y-weave.x);');
  };
  const rig=group(arms),object=group(rig);
  // Finger centre lines are articulated at MCP, PIP and DIP. Blend adjacent
  // segment directions over each joint so the skin remains continuous.
  const skin=new T.MeshStandardMaterial({color:0xc58a6f,roughness:.58,vertexColors:true});
  skin.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localSkin;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalSkin=position;');
    s.fragmentShader='varying vec3 localSkin;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 seed=fract(floor(localSkin*395.)*.1031);
      seed+=dot(seed,seed.yzx+33.33);
      diffuseColor.rgb*=.954+.092*fract((seed.x+seed.y)*seed.z);
      diffuseColor.rgb*=1.-.15*smoothstep(.12,.24,localSkin.x);
    `);
  };
  const nail=new T.MeshStandardMaterial({color:0xd09a85,roughness:.4});
  const V=(...a)=>new T.Vector3(...a);
  function profileMesh(parent,rows){
    const geometry=new T.BufferGeometry(),idx=[],rgb=[],columns=18;
    const xyz=new T.BufferAttribute(new Float32Array(rows*columns*3),3);
    for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
      const k=i*columns+j,next=i*columns+(j+1)%columns;
      if(i)idx.push(k-columns,k,next,next,next-columns,k-columns);
      const t=i/(rows-1),fold=Math.exp(-Math.pow((t-.47)*44,2))+Math.exp(-Math.pow((t-.76)*48,2));
      const r=1-.13*fold;
      rgb.push(r,r*(1-.09*t),r*(1-.12*t))
    }
    geometry.setAttribute('position',xyz);geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(idx);mesh(parent,geometry,skin).frustumCulled=false;
    return {
      ring(i,x,y,z,ry,rz,a){
        for(let j=0;j<columns;j++){
          const q=2*Math.PI*j/columns,s=rz*Math.sin(q);
          xyz.setXYZ(i*columns+j,x+Math.sin(a)*s,y+ry*Math.cos(q),z+Math.cos(a)*s)
        }
      },
      update(){xyz.needsUpdate=true;geometry.computeVertexNormals()}
    }
  }
  function makeHand(side){
    const hand=group(rig),joints=[];hand.scale.x=side;
    const wrist=group(hand);wrist.position.set(.151,-.048,0);wrist.rotation.set(-.65,0,.43);
    const sleeve=new T.CylinderGeometry(.173,.347,2.15,36,54),p=sleeve.attributes.position;
    for(let i=0;i<p.count;i++){
      const t=1.075-p.getY(i),a=Math.atan2(p.getX(i),p.getZ(i));
      const dr=.009*Math.sin(22*t+2.2*Math.sin(a*2+t*4))+.004*Math.sin(54*t+a*3)+.012*Math.sin(6*a+4*t);
      p.setX(i,p.getX(i)+dr*Math.sin(a));p.setZ(i,p.getZ(i)+dr*Math.cos(a))
    }
    sleeve.computeVertexNormals();mesh(wrist,sleeve,cloth,0,-1.397,0);
    for(let i=0;i<11;i++)mesh(wrist,new T.CylinderGeometry(.149+i*.003,.151+i*.003,.025,36),i%2?rib:cloth,0,-.135-i*.024,0);
    const palm=profileMesh(hand,18);
    for(let i=0;i<18;i++){
      const t=i/17,f=smooth((t-.82)/.18);
      palm.ring(i,.29-.42*t,-.212+.228*smooth(t*1.42),.071*(1-smooth(t*2)),
        (.127+.108*smooth(t*1.6))*(1-f)*(.72+.28*smooth(t*6)),(.13+.014*Math.sin(t*4))*(1-f),0)
    }
    palm.update();
    for(let i=0;i<5;i++){
      const thumb=i===4,root=group(hand),length=[.414,.46,.429,.344,.374][i],radius=[.057,.059,.055,.047,.075][i];
      root.position.copy(thumb?V(.116,.05,.066):V(i===3?-.029:-.063,.185-i*.109,-.034));
      const finger=profileMesh(root,31);
      const plate=oval(root,nail,0,0,0,length*.107,radius*.72,.011);
      joints.push((grip,point)=>{
        const curl=point?(i===0?0:1):grip;
        root.rotation.z=thumb?-.46+.32*grip:(i-1.45)*(.11-.077*curl);
        let x=0,z=0;
        for(let j=0;j<=30;j++){
          const u=j/30,b=smooth((u-.37)/.2),c=smooth((u-.68)/.16);
          const a=thumb?.88-.25*curl-.54*b-.41*c*curl:
            (point&&i===0?-.06:-.33-.87*curl)+(.22+.87*curl)*b+(.15+.56*curl)*c;
          if(j){x-=length/30*Math.cos(a);z+=length/30*Math.sin(a)}
          const r=radius*(1.06-.23*u+.12*Math.sin(Math.PI*(u-.28)*3)**4)*
            Math.sqrt(Math.max(0,1-Math.max(0,(u-.881)/.119)**2));
          finger.ring(j,x,0,z,r,r*.92,a);
          if(j===26){
            const n=(thumb?1:-1)*radius*.8;
            plate.position.set(x+n*Math.sin(a),0,z+n*Math.cos(a));plate.rotation.y=a
          }
        }
        finger.update()
      })
    }
    let old=-1,pointing=false;
    return {hand,pose(grip,point=false){
      if(Math.abs(grip-old)<.002&&pointing===point)return;
      old=grip;pointing=point;joints.forEach(fn=>fn(grip,point))
    }}
  }
  const right=makeHand(1),left=makeHand(-1);
  // Relief mesh in wrist coordinates. The thumb and curled fingers have
  // separate depths so a real packet can pass between them in the depth buffer.
  const handLight={value:new T.Color()};
  const gripMap=new T.TextureLoader().load(storeCast.grasp);
  gripMap.anisotropy=4;
  const pointMap=new T.TextureLoader().load(storeCast.point);
  function grippingHand(side,point=false){
    const grid=new T.PlaneGeometry(1,1,88,176);
    const pos=grid.attributes.position,uv=grid.attributes.uv;
    const pose=[],color=[];
    for(let i=0;i<pos.count;i++){
      const across=(uv.getX(i)-.5)*1140,along=1990-uv.getY(i)*3100;
      const extension=Math.max(0,along-220);
      const sample=along-extension+68*(1-Math.exp(-extension/300));
      const x=810+(across+sample)*Math.SQRT1_2,y=710+(sample-across)*Math.SQRT1_2;
      uv.setXY(i,clamp(x/1254,0,1),clamp(1-y/1254,0,1));
      const thumb=point?0:(1-smooth((Math.abs(y-302-.30*(x-123))-87)/35))*(1-smooth((x-343)/166));
      const palm=smooth((x-348)/150);
      const fingers=point?0:1-Math.max(thumb,palm);
      const track=across*(1+extension*.00018+.015*Math.sin(extension*.033+across*.007));
      const px=(810+(track+along)*Math.SQRT1_2-373)*.00108;
      const py=(334-710-(along-track)*Math.SQRT1_2)*.00108;
      const arc=1-Math.min(1,across*across/122500);
      const z=point?.00049*(along+1010):.082+.075*arc+extension*.00038;
      pos.setXYZ(i,px,py,z+thumb*.195-fingers*.47);
      pose.push(px-.052*thumb,py+.049*thumb,z+.28*thumb-.54*fingers);
      const light=(x<0||y<0||x>1254||y>1254)?0:1;
      const shade=(.97-.16*fingers-.31*smooth(extension/1200)+.044*Math.sin(extension*.029+across*.006)*smooth(extension/220))*light;
      color.push(shade,shade*.98,shade*.965)
    }
    grid.setAttribute('color',new T.Float32BufferAttribute(color,3));
    grid.morphAttributes.position=[new T.Float32BufferAttribute(pose,3)];
    const mat=new T.MeshBasicMaterial({map:point?pointMap:gripMap,vertexColors:true,side:T.DoubleSide,alphaTest:.57});
    mat.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 fibers;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfibers=position.xy;');
      s.uniforms.handLight=handLight;
      s.fragmentShader='uniform vec3 handLight;varying vec2 fibers;\n'+s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb*=handLight*(1.-.13*smoothstep(.35,1.4,-fibers.y));');
    };
    const grip=mesh(rig,grid,mat);grip.scale.x=side;grip.visible=false;
    return grip
  }
  const grips=[grippingHand(1),grippingHand(-1)],pointer=grippingHand(1,true);
  const noodles=createNoodleMeal(T,arms,grips,surfaces,lidArt,noise);
  const dinner=createBentoDining(T,arms,surfaces.fresh,grips);
  const thousand=new T.TextureLoader().load('models/ntd.webp');thousand.anisotropy=8;
  let current=null,mode='',elapsed=0,clock=0,previous=null,basket=[],lastState='',width=.5,origin=new T.Vector3();
  let turn=0,tilt=0,drag=null,flipMotion=null,sourceMesh=null,returnFrom=0;
  function flip(){
    if(mode!=='inspect'||flipMotion)return;
    flipMotion={start:turn,end:(Math.round(turn/Math.PI)+1)*Math.PI,t:0}
  }
  const scrim=stage.querySelector('#product-scrim');
  scrim.addEventListener('pointerdown',e=>{
    if(!stage.classList.contains('examining'))return;
    flipMotion=null;scrim.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,turn,tilt,moved:false}
  });
  scrim.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    turn=drag.turn+dx*.009;tilt=clamp(drag.tilt+dy*.006,-.9,.9)
  });
  scrim.addEventListener('click',e=>{if(drag?.moved)e.stopImmediatePropagation();drag=null},true);
  for(const end of ['pointerup','pointercancel'])scrim.addEventListener(end,()=>{const last=drag;setTimeout(()=>{if(last===drag)drag=null},0)});
  const packaged=new WeakMap(),opened=new WeakMap(),stocked=new WeakMap();
  // shelf=true builds the same model with fewer segments for the shelf stock.
  // Cartons without a photo get a printed front panel, not a picture of a whole package.
  const cartonPrints=new Map();
  function cartonPrint(it){
    if(cartonPrints.has(it))return cartonPrints.get(it);
    const cv=document.createElement('canvas');cv.width=384;cv.height=544;
    const g=cv.getContext('2d'),c=it.c||'#e5cc9e';
    g.fillStyle=c;g.fillRect(0,0,384,544);
    g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,0,384,70);g.fillRect(0,500,384,44);
    g.fillStyle='#fff8e6';g.beginPath();g.roundRect(26,96,332,380,26);g.fill();
    // A heap of grains in the product colour.
    for(let i=0;i<70;i++){
      const a=i*2.4,r=Math.sqrt(i)*9;
      g.fillStyle=i%3?c:'rgba(90,60,30,.55)';g.beginPath();
      g.ellipse(192+Math.cos(a)*r*1.6,392+Math.sin(a)*r*.55,11,6,a,0,7);g.fill()
    }
    g.fillStyle='#3a2716';g.textAlign='center';
    g.font='900 '+(it.n.length>3?64:84)+'px Microsoft JhengHei,PingFang TC,sans-serif';g.fillText(it.n,192,240,300);
    g.font='bold 22px Arial';g.fillText('CORNER 24',192,292);
    g.fillStyle='#fff8e6';g.font='bold 22px Arial';g.fillText(it.g?'930 mL':'400 mL',192,530);
    const m=new T.MeshStandardMaterial({map:new T.CanvasTexture(cv),roughness:.5});m.map.anisotropy=4;
    cartonPrints.set(it,m);return m
  }
  function build(it,eating,shelf=false){
    const cache=shelf?stocked:eating?opened:packaged,S=n=>shelf?Math.max(8,n>>2):n;
    if(cache.has(it))return cache.get(it);
    const p=new T.Group(),k=it.k,base=material(it.c||'#efe1bb'),paper=material(0xfff6df),cap=material(it.lc||0xe0b74f);
    const fresh=surfaces.fresh(it);
    if(fresh){
      const model=fresh.g.clone(),w=fresh.tilt?1.39:1.14;
      model.scale.setScalar(w/fresh.w);model.rotation.x=fresh.tilt;p.add(model);
      const entry={p,w};cache.set(it,entry);return entry
    }
    const noodle=k==='cup'||k==='bowl';
    if(noodle)lidArt(it);
    const map=new T.CanvasTexture(noodle?it._lidCv:art({...it,c:it.c||'#e5cc9e'},512));map.anisotropy=4;
    const photo=surfaces.label(it);
    const ink=photo?new T.MeshStandardMaterial({map:photo,roughness:.43,emissiveMap:photo,emissive:0x363636}):new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    let w=1.03;
    if(noodle||k==='oden'){
      w=1.31;
      mesh(p,new T.CylinderGeometry(.655,.51,.68,S(56)),base);
      mesh(p,new T.CylinderGeometry(.661,.663,.055,S(56)),paper,0,.328);
      mesh(p,new T.CylinderGeometry(.54,.535,.048,S(56)),paper,0,-.28);
      mesh(p,new T.CircleGeometry(.658,S(64)),ink,0,.36).rotation.x=-Math.PI/2;
      if(photo)mesh(p,new T.CylinderGeometry(.651,.524,.59,S(48),1,true,-1.23,2.46),ink);
      p.rotation.x=.76
    }else if(k==='bottle'||k==='can'){
      // it.tin: a squat food tin with a full-width pull-ring lid, not a drink can.
      const bottle=k==='bottle',tin=!!it.tin;w=bottle?.57:tin?.92:.74;
      const h=bottle?1.04:tin?.6:1.18,r=w*.5,bandH=tin?.42:.62;
      if(bottle&&!shelf)heldBottle(p,it,cap,mesh,handLight);
      else{
        mesh(p,new T.CylinderGeometry(r,r,h,S(48)),base);
        if(bottle){mesh(p,new T.CylinderGeometry(.127,r,.24,S(40)),base,0,.64);mesh(p,new T.CylinderGeometry(.135,.135,.16,S(36)),cap,0,.83)}
        for(const s of [-1,1])mesh(p,new T.TorusGeometry(r*.98,.018,shelf?4:8,S(48)),paper,0,s*h*.485).rotation.x=Math.PI/2;
      }
      const label=document.createElement('canvas');label.width=768;label.height=256;
      const g=label.getContext('2d');g.fillStyle=it.lc||it.c;g.fillRect(0,0,768,256);g.fillStyle='#fff7d7';g.fillRect(0,39,768,178);
      g.fillStyle='#172d36';g.textAlign='center';g.font='900 47px Microsoft JhengHei,sans-serif';g.fillText(it.n,384,132,300);g.font='bold 19px Arial';g.fillText('CORNER   24',384,178);
      if(bottle&&!shelf){
        g.fillStyle='#fff8e9';g.fillRect(222,28,324,199);g.fillStyle='#26292c';
        g.font='bold 26px Microsoft JhengHei';g.fillText(it.n,384,67,265);
        g.font='16px Arial';g.fillText('CORNER 24   /   TAIPEI',384,94);
        for(let i=0;i<67;i++)g.fillRect(252+i*4,109,1+(i*7%3),74);
        g.font='17px monospace';g.fillText('4  712400  00024'+it.p%10,384,207)
      }
      const band=mesh(p,new T.CylinderGeometry(r+.004,r+.004,bandH,S(56),1,true),new T.MeshPhongMaterial({map:new T.CanvasTexture(label)}));
      if(!bottle||shelf)band.rotation.y=Math.PI;
      if(photo){
        // The photo keeps its 1.5:1 shape on a tin's shorter band.
        const arc=tin?1.5*bandH/r:2.58;
        mesh(p,new T.CylinderGeometry(r+.009,r+.009,bandH+.01,S(48),1,true,-arc/2,arc),ink);
      }
      if(bottle){if(!shelf)for(let i=0;i<34;i++){
        const a=i*2*Math.PI/34;
        mesh(p,rbox(.01,.123,.009,.003),cap,.136*Math.sin(a),.83,.136*Math.cos(a)).rotation.y=a
      }}
      else if(tin){
        mesh(p,new T.CylinderGeometry(r*.94,r*.94,.02,S(48)),chrome,0,h/2);
        const score=mesh(p,new T.TorusGeometry(r*.8,.008,4,S(48)),chrome,0,h/2+.012);score.rotation.x=Math.PI/2;
        const ring=mesh(p,new T.TorusGeometry(.1,.016,shelf?4:8,S(24)),chrome,0,h/2+.02,r*.5);ring.rotation.x=Math.PI/2
      }else{
        mesh(p,new T.CylinderGeometry(r*.94,r*.94,.02,S(48)),chrome,0,h/2);
        const tab=mesh(p,new T.TorusGeometry(.083,.018,shelf?4:8,S(24)),chrome,0,h/2+.02,.044);
        tab.rotation.x=Math.PI/2;tab.scale.x=.65
      }
    }else if(k==='carton'){
      // Gable-top and brick cartons, in the cooler's proportions scaled to hand size.
      const gable=!!it.g,K=gable?4.45:8.06,h=(gable?.2:.16)*K,d=(gable?.13:.07)*K;
      w=(gable?.15:.11)*K;
      mesh(p,rbox(w,h,d,.012*K),base);
      mesh(p,new T.PlaneGeometry(w*.94,h*.88),photo?ink:cartonPrint(it),0,-.02*h,d/2+.004);
      if(gable){
        mesh(p,rbox(w*.998,.092*K,.092*K,.004*K),base,0,h/2).rotation.x=Math.PI/4;
        mesh(p,rbox(w,.025*K,.012*K,.002*K),base,0,h/2+.078*K)
      }else mesh(p,rbox(w*1.01,.012*K,d*1.02,.004*K),paper,0,h/2)
    }else if(k==='cash'&&it.n==='NT$ 1000'){
      w=1.42;mesh(p,new T.PlaneGeometry(w,.676),new T.MeshBasicMaterial({map:thousand,side:T.DoubleSide}))
    }else if(k==='card'||k==='cash'){
      w=1.26;mesh(p,rbox(w,.76,.035,.016),base);
      const card=document.createElement('canvas');card.width=512;card.height=308;
      const ctx=card.getContext('2d');ctx.fillStyle=it.c;ctx.fillRect(0,0,512,308);
      ctx.fillStyle='#f1cc81';ctx.fillRect(32,107,83,61);ctx.font='bold 36px Arial';ctx.fillText(it.n,32,65);
      ctx.font='26px monospace';ctx.fillText('TAIPEI     •     0024',32,255);
      mesh(p,new T.PlaneGeometry(1.23,.73),new T.MeshBasicMaterial({map:new T.CanvasTexture(card)}),0,0,.02)
    }else if(k==='chop'){
      w=.24;
      for(const s of [-1,1])mesh(p,new T.CylinderGeometry(.024,.04,1.74,12),base,s*.046,0,0).rotation.z=-s*.035;
      mesh(p,rbox(.186,1.02,.09,.01),paper,0,-.28,0)
    }else if(k==='coffee'){
      w=.78;mesh(p,new T.CylinderGeometry(.39,.29,1.1,48),paper);
      mesh(p,new T.CylinderGeometry(.361,.33,.38,48),cloth);
      mesh(p,new T.CylinderGeometry(.39,.41,.11,48),rib,0,.58,0)
    }else if(k==='egg'){w=.65;oval(p,base,0,0,0,.325,.422,.325)}
    else if(k==='dog'){w=.38;oval(p,base,0,0,0,.19,.77,.19)}
    else{
      const flat=['slip','mag','paper'].includes(k),tray=['bento','pasta','roll'].includes(k);
      w=tray?1.38:flat?.88:1.04;
      // Snack boxes face out square like their print; daily goods are flat blister cards.
      const h=tray?1.06:k==='box'?.94:1.29,d=flat?.034:tray?.28:k==='box'?.38:surfaces.daily.has(it)?.23:.43;
      if(k==='bag'&&photo){
        const seam=new T.MeshStandardMaterial({color:it.c,roughness:.37,metalness:.08});
        const info=document.createElement('canvas');info.width=384;info.height=512;
        const g=info.getContext('2d');
        g.fillStyle=it.c;g.fillRect(0,0,384,512);
        g.fillStyle='#fff7e6';g.fillRect(37,66,310,365);
        g.fillStyle='#25201c';g.font='bold 26px sans-serif';g.fillText(it.n,55,113,267);
        g.font='bold 17px sans-serif';g.fillText('CORNER 24     /     TAIPEI',55,145);
        g.fillRect(55,163,275,4);
        for(let i=0;i<8;i++)g.fillRect(55,186+i*13,190+(i*51)%88,4);
        for(let i=0;i<73;i++)g.fillRect(69+3.27*i,324,1+(i*17%7)/3,57);
        g.font='16px monospace';g.fillText('C24   LOT   03   00'+it.p,96,402);
        const reverse=new T.MeshStandardMaterial({map:new T.CanvasTexture(info),roughness:.46});
        const shape=surfaces.foil(w,h,d,eating);
        mesh(p,shape,[seam,seam,seam,seam,ink,reverse]);
        if(eating){
          const lining=material(0x817873,39);lining.side=T.BackSide;
          // A single-material mesh ignores groups. Exclude the lid from its index too.
          const inner=shape.clone(),indices=shape.index.array;
          inner.setIndex(shape.groups.flatMap(g=>Array.from(indices.subarray(g.start,g.start+g.count))));
          mesh(p,inner,lining);
          const toast=material(0xd99135),corn=material(0xffca62);
          for(let i=0;i<14;i++){
            const piece=oval(p,i%3?corn:toast,(i%7-3)*.127,.524+.032*Math.sin(i*7),i<7?.075:-.072,.089,.062,.047);
            piece.rotation.set(.4*i,.28*Math.sin(i),.6*i)
          }
        }
      }else{
      mesh(p,rbox(w,h,d,flat?.012:.065),base);
      mesh(p,new T.PlaneGeometry(w*.98,h*.94),ink,0,0,d/2+.003);
      }
    }
    const entry={p,w};cache.set(it,entry);return entry
  }
  function gesture(it,action='take',source){
    if(!it)return;
    const prop=build(it,action==='use'&&it.k==='bag');object.clear();object.add(prop.p);
    sourceMesh=source||null;flipMotion=null;current=it;width=prop.w*.5;elapsed=0;mode=action;turn=tilt=0;
    origin.set(.15,.05,0);
    if(source){source.getWorldPosition(origin);origin.project(camera);if(origin.z>1)origin.set(0,0,0)}
    origin.x=clamp(origin.x,-.74,.74);origin.y=clamp(origin.y,-.55,.55);
    noise(.13,790,.055)
  }
  const tongs=group(rig),chrome=material(0xb3b4b2,76);
  // Roll the tongs so both jaws remain visible from the player's viewpoint.
  const jaws=[-1,1].map(sign=>{
    const jaw=group(tongs);
    const shank=mesh(jaw,rbox(1,.039,.093,.015),chrome);
    const neck=mesh(jaw,rbox(.445,.039,.093,.015),chrome,.219,0,0);
    const pad=mesh(jaw,rbox(.187,.042,.153,.019),chrome);
    for(let j=-2;j<=2;j++)oval(pad,chrome,j*.036,-sign*.016,0,.021,.014,.068);
    return {sign,jaw,pad,shank,neck}
  });

  tongs.position.set(0,.108,0);
  const hinge=.97;
  let halfGap=.2;
  function squeeze(extra){
    const gap=halfGap+extra;
    for(const {sign,jaw,pad,shank,neck} of jaws){
      jaw.position.set(0,sign*gap,0);
      // Keep the tips parallel until clear of the widest slice.
      const start=neck.position.x*2;
      shank.position.set((start+hinge)*.5,sign*(.022-gap)*.5,0);
      shank.scale.x=Math.hypot(hinge-start,gap-.022)+.013;
      shank.rotation.z=Math.atan2(sign*(.022-gap),hinge-start);
      pad.position.y=-sign*.008
    }
  }
  let destination=null,transferring=false;
  const landing=new T.Vector3();
  function serve(source,key,bowl){
    if(!source)return;
    destination=bowl;transferring=!!bowl;
    const copy=source.clone();copy.visible=true;
    copy.position.copy(tongs.position);
    copy.scale.multiplyScalar(key==='dog'?5.55:5);
    tongs.rotation.x=key==='egg'?.24:.115;
    copy.rotation.set(tongs.rotation.x,0,key==='dog'?Math.PI/2:0);
    if(key==='dog')copy.rotateX(-.82);
    // Measure the actual thickness across the bite, including the flat oden slices.
    const normal=V(0,1,0).applyQuaternion(tongs.quaternion);
    const vertices=copy.geometry.attributes.position,pt=V();
    halfGap=0;
    for(let i=0;i<vertices.count;i++){
      pt.fromBufferAttribute(vertices,i).multiply(copy.scale).applyQuaternion(copy.quaternion);
      halfGap=Math.max(halfGap,Math.abs(pt.dot(normal)))
    }
    halfGap+=.032;
    object.clear();object.add(copy);
    current=source;mode='serve';elapsed=0;turn=tilt=0;
    basket=state().player.basket.slice();noise(.08,1250,.05)
  }
  let touchPoint=null;
  function cancelPress(){touchPoint=null;if(mode==='press'){current=null;mode=''}}
  function press(side,button){
    touchPoint=button?.isVector3?button.clone():null;
    current=true;mode='press';elapsed=0;origin.set(side,.12,0);if(button&&!touchPoint)button.getWorldPosition(origin).project(camera);noise(.074,1240,.035)
  }
  function reset(){
    dinner.reset();noodles.reset();rig.visible=true;
    flipMotion=sourceMesh=null;touchPoint=null;current=previous=drag=null;mode='';lastState='';basket=state().player?.basket.slice()||[];
    uniforms.focus.value=0;stage.classList.remove('examining');object.clear()
  }
  function renderScene(dt,night,focused=false,walking=false){
    const target=walking?walkRT:rt;
    if(uniforms.image.value!==target.texture){
      (walking?rt:walkRT).setSize(1,1);
      uniforms.image.value=target.texture;uniforms.depth.value=target.depthTexture;
    }
    uniforms.walking.value=walking;
    uniforms.profile.value=state().look;
    const size=R.getDrawingBufferSize(new T.Vector2()),pixels=size.x*size.y;
    // Supersample fine print and metal edges on low-DPI displays. Keep
    // higher-density devices at native resolution within the existing cap.
    const detail=walking?Math.max(1,Math.min(1.5/R.getPixelRatio(),Math.sqrt(1650000/pixels))):1;
    const scale=Math.min(focused?.5:detail,Math.sqrt(3200000/pixels));
    const rw=Math.round(size.x*scale),rh=Math.round(size.y*scale);
    if(rw!==target.width||rh!==target.height)target.setSize(rw,rh);
    uniforms.px.value.set(1/rw,1/rh);uniforms.night.value=night;
    uniforms.focus.value+=((focused?1:0)-uniforms.focus.value)*Math.min(1,dt*10);
    camera.updateMatrixWorld();
    uniforms.vp.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    uniforms.inv.value.copy(uniforms.vp.value).invert();
    R.setRenderTarget(target);
    if(!uniforms.depthUnit.value){
      const gl=R.getContext(),bits=gl.getParameter(gl.DEPTH_BITS)||16;
      uniforms.depthUnit.value=1/(2**Math.min(bits,24)-1);
    }
    R.render(scene,camera);R.setRenderTarget(null);R.render(pass,screen);
  }
  function render(dt,w,h,step){
    const {player:p,running,shelfFocus,night,reduced}=state(),m=shelfFocus?.mesh;
    const warm=Math.exp(-Math.abs(p.x+4.7)*.82),cool=Math.exp(-Math.abs(p.z+3.9)*.95);
    const exposure=1-.28*night*T.MathUtils.smoothstep(p.z,4.72,6.4);
    handLight.value.setRGB(.975+warm*.115-cool*.12,.984+warm*.016+cool*.045,1.01-warm*.123+cool*.13).multiplyScalar(exposure);
    light.color.copy(handLight.value);
    if(running){clock+=dt;elapsed+=dt*(reduced?3:1)}
    if(m&&m!==previous)gesture(m.userData.it,'inspect',m);
    else if(previous&&!m){
      flipMotion=null;returnFrom=Math.min(.74,elapsed);
      turn=Math.atan2(Math.sin(turn),Math.cos(turn));
      mode=p.basket.length>basket.length?'stash':'return';elapsed=0;noise(.16,510,.08)
    }else if(p.basket.length>basket.length&&!touchPoint)gesture(p.basket.at(-1),'take');
    if(p.state!==lastState&&p.cur?.it&&['eating','reading','steep','smoking'].includes(p.state))gesture(p.cur.it,'use');
    lastState=p.state;previous=m;basket=p.basket.slice();
    stage.classList.toggle('examining',!!m);
    if(flipMotion&&running){
      const f=flipMotion;
      f.t+=dt*(reduced?3:1);
      turn=T.MathUtils.lerp(f.start,f.end,smooth(f.t/.64));
      if(f.t>=.64)flipMotion=null
    }
    // Scrub one reach/lift curve backwards to put the same object back.
    const returning=mode==='return',motion=returning?Math.max(0,returnFrom-elapsed):elapsed;
    const lifted=returning?sourceMesh:m;
    const liftGrip=smooth((smooth(motion/.36)-.52)*2.1);
    const hideSource=lifted?.visible&&liftGrip>.26;
    if(hideSource)lifted.visible=false;
    const onTray=mode==='serve'&&elapsed<.245&&!current.visible;
    if(onTray)current.visible=true;
    renderScene(dt,night,!!m,true);
    if(hideSource)lifted.visible=true;
    if(p.arrested)return;
    if(onTray)current.visible=false;
    lens.aspect=w/h;lens.updateProjectionMatrix();
    const eatingNoodles=noodles.pose(p,lens.aspect,dt,running,reduced);
    if(dinner.pose(p,lens.aspect,reduced)||eatingNoodles){
      rig.visible=false;current=null;mode='';
      R.autoClear=false;R.clearDepth();R.render(arms,lens);R.autoClear=true;return
    }
    rig.visible=true;
    const small=w/h<1.05,breath=reduced?0:Math.sin(clock*2.12)*.016;
    const serving=mode==='serve';
    tongs.visible=serving;
    const textured=mode==='press'?!!pointMap.image:!!gripMap.image;
    pointer.visible=textured&&mode==='press';
    right.hand.visible=left.hand.visible=!textured;
    for(const grip of grips)grip.visible=textured&&!serving&&!pointer.visible;
    if(mode==='press'){
      if(touchPoint)origin.copy(touchPoint).project(camera);
      const push=touchPoint?smooth(elapsed/.21)*(1-smooth((elapsed-.31)/.21)):Math.sin(Math.PI*clamp(elapsed/.46,0,1));
      rig.scale.setScalar(Math.min(.59,lens.aspect*.9));rig.rotation.set(0,0,0);
      const yTarget=origin.y*1.65;
      const scale=Math.min(.91,lens.aspect*1.15);
      rig.scale.setScalar(scale);
      rig.position.set(origin.x*lens.aspect*1.65+.28*(1-push),yTarget-2.36*(1-push),.22*(1-push));
      pointer.position.set(.354,-.319,0);
      right.hand.position.set(.22,0,0);right.hand.rotation.set(.27,-.16,-.79);right.pose(.23,true);
      left.hand.position.set(-2,-4,0);object.visible=false;
      if(elapsed>=(touchPoint?.52:.46))cancelPress();
      R.autoClear=false;R.clearDepth();R.render(arms,lens);R.autoClear=true;return
    }
    if(serving){
      const reach=smooth(elapsed/.19),close=smooth((elapsed-.14)/.125);
      const up=smooth((elapsed-.265)/.255),drop=smooth((elapsed-.68)/.29);
      const scale=Math.min(.93,lens.aspect*1.14);
      current.getWorldPosition(origin).project(camera);
      const carry=destination?smooth((elapsed-.56)/.255):0;
      const size=scale*(.81+.19*up-.26*carry);
      rig.scale.setScalar(size);
      rig.rotation.set(0,0,-up*.21);
      rig.position.set(origin.x*lens.aspect*1.65*(1-up)-.22*up,
        origin.y*1.65*(1-up)-size*.108-2.6*(1-reach)+.34*up,0);
      if(destination){
        destination.getWorldPosition(landing);landing.y+=.082;landing.project(camera);
        rig.position.x=T.MathUtils.lerp(rig.position.x,landing.x*lens.aspect*1.65-.015,carry);
        rig.position.y=T.MathUtils.lerp(rig.position.y,landing.y*1.65-size*.108,carry)
          +.12*Math.sin(Math.PI*carry)-2.4*smooth((elapsed-.83)/.14);
        transferring=elapsed<.815;
      }else rig.position.y-=2.8*drop;
      squeeze(.135*(1-close)+.12*(destination?smooth((elapsed-.79)/.08):0));
      object.visible=elapsed>=.245&&(!destination||transferring);
      object.rotation.set(0,0,0);
      if(textured){
        const tool=grips[0];tool.visible=true;
        tool.position.set(.88,.068,.018);tool.rotation.set(.03,-.09,-.12);
        tool.morphTargetInfluences[0]=1-close
      }
      right.hand.position.set(.9,-.076,.1);right.hand.rotation.set(0,-.08,.19);right.pose(.42+.5*reach);
      left.hand.position.set(-1,-2.8,0);
      if(drop>=1){current=null;mode=''}
      R.autoClear=false;R.clearDepth();R.render(arms,lens);R.autoClear=true;
      return
    }
    const release=mode==='stash'||mode==='return';
    const reach=mode==='stash'?1:smooth(motion/.36),lift=mode==='stash'?1:smooth((motion-.28)/.46);
    // Keep purchases in the hands throughout a meal or reading break.
    const seatedUse=mode==='use'&&['reading','eating','steep'].includes(p.state);
    const out=returning?smooth(elapsed/Math.max(.001,returnFrom)):release?smooth(elapsed/.46):mode==='inspect'||seatedUse?0:smooth((elapsed-1.04)/.46);
    const active=current&&out<1;
    if(!active){current=null;mode=''}
    const retract=mode==='return'?out:0;
    const grip=mode==='stash'?1:liftGrip,hold=lift;
    const shelfMotion=sourceMesh&&(mode==='inspect'||returning);
    let scaleHand=Math.min(1,lens.aspect*1.32);
    const span=shelfMotion?(lens.position.z+1.25)*Math.tan(lens.fov*Math.PI/360):1.42;
    if(shelfMotion&&hold<1){
      sourceMesh.getWorldPosition(origin).applyMatrix4(camera.matrixWorldInverse);
      const distance=Math.max(.1,-origin.z);
      origin.applyMatrix4(camera.projectionMatrix);
      const item=surfaces.fresh(current);
      if(item){
        const start=span*item.w/(2*width*distance*Math.tan(camera.fov*Math.PI/360));
        scaleHand=T.MathUtils.lerp(clamp(start,.25,1),scaleHand,hold)
      }
    }
    const targetX=origin.x*span*lens.aspect,targetY=origin.y*span;
    rig.scale.setScalar(scaleHand);
    const bite=seatedUse&&p.state==='eating'&&!reduced;
    const cycle=bite?elapsed%2.85:elapsed;
    const tip=mode==='sip'||bite?Math.sin(Math.PI*smooth((cycle-.57)/.92)):0;
    const sidePanel=!stage.querySelector('#shelfv').classList.contains('hide')||document.body.classList.contains('bag-open');
    rig.position.set(targetX*(1-hold)+(small?0:sidePanel?-.91:-.42)*hold,
      targetY*(1-hold)+(small?.36:.11)*hold+breath-(out-retract)*2.6,
      -1.25*(1-hold)+tip*.72);
    rig.position.y+=tip*.21;
    if(shelfMotion)rig.position.y-=4*(1-smooth(motion/.215));
    if(seatedUse)rig.position.y+=hold*(-.88+.58*tip);
    rig.rotation.y=hold*(reduced?0:Math.sin(clock*1.65)*.13);
    rig.rotation.z=-.07*hold+.24*(out-retract);
    object.visible=!!active&&grip>.26;
    const spin=turn*hold;
    object.rotation.y=(1-hold)*(shelfMotion?0:.46)+spin;
    object.rotation.x=tilt*hold-(shelfMotion?(surfaces.fresh(current)?.tilt||0)*(1-hold):0)+tip*(bite?.18:.84)+(seatedUse&&current?.k==='bag'?.39*lift:0);
    const open=1-grip;
    const round=['bottle','can','cup','bowl','coffee','egg','dog'].includes(current?.k);
    for(const [hand,s] of [[right,1],[left,-1]]){
      if(!textured)hand.pose(grip);
      const depth=({bag:.21,card:.02,vac:.125,onsen:.22,bento:.235})[current?.k]??.19;
      const radius=round?width:
        Math.hypot(width*Math.cos(spin),depth*Math.sin(spin));
      const lag=s<0?.063*Math.sin(Math.PI*reach):0;

      const travel=width*depth/Math.max(radius,.02);
      const contact=round?0:clamp((depth*depth-width*width)*Math.sin(spin)*Math.cos(spin)/Math.max(radius,.03),-.28,.28);
      if(textured){
        const held=grips[s>0?0:1];
        const stagger=s<0?.12:0;
        const ready=smooth((reach-stagger)/(1-stagger));
        const spread=.19*(1-ready)+open*.105;
        const surface=round?Math.min(.3,width*.73):Math.min(.33,travel);
        held.position.set(s*(radius+spread),-.069-stagger*1.45-(1-ready)*2.18,
          surface-.18+s*contact*.73+(current?.k==='bento'?.055:0));
        held.rotation.set(-.09+.14*tilt,s*(.046+.18*open)+(round?0:.32*Math.sin(2*spin)),
          s*(.02-.22*open)+(s>0?.06:-.106));
        held.morphTargetInfluences[0]=open;
        continue
      }
      hand.hand.position.set(s*(radius+.065+open*.29),-.15-(s<0?.17:0)-1.95*(1-reach)-lag,
        .11+(travel-depth)*.21+s*contact*.74);
      hand.hand.rotation.set(0,0,s*(.22+open*.27));
      hand.hand.rotation.y=-s*.22+.28*Math.sin(2*spin)
    }
    if(!active)return;
    R.autoClear=false;R.clearDepth();R.render(arms,lens);R.autoClear=true
  }
  // Shelf stock: the hand model merged per material, in the model's own frame (no hand tilt).
  const stockParts=new WeakMap();
  function stock(it){
    if(stockParts.has(it))return stockParts.get(it);
    const {p}=build(it,false,true),own=new T.Matrix4(),byMaterial=new Map();
    p.updateMatrixWorld(true);own.copy(p.matrixWorld).invert();
    p.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(own,o.matrixWorld));
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);
      byMaterial.get(o.material).push(g)
    });
    const box=new T.Box3(),parts=[...byMaterial].map(([material,list])=>{
      const geometry=new T.BufferGeometry();
      for(const name of ['position','normal','uv']){
        const all=new Float32Array(list.reduce((n,g)=>n+g.attributes[name].array.length,0));
        let at=0;for(const g of list){all.set(g.attributes[name].array,at);at+=g.attributes[name].array.length}
        geometry.setAttribute(name,new T.BufferAttribute(all,name==='uv'?2:3))
      }
      list.forEach(g=>g.dispose());geometry.computeBoundingBox();box.union(geometry.boundingBox);
      return {geometry,material}
    });
    const entry={parts,box};stockParts.set(it,entry);return entry
  }
  // Hand rig and screen pass, for the loader's shader warm-up.
  function compile(run){run(arms,lens);run(pass,screen)}
  return {render,renderScene,stock,compile,gesture,serve,press,cancelPress,reset,flip,makeGrip:()=>grips[0].clone(),get transferring(){return mode==='serve'&&transferring}}
}
