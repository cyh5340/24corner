// Check world-space heel, sole and toe support during steady walking.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../three.r149.min.js');
const env=vm.createContext({THREE:T,location:{search:'?heads=mesh'},URLSearchParams,atob});
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['cast','motion','actor'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../models/'+name+'.js'),'utf8'),env);
const actor=vm.runInContext('makeStoreActor',env);
for(const name of ['denim','shopper']){
  const {root,pose,stepLength}=actor(name,false),g=new T.Group();g.add(root);
  const rig={stride:1,held:{visible:false},limbs:[{hip:new T.Group()}],
    contacts:[new T.Mesh(),new T.Mesh()]};
  const ankle=root.children[0].skeleton.bones[5];
  const samples=[[],[],[]];
  for(let i=0;i<=60;i++){
    rig.phase=i*Math.PI/50;g.position.z=stepLength*i/50;
    pose(rig,i/100,g);
    const phase=i<11?0:i<41?1:2;
    samples[phase].push(ankle.localToWorld(new T.Vector3(0,-.095,[-.042,0,.153][phase])));
  }
  for(const points of samples){
    const drift=Math.max(...points.map(p=>Math.hypot(p.x-points[0].x,p.z-points[0].z)));
    const gap=Math.max(...points.map(p=>Math.abs(p.y)));
    console.log(name,'drift mm',Math.round(drift*1000),'gap mm',Math.round(gap*1000));
    if(!(drift<.015&&gap<.015))process.exitCode=1;
  }
}
