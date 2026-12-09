'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {schedule}=require('../film-audio-envelope.js');
function fakeParam(){const events=[];return {events,cancelScheduledValues(t){events.push(['cancel',t]);},setValueAtTime(v,t){events.push(['set',v,t]);},linearRampToValueAtTime(v,t){events.push(['ramp',v,t]);}};}
test('schedules clip volume and both fades on the clip timeline',()=>{
 const p=fakeParam();const result=schedule(p,{volume:.7,fadeIn:1,fadeOut:2},5,10);
 assert.deepEqual(result,{start:5,end:15,volume:.7,fadeIn:1,fadeOut:2,fadeOutStart:13});
 assert.deepEqual(p.events,[['cancel',5],['set',0,5],['ramp',.7,6],['set',.7,13],['ramp',0,15]]);
});
test('clamps volume and fade lengths to safe bounds',()=>{
 const p=fakeParam();const result=schedule(p,{volume:8,fadeIn:9,fadeOut:9},2,3);
 assert.equal(result.volume,2);assert.equal(result.fadeIn,3);assert.equal(result.fadeOut,3);
 assert.equal(result.fadeOutStart,5);
});
test('handles a clip without fades',()=>{
 const p=fakeParam();schedule(p,{volume:1.25},4,2);
 assert.deepEqual(p.events,[['cancel',4],['set',1.25,4],['set',1.25,6]]);
});
test('handles zero-length clips without NaN scheduling',()=>{
 const p=fakeParam();const r=schedule(p,{volume:1,fadeIn:1,fadeOut:1},0,0);
 assert.equal(r.end,0);assert.ok(p.events.every(e=>e.slice(1).every(Number.isFinite)));
});
test('rejects a non AudioParam target',()=>assert.throws(()=>schedule({}, {},0,1),TypeError));
