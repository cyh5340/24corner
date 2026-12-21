// One contact per leg, in world metres. The animation owns stride and ankle
// roll. Only the centre of pressure stays put while the character moves.
function plantWalkFoot(foot,g,ankle,scale,t,w,pitch,dt,hip){
  const yaw=g.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw),p=g.position;
  const side=Math.sign(ankle.x),pivot=pitch>0?.153:-.042;
  const roll=pivot*(1-Math.cos(pitch))+.095*Math.sin(pitch);
  // A walker braking mid-swing still needs to lift the shoe onto its
  // new resting spot even though the distance-driven phase has stopped.
  const swing=w>.01&&t>.60;
  if(swing){
    const sole=.095*Math.cos(pitch)+pivot*Math.sin(pitch);
    ankle.y=Math.max(ankle.y,sole+.035*Math.sin(Math.PI*w))
  }
  if(foot.x===undefined&&!swing){
    const z=ankle.z-roll;
    foot.x=p.x+scale*(c*ankle.x+s*z);
    foot.z=p.z+scale*(c*z-s*ankle.x);
    foot.yaw=yaw;
    foot.step=0;
    foot.progress=0
  }

  const reach=.813;
  if(foot.x!==undefined){
    const dx=(foot.x-p.x)/scale,dz=(foot.z-p.z)/scale;
    const x=c*dx-s*dz,z=s*dx+c*dz+roll;
    const error=Math.hypot(x-ankle.x,z-ankle.z);
    // Turn the inside foot first when pivoting. An interrupted stride can
    // also leave the support too far behind for the leg to straighten.
    const pivoting=w<.4&&Math.cos(yaw-foot.yaw)<.995;
    const limit=pivoting&&z>0?.052:.15;
    const over=hip&&Math.hypot(x-hip.x,ankle.y-hip.y,z-hip.z)>reach;
    if(!foot.step&&!swing&&(error>limit||side*x<.049||!pivoting&&over&&error>.022)){
      foot.step=Math.min(.037,.01+error*.18)
    }

    // Release at toe-off or pick up and set down during a short corrective
    // step. A planted shoe never eases towards the rest pose along the floor.
    // A steady stride already meets the swing curve at toe-off. Holding the
    // foot any longer would snap the ankle forward at full leg extension.
    if(swing&&w>.98&&!foot.step&&error<.012)foot.x=undefined;
    if(foot.step||swing){
      foot.progress=Math.min(1,foot.progress+dt*(swing?12:pivoting?10:7));
      if(foot.progress===1||swing&&t>.76)foot.x=undefined;
      ankle.y+=foot.step*Math.sin(Math.PI*foot.progress)
    }
    if(foot.x!==undefined){
      const u=foot.progress,blend=u*u*(3-2*u);
      ankle.x=side*Math.max(.047,side*(x+(ankle.x-x)*blend));
      ankle.z=z+(ankle.z-z)*blend
    }
  }
  if(!hip)return;

  // Keep the target inside the two-bone solve. Allow a small early heel
  // rise at full extension before shortening an unusually long step.
  const rx=ankle.x-hip.x,rz=ankle.z-hip.z;
  const radius=Math.hypot(rx,rz),height=hip.y-ankle.y;
  if(radius*radius+height*height>reach*reach){
    const rise=Math.min(.009,height-Math.sqrt(Math.max(0,reach*reach-radius*radius)));
    ankle.y+=rise;
    const f=Math.sqrt(Math.max(0,reach*reach-(height-rise)**2))/Math.max(radius,1e-6);
    ankle.x=hip.x+rx*f;ankle.z=hip.z+rz*f
  }
}
