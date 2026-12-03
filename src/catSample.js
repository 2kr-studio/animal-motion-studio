import * as THREE from 'three';

const mat=(color,roughness=.82)=>new THREE.MeshStandardMaterial({color,roughness});
function ellipsoid(parent,name,position,scale,material,segments=24){
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,segments,Math.max(12,Math.floor(segments*.7))),material);
 mesh.name=name;mesh.position.set(...position);mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function bone(parent,name,pos){const b=new THREE.Bone();b.name=name;b.position.set(...pos);parent.add(b);return b;}
function taperedSegment(parent,name,length,radiusTop,radiusBottom,material){
 const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radiusTop,radiusBottom,length,12,1),material);
 mesh.name=name;mesh.position.y=-length/2;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
export function createCatSample(){
 const root=new THREE.Group();root.name='ASTRA_CAT_REFERENCE';
 const fur=mat('#b98552'),cream=mat('#e5d1ae'),dark=mat('#49352b'),pink=mat('#b96e70'),eye=mat('#a8b94e',.3),black=mat('#17191b',.35),white=mat('#f3eee4');
 const hips=bone(root,'hips',[0,.78,.28]);
 const spine=bone(hips,'spine',[0,0,-.18]);
 const chest=bone(spine,'chest',[0,.015,-.36]);
 const neck=bone(chest,'neck',[0,.025,-.28]);
 const head=bone(neck,'head',[0,.015,-.18]);
 ellipsoid(spine,'torso',[0,0,.02],[.235,.27,.48],fur,32);
 ellipsoid(chest,'chest_mantle',[0,-.005,-.04],[.22,.255,.28],fur,28);
 ellipsoid(chest,'belly',[0,-.16,.03],[.17,.115,.31],cream,24);
 ellipsoid(neck,'neck_fur',[0,.025,-.055],[.17,.19,.18],cream,24);
 ellipsoid(head,'skull',[0,.035,-.035],[.175,.17,.19],fur,32);
 ellipsoid(head,'muzzle',[0,-.045,-.19],[.105,.075,.105],cream,24);
 ellipsoid(head,'nose',[0,-.012,-.286],[.027,.02,.018],pink,16);
 for(const side of [-1,1]){
  const ear=ellipsoid(head,'ear_'+side,[side*.112,.175,-.015],[.07,.12,.052],fur,20);ear.rotation.z=-side*.22;
  const inner=ellipsoid(head,'inner_ear_'+side,[side*.115,.18,-.006],[.041,.078,.012],pink,16);inner.rotation.z=-side*.22;
  ellipsoid(head,'eye_'+side,[side*.083,.065,-.185],[.031,.027,.018],eye,20);
  ellipsoid(head,'pupil_'+side,[side*.083,.065,-.201],[.009,.022,.008],black,16);
  ellipsoid(head,'whisker_pad_'+side,[side*.055,-.06,-.255],[.052,.038,.035],white,18);
 }
 const tail1=bone(hips,'tail_01',[0,.035,.34]),tail2=bone(tail1,'tail_02',[0,.015,.17]),tail3=bone(tail2,'tail_03',[0,.012,.16]),tail4=bone(tail3,'tail_04',[0,.01,.14]);
 const t1=taperedSegment(tail1,'tail_base',.19,.052,.067,fur);t1.rotation.x=-Math.PI/2;
 const t2=taperedSegment(tail2,'tail_mid_1',.18,.044,.052,fur);t2.rotation.x=-Math.PI/2;
 const t3=taperedSegment(tail3,'tail_mid_2',.16,.035,.044,fur);t3.rotation.x=-Math.PI/2;
 const t4=taperedSegment(tail4,'tail_tip',.14,.012,.035,dark);t4.rotation.x=-Math.PI/2;
 const legs=[];
 for(const [tag,x,z,front] of [['front_L',-.145,-.34,true],['front_R',.145,-.34,true],['hind_L',-.15,.48,false],['hind_R',.15,.48,false]]){
  const shoulder=front?chest:hips;
  const upper=bone(shoulder,tag+'_upper',[x,front?-.15:-.10,front?-.08:.02]);
  const lower=bone(upper,tag+'_lower',[0,-.235,0]);
  const paw=bone(lower,tag+'_paw',[0,-.205,-.025]);
  const upperLen=front?.245:.235,lowerLen=.21;
  taperedSegment(upper,tag+'_upper_mesh',upperLen,front?.064:.075,front?.052:.06,fur);
  taperedSegment(lower,tag+'_lower_mesh',lowerLen,.046,.052,front?fur:cream);
  ellipsoid(paw,tag+'_foot',[0,-.035,-.035],[.062,.045,.085],fur,18);
  for(let toe=-1;toe<=1;toe++)ellipsoid(paw,tag+'_toe_'+toe,[toe*.027,-.04,-.09],[.021,.027,.038],cream,14);
  legs.push(upper,lower,paw);
 }
 // Subtle coat markings and cheek tufts.
 for(const side of [-1,1])ellipsoid(spine,'flank_mark_'+side,[side*.205,.035,.12],[.018,.11,.19],dark,18);
 const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return {root,bones,metadata:{name:'Reference Cat',rig:'ASTRA Quadruped v1',boneCount:bones.length}};
}
