// Photographic projections for a continuous head in the walk camera.
// Coordinates are in the source atlases. Each row describes one identity:
// front crown/chin, near eye and ear at 45 degrees, then the side eye,
// nasal tip, chin height, ear and nape. The final ear is at 135 degrees.
const makeWalkHead=(()=>{
  const T=THREE,{smoothstep:s,lerp:mix,clamp}=T.MathUtils,cache=new Map();
  const fit=[
    [9,392,559,208,426,255,998,210,1054,263,387,843,255,712,1325,258],
    [461,817,567,637,429,686,1001,637,1054,692,814,851,685,709,1330,684],
    [12,250,462,134,367,168,782,136,820,168,249,682,167,593,1027,167],
    [292,533,469,413,378,461,784,412,816,445,524,688,454,586,1036,457],
    [566,812,460,690,366,716,791,687,822,723,802,687,715,587,1030,718],
    [848,1089,454,958,353,997,784,958,822,992,1086,676,994,589,1032,995],
    [10,236,453,124,361,151,768,125,797,158,235,672,148,586,1012,151],
    [290,517,458,400,364,434,767,401,796,436,513,669,433,589,1013,434],
    [567,800,458,673,356,711,766,674,803,706,802,653,710,576,1007,710],
    [847,1083,466,962,378,995,780,963,813,996,1075,686,996,593,1008,996],
    [64,560,663,315,481,367,1199,319,1265,390,555,1008,363,872,1628,367]
  ];
  // Section heights run from the crown through brow, eye, cheek, lips and
  // mandible. The nape rises towards the occiput independently of the chin.
  const sections=[
    // height, half breadth, front depth, back depth, nape height
    [0,0,0,0,0],[.026,.131,.145,.152,.026],
    [.079,.211,.235,.241,.079],[.15,.274,.303,.32,.15],
    [.244,.318,.362,.381,.244],[.348,.334,.385,.404,.348],
    [.429,.334,.382,.406,.429],[.471,.33,.388,.401,.471],
    [.519,.326,.378,.394,.519],[.585,.323,.383,.368,.585],
    [.644,.316,.388,.354,.653],[.704,.305,.391,.318,.735],
    [.768,.29,.394,.265,.815],[.816,.277,.399,.211,.862],
    [.864,.254,.387,.146,.893],[.926,.208,.391,.059,.917],
    [.968,.152,.382,-.071,.94],[.992,.092,.355,-.184,.979],
    [1,0,.29,-.29,1]
  ];
  const gauss=(v,w)=>Math.exp(-(v*v)/(w*w));
  function sample(t,k){
    let j=1;
    while(j<sections.length-1&&sections[j][0]<t)j++;
    const a=sections[j-1],b=sections[j],p=sections[Math.max(0,j-2)],n=sections[Math.min(sections.length-1,j+1)];
    const d=b[0]-a[0],u=(t-a[0])/d;
    return mix(a[k],b[k],u*u*(3-2*u))+u*(1-u)*d*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(n[k]-a[k])/(n[0]-a[0]))
  }
  function geometry(id,image,bounds,eyes,h,radius){
    const [,top,bottom,cols,anchors]=bounds,[L,R,ey,,my]=eyes;
    const [crown,chin,obX,obY,obEar,obEarY,,sy,tip,tipY,base,ex,eySide,nape,farEar,farY]=fit[id];
    const H=chin-crown,centre=(L+R)*.5,pupil=(R-L)/2/H;
    const size=h*.90,cap=id===6||id===7||id===10,bob=id===1,grey=id===3;
    const breadth=[.986,.956,.993,1,.94,1.108,.983,.955,1.055,.961,1.024][id];
    const width=.326*breadth,earY=.64;
    const taper=[.07,.141,.049,.027,.156,0,.084,.105,.004,.068,.045][id];
    const p=[],idx=[],projections=[[],[],[],[],[]],local=[];
    const {width:W,height:HH}=image;
    const yAt=(t,a,b,c,d)=>t<.519?mix(a,b,t/.519):t<.80?mix(b,c,(t-.519)/.281):mix(c,d,(t-.8)/.2);
    const toY=t=>yAt(t,crown,ey,my,chin);
    const sideY=t=>yAt(t,crown+sy-ey,sy,tipY+(base-tipY)*.427,base);
    // The five cameras project onto the same surface. Stitch in hair and
    // unmarked cheek areas, keeping the eyes and lips on a single exposure.
    function point(x,t,z,a,detail=0,solo,neck){
      const ax=Math.abs(x),f=Math.abs(a),side=Math.sign(a)||1;
      const face=detail===0&&f<1.11;
      const fringe=bob&&x>0&&t<.51?.26*(1-s(t,.345,.51)):0;
      const frontEnd=1-s(f,bob?.50+fringe:.69,bob?.72+fringe:1.015);
      const obEnd=1-s(f,bob?.73+fringe:1.08,bob?.96+fringe:1.36);
      const profileEnd=1-s(f,1.89,2.19);
      const rearEnd=1-s(f,2.30,2.67);
      const weights=[frontEnd,obEnd-frontEnd,profileEnd-obEnd,rearEnd-profileEnd,1-rearEnd];
      const yy=toY(t),py=sideY(t),q=clamp((t-.519)/.126,0,1);
      const eyeZ=.345,along=(z+.04)-ax;
      const oblique=obEar+(obX-obEar)*(along+width)/(eyeZ+.04-pupil+width);
      const profile=z<-.04?ex+(z+.04)/.36*(ex-nape):ex+(z+.04)/.522*(tip-ex);
      const rear=farEar+(ax-width+z+.04)*H*.69;
      const pixels=[
        [centre+x*H,yy],[oblique,yy+(obY-ey)*(1-q)+(obEarY-eySide)*q],
        [profile,py],[rear,py+farY-eySide],[anchors[4]-x*H,yy]
      ];
      // The visor has its own surface. Keep the photographed leading edge
      // off the forehead, where it would look like a second bill from below.
      if(cap&&detail===0&&t<.47&&f<1.4){
        const seam=.294+.128*(ax/.317)**2;
        const shadow=s(t,seam-.01,seam+.018);
        const hat=id===10?.225:.14;
        const front=crown+H*(hat+.137*(ax/.317)**2);
        const side=crown+H*((id===10?.21:.146)+.18*s(f,.59,1.34));
        const k=(1-shadow)*(1-s(f,1.07,1.4));
        for(let i=0;i<2;i++){
          const capY=mix(crown,i?side:front,clamp((t-.061)/(seam-.061),0,1));
          pixels[i][1]=mix(pixels[i][1],capY,k)
        }
      }
      // None of the five cameras sees the top of the crown. Fold the
      // projection inward there, away from the cut-out edges of the photos.
      if(t<.21){
        const k=1-s(t,0,.21);
        const centres=[centre,obEar+.236*H,ex+.04*H,farEar-.19*H,anchors[4]];
        pixels.forEach((uv,i)=>{
          if(cap&&i<2){
            uv[0]=mix(uv[0],centres[i],.10*k);
            uv[1]+=H*(id===10?0:.032)*k
          }else{
            uv[0]=mix(uv[0],centres[i],.51*k);
            uv[1]+=H*.077*k
          }
        })
      }
      if(detail===0){
        // All meridians converge at the poles. A single exposure here
        // prevents pinwheel seams on the crown and the underside of the jaw.
        const pole=1-s(t,cap?.079:.007,cap?.094:.065)+s(t,.961,1);
        const source=t<.3&&cap?4:0;
        for(let i=0;i<5;i++)weights[i]=mix(weights[i],i===source?1:0,pole)
      }
      if(solo){weights.fill(0);weights[solo[0]]=1;pixels[solo[0]]=[solo[1],solo[2]]}
      if(neck){
        // Carry the photographed hairline onto the rear of the neck.
        // Let the texture fade into skin before the shoulders take over.
        const nape=s(-Math.cos(a),.02,.72)*(1-s(neck[1],.33,.5));
        weights[2]=1-nape;weights[4]=nape;
        pixels[4][1]=toY(t-.019)
      }
      for(let j=0;j<5;j++){
        const [u,v]=pixels[j];
        projections[j].push(clamp(u,cols[j]+3,cols[j+1]-3)/W,1-clamp(v,top+3,bottom-3)/HH,weights[j])
      }
      p.push(x*size,(1-t)*size-.021,z*size+.006);
      if(neck)local.push(neck[0],neck[1],neck[2],detail);
      else local.push(face?x:side*2,t,pupil,detail)
    }
    function grid(n,rows,vertex,flip=false,wrap=false){
      for(let j=0;j<=rows;j++)for(let i=0;i<=(wrap?n-1:n);i++){
        vertex(i/n,j/rows);
        if(j&&(i||wrap)){
          const b=p.length/3-1,a=i?b-1:b+n-1,d=b-(wrap?n:n+1),c=a-(wrap?n:n+1);
          if(flip)idx.push(c,b,a,c,d,b);else idx.push(c,a,b,c,b,d)
        }
      }
    }
    grid(104,78,(u,v)=>{
      const a=(u-.5)*Math.PI*2,c=Math.cos(a),sn=Math.sin(a),t=.5-.5*Math.cos(v*Math.PI);
      const nape=sample(t,4),front=s(c,-.45,.84);
      const hair=1-s(t,.26,.54);
      const wave=hair*(.006*Math.sin(7*a+4*t)+.004*Math.sin(13*a+19*t))*s(t,0,.12);
      const volume=hair*(grey?.14:bob?.094:cap?.026:id===0?.086:.038)+wave;
      let r=sample(t,1)*(breadth+volume-taper*s(t,.704,.954));
      if(grey)r+=.084*gauss(t-.48,.257)*s(t,0,.22);
      const x=sn*r,ax=Math.abs(x);
      const a1=sample(t,2),a2=sample(t,3),bias=(a1-a2)*.5;
      let z=bias+(a1+a2)*.5*c;
      z*=1+volume*.76;
      // Flatten the maxilla relative to the temples. The nasal bridge,
      // eyelids, cheekbones, philtrum and chin have their own highlights.
      const nasal=gauss(x,.041)*(.052*gauss(t-.605,.099)+.061*gauss(t-.665,.045));
      const ala=.028*gauss(ax-.044,.026)*gauss(t-.686,.027);
      const orbit=-.026*gauss(ax-pupil,.078)*gauss(t-.522,.046);
      const brow=.014*gauss(ax-pupil,.094)*gauss(t-.451,.037);
      const cheek=.034*gauss(ax-.176,.09)*gauss(t-.623,.105);
      const lip=gauss(x,.107)*(.018*gauss(t-.782,.019)+.017*gauss(t-.823,.018));
      z+=s(c,.22,.83)*s(t,0,.1)*(1-s(t,.976,1))*(nasal+ala+orbit+brow+cheek+lip+.018*gauss(x,.108)*gauss(t-.917,.045));
      const rounded=mix(t*t/.03,t,s(t,.005,.03));
      point(x,mix(nape,t,front)+(rounded-t),z,a)
    },false,true);
    // Locks sweep over one temple, tuck behind the other ear and roll
    // back in under the cut. Leave the actual jaw free to move underneath.
    if(bob)grid(84,36,(u,v)=>{
      const end=1.31+.45*s(v,.14,.61)-.26*s(v,.61,.98);
      const start=.44+.36*s(v,.04,.51)+.28*s(v,.52,.96);
      const a=mix(start,2*Math.PI-end,u);
      const wave=.005*Math.sin(17*a-4*v)+.002*Math.sin(33*a+2*v);
      const t=.043+v*(.975+.012*Math.cos(7*a)+wave);
      const edge=1-s(Math.min(u,1-u),0,.095);
      const r=Math.sqrt(1-(1-clamp((v+.036)*2.15,0,1))**2)
        *(1-.13*s(v,.79,1)-.15*s(v,.952,1)-.155*edge)*(.86+.14*s(v,.045,.235));
      const x=(.422+wave)*r*Math.sin(a),z=(.45+wave)*r*Math.cos(a)-.022;
      const px=1599-116*Math.sin((.5-u)*2.67);
      const blend=s(v,.15,.39);
      point(x,t,z,a,1,[4,mix(1599-x*H*.76,px+4*Math.sin(6*v+a),blend),479+v*332])
    });
    if(bob)grid(56,18,(u,v)=>{
      const a=mix(1.03,4.85,u),r=Math.sin(Math.PI*v)**.37;
      point(.328*r*Math.sin(a),.58+.437*v,.316*r*Math.cos(a)-.068,a,1,
        [4,1521+158*u,628+178*v])
    });
    // Folded helix and an inset concha. The ear uses the profile exposure
    // on both sides of the skull, so the rim stays visible from behind.
    for(const sign of [-1,1])grid(24,20,(u,v)=>{
      const a=u*Math.PI*2,y=-Math.cos(v*Math.PI),sn=Math.sin(v*Math.PI);
      const z=Math.cos(a)*sn,k=1-.54*gauss(y,.58)*gauss(z,.58);
      const x=width-.015+.037*Math.sin(a)*sn*k-.022*y;
      point(x*sign,earY+y*.116,-.04+z*.071+y*.018,sign*1.57,1,
        [2,ex+(z*.07+y*.018)*H,eySide+y*H*.106])
    },sign<0,true);
    // A projecting, curved bill leaves a readable underside in profile.
    if(cap){
      const bill=id===10?124:66;
      const edge=id===10?1298:id===6?803:799;
      const mid=id===10?224:id===6?74:352;
      grid(44,14,(u,strip)=>{
        const x=2*u-1,arch=Math.sqrt(Math.max(0,1-x*x));
        const v=Math.min(1,strip*14/12),lip=s(strip,12/14,1);
        const z=.095+arch*(.128+.365*v+.003*Math.sin(Math.PI*lip));
        const t=.276+.137*x*x+.021*v+.011*lip;
        point(x*.317,t,z,x,2,[2,edge-(1-v)*bill,mid+.022*H*v+Math.abs(x)*.022*H])
      },true)
    }
    if(id===4||id===7){
      const pony=id===7;
      grid(32,22,(u,v)=>{
        const a=u*Math.PI*2,y=-Math.cos(Math.PI*v),r=Math.sin(Math.PI*v);
        const x=.131*Math.sin(a)*r*(1+.14*y),z=.112*Math.cos(a)*r;
        const d=pony?.193:.111;
        point(x,(pony?.823:.739)+y*d,z-.354-.035*y,a,1,
          [4,(pony?1244:1254)+x*H*.8,(pony?501:750)+y*d*H*.63])
      },false,true)
    }
    // The clavicular ends stay in the shirt. The upper ends follow the
    // mastoids behind each ear. Project neck skin from the same side view.
    grid(56,28,(u,v)=>{
      const a=(u-.5)*Math.PI*2,c=Math.cos(a),sn=Math.sin(a);
      const y=.05-.153*v,front=s(c,.12,.63),back=1-s(c,-.93,-.15);
      const band=gauss(Math.abs(a)-.38-.97*(1-v),.178);
      const muscle=.0032*band*gauss(v-.53,.37);
      const throat=.003*gauss(a,.21)*gauss(v-.55,.083);
      const r=radius*(.944+.103*gauss(v-.17,.195)+.226*s(v,.51,1))+muscle;
      const x=sn*r,z=c*r+.003+.003*s(v,.36,.97)+throat
        -.005*back*gauss(v-.23,.32)-.005*front*(1-s(v,.3,.8));
      const px=ex+H*(bob?.146+.058*c:.032+.115*c);
      point(x/size,1-(y+.021)/size,(z-.006)/size,a,3,[2,px,base+H*(.115*v-.093)],[band,v,front])
    },false,true);
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('features',new T.Float32BufferAttribute(local,4));
    projections.forEach((uv,i)=>geo.setAttribute('photo'+i,new T.Float32BufferAttribute(uv,3)));
    geo.computeVertexNormals();
    return geo
  }
  return function(sheet,bounds,landmarks,id,h,radius,face,shoulderFrame,bareNeck){
    if(!cache.has(id))cache.set(id,geometry(id,sheet.image,bounds,landmarks[0],h,radius));
    const mat=new T.MeshPhongMaterial({color:0xcccccc,side:T.DoubleSide,shininess:21,specular:0x0b0806});
    mat.onBeforeCompile=shader=>{
      const uniform=(k,value)=>shader.uniforms[k]={value};
      uniform('atlas',sheet);uniform('acting',face.performance);uniform('expression',face.expression);
      uniform('look',face.gaze);uniform('faceHeight',h*.90);
      uniform('shoulderFrame',shoulderFrame);
      uniform('bareNeck',bareNeck);
      const slots=[0,1,2,3,4];
      const varyings=slots.map(i=>'varying vec3 vPhoto'+i+';').join('')+'varying vec4 vFeatures;\n';
      shader.vertexShader=varyings+slots.map(i=>'attribute vec3 photo'+i+';').join('')+
        `attribute vec4 features;
        uniform vec4 expression,acting,shoulderFrame;
        uniform vec3 look;
        uniform float faceHeight;
        vec3 neckRotation(vec4 turn,vec3 p){
          return p+2.*cross(turn.xyz,cross(turn.xyz,p)+turn.w*p);
        }
        `+
        shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        ${slots.map(i=>'vPhoto'+i+'=photo'+i+';').join('')}
        vFeatures=features;
        vFeatures.x=abs(features.x);
        if(features.w<.5){
          // Rotate the jaw about a hinge just below the ear. Use position
          // across the whole underside so the two sides cannot pull apart.
          float lower=smoothstep(.783,.829,features.y);
          float forward=smoothstep(.045,.335,(position.z-.006)/faceHeight);
          float jaw=lower*forward*acting.y;
          transformed.y-=faceHeight*.032*jaw;
          transformed.z-=faceHeight*.009*jaw;
        }
        if(features.w>2.5){
          float anchor=smoothstep(.14,.73,features.y);
          vec4 turn=normalize(mix(vec4(0.,0.,0.,1.),shoulderFrame,anchor));
          transformed=neckRotation(turn,position);
          vNormal=normalize(normalMatrix*neckRotation(turn,normal));
        }else if(abs(features.x)<1.){
          float x=features.x,ax=abs(x),y=features.y;
          vec2 d=vec2(ax-features.z,y-.519);
          float eyelid=exp(-dot(d*d,vec2(254.,746.)));
          float blink=look.z*(1.-smoothstep(.041,.082,abs(d.x)));
          float iris=exp(-dot(d*d,vec2(1250.,2020.)));
          float brow=exp(-210.*d.x*d.x-820.*pow(abs(d.y+.075),2.));
          float smile=expression.x+sign(x)*.29*expression.w;
          float corner=exp(-470.*pow(abs(ax-.104),2.)-295.*pow(abs(y-.80),2.));
          float lift=.024*expression.y+.014*sign(x)*expression.w-expression.z*(.014-.28*d.x);
          transformed.y+=faceHeight*(.024*corner*smile+brow*lift
            +.29*look.y*iris+eyelid*d.y*.24*smile
            +blink*(d.y-.005)*(1.-smoothstep(.022,.055,abs(d.y))));
          transformed.x+=faceHeight*(.29*look.x*iris+sign(x)*(.009*corner*smile-.011*brow*expression.z));
          transformed.z-=faceHeight*.004*eyelid*blink;
        }
      `);
      shader.fragmentShader=varyings+'uniform sampler2D atlas;uniform vec4 acting;uniform vec3 look;uniform bool bareNeck;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 colour=vec4(0.);
          ${slots.map(i=>'vec4 view'+i+'=texture2D(atlas,vPhoto'+i+'.xy);colour+=vec4(view'+i+'.rgb,1.)*view'+i+'.a*vPhoto'+i+'.z;').join('\n')}
          vec3 print=colour.rgb/max(.001,colour.a);
          vec3 ink=mix(vec3(.068,.055,.047),vec3(.52,.334,.224),smoothstep(.53,.69,vFeatures.y));
          print=mix(ink,print,smoothstep(.08,.64,colour.a));
          if(vFeatures.w>2.5){
            float v=vFeatures.y;
            float occlusion=.57+.40*smoothstep(.24,.75,v)-.24*smoothstep(.67,.97,v);
            occlusion-=.068*vFeatures.z*(1.-smoothstep(.48,.69,v));
            if(bareNeck){
              float shoulder=.24*smoothstep(.57,.85,v);
              print=mix(print,vec3(.813,.624,.481),shoulder);
              occlusion=mix(occlusion,1.,shoulder);
            }
            print*=occlusion+.048*vFeatures.x;
          }else if(vFeatures.w>1.5&&!gl_FrontFacing)print*=.59;
          else if(vFeatures.x<1.){
            float ax=abs(vFeatures.x),y=vFeatures.y;
            float mouth=(1.-smoothstep(.03,.106,ax))*acting.y;
            float line=y-.802+.32*ax*ax;
            float gap=(1.-smoothstep(.002,.011,abs(line)))*smoothstep(.05,.68,mouth);
            float enamel=smoothstep(.5,.88,mouth)*(1.-smoothstep(-.004,.001,line));
            print=mix(print,mix(vec3(.14,.062,.055),vec3(.56,.495,.411),enamel),gap*.81);
            vec2 offset=vec2(ax-vFeatures.z+.004,y-.515)-.006*normalize(vViewPosition).xy;
            print+=vec3(.27,.30,.31)*exp(-dot(offset,offset)*19000.)*(1.-look.z);
          }
          vec3 key=mix(vec3(1.,.99,.977),vec3(1.108,.995,.9),acting.z);
          key=mix(key,vec3(.89,1.,1.115),acting.w);
          diffuseColor.rgb*=print*key;
        `).replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          float underJaw=vFeatures.w<.5?smoothstep(.87,1.,vFeatures.y):0.;
          totalEmissiveRadiance+=diffuseColor.rgb*(.51-.19*underJaw);
        `)
    };
    const skull=new T.Mesh(cache.get(id),mat);
    skull.frustumCulled=false;skull.receiveShadow=true;skull.visible=false;
    return skull
  }
})();

