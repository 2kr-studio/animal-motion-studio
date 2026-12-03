import * as THREE from 'three';
const RX={spine:/spine|back|body|torso|chest|rib/i,head:/head|neck|skull|jaw/i,tail:/tail|cauda/i,front:/front|fore|shoulder|arm/i,hind:/hind|thigh|upleg|hip|back.?leg/i,lower:/lower|shin|calf|knee|elbow|ankle|paw|foot|toe/i};
export class AnimalMotion {
 constructor(root,bones,clips=[]){this.root=root;this.bones=bones||[];this.time=0;this.mode='idle';this.base=new Map(this.bones.map(b=>[b,b.quaternion.clone()]));this.mixer=new THREE.AnimationMixer(root);this.actions=(clips||[]).map(c=>this.mixer.clipAction(c));this.semantic=this.classify();this.playingEmbedded=false;}
 classify(){const r={spine:[],head:[],tail:[],front:[],hind:[],lower:[]};for(const b of this.bones)for(const k of Object.keys(RX))if(RX[k].test(b.name||''))r[k].push(b);
 if(!r.spine.length&&this.bones.length)r.spine=[...this.bones].sort((a,b)=>this.depth(a)-this.depth(b)).slice(1,Math.min(5,this.bones.length));
 if(!r.head.length&&this.bones.length>3)r.head=[this.bones[this.bones.length-1]];
 const limbCandidates=this.bones.filter(b=>/leg|limb|paw|foot|arm|knee|ankle/i.test(b.name||''));
 if((!r.front.length||!r.hind.length)&&limbCandidates.length>=4){const sorted=[...limbCandidates].sort((a,b)=>a.getWorldPosition(new THREE.Vector3()).z-b.getWorldPosition(new THREE.Vector3()).z);if(!r.front.length)r.front=sorted.slice(0,Math.ceil(sorted.length/2));if(!r.hind.length)r.hind=sorted.slice(Math.floor(sorted.length/2));}
 return r;}
 depth(b){let d=0;for(let p=b;p;p=p.parent)if(p.isBone)d++;return d;}
 setMode(m){this.mode=m;this.playingEmbedded=false;this.mixer.stopAllAction();}
 createLibrary(){return [{id:'idle',name:'Ожидание',duration:3},{id:'walk',name:'Ходьба',duration:1.2},{id:'run',name:'Бег',duration:.72},{id:'jump',name:'Прыжок',duration:1},{id:'roll',name:'Кувырок',duration:1.8},{id:'rest',name:'Расслабленная поза',duration:3.5},{id:'sit',name:'Сидеть',duration:2},{id:'stretch',name:'Потягивание',duration:2.8},{id:'groom',name:'Умывание',duration:2.4}];}
 playEmbedded(i=0){const a=this.actions[i];if(!a)return false;this.mixer.stopAllAction();a.reset().fadeIn(.2).play();this.playingEmbedded=true;return true;}
 update(dt){this.time+=dt;this.mixer.update(dt);if(this.playingEmbedded)return;const t=this.time,m=this.mode,phase=m==='run'?13:7,stride=m==='run'?.72:m==='walk'?.38:0;for(const b of this.bones)b.quaternion.copy(this.base.get(b));
 const apply=(list,axis,fn)=>list.forEach((b,i)=>b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis,fn(i))));
 apply(this.semantic.spine,new THREE.Vector3(1,0,0),i=>m==='jump'?-0.24:m==='roll'?Math.sin(t*3.5)*.7:m==='sit'?-.16:m==='rest'?.12:m==='stretch'?-.3*Math.sin(Math.min(t/1.4,1)*Math.PI):Math.sin(t*2+i*.4)*(m==='idle'?.025:.045));
 apply(this.semantic.head,new THREE.Vector3(1,0,0),i=>m==='groom'?.38+Math.sin(t*5)*.08:Math.sin(t*1.8+i)*.045);
 apply(this.semantic.tail,new THREE.Vector3(0,1,0),i=>Math.sin(t*2.2+i*.65)*.22);
 const limbs=[...this.semantic.front,...this.semantic.hind];apply(limbs,new THREE.Vector3(1,0,0),i=>m==='jump'?(i%2?1:-1)*.48:m==='roll'?Math.sin(t*5+i)*.45:m==='sit'&&i>=this.semantic.front.length?-.35:m==='rest'?.12:Math.sin(t*phase+i*Math.PI/2)*stride);
 apply(this.semantic.lower,new THREE.Vector3(1,0,0),i=>m==='groom'?Math.sin(t*5+i)*.18:Math.max(0,Math.sin(t*phase+i))*stride*.45);
 if(!this.semantic.spine.length&&!this.semantic.head.length&&!limbs.length)this.bones.forEach((b,i)=>{if(i)b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.sin(t*(m==='run'?12:5)+i*.7)*(stride?stride*.22:.035)));});
 }
}
