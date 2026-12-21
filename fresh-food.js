// One physical package per SKU, shared by the cold case and the inspection rig.
function freshPackages(T,items,tex,rbox){
  const buildBento=createBentoBuilder(T);
  const cache=new Map(),photos=[],stock=new Map();
  const atlas=new T.TextureLoader().load('models/fresh-atlas.webp',()=>photos.forEach(m=>m.map.needsUpdate=true));
  const chicken=new T.TextureLoader().load('models/chicken-atlas.webp',()=>photos.slice(16).forEach(m=>m.map.needsUpdate=true));
  function photo(i){
    if(photos[i])return photos[i];
    const map=(i>=16?chicken:atlas).clone();map.anisotropy=4;
    map.repeat.set(.243,.243);map.offset.set((i%4)*.25+.0035,.7535-Math.floor(i/4)*.25);
    if(i>=16){map.repeat.set(1/3-.004,.996);map.offset.set((i-16)/3+.002,.002)}
    if(map.image?.complete)map.needsUpdate=true;
    return photos[i]=new T.MeshPhongMaterial({map,emissiveMap:map,emissive:0x353535,shininess:32,specular:0x242424})
  }
  function paint(color){
    if(!stock.has(color))stock.set(color,new T.MeshPhongMaterial({color,shininess:24}));
    return stock.get(color)
  }
  const film=new T.MeshPhongMaterial({color:0xebfcff,transparent:true,opacity:.09,depthWrite:false,specular:0xffffff,shininess:65});
  function make(it){
    const i=items.indexOf(it);
    if(i<0)return;
    if(cache.has(it))return cache.get(it);
    const g=new T.Group(),k=it.k,black=paint('#252326'),white=paint('#f9f5e5');
    const img=photo([0,0,0,0,2,3,2,2,3,4,5,6,8,9,10,11,16,13,1,7,0,0,0,14,15,15,17,18][i]);
    const accent=({16:'#216253',26:'#302b29',27:'#bb8018'})[i]||it.lc||['#a53622','#185b46','#c46820','#324d72','#963554'][i%5];
    const label=new T.MeshBasicMaterial({map:tex(512,216,c=>{
      c.fillStyle='#fff9ea';c.fillRect(0,0,512,216);
      c.fillStyle=accent;c.fillRect(0,0,512,56);
      c.fillStyle='white';c.font='bold 32px sans-serif';c.fillText('24   |   鮮食工房',16,40);
      c.fillStyle='#281f1a';c.font='bold 64px "Microsoft JhengHei",sans-serif';c.fillText(it.n,12,132,485);
      c.font='bold 36px sans-serif';c.fillText('NT$ '+it.p,14,191);
      for(let n=0;n<57;n++)c.fillRect(260+n*4,151,1+(n*7%3),48)
    })});
    function add(geo,mat,x,y,z,rx=0){
      const part=new T.Mesh(geo,mat);part.position.set(x,y,z);part.rotation.x=rx;g.add(part);return part
    }
    const box=(w,h,d,mat,x,y,z,r=.006)=>add(rbox(w,h,d,r),mat,x,y,z);
    const tag=(w,x,y,z,rx=0)=>add(new T.PlaneGeometry(w,w*.422),label,x,y,z,rx);
    const cyl=(r,b,h,mat,x,y,z)=>add(new T.CylinderGeometry(r,b,h,36),mat,x,y,z);
    const top=-Math.PI/2;
    let w=.32,tilt=0;
    if(k==='tri'){
      w=.276;
      const s=new T.Shape();s.moveTo(-.13,-.105);s.lineTo(.13,-.105);s.lineTo(0,.109);s.closePath();
      const geo=new T.ExtrudeGeometry(s,{depth:.084,bevelThickness:.009,bevelSize:.008,bevelSegments:4});
      const {position,uv}=geo.attributes;
      for(let n=0;n<position.count;n++){
        const side=Math.abs(geo.attributes.normal.getZ(n))<.65;
        const u=side?(position.getZ(n)+.01)/.108:.5+position.getX(n)/.29;
        uv.setXY(n,u,.5+position.getY(n)/.25)
      }
      add(geo,img,0,0,-.042);
      add(geo,film,0,0,-.042).scale.setScalar(1.022);
      box(.014,.187,.002,paint('#b53724'),0,-.012,.053);
      box(.036,.03,.009,white,0,.118,.035);
      box(.031,.013,.011,paint('#bd3024'),0,.126,.035);
      tag(.146,0,-.052,.055)
    }else if(k==='sandwich'){
      w=.222;
      const geo=new T.BoxGeometry(w,.224,.14);
      const p=geo.attributes.position;
      for(let n=0;n<p.count;n++)if(p.getZ(n)<0&&p.getY(n)>0)p.setZ(n,.055);
      geo.computeVertexNormals();add(geo,[white,white,white,white,img,img],0,0,0);
      add(geo,film,0,0,0).scale.setScalar(1.016);
      box(.229,.013,.012,paint(accent),0,.116,.062);
      tag(.174,0,-.062,.073)
    }else if(k==='vac'||k==='onsen'){
      const eggs=k==='onsen',tripe=i===17;
      w=eggs?.278:tripe?.241:.21;
      const h=eggs?.21:.302;
      // Both skins meet along one crimped seam. Thickness follows each filling.
      function surface(x,y,side){
        const rim=1-Math.max(Math.abs(x),Math.abs(y));
        const taper=T.MathUtils.smoothstep(rim,0,.13);
        const mass=eggs?1-((Math.abs(x)-.416)/.393)**2-((y+.09)/.694)**2:
          tripe?1-(x/.89)**4-(y/.892)**4:
          1-(x+.09-.17*y)**2/(.74+.21*y)-y*y*1.16;
        const puff=Math.sqrt(Math.max(0,mass))*taper;
        const pleat=.0017*Math.sin(32*x+17*y)*Math.sin(16*y-4*x)*(1-puff);
        return .003*x*y+pleat+side*((eggs?.052:tripe?.019:.024)*puff+.001*taper)
      }
      function wrap(gap,side,mat,sx=w,sy=h,oy=0){
        const geo=new T.PlaneGeometry(sx,sy,40,36),p=geo.attributes.position;
        for(let j=0;j<p.count;j++){
          const x=p.getX(j)*side,y=p.getY(j)+oy;
          p.setXYZ(j,x,y,surface(2*x/w,2*y/h,side)+side*gap)
        }
        geo.computeVertexNormals();add(geo,mat,0,0,0)
      }
      const seal=new T.MeshPhongMaterial({color:0xe1f0f7,transparent:true,opacity:.26,shininess:82,specular:0xffffff,depthWrite:false});
      if(eggs){
        for(const x of [-.058,.058]){
          const egg=add(new T.SphereGeometry(.051,32,24),paint('#f7e5c6'),x,-.009,0);
          const p=egg.geometry.attributes.position;
          for(let n=0;n<p.count;n++){
            const taper=1-2.5*p.getY(n);
            p.setXYZ(n,p.getX(n)*taper,p.getY(n)*1.37,p.getZ(n)*taper)
          }
          egg.geometry.computeVertexNormals()
        }
      }
      for(const side of [-1,1]){
        if(!eggs)wrap(0,side,img);
        wrap(.0007,side,seal);
        for(const s of [-1,1]){
          wrap(.001,side,seal,w,.012,s*(h/2-.006));
          wrap(.0014,side,paint(accent),w,.003,s*(h/2-.01))
        }
      }
      wrap(.002,1,label,.148,.062,eggs?.057:.073);
      const facts=new T.MeshBasicMaterial({map:tex(448,394,c=>{
        c.fillStyle='#fffef5';c.fillRect(0,0,448,394);
        c.fillStyle='#222628';c.font='bold 40px sans-serif';c.fillText(it.n,17,56,412);
        c.fillRect(18,76,410,5);c.font='28px sans-serif';
        ['冷藏鮮食   /   24 CORNER','保存方式　冷藏','有效日期　見封口標示','包裝材質　複合塑膠'].forEach((s,j)=>c.fillText(s,19,128+46*j));
        for(let n=0;n<92;n++)c.fillRect(33+n*4,300,1+(n*17)%3,67)
      })});
      wrap(.002,-1,facts,.144,.126,0)
    }else if(k==='congee'||k==='pasta'){
      tilt=1.03;const h=k==='congee'?.131:.049;
      cyl(.154,.125,h,k==='congee'?white:black,0,0,0);
      cyl(.16,.16,.009,black,0,h/2,0);
      add(new T.CircleGeometry(.15,56),img,0,h/2+.005,0,top);
      cyl(.155,.158,.012,film,0,h/2+.009,0);
      tag(.212,0,h/2+.016,.053,top);
      tag(k==='congee'?.173:.087,0,0,.158)
    }else if(k==='roll'){
      tilt=.78;
      box(.32,.036,.263,black,0,-.043,0);
      for(const x of [-.069,.069]){
        cyl(.056,.056,.226,photo(0),x,.03,0).rotation.x=-top;
        add(new T.CircleGeometry(.045,32),photo(1),x,.03,.114);
        it.fl.forEach((color,n)=>add(new T.CircleGeometry(.013,16),paint(color),x+.016*Math.cos(n*2.1),.03+.016*Math.sin(n*2.1),.115))
      }
      box(.31,.124,.254,film,0,.03,0,.023);
      box(.315,.008,.257,paint('#848783'),0,-.023,0);
      tag(.193,0,.094,0,top)
    }else{
      tilt=.98;
      // Open tray with a floor well below the removable portions.
      box(.302,.007,.253,black,0,-.022,0,.003);
      for(const s of [-1,1]){
        box(.307,.032,.007,black,0,-.009,s*.125);
        box(.007,.032,.25,black,s*.151,-.009,0);
        box(.32,.006,.012,black,0,.006,s*.129);
        box(.012,.006,.25,black,s*.154,.006,0)
      }
      box(.298,.025,.005,black,0,-.006,-.054);
      box(.005,.025,.17,black,0,-.006,.036);
      for(const x of [-.073,0,.073])box(.004,.023,.065,black,x,-.007,-.088);
      g.add(buildBento(it.m));
      const ribs=paint('#343134');
      for(const s of [-1,1]){
        box(.242,.002,.006,ribs,0,-.026,s*.105);
        box(.006,.002,.213,ribs,s*.122,-.026,0)
      }
      const baseSticker=tag(.122,0,-.028,0,-top);baseSticker.rotation.z=Math.PI;
      // A raised PET lid with a snap flange, tapered walls and glossy shoulder.
      const lidStart=g.children.length;
      const pet=new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,
        vertexShader:`varying vec3 N,V;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          V=-p.xyz; N=normalMatrix*normal;gl_Position=projectionMatrix*p;
        }`,
        fragmentShader:`varying vec3 N,V;
        void main(){
          vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
          float edge=pow(1.-abs(dot(n,v)),3.);
          float strip=1.-smoothstep(.01,.047,abs(abs(r.y+.23*r.x)-.8));
          float shine=strip*(.35+.65*smoothstep(-.7,.8,r.x));
          gl_FragColor=vec4(.84,.94,1.,.052+.44*edge+.39*shine);
        }`
      });
      const shell=rbox(.31,.032,.262,.012).clone(),v=shell.attributes.position;
      for(let j=0;j<v.count;j++){
        const a=1-v.getY(j)*1.75;
        v.setXYZ(j,v.getX(j)*a,v.getY(j),v.getZ(j)*a)
      }
      shell.computeVertexNormals();add(shell,pet,0,.024,0);
      const lip=new T.MeshBasicMaterial({color:0xd7e6ec,transparent:true,opacity:.5,depthWrite:false});
      for(const s of [-1,1]){
        box(.318,.002,.004,lip,0,.011,s*.134);
        box(.004,.002,.266,lip,s*.159,.011,0);
        box(.265,.001,.002,lip,0,.04,s*.112);
        box(.002,.001,.22,lip,s*.136,.04,0)
      }
      tag(.15,0,.041,.063,top);
      for(const part of g.children.slice(lidStart))part.name='bento-cover';
      tag(.083,0,-.01,.13);
      box(.02,.033,.003,paint(accent),.117,-.01,.127)
    }
    const pkg={g,w,tilt,print:img.map};cache.set(it,pkg);return pkg
  }
  return make
}
