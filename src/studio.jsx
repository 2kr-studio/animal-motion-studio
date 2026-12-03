import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {makeQuadrupedRig} from './rig.js';
import {AnimalMotion} from './animation.js';

const modes=[['idle','Ожидание'],['walk','Ходьба'],['run','Бег'],['jump','Прыжок'],['roll','Кувырок'],['rest','Расслабленная поза'],['sit','Сидеть'],['stretch','Потягивание'],['groom','Умывание']];
export default function Studio(){
 const mount=useRef(null),state=useRef({}),speedRef=useRef(1);
 const [library,setLibrary]=useState([]),[embedded,setEmbedded]=useState([]);
 const [fileName,setFileName]=useState('Модель не загружена'),[status,setStatus]=useState('Загрузите модель кошки в формате GLB или GLTF');
 const [mode,setMode]=useState('idle'),[rigged,setRigged]=useState(false),[showBones,setShowBones]=useState(true),[speed,setSpeed]=useState(1);
 useEffect(()=>{
  const el=mount.current,scene=new THREE.Scene();scene.background=new THREE.Color('#101722');
  const camera=new THREE.PerspectiveCamera(45,el.clientWidth/el.clientHeight,.01,1000);camera.position.set(3,2.2,4.5);
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(el.clientWidth,el.clientHeight);renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;el.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.7,0);controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xffffff,0x293446,2));
  const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(4,8,5);key.castShadow=true;scene.add(key);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x202a36,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(30,30,0x526174,0x303b49);grid.position.y=.002;scene.add(grid);
  const actor=new THREE.Group();scene.add(actor);
  state.current={scene,camera,renderer,controls,actor,model:null,rig:null,helper:null,motion:null,keys:{},clock:new THREE.Clock(),walkSpeed:1.6};
  const resize=()=>{camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);};window.addEventListener('resize',resize);
  const down=e=>{if(['w','a','s','d',' ','Shift'].includes(e.key)||e.key.startsWith('Arrow'))e.preventDefault();state.current.keys[e.key.toLowerCase()]=true;};
  const up=e=>state.current.keys[e.key.toLowerCase()]=false;
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);
  const loop=()=>{state.current.raf=requestAnimationFrame(loop);const s=state.current,dt=Math.min(s.clock.getDelta(),.04)*speedRef.current;if(s.motion)s.motion.update(dt);
   const k=s.keys;let dx=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0),dz=(k.s||k.arrowdown?1:0)-(k.w||k.arrowup?1:0),moving=dx||dz;
   if(moving){const len=Math.hypot(dx,dz);dx/=len;dz/=len;const factor=k.shift?2:1;actor.position.x+=dx*s.walkSpeed*dt*factor;actor.position.z+=dz*s.walkSpeed*dt*factor;actor.rotation.y=Math.atan2(dx,dz);}
   if(s.motion&&moving&&s.motion.mode==='idle')s.motion.setMode(k.shift?'run':'walk');
   if(s.motion&&!moving&&(s.motion.mode==='walk'||s.motion.mode==='run'))s.motion.setMode('idle');
   controls.update();renderer.render(scene,camera);
  };loop();
  return()=>{cancelAnimationFrame(state.current.raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);controls.dispose();renderer.dispose();if(el.contains(renderer.domElement))el.removeChild(renderer.domElement);};
 },[]);
 useEffect(()=>{speedRef.current=speed;},[speed]);
 const upload=async e=>{const file=e.target.files?.[0];if(!file)return;setFileName(file.name);setStatus('Загружаю модель…');setRigged(false);setLibrary([]);setEmbedded([]);
  try{const url=URL.createObjectURL(file),loader=new GLTFLoader();const gltf=await loader.loadAsync(url);URL.revokeObjectURL(url);const s=state.current;
   if(s.model)s.actor.remove(s.model);if(s.helper)s.scene.remove(s.helper);
   const model=gltf.scene,box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),scale=1/Math.max(size.y,.001);model.scale.setScalar(scale);model.position.y=-box.min.y*scale;
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material)o.material.side=THREE.DoubleSide;}});
   s.actor.add(model);s.model=model;s.rig=null;s.motion=null;s.clips=gltf.animations||[];setEmbedded(gltf.animations||[]);
   const bones=[];let skinned=false;model.traverse(o=>{if(o.isSkinnedMesh)skinned=true;if(o.isBone)bones.push(o);});
   if(skinned&&bones.length){s.rig={bones};s.motion=new AnimalMotion(model,bones,gltf.animations||[]);setRigged(true);setStatus('Найден существующий скелет: '+bones.length+' костей. Можно использовать встроенные клипы или создать набор движений.');}
   else setStatus('Модель загружена. Нажмите «Создать автоматический риг».');
   setMode('idle');s.controls.target.set(0,.65,0);s.controls.update();
  }catch(err){setStatus('Ошибка загрузки: '+err.message);}
 };
 const createRig=()=>{const s=state.current;if(!s.model)return;try{let result;const existing=[];s.model.traverse(o=>{if(o.isBone)existing.push(o);});if(existing.length)result={bones:existing,converted:0};else result=makeQuadrupedRig(s.model);s.rig=result;s.motion=new AnimalMotion(s.model,result.bones,s.clips||[]);setRigged(true);setStatus('Риг готов: '+result.bones.length+' костей. Теперь нажмите «Создать анимации».');}catch(err){setStatus('Не удалось создать риг: '+err.message);}};
 const createAnimations=()=>{const s=state.current;if(!s.motion)return;const items=s.motion.createLibrary();setLibrary(items);setStatus('Создан набор из '+items.length+' процедурных движений. Выберите анимацию для просмотра.');chooseMode('idle');};
 const chooseMode=m=>{setMode(m);if(state.current.motion)state.current.motion.setMode(m);};
 const playEmbedded=i=>{const s=state.current;if(s.motion?.playEmbedded(Number(i)))setStatus('Проигрывается встроенная анимация '+(Number(i)+1)+'.');};
 const toggleBones=()=>{const s=state.current;setShowBones(v=>{const next=!v;if(s.rig){if(s.helper)s.scene.remove(s.helper);s.helper=null;if(next&&s.rig.bones?.length){s.helper=new THREE.SkeletonHelper(s.rig.bones[0]);s.scene.add(s.helper);}}return next;});};
 return <div className="app"><header><div><div className="brand">ANIMAL MOTION <span>STUDIO</span></div><div className="sub">3D animal rigging & motion prototype</div></div><div className="badge">PROTOTYPE · WEBGL</div></header><main><aside>
 <section><h3>01 / МОДЕЛЬ</h3><label className="upload"><input type="file" accept=".glb,.gltf" onChange={upload}/><span>＋ Загрузить GLB / GLTF</span></label><div className="file">{fileName}</div><button className="primary" onClick={createRig} disabled={!state.current.model&&!rigged}>Создать автоматический риг</button><p className="hint">Для лучшего результата используйте модель животного в нейтральной позе, Y-up.</p></section>
 <section><h3>02 / АНИМАЦИЯ</h3><button className="primary" onClick={createAnimations} disabled={!rigged}>Создать анимации</button><div className="modes">{(library.length?library:modes.map(([id,name])=>({id,name}))).map(({id,name})=><button key={id} className={mode===id?'selected':''} onClick={()=>chooseMode(id)} disabled={!library.length}>{name}</button>)}</div>
 {embedded.length>0&&<><label className="slider">Встроенные анимации GLB</label><select className="clip-select" defaultValue="" onChange={e=>playEmbedded(e.target.value)}><option value="" disabled>Выбрать клип ({embedded.length})</option>{embedded.map((c,i)=><option value={i} key={i}>{c.name||'Animation '+(i+1)}</option>)}</select></>}
 <label className="slider">Скорость <b>{speed.toFixed(1)}×</b><input type="range" min=".25" max="2" step=".05" value={speed} onChange={e=>setSpeed(+e.target.value)}/></label><button onClick={toggleBones} disabled={!rigged}>{showBones?'Скрыть скелет':'Показать скелет'}</button></section>
 <section><h3>03 / УПРАВЛЕНИЕ</h3><div className="wasd"><span></span><kbd>W</kbd><span></span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><p className="hint">WASD / стрелки — перемещение<br/>Shift — быстрее<br/>Мышь — вращение камеры<br/>Колесо — приближение</p></section>
 <section className="status"><h3>СОСТОЯНИЕ</h3><p>{status}</p></section></aside><div className="viewport" ref={mount}><div className="viewport-label">VIEWPORT <span>Perspective · Real-time</span></div><div className="axis">X <i>Y</i> Z</div></div></main><footer><span>Animal Motion Studio</span><span>React · Three.js · WebGL</span></footer></div>;
}
