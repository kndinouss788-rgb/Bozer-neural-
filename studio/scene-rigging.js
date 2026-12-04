(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.BozerSceneRigging=api;
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 function makeUniqueKey(name,index,used){
  let base=String(name||'').split(/[|:/]/).pop().trim();
  base=base.replace(/^(mixamorig|armature|skeleton)[_ -]?/i,'');
  const words=base.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[^a-zA-Z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
  let key=words.length?words[0].toLowerCase()+words.slice(1).map(word=>word[0].toUpperCase()+word.slice(1)).join(''):'bone'+index;
  const initial=key;let suffix=2;while(used.has(key)){key=initial+'_'+suffix;suffix+=1;}used.add(key);return key;
 }
 function collectSkinnedJoints(root){
  const joints=Object.create(null),used=new Set(),seen=new WeakSet();let index=0;
  if(!root||typeof root.traverse!=='function')return joints;
  root.traverse(node=>{
   if(!node?.isSkinnedMesh||!Array.isArray(node.skeleton?.bones))return;
   node.skeleton.bones.forEach(bone=>{
    if(!bone||typeof bone!=='object'||seen.has(bone))return;
    seen.add(bone);
    const key=makeUniqueKey(bone.name,index++,used);
    joints[key]=bone;
   });
  });
  return joints;
 }
 function serializeJointRotations(joints){
  const saved={};
  Object.entries(joints||{}).forEach(([key,bone])=>{
   const values=bone?.quaternion?.toArray?.();
   if(Array.isArray(values)&&values.length===4&&values.every(Number.isFinite))saved[key]=values;
  });
  return saved;
 }
 function restoreJointRotations(joints,values){
  let restored=0;
  if(!values||typeof values!=='object'||Array.isArray(values))return restored;
  Object.entries(values).forEach(([key,rotation])=>{
   const quaternion=joints?.[key]?.quaternion;
   if(!quaternion||!Array.isArray(rotation)||rotation.length!==4||!rotation.every(Number.isFinite)||typeof quaternion.fromArray!=='function')return;
   quaternion.fromArray(rotation);restored+=1;
  });
  return restored;
 }
 return {collectSkinnedJoints,serializeJointRotations,restoreJointRotations};
});