// Eye-level cameras include the ceiling and street. Only the cutaway camera
// shows the floating aisle labels and the shortened stretch of pavement.
const SHOP_EYE=3,SHOP_MAP=4;

// Fixed lighting rig for the enamel, chrome, glazing and box laminates. The
// reflection capture is independent of the shop camera, and is baked only once.
function shopReflections(renderer,scene){
  const T=THREE;
  if(!renderer.capabilities.isWebGL2&&!renderer.extensions.has('OES_texture_half_float'))return;
  const studio=new T.Scene(),panel=new T.PlaneGeometry(1,1);
  studio.background=new T.Color(.048,.058,.07);
  function card(x,y,z,w,h,r,g,b){
    const o=new T.Mesh(panel,new T.MeshBasicMaterial({color:new T.Color(r,g,b),side:T.DoubleSide}));
    o.position.set(x,y,z);o.lookAt(0,0,0);o.scale.set(w,h,1);studio.add(o)
  }
  for(const x of [-4,0,4])for(const z of [-3,0,3])card(x,3.1,z,.48,1.84,2.05,2.14,2.21);
  card(-6,.6,0,6,1.75,.38,.245,.14);
  card(0,.4,5,9,2.6,.23,.32,.41);
  card(0,-2,0,10,9,.105,.097,.087);
  for(let i=-3;i<=3;i++)card(i*1.36,.1,-4.55,.19,2.3,.49,.67,.81);
  const pm=new T.PMREMGenerator(renderer);
  scene.environment=pm.fromScene(studio,.02,.1,30).texture;
  pm.dispose();panel.dispose();studio.children.forEach(o=>o.material.dispose())
}

// Three spatial scales keep wear in the surface as the player approaches.
// Red = stone fleck, green = glaze roughness, blue = fine normal height.
function shopGrain(T){
  const n=512,rgba=new Uint8Array(n*n*4);
  let seed=248961;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const field=new Float32Array(n*n);
  for(let size=4;size<=256;size*=2){
    const a=Float32Array.from({length:size*size},()=>random()-.5);
    const at=(x,y)=>a[(y%size)*size+x%size];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=i*size/n,y=j*size/n,u=x|0,v=y|0,s=x-u,t=y-v;
      const k=s*s*(3-2*s),h=t*t*(3-2*t);
      field[j*n+i]+=((at(u,v)*(1-k)+at(u+1,v)*k)*(1-h)+(at(u,v+1)*(1-k)+at(u+1,v+1)*k)*h)/Math.pow(size,.17)
    }
  }
  const byte=x=>Math.max(0,Math.min(255,x));
  for(let i=0;i<field.length;i++){
    const speck=random(),salt=speck<.026?-70:speck>.987?61:0;
    rgba[4*i]=byte(132+field[i]*90+salt+(random()-.5)*40);
    rgba[4*i+1]=byte(132+field[i]*158+(random()-.5)*28);
    rgba[4*i+2]=byte(128+field[i]*64+salt+(random()-.5)*110);
    rgba[4*i+3]=255
  }
  const tex=new T.DataTexture(rgba,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  return tex
}

// Shared print response for both projection types. Preserve the midtones on
// labels while rolling off the white lights and keeping the blacks open.
const shopFilm=`
vec3 film(vec3 c,vec2 uv,float profile,float night){
  vec3 lum=vec3(.2126,.7152,.0722);
  float l=dot(c,lum);
  float shadows=1.-smoothstep(.03,.46,l);
  vec3 tint;
  if(profile<.5){
    tint=mix(vec3(1.055,1.012,.948),vec3(1.012,1.,.988),night);
    c=c*tint+vec3(.002,.011,.018)*shadows;
  }else if(profile<1.5){
    c=c*vec3(.895,1.,1.075)+vec3(.001,.025,.051)*shadows;
    c+=vec3(.109,.03,-.042)*l*l;
  }else{
    c=c*vec3(1.084,.945,.94)+vec3(.04,.01,.057)*shadows;
    c+=vec3(.03,.012,-.028)*l;
  }
  c=mix(vec3(dot(c,lum)),c,.92);
  c=max(c-.022,0.)*1.12;
  c=min(c,vec3(.73))+.27*(1.-exp(-max(c-.73,0.)*4.36));
  vec2 d=uv-.5;
  c*=1.-smoothstep(.045,.55,dot(d,d))*(.16+.04*night);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  return max(c,vec3(.009,.014,.018))+(grain-.5)*(profile>1.5?.021:.009);
}`;

