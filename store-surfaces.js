// A store-space irradiance field. Bake light transport once, never per frame.
function storeSurfaces(T,cats){
  const N=128,stride=3*N;
  const source=new Float32Array(N*stride),bounce=new Float32Array(source.length);
  const solid=new Uint8Array(N*N),data=new Uint8Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+.5)/8-8,z=(j+.5)/8-8,k=j*N+i;
    const aisle=Math.abs(x-3*Math.round(x/3));
    solid[k]=+(x< -6.95||x>7.5||Math.abs(z)>5||
      (x>-2&&x<5&&aisle>1&&z> -2.65&&z<.88)||
      (x< -4.5&&x> -5.6&&z> -1&&z<3.4));
    // The cooler door mullions are 1.2 m apart. A warmer pool comes from the
    // hot cabinet, while the ceiling panels are 1.87 m long and only .49 m wide.
    const mullion=x-.5-1.2*Math.round((x-.5)/1.2);
    const cool=Math.exp(-Math.abs(z+3.92)*2.1)*(x>-.1&&x<6.65?.76+.48*Math.exp(-mullion*mullion*18):.4);
    const warm=Math.exp(-Math.hypot(x+4.45,z-1.3)*.83)+.42*Math.exp(-Math.hypot(x+4.6,z+2.55)*1.35);
    const panel=Math.exp(-1.15*Math.max(0,aisle-.245)**2-.76*Math.max(0,Math.abs(z-3*Math.round(z/3))-.935)**2);
    source.set([.18+.34*panel+.51*warm+.1*cool,.19+.36*panel+.27*warm+.47*cool,
      .21+.36*panel+.09*warm+.62*cool],k*3)
    // Pack a soft mask of the three double-sided racks into the spare channel.
    const lip=Math.max(1.5-aisle-.45,Math.abs(z+1.1)-1.48,-2-x,x-5);
    data[k*4+3]=Math.round(255*(1-T.MathUtils.smoothstep(lip,0,.19)));
  }
  let field=source.slice(),next=bounce;
  for(let pass=0;pass<48;pass++){
    for(let j=1;j<N-1;j++)for(let i=j*N+1;i<(j+1)*N-1;i++)for(let c=0;c<3;c++){
      const k=i*3+c;
      next[k]=.084*source[k]+(solid[i]?.056:.229)*(field[k-3]+field[k+3]+field[k-stride]+field[k+stride])
    }
    ;[field,next]=[next,field]
  }
  for(let i=0;i<N*N;i++)for(let c=0;c<3;c++)data[i*4+c]=Math.min(255,255*field[i*3+c]);
  const light=new T.DataTexture(data,N,N);light.magFilter=light.minFilter=T.LinearFilter;light.needsUpdate=true;
  // Mipmapped surface finish. Fine draw lines in steel, scattered scuffs and
  // shallow undulations in the clear lacquer on printed packs. No RNG changes
  // to the simulation, no additional draw calls, one shared map per finish.
  function finishMap(brushed){
    const size=128,pixels=new Uint8Array(size*size*4);
    let seed=115;
    function grain(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5}
    for(let y=0;y<size;y++){
      const streak=grain()*46;
      for(let x=0;x<size;x++){
        const u=x*Math.PI*2/size,v=y*Math.PI*2/size;
        const tooth=brushed?streak+grain()*16:grain()*28+8*Math.cos(4*u+Math.sin(2*v))+7*Math.sin(6*v-u);
        const i=(y*size+x)*4;
        pixels[i+1]=Math.min(255,222+tooth+(grain()>.485?19:0));
        pixels[i+3]=255
      }
    }
    const map=new T.DataTexture(pixels,size,size);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
    return map
  }
  const brushed=finishMap(true),lacquer=finishMap(false);
  function lit(mat){
    if(mat.isMeshStandardMaterial&&!mat.roughnessMap&&mat.roughness<.65&&(mat.metalness>.3||mat.map)){
      mat.roughnessMap=mat.metalness>.3?brushed:lacquer;
      mat.roughness*=255/222
    }
    mat.onBeforeCompile=s=>{
      s.uniforms.storeLight={value:light};
      s.vertexShader='varying vec3 roomPoint;\n'+s.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vec4 storeLocal=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          storeLocal=instanceMatrix*storeLocal;
        #endif
        roomPoint=(modelMatrix*storeLocal).xyz;`);
      // Supply indirect light to the material BRDF. This keeps the unlit side
      // of a package darker and lets metallic surfaces reflect their environment.
      s.fragmentShader='uniform sampler2D storeLight;varying vec3 roomPoint;\n'+s.fragmentShader.replace('#include <lights_fragment_maps>',`
        #include <lights_fragment_maps>
        #ifdef RE_IndirectDiffuse
        vec3 shelfNormal=inverseTransformDirection(normal,viewMatrix);
        vec4 shelfBounce=texture2D(storeLight,(roomPoint.xz+.12*shelfNormal.xz)/16.+.5);
        float inside=(1.-smoothstep(4.7,5.5,abs(roomPoint.z)))*(1.-smoothstep(7.,7.7,abs(roomPoint.x)));
        float rack=shelfBounce.a*(1.-smoothstep(1.84,1.96,roomPoint.y));
        float tier=fract((roomPoint.y-.15)/.35);
        float recess=rack*(.28*(1.-smoothstep(.0,.21,tier))+.22*smoothstep(.7,1.,tier));
        float bounce=(.41+.34*smoothstep(.0,1.9,roomPoint.y))*(.94+.29*shelfNormal.y);
        irradiance+=PI*inside*(shelfBounce.rgb*bounce+rack*vec3(.067,.061,.048));
        irradiance*=1.-recess;
        #endif
      `)
    };
    return mat
  }
  const prints=new Map(),items=new Map();
  for(const cat of cats)cat.items.forEach((it,i)=>{
    const cell=cat.id==='noodle'?i+16:cat.id==='snack'?i:cat.id==='drink'?[7,8,8,9,10,11,12,13][i]:undefined;
    if(cell!=null)items.set(it,cell)
  });
  const atlas=new T.TextureLoader().load(storeCast.packages,()=>{
    for(const map of prints.values())map.needsUpdate=true
  });
  const noodleAtlas=new T.TextureLoader().load(storeCast.noodles,()=>{
    for(const map of prints.values())if(map.source===noodleAtlas.source)map.needsUpdate=true
  });
  const daily=new Map();
  function label(it){
    if(daily.has(it))return daily.get(it);
    const id=items.get(it);
    if(id==null)return null;
    if(!prints.has(id)){
      const t=(id>=16?noodleAtlas:atlas).clone();t.anisotropy=8;t.repeat.set(.245,id>=16?1/3-.005:.245);
      t.offset.set((id%4)*.25+.0025,(id>=16?(2-Math.floor((id-16)/4))/3:(3-Math.floor(id/4))*.25)+.0025);
      prints.set(id,t)
    }
    return prints.get(id)
  }
  // Inflated centre, crimped foil edges and heat-sealed seams. Artwork follows the folds.
  function foil(w,h,d,opened=false){
    // In the hands, keep the tear and seal sharp at close range. The stock
    // on the shelf shares one lower-resolution shape across every facing.
    const close=w>.5,geo=new T.BoxGeometry(w,h,d,close?54:26,close?48:28,2);
    const {position:p,normal:n,uv}=geo.attributes;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2/w,v=p.getY(i)*2/h,a=Math.abs(v),side=Math.abs(u);
      const z=p.getZ(i)*2/d;
      // Fold the edge colour around the narrow gusset instead of repeating a whole label.
      if(Math.abs(n.getX(i))>.9)uv.setXY(i,(u<0?.016:.949)+.035*uv.getX(i),.02+.96*uv.getY(i));
      if(Math.abs(n.getY(i))>.9)uv.setY(i,n.getY(i)>0?.986:.014);
      const torn=opened&&v>0,seal=torn?0:T.MathUtils.smoothstep(a,.67,.91);
      const gather=T.MathUtils.smoothstep(a,.35,.85)*(1-seal);
      // Film pulls diagonally inward from each corner before the weld.
      const fold=side-.59-.39*a+.043*u*v;
      const dart=(.17*Math.exp(-140*fold*fold)-.058*Math.exp(-75*(fold+.14)**2))*gather;
      const pleat=.016*Math.sin(31*u+4*v+Math.sin(7*v))+.023*Math.sin(17*u-6*v);
      const wobble=(.22+.68*side+gather)*pleat+.011*Math.sin(8*v+u*4);
      const crimp=seal*(.005*Math.cos(u*(close?80:36))+.006*Math.sin(5*u));
      const depth=.028+(1-seal)*(.99-.62*u**4-.14*v*v-dart+wobble);
      const gusset=(1-Math.abs(z))*side**8*(1-seal);
      const tear=torn?T.MathUtils.smoothstep(a,.79,1)*(.033+.012*Math.cos(65*u)+.014*u+.007*z):0;
      p.setXYZ(i,u*w*.5*(.956+.044*seal-.082*gusset+.015*Math.sin(5*v+.4)*side),
        h*.5*(v-tear+.006*(u*u-.5)*v),d*(z*depth*.5+crimp+.32*wobble))
    }
    if(opened)geo.groups.splice(2,1); // omit the crimped top
    geo.computeVertexNormals();return geo
  }
  return {light,lit,label,foil,daily}
}
