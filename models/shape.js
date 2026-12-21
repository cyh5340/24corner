// Rest-pose tailoring for the first-person cast. Each scan already carries
// its wearer's height and girth. Shape the contours around the same joints.
const walkBodyShape=(()=>{
  const cache=new WeakMap();
  const {abs,sign,max}=Math;
  // Shoulder breadth per side, waist suppression per side, chest depth,
  // upper back curvature and thigh fullness, in millimetres.
  const fit=[
    [ 6,14,10, 4, 1], [ 5,10,14, 3,-3],
    [ 3, 9, 8, 7, 2], [-2, 5, 8,11, 4],
    [ 3, 9,11, 3,-4], [11, 7, 9, 6, 9],
    [ 8,15,11, 4, 0], [ 6,12,14, 4,-1],
    [ 7, 4, 6, 9,10], [-2,12, 8, 4,-3],
    [ 8, 6, 6, 3, 2]
  ];
  function bulge(offset,extent){
    const t=offset/extent;
    return t*t>=1?0:(1-t*t)**2
  }
  // Evening clothes have lofted sleeves and a separate moving skirt.
  // Round the shoulder caps and draw the collar up to the neck while
  // keeping the seam at the waist coincident with the skirt.
  function eveningFit(geo){
    const {position:p,sleeve}=geo.attributes,s=THREE.MathUtils.smoothstep;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),a=abs(x),y=p.getY(i),z=p.getZ(i);
      if(sleeve.getX(i)){
        const cap=s(y,1.327,1.43);
        const cuff=bulge(y-.99,.062);
        const middle=sign(x)*(x>0?.401:.411);
        p.setXYZ(i,x-sign(x)*.012*cap+(x-middle)*cuff*.14,
          y-.011*cap,z+cuff*(z+.004)*.13);
      }else if(y>1.075){
        const shoulder=bulge(y-1.411,.084)*s(a,.08,.167);
        const back=bulge(y-1.311,.137)*(1-s(z,-.06,0));
        const clavicle=bulge(y-1.447+.28*a,.021)*s(z,0,.051);
        const lift=bulge(y-1.454,.044)*(1-s(a,.04,.13));
        p.setXYZ(i,x*(1-.02*shoulder),y-.011*shoulder+.011*lift,
          z-.007*back+.003*clavicle+.004*bulge(y-1.243,.126)*s(z,0,.08))
      }
    }
    geo.computeVertexNormals();
    return geo
  }
  return function walkBodyShape(base,id,denim,late,garmentNormals,seams){
    if(!fit[id])return base;
    if(cache.has(base))return cache.get(base);
    const [breadth,waist,chest,back,leg]=fit[id];
    const strap=late<0&&(id===2||id===4);
    const geo=new THREE.BufferGeometry(),s=THREE.MathUtils.smoothstep;
    // Share indices, skin weights and texture coordinates across cameras.
    geo.setIndex(base.index);
    for(const [key,a] of Object.entries(base.attributes))
      geo.setAttribute(key,key==='position'||key==='normal'?a.clone():a);
    if(late>=4){
      cache.set(base,eveningFit(geo));
      return geo
    }
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=abs(x),side=sign(x);
      if(y<=.131||y>=1.465)continue;
      if(y<.94){
        // Work around each leg's own centre. Keep the sole, ankle and
        // trouser hem fixed while letting the calf taper into the knee.
        const t=s(y,.131,.199)*(1-s(y,.842,.94));
        const calf=bulge(y-.29,.12),knee=bulge(y-.45,.079);
        const thigh=bulge(y-.685,.195),seat=bulge(y-.843,.113);
        const mid=denim?.12:.144;
        const out=(a-mid)/.079,front=(z+(denim?.029:-.019))/.087;
        const taper=late===1||late===3?0:1;
        const dx=(thigh*leg+seat*(denim?4:1)-taper*(knee*5+10*(1-s(y,.17,.33))))*out;
        const dz=(thigh*(4+leg)+seat*3)*front
          +taper*(5*knee-6*calf-7*front*(1-s(y,.18,.3)))
          -seat*(denim?10:7)*(1-s(z,-.1,-.024));
        p.setXYZ(i,x+.001*t*side*dx*s(a,0,.052),y,z+.001*t*dz);
        continue
      }

      // Preserve the wrists and the neckline. The two scans hold their
      // upper arms at different angles in the reference pose.
      const armLine=(1.19-y)*(denim?.59:.42);
      const arm=s(a,max(.116,.175+armLine),max(.182,.249+armLine));
      let gain=s(y,.94,1.023)*(1-s(y,1.407,1.465))*(1-arm*(1-s(y,1.066,1.209)));
      gain*=1-s(a,.258,.3)*(1-s(y,1.064,1.13));
      if(!gain)continue;
      if(strap){
        // The satchel webbing is fitted to the original front and back.
        const line=.03+.59*(y-1.23)+s(z,-.05,.05)*(.02*y-.032);
        gain*=.17+.83*s(abs(x-line),.031,.11)
      }
      const shoulder=bulge(y-1.367,.144)*s(a,.069,.202);
      const belt=bulge(y-1.111,.164)*(1-arm);
      const ribs=bulge(y-1.285,.157)*(1-arm);
      const front=s(z,-.045,.062),rear=1-s(z,-.09,-.018);
      const blade=bulge(a-.098,.084),spine=bulge(x,.053);
      const dx=breadth*shoulder-waist*belt*s(a,.011,.198);
      const dy=shoulder*(denim?9:4)-back*bulge(y-1.408,.081)*s(a,.115,.216);
      const dz=ribs*(front*chest*.93-rear*(back*blade-5*spine))
        +belt*(rear*(8+waist*.45)-front*waist*.31)
        +shoulder*(denim?9:2);
      p.setXYZ(i,x+.001*gain*side*dx,y+.001*gain*dy,z+.001*gain*dz)
    }
    if(garmentNormals&&seams)garmentNormals(geo,seams);
    else geo.computeVertexNormals();
    cache.set(base,geo);
    return geo
  }
})();
