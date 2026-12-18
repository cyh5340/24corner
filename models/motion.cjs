// Retarget joint directions from Quaternius Universal Animation Library (CC0).
const fs=require('fs'),T=require('../three.r149.min.js');
const path=process.argv[2]||'D:/castle-3d/game/castle/';
const nodes=JSON.parse(fs.readFileSync(path+'Superhero_Male_FullBody.gltf')).nodes;
const bones=nodes.map(n=>{
  const o=new T.Bone();o.name=n.name;
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  return o
});
nodes.forEach((n,i)=>n.children?.forEach(j=>bones[i].add(bones[j])));
const byName=Object.fromEntries(bones.map(o=>[o.name,o]));
const pos=n=>byName[n].getWorldPosition(new T.Vector3());
const pair=(a,b)=>pos(b).sub(pos(a)).normalize().toArray();
const output={};
for(const clip of JSON.parse(fs.readFileSync(path+'anims.json'))){
  if(!['Idle_Loop','Walk_Loop'].includes(clip.name))continue;
  clip.tracks=clip.tracks.filter(t=>byName[t.name.split('.')[0]]);
  const mix=new T.AnimationMixer(byName.root);
  mix.clipAction(T.AnimationClip.parse(clip)).play();
  const frames=[];
  for(let i=0;i<40;i++){
    mix.setTime(clip.duration*i/40);
    const frame=[pos('pelvis').toArray(),pair('pelvis','neck_01'),pair('upperarm_r','upperarm_l'),pair('thigh_r','thigh_l')];
    for(const side of ['_l','_r']){
      for(const [a,b] of [['thigh','calf'],['calf','foot'],['foot','ball'],['upperarm','lowerarm'],['lowerarm','hand']])
        frame.push(pair(a+side,b+side))
    }
    frames.push(frame.map(v=>v.map(n=>+n.toFixed(5))));
  }
  output[clip.name]=frames;
  console.log(clip.name,frames[0]);
  mix.stopAllAction()
}
fs.writeFileSync(__dirname+'/motion.js','const shopperMotion='+JSON.stringify(output)+';\n');
