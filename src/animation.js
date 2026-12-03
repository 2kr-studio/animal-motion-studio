import * as THREE from 'three';
const RX={spine:/spine|back|body|torso|chest|rib/i,head:/head|neck|skull|jaw/i,tail:/tail|cauda/i,front:/front|fore|shoulder|arm/i,hind:/hind|thigh|upleg|hip|back.?leg/i,lower:/lower|shin|calf|knee|elbow|ankle|paw|foot|toe/i};
export class AnimalMotion{
 constructor(root,bones,clips=[]){this.root=root;this.bones=bones||[];this.time=0;this.mode='idle';this.base=new Map(this.bones.map(b=>[b,b.quaternion.clone()]));this.baseY=root.position.y;this.mixer=new THREE.AnimationMixer(root);this.actions=(clips||[]).map(c=>this.mixer.clipAction(c));this.semantic=this.classify();this.playingEmbedded=false;}
 classify(){const r={spine:[],head:[],tail:[],front:[],hind:[],lower:[]};for(const b of this.bones)for(const k of Object.keys(RX))if(RX[k].test(b.name||''))r[k].push(b);return r;}
 setMode(m){this.mode=m;this.playingEmbedded=false;this.mixer.stopAllAction();this.root.rotation.set(0,0,0);}
 createLibrary(){return [{id:'idle',name:'Ожидание',duration:3},{id:'walk',name:'Ходьба',duration:1.2},{id:'run',name:'Бег',duration:.72},{id:'jump',name:'Прыжок',duration:1},{id:'roll',name:'Кувырок',duration:1.8},{id:'rest',name:'Расслабленная поза',duration:3.5},{id:'sit',name:'Сидеть',duration:2},{id:'stretch',name:'Потягивание',duration:2.8},{id:'groom',name:'Умывание',duration:2.4}];}
 playEmbedded(i=0){const a=this.actions[i];if(!a)return false;this.mixer.stopAllAction();a.reset().fadeIn(.2).play();this.playingEmbedded=true;return true;}
 update(dt){
  this.time+=dt;this.mixer.update(dt);if(this.playingEmbedded)return;
  const t=this.time,m=this.mode,phase=m==='run'?13:m==='walk'?7:0,amp=m==='run'?.62:m==='walk'?.34:0;
  for(const b of this.bones)b.quaternion.copy(this.base.get(b));
  const rot=(list,axis,fn)=>list.forEach((b,i)=>b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis,fn(b,i))));
  rot(this.semantic.spine,new THREE.Vector3(1,0,0),(b,i)=>m==='jump'?-.22:m==='roll'?Math.sin(t*3.2)*.65:m==='sit'?-.12:m==='rest'?.08:m==='stretch'?-.24*Math.sin(Math.min(t/1.3,1)*Math.PI):Math.sin(t*2+i*.45)*(m==='idle'?.018:.035));
  rot(this.semantic.head,new THREE.Vector3(1,0,0),(b,i)=>m==='groom'?.32+Math.sin(t*5)*.07:Math.sin(t*1.7+i*.4)*.035);
  rot(this.semantic.tail,new THREE.Vector3(0,1,0),(b,i)=>Math.sin(t*2.3+i*.62)*.2);
  for(const b of this.semantic.front){const side=b.name.includes('_R')?1:-1;const lower=b.name.includes('lower'),paw=b.name.includes('paw');const a=amp?Math.sin(t*phase+(side>0?Math.PI:0))*(lower?.45:1)*amp:0;const pose=m==='jump'?(lower?.42:-.5):m==='groom'&&paw?.15:a;b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pose));}
  for(const b of this.semantic.hind){const side=b.name.includes('_R')?1:-1;const lower=b.name.includes('lower'),paw=b.name.includes('paw');const a=amp?Math.sin(t*phase+(side>0?Math.PI:0)+Math.PI)*(lower?.48:1)*amp:0;const pose=m==='jump'?(lower?-.45:.62):m==='sit'?(lower?-.75:.45):m==='rest'?.12:a;b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pose));}
  for(const b of this.semantic.lower){if(b.name.includes('paw'))continue; if(b.name.includes('lower')&&!b.name.includes('hind')&&!b.name.includes('front'))b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.max(0,Math.sin(t*phase))*.15));}
  this.root.position.y=this.baseY+(m==='jump'?Math.max(0,Math.sin(Math.PI*Math.min((t%1)/1,1)))*.38:m==='run'?Math.abs(Math.sin(t*phase*2))*.035:0);
  this.root.rotation.z=m==='roll'?Math.sin(t*3)*.42:0;
 }
}
