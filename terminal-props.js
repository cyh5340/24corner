// All props use the local axes of the service corner. No device or banking APIs.
function terminalProps(T,screens,tex,noise,fx){
  const hand=fx.makeGrip();
  function grasp(parent,x,y,z,tilt,open,size){
    if(hand.parent!==parent)parent.add(hand);
    hand.visible=true;hand.scale.setScalar(size);
    // A shallow pinch keeps the curled fingertips directly behind a thin card.
    if(parent===card||parent===phone){hand.scale.z*=.49;z*=.49}
    hand.rotation.set(tilt,.04,.04-.15*open);
    hand.position.set(x+.03*open,y-.019*open,z+.01*open);
    hand.morphTargetInfluences[0]=open
  }
  function face(parent,w,h,map){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    parent.add(m);m.visible=false;return m
  }
  function label(c,s,x,y,size,color){
    c.fillStyle=color;c.font='bold '+size+'px "Microsoft JhengHei",sans-serif';c.fillText(s,x,y)
  }
  const card=face(screens.atm.reader,.082,.118,tex(384,544,c=>{
    c.fillStyle='#164852';c.fillRect(0,0,384,544);
    c.fillStyle='#dfb465';c.fillRect(52,86,102,84);
    c.fillStyle='#54cbb2';c.fillRect(0,238,384,29);
    label(c,'青山銀行',33,355,65,'white');label(c,'BANK   /   24',32,416,34,'#a4e6d6')
  }));
  const cv=document.createElement('canvas');cv.width=384;cv.height=762;
  const phone=face(screens.atm,.121,.242,new T.CanvasTexture(cv));
  phone.material.transparent=true;
  function qr(c,x,y,size){
    // Decorative in-game scan target, deliberately contains no payment data.
    const d=size/25;
    c.fillStyle='#fff';c.fillRect(x-d*2,y-d*2,size+4*d,size+4*d);
    c.fillStyle='#142527';
    for(let i=0;i<25;i++)for(let j=0;j<25;j++){
      const a=i<8?i:24-i,b=j<8?j:24-j;
      const finder=a<8&&b<8&&(i<8||j<8);
      const r=Math.max(Math.abs(a-3),Math.abs(b-3));
      if(finder?a<7&&b<7&&(r===3||r<2):Math.sin(17*i+71*j+i*j*13)>.01)
        c.fillRect(x+i*d,y+j*d,d+.2,d+.2)
    }
  }
  const smooth=T.MathUtils.smoothstep;
  const bundle=new T.Group();screens.atm.cashOutlet.add(bundle);
  const ink=new T.TextureLoader().load('models/ntd.webp');ink.anisotropy=8;
  const notes=Array.from({length:5},()=>face(bundle,.183,.086,ink));
  function dispense(job,t){
    if(t<1.35)return;
    if(!job.rollers){job.rollers=true;noise(.38,930,.05);noise(.09,2600,.035,.42)}
    const feed=smooth(t,1.35,2.02),take=smooth(t,2.94,3.58),reach=smooth(t,2.28,2.9);
    bundle.visible=true;
    bundle.position.set(.061*take,-.003-.36*take*take,.061*feed+.38*take);
    bundle.rotation.set(-1.41+.72*take,.08*take,-.18*take);
    notes.forEach((note,i)=>{
      note.visible=i<job.amount/1000;
      note.position.set(-i*.003*feed,i*.004*feed,-i*.001);
      note.rotation.z=i*.024*feed;
      note.scale.y=feed
    });
    if(t>2.28)grasp(bundle,.079+.07*(1-reach),-.018-.23*(1-reach),-.022-.13*(1-reach),.57,1-reach,.133)
  }
  function auth(action,t){
    const rise=smooth(t,.5,1.18),leave=smooth(t,2,2.55);
    if(action==='card'){
      const out=smooth(t,1.75,2.08),pull=smooth(t,2.18,2.68);
      card.visible=t>.5&&t<2.68;
      card.rotation.x=-Math.PI/2+.32*(1-rise+pull);
      card.position.set(.036*(1-rise+pull),-.27*(1-rise+pull),.054+.25*(1-rise+pull)-.13*(smooth(t,1.18,1.57)-out));
      const release=smooth(t,1.22,1.58)*(1-smooth(t,1.74,2.15));
      grasp(card,.033+.13*release,-.043-.23*release,-.018-.09*release,1.08,release,.118);
    }else{
      phone.visible=t>.5&&t<2.55;
      const c=cv.getContext('2d');
      c.clearRect(0,0,384,762);
      c.fillStyle='#12191f';c.beginPath();c.roundRect(0,0,384,762,44);c.fill();
      c.fillStyle='#134945';c.fillRect(15,52,354,642);
      label(c,'青山行動銀行',57,123,42,'white');
      label(c,'掃碼提款',53,191,32,'#b1eedb');
      qr(c,67,273,250);
      c.fillStyle='#24d599';c.fillRect(40,269+258*smooth(t,1.12,1.89),304,7);
      label(c,t<1.89?'掃描中…':'✓   驗證成功',79,635,39,'white');
      c.fillStyle='#969fa2';c.fillRect(144,723,96,6);
      phone.material.map.needsUpdate=true;
      phone.position.set(.11-.07*rise+.13*leave,-.51*(1-rise+leave),.368);
      phone.rotation.z=-.16*(1-rise+leave);
      grasp(phone,.061,-.068,-.024,-.1,.035,.13);
    }
  }
  const tray=screens.ibon.printer;
  const panel=tray.display.material,idle=panel.map;
  const status=new T.CanvasTexture(document.createElement('canvas'));
  status.image.width=480;status.image.height=232;
  function updatePanel(job,ready){
    const c=status.image.getContext('2d');
    c.drawImage(idle.image,0,0);c.fillStyle='#224561';c.fillRect(0,60,480,102);
    label(c,ready?'請取件':job.color?'彩色列印中':'黑白列印中',22,126,38,'white');
    label(c,(job.page+1)+' / '+job.count,310,126,40,'#b5fff0');
    status.needsUpdate=true;panel.map=status
  }
  const sheet=face(tray,.214,.305,new T.CanvasTexture(document.createElement('canvas')));
  sheet.material.map.image.width=512;sheet.material.map.image.height=724;
  const stack=new T.Mesh(new T.BoxGeometry(.214,.012,.293),new T.MeshPhongMaterial({color:0xf9f8ee}));
  stack.visible=false;tray.add(stack);
  function print(job,t){
    const phase=Math.max(0,t-1.55)/job.period;
    const page=Math.min(job.count-1,Math.floor(phase)),feed=smooth(phase-page,0,.89);
    const lift=smooth(t,job.collect,job.done);
    if(t<1.55)return;
    if(job.page!==page){
      job.page=page;updatePanel(job,false);
      noise(.16,1320,.035);noise(.08,680,.023,.17);
      const map=sheet.material.map,c=map.image.getContext('2d'),ink=job.color?'#136779':'#3a4043';
      c.fillStyle='#fffef6';c.fillRect(0,0,512,724);
      label(c,'24 CORNER',36,78,44,ink);label(c,'A4     '+(page+1)+' / '+job.count,337,72,25,ink);
      for(let i=0;i<17;i++){
        c.fillStyle=i<3?ink:'#7a8384';c.fillRect(38,109+i*31,298+Math.sin(i*4)*58+67,i===0?15:6)
      }
      if(job.color){c.fillStyle='#ee9c3b';c.fillRect(38,253,430,111)}
      map.needsUpdate=true
    }
    if(phase>=job.count&&!job.ready){job.ready=true;updatePanel(job,true)}
    const height=Math.min(.016,page*.0013);
    stack.visible=page>0;
    stack.scale.y=height/.012;
    stack.position.set(0,-.091+height/2-.68*lift*lift,.148+.32*lift);
    sheet.visible=feed>0;
    sheet.rotation.x=-Math.PI/2-.12*(1-feed)+lift*.61;
    sheet.scale.y=feed;
    const uv=sheet.geometry.attributes.uv;
    uv.setY(0,feed);uv.setY(1,feed);uv.needsUpdate=true;
    sheet.position.set(.003*Math.sin(page),-.087*feed+height-.68*lift*lift,.152*feed+.32*lift)
  }
  function hide(){hand.visible=bundle.visible=false;panel.map=idle;card.visible=phone.visible=sheet.visible=stack.visible=false}
  return {auth,qr,print,hide,dispense,grasp}
}
