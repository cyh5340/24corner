// A store-space irradiance field. Bake light transport once, never per frame.
function storeSurfaces(T,cats){
  const N=128,stride=3*N;
  const source=new Float32Array(N*stride),bounce=new Float32Array(source.length);
  const solid=new Uint8Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+.5)/8-8,z=(j+.5)/8-8,k=j*N+i;
    const aisle=Math.abs(x-3*Math.round(x/3));
    solid[k]=+(x< -6.95||x>7.5||Math.abs(z)>5||
      (x>-2&&x<5&&aisle>1&&z> -2.65&&z<.88)||
      (x< -4.5&&x> -5.6&&z> -1&&z<3.4));
    const cool=Math.exp(-Math.abs(z+3.92)*2.1)*(x>-.1?1:.4);
    const warm=Math.exp(-Math.hypot(x+4.45,z-1.3)*.83);
    const panel=Math.exp(-.9*aisle**2-.36*(z-3*Math.round(z/3))**2);
    source.set([.18+.34*panel+.51*warm+.1*cool,.19+.36*panel+.27*warm+.47*cool,
      .21+.36*panel+.09*warm+.62*cool],k*3)
  }
  let field=source.slice(),next=bounce;
  for(let pass=0;pass<48;pass++){
    for(let i=N+1;i<N*N-N-1;i++)for(let c=0;c<3;c++){
      const k=i*3+c;
      next[k]=.084*source[k]+(solid[i]?.056:.229)*(field[k-3]+field[k+3]+field[k-stride]+field[k+stride])
    }
    ;[field,next]=[next,field]
  }
  const data=new Uint8Array(N*N*4);
  for(let i=0;i<N*N;i++)for(let c=0;c<4;c++)data[i*4+c]=c===3?255:Math.min(255,255*field[i*3+c]);
  const light=new T.DataTexture(data,N,N);light.magFilter=light.minFilter=T.LinearFilter;light.needsUpdate=true;
  function lit(mat){
    mat.onBeforeCompile=s=>{
      s.uniforms.storeLight={value:light};
      s.vertexShader='varying vec3 roomPoint;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nroomPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader='uniform sampler2D storeLight;varying vec3 roomPoint;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 shelfBounce=texture2D(storeLight,roomPoint.xz/16.+.5).rgb;
        float inside=(1.-smoothstep(4.7,5.5,abs(roomPoint.z)))*(1.-smoothstep(7.,7.7,abs(roomPoint.x)));
        totalEmissiveRadiance+=diffuseColor.rgb*shelfBounce*inside*(.47+.42*smoothstep(.0,1.9,roomPoint.y));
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
    const geo=new T.BoxGeometry(w,h,d,26,28,2),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2/w,v=p.getY(i)*2/h,a=Math.abs(v);
      // Fold the edge colour around the narrow gusset instead of repeating a whole label.
      const n=geo.attributes.normal,uv=geo.attributes.uv;
      if(Math.abs(n.getX(i))>.9)uv.setXY(i,.034+.035*uv.getX(i),.9+.05*uv.getY(i));
      if(Math.abs(n.getY(i))>.9)uv.setY(i,n.getY(i)>0?.986:.014);
      const seal=opened&&v>0?0:T.MathUtils.smoothstep(a,.66,.94);
      const wrinkle=Math.sin(u*39+3*v)*.019+Math.sin(u*19-v*8)*.031;
      p.setXYZ(i,u*w*.5*(.966+.034*seal),v*h*.5-(opened&&v>.99?.022+.012*Math.cos(65*u):0),
        p.getZ(i)*(.04+(1-seal)*(.97-.56*u**4-.16*v*v))+d*(wrinkle*(.18+a*a)+.013*Math.sin(v*142)*seal))
    }
    if(opened)geo.groups.splice(2,1); // omit the crimped top
    geo.computeVertexNormals();return geo
  }
  return {light,lit,label,foil,daily}
}
