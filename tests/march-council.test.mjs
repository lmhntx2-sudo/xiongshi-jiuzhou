import test from "node:test";
import assert from "node:assert/strict";
import {prepareSouth} from "./fixtures/campaign.mjs";
import {commandSample} from "../js/legion.js";
import {revive} from "../js/state.js";
import {THEATRES,fieldHP,maxFieldHP,marchRating,marchScore} from "../js/march-maps.js";
import {startMarch,orderTeam,marchSeconds,leaveMarch,reliefRoute} from "../js/march.js";
import {validMarchFrame,validMarchSave} from "../js/march-save.js";
import {pairCode,parsePairCode} from "../js/march-peer.js";
import {marchControls,marchAction,guestOrder,saveMarchClock,stepMarch} from "../js/march-control.js";
import {inCouncil,councilDue,councilOptions,decisionKey,seals,formationAt,formationEffect,supportInReach} from "../js/march-tactics.js";
import {simulateOrders} from "../scripts/march-play.mjs";

const original=commandSample(prepareSouth());
const reload=s=>revive(JSON.parse(JSON.stringify(s)));
function enter(map="puyang",elite=false,training=true){
  const s=structuredClone(original),c=marchControls(s);
  c.map=map;c.elite=elite;c.auto=true;
  assert.ok(marchAction(s,c,"mx-start",training?"practice":"ranked").ok);
  return {s,c,a:s.operation};
}
function first(map="puyang",elite=false){
  const {s,c,a}=enter(map,elite);
  marchSeconds(s,600);
  const t=a.teams.find(x=>councilDue(a,x));
  assert.ok(t);assert.ok(validMarchSave(s));
  return {s,c,a,t};
}
const issue=(a,t,order)=>orderTeam(a,t.i,"strategy",decisionKey(t)+"|"+order);

test("Automatic movement never answers the council, even at 8× or after loading",()=>{
  for(const id of Object.keys(THEATRES))for(const elite of [false,true]){
    const {s,c,a}=first(id,elite);
    assert.ok(a.time<THEATRES[id].limit);assert.equal(a.status,"active");
    assert.equal(a.strategy.orders,0);assert.equal(a.strategy.spent,0);
    assert.equal(a.teams[0].bag.rally,1);
    c.speed=8;saveMarchClock(s,c);const snap=structuredClone(a);
    for(let k=0;k<5;k++){marchSeconds(s,900);assert.equal(stepMarch(s,c,500000*k),false);}
    assert.deepEqual(a,snap);
    const other=reload(s),view=marchControls(other);
    assert.ok(inCouncil(other.operation));assert.equal(view.speed,8);assert.equal(view.paused,false);
    assert.equal(stepMarch(other,view,9000),false);assert.deepEqual(other.operation,JSON.parse(JSON.stringify(snap)));
  }
});
test("The two bridge choices share one seal, retain independent timers and reject stale orders",()=>{
  const {s,c,a}=first();
  const [north,south]=a.teams;
  assert.ok(councilDue(a,north)&&councilDue(a,south));assert.equal(seals(a),1);
  const key=decisionKey(north)+"|raid";
  assert.ok(marchAction(s,c,"mx-strategy",key).save);
  assert.equal(seals(a),0);assert.equal(north.task.seconds,20);
  assert.equal(marchAction(s,c,"mx-strategy",key).save,undefined);
  assert.equal(issue(a,south,"raid").ok,false);assert.ok(inCouncil(a));
  assert.ok(validMarchSave(s));const stamp=a.time;
  assert.ok(issue(a,south,"counter").ok);
  assert.equal(south.task.boost,"rally");assert.equal(south.task.seconds,47);
  assert.equal(a.strategy.spent,1);assert.equal(a.strategy.orders,2);
  assert.ok(!inCouncil(a)&&validMarchSave(s));
  stepMarch(s,c,1000000);assert.equal(a.time,stamp);
  stepMarch(s,c,1001000);assert.equal(a.time,stamp+c.speed);
  const r=reload(s);simulateOrders(s);simulateOrders(r);
  assert.equal(JSON.stringify(r.operation),JSON.stringify(s.operation));
});
test("Real combat losses, time and seals change with the strategy. Support and flanking break the wall",()=>{
  const results={};
  for(const choice of ["press","raid","counter"]){
    const {s,a,t}=first("puyang",true);
    const other=a.teams[1];
    assert.ok(issue(a,t,choice).ok);assert.ok(issue(a,other,"counter").ok);
    const q=t.task,n=THEATRES[a.id].nodes[q.to],effect=formationEffect(a,n,q);
    assert.ok(formationAt(n));assert.equal(effect.armor<1,choice==="press");
    assert.equal(formationEffect(a,n,{...q,flank:10}).armor,1);
    assert.equal(formationEffect(a,n,{...q,aidBy:1}).armor,1);
    const cost=q.seconds;marchSeconds(s,cost,false);
    results[choice]=[cost,t.last.losses,a.strategy.spent];
  }
  assert.ok(results.press[1]>results.counter[1],JSON.stringify(results));
  assert.ok(results.counter[0]>results.press[0]&&results.press[0]>results.raid[0]);
  assert.equal(results.raid[2],1);assert.equal(results.counter[2],0);
});
test("Support requires connected roads, an unused flag and the correct player",()=>{
  const {s,a,c,t}=first("hulao");
  const distant=a.teams.find(v=>v!==t&&!supportInReach(a,v,t.task.to));
  const near=a.teams.find(v=>v!==t&&supportInReach(a,v,t.task.to));
  assert.ok(distant&&near);c.members=[t.i];
  assert.equal(orderTeam(a,distant.i,"aid",t.task.to).ok,false);assert.equal(distant.aidUsed,false);
  const payload=decisionKey(t)+"|press";
  assert.ok(marchAction(s,c,"mx-strategy",payload).error);
  assert.ok(guestOrder(s,c,distant.i,"strategy",payload).error);
  assert.ok(marchAction(s,c,"mx-cover",String(near.i),String(t.i)).save);
  assert.equal(t.task.aidBy,near.i);
  assert.ok(guestOrder(s,c,t.i,"strategy",payload).save);
  assert.equal(guestOrder(s,c,t.i,"strategy",payload).ok,false);
  assert.equal(a.strategy.orders,1);assert.ok(validMarchSave(s));
});
test("A battle banner can be changed before committing. Swift timing survives a save and cannot be applied twice",()=>{
  const {s,a,c}=first();
  const t=a.teams[1],token=decisionKey(t)+"|swift";
  assert.equal(t.bag.swift,1);assert.equal(t.task.seconds,30);
  assert.ok(marchAction(s,c,"mx-prepare",token).save);
  assert.equal(t.bag.swift,0);assert.equal(t.task.seconds,15);assert.equal(t.task.boost,"swift");
  assert.equal(marchAction(s,c,"mx-prepare",token).ok,false);
  const r=reload(s);const rt=r.operation.teams[1];
  assert.ok(issue(r.operation,rt,"counter").ok);assert.equal(rt.task.seconds,32);
  assert.ok(validMarchSave(r));assert.equal(seals(r.operation),1);
});
test("A deputy receives valid compact views and cannot load one as a full save",()=>{
  const {a}=first("wuchao");
  const frame={army:structuredClone(a),seat:1,others:[1],paused:false,speed:4};
  for(const t of frame.army.teams)t.units=t.units.map(({id,pos,hp,maxHp})=>({id,pos,hp,maxHp}));
  assert.ok(validMarchFrame(frame));assert.equal(validMarchSave({operation:frame.army}),false);
  for(const change of [d=>d.seat=0,d=>d.others=[],d=>d.army.time=-4,d=>d.speed=100,d=>d.army.teams[0].loc="absent",
      d=>d.army.teams[1].units[0].id="unknown",d=>d.army.teams[1].bag.bonus=99]){
    const bad=structuredClone(frame);change(bad);assert.equal(validMarchFrame(bad),false);
  }
});
test("Invitation and answer are distinct and accept a single data channel only",()=>{
  const sdp=["v=0","m=application 9 UDP/DTLS/SCTP webrtc-datachannel","a=fingerprint:test",
    "a=candidate:1 1 udp 1 example.local 1234 typ host generation 0",""].join("\r\n");
  const code=pairCode({type:"offer",sdp});
  assert.equal(parsePairCode(code,"offer").sdp,sdp);
  assert.throws(()=>parsePairCode(code,"answer"));
  assert.throws(()=>parsePairCode("incorrect","offer"));
  assert.throws(()=>parsePairCode(pairCode({type:"answer",sdp:sdp+"m=audio 0 RTP"}),"answer"));
});
test("Two simultaneous routs cannot spend the final reserve twice. Recovery is safe across saves",()=>{
  const {s,a}=enter("puyang",true);
  for(const t of a.teams)for(const u of t.units){u.hp=1;u.outgoing=0;}
  marchSeconds(s,500);assert.equal(a.reserves,1);assert.ok(a.teams.every(t=>t.awaitingReserve));
  assert.ok(validMarchSave(s));assert.ok(issue(a,a.teams[1],"rapid").ok);
  assert.equal(a.reserves,0);assert.equal(seals(a),0);assert.equal(a.teams[1].rallyAt,42);
  assert.ok(!inCouncil(a));const r=reload(s);
  marchSeconds(r,12,false);const army=r.operation.teams[1];
  assert.ok(army.units.every(u=>u.hp===Math.ceil(.85*u.maxHp)));assert.ok(!army.rapid);
  assert.equal(fieldHP(r.operation.teams[0]),0);assert.ok(validMarchSave(r));
});
test("A routed column can stand down. Relief is marked but stays put until the player confirms",()=>{
  const {s,c,a}=enter();
  for(const u of a.teams[0].units){u.hp=1;u.outgoing=0;}
  marchSeconds(s,30);assert.equal(a.teams[0].awaitingReserve,true);
  assert.ok(issue(a,a.teams[0],"retire").ok);assert.equal(a.reserves,2);
  c.speed=8;
  for(let k=1;k<50&&!c.regroup;k++){
    stepMarch(s,c,k*1500);
    for(const t of a.teams)if(councilDue(a,t))assert.ok(issue(a,t,t.awaitingReserve?"reform":"counter").ok);
  }
  assert.ok(c.regroup&&c.paused&&c.waiting);assert.equal(c.focus,1);
  assert.equal(c.pick,reliefRoute(a).key);assert.equal(a.teams[1].task,null);
  assert.ok(marchScore(a).remain.length>0);saveMarchClock(s,c);
  const r=reload(s),view=marchControls(r);
  assert.equal(view.pick,c.pick);assert.equal(view.focus,c.focus);
  assert.ok(marchAction(r,view,"mx-go",view.pick).save);
  assert.ok(!view.paused&&!view.regroup&&r.operation.teams[1].task);
});
test("No forged strategy, excessive order delay, reserve claim or free seal survives validation",()=>{
  const {s}=first();
  for(const mutate of [a=>a.strategy.spent=-1,a=>a.strategy.initial+=1,a=>a.strategy.spent=3,
      a=>delete a.teams[0].task.plan,a=>a.teams[0].task.plan="free",a=>a.teams[0].awaitingReserve=true,
      a=>{a.teams[0].task.end++;a.teams[0].task.seconds++;}]){
    const b=structuredClone(s);mutate(b.operation);assert.equal(validMarchSave(b),false);
  }
});
test("At 8× an idle frontline pauses at the exact last arrival, not the end of a long frame",()=>{
  const {s,c,a}=enter();
  const [north,south]=a.teams;
  for(const n of THEATRES.puyang.enemies)if(n.lane===0&&n.key!=="1.1")a.taken[n.key]=true;
  for(const u of south.units)u.hp=0;
  south.task=null;south.goal=null;
  c.speed=8;stepMarch(s,c,1);stepMarch(s,c,2001);stepMarch(s,c,4001);
  assert.equal(north.loc,"1.1");assert.equal(a.time,30);assert.ok(c.paused&&c.regroup);
  assert.ok(c.pick&&THEATRES.puyang.nodes[c.pick].lane===1);
  assert.ok(marchAction(s,c,"mx-go",c.pick).save);assert.equal(c.paused,false);
});
test("A manually led army pauses as soon as its reinforcements return",()=>{
  const s=structuredClone(original),c=marchControls(s);
  c.speed=8;assert.ok(marchAction(s,c,"mx-start","practice").ok);
  const a=s.operation,main=a.teams[a.seat];
  for(const u of main.units){u.hp=1;u.outgoing=0;}
  stepMarch(s,c,10);stepMarch(s,c,2010);stepMarch(s,c,4010);
  assert.ok(main.awaitingReserve);
  assert.ok(marchAction(s,c,"mx-strategy",decisionKey(main)+"|rapid").ok);
  stepMarch(s,c,5000);stepMarch(s,c,7000);
  assert.ok(c.waiting&&c.paused);assert.equal(a.time,42);
  assert.ok(marchAction(s,c,"mx-go","1.1").save);assert.equal(c.paused,false);
});
test("Hulao five-minute boundary and ten-token award are inclusive in both difficulties",()=>{
  for(const elite of [false,true])for(const time of [223,300,301,345,346]){
    const {s,a}=enter("hulao",elite,false),m=THEATRES.hulao;
    // Isolate the last uncontested 30-second battle at the exact boundary.
    for(const t of a.teams){t.auto=false;t.task=null;t.goal=null;}
    for(const n of m.enemies)if(n.key!=="2.1")a.taken[n.key]=true;
    a.time=time-30;const before=s.res.tokens;
    assert.ok(orderTeam(a,1,"go","2.1").ok);marchSeconds(s,30,false);
    const expected=time<=300?3:time<=345?2:1;
    assert.equal(a.status,"won");assert.equal(a.stars,expected);
    assert.equal(marchRating(m,elite,time),expected);assert.equal(s.res.tokens-before,[0,4,8,10][expected]);
    assert.ok(validMarchSave(s));const r=reload(s);marchSeconds(r,300);
    assert.equal(s.res.tokens,r.res.tokens);assert.ok(leaveMarch(r).ok);
    assert.ok(startMarch(r,"hulao",true,0,true).ok);
    assert.equal(seals(r.operation),expected===3&&!elite?3:2);
  }
});
test("Old 3:43 records unlock the new tier without issuing a second payout. Old battles stay playable",()=>{
  const s=structuredClone(original);
  s.marchRecords={hulao:{wins:1,time:223,stars:2}};
  const current=reload(s);assert.equal(current.marchRecords.hulao.stars,3);assert.deepEqual(current.res,s.res);
  assert.ok(startMarch(current,"puyang",true).ok);const a=current.operation;
  a.v=1;delete a.strategy;assert.ok(orderTeam(a,0,"auto").ok);
  marchSeconds(current,71);const r=reload(current);marchSeconds(r,600);
  assert.equal(r.operation.status,"won");assert.equal(r.operation.v,1);leaveMarch(r);
  startMarch(r,"puyang",true);assert.equal(r.operation.v,2);
});
