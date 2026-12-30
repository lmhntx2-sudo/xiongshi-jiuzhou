import test from "node:test";
import assert from "node:assert/strict";
import { newRealm, transact } from "../js/alliance.js";
import { offerArmy, acceptArmy } from "../js/alliance-field.js";
import { warAt } from "../js/alliance-world.js";
import { commandSample } from "../js/legion.js";
import { squad } from "../js/state.js";
import { commandChoice,commandState } from "../js/command.js";
import { prepareSouth } from "./fixtures/campaign.mjs";
import { THEATRES,fieldHP } from "../js/march-maps.js";
import { readSector } from "../js/fieldcraft.js";
import { CHAPTERS } from "../js/data.js";
import { scoutOpening } from "../js/state.js";

const sample=commandSample(prepareSouth()), roster=offerArmy(sample);
const alternative=structuredClone(sample);
commandChoice(alternative,commandState(alternative,"array"),"war-template","1");
const second=offerArmy(alternative);
const A="1".repeat(48),B="2".repeat(48),C="3".repeat(48);
function fixture(){
  let w=newRealm("test"),at=Date.UTC(2026,11,29,16,0,0);
  function invoke(token,kind="poll",arg={}){
    const player=w.people[w.keys[token]];
    return transact(w,token,{kind,seq:(player?.seq||0)+1,room:player?.room,...arg},at);
  }
  function use(token,kind,arg){
    const r=invoke(token,kind,arg);assert.equal(r.error||"","",kind+": "+r.error);return r.data;
  }
  const a=use(A,"register",{name:"北路",army:roster}).me.id;
  const b=use(B,"register",{name:"江东",army:second}).me.id;
  return {a,b,use,invoke,read:()=>w,clock:()=>at,wait:n=>{at+=n*1000;},restart:()=>{w=JSON.parse(JSON.stringify(w))}};
}
test("Marshalling transfers the equipped line without the rest of the player's save",()=>{
  const from=squad(sample).units, to=acceptArmy(roster).units;
  assert.deepEqual(to.map(u=>u.id),from.map(u=>u.id));
  for(const [i,u] of to.entries())for(const k of ["hp","pos","gear","lead","troop","form","tech","outgoing","skill"])assert.deepEqual(u[k],from[i][k]);
  assert.equal(Object.hasOwn(roster,"lord"),false);
  assert.throws(()=>acceptArmy({...roster,units:[roster.units[0],roster.units[0]]}));
  assert.throws(()=>acceptArmy({...roster,form:"constructor"}));
});
test("No launch before readiness, independent orders, private prizes and no replay credit",()=>{
  const {use,invoke,a,b,read,wait,restart}=fixture();
  const room=use(A,"create",{map:"puyang",seat:0,speed:1}).room.id;
  assert.match(invoke(B,"join",{room,seat:0}).error,/空位/);
  use(B,"join",{room,seat:1});use(A,"ready",{ready:true});
  assert.match(invoke(A,"start").error,/全员/);use(B,"ready",{ready:true});
  assert.match(invoke(B,"start").error,/主帅/);
  const launched=use(A,"start");
  assert.equal(launched.me.orders,11);
  assert.deepEqual(launched.room.field.teams.map(t=>t.units.map(u=>u.id)),[roster,second].map(r=>r.units.map(u=>u.id)));
  assert.equal(JSON.stringify(launched).includes(A),false);
  assert.match(invoke(A,"order",{order:"move",to:"1.8"}).error,/相邻/);
  assert.match(invoke(B,"order",{order:"move",to:"1.1",seat:0}).error,/相邻/);
  assert.ok(invoke(A,"sync",{army:second}).error);
  const advance=(who,key,plan="counter")=>use(who,"order",{order:"move",to:key,plan});
  advance(A,"1.1");
  assert.ok(invoke(A,"order",{order:"refit"}).error);
  wait(6);advance(B,"2.1");wait(24);
  const t=use(A).room.field.teams;
  assert.equal(t[0].steps,1);assert.equal(t[1].steps,0);
  assert.ok(t[1].task.end>30);wait(6);
  restart();
  const m=THEATRES.puyang;
  for(let i=0;i<400;i++){
    const a=use(A).room.field;if(a.status!=="active")break;
    for(const x of a.teams){
      const to=m.lanes[x.i][m.lanes[x.i].indexOf(x.loc)+1];
      if(!x.task&&to&&!x.awaitingReserve&&fieldHP(x))advance(x.i?B:A,to);
    }
    wait(1);
  }
  const red=use(A),blue=use(B);
  assert.equal(red.room.state,"won");
  for(const r of [red,blue]){
    assert.ok(r.me.bank.silver>0&&r.me.bank.tokens>0);
    assert.equal(r.me.clears.puyang.wins,1);
    assert.ok(r.me.reports.length);
    assert.deepEqual(r.room.reward,r.me.bank);
  }
  assert.ok(invoke(B,"replay",{key:blue.me.reports[0].key}).replay.events.length);
  restart();wait(100);
  assert.equal(use(A).me.clears.puyang.wins,1);
  assert.equal(use(B).me.clears.puyang.wins,1);
  use(B,"leave");use(A,"leave");
  assert.deepEqual(read().rooms,{});
  assert.equal(read().people[b].orders,11+Math.floor(red.room.field.time/300)+((red.room.field.time%300)+100>=300?1:0));
  assert.equal(red.me.id,a);
});
test("A held sector can be resupplied independently, and a stale command cannot spend twice",()=>{
  const {use,invoke,wait}=fixture();
  use(A,"create",{map:"puyang",seat:0,speed:1});use(A,"ready",{ready:true});use(A,"start");
  let r=use(A,"order",{order:"move",to:"1.1"});
  assert.match(invoke(A,"order",{order:"move",to:"1.1",seq:r.me.seq}).error,/军令/);
  wait(30);
  let t=use(A).room.field.teams[0];
  if(fieldHP(t)===t.units.reduce((n,u)=>n+u.maxHp,0)){
    use(A,"order",{order:"move",to:"1.2"});wait(10);use(A,"order",{order:"move",to:"1.3"});wait(30);
  }
  t=use(A).room.field.teams[0];const hp=fieldHP(t);
  const rest=use(A,"order",{order:"refit"}).room.field;
  assert.equal(rest.teams[0].refitAt,rest.time+22);
  assert.ok(invoke(A,"order",{order:"move",to:"1.2"}).error);
  wait(21);assert.equal(fieldHP(use(A).room.field.teams[0]),hp);
  wait(1);assert.ok(fieldHP(use(A).room.field.teams[0])>hp);
  assert.match(invoke(A,"order",{order:"refit"}).error,/粮车/);
  wait(600);const r2=use(A);assert.equal(r2.room.state,"lost");assert.deepEqual(r2.me.bank,{});
});
test("Military membership, deployments, mine yields, co-op credit and timed PvP survive a restart",()=>{
  const {use,invoke,read,wait,clock,restart,a,b}=fixture();
  const g=use(A,"found",{name:"雁门"}).people[a].guild;
  use(B,"apply",{guild:g});
  assert.ok(invoke(B,"approve",{who:b}).error);
  use(A,"approve",{who:b});use(A,"promote",{who:b});
  use(B,"notice",{line:"集中攻取西凉"});
  const c=use(C,"register",{name:"南军",army:roster}).me.id;
  assert.deepEqual(use(C).guilds[g].messages,[]);
  use(C,"found",{name:"江城"});
  const site="liang";
  use(B,"mission",{site});use(A,"assault",{site});assert.equal(use(B).towns[site].progress[g],50);
  assert.ok(invoke(A,"assault",{site}).error);
  use(B,"assault",{site});
  assert.equal(use(A).towns[site].owner,g);
  use(A,"guard",{site});
  assert.equal(use(B).towns[site].guard,a);wait(62);use(B,"guard",{site});
  assert.equal(use(A).me.stock.silver,180);use(A,"harvest");assert.ok(invoke(A,"harvest").error);
  assert.ok(invoke(C,"assault",{site}).error);
  const war=use(C,"declare",{site,delay:1}).wars[0];
  assert.equal(war.at,clock()+60000);
  use(A,"enlist",{id:war.id});use(B,"enlist",{id:war.id});
  assert.ok(invoke(B,"enlist",{id:war.id}).error);
  wait(59);restart();assert.equal(use(B).wars.length,1);
  wait(1);const result=use(A);
  assert.equal(result.wars.length,0);assert.equal(result.history.length,1);
  assert.equal(result.history[0].rounds[0].a,c);
  assert.equal(result.history[0].rounds[0].b,a);
  assert.equal(result.towns[site].owner,result.history[0].win?result.people[c].guild:g);
  assert.ok(result.me.reports[0].title.includes("会战"));
  assert.ok(use(C).me.bank.merit>0);
  assert.ok(use(A).me.bank.soul>0);
  restart();wait(125);assert.equal(use(A).history.length,1);
  assert.equal(Object.keys(read().guilds).length,2);
  assert.equal(new Date(warAt(clock(),"evening")).getUTCHours(),13);
});
test("Scouts change the actual opposition and the same formation cannot counter every front",()=>{
  const s=prepareSouth("wei",16);
  let contested=0;
  for(const n of [...CHAPTERS.hanzhong,...CHAPTERS.huainan]){
    const x=scoutOpening(s,n,{1:"zhangjiao",2:"zhaolin",3:"zhangliang"});
    const y=scoutOpening(s,n,{1:"zhangjiao",2:"zhaolin",5:"zhangliang"});
    const f=readSector(n.id,x.left);
    if(!f)continue;
    contested++;
    if(f.type==="breach"){
      assert.ok(!f.struck&&readSector(n.id,y.left).struck);
      assert.ok(y.right[0].outgoing<x.right[0].outgoing);
    }
  }
  assert.equal(contested,18);
});
test("A captured city, a relief detachment and joint play finish a guild mission once",()=>{
  const {use,invoke,a,b,wait,restart}=fixture();
  const guild=use(A,"found",{name:"江北"}).people[a].guild;
  use(B,"apply",{guild});use(A,"approve",{who:b});
  const site="ye";
  assert.ok(invoke(A,"disband").error);
  assert.ok(invoke(B,"mission",{site}).error);
  use(A,"mission",{site});
  use(A,"assault",{site});use(B,"assault",{site});
  const held=use(A,"guard",{site});assert.equal(held.towns[site].owner,guild);
  assert.equal(held.guilds[guild].mission.work,75);
  assert.ok(invoke(A,"guard",{site}).error);
  const room=use(A,"create",{map:"puyang",speed:1,seat:0}).room.id;
  use(B,"join",{room,seat:1});use(A,"ready",{ready:true});use(B,"ready",{ready:true});use(A,"start");
  use(A,"order",{order:"move",to:"1.1"});
  const assisted=use(B,"order",{order:"aid",to:"1.1"});
  assert.equal(assisted.room.field.teams[0].task.aidBy,1);
  assert.ok(invoke(B,"order",{order:"aid",to:"1.1"}).error);
  for(let j=0;j<=360;j+=2){
    const r=use(A).room;
    if(r.state!=="active")break;
    for(const t of r.field.teams){
      const lane=THEATRES.puyang.lanes[t.i],to=lane[lane.indexOf(t.loc)+1];
      if(!t.task&&to)use(t.i?B:A,"order",{order:"move",to,plan:"counter"});
    }
    wait(2);
  }
  const won=use(A);assert.equal(won.room.state,"won");
  assert.ok(won.guilds[guild].mission.done);
  for(const who of [A,B]){
    const d=use(who);
    assert.equal(d.me.bank.silver,d.room.reward.silver+500);
    assert.equal(d.me.bank.soul,d.room.reward.soul+10);
    assert.ok(d.me.stock.merit>=12);
  }
  const bank=won.me.bank;restart();wait(600);assert.deepEqual(use(A).me.bank,bank);
  use(A,"leave");use(B,"leave");
  assert.ok(invoke(A,"mission",{site}).error);
  use(B,"leaveGuild");
  assert.ok(use(B).me.bank.merit>won.me.bank.merit);
  const end=use(A,"disband");
  assert.equal(end.towns[site].owner,null);assert.equal(end.towns[site].guard,null);
  assert.equal(end.guilds[guild],undefined);
  use(A,"apply",{guild:use(B,"found",{name:"江南"}).people[b].guild});
});
test("A declaration locks the guild until settlement, and a withdrawn column yields no loot",()=>{
  const {use,invoke,wait,restart}=fixture();
  use(A,"found",{name:"先锋"});use(A,"declare",{site:"jiang",delay:1});
  assert.ok(invoke(A,"disband").error);
  wait(60);restart();assert.equal(use(A).history.length,1);
  use(A,"disband");
  const room=use(A,"create",{map:"puyang",speed:1,seat:0}).room.id;
  use(B,"join",{room,seat:1});use(A,"ready",{ready:true});use(B,"ready",{ready:true});use(A,"start");
  use(B,"order",{order:"move",to:"2.1"});wait(30);use(B,"leave");
  assert.equal(use(A).room.field.teams[1].owner,null);
  assert.equal(use(A).room.field.teams[1].auto,true);
  for(let j=0;j<360;j+=2){
    const r=use(A).room;
    if(r.state!=="active")break;
    const t=r.field.teams[0],lane=THEATRES.puyang.lanes[0],next=lane[lane.indexOf(t.loc)+1];
    if(next&&!t.task)use(A,"order",{order:"move",to:next,plan:"counter"});
    wait(2);
  }
  assert.equal(use(A).room.state,"won");
  assert.equal(use(B).room,null);assert.deepEqual(use(B).me.bank,{});
});
