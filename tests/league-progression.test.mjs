import test from "node:test";
import assert from "node:assert/strict";
import { newRealm, transact } from "../js/alliance.js";
import { offerArmy } from "../js/alliance-field.js";
import { seals, formationAt } from "../js/march-tactics.js";
import { commandSample } from "../js/legion.js";
import { play } from "./fixtures/campaign.mjs";
import { simulate } from "../js/battle.js";
import { commandChoice,commandState } from "../js/command.js";
import { prepareSouth } from "./fixtures/campaign.mjs";
import { THEATRES,fieldHP } from "../js/march-maps.js";
import { readSector } from "../js/fieldcraft.js";
import { CHAPTERS } from "../js/data.js";
import { scoutOpening } from "../js/state.js";


const sample=commandSample(prepareSouth());
const armies=[0,1,2].map(i=>{
  const p=structuredClone(sample);
  if(i)commandChoice(p,commandState(p,"array"),"war-template",String(i));
  return offerArmy(p);
});
for(const [map,m] of Object.entries(THEATRES)){
 const seatCount=m.roots.length;
 test(map+": "+seatCount+" independent commanders issue legal commands and each receive a prize",()=>{

 const w=newRealm("test");let at=1798560000000;
 const stamps=[];
 function send(i,kind,args={}){
   const pass=(i+1).toString().repeat(48),p=w.people[w.keys[pass]];
   const out=transact(w,pass,{kind,room:p?.room,seq:(p?.seq||0)+1,...args},at);
   if(out.error)throw Error(i+" "+kind+" "+out.error);
   return out.data;
 }
 const ppl=Array.from({length:seatCount},(_,i)=>send(i,"register",{name:"路"+i,army:armies[i%3]}).me.id);
 let room=send(0,"create",{map,speed:1,seat:0}).room.id;
 for(let i=1;i<seatCount;i++)send(i,"join",{room,seat:i});
 for(let i=0;i<seatCount;i++)send(i,"ready",{ready:true});
 send(0,"start");
 for(let j=0;j<=m.limit;j+=2){
   if(j===100)stamps.push(w.rooms[room].battle.operation.time);
   const r=send(0,"poll").room;
   if(r.state!=="active")break;
   for(let i=0;i<seatCount;i++){
     const a=w.rooms[room].battle.operation,t=a.teams[i];if(t.task||t.refitAt||t.rallyAt)continue;
     if(t.awaitingReserve&&a.reserves){send(i,"order",{order:"recover",plan:"reform"});continue;}
     if(!fieldHP(t))continue;
     const lane=m.lanes[i],next=lane[lane.indexOf(t.loc)+1];if(!next||a.teams.some(x=>x!==t&&fieldHP(x)&&(x.loc===next||x.task?.to===next)))continue;
     const n=m.nodes[next];
     {
       const type=n.enemy&&!a.taken[next]?(t.bag.swift?"swift":n.chief?"rally":""):"gallop";
       if(t.bag[type]&&t.until<=a.time)send(i,"order",{order:"supply",to:type});
     }
     send(i,"order",{order:"move",to:next,plan:seals(a)>0&&formationAt(n)?"raid":"counter"});
   }
   at+=2000;
 }
 const x=send(0,"poll").room;

 assert.ok(stamps[0]>=90);
 assert.equal(x.state,"won");
 assert.equal(Object.keys(w.rooms[room].rewards).length,seatCount);
 assert.equal(x.field.teams.length,seatCount);
 for(const [i,t] of x.field.teams.entries()){
   assert.equal(t.owner,ppl[i]);assert.ok(t.steps>0);assert.equal(t.auto,false);
   assert.deepEqual(t.units.map(u=>u.id),armies[i%3].units.map(u=>u.id));
   const d=send(i,"poll");
   assert.equal(d.me.clears[map].wins,1);
   assert.ok(d.me.reports.length>0);
   assert.deepEqual(d.me.bank,d.room.reward);
 }
 });
}

test("Repositioning at level 16 wins the gates that stop a fixed lineup across matching combat seeds",()=>{
  const s=prepareSouth("wei",16);play(s).act("place","zhangliang",3);play(s).act("arm");
  const base={1:"zhangjiao",2:"zhaolin",3:"zhangliang"};
  const layouts={breach:{1:"zhangjiao",2:"zhaolin",5:"zhangliang"},flanks:{1:"zhangjiao",3:"zhangliang",5:"zhaolin"}};
  let fixed=0,adjusted=0,encounters=0;
  const trials=40;
  for(const n of [...CHAPTERS.hanzhong,...CHAPTERS.huainan]){
    const a=scoutOpening(s,n,base),field=readSector(n.id,a.left);
    const b=layouts[field?.type]?scoutOpening(s,n,layouts[field.type]):a;
    const count=x=>Array.from({length:trials},(_,i)=>simulate(x.left,x.right,(i+1)*17397).winner==="attacker").filter(Boolean).length;
    const original=count(a),changed=b===a?original:count(b);
    fixed+=original;adjusted+=changed;encounters++;
    assert.ok(changed>=trials*.65,n.id+" not accessible after using scout");
  }
  assert.equal(encounters,38);
  assert.ok(fixed<trials*36,"blind play should struggle at multiple objectives");
  assert.ok(adjusted>fixed+trials*2,"successful redeployment must make a measurable difference");
});
