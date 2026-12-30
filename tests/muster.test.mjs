import test from "node:test";
import assert from "node:assert/strict";
import { createGame, equip, place, arm, revive, train, gearOf } from "../js/state.js";
import { prepareRiver } from "./fixtures/campaign.mjs";
import { keepPlan, usePlan, readPlans, trainLine, drillLine, compareKit, equipBest } from "../js/muster.js";
const trio=prepareRiver();
const home=()=>structuredClone(trio);
function offer(s,tpl,level=0,lead=0){
  const uid="i"+s.nextId++;
  s.items[uid]={uid,tpl,enhance:level,ench:{lead,courage:0,intel:0}};
  s.bag.push(uid);
  return uid;
}
test("Suggested kit never downgrades an enchantment or swaps another officer's item",()=>{
  const s=createGame(),g=s.generals[0];
  const old=offer(s,"weapon_white",4,2);
  assert.ok(equip(s,g.id,old).ok);
  const fine=offer(s,"weapon_purple");
  const plain=offer(s,"weapon_blue",0,2);
  const best=offer(s,"armor_blue");
  offer(s,"armor_white");
  const {picks,all}=compareKit(s,g);
  assert.equal(all.find(x=>x.uid===fine).safe,false);
  assert.equal(all.find(x=>x.uid===plain).safe,false);
  assert.equal(picks.find(x=>x.slot==="weapon"),undefined);
  assert.ok(equipBest(s,g.id).ok);
  assert.equal(g.equip.weapon,old);assert.equal(g.equip.armor,best);
  const extra=offer(s,"weapon_white",4,3);
  assert.equal(compareKit(s,g).picks[0].uid,extra);
  assert.ok(equipBest(s,g.id).ok);
  assert.equal(g.equip.weapon,extra);assert.ok(s.bag.includes(old));
  assert.equal(gearOf(s,g).ench.lead,3);
  const after=structuredClone(s);
  assert.equal(equipBest(s,g.id).ok,false);assert.deepEqual(s,after);
  assert.doesNotThrow(()=>revive(s));
  {
    const s=home(),other=structuredClone(s.generals.slice(1)),res={...s.res};
    assert.ok(equipBest(s,s.mainGeneral).ok);
    assert.deepEqual(s.generals.slice(1),other);
    assert.deepEqual(s.res,res);
  }
});

test("Short drills use free seats and do not interrupt a long session or train reserves",()=>{
  const s=home(),[a,b,c]=s.generals;
  assert.ok(place(s,c.id,0).ok);
  s.res.gold=7;
  assert.ok(train(s,a.id,"long").ok);
  const until=a.train.until;
  assert.deepEqual(drillLine(s).candidates.map(g=>g.id),[b.id]);
  assert.ok(trainLine(s).ok);assert.equal(b.train.mode,"short");
  assert.equal(s.res.gold,2);assert.equal(a.train.until,until);
  assert.equal(c.train,null);assert.equal(trainLine(s).ok,false);
  assert.ok(place(s,c.id,3).ok);assert.ok(trainLine(s).ok);
  assert.equal(drillLine(s).free,0);assert.equal(trainLine(s).ok,false);
});

test("Formation books restore legal positions only, never health, levels, or equipment",()=>{
  let s=home();
  const base=structuredClone(s.formation);
  assert.ok(keepPlan(s,0).ok);
  assert.ok(place(s,s.mainGeneral,1).ok);
  assert.equal(keepPlan(s,1).ok,false);
  assert.ok(arm(s).ok);assert.ok(keepPlan(s,1).ok);
  assert.equal(keepPlan(s,0).ok,false);
  const g=s.generals[0];g.troops=7;equipBest(s,g.id);
  const heroes=structuredClone(s.generals),items=structuredClone(s.items);
  s=revive(JSON.parse(JSON.stringify(s)));
  assert.ok(usePlan(s,0).ok);assert.deepEqual(s.formation,base);
  assert.deepEqual(s.generals,heroes);assert.deepEqual(s.items,items);
  assert.ok(usePlan(s,1).ok);assert.equal(s.formation.slots[1],s.mainGeneral);
  assert.ok(keepPlan(s,0,true).ok);assert.deepEqual(s.battlePlans[0],s.battlePlans[1]);
  assert.ok(place(s,s.mainGeneral,3).ok);
  assert.equal(readPlans(s)[0].slots[1],s.mainGeneral);
});

test("Expired or invalid formation cards cannot damage the active army",()=>{
  const s=home();
  for(const i of [NaN,3,-1,"__proto__","1",0.5]) {
    assert.equal(keepPlan(s,i).ok,false);
    assert.equal(usePlan(s,i).ok,false);
  }
  for(const patch of [{id:"constructor"},{id:"fengshi"},{slots:{7:s.mainGeneral}},{slots:{1:s.mainGeneral,3:s.mainGeneral}},
    {slots:{1:"not-owned"}},{slots:null},{reserves:[s.mainGeneral]},{reserves:["invalid"]}]){
    s.battlePlans=[{...s.formation,...patch}];
    const old=structuredClone(s);
    assert.equal(readPlans(s)[0],null);assert.equal(usePlan(s,0).ok,false);
    assert.deepEqual(s,old);
  }
});
