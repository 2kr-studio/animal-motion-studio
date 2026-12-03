import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {AnimalMotion} from './animation.js';
import {createCatSample} from './catSample.js';

const modes=[['idle','Ожидание'],['walk','Ходьба'],['run','Бег'],['jump','Прыжок'],['roll','Кувырок'],['rest','Расслабленная поза'],['sit','Сидеть'],['stretch','Потягивание'],['groom','Умывание']];
export default function Studio(){
 const mount=useRef(null),state=useRef({}),speedRef=useRef(1);
 const [library,setLibrary]=useState([]),[mode,setMode]=useState('idle'),[rigged,setRigged]=useState(false),[showBones,setShowBones]=useState(true),[speed,setSpeed]=useState(1);
 const [status,setStatus]=useState('Эталонная кошка готова. Создайте библиотеку движений.');
 useEffect(()=>{
  const el=mount.current,scene=new THREE.Scene();scene.background=new THREE.Color('#101722');
  const camera=new THREE.PerspectiveCamera(42,el.clientWidth/el.clientHeight,.01,1000);camera.position.set(2.5,1.75,3.6);
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(el.clientWidth,el.clientHeight);renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;el.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.58,0);controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xffffff,0x293446,2.1));
  const key=new THREE.DirectionalLight(0xffe5c7,3.2);key.position.set(4,8,5);key.castShadow=true;scene.add(key);
  const fill=new THREE.DirectionalLight(0x9dbbff,1.1);fill.position.set(-4,3,-4);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0x202a36,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(30,30,0x526174,0x303b49);grid.position.y=.002;scene.add(grid);
  const actor=new THREE.Group();scene.add(actor);
  const sample=createCatSample();actor.add(sample.root);const motion=new AnimalMotion(sample.root,sample.bones);
  const helper=new THREE.SkeletonHelper(sample.root);scene.add(helper);
  state.current={scene,camera,renderer,controls,actor,model:sample.root,rig:{bones:sample.bones},helper,motion,keys:{},clock:new THREE.Clock(),walkSpeed:.34};
  setRigged(true);
  const resize=()=>{camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);};window.addEventListener('resize',resize);
  const down=e=>{if(['w','a','s','d',' ','Shift'].includes(e.key)||e.key.startsWith('Arrow'))e.preventDefault();state.current.keys[e.key.toLowerCase()]=true;};
  const up=e=>state.current.keys[e.key.toLowerCase()]=false;
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);
  const loop=()=>{state.current.raf=requestAnimationFrame(loop);const s=state.current,dt=Math.min(s.clock.getDelta(),.04)*speedRef.current;
   const k=s.keys;let dx=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0),dz=(k.s||k.arrowdown?1:0)-(k.w||k.arrowup?1:0),moving=dx||dz;
   // Apply the actor transform before animation evaluates world-space paw
   // contacts; this avoids a one-frame lag in planted-foot compensation.
   if(moving){const len=Math.hypot(dx,dz);dx/=len;dz/=len;const factor=k.shift?2.7:1;actor.position.x+=dx*s.walkSpeed*dt*factor;actor.position.z+=dz*s.walkSpeed*dt*factor;actor.rotation.y=Math.atan2(dx,dz);}
   if(s.motion&&moving&&s.motion.mode==='idle')s.motion.setMode(k.shift?'run':'walk');
   if(s.motion&&!moving&&(s.motion.mode==='walk'||s.motion.mode==='run'))s.motion.setMode('idle');
   if(s.motion)s.motion.update(dt);
   controls.update();renderer.render(scene,camera);
  };loop();
  return()=>{cancelAnimationFrame(state.current.raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);controls.dispose();renderer.dispose();if(el.contains(renderer.domElement))el.removeChild(renderer.domElement);};
 },[]);
 useEffect(()=>{speedRef.current=speed;},[speed]);
 const createAnimations=()=>{const s=state.current;if(!s.motion)return;setLibrary(s.motion.createLibrary());setStatus('Библиотека из 9 движений готова. Выберите движение для просмотра.');chooseMode('idle');};
 const chooseMode=m=>{setMode(m);if(state.current.motion)state.current.motion.setMode(m);};
 const toggleBones=()=>{const s=state.current;setShowBones(v=>{const next=!v;if(s.helper)s.helper.visible=next;return next;});};
 return <div className="app"><header><div><div className="brand">ANIMAL MOTION <span>STUDIO</span></div><div className="sub">3D animal rigging & motion prototype</div></div><div className="badge">REFERENCE RIG · WEBGL</div></header><main><aside>
 <section><h3>01 / ЭТАЛОННАЯ МОДЕЛЬ</h3><div className="sample-card"><strong>ASTRA CAT · v3</strong><span>Встроенная 3D-модель кошки</span><span>Единый эталонный риг · {state.current.rig?.bones?.length||27} костей</span></div><p className="hint">Сейчас используется встроенная кошка. Импорт внешних GLB временно отключён. Позже будем привязывать к этому ригу разные меши.</p><button onClick={toggleBones}>{showBones?'Скрыть скелет':'Показать скелет'}</button></section>
 <section><h3>02 / ГЕНЕРАЦИЯ ДВИЖЕНИЙ</h3><button className="primary" onClick={createAnimations}>Создать анимации</button><div className="modes">{(library.length?library:modes.map(([id,name])=>({id,name}))).map(({id,name})=><button key={id} className={mode===id?'selected':''} onClick={()=>chooseMode(id)} disabled={!library.length}>{name}</button>)}</div>
 <label className="slider">Скорость <b>{speed.toFixed(1)}×</b><input type="range" min=".25" max="2" step=".05" value={speed} onChange={e=>setSpeed(+e.target.value)}/></label></section>
 <section><h3>03 / УПРАВЛЕНИЕ</h3><div className="wasd"><span></span><kbd>W</kbd><span></span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><p className="hint">WASD / стрелки — перемещение<br/>Shift — быстрее<br/>Мышь — вращение камеры<br/>Колесо — приближение</p></section>
 <section className="status"><h3>СОСТОЯНИЕ</h3><p>{status}</p></section></aside><div className="viewport" ref={mount}><div className="viewport-label">VIEWPORT <span>Reference Cat · Perspective</span></div><div className="axis">X <i>Y</i> Z</div></div></main><footer><span>Animal Motion Studio · ASTRA CAT</span><span>React · Three.js · WebGL</span></footer></div>;
}
