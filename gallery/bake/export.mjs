// Run with Node 24 from the repository root. The browser only loads the PNGs.
import * as T from '../../vendor/three.module.min.js';
import { installWings } from '../wings.js';
import { stations } from '../collection.js';
import { galleryRadius } from '../light.js';
import { writeFileSync } from 'node:fs';

const prefix=process.argv[2];
if(!prefix)throw new Error('Pass a scratch file prefix');
const scene=new T.Scene(), R=galleryRadius;
// Textured surfaces need only the same plane geometry in this pass.
installWings(scene,{centerRadius:R,innerRadius:R-2.2,outerRadius:R+2.2,wallHeight:5.15},1,{},null);
const bauhaus=stations.find(s=>s.code==='C11');
for(const side of [-1,1]){
  const th=bauhaus.arc/R, r=R+side*2.09;
  const proxy=new T.Mesh(new T.BoxGeometry(side>0?3.5:2.16,side>0?2.02:1.42,.094));
  proxy.rotation.y=th+Math.PI/2;
  proxy.position.set(r*Math.cos(th),2.18,-r*Math.sin(th));
  scene.add(proxy);
}
scene.updateMatrixWorld(true);
const world=new T.Matrix4(), p=new T.Vector3(), chunks=[];
scene.traverse(m=>{
  if(!m.isMesh||!m.material.visible||m.material.transparent)return;
  const g=m.geometry, {position:pos}=g.attributes;
  const n=g.index?.count||pos.count, count=m.isInstancedMesh?m.count:1;
  const xyz=new Float32Array(3*n*count);
  for(let i=0;i<count;i++){
    if(m.isInstancedMesh)m.getMatrixAt(i,world);else world.identity();
    world.premultiply(m.matrixWorld);
    for(let j=0;j<n;j++)p.fromBufferAttribute(pos,g.index?g.index.getX(j):j)
      .applyMatrix4(world).toArray(xyz,(i*n+j)*3);
  }
  chunks.push(Buffer.from(xyz.buffer));
});
writeFileSync(prefix+'.bin',Buffer.concat(chunks));
writeFileSync(prefix+'.json',JSON.stringify({R,lights:stations.map(s=>[s.arc,s.side==='outer'?1:-1]).concat([[bauhaus.arc,-1]])}));
