import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const host=document.querySelector('#view');
const status=document.querySelector('#status');
const scene=new THREE.Scene();
scene.background=new THREE.Color('#e9eef1');
scene.fog=new THREE.Fog('#e9eef1',28,90);
const camera=new THREE.PerspectiveCamera(42,1,.1,300);
camera.position.set(10,8,13);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=true;orbit.target.set(0,1,0);
const transform=new TransformControls(camera,renderer.domElement);
scene.add(transform.getHelper());
transform.addEventListener('dragging-changed',e=>{orbit.enabled=!e.value;if(!e.value)saveLocal();});
transform.addEventListener('objectChange',()=>{if(selected)nameInput.value=selected.name;});
scene.add(new THREE.HemisphereLight(0xffffff,0x8997a2,2));
const key=new THREE.DirectionalLight(0xffffff,3);
key.position.set(7,12,8);key.castShadow=true;key.shadow.mapSize.set(2048,2048);scene.add(key);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:0xf8fafb,roughness:.9}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(60,60,0xb7c3ca,0xd5dde1);grid.position.y=0;scene.add(grid);
const axes=new THREE.AxesHelper(2.5);axes.position.set(0,.02,0);scene.add(axes);
let selected=null;let serial=1;
const objects=[];
const nameInput=document.querySelector('#objectName');
function setStatus(s){status.textContent=s;}
function select(obj){selected=obj;transform.detach();if(obj){transform.attach(obj);document.querySelector('#selectedName').textContent=obj.name;nameInput.value=obj.name;}else{document.querySelector('#selectedName').textContent='Aucun objet';nameInput.value='';}}
function add(kind){
 let geometry;
 if(kind==='sphere')geometry=new THREE.SphereGeometry(.8,32,24);
 else if(kind==='plane')geometry=new THREE.BoxGeometry(5,.12,5);
 else geometry=new THREE.BoxGeometry(1.6,1.6,1.6);
 const material=new THREE.MeshStandardMaterial({color:kind==='plane'?0xcbd7d8:0xd7e2e8,roughness:.62,metalness:.05});
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name=(kind==='sphere'?'Sphère':kind==='plane'?'Plateforme':'Volume')+' '+serial++;
 mesh.position.set((objects.length%3-1)*2,kind==='plane'?.05:.85,Math.floor(objects.length/3)*2);
 mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);objects.push(mesh);select(mesh);setStatus(mesh.name+' ajouté');saveLocal();
}
function saveLocal(){
 const data=objects.map(o=>({name:o.name,geometry:o.geometry.type,position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),color:o.material.color.getHex()}));
 try{localStorage.setItem('bozerNeuralScene3D.v1',JSON.stringify(data));setStatus('Scène sauvegardée sur cet appareil');}catch(e){setStatus('Sauvegarde impossible : exporte le projet');}
}
function restore(){
 try{const data=JSON.parse(localStorage.getItem('bozerNeuralScene3D.v1')||'[]');data.forEach(d=>{let g=d.geometry==='SphereGeometry'?new THREE.SphereGeometry(.8,32,24):d.geometry==='PlaneGeometry'?new THREE.BoxGeometry(5,.12,5):new THREE.BoxGeometry(1.6,1.6,1.6);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:d.color,roughness:.62}));m.name=d.name;m.position.fromArray(d.position);m.rotation.fromArray(d.rotation);m.scale.fromArray(d.scale);m.castShadow=true;m.receiveShadow=true;scene.add(m);objects.push(m);});if(objects.length)setStatus(objects.length+' objet(s) restauré(s)');}catch(e){setStatus('Nouvelle scène');}
}
document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>add(b.dataset.add)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{transform.setMode(b.dataset.mode);document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('selected',x===b));}));
document.querySelector('#delete').addEventListener('click',()=>{if(!selected)return;scene.remove(selected);const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);select(null);saveLocal();});
document.querySelector('#save').addEventListener('click',saveLocal);
nameInput.addEventListener('change',()=>{if(selected){selected.name=nameInput.value.trim()||'Objet';document.querySelector('#selectedName').textContent=selected.name;saveLocal();}});
document.querySelector('#export').addEventListener('click',async()=>{try{const exporter=new GLTFExporter();const result=await exporter.parseAsync(scene,{binary:true,onlyVisible:true});const blob=new Blob([result],{type:'model/gltf-binary'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='bozer-neural-scene.glb';a.click();URL.revokeObjectURL(url);setStatus('Scène 3D exportée en GLB');}catch(e){console.error(e);setStatus('Export GLB impossible dans ce navigateur');}});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown',e=>{if(transform.dragging)return;const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(objects,false)[0];select(hit?hit.object:null);});
function resize(){const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe(host);resize();restore();
function animate(){requestAnimationFrame(animate);orbit.update();renderer.render(scene,camera);}animate();
