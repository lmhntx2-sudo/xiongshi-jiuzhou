import test from "node:test";
import assert from "node:assert/strict";
import { prepareJiangling, prepareRiver } from "./fixtures/campaign.mjs";
import { DEFENSE, applyPortOrder, portFoes, validatePort, portLock, repairPlan, portOpen, portStars } from "../js/jiangling.js";
import { createGame, revive, relocate, holdJiangling, supplyArmy, makeNpc, squad, dismissResult, acceptWorks, enqueueForm, rebirthPreview, rebirth, sendCaravan, tick, dailyOrders, claimDaily } from "../js/state.js";
import { CARAVAN_CITIES, rowOf, BUILDING } from "../js/data.js";
import { displayHonor, wearHonor } from "../js/achievements.js";

const reload=s=>revive(JSON.parse(JSON.stringify(s)));
const good=r=>assert.ok(r.ok,r.error);
const seed=prepareJiangling();

test("The gates require a real naval victory. Invalid lanes, orders, stages and corrupt saves are rejected",()=>{
  for(const s of [createGame(),prepareRiver()]){
    assert.ok(!portOpen(s));
    assert.equal(relocate(s,"jiangling").ok,false);
    assert.equal(acceptWorks(s).ok,false);
    assert.equal(holdJiangling(s,0,0,"brace").ok,false);
    assert.equal(validatePort({...s,region:"jiangling"}),false);
  }
  const s=reload(seed),opening=structuredClone(s);
  for(const args of [[1,0,"cut"],[-1,0,"cut"],[0.1,1,"cut"],[0,3,"cut"],[0,-1,"rush"],[0,"1","cut"],[0,0,"win"]]){
    assert.equal(holdJiangling(s,...args).ok,false);
  }
  assert.equal(acceptWorks(s).ok,false);
  assert.deepEqual(s,opening);
  for(const stars of [null, [1,0], [4], [1.5], ["3"], Array(13).fill(2)])
    assert.throws(()=>reload({...s,jiangling:{version:1,stars}}),{code:"reset"});
  s.res.orders=0;
  assert.match(portLock(s,DEFENSE[0],1,"brace"),/军令/);
  s.res.orders=1;
  s.pending={};
  assert.equal(holdJiangling(s,0,1,"brace").ok,false);
});

test("Each defense order changes just the selected ranks. Speed and survival stars have independent thresholds",()=>{
  const s=reload(seed),w=DEFENSE[0],army=squad(s).units,foes=portFoes(w,makeNpc);
  assert.ok(foes.some(x=>x.morale===100));
  for(const order of ["brace","rush","cut"]){
    const a=structuredClone(army),b=structuredClone(foes);
    applyPortOrder(order,1,a,b);
    for(const [old,team] of [[army,a],[foes,b]])for(const [i,u] of team.entries()){
      if(rowOf(u.pos)!==1 || (team===b)!==(order==="cut"))assert.deepEqual(u,old[i]);
      else if(order==="brace")assert.equal(u.takenMul,old[i].takenMul*.45);
      else if(order==="rush")assert.equal(u.outgoing,old[i].outgoing*1.45);
      else {assert.equal(u.outgoing,old[i].outgoing*.6);assert.equal(u.morale,0);}
    }
  }
  const stars=(hp,rounds,win=true)=>portStars({win,left:[{hp:100}],sim:{A:[{hp}],rounds}});
  assert.equal(stars(65,6),3);assert.equal(stars(64,6),2);
  assert.equal(stars(65,7),2);assert.equal(stars(64,7),1);assert.equal(stars(100,1,false),0);
});

test("Taking over repairs is optional. Replays cannot pay twice, reduce buildings, reset an improved market or duplicate XP",()=>{
  const s=reload(seed);
  s.buildings.market=4;s.market.used=10;
  const initial=s.buildings.main;
  for(const w of DEFENSE.slice(0,2)){
    supplyArmy(s);
    good(holdJiangling(s,w.i,w.lane,"brace"));
    assert.equal(s.result.win,true);
    assert.equal(acceptWorks(s).ok,false);
    assert.equal(holdJiangling(s,w.i,w.lane,"brace").ok,false);
    dismissResult(s);
  }
  assert.equal(s.buildings.main,initial);
  assert.deepEqual(repairPlan(s).map(p=>p.id),["main"]);
  good(acceptWorks(s));
  assert.equal(s.buildings.main,20);
  assert.equal(s.buildings.market,4);assert.equal(s.market.used,10);
  assert.equal(acceptWorks(s).ok,false);
  supplyArmy(s);
  const before=[s.res.orders,s.res.prestige,s.res.merit,s.res.silver,s.res.food,s.generals.map(g=>g.xp)];
  const out=holdJiangling(s,0,1,"rush");
  good(out);assert.equal(out.first,false);
  assert.deepEqual([s.res.orders+1,s.res.prestige,s.res.merit,s.res.silver,s.res.food,s.generals.map(g=>g.xp)],before);
  assert.equal(s.jiangling.stars.length,2);
  assert.deepEqual(reload(s).jiangling,s.jiangling);
});

test("An earned three-general party from each kingdom can defeat all twelve waves with no paid boosts or repeated grinding",()=>{
  for(const nation of ["wei","wu","shu"]){
    let s=reload(nation==="wei"?seed:prepareJiangling(nation));
    const gold=s.res.gold;
    for(const w of DEFENSE){
      supplyArmy(s);
      const out=holdJiangling(s,w.i,w.lane,"brace");
      good(out);assert.ok(out.first,nation+" "+w.name);
      assert.equal(s.jiangling.stars.length,w.i+1);
      assert.ok([1,2,3].includes(out.stars));
      assert.equal(s.result.portStage,w.i);
      assert.ok(s.reports[0].snapshot.replay);
      dismissResult(s);
      for(const plan of repairPlan(s)){
        assert.ok(plan.target>plan.from);
        assert.ok(w.restore>=BUILDING[plan.id].unlock);
      }
      good(acceptWorks(s));
      assert.equal(s.buildings.main,w.restore);
      assert.equal(repairPlan(s).length,0);
      s=reload(s);
    }
    assert.equal(s.buildings.strategy,45);
    assert.equal(s.buildings.post,3);
    assert.ok(s.res.gold>=gold);
    assert.equal(s.buildings.main,60);
    assert.equal(s.generals.filter(g=>g.level===60).length,3);
    good(wearHonor(s,"defender"));assert.equal(displayHonor(reload(s)),"江陵太守");
    assert.equal(wearHonor(s,"fortress").ok,false);
    for(const f of ["bagua","qixing","yanxing"])good(enqueueForm(s,f));
    for(const city of CARAVAN_CITIES.slice(0,3))good(sendCaravan(s,city.id));
    assert.equal(s.caravans.length,3);
    assert.equal(sendCaravan(s,CARAVAN_CITIES[0].id).ok,false);
    const silver=s.res.silver;
    tick(s,s.lastReal+81000);assert.equal(s.caravans.length,0);assert.ok(s.res.silver>silver);
    const id=s.mainGeneral,preview=rebirthPreview(s,id);
    assert.ok(preview.ready);assert.equal(preview.star,10);
    good(rebirth(s,id));assert.equal(rebirth(s,id).ok,false);
    const hero=reload(s).generals.find(g=>g.id===id);
    assert.deepEqual([hero.level,hero.reborn,hero.star,hero.train],[1,1,10,null]);
  }
});

test("Finite land orders can be finished by repeatable actions and still pay only once",()=>{
  const s=reload(seed);
  const goals={mine:"levy",attack:"campaign",farm:"train"};
  s.daily.tasks=Object.keys(goals).map(type=>({type,name:type,id:"day-"+type,stars:2,merit:30,need:2}));
  s.daily.progress={mine:1,levy:1,attack:0,campaign:2,farm:0,train:1};
  const tasks=dailyOrders(s);
  assert.deepEqual(tasks.map(t=>t.ready),[true,true,false]);
  for(const t of tasks)assert.equal(t.go,goals[t.type]);
  assert.equal(claimDaily(s,"day-farm").ok,false);
  s.daily.progress.train++;
  for(const t of tasks){good(claimDaily(s,t.id));assert.equal(claimDaily(s,t.id).ok,false);}
  assert.ok(dailyOrders(reload(s)).every(t=>t.claimed&&!t.ready));
});
