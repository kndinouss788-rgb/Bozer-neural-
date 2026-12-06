'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const T=require('../compositor-timeline.js');
const a={time:0,x:0,y:10,scale:1,rotation:0,opacity:1},b={time:4,x:100,y:30,scale:2,rotation:90,opacity:0};
test('interpolates transforms and opacity linearly',()=>assert.deepEqual(T.sample([a,b],2),{time:2,x:50,y:20,scale:1.5,rotation:45,opacity:.5}));
test('clamps before and after the animation range',()=>{assert.equal(T.sample([a,b],-1).x,0);assert.equal(T.sample([a,b],8).x,100);});
test('upserts a key at the same timestamp',()=>assert.equal(T.upsert([a,b],{...b,x:70}).length,2));
test('rejects invalid key values',()=>assert.throws(()=>T.upsert([],{...a,x:NaN}),TypeError));
test('sorts imported keyframes and ignores malformed entries',()=>assert.deepEqual(T.normalize([{...b},null,{...a,time:'bad'}]).length,1));
