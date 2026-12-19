import assert from 'node:assert/strict';
import test from 'node:test';
import {spawn,step,slots} from '../../underground/sim.mjs';
test('four starter slots, one per equipped bit',()=>{
 assert.equal(new Set(slots).size,4);assert.equal(spawn().wear,15);
});
test('diagonal speed is capped and boundary blocks movement',()=>{
 const p=spawn();step(p,10,10,.25);assert.ok(Math.hypot(p.x,p.y+2.6)<.831);
 for(let i=0;i<200;i++)step(p,0,-1,.05);
 assert.ok(p.y>=-7&&p.y< -6.8);
});
test('booth and stage collisions',()=>{
 let p=spawn();step(p,0,-1,.58);step(p,1,0,2);assert.ok(p.x<4.12);
 p=spawn();step(p,0,1,3);assert.ok(p.y>3&&p.y<3.28);
});
test('stairs in both directions, mezzanine rail prevents fall',()=>{
 const p=spawn();step(p,1,0,1.76);step(p,0,1,2.13);assert.equal(p.h,2.79);
 step(p,-1,0,1.35);step(p,0,-1,2);assert.equal(p.h,2.79);assert.ok(p.y>=4.37);
 step(p,1,0,1.35);step(p,0,-1,2);assert.equal(p.h,0);
});
