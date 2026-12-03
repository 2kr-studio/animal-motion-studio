import * as THREE from 'three';
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js';
const mat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness});
function bone(parent,name,pos){const b=new THREE.Bone();b.name=name;b.position.set(...pos);parent.add(b);return b;}
function detail(parent,name,pos,scale,color,rough=.7){const m=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),mat(color,rough));m.name=name;m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function tubeDetail(parent,name,points,radius,color){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,16,radius,6,false),mat(color,.9));mesh.name=name;mesh.castShadow=true;parent.add(mesh);return mesh;}
export function createCatSample(){
 const root=new THREE.Group();root.name='ASTRA_CAT_REFERENCE';
 const hips=bone(root,'hips',[0,.78,.28]),spine=bone(hips,'spine',[0,0,-.18]),chest=bone(spine,'chest',[0,.015,-.36]),neck=bone(chest,'neck',[0,.025,-.28]),head=bone(neck,'head',[0,.015,-.18]);
 const tail1=bone(hips,'tail_01',[0,.04,.20]),tail2=bone(tail1,'tail_02',[0,.07,.21]),tail3=bone(tail2,'tail_03',[0,.11,.19]),tail4=bone(tail3,'tail_04',[0,.10,.16]);
 const legs=[];const paws=[];for(const [tag,x,z,front] of [['front_L',-.145,-.34,true],['front_R',.145,-.34,true],['hind_L',-.15,.48,false],['hind_R',.15,.48,false]]){const shoulder=front?bone(chest,tag+'_shoulder',[x*.75,-.09,-.06]):null;const upper=bone(front?shoulder:hips,tag+'_upper',[front?x*.25:x,front?-.06:-.10,front?-.02:.02]),lower=bone(upper,tag+'_lower',[0,-.235,0]),distal=bone(lower,tag+(front?'_wrist':'_hock'),[0,front?-.125:-.135,-.012]),paw=bone(distal,tag+'_paw',[0,front?-.080:-.070,-.013]);if(shoulder)legs.push(shoulder);legs.push(upper,lower,distal,paw);paws.push(paw);}
 const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});root.updateMatrixWorld(true);
 // Metaball surface fuses torso, neck, head, legs and tail into one continuous organic mesh.
 const material=new THREE.MeshStandardMaterial({color:'#b98552',roughness:.88,vertexColors:false});
 const mc=new MarchingCubes(48,material,true,true,100000);mc.isolation=80;mc.scale.set(.72,1.2,1.8);mc.position.set(0,.66,0);
 const balls=[
  [0,.10,.48,.72],[0,.12,.34,.55],[0,.14,.20,.42],[0,.14,.04,.37],[0,.17,-.13,.32],[0,.17,-.28,.28],[0,.19,-.43,.25],[0,.18,-.55,.20],
  // Rounded shoulder and upper-arm transitions blend into the rib cage.
  [-.20,-.10,-.12,.20],[.20,-.10,-.12,.20],[-.20,-.10,.40,.22],[.20,-.10,.40,.22],
  [-.20,-.28,-.13,.16],[.20,-.28,-.13,.16],[-.20,-.28,.40,.19],[.20,-.28,.40,.19],
  // Hindquarter muscles: fuller gluteal mass tapering into the thighs.
  [-.19,-.015,.52,.22],[.19,-.015,.52,.22],[-.205,-.19,.53,.18],[.205,-.19,.53,.18],
  [-.18,-.34,.48,.145],[.18,-.34,.48,.145],
  // Forelimb upper muscles and compact lower-leg transitions.
  [-.17,-.27,-.19,.125],[.17,-.27,-.19,.125],
  [-.16,-.43,-.20,.095],[.16,-.43,-.20,.095],
  [-.20,-.45,-.13,.14],[.20,-.45,-.13,.14],[-.20,-.45,.40,.14],[.20,-.45,.40,.14],
  [0,.24,.70,.15],[0,.30,.87,.13],[0,.36,1.04,.105],[0,.40,1.18,.075]
 ];
 for(const [x,y,z,s] of balls){
  // MarchingCubes uses normalized field coordinates; map authored model-space
  // positions back through the volume transform so the surface matches the rig.
  const nx=THREE.MathUtils.clamp(.5+x/.72,.02,.98);
  const ny=THREE.MathUtils.clamp(.5+y/1.2,.02,.98);
  const nz=THREE.MathUtils.clamp(.5+z/1.8,.02,.98);
  mc.addBall(nx,ny,nz,s);
 }
 mc.update();mc.geometry.computeVertexNormals();
 mc.updateMatrix();const geo=mc.geometry.clone();geo.applyMatrix4(mc.matrix);mc.parent?.remove(mc);
 const p=geo.attributes.position,indices=[],weights=[];
 // Measure each vertex against the full bone segment, not just the joint
 // origin. This keeps influence continuous along long limb and torso bones.
 const bp=bones.map((b,i)=>{
  const end=b.getWorldPosition(new THREE.Vector3());
  const start=b.parent?.isBone
   ? b.parent.getWorldPosition(new THREE.Vector3())
   : end.clone();
  return {i,start,end,delta:end.clone().sub(start)};
 });
 const segmentDistanceSq=(point,segment)=>{
  const lengthSq=segment.delta.lengthSq();
  const u=lengthSq>1e-8
   ? THREE.MathUtils.clamp(point.clone().sub(segment.start).dot(segment.delta)/lengthSq,0,1)
   : 0;
  const closest=segment.start.clone().addScaledVector(segment.delta,u);
  return point.distanceToSquared(closest);
 };
 for(let v=0;v<p.count;v++){
  const q=new THREE.Vector3().fromBufferAttribute(p,v);
  const near=bp.map(b=>({i:b.i,d2:Math.max(.0004,segmentDistanceSq(q,b))}))
   .sort((a,b)=>a.d2-b.d2).slice(0,4);
  // A softened inverse-distance falloff avoids abrupt transitions between
  // neighboring joints while retaining the four-influence GPU skin limit.
  const w=near.map(n=>1/Math.pow(n.d2,.72));
  const sum=w.reduce((a,b)=>a+b,0);
  for(let k=0;k<4;k++){
   indices.push(near[k].i);
   weights.push(w[k]/sum);
  }
 }
 geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
 const body=new THREE.SkinnedMesh(geo,material);body.name='Cat_Continuous_Skinned_Surface';body.castShadow=true;body.receiveShadow=true;root.add(body);root.updateMatrixWorld(true);body.bind(new THREE.Skeleton(bones));
 // Face details are separate rigid pieces for crisp eyes, nose and ears.
 detail(head,'ear_left',[-.105,.16,-.015],[.055,.105,.045],'#b98552');detail(head,'ear_right',[.105,.16,-.015],[.055,.105,.045],'#b98552');
 detail(head,'inner_ear_left',[-.108,.17,.018],[.031,.067,.012],'#c77d80');detail(head,'inner_ear_right',[.108,.17,.018],[.031,.067,.012],'#c77d80');
 for(const side of [-1,1]){detail(head,'eye_'+side,[side*.078,.062,-.177],[.026,.025,.016],'#a9b95a',.25);detail(head,'pupil_'+side,[side*.078,.062,-.191],[.007,.019,.008],'#17191b',.2);detail(head,'muzzle_'+side,[side*.044,-.055,-.23],[.048,.034,.035],'#eee1cb');}
 detail(head,'nose',[0,-.025,-.268],[.021,.015,.014],'#b96e70');
 // Fine whiskers and a subtle split mouth make the reference face readable at close range.
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){const y=-.045-i*.025; tubeDetail(head,'whisker_'+side+'_'+i,[[side*.055,y,-.235],[side*.16,y+.018,-.245],[side*.27,y+.035-i*.012,-.225]],.003,'#d8cbb7');}
  tubeDetail(head,'mouth_'+side,[[0,-.045,-.268],[side*.018,-.073,-.263],[side*.042,-.068,-.25]],.0035,'#493a35');
 }
 // Three soft toe pads per paw, parented to the paw bones so they follow the gait.
 paws.forEach((paw,index)=>{for(let toe=-1;toe<=1;toe++)detail(paw,'toe_'+index+'_'+toe,[toe*.027,-.005,-.045],[.022,.018,.032],'#a97852');});
 // Lower the rig slightly so the generated paw surface meets the studio floor.
 root.position.y=-.20;
 return {root,bones,mesh:body,metadata:{name:'Reference Cat',rig:'ASTRA Quadruped v3',boneCount:bones.length,meshType:'continuous skinned metaball surface'}};
}