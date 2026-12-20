import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeCamera,home} from '../../underground/camera.mjs';
const start=[home[0],home[1],Math.exp(home[2])];
for(const hz of [12,30,60,120]){
 test('return without overshoot at '+hz+' Hz',()=>{
  const r=makeCamera();
  r.orbit(143,-112);r.zoom(.56);
  for(let i=0;i<hz;i++)r.frame(1/hz);
  r.release();
  let last=r.frame(0);
  for(let i=0;i<hz*2;i++){
    const next=r.frame(1/hz);
    next.forEach((v,k)=>assert.ok(Math.abs(v-start[k])<=Math.abs(last[k]-start[k])+1e-8));last=next;
  }
  assert.deepEqual(last,start);
 });
}
test('interrupted return starts at displayed pose',()=>{
 const r=makeCamera();r.orbit(220,130);r.frame(.25);r.release();const old=r.frame(.11);r.grab();assert.deepEqual(r.frame(.22),old);
 r.orbit(-48,0);assert.ok(r.frame(.13)[0]<old[0]);
});
test('short path across wrap and reduced motion',()=>{
 const r=makeCamera();r.orbit((4*Math.PI-.12)/.009,0);r.frame(.42);r.release();
 const angle=r.frame(.05)[0];assert.ok(angle<home[0]&&angle>home[0]-.12);
 const quiet=makeCamera(true);quiet.orbit(220,210);quiet.frame(.04);quiet.release();assert.deepEqual(quiet.frame(.001),start);
});
