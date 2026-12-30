import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { setSound, cue, hush } from '../js/battle-sound.js';
import { drill } from '../js/drill.js';
import { applyPlayback, render } from '../js/ui.js';
import { beatsFor } from '../js/motion.js';
import { companyCels, soldierPose, warriorPose } from '../js/battle-paint.js';
test('演武 opens with two independent blows, then spends charge once',()=>{
  const scene=drill(),copy=structuredClone(scene);
  const r=scene.result, beats=beatsFor(r.events);
  // The strategist can now cast again without waiting for morale.
  assert.equal(r.rounds,2);
  assert.equal(beats.length,11);
  assert.equal(beats.filter(b=>b[0].actorId==="jiaxu" && b[0].kind==="scheme").length,2);
  assert.deepEqual(beats.flat(),r.events);
  const [a,b]=beats;
  assert.equal(a[0].turn,b[0].turn);
  assert.equal(a[0].skill,'连斩');
  assert.equal(a[0].targetId,b[0].targetId);
  assert.deepEqual(a.map(e=>e.amount),[122]);
  assert.deepEqual(b.map(e=>e.amount),[110]);
  const first=applyPlayback(r,1),second=applyPlayback(r,2),end=applyPlayback(r,r.events.length);
  assert.equal(first.left[0].morale,100);
  assert.equal(second.left[0].morale,0);
  assert.equal(second.right[0].morale,68);
  assert.equal(first.right[0].hp,238);
  assert.equal(second.right[0].hp,128);
  assert.deepEqual(beats[3].map(e=>e.skill),['纵火','纵火']);
  assert.notEqual(beats[3][0].targetId,beats[3][1].targetId);
  assert.ok(end.right.every(u=>u.hp===0));
  assert.deepEqual(scene,copy);
  assert.deepEqual(drill(),copy);
});
test('practice uses only bundled art and offers no campaign rewards or orders',()=>{
  const scene=drill(), snapshot=structuredClone(scene);
  for(const done of [false,true]){
    const html=render(scene,{practice:scene,mode:'practice',screen:'battle',play:{speed:1,i:done?scene.result.events.length:0,done}});
    const imgs=[...html.matchAll(/data-paint="([\w-]+)"/g)].map(m=>m[1]);
    for(const key of ['warrior','dash','comic','shout','letters','aces','red-cav','red-special'])assert.ok(imgs.includes(key),key);
    assert.equal(new Set(imgs).size,imgs.length);
    for(const key of imgs)assert.ok(existsSync(new URL(`../assets/art/motion/${key}.webp`,import.meta.url)));
    assert.doesNotMatch(html,/data-act="(?:claim|save|attack|recruit)"/);
    if(done)assert.match(html,/演武结束/);
    else assert.match(html,/data-act="pause"/);
  }
  assert.deepEqual(scene,snapshot);
});
test('charges cycle through all running cels and keep the planted stance between cuts',()=>{
  const [hero]=drill().result.left;
  const sheet=()=>({width:820,complete:true});
  const art={warrior:sheet(),dash:sheet(),inf:sheet()};
  const leader=p=>{
    const parts=[];
    const ok=companyCels(parts,{...hero,side:0,size:1,x:140,y:230,phase:p,rush:.8,hit:0,hold:true},art,344);
    assert.ok(ok);return parts.at(-1);
  };
  for (let j=0;j<8;j++){
    const f=leader(.112+.232*(j+.5)/8);
    assert.equal(f.sheet,art.dash);
    assert.equal(f.frame,j);
    assert.ok(Number.isFinite(f.foot));
  }
  assert.equal(leader(.91).frame,6);
  assert.equal(warriorPose(0,true),6);
  assert.equal(warriorPose(1,true),11);
  art.dash.complete=false;
  assert.equal(leader(.25).sheet,art.warrior);
  art.inf.complete=false;
  assert.equal(companyCels([],hero,art,200),false);
  for(const tick of [0,115,352,711,5333]){
    const cycle=soldierPose('cavalry',0,.2,tick,'march',0,0);
    assert.ok(cycle>=0 && cycle<8);
  }
});

test('battle audio waits for opt-in, stops active voices and is safe without Web Audio',()=>{
  const prev=Object.getOwnPropertyDescriptor(globalThis,'window');
  let device=0,started=0,stopped=0;
  class Stub {
    constructor(){device++;this.state='running'}
    createBuffer(ch,n){return {getChannelData:()=>new Float32Array(n)}}
    createGain(){return {gain:{},connect(){},disconnect(){}}}
    createBufferSource(){
      return {connect(){},disconnect(){},playbackRate:{},start(){started++},stop(){stopped++;this.onended?.()}};
    }
  }
  try{
    globalThis.window={};
    assert.equal(setSound(true),false);
    globalThis.window={AudioContext:Stub};
    cue("draw");assert.equal(device,0);
    assert.equal(setSound(true),true);
    cue("fire");cue("thunder");cue("steel");
    assert.equal(started,4);
    hush();assert.equal(stopped,4);
    assert.equal(setSound(false),false);cue("banner");
    assert.equal(started,4);
    assert.equal(device,1);
  }finally{
    setSound(false);
    if(prev)Object.defineProperty(globalThis,"window",prev);else delete globalThis.window;
  }
});
