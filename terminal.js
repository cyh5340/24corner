// Draw and hit-test the same rectangles on the two physical displays.
function createTerminal({screens,IBON,spotAct},state,tex,fx,camera,noise){
  const pages={},T=THREE,ray=new T.Raycaster(),aim=new T.Vector3();
  let id=null,keys=[],tap=null,pressed=null,age=0;
  const feedStart=1.42,feedEnd=2.62,collect=3.52,done=3.95;
  const smooth=T.MathUtils.smoothstep,focus=new T.Vector3();
  const props=terminalProps(T,screens,tex,noise,fx);
  const pickup=3.58,delay=2.65;
  const cashView=()=>tap?.print?.atm?1-smooth(tap.t,3.34,4.1):0;
  let menu='';
  function framing(){
    if(!tap)return 0;
    if(tap.key.action==='card')return smooth(tap.t,.42,.95)*(1-smooth(tap.t,2.32,2.93));
    if(!tap.print)return 0;
    if(tap.print.atm)return smooth(tap.t,.82,1.56)*(1-smooth(tap.t,collect+delay,done+delay));
    return smooth(tap.t,.92,1.68)*(1-smooth(tap.t,tap.print.collect??collect,tap.print.done??done))
  }
  function printJob(p){
    const count=p.pr.n,period=Math.max(.18,Math.min(.73,6/count));
    const collect=1.55+count*period+.75;
    return {count,period,collect,done:collect+.58,color:p.pr.col,title:'ibon   文件列印',
      item:(p.pr.col?'彩色':'黑白')+' A4   '+count+' 張',price:'NT$ '+count*(p.pr.col?10:2),last:-1}
  }
  function receipt(key){
    const atm=id==='atm',proof=key.action==='print-proof';
    const [item,amount]=atm?['跨行提款',key.value]:proof?['六獎   AB-03186427',200]:IBON[key.value];
    const title=atm?'青山銀行':proof?'ibon   中獎證明聯':'ibon   繳費單';
    const price='NT$ '+amount.toLocaleString();
    const outlet=screens[id].outlet;
    if(!outlet.paper){
      const cv=document.createElement('canvas');cv.width=512;cv.height=896;
      const map=new T.CanvasTexture(cv);map.anisotropy=8;
      const paper=new T.Mesh(new T.PlaneGeometry(1,1,8,40),
        new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true}));
      paper.frustumCulled=false;paper.visible=false;outlet.add(paper);outlet.paper=paper;
      const geo=paper.geometry;
      geo.setAttribute('color',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3))
    }
    const paper=outlet.paper,map=paper.material.map,c=map.image.getContext('2d');
    c.fillStyle='#fffef5';c.fillRect(0,0,512,896);
    c.fillStyle='#202321';c.textAlign='center';
    function line(str,y,size){c.font='bold '+size+'px "Microsoft JhengHei",monospace';c.fillText(str,256,y,454)}
    line(title,100,60);line(atm?'ATM   •   0142   /   交易明細':'24 CORNER   /   門市服務',166,31);
    for(const y of [213,465,753])for(let i=30;i<480;i+=16)c.fillRect(i,y,9,3);
    line(item,312,52);line(price,415,71);
    line(atm?'提款完成':proof?'請至櫃台領獎':'請持本單至櫃台繳費',550,37);
    for(let i=0;i<82;i++)c.fillRect(51+5*i,608,1+((i*13+amount) % 7)%4,98);
    line('24 CORNER    •    SAMPLE',824,29);map.needsUpdate=true;
    return {paper,title,item,price,atm,amount,last:-1,step:-1}
  }
  function advance(job,t){
    const {paper,atm}=job;
    const progress=T.MathUtils.clamp((t-feedStart)/(feedEnd-feedStart),0,1);
    const step=Math.floor(progress*10);
    if(step!==job.step&&t>=feedStart){
      job.step=step;noise(step===10?.085:.06,step===10?3400:1050+step%2*350,.023)
    }
    const frame=Math.floor(t*10);
    if(frame!==job.last&&t>=.48&&t<collect){
      job.last=frame;pages[id].map.redraw()
    }
    if(progress<=0)return;
    paper.visible=true;
    // Advance a fixed-size print through the rollers. The free end curls over the ledge.
    const fed=(step+smooth(progress*10-step,0,.84))/10;
    const length=atm?.172:.243,width=atm?.104:.163;
    const {position,uv,color}=paper.geometry.attributes;
    const take=smooth(t,collect,done);
    for(let j=0;j<=40;j++){
      const d=length*fed*j/40;
      const arc=Math.max(0,d-(atm?.022:.099));
      const bend=arc/.11;
      for(let i=0;i<=8;i++){
        const n=j*9+i,x=i/8-.5;
        const y=-.11*(1-Math.cos(bend))+.0035*Math.sin(d*33)+.007*x*x;
        const z=d-arc+.11*Math.sin(bend);
        position.setXYZ(n,x*width,y,z);
        uv.setXY(n,i/8,fed*(1-j/40));
        const light=(.57+.42*smooth(d,0,.034))*(.96+.035*Math.sin(d*56+x));
        color.setXYZ(n,light,light,light)
      }
    }
    position.needsUpdate=uv.needsUpdate=color.needsUpdate=true;
    paper.position.set(.036*take,-.55*take*take,.44*take);
    paper.rotation.x=.65*take;
    if(t>collect-.62){
      const reach=smooth(t,collect-.62,collect);
      const pt=new T.Vector3().fromBufferAttribute(position,36*9+8);
      props.grasp(paper,pt.x+.15*(1-reach),pt.y-.24*(1-reach),pt.z-.018+.08*(1-reach),-.17,1-reach,.119)
    }
  }
  function draw(c){
    const p=state().player,atm=id==='atm',accent=atm?'#00665c':'#c83920';
    keys=[];
    function fill(x,y,w,h,color,r=0){
      c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
    }
    function text(s,x,y,size,color='#173237',align='left',max=940){
      c.fillStyle=color;c.font='bold '+size+'px "Microsoft JhengHei",sans-serif';
      c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,max)
    }
    function key(x,y,w,h,name,action,value,sub){
      const hit=pressed&&pressed.action===action&&pressed.value===value;
      keys.push({x,y,w,h,action,value});
      fill(x,y+5,w,h,'#c2cecc',13);fill(x,y,w,h,hit?'#ffdc91':'#fff',13);
      text(name,x+w/2,y+h/2-(sub?19:0),action==='exit'?35:44,accent,'center',w-30);
      if(sub)text(sub,x+w/2,y+h/2+34,31,'#425959','center',w-30)
    }
    fill(0,0,1024,788,'#edf2f1');fill(0,0,1024,108,accent);
    text(atm?'青山銀行   /   提款':'ibon   票券與繳費',36,55,49,'white');
    if(tap?.auth&&tap.t>=.45){
      const scan=tap.key.action==='scan';
      text(tap.t>=1.9?'驗證成功':scan?'行動銀行掃碼':'正在讀取金融卡',512,222,57,accent,'center');
      if(scan)props.qr(c,337,307,350);
      else text('請稍候…',512,465,46,accent,'center');
      return
    }
    if(tap?.print&&tap.t>=.48){
      const {title,item,price}=tap.print,t=atm?tap.t-delay:tap.t;
      if(atm&&tap.t<pickup){
        text(tap.t<1.35?'交易處理中':tap.t<2.02?'正在出鈔':'請取走現金',512,256,65,accent,'center');
        text(price,512,408,76,'#173237','center');
        text('↓  下方鈔票出口',512,609,42,accent,'center');return
      }
      const status=t<feedStart?'交易處理中':t<(tap.print.collect?tap.print.collect-.75:feedEnd)?'正在列印':'請取走單據';
      text(status,512,249,68,accent,'center');
      text(title,512,355,40,'#355154','center');
      text(item+'    '+price,512,439,48,'#173237','center');
      fill(122,532,780,19,'#d1dedc',9);
      fill(122,532,780*smooth(t,.48,tap.print.collect??feedEnd),19,accent,9);
      text(t<feedStart?'請稍候…':atm?'右側明細表出口  →':tap.print.count?'←  請至印表機取件':'↓  下方取單口',512,666,40,accent,'center');
      return
    }
    key(810,16,182,72,'離開 ×','exit');
    if(menu==='auth'){
      text('請選擇提款方式',512,236,54,accent,'center');
      key(32,328,467,225,'插入金融卡','card',null,'Insert card');
      key(525,328,467,225,'行動銀行掃碼','scan',null,'Scan QR code');
      text('遊戲模擬   /   無需真實銀行資料',512,690,32,accent,'center');return
    }
    if(menu==='print'){
      const P=p.pr;
      text('A4 文件列印',35,177,48,accent);
      if(p.needHelp){
        text('印表機卡紙，請聯絡店員',512,320,43,accent,'center');
        key(110,444,804,132,'請店員協助','help');return
      }
      key(32,248,470,140,(P.col?'':'✓  ')+'黑白','mono',null,'NT$ 2 / 張');
      key(522,248,470,140,(P.col?'✓  ':'')+'彩色','color',null,'NT$ 10 / 張');
      key(32,420,240,118,'−','prm');key(752,420,240,118,'＋','prp');
      text(P.n+' 張',512,480,56,accent,'center');
      key(32,585,290,145,'返回','back');
      key(344,585,648,145,'列印   NT$ '+P.n*(P.col?10:2),'prgo',null,'請至左側印表機取件');return
    }
    text(atm?'錢包現金   NT$ '+p.wallet.toLocaleString():'選擇服務，列印繳費單後至櫃台付款',35,167,38);
    (atm?[1000,2000,3000,5000]:IBON).forEach((v,i)=>{
      key(32+488*(i%2),222+174*(i>>1),472,154,atm?'NT$ '+v.toLocaleString():v[0],
          atm?'atm':'ib',atm?v:i,atm?'提款':'NT$ '+v[1].toLocaleString())
    });
    if(atm){
      text('請選擇提款金額',40,628,41,accent);
      text('跨行提款手續費 NT$5',40,709,32)
    }else{
      const entry={unchecked:['查詢載具中獎發票','check-invoices','電子發票'],
        winner:['列印中獎證明聯','print-proof','AB-03186427   六獎 NT$200'],
        printed:['持證明聯去櫃台','claim-queue','六獎 NT$200'],
        redeemed:['已領取 NT$200',null,'電子發票']}[p.invoiceClaim];
      key(596,580,396,141,'文件列印','setup',null,'A4  /  黑白・彩色');
      if(entry?.[1])key(32,580,544,141,...entry.slice(0,2),null,entry[2]);
      else text('已領取 NT$200',40,650,42);
      text('本次消費的發票尚未開獎',36,759,26)
    }
  }
  function close(){
    if(id)screens[id].material.map=pages[id].idle;
    props.hide();if(tap?.print?.paper)tap.print.paper.visible=false;
    if(tap)fx.cancelPress();
    id=tap=pressed=null;keys=[]
  }
  function open(name,printSetup=false){
    close();id=name;age=0;
    menu=id==='atm'?'auth':printSetup?'print':'home';
    if(printSetup)state().player.pr??={n:3,col:false};
    const screen=screens[id];
    if(!pages[id])pages[id]={idle:screen.material.map,map:tex(1024,788,draw)};
    screen.material.map=pages[id].map;pages[id].map.redraw()
  }
  function click(pointer){
    if(tap||age<.32)return;
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObject(screens[id],false)[0];
    if(!hit){close();return}
    const x=1024*hit.uv.x,y=788*(1-hit.uv.y);
    const key=keys.find(k=>x>=k.x&&x<=k.x+k.w&&y>=k.y&&y<=k.y+k.h);
    if(!key)return;
    tap={key,t:0};fx.press(0,hit.point)
  }
  function tick(dt,p,running,reduced){
    if(!id)return;
    if(p.state!=='walk'||p.path.length||p.arrested){close();return}
    if(!running)return;
    age+=dt;
    if(!tap)return;
    tap.t+=dt*(reduced?3:1);
    if(tap.t>=.21&&!pressed){
      pressed=tap.key;
      const a=pressed.action;
      if(a==='card'||a==='scan')tap.auth=true;
      else if(a==='setup'){p.pr??={n:3,col:false};menu='print'}
      else if(a==='back')menu='home';
      else if(a==='mono'||a==='color')p.pr.col=a==='color';
      else if(a==='prgo'){
        if(Math.random()<.3){
          p.needHelp=true;p.helped=false;p.printPending=true;p.say('印表機卡紙了！',2)
        }else tap.print=printJob(p)
      }
      else if(['atm','ib','print-proof'].includes(pressed.action))tap.print=receipt(pressed);
      else if(!['exit','claim-queue'].includes(pressed.action)){
        spotAct({direct:true,dataset:{s:pressed.action,v:pressed.value}})
      }
      pages[id].map.redraw()
    }
    if(tap.auth){
      props.auth(pressed.action,tap.t);
      const frame=tap.t>=1.9?2:tap.t>=.45?1:0;
      if(tap.frame!==frame){tap.frame=frame;pages[id].map.redraw()}
      if(tap.t<(pressed.action==='card'?2.91:2.56))return;
      props.hide();menu='amounts'
    }
    if(tap.print){
      if(tap.print.atm&&!tap.print.paid){
        props.dispense(tap.print,tap.t);
        const stage=tap.t<.48?0:tap.t<1.35?1:tap.t<2.02?2:3;
        if(tap.stage!==stage){tap.stage=stage;pages[id].map.redraw()}
        if(tap.t<pickup)return;
        // Cash is final once collected, even if the player skips the receipt.
        tap.print.paid=true;props.hide();
        spotAct({direct:true,dataset:{s:'atm',v:tap.print.amount}})
      }
      const elapsed=tap.t-(tap.print.atm?delay:0);
      if(tap.print.count){
        props.print(tap.print,tap.t);
        if(tap.t>=.48&&tap.print.last!==Math.floor(tap.t*8)){
          tap.print.last=Math.floor(tap.t*8);pages[id].map.redraw()
        }
      }else advance(tap.print,elapsed);
      if(elapsed<(tap.print.done??done))return;
      props.hide();if(tap.print.paper)tap.print.paper.visible=false;
      // Closing before delivery cancels the transaction. Commit once, on collection.
      if(!tap.print.paid)spotAct({direct:true,finished:true,dataset:{s:pressed.action,v:pressed.value}})
    }
    if(tap.t>=.52){
      const a=tap.key.action;tap=pressed=null;
      if(a==='atm')menu='auth';
      if(a==='prgo'&&!p.needHelp||['exit','ib','claim-queue'].includes(a))close();
      else pages[id].map.redraw();
      if(a==='claim-queue')spotAct({direct:true,dataset:{s:a}})
    }
  }
  return {open,close,click,tick,
    resumePrint(){
      menu='print';pressed={action:'prgo'};tap={t:.24,key:pressed,print:printJob(state().player)}
    },get active(){return id},
    get width(){return T.MathUtils.lerp(id==='atm'?.393:.526,tap?.print?.count?.48:id==='atm'?.29+.126*cashView():.415,framing())},
    get aim(){
      const screen=screens[id];screen.getWorldPosition(aim);
      const outlet=tap?.print?.count?screen.printer:tap?.auth?screen.reader:screen.outlet;
      focus.set(0,-.032,.081);outlet.localToWorld(focus);
      if(cashView())focus.lerp(screen.cashOutlet.localToWorld(new T.Vector3(0,-.025,.083)),cashView());
      return aim.lerp(focus,framing())
    }}
}
