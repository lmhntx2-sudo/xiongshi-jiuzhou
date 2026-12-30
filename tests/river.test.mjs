import test from "node:test";
import assert from "node:assert/strict";
import {prepareRiver} from "./fixtures/campaign.mjs";
import {setSail, riverReady, riverFoes, riverOrder, riverRest, riverSlack} from "../js/river.js";
import {nextSites, validRiver, fleetCount, riverWind, campaignStars, RIVER_SITES} from "../js/river-chart.js";
import {createGame, revive, dismissResult} from "../js/state.js";
import {applyPlayback} from "../js/ui.js";
import {replayLines} from "../js/signatures.js";
import {laurels} from "../js/achievements.js";

const checkpoint=prepareRiver();
const ready=()=>structuredClone(checkpoint);
function go(s,id,plan){
  const result=riverOrder(s,id,plan);
  assert.ok(result.ok,id+" "+result.error);
  assert.ok(validRiver(s));
  if(s.result){
    const snapshot=s.reports[0].snapshot;
    assert.equal(snapshot.stage,"chibi");
    assert.equal(snapshot.replay,true);
    const end=applyPlayback(snapshot,snapshot.events.length);
    for(const u of end.left)assert.equal(u.hp,s.river.run.army.find(t=>t.uid===u.uid).hp);
    if(s.result.win)assert.ok(end.right.every(u=>u.hp===0));
    const first=snapshot.events[0];
    if(first.turn===0)assert.equal(replayLines([first])[0],first.text);
    dismissResult(s);
  }
}

// A fixed, human-visible policy. No peeking at simulated combat or retrying
// random seeds. Three forks and two event choices produce 32 itineraries.
function navigate(s,mask,mode="story",blunt=false){
  assert.ok(setSail(s,mode).ok);
  const a=s.river.run;
  while(a.status==="active"){
    const choices=nextSites(a),i=a.path.length;
    const id=choices.length===1?choices[0]:choices[(mask>>(i/2-1))&1];
    const pct=fleetCount(a).pct,wind=riverWind(a).id;
    if(a.food&&riverSlack(a)>0&&(!pct||!blunt&&pct<68&&i!==3&&i!==5))assert.ok(riverRest(s,"heal").ok);
    else if(id==="bend")go(s,id,mask&8?"rest":"arrows");
    else if(id==="haven")go(s,id,mask&16?"supplies":"wind");
    else if(!blunt&&a.fire>=9-i&&i>=6&&wind!=="east"&&riverSlack(a)>0)assert.ok(riverRest(s,"wait").ok);
    else go(s,id,blunt?"charge":a.fire&&(wind==="east"&&i>1||i===8)?"fire":"guard");
  }
  return campaignStars(a);
}

test("Sailing requires both southern victories, and never grants free veteran access",()=>{
  const start=createGame();
  assert.equal(riverReady(start),false);
  assert.equal(setSail(start).ok,false);
  const s=ready(),initial=structuredClone(s);
  assert.equal(setSail(s,"veteran").ok,false);
  assert.deepEqual(s,initial);
  assert.ok(setSail(s).ok);
  const before=structuredClone(s);
  for(const [id,plan] of [["flag","fire"],["watch","wind"],["__proto__","charge"]])assert.equal(riverOrder(s,id,plan).ok,false);
  assert.equal(riverRest(s,"heal").ok,false);
  assert.equal(setSail(s).ok,false);
  assert.deepEqual(s,before);
  go(s,"watch","guard");
  const restored=revive(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.river,s.river);
  for(const [id,plan] of [["stores","charge"],["bend","arrows"],["locks","guard"]]){
    go(s,id,plan);go(restored,id,plan);
    assert.deepEqual(restored.river,s.river);
  }
  restored.river.run.path[1]="flag";
  assert.throws(()=>revive(restored),{code:"reset"});
});

test("Forks change real opposing units, fire damage, and event resources",()=>{
  const s=ready();
  setSail(s);
  const a=s.river.run;
  assert.equal(riverWind(a).id,"mist");
  go(s,"watch","guard");go(s,"stores","charge");go(s,"bend","arrows");go(s,"locks","guard");
  assert.equal(a.food,3);
  go(s,"haven","wind");
  assert.equal(a.fire,2);
  assert.equal(riverWind(a).name,"东风");
  assert.equal(riverWind(a,2).name,"东风");
  const before=riverFoes(a,"flag");
  go(s,"drums","fire");
  const snap=s.reports[0].snapshot;
  const impact=applyPlayback(snap,snap.right.length);
  assert.ok(impact.shown.every(e=>e.turn===0&&e.skill==="火烧连舟"));
  for(const u of impact.right)assert.equal(u.hp,u.maxHp-Math.floor(u.maxHp*55/100));
  const after=riverFoes(a,"flag");
  assert.ok(before.some(u=>u.id==="hn_drum"));
  assert.ok(!after.some(u=>u.id==="hn_drum"));
  assert.equal(riverOrder(s,"shore","charge").ok,false);
  go(s,"vanguard","fire");assert.ok(riverRest(s,"heal").ok);
  assert.equal(riverOrder(s,"flag","fire").ok,false);
  go(s,"flag","charge");
  assert.equal(campaignStars(a),3);
  assert.equal(laurels(s).find(t=>t.id==="land").earned,true);
  assert.ok(s.river.best.story);
  assert.ok(setSail(s,"veteran").ok);
});

test("All story routes are winnable with an earned trio. Reckless charges and veteran play have real risk",()=>{
  let blind=0,veteran=0,perfect=0;
  for(let i=0;i<32;i++){
    const s=ready();
    const score=navigate(s,i);
    assert.ok(score>0,"blocked route "+i);
    perfect+=Number(score===3);
    assert.deepEqual(s.generals,checkpoint.generals);
    assert.deepEqual(s.stats,checkpoint.stats);
    assert.equal(s.res.orders,checkpoint.res.orders);
    assert.ok(validRiver(s));
    veteran+=Number(navigate(s,i,"veteran")>0);
    blind+=Number(navigate(ready(),i,"story",true)>0);
  }
  assert.ok(perfect>=6&&perfect<32);
  assert.ok(veteran>=5&&veteran<28);
  assert.ok(blind<29);
});

test("Repeats pay only for improvements and newly charted branches",()=>{
  const s=ready();
  navigate(s,0);
  const first=s.tavern.tickets,soul=s.res.soul;
  assert.equal(s.river.best.story.visited.length,9);
  assert.equal(riverOrder(s,"flag","charge").ok,false);
  navigate(s,0);
  assert.equal(s.tavern.tickets,first);
  assert.equal(s.res.soul,soul);
  navigate(s,7);
  assert.equal(s.river.best.story.visited.length,Object.keys(RIVER_SITES).length);
  assert.equal(s.tavern.tickets,first+2);
  assert.ok(laurels(s).find(t=>t.id==="water").earned);
  navigate(s,7);
  assert.equal(s.tavern.tickets,first+2);
  assert.equal(s.river.best.story.wins,4);
  assert.ok(validRiver(revive(JSON.parse(JSON.stringify(s)))));
});

test("Weather waits stay bounded and survivors below one percent remain loadable",()=>{
  const s=ready();
  setSail(s);
  const a=s.river.run;
  for(let i=0;i<6;i++)assert.ok(riverRest(s,"wait").ok);
  assert.equal(riverRest(s,"wait").ok,false);
  assert.equal(riverSlack(a),0);
  for(const u of a.army)u.hp=0;
  a.army[0].hp=1;
  assert.equal(fleetCount(a).pct,1);
  assert.ok(revive(structuredClone(s)));
  go(s,"watch","charge");
  assert.equal(a.status,"lost");
  assert.ok(validRiver(s));
  assert.ok(setSail(s).ok);
});
