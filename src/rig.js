import * as THREE from 'three';

// Heuristic quadruped rig. Assumes Y-up and animal length along Z.
export function makeQuadrupedRig(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  if (!isFinite(size.x) || size.length() < 0.001) throw new Error('Не удалось определить габариты модели');
  const sx=Math.max(size.x,0.001), sy=Math.max(size.y,0.001), sz=Math.max(size.z,0.001);
  const x=center.x, y=box.min.y+sy*0.52, z=center.z;
  const bone=(name,px,py,pz,parent)=>{const b=new THREE.Bone();b.name=name;b.position.set(px,py,pz);if(parent)parent.add(b);return b;};
  const hips=bone('hips',x,y,z,null);
  const spine=bone('spine',0,sy*0.02,-sz*0.18,hips);
  const chest=bone('chest',0,sy*0.03,-sz*0.18,spine);
  const neck=bone('neck',0,sy*0.02,-sz*0.20,chest);
  const head=bone('head',0,sy*0.02,-sz*0.13,neck);
  const tail1=bone('tail_01',0,-sy*0.02,sz*0.16,hips);
  const tail2=bone('tail_02',0,sy*0.02,sz*0.13,tail1);
  const tail3=bone('tail_03',0,sy*0.02,sz*0.13,tail2);
  const legs=[];
  for(const [label,side,front] of [['front_L',-1,true],['front_R',1,true],['back_L',-1,false],['back_R',1,false]]){
    const px=x+side*sx*0.31, pz=z+(front?-1:1)*sz*0.28;
    const hip=bone(label+'_upper',px-x,-sy*0.20,pz-z,front?chest:hips);
    const knee=bone(label+'_lower',0,-sy*0.25,front?-sz*0.015:sz*0.035,hip);
    const paw=bone(label+'_paw',0,-sy*0.20,-sz*0.025,knee);
    legs.push(hip,knee,paw);
  }
  const bones=[hips,spine,chest,neck,head,tail1,tail2,tail3,...legs];
  root.add(hips);
  const skeleton=new THREE.Skeleton(bones);
  const meshes=[];
  root.traverse(o=>{if(o.isMesh && !o.isSkinnedMesh)meshes.push(o);});
  let converted=0;
  for(const mesh of meshes){
    const g=mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    const positions=g.attributes.position, indices=[], weights=[];
    const candidates=bones.map((b,i)=>{b.updateMatrixWorld(true);return {i,p:b.getWorldPosition(new THREE.Vector3())};});
    for(let v=0;v<positions.count;v++){
      const p=new THREE.Vector3().fromBufferAttribute(positions,v);
      const nearest=candidates.map(c=>({i:c.i,d:Math.max(c.p.distanceTo(p),0.0001)})).sort((a,b)=>a.d-b.d).slice(0,4);
      const inv=nearest.map(n=>1/(n.d*n.d)),sum=inv.reduce((a,b)=>a+b,0);
      for(let k=0;k<4;k++){indices.push(nearest[k]?.i??0);weights.push(nearest[k]?inv[k]/sum:0);}
    }
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    const sk=new THREE.SkinnedMesh(g,mesh.material);sk.name=mesh.name||'AutoRiggedMesh';sk.castShadow=true;sk.receiveShadow=true;
    sk.bind(skeleton);sk.frustumCulled=false;
    const parent=mesh.parent;parent.add(sk);parent.remove(mesh);converted++;
  }
  root.updateMatrixWorld(true);
  return {skeleton,bones,converted};
}
