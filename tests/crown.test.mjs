import test from "node:test";
import assert from "node:assert/strict";
import {prepareSummit, prepareJiangling} from "./fixtures/campaign.mjs";
import {DUELS, CROWN_LEVELS, summonLock, guestUnit, cityLimit, crownLevel, invitations, reinforcements, summitStars, validSummit} from "../js/crown.js";
import {challengeBanner, createGame, revive, dismissResult, supplyArmy, makeNpc, buildingView, startWeave, enchantItem, tick, arm, maxTroops} from "../js/state.js";
import {magicRate, rushXp} from "../js/formulas.js";
import {riverContinuation} from "../js/river-ui.js";
import {GENERAL, BUILDING} from "../js/data.js";
import {wearHonor, displayHonor} from "../js/achievements.js";
import {saveText, readBackup} from "../js/save-backup.js";

const base=prepareSummit();
const goal=s=>s.crown?.marks?.length||0;
const good=r=>assert.ok(r.ok,r.error);
function fight(s,i,ally="huatuo"){
  for(let n=0;n<4;n++){
    supplyArmy(s);
    const won=challengeBanner(s,i,ally);
    good(won);
    assert.equal(s.result.stage,"summit");
    assert.equal(s.result.guest,ally);
    assert.equal(s.reports[0].snapshot.replay,true);
    dismissResult(s);
    if(won.stars)return won;
  }
  assert.fail("No victory against "+i+" with "+ally);
}
function* campaignOrders(){
  for(const a of [0,1,2])for(const b of [0,1,2]){
    if(a===b)continue;
    for(let m=0;m<16;m++){
      yield [a,b,3-a-b,3].flatMap(i=>(m>>i)&1?[3*i+1,3*i,3*i+2]:[3*i,3*i+1,3*i+2]);
    }
  }
}

test("Red Cliffs returns to the next chapter in the same army's save",()=>{
  const s=prepareJiangling();
  assert.equal(riverContinuation(null),"");
  assert.equal(riverContinuation(createGame()),"");
  assert.equal(riverContinuation(s),"固守江陵 · 0/12 阵");
  const journey=structuredClone(base);
  assert.equal(riverContinuation(journey),"问鼎九州 · 0/12 将");
  fight(journey,7);
  assert.equal(riverContinuation(readBackup(saveText(journey),{riverTrial:true})),"问鼎九州 · 1/12 将");
  assert.equal(riverContinuation(base),"问鼎九州 · 0/12 将");
  assert.equal(riverContinuation(s),"固守江陵 · 0/12 阵");
});

test("Only earned victories open the banners. A failed invitation costs nothing",()=>{
  for(const s of [createGame(),prepareJiangling()]){
    const snapshot=structuredClone(s);
    assert.equal(challengeBanner(s,0,"huatuo").ok,false);
    assert.deepEqual(s,snapshot);
  }
  const s=structuredClone(base);
  for(const [i,helper] of [[2,"huatuo"],[3,"zhaolin"],[0,"zhouyue"],[1,"pw_wei_81"],[8,""],[10,""],[-1,""],[4.2,""],[0,"constructor"]]){
    assert.equal(challengeBanner(s,i,helper).ok,false);
  }
  assert.deepEqual(s,base);
  assert.match(invitations(s,DUELS[11]),/三家/);
  assert.match(invitations(s,DUELS[2]),/两翼/);
  assert.equal(cityLimit(s),60);
  assert.equal(wearHonor(s,"united").ok,false);
  for(const w of DUELS){
    assert.equal(new Set(w.army.map(u=>u[1])).size,w.army.length);
    assert.ok(w.army.every(([id,pos])=>GENERAL[id]&&pos>=1&&pos<=9));
    assert.ok(!reinforcements(s,w).includes(w.boss));
  }
  s.pending={};assert.match(summonLock(s,DUELS[1],"huatuo"),/征收/);
});

test("A captured leader can lend troops without occupying a permanent seat, training a reserve or being recruited",()=>{
  const s=structuredClone(base),w=DUELS[3];
  assert.ok(!reinforcements(s,w).includes("zhouyue"));
  assert.ok(fight(s,0).first);
  const joined=reinforcements(s,w);
  assert.ok(joined.includes("zhouyue"));
  const friend=guestUnit(s,w,"zhouyue",makeNpc);
  assert.equal(friend.level,64);assert.equal(friend.morale,100);
  assert.ok(!s.formation.slots[friend.pos]);
  supplyArmy(s);good(challengeBanner(s,3,"zhouyue"));
  const copy=structuredClone(s);
  assert.equal(challengeBanner(s,4,"huatuo").ok,false);
  assert.deepEqual(s,copy);
  assert.equal(s.result.left.filter(u=>u.uid===friend.uid).length,1);
  assert.equal(s.result.left.length,4);
  assert.deepEqual(s.generals.map(g=>g.id),base.generals.map(g=>g.id));
  assert.deepEqual(s.formation,base.formation);
  assert.equal(crownLevel(s,DUELS[0]),60);
  dismissResult(s);
  const before=[s.res.jade,s.res.merit,s.res.prestige,s.buildings.main,goal(s)];
  const old=summitStars(s);
  assert.equal(fight(s,0).first,false);
  assert.deepEqual([s.res.jade,s.res.merit,s.res.prestige,s.buildings.main,goal(s)],before);
  assert.ok(summitStars(s)>=old);
});

test("All banner orders and every left/right order can reach the ending with an earned trio and healer",()=>{
  let routes=0;
  for(const path of campaignOrders()){
    let s=structuredClone(base);
    for(const [n,id] of path.entries()){
      assert.equal(crownLevel(s,DUELS[id]),CROWN_LEVELS[n]);
      const win=fight(s,id);
      assert.equal(win.first,true);
      assert.equal(s.buildings.main,CROWN_LEVELS[n+1]);
      assert.ok(Object.entries(s.buildings).every(([key,l])=>l<=s.buildings.main&&(!l||s.buildings.main>=BUILDING[key].unlock)));
      assert.equal(cityLimit(s),s.buildings.main);
      assert.ok(validSummit(s));
      if(n%3===2&&routes%16===0)s=readBackup(saveText(s),{crownTrial:true});
    }
    assert.equal(goal(s),12);
    assert.equal(s.buildings.smith,105);
    assert.equal(s.generals.filter(g=>g.level===105).length,3);
    assert.equal(s.res.gold,base.res.gold);
    routes++;
  }
  assert.equal(routes,96);
});

test("Players can switch fronts, wear the final title, use the smith, drill annex and mill, and retain progress on reload",()=>{
  const s=prepareSummit("wu");
  for(const i of [3,0,7,4,1,2,6,8,5,10,9,11])fight(s,i);
  good(wearHonor(s,"united"));
  assert.equal(displayHonor(s),"九州共主");
  assert.match(buildingView(s,"main").block,/105/);
  assert.ok(rushXp(s.buildings.drill,s.buildings.drill2)>rushXp(s.buildings.drill,0));
  good(startWeave(s));assert.equal(startWeave(s).ok,false);
  const silver=s.res.silver;
  tick(s,s.lastReal+41000);assert.equal(s.weave,null);assert.ok(s.res.silver>silver);
  for(let i=0;magicRate(s.abs)<.90&&i<190;i++)tick(s,s.lastReal+1000);
  const jade=s.res.jade;good(enchantItem(s,Object.keys(s.items)[0],1));
  assert.equal(s.res.jade,jade-1);
  const reloaded=readBackup(saveText(s),{crownTrial:true});
  assert.equal(displayHonor(reloaded),"九州共主");
  assert.deepEqual(s.crown,reloaded.crown);
  assert.deepEqual(s.tavern,reloaded.tavern);
  assert.equal(reloaded.generals.every(g=>g.troops<=maxTroops(reloaded,g)),true);
  assert.ok(arm(reloaded).ok);
});

test("No import can install a half-built alliance, shortcut a boss or reset a damaged tavern",()=>{
  const s=structuredClone(base);
  const mark={i:0,stars:3,rounds:4};
  for(const marks of [null,[{...mark,i:11}],[mark,mark],[{...mark,i:2}],[{...mark,stars:4}],[{...mark,rounds:0}],[mark]]){
    const bad={...s,crown:{version:1,marks}};
    assert.throws(()=>revive(bad),{code:"reset"});
  }
  assert.throws(()=>readBackup(saveText(prepareJiangling()),{crownTrial:true}),/60/);
  assert.throws(()=>readBackup(saveText(createGame()),{riverTrial:true}),/汉中/);
  assert.throws(()=>readBackup(saveText({...s,tavern:{}})),/不完整/);
  assert.throws(()=>readBackup("bad file"),/不完整/);
  assert.throws(()=>readBackup(""),/请选择/);
  assert.equal(readBackup(saveText(s)).buildings.main,60);
  assert.equal(goal(s),0);
});
