import {test} from "node:test";
import assert from "node:assert/strict";
import {prepareSouth,play} from "./fixtures/campaign.mjs";
import {GENERAL,NODE} from "../js/data.js";
import {revive, maxTroops, enlistCompanion, makeNpc, makePlayerUnit, place, squad, battleFace, scoutOpening, campaignFight, dismissResult} from "../js/state.js";
import {commandState, commandChoice, swapInRaid, selectedRoute} from "../js/command.js";
import {SHAPES, seatsFor, alignFormation, reserveLimit, fieldLimit, dancePool, school, SPECIALTY, awaken, changePath} from "../js/strategy.js";
import {commandSample, RAIDS, raidTier, startRaid, raidClash, canSend, marchRaid, leaveRaid, reservePositions, reserveInto, countHP, bestTeam, resupplyRaid} from "../js/legion.js";
import {TAVERN_POOL} from "../js/tavern.js";
import {simulate} from "../js/battle.js";
import {openingRows, turnGroups, review} from "../js/chronicle.js";
import {afterHit} from "../js/motion.js";
import {applyPlayback,render} from "../js/ui.js";
const sample=commandSample(prepareSouth());
const demo=()=>structuredClone(sample);
const ready=r=>{assert.equal(r.ok,true,r.error);return r};
const restore=s=>revive(JSON.parse(JSON.stringify({...s,result:null})));
const unit=(id,pos,extra={})=>({...makeNpc(id,18,pos,5000),...extra});
const next=(s,i)=>{ready(marchRaid(s,i));dismissResult(s)};
const before=state=>structuredClone([state.res,state.battleNonce,state.generals,state.raid,state.raidRecord]);

test("marching cap separates formation level, peak prestige and an optional two-person bench",()=>{
  const s=demo();
  for(const [level,prestige,cap,reserves] of [[1,0,2,0],[2,0,3,0],[5,99,3,0],[5,100,4,0],[10,14999,4,0],[10,15000,5,0],[10,70000,5,1],[10,190000,5,2],[2,190000,3,2]]){
    s.forms.yulin=level;s.res.prestige=s.peakPrestige=prestige;
    assert.deepEqual([fieldLimit(s),reserveLimit(s)],[cap,reserves]);
  }
  s.forms.yulin=10;s.res.prestige=0;
  assert.equal(fieldLimit(s),5);
  assert.equal(reserveLimit(s),2);
});

test("eight distinct masks support five officers plus two reserves and reject off-mask moves",()=>{
  const s=demo(),c=commandState(s,"array"), masks=new Set();
  for(const [name,shape] of Object.entries(SHAPES)){
    ready(commandChoice(s,c,"war-form",name));
    const cells=Object.keys(s.formation.slots).map(Number);
    assert.deepEqual(cells,[...shape].sort((a,b)=>a-b));
    masks.add(cells.join(""));assert.equal(squad(s).units.length,5);
    assert.equal(new Set([...Object.values(s.formation.slots),...s.formation.reserves]).size,7);
    const illegal=[1,2,3,4,5,6,7,8,9].find(p=>!shape.includes(p)), old=structuredClone(s.formation);
    assert.equal(place(s,"liubiao",illegal).ok,false);
    assert.deepEqual(s.formation,old);
  }
  assert.equal(masks.size,8);
});

test("legacy seven-seat saves migrate without losing veterans, items or occupied legal squares",()=>{
  const s=demo(),old=structuredClone(s);
  s.formation.slots[4]="zhaolin";s.formation.slots[6]="huaxiong";delete s.formation.reserves;
  delete s.peakPrestige;
  const migrated=restore(s);
  assert.deepEqual(migrated.formation,old.formation);
  assert.deepEqual(migrated.items,old.items);
  assert.deepEqual(migrated.generals.map(x=>[x.id,x.equip]),old.generals.map(x=>[x.id,x.equip]));
});

test("UI selections swap, bench, reinsert and reorder the first reserve without duplicating troops",()=>{
  const s=demo(), c=commandState(s,"array"), act=(name,arg)=>ready(commandChoice(s,c,"war-"+name,String(arg)));
  act("cell",1);act("cell",3);
  assert.equal(s.formation.slots[1],"gongsunzan");assert.equal(s.formation.slots[3],"caiyan");
  act("bench","");assert.equal(Object.keys(s.formation.slots).length,4);
  act("select","huatuo");act("cell",3);assert.equal(s.formation.slots[3],"huatuo");
  act("select","qiantao");act("reserve","");
  assert.equal(s.formation.reserves[0],"qiantao");
  assert.ok(s.formation.armed);
});

test("initiative alternates living pieces, skipping empty places and a casualty before its turn",()=>{
  const A=[unit("zhaolin",9),unit("xurong",1),unit("huaxiong",4)];
  const B=[unit("zhangliang",1,{hp:1}),unit("zhangjiao",8),unit("bandit",6)];
  const battle=simulate(A,B,11,1);
  assert.equal(battle.B[0].hp,0);
  assert.deepEqual(turnGroups(battle.log).map(g=>g[0].actorId),[A[1],B[2],A[2],B[1],A[0]].map(u=>u.uid));
  assert.equal(B[0].hp,1);
});

test("one opposing drum breaks the 100 threshold, and the report exposes both sides' charge deltas",()=>{
  const left=[unit("liubiao",1),unit("zhaolin",2,{morale:68})];
  const right=[unit("pw_wu_53",1),unit("zhangliang",2)];
  const {log}=simulate(left,right,8,1);
  const rows=openingRows(left,right,log);
  assert.deepEqual(rows.slice(0,2).flatMap(r=>r.charge.filter(v=>v.id===left[1].uid).map(v=>[v.from,v.to])),[[68,102],[102,97]]);
  assert.equal(log[2].opening,97);assert.equal(log[2].skill,"");
  const snap=review({events:log,left:left.map(battleFace),right:right.map(battleFace)});
  assert.ok(snap.notes.some(n=>n.includes("102")&&n.includes("97")));
  left[0].artLevel=1;
  const promoted=simulate(left,right,8,1);
  assert.equal(promoted.log[2].opening,101);assert.ok(promoted.log[2].skill);
});

test("encouragement ignores full, defeated and non-tactical targets and shares between eligible allies",()=>{
  const base=[unit("caiyan",1),unit("liubiao",2),unit("jiaxu",3),unit("gongsunzan",5),unit("zhaolin",8,{morale:100}),unit("zhangjiao",9,{hp:0})];
  assert.deepEqual(dancePool(base).map(e=>e.id),["gongsunzan"]);
  const other=[unit("bandit",1)];
  for(let n=0;n<20;n++)assert.equal(simulate(base,other,n,1).log[0].targetId,base[3].uid);
  base[4].morale=0;
  assert.equal(new Set(Array.from({length:40},(_,n)=>simulate(base,other,n,1).log[0].targetId)).size,2);
});

test("spells can fire every round and a shield cannot refresh indefinitely",()=>{
  const sim=simulate([unit("jiaxu",1)],[unit("bandit",2,{hp:20000,maxHp:20000})],54,4);
  assert.equal(sim.log.filter(e=>e.actorId==="jiaxu@1"&&e.skill).length,4);
  assert.equal(sim.A[0].morale,0);
  const defense=simulate([unit("huaxiong",2,{morale:100,traits:{ironLimit:2},hp:100000,maxHp:100000})],
    [unit("hz_pike",2,{hp:100000,maxHp:100000}),unit("hz_pike",3,{hp:100000,maxHp:100000})],9,20);
  assert.equal(defense.log.filter(e=>e.actorId==="huaxiong@2"&&e.kind==="buff").length,2);
  assert.equal(defense.A[0].ironsLeft,0);
  assert.ok(defense.log.some(e=>e.round>10&&e.actorId==="huaxiong@2"&&e.amount>1));
});

test("campaign opening predicts the next actual round without advancing orders, nonce or health",()=>{
  const s=demo(), prior=before(s);
  const forecast=scoutOpening(s,NODE.hz1,s.formation.slots);
  assert.deepEqual(before(s),prior);
  ready(campaignFight(s,"hz1"));
  assert.deepEqual(s.result.events.filter(e=>e.round===1),forecast.log);
});

test("all 152 recruitable officers can learn both ranks, change school free and reload",()=>{
  const s=demo();s.res.soul=20000;s.res.merit=200000;
  const roles=new Set();assert.equal(new Set(TAVERN_POOL).size,152);
  for(const id of TAVERN_POOL){
    if(!s.generals.some(g=>g.id===id))ready(enlistCompanion(s,id));
    const g=s.generals.find(g=>g.id===id);g.level=22;
    const key=school(GENERAL[id]);roles.add(key);
    ready(awaken(s,id,"art"));assert.equal(awaken(s,id,"guard").ok,false);
    ready(awaken(s,id,"art"));assert.equal(awaken(s,id,"art").ok,false);
    const u=makePlayerUnit(s,g,1);
    assert.equal(u.artLevel,2);assert.equal(u.discipline,SPECIALTY[key][0]);assert.equal(u.morale,key==="tactic"?32:0);
    ready(changePath(s,id));
    const v=makePlayerUnit(s,g,1);
    assert.equal(v.guardHits,2);assert.equal(v.morale,0);assert.equal(v.artLevel,0);
    ready(changePath(s,id));
  }
  assert.equal(roles.size,7);
  assert.equal(s.res.soul,20000-152*92);assert.equal(s.res.merit,200000-152*920);
  const restored=restore(s);
  assert.equal(restored.generals.filter(g=>g.awake===2&&g.path==="art").length,152);
});

test("awakenings respect level and funds, and guard applies to exactly the first two real hits",()=>{
  const s=demo(),g=s.generals[0], beforeSoul=s.res.soul;
  g.level=9;assert.equal(awaken(s,g.id,"art").ok,false);
  assert.equal(s.res.soul,beforeSoul);
  g.level=10;ready(awaken(s,g.id,"guard"));
  assert.equal(awaken(s,g.id,"guard").ok,false);
  g.level=20;s.res.soul=67;assert.equal(awaken(s,g.id,"guard").ok,false);
  s.res.soul=68;ready(awaken(s,g.id,"guard"));assert.equal(s.res.soul,0);
  const v={...makePlayerUnit(s,g,1),maxHp:5000,hp:5000};
  const sim=simulate([unit("bandit",1),unit("hz_pike",2),unit("hz_bolt",3)],[v],12,3);
  const hits=sim.log.filter(e=>e.targetId===v.id&&e.amount>1);
  assert.ok(hits.length>=3);assert.equal(hits.filter(e=>e.guarded).length,2);
  for(const e of hits.slice(0,2))assert.equal(e.amount,Math.round((e.amount+e.guarded)*.55));
});

test("orders cannot be charged for invalid teams, locked campaigns or an already active trip",()=>{
  const s=demo(),c=commandState(s), orders=s.res.orders;
  c.team=5;assert.equal(commandChoice(s,c,"war-go").ok,false);
  assert.equal(startRaid(s,"bad").ok,false);
  delete s.cleared.gs19;
  assert.equal(startRaid(s,"hz19").ok,false);
  assert.equal(s.res.orders,orders);
  ready(startRaid(s,"ly30"));assert.equal(startRaid(s,"hn19").ok,false);
  assert.equal(s.res.orders,orders-1);
  next(s,0);next(s,0);
  assert.equal(canSend(s.raid,0),false);
  assert.equal(marchRaid(s,0).ok,false);
  assert.ok(canSend(s.raid,1));next(s,1);
  assert.ok(s.raid.status==="won"||canSend(s.raid,0));
  assert.equal(s.res.orders,orders-1);
});

test("the same enemy garrison and the player's surviving strength resume after a failed push",()=>{
  const s=demo(), pristine=structuredClone(s.generals);
  ready(startRaid(s,"hn19"));
  const prediction=raidClash(s,s.raid,2,true), initial=countHP(s.raid.enemy);
  ready(marchRaid(s,2));const a=s.raid;
  assert.deepEqual(s.result.events.filter(e=>e.round===1),prediction.sim.log);
  assert.equal(a.wave,0);
  assert.ok(countHP(a.enemy)<initial&&countHP(a.enemy)>0);
  assert.equal(marchRaid(s,1).ok,false);
  assert.equal(leaveRaid(s).ok,false);
  dismissResult(s);
  const reloaded=restore(s);
  assert.deepEqual(JSON.parse(JSON.stringify(reloaded.raid)),JSON.parse(JSON.stringify(a)));
  const nextFight=raidClash(reloaded,reloaded.raid,0);
  assert.equal(countHP(nextFight.right),a.results[0].theirs);
  next(reloaded,0);
  ready(leaveRaid(reloaded));
  assert.deepEqual(reloaded.generals.map(g=>g.troops),pristine.map(g=>g.troops));
});

test("reserves fill losses but cannot increase the cap of a less developed formation",()=>{
  const s=demo();
  s.forms.yulin=2;alignFormation(s);
  ready(startRaid(s,"gs19"));const a=s.raid;
  const team=a.teams[0];assert.equal(team.length,3);assert.equal(a.bench.length,2);
  assert.deepEqual(reservePositions(a),[]);
  const free=seatsFor(a.formation).find(p=>!team.some(u=>u.pos===p));
  const id=a.bench[0].id;
  assert.equal(reserveInto(s,id,free).ok,false);
  assert.equal(reserveInto(s,id,team[1].pos).ok,false);
  team[1].hp=0;assert.deepEqual(reservePositions(a),[team[1].pos]);
  ready(reserveInto(s,id,team[1].pos));assert.equal(a.bench.length,1);
  assert.equal(a.teams[0].length,3);
  assert.equal(reserveInto(s,id,team[1].pos).ok,false);
  assert.ok(restore(s));
});

test("a field swap is temporary and a single resupply can either rally or restore living troops",()=>{
  const s=demo();ready(startRaid(s,"hz19"));
  const a=s.raid, b=structuredClone(s), deployed=structuredClone(s.formation);
  ready(swapInRaid(s,1,3));assert.equal(a.teams[0][0].id,deployed.slots[3]);
  assert.deepEqual(s.formation,deployed);
  assert.equal(swapInRaid(s,1,4).ok,false);
  assert.equal(resupplyRaid(s,0,"heal").ok,false);
  const [dead,wounded]=a.teams[0];dead.hp=0;wounded.hp=1;
  ready(resupplyRaid(s,0,"heal"));assert.equal(dead.hp,0);
  assert.equal(wounded.hp,1+Math.ceil(wounded.maxHp/4));
  assert.equal(resupplyRaid(s,0,"rally").ok,false);
  ready(resupplyRaid(b,0,"rally"));
  assert.equal(b.raid.teams[0].find(u=>u.id==="gongsunzan").morale,34);
  assert.equal(b.raid.teams[0].find(u=>u.id==="caiyan").morale,0);
  assert.equal(b.raid.rations,0);
});

test("an expedition ends by seven encounters, first-clear awards are one-time, replays never duplicate them",()=>{
  const s=demo();const start=structuredClone(s.res);
  for(let j=0;j<2;j++){
    ready(startRaid(s,"ly30"));
    while(s.raid.status==="active"&&s.raid.turns<8)next(s,bestTeam(s.raid));
    const a=s.raid;assert.equal(a.status,"won");assert.ok(a.turns<=7);
    assert.ok(a.stars>=1&&a.stars<=3);
    assert.equal(s.res.orders,start.orders-j-1);assert.equal(s.res.prestige,start.prestige+1000);
    assert.equal(a.earned.length,j?2:3);
    assert.equal(s.raidRecord.ly30.wins,j+1);
    const c=commandState(s,"reports"), prior=before(s);
    ready(commandChoice(s,c,"war-watch"));assert.equal(s.result.replay,true);
    dismissResult(s);
    assert.deepEqual(before(s),prior);
    assert.equal(restore(s).raid.stars,a.stars);
    ready(leaveRaid(s));
  }
});

test("ordinary and elite southern forts track separate first wins and keep the selected tier on reload",()=>{
  const s=demo(), c=commandState(s);
  ready(commandChoice(s,c,"war-route","hz19"));
  assert.equal(selectedRoute(s).key,"hz19-elite");
  ready(commandChoice(s,c,"war-tier","standard"));
  assert.equal(selectedRoute(s).key,"hz19");
  assert.ok(raidTier("hz19").health < raidTier("hz19",true).health);
  ready(startRaid(s,"hz19"));
  assert.equal(commandChoice(s,c,"war-tier","elite").ok,false);
  while(s.raid.status==="active"&&s.raid.turns<7)next(s,bestTeam(s.raid));
  assert.equal(s.raid.status,"won");assert.equal(s.raidRecord.hz19.wins,1);
  ready(leaveRaid(s));ready(commandChoice(s,c,"war-tier","elite"));
  ready(startRaid(s,"hz19"));const reloaded=restore(s);
  assert.equal(selectedRoute(reloaded).key,"hz19-elite");
  assert.equal(reloaded.raidRecord["hz19-elite"],undefined);
});

test("all five routes preserve the exact hit log, replay health, morale and the next turn after save",()=>{
  let observed=0;
  for(const r of RAIDS)for(const seed of [1,7,99]){
    let s=demo();s.battleNonce=seed;ready(startRaid(s,r.id));
    while(s.raid.status==="active"){
      const a=s.raid;
      for(const p of reservePositions(a))if(a.bench.length)ready(reserveInto(s,a.bench[0].id,p));
      const i=bestTeam(a);
      const {sim}=raidClash(s,a,i);
      ready(marchRaid(s,i));
      const snap=s.reports[0].snapshot;
      assert.deepEqual(snap.events,sim.log);
      const data=review(snap);
      const frame=applyPlayback(snap,snap.events.length);
      const playback=new Map([...snap.left,...snap.right].map(u=>[u.uid,{...u}]));
      for(const e of snap.events){
        const u=playback.get(e.targetId);
        if(u)u.hp=afterHit(u.hp,u.maxHp,e);
      }
      assert.equal(data.turns.length,turnGroups(sim.log).length);
      assert.ok(data.notes.length);
      assert.equal(data.totals[0].hp,countHP(sim.A));assert.equal(data.totals[1].hp,countHP(sim.B));
      for(const u of [...sim.A,...sim.B]){
        const end=data.turns.at(-1).gauge.flat().find(v=>v.uid===u.uid);
        assert.equal(end.hp,u.hp);
        assert.equal(playback.get(u.uid).hp,u.hp);
        const sprite=[...frame.left,...frame.right].find(v=>v.uid===u.uid);
        assert.equal(sprite.hp,u.hp);assert.equal(sprite.morale,end.spirit);
        assert.equal(end.spirit,u.backwater?Math.max(100,u.morale):u.morale);
      }
      dismissResult(s);s=restore(s);
      assert.ok(s.raid.turns<=7);observed++;
    }
  }
  assert.ok(observed>=45);
});

test("corrupt paused expeditions and invalid victory records are rejected before play",()=>{
  const base=demo();ready(startRaid(base,"hz19"));
  for(const invalidate of [
    s=>s.raid.wave=9,s=>s.raid.teams[0][0].id="unknown",s=>s.raid.teams[0][1].pos=1,
    s=>s.raid.enemy[0].hp=-8,s=>s.raid.rations=2,s=>s.raid.teams.pop(),
    s=>s.raidRecord={hz19:{wins:1,stars:7}},s=>s.raid.results.push({}),
    s=>s.raid.teams[0][0].traits=null,s=>s.raid.bench[0].uid="enemy"
  ]){const s=structuredClone(base);invalidate(s);assert.throws(()=>restore(s),{code:"reset"});}
  assert.ok(restore(base));
});

test("a campaign army can unlock both reserves through real orders, training, officers and first clears",()=>{
  // Same path available in the normal game. No trial, draws, nonce edits, or currency grants.
  const s=prepareSouth("wei",22,false,true),p=play(s);
  function run(id,order){
    const orders=s.res.orders;
    ready(startRaid(s,id));
    const a=s.raid;
    while(a.status==="active"){
      for(const pos of reservePositions(a))if(a.bench.length)ready(reserveInto(s,a.bench[0].id,pos));
      const i=order.find(k=>canSend(a,k));
      if(i===0&&a.rations&&(a.wave===2||a.teams[0].some(u=>u.hp>0&&u.hp<.5*u.maxHp)))resupplyRaid(s,i,"heal");
      next(s,i);
      assert.ok(a.turns<=7);
    }
    assert.equal(s.res.orders,orders-1);
    ready(leaveRaid(s));return a.status==="won";
  }
  for(const r of RAIDS)assert.ok(run(r.id,[0,1,2]),r.id);
  assert.equal(fieldLimit(s),4);assert.equal(reserveLimit(s),1);
  p.build("strategy",10);
  while(s.forms.yulin<10)p.act("enqueueForm","yulin");
  for(const id of ["caiyan","gongsunzan","jiaxu","xurong","huatuo"]){
    p.act("recruitGeneral",id);p.equip(id);p.train(id,22);
    const g=s.generals.find(g=>g.id===id);
    if(g.troops<maxTroops(s,g))p.act("refillTroops",id);
  }
  const c=commandState(s);
  for(const [pos,id] of [[1,"caiyan"],[2,"xurong"],[3,"gongsunzan"],[5,"jiaxu"],[8,"huatuo"]]){
    ready(commandChoice(s,c,"war-select",id));ready(commandChoice(s,c,"war-cell",String(pos)));
  }
  assert.equal(fieldLimit(s),5);assert.equal(s.formation.reserves.length,1);
  p.wait(240);
  ready(commandChoice(s,c,"war-route","hz19"));
  ready(commandChoice(s,c,"war-tier","elite"));
  assert.ok(run("hz19",[0,1,2]));
  ready(awaken(s,"gongsunzan","art"));
  assert.ok([[0,1,2],[1,0,2],[2,0,1]].some(order=>run("hn19",order)));
  const resumed=restore(s);
  assert.ok(resumed.peakPrestige>=190000);
  assert.equal(new Set([...Object.values(resumed.formation.slots),...resumed.formation.reserves]).size,7);
  assert.equal(Object.keys(resumed.raidRecord).length,7);
  assert.equal(resumed.commandTrial,undefined);
});

test("smaller armies see a suggested route, training advice, and a way to set an unconfirmed formation",()=>{
  const s=prepareSouth();
  assert.equal(selectedRoute(s).recommended,3);
  const c=commandState(s);
  ready(commandChoice(s,c,"war-route","hn19"));
  const draw=()=>render(s,{mode:"play",screen:"command",cmd:c});
  assert.match(draw(),/建议 4 将出战/);
  assert.match(draw(),/密围阵升至 5 级/);
  ready(place(s,"zhangliang",8));
  assert.equal(s.formation.armed,false);
  ready(commandChoice(s,c,"war-tab","array"));
  assert.match(draw(),/确认当前阵型/);
  ready(commandChoice(s,c,"war-arm"));assert.ok(s.formation.armed);
  assert.match(draw(),/查看首轮推演/);
});
