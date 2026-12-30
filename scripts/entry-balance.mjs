// Measure the ordinary campaign path with only the heroes, gear and training
// acquired by the play-through fixtures. Each opener gets the same nonce set.
import assert from "node:assert/strict";
import {reachLuoyang,marchToNations,prepareFront,prepareSouth,play} from "../tests/fixtures/campaign.mjs";
import {RAIDS,canSend,startRaid,marchRaid,resupplyRaid} from "../js/legion.js";
import {dismissResult} from "../js/state.js";
const trials=Number(process.argv[2]||100);
assert.ok(Number.isSafeInteger(trials)&&trials>0);
const arrival=reachLuoyang();
if(arrival.res.orders<1)play(arrival).wait(120);
const samples=[
  ["2@08",arrival,["ly30"]],
  ["2@12",marchToNations(),["ly30","gs19","xs19"]],
  ["3@13",prepareFront("wei",13,true),["ly30","gs19","xs19"]],
  ["3@14",prepareFront("wei",14,true),["gs19","xs19"]],
  ["3@15",prepareSouth(),["gs19","xs19","hz19","hn19"]],
  ["3@18",prepareSouth("wei",18),["hz19","hn19"]],
  ["4@16",prepareSouth("wei",16,false,true),["hz19","hn19"]],
  ["4@18",prepareSouth("wei",18,false,true),["hz19","hn19"]],
  ["4@19",prepareSouth("wei",19,false,true),["hz19","hn19"]],
  ["4@20",prepareSouth("wei",20,false,true),["hz19","hn19"]]
];
const rate=n=>(n*100/trials).toFixed(1);
let total=0;
console.log("ordinary roster route    main-then-pikes    pikes-then-riders    riders-then-pikes   (win%, three-star%)");
for(const [label,ref,ids] of samples){
  ref.reports=[];ref.news=[];
  for(const route of RAIDS.filter(r=>ids.includes(r.id))){
    const base=structuredClone(ref);
    const enter=startRaid(base,route.id);assert.ok(enter.ok,enter.error);
    assert.equal(base.raid.elite,false);assert.equal(base.raid.bench.length,0);
    const variants=[];
    for(const order of [[0,1,2],[1,2,0],[2,1,0]]){
      let won=0,best=0;
      for(let seed=0;seed<trials;seed++){
        const s=structuredClone(base);s.battleNonce=seed;
        const a=s.raid;
        while(a.status==="active"){
          const i=order.find(i=>canSend(a,i));assert.notEqual(i,undefined);
          const wounded=a.teams[i].some(u=>u.hp>0&&u.hp<u.maxHp);
          if(i===0&&a.rations&&a.wave&&wounded)assert.ok(resupplyRaid(s,i,"heal").ok);
          assert.ok(marchRaid(s,i).ok);dismissResult(s);
          assert.ok(a.turns<=7);
        }
        if(a.status==="won")won++;
        if(a.stars===3)best++;
        total++;
      }
      variants.push(rate(won)+" / "+rate(best));
    }
    console.log(label,route.id,variants.join("    "));
  }
}
console.log(total+" expeditions");
