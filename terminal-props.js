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
  function face(parent,w,h,map,rows=1){
    const m=new T.Mesh(new T.PlaneGeometry(w,h,1,rows),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    parent.add(m);m.visible=false;return m
  }
  function label(c,s,x,y,size,color){
    c.fillStyle=color;c.font='bold '+size+'px "Microsoft JhengHei",sans-serif';c.fillText(s,x,y)
  }
  // Keep the grasp and reader coordinates on the printed face. All casing
  // thickness extends away from the fingers, behind the animated surface.
  function casing(surface,r,depth,color,metalness){
    const {width:w,height:h}=surface.geometry.parameters,x=w*.5,y=h*.5;
    const shape=new T.Shape();
    shape.moveTo(-x+r,-y);shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r);
    shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y);
    shape.lineTo(-x+r,y);shape.quadraticCurveTo(-x,y,-x,y-r);
    shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y);
    const bevel=depth*.11;
    const geo=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:5});
    const shell=new T.Mesh(geo,new T.MeshPhysicalMaterial({color,metalness,roughness:.34}));
    shell.position.z=-depth+bevel-.0002;surface.add(shell);
    surface.material.alphaTest=.45;surface.material.map.anisotropy=4
  }
  const card=face(screens.atm.reader,.082,.118,tex(384,544,c=>{
    c.save();c.clearRect(0,0,384,544);c.beginPath();c.roundRect(0,0,384,544,21);c.clip();
    const laminate=c.createLinearGradient(0,0,384,544);
    laminate.addColorStop(0,'#47887b');laminate.addColorStop(.45,'#0b544f');laminate.addColorStop(1,'#082d41');
    c.fillStyle=laminate;c.fillRect(0,0,384,544);
    for(let i=0;i<46;i++){
      c.strokeStyle=i===14?'#e4bd70':'#8fddcd6a';c.lineWidth=i===14?3:1;
      c.beginPath();c.moveTo(-20,154+3*i);c.bezierCurveTo(110,261+5*i,169,125+i,410,210+6*i);c.stroke()
    }
    const chip=c.createLinearGradient(54,88,142,164);
    for(const [t,ink] of [[0,'#ca984d'],[.35,'#fff2bc'],[.63,'#ddac59'],[1,'#b5893c']])chip.addColorStop(t,ink);
    c.fillStyle=chip;c.beginPath();c.roundRect(52,86,102,84,11);c.fill();
    c.strokeStyle='#725225';c.lineWidth=2;c.stroke();
    c.beginPath();c.roundRect(81,98,43,60,6);
    for(const y of [111,139]){c.moveTo(52,y);c.lineTo(81,y);c.moveTo(124,y);c.lineTo(154,y)}
    for(const x of [94,111]){c.moveTo(x,86);c.lineTo(x,98);c.moveTo(x,158);c.lineTo(x,170)}c.stroke();
    c.strokeStyle='#f6ecd1';c.lineWidth=4;
    for(let i=0;i<4;i++){c.beginPath();c.arc(181,127,10+8*i,-.81,.81);c.stroke()}
    label(c,'DEBIT',263,52,24,'#d1f2e6');
    label(c,'青山銀行',31,388,53,'#fffdf7');label(c,'QINGSHAN BANK',33,424,22,'#a4e6d6');
    label(c,'C O R N E R    /    2 4',35,499,17,'#e3c990');
    c.restore()
  }));
  casing(card,.0046,.0013,0x163e41,.04);
  const cv=document.createElement('canvas');cv.width=384;cv.height=762;
  const phone=face(screens.atm,.121,.242,new T.CanvasTexture(cv));
  casing(phone,.014,.011,0x848783,.72);
  const keyMaterial=new T.MeshPhysicalMaterial({color:0x9a9f9f,roughness:.35,metalness:.65});
  for(const [s,y,h] of [[1,.042,.037],[-1,.052,.026],[-1,.021,.026]]){
    const key=new T.Mesh(new T.BoxGeometry(.002,h,.005),keyMaterial);
    key.position.set(.0615*s,y,-.005);phone.add(key)
  }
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
  const notes=Array.from({length:5},(_,i)=>{
    const note=face(bundle,.183,.086,ink,5);
    // A lightly sprung leading edge and slight crosswise bend keep the
    // dispensed sheets distinct when the customer gathers them.
    const geo=note.geometry,p=geo.attributes.position;
    for(let j=0;j<p.count;j++){
      const u=p.getX(j)/.0915,v=p.getY(j)/.043;
      p.setZ(j,.0007*u*v-.0026*v*v+.0003*Math.sin(6*v+i*.35))
    }
    geo.computeVertexNormals();
    note.material.color.setScalar(1-i*.06);return note
  });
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
      c.save();c.beginPath();c.roundRect(10,10,364,742,39);c.clip();
      const glow=c.createLinearGradient(0,0,384,762);
      glow.addColorStop(0,'#0d6c61');glow.addColorStop(1,'#102e38');
      c.fillStyle=glow;c.fillRect(0,0,384,762);
      c.fillStyle='#090e13';c.beginPath();c.roundRect(137,18,110,25,15);c.fill();
      c.fillStyle='#dbe8e3';c.fillRect(313,23,29,13);c.fillRect(343,26,3,7);
      for(let i=0;i<4;i++)c.fillRect(282+i*6,32-i*3,4,4+i*3);
      label(c,'青山行動銀行',57,123,42,'white');
      label(c,'掃碼提款',53,191,32,'#b1eedb');
      qr(c,67,273,250);
      c.fillStyle='#24d599';c.fillRect(40,269+258*smooth(t,1.12,1.89),304,7);
      label(c,t<1.89?'掃描中…':'✓   驗證成功',79,635,39,'white');
      c.fillStyle='#d7e5e1';c.fillRect(144,729,96,5);
      const reflection=c.createLinearGradient(10,0,300,660);
      reflection.addColorStop(0,'#ffffff32');reflection.addColorStop(.33,'#ffffff09');reflection.addColorStop(.332,'#fff0');
      c.fillStyle=reflection;c.fillRect(0,0,384,762);c.restore();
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
  const sheet=face(tray,.214,.305,new T.CanvasTexture(document.createElement('canvas')),16);
  sheet.material.map.image.width=512;sheet.material.map.image.height=724;
  const paper=sheet.geometry.attributes.position;
  const tint=new T.BufferAttribute(new Float32Array(paper.count*3),3);
  sheet.geometry.setAttribute('color',tint);sheet.material.vertexColors=true;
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
      label(c,'CORNER 24',36,63,31,ink);label(c,'A4     '+(page+1)+' / '+job.count,371,60,18,ink);
      c.fillRect(36,77,440,4);
      label(c,'門市交班紀錄',36,135,32,ink);label(c,'SHIFT   /   HANDOVER',37,162,15,ink);
      c.fillStyle=ink;c.fillRect(36,194,440,35);
      label(c,'項目',46,218,16,'white');label(c,'早班',239,218,16,'white');label(c,'晚班',334,218,16,'white');label(c,'覆核',423,218,16,'white');
      ['鮮食到貨','冷藏設備','咖啡機清潔','庫存盤點','包裹交接','門市清潔'].forEach((title,row)=>{
        const y=229+row*40;
        if(!(row%2)){c.fillStyle=job.color?'#e6eeeb':'#eeeeea';c.fillRect(36,y,440,40)}
        label(c,title,47,y+26,16,ink);c.strokeStyle=ink;
        for(const x of [247,342,431])c.strokeRect(x,y+13,14,14)
      });
      c.fillStyle=job.color?'#d58e39':ink;c.fillRect(36,479,440,3);
      label(c,'備註   /   NOTES',37,524,16,ink);c.fillStyle='#a1a8a6';
      for(const y of [563,602,641])c.fillRect(36,y,440,1);
      label(c,'24 CORNER    •    STORE OPERATIONS',37,684,12,ink);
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
    for(let i=0;i<paper.count;i++){
      const v=1-Math.floor(i/2)/16,reach=(1-v)*feed;
      uv.setY(i,v*feed);
      paper.setZ(i,-.013*reach*reach*(1-.8*feed)+.003*Math.sin(Math.PI*reach));
      const value=.68+.32*smooth(reach,0,.37);
      tint.setXYZ(i,value,value,value)
    }
    uv.needsUpdate=paper.needsUpdate=tint.needsUpdate=true;
    sheet.position.set(.003*Math.sin(page),-.087*feed+height-.68*lift*lift,.152*feed+.32*lift)
  }
  function hide(){hand.visible=bundle.visible=false;panel.map=idle;card.visible=phone.visible=sheet.visible=stack.visible=false}
  return {auth,qr,print,hide,dispense,grasp}
}
