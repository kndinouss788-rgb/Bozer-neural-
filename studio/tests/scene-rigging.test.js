'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const rigging=require('../scene-rigging.js');
function bone(name,rotation=[0,0,0,1]){
 return {name,quaternion:{value:rotation.slice(),toArray(){return this.value.slice();},fromArray(next){this.value=next.slice();}}};
}
test('collects bones from imported skinned meshes',()=>{
 const hips=bone('mixamorig:Hips'),arm=bone('mixamorig:LeftArm');
 const root={traverse(fn){fn({isSkinnedMesh:true,skeleton:{bones:[hips,arm]}});}};
 const joints=rigging.collectSkinnedJoints(root);
 assert.deepEqual(Object.keys(joints),['hips','leftArm']);
 assert.equal(joints.leftArm,arm);
});
test('does not duplicate shared skeleton bones',()=>{
 const shared=bone('Hips');
 const root={traverse(fn){fn({isSkinnedMesh:true,skeleton:{bones:[shared]}});fn({isSkinnedMesh:true,skeleton:{bones:[shared]}});}};
 assert.deepEqual(Object.keys(rigging.collectSkinnedJoints(root)),['hips']);
});
test('assigns stable unique keys to duplicate bone names',()=>{
 const root={traverse(fn){fn({isSkinnedMesh:true,skeleton:{bones:[bone('Bone'),bone('Bone')]}});}};
 assert.deepEqual(Object.keys(rigging.collectSkinnedJoints(root)),['bone','bone_2']);
});
test('serializes and restores bone quaternion rotations',()=>{
 const joints={head:bone('Head',[0,0,0,1]),arm:bone('Arm',[0,0,0,1])};
 const saved={head:[0,.25,0,.9682458],arm:[.5,0,0,.8660254]};
 assert.equal(rigging.restoreJointRotations(joints,saved),2);
 assert.deepEqual(rigging.serializeJointRotations(joints),saved);
});
test('ignores malformed saved rotations without mutating valid joints',()=>{
 const joint=bone('Arm');
 assert.equal(rigging.restoreJointRotations({arm:joint},{arm:[1,2,3]}),0);
 assert.deepEqual(joint.quaternion.toArray(),[0,0,0,1]);
});
test('returns an empty joint map for unsupported roots',()=>{
 assert.deepEqual(Object.keys(rigging.collectSkinnedJoints(null)),[]);
});
