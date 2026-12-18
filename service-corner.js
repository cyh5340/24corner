// Local +Z points toward the customer. Dimensions in metres.
function createServiceCorner(scene,tex,rbox){
  const T=THREE,pi=Math.PI,paints=new Map(),labels=new Map();
  const dark='#242b31',gap='#080e12',steel='#929fa4',ivory='#ecece6',red='#bf3024',teal='#00695f';
  function group(parent,x,y,z,ry=0,rx=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.set(rx,ry,0,'YXZ');return g
  }
  function box(g,x,y,z,w,h,d,c,r=.004,lit=0){
    const key=c+':'+lit;
    if(!paints.has(key))paints.set(key,new T.MeshStandardMaterial({color:c,roughness:c===steel?.34:.57,
      metalness:c===steel?.24:.035,emissive:c,emissiveIntensity:lit||.135}));
    const m=new T.Mesh(rbox(w,h,d,r),paints.get(key));
    m.position.set(x,y,z);g.add(m);m.receiveShadow=true;return m
  }
  function panel(g,x,y,z,w,h,map,rx=0,ry=0){
    // A printed face can be closer to the case than one mobile depth step.
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
      map,polygonOffset:true,polygonOffsetUnits:-1
    }));
    m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');g.add(m);return m
  }
  function rect(c,x,y,w,h,color,r=0){
    c.fillStyle=color;c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill()
  }
  function text(c,str,x,y,size,color,align='left',weight=700,max=1800){
    c.fillStyle=color;c.font=weight+' '+size+'px "Microsoft JhengHei","Noto Sans TC",Arial,sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y,max)
  }
  function grad(c,w,h,a,b){
    const f=c.createLinearGradient(0,0,w,h);f.addColorStop(0,a);f.addColorStop(1,b);return f
  }
  function tag(g,x,y,z,w,h,str,bg=dark,fg='#e1e6e5',rx=0){
    const W=Math.min(1024,Math.round(80*w/h)),key=[W,str,bg,fg].join('/');
    if(!labels.has(key))labels.set(key,tex(W,80,c=>{
      rect(c,0,0,W,80,bg);text(c,str,W/2,43,49,fg,'center',700,W*.92)
    }));
    return panel(g,x,y,z,w,h,labels.get(key),rx)
  }
  function vent(g,x,y,z,w,h,side=false){
    const grid=tex(256,96,c=>{
      rect(c,0,0,256,96,'#687172');
      for(let j=0;j<8;j++)for(let i=0;i<5;i++){
        rect(c,4+i*50,4+j*11,46,7,'#b4b6b1',3);rect(c,4+i*50,4+j*11,46,5,'#10181d',3)
      }
    });panel(g,x,y,z,w,h,grid,0,side?pi/2:0)
  }
  function slot(g,x,y,z,w,h,c,light){
    box(g,x,y,z,w,h,.032,c,.009);
    box(g,x,y,z+.017,w-.019,h*.58,.008,gap);
    box(g,x,y+.002,z+.023,w-.029,.006,.006,light,.001,.65);
    box(g,x,y-h*.33,z+.027,w-.016,.009,.031,c,.003);
    return group(g,x,y,z+.026)
  }
  function base(g,w,d,h,c){
    box(g,0,.036,0,w-.047,.072,d-.035,dark,.01);
    box(g,0,h/2+.034,0,w,h-.068,d,c,.017);
    box(g,0,.079,d/2,w-.022,.012,.007,steel);
    box(g,0,h,d/2,w-.019,.007,.005,gap);
    vent(g,w/2+.001,.217,0,.286,.088,true);
    box(g,0,.002,0,w+.028,.004,d+.016,'#243138')
  }
  function glass(c,w,h){
    const f=c.createLinearGradient(0,0,w*.7,h);
    f.addColorStop(0,'#ffffff35');f.addColorStop(.42,'#ffffff0a');f.addColorStop(.421,'#ffffff00');f.addColorStop(1,'#10243a25');
    rect(c,0,0,w,h,f);
    for(let j=0;j<h;j+=4)rect(c,0,j,w,1,'#1023380e')
  }
  function hills(c,w,h){
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=3)c.lineTo(x,h*(.57+.13*j+.108*Math.sin(x*.009+j*2)+.047*Math.cos(x*.027)+.016*Math.sin(x*.074+j)));
      c.lineTo(w,h);c.fillStyle=['#8bb9b0','#499388','#226e6c'][j];c.fill()
    }
  }
  const atm=group(scene,6.923,0,-4.613);
  base(atm,.714,.568,.842,steel);
  box(atm,0,.44,.288,.636,.657,.016,dark,.012);
  box(atm,0,.44,.296,.624,.641,.017,'#afbdc0',.012);
  vent(atm,-.122,.222,.306,.258,.064);
  tag(atm,.195,.64,.306,.14,.037,'ATM   •   0142','#c0c8c9','#344550');
  box(atm,0,1.218,-.021,.706,.749,.529,dark,.024);
  for(const s of [-1,1]){
    box(atm,s*.334,1.213,.211,.047,.753,.208,steel,.015);
    box(atm,s*.302,1.261,.283,.015,.51,.073,'#414d51');
    box(atm,s*.341,1.212,.317,.012,.688,.006,teal);
  }
  box(atm,0,1.69,0,.724,.21,.604,teal,.021);
  panel(atm,0,1.69,.303,.682,.168,tex(1200,300,c=>{
    rect(c,0,0,1200,300,grad(c,1200,300,'#008675','#004139'));
    c.save();c.translate(115,141);c.rotate(pi/4);
    for(let i=-1;i<=1;i++)rect(c,-64,i*44-15,128,30,i?'#e7ffef':'#fab948',4);c.restore();
    text(c,'青山銀行',229,115,94,'#ffffff');text(c,'QINGSHAN BANK',234,206,39,'#b7eadd');
    rect(c,682,52,2,188,'#8cc7be');text(c,'ATM',745,155,166,'#fff');rect(c,0,286,1200,14,'#e7ad42')
  }));
  box(atm,0,1.565,.292,.646,.037,.109,dark,.008);
  box(atm,0,1.544,.31,.54,.006,.027,'#dafffc',.002,1);
  const monitor=group(atm,-.074,1.305,.262,0,-.106);
  box(monitor,0,0,0,.443,.385,.068,'#141a21',.019);
  box(monitor,0,0,.034,.408,.322,.009,'#495861');
  const atmScreen=panel(monitor,0,0,.04,.393,.304,tex(1024,792,c=>{
    rect(c,0,0,1024,792,'#e5f0ee');rect(c,0,0,1024,104,'#00564f');
    text(c,'青山銀行',42,53,47,'white');text(c,'自動櫃員機  /  ATM',978,54,30,'#d8f5ef','right');
    rect(c,0,104,1024,320,grad(c,1024,400,'#f2fbef','#9fdad6'));
    c.save();c.translate(0,104);hills(c,1024,320);c.restore();
    text(c,'歡迎使用',44,199,67,'#003d39');text(c,'Welcome',47,266,29,'#135c58');
    rect(c,41,453,942,142,'#fff',20);
    rect(c,83,482,129,82,'#188578',10);rect(c,83,500,129,17,'#043b3d');rect(c,106,534,32,15,'#ffd880');
    text(c,'請插入金融卡',255,505,45,'#154945');text(c,'Please insert your card',256,556,27,'#476668');
    ['無卡提款','語言選擇','無障礙服務'].forEach((a,i)=>{rect(c,40+i*320,628,302,97,'#007a6c',12);text(c,a,191+i*320,678,36,'white','center')});
    text(c,'提醒您   請留意身旁環境，交易完成後請取回卡片。',42,758,23,'#375956');glass(c,1024,792)
  }));
  tag(atm,.226,1.443,.264,.132,.037,'明細表  RECEIPT');
  const atmOutlet=slot(atm,.226,1.386,.266,.138,.058,steel,'#c9d2cf');
  tag(atm,.226,1.306,.264,.125,.039,'插卡口  CARD');
  const reader=slot(atm,.226,1.239,.279,.126,.077,'#205f45','#61ffc4');
  vent(atm,.227,1.122,.25,.114,.042);
  const deck=group(atm,0,.969,.302,0,-1.21);
  box(deck,0,0,0,.652,.264,.071,steel,.014);
  box(deck,-.025,0,.042,.209,.194,.022,dark);
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const x=-.098+col*.049,y=.066-row*.044;
    const f=col===3?['#da5146','#eabd49','#e1e6df','#4cbd87'][row]:'#c7ccca';
    box(deck,x,y,.058,.044,.039,.018,'#899498');
    tag(deck,x,y,.068,.04,.033,['1','2','3','取消','4','5','6','更正','7','8','9','清除','※','0','#','確認'][row*4+col],f,'#15262b')
  }
  for(const s of [-1,1])box(deck,-.025+s*.114,0,.075,.012,.205,.092,dark,.005);
  tag(deck,.2,0,.038,.155,.059,'請遮掩密碼','#f3c649','#332b22');
  box(atm,0,.826,.306,.68,.163,.108,dark,.013);
  tag(atm,0,.707,.307,.225,.034,'▲  鈔票出口    CASH');
  const cashOutlet=slot(atm,0,.815,.372,.401,.071,'#46565b','#80f0ba');

  const kiosk=group(scene,7,0,3.6,-pi/2);
  base(kiosk,.686,.526,.857,ivory);
  box(kiosk,0,.463,.266,.612,.642,.014,'#818989');
  box(kiosk,0,.463,.273,.601,.629,.017,'#deded7');
  box(kiosk,0,1.259,-.035,.677,.8,.455,ivory,.017);
  for(const s of [-1,1]){
    box(kiosk,s*.321,1.259,.16,.041,.786,.187,ivory,.012);
    box(kiosk,s*.321,1.289,.254,.016,.69,.006,red)
  }
  box(kiosk,0,1.747,0,.704,.192,.545,red,.022,.31);
  const brand=tex(1152,256,c=>{
    rect(c,0,0,1152,256,grad(c,1152,256,'#ee4d2a','#c3291c'));
    text(c,'ibon',45,124,181,'#fff','left',900);
    text(c,'便利生活站',500,107,79,'#fff');text(c,'KIOSK   /   24 HOUR SERVICE',507,188,31,'#ffe9c5')
  });
  panel(kiosk,0,1.748,.274,.66,.151,brand);
  panel(kiosk,.353,1.748,0,.477,.113,brand,0,pi/2);
  const display=group(kiosk,0,1.331,.22,0,-.129);
  box(display,0,0,0,.599,.531,.097,'#373b3c',.021);
  box(display,0,0,.048,.572,.487,.023,'#0d1214',.014);
  const ibonScreen=panel(display,0,.007,.061,.526,.404,tex(1280,984,c=>{
    rect(c,0,0,1280,984,'#f1f1eb');
    rect(c,0,0,1280,103,'#d63a20');text(c,'ibon',39,51,71,'white','left',900);
    text(c,'便利生活站',231,54,39,'white');text(c,'繁體中文   ▾      |      English',1239,55,31,'white','right');
    c.save();c.translate(34,130);rect(c,0,0,1212,245,grad(c,1212,245,'#fff4d4','#78cae0'));hills(c,1212,245);
    text(c,'搭高鐵去旅行',37,82,66,'#143848');text(c,'預訂車票   ›   超商取票',41,144,34,'#143848');
    c.beginPath();c.moveTo(529,203);c.quadraticCurveTo(625,73,846,69);c.lineTo(1212,69);c.lineTo(1212,220);c.lineTo(571,220);c.fillStyle='#faf9ee';c.fill();
    c.beginPath();c.moveTo(608,142);c.quadraticCurveTo(679,96,765,93);c.lineTo(732,142);c.fillStyle='#253f48';c.fill();
    for(let i=0;i<6;i++)rect(c,814+i*72,105,55,36,'#25434d',8);
    rect(c,572,181,640,13,'#eb6a18');c.restore();
    const items=[['購票','#dd522d','M-37 -22H37V-8Q19 0 37 8V22H-37V8Q-19 0 -37 -8Z M11 -16V16'],
      ['繳費','#13866e','M-26 -35H26V35L12 26 0 35 -12 26 -26 35Z M-13 -16H13M-13 0H8'],
      ['列印','#326da9','M-23 -11V-33H23V-11M-21 16H-34V-11H34V16H21M-19 4H19V33H-19Z'],
      ['寄件','#ab6722','M0 -35L34 -16V18L0 36 -34 18V-16Z M-34 -16L0 2 34 -16M0 2V36M-17 -26L18 -7'],
      ['電子發票','#6360a2','M-28 -33H28V33H-28Z M-17 -17H17 M-16 1V19 M-5 1V19M4 1V19M16 1V19'],
      ['儲值','#268597','M-37 -23H37V23H-37Z M-37 -8H37M-23 7H-9']];
    items.forEach(([label,color,path],i)=>{
      const x=34+i%3*408,y=404+Math.floor(i/3)*203;
      rect(c,x,y+5,390,181,'#c5cecb',15);rect(c,x,y,390,181,'white',15);
      rect(c,x+31,y+35,110,110,color,55);c.save();c.translate(x+86,y+90);
      c.lineWidth=6;c.strokeStyle='white';c.lineJoin='round';c.stroke(new Path2D(path));c.restore();
      text(c,label,x+166,y+92,47,'#26383c')
    });
    rect(c,34,822,1212,91,'#284046',12);text(c,'我的取件編號',70,869,35,'white');text(c,'輸入代碼   ›',1204,869,34,'#ffe4b8','right');
    text(c,'請輕觸螢幕選擇服務',640,953,28,'#56676a','center');glass(c,1280,984)
  }));
  tag(display,0,-.218,.061,.081,.022,'ibon','#101518');
  box(kiosk,0,1.016,.251,.61,.101,.134,ivory,.013);
  const ibonOutlet=slot(kiosk,-.112,1.019,.329,.29,.059,dark,'#88efd8');
  tag(kiosk,.151,1.025,.319,.17,.045,'取單口  ◀','#d8dcd7','#19252c');
  box(kiosk,0,.936,.297,.647,.034,.254,steel,.01);
  box(kiosk,0,.956,.33,.604,.008,.164,'#41494a');
  box(kiosk,0,.97,.419,.624,.028,.011,steel);
  box(kiosk,.136,.785,.294,.211,.142,.062,dark,.012);
  box(kiosk,.136,.791,.328,.165,.077,.018,gap);
  box(kiosk,.136,.793,.339,.137,.004,.003,'#ee2920',0,1);
  tag(kiosk,.136,.74,.327,.159,.024,'條碼掃描   SCAN');
  tag(kiosk,-.123,.755,.284,.199,.044,'請記得取走單據','#bb3626','white');
  const print=tex(640,840,c=>{
    rect(c,0,0,640,840,'#e7e3d9');rect(c,0,0,640,154,'#ce3825');
    text(c,'ibon',36,75,93,'white');text(c,'影印・列印',601,78,47,'white','right');
    text(c,'雲端列印',320,233,68,'#26353a','center');
    text(c,'手機上傳，到店取件',320,310,34,'#3b4546','center');
    ['上傳文件','輸入取件編號','至印表機取件'].forEach((a,i)=>{
      rect(c,68,382+i*108,75,75,'#027d72',40);text(c,String(i+1),105,419+i*108,42,'white','center');text(c,a,176,420+i*108,40,'#363e3b')
    });
    rect(c,0,735,640,105,'#183e42');text(c,'A4  /  A3     黑白・彩色',320,789,36,'white','center')
  });
  panel(kiosk,0,.449,.284,.339,.446,print);
  panel(kiosk,.34,1.285,-.04,.355,.47,print,0,pi/2);
  const copy=group(scene,7,0,2.75,-pi/2);
  base(copy,.693,.551,.629,ivory);
  for(let i=0;i<3;i++){
    const y=.179+i*.178;
    box(copy,0,y,.28,.645,.174,.016,steel);
    box(copy,0,y,.288,.638,.169,.019,ivory);
    box(copy,0,y+.036,.3,.288,.036,.013,dark);
    box(copy,0,y+.047,.312,.279,.018,.026,steel);
    tag(copy,.241,y-.04,.299,.078,.028,i===2?'3   A3':(i+1)+'   A4','#d4d5cf','#2b3639')
  }
  box(copy,0,.737,-.078,.677,.215,.393,dark);
  box(copy,.265,.749,.162,.152,.245,.217,ivory);
  box(copy,-.065,.651,.183,.493,.02,.207,steel);
  box(copy,-.075,.666,.182,.358,.008,.213,'#efeee8');
  box(copy,0,.892,0,.717,.114,.569,ivory,.015);
  box(copy,0,.951,0,.682,.012,.529,dark);
  box(copy,0,.989,0,.701,.064,.539,ivory,.015);
  box(copy,-.169,1.071,-.033,.311,.112,.414,ivory,.029);
  box(copy,.074,1.062,-.039,.372,.026,.338,steel).rotation.z=.104;
  const pad=group(copy,.103,.92,.297,0,-.76);
  box(pad,0,0,0,.373,.151,.058,dark,.012);
  const copyScreen=panel(pad,-.05,0,.031,.217,.105,tex(480,232,c=>{
    rect(c,0,0,480,232,'#224561');rect(c,0,0,480,60,'#107b8b');
    text(c,'影印    /    COPY',22,30,31,'white');text(c,'A4',446,30,30,'white','right');
    text(c,'準備就緒',24,113,42,'#eaffff');text(c,'01',451,113,57,'white','right');
    ['黑白','彩色','100%'].forEach((str,i)=>{
      rect(c,17+i*151,164,141,53,'#d1e2e8',5);text(c,str,88+i*151,190,27,'#163246','center')
    })
  }));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)box(pad,.085+i*.03,.034-j*.033,.034,.025,.027,.009,i===2&&j===2?'#29b888':steel);

  // Batch static mouldings by finish within each machine, retaining per-machine culling.
  for(const unit of [atm,kiosk,copy]){
    const buckets=new Map();
    unit.updateMatrixWorld(true);
    const inverse=unit.matrixWorld.clone().invert();
    unit.traverse(o=>{
      if(!o.isMesh||o.material.map)return;
      if(!buckets.has(o.material))buckets.set(o.material,[]);
      buckets.get(o.material).push(o)
    });
    for(const [material,parts] of buckets){
      if(parts.length<2)continue;
      const points=[],normals=[],indices=[],v=new T.Vector3();
      for(const piece of parts){
        const mat=inverse.clone().multiply(piece.matrixWorld);
        const {position,normal}=piece.geometry.attributes,offset=points.length/3;
        for(let i=0;i<position.count;i++){
          v.fromBufferAttribute(position,i).applyMatrix4(mat);points.push(v.x,v.y,v.z);
          v.fromBufferAttribute(normal,i).transformDirection(mat);normals.push(v.x,v.y,v.z)
        }
        for(const index of piece.geometry.index.array)indices.push(index+offset);
        piece.removeFromParent()
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(indices);
      const batch=new T.Mesh(geo,material);batch.receiveShadow=true;unit.add(batch)
    }
  }
  atmScreen.reader=reader;atmScreen.cashOutlet=cashOutlet;
  ibonScreen.printer=group(copy,-.075,.764,.121);
  ibonScreen.printer.display=copyScreen;
  atmScreen.outlet=atmOutlet;ibonScreen.outlet=ibonOutlet;
  return {atm:atmScreen,ibon:ibonScreen}
}
