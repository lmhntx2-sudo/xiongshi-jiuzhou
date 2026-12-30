import test from "node:test";
import assert from "node:assert/strict";
import {prepareSouth} from "./fixtures/campaign.mjs";
import {commandSample,raidLock,RAIDS} from "../js/legion.js";
import {revive} from "../js/state.js";
import {review} from "../js/chronicle.js";
import {THEATRE_LIST as fields,THEATRES as theatre,fieldHP,maxFieldHP,marchScore,marchDay,marchPrice,marchThresholds} from "../js/march-maps.js";
import {validMarchSave} from "../js/march-save.js";
import {marchControls,marchAction,guestOrder,canOrder,stepMarch,currentPlace,changeClock,saveMarchClock} from "../js/march-control.js";
import {renderMarch} from "../js/march-ui.js";
import {startMarch,marchSeconds,routeTo,orderTeam,useSupply,activePower,approach,leaveMarch,marchLoot,defenders,attackFactor} from "../js/march.js";
import { simulateOrders } from "../scripts/march-play.mjs";
import { decisionKey } from "../js/march-tactics.js";
const original=commandSample(prepareSouth());
const clone=x=>structuredClone(x);
const load=x=>revive(JSON.parse(JSON.stringify(x)));
function start(id="puyang",seat=0,elite=false,training=true){
  const s=clone(original);
  assert.ok(startMarch(s,id,training,seat,elite).ok);return s;
}
function auto(s){
  const a=s.operation;
  assert.ok(orderTeam(a,a.seat,"auto").ok);
  return a;
}
function play(s,seconds=780){simulateOrders(s,"lead",false,seconds);}
function pauseAll(a){for(const t of a.teams)assert.ok(orderTeam(a,t.i,"hold").ok);}
const paid=["silver","tokens","merit","soul"];
test("Roads are connected, reciprocal and playable from every starting column",()=>{
  assert.deepEqual(fields.map(f=>[f.roots.length,f.enemies.length]),[[2,10],[3,17],[6,32]]);
  for(const m of fields){
    for(const n of Object.values(m.nodes)){
      assert.ok(n.x>0&&n.x<1000&&n.y>0&&n.y<560);
      assert.equal(n.near.length,new Set(n.near).size);
      for(const key of n.near)assert.ok(m.nodes[key].near.includes(n.key));
    }
    for(const i of m.roots.keys()){
      const s=start(m.id,i),a=s.operation;
      assert.equal(a.teams.filter(t=>t.main).length,1);
      assert.equal(a.teams[i].main,true);
      assert.equal(marchScore(a).total,m.id==="wuchao"?3:m.enemies.length);
      for(const n of Object.values(m.nodes))assert.ok(routeTo(a,i,n.key,false),n.key);
      for(const elite of [true,false]){
        const [gold,silver]=marchThresholds(m,elite);
        assert.ok(0<gold&&gold<silver&&silver<m.limit);
      }
    }
  }
});
test("Wrong map, locked chapter, simultaneous raid or missing formation cannot charge an order",()=>{
  const s=clone(original),before=clone(s.res);
  for(const [id,seat] of [["__proto__",0],["hulao",6],["puyang",-1],["wuchao",1.1]])assert.equal(startMarch(s,id,false,seat).ok,false);
  delete s.commandTrial;delete s.cleared[theatre.hulao.gate];
  assert.match(startMarch(s,"hulao").error,/列侯/);
  s.commandTrial=true;s.raid={status:"active"};
  assert.match(startMarch(s,"puyang").error,/远征/);
  delete s.raid;s.formation.armed=false;
  assert.equal(startMarch(s,"wuchao").ok,false);
  assert.deepEqual(s.res,before);
  s.formation.armed=true;s.res.orders=0;
  assert.equal(startMarch(s,"puyang").ok,false);
  assert.ok(startMarch(s,"wuchao",true).ok);
  assert.match(raidLock(s,RAIDS[0]),/协同/);
  assert.equal(startMarch(s,"hulao",true).ok,false);
  assert.equal(s.operation.id,"wuchao");
});
test("Entering costs 1, 2, 3 orders, retreat cannot refund, in-game 05:00 resets price",()=>{
  const s=clone(original);s.abs=14400+299;
  for(let i=1;i<=3;i++){
    const n=s.res.orders;
    assert.equal(marchPrice(s),i);assert.ok(startMarch(s,"puyang").ok);
    assert.equal(s.res.orders,n-i);assert.equal(s.operation.price,i);
    assert.ok(leaveMarch(s).ok);assert.equal(s.res.orders,n-i);
    assert.equal(leaveMarch(s).ok,false);
  }
  const d=marchDay(s);s.abs++;assert.equal(marchDay(s),d+1);assert.equal(marchPrice(s),1);
  assert.equal(s.marchRecords,undefined);
});
test("Normal expeditions finish with every available starting lane, without overlapping armies",()=>{
  for(const m of fields)for(const i of m.roots.keys()){
    const s=start(m.id,i),a=auto(s);
    const g=clone(s.generals);
    for(let time=0;time<m.limit&&a.status==="active";time+=7){
      play(s,7);
      assert.ok(validMarchSave(s),m.id+" lane "+i+" @"+a.time);
    }
    assert.equal(a.status,"won",m.id+" lane "+i);
    assert.ok(a.stars>0&&a.time<=m.limit);
    assert.equal(marchScore(a).remain.length,0);
    assert.deepEqual(s.generals,g);
    assert.equal(a.earned.length,0);
    assert.deepEqual(s.res,original.res);
    assert.equal(s.marchRecords,undefined);
  }
});
test("Practice snapshots include the real turns of the last seven fights and are replayable without new prizes",()=>{
  const s=start("hulao"),a=auto(s);
  simulateOrders(s,"lead",true);
  assert.equal(a.status,"won");assert.ok(a.clashes>=32);
  assert.equal(s.reports.filter(r=>r.snapshot).length,7);
  assert.equal(s.reports[0].serial,a.lastReport);
  const before=clone(s);
  for(const r of s.reports.slice(0,7)){
    assert.ok(r.snapshot.march&&r.snapshot.left.length&&r.snapshot.right.length);
    assert.ok(review(r.snapshot).turns.length);
  }
  assert.deepEqual(s,before);assert.deepEqual(s.res,original.res);
  assert.equal(load(s).operation.lastReport,a.lastReport);
});

test("Only active missions count down. Both final displays show the elapsed time on a win or timeout",()=>{
  for(const win of [true,false]){
    const s=start(),a=s.operation,view={cmd:{field:marchControls(s)}};
    const render=()=>renderMarch(s,view,"");
    assert.match(render(),/class="mx-timer [^"]*"><b>6:00<\/b>/);
    if(win)auto(s);else pauseAll(a);
    play(s);
    const result=render(),elapsed=Math.floor(a.time/60)+":"+String(a.time%60).padStart(2,"0");
    assert.ok(result.includes('class="mx-timer "><b>'+elapsed+"</b>"));
    assert.ok(result.includes("演练　·　"+elapsed+"</small>"));
    assert.ok(result.includes(win?"通关用时":"战役用时"));
    assert.ok(!result.includes("策应"));
  }
});
test("First victory pays once only. Practice, reload, repeated ticks and withdrawal never duplicate loot",()=>{
  let s=clone(original);
  for(const [id,elite,first] of [["puyang",false,true],["puyang",false,false],["puyang",true,true],["wuchao",false,true],["hulao",false,true]]){
    const before=clone(s.res);
    assert.ok(startMarch(s,id,false,0,elite).ok);
    const a=auto(s);
    simulateOrders(s,"lead",true);
    assert.equal(a.status,"won");const prize=marchLoot(theatre[id],a.stars,a.chests,first,elite);
    for(const k of paid)assert.equal(s.res[k]-before[k],prize[k],k);
    const paidOut=clone(s.res);
    s=load(s);marchSeconds(s,1000);assert.deepEqual(s.res,paidOut);
    assert.ok(leaveMarch(s).ok);assert.deepEqual(s.res,paidOut);
  }
  assert.equal(s.marchRecords.puyang.wins,2);assert.equal(s.marchRecords["puyang-elite"].wins,1);
});
test("Enemy pressure, pickup timing, flanking and exclusive active boosts use the same rules as the route planner",()=>{
  const s=start(),a=s.operation,t=a.teams[0];pauseAll(a);
  assert.equal(approach(a,"1.0","1.1",t).seconds,30);
  assert.equal(approach(a,"1.1","1.2",t).seconds,10);
  assert.equal(approach(a,"s1","1.3",t).flank,10);
  assert.equal(approach(a,"1.4","1.3",t).flank,20);
  assert.equal(approach(a,"1.0","1.8",t),null);
  assert.equal(useSupply(a,0,"mend").ok,false);
  assert.ok(useSupply(a,0,"rally").ok);
  t.bag.swift=1;t.bag.gallop=1;
  assert.ok(useSupply(a,0,"swift").ok);
  assert.equal(activePower(a,t),"swift");assert.equal(routeTo(a,0,"1.2").cost,25);
  assert.ok(orderTeam(a,0,"go","1.2").ok);assert.equal(t.task.end,15);
  assert.ok(useSupply(a,0,"gallop").ok);assert.equal(t.task.end,15);
  play(s,15);
  assert.equal(t.task.end,20);assert.equal(t.bag.mend,1);
  play(s,5);assert.equal(t.loc,"1.2");assert.equal(t.bag.mend,2);
  t.units[0].hp=0;
  assert.ok(useSupply(a,0,"mend").ok);assert.equal(t.units[0].hp,Math.ceil(t.units[0].maxHp*.38));
  assert.equal(orderTeam(a,1,"go","1.2").ok,false);
  orderTeam(a,0,"go","1.1");play(s,5);orderTeam(a,0,"go","1.2");play(s,5);
  assert.equal(t.bag.mend,1);
  play(s,45);assert.equal(activePower(a,t),"");
});
test("Captured towers stop firing, defeat issues no prizes and a troop in motion reserves its destination",()=>{
  const s=start("wuchao",0,false,false),a=s.operation;pauseAll(a);
  const before=clone(s.res),t=a.teams[0],hp=maxFieldHP(t);
  play(s,68);assert.ok(fieldHP(t)<hp);assert.equal(a.volleyAt,68);
  for(const n of theatre.wuchao.enemies.filter(n=>n.tower))a.taken[n.key]=true;
  const hit=fieldHP(t);play(s,68);assert.equal(fieldHP(t),hit);
  assert.ok(orderTeam(a,0,"go","1.1").ok);
  assert.equal(orderTeam(a,1,"go","1.1").ok,false);
  play(s);assert.equal(a.status,"lost");assert.equal(a.time,theatre.wuchao.limit);
  assert.deepEqual(a.earned,[]);assert.deepEqual(before,s.res);
  assert.equal(s.marchRecords,undefined);
});
test("Reinforcements recover without overwriting an occupied position and wounded enemies retain prior damage",()=>{
  const s=start(),a=s.operation;pauseAll(a);
  const t=a.teams[0];
  for(const u of t.units){u.hp=1;u.outgoing=0;}
  assert.ok(orderTeam(a,0,"go","1.1").ok);play(s,30);
  assert.ok(t.awaitingReserve);assert.equal(a.reserves,2);
  assert.ok(orderTeam(a,0,"strategy",decisionKey(t)+"|reform").ok);
  assert.equal(t.losses,1);assert.equal(t.rallyAt,66);assert.equal(a.reserves,1);
  assert.ok(a.resistance["1.1"].some(Boolean));
  a.resistance["1.1"][0]=8;
  assert.equal(defenders(a,theatre.puyang.nodes["1.1"])[0].hp,8);
  assert.ok(validMarchSave(s));
  play(s,35);assert.equal(fieldHP(t),0);play(s,1);assert.ok(fieldHP(t)>0);
  assert.equal(t.rallyAt,undefined);assert.ok(t.units.every(u=>u.hp===Math.ceil(.65*u.maxHp)));
});
test("Saving while several roads are active preserves the exact next combat rolls",()=>{
  for(const m of fields){
    const s=start(m.id,0,true,false);auto(s);marchSeconds(s,79);
    const r=load(s),lastBeforeSave=s.battleNonce;simulateOrders(s,"lead",true);simulateOrders(r,"lead",true);
    // An absent optional field and an undefined field are identical on disk.
    // The reports below are newly computed and must match without normalization.
    assert.equal(JSON.stringify(r.operation),JSON.stringify(s.operation));assert.deepEqual(r.res,s.res);
    assert.equal(r.battleNonce,s.battleNonce);
    const newTurns=x=>x.reports.filter(row=>row.snapshot&&row.serial>lastBeforeSave).map(row=>row.snapshot.events);
    assert.ok(newTurns(s).length>0);
    assert.deepEqual(newTurns(r),newTurns(s));
    assert.deepEqual(r.reports[0].snapshot.events,s.reports[0].snapshot.events);
  }
});
test("Invalid roads, duplicated positions, fake campaign IDs and partial records reject damaged saves",()=>{
  assert.doesNotThrow(()=>load(original));
  const src=start("hulao");auto(src);play(src,1);
  for(const corrupt of [
    a=>a.id="constructor",a=>a.teams[1].loc=a.teams[0].loc,
    a=>a.teams[0].task.end=-1,a=>a.teams[0].units[0].hp=999999,
    a=>a.teams[0].goal="missing",a=>a.teams[0].bag=null,a=>a.taken["1.0"]=true,
    a=>a.teams[0].task.to="2.8",a=>a.seat=8,a=>a.stars=3,a=>a.status="won",a=>a.teams=[]
  ]){
    const s=clone(src);corrupt(s.operation);assert.equal(validMarchSave(s),false);
    assert.throws(()=>load(s),{code:"reset"});
  }
});
test("The manual clock stops at the ordered square. Pause, modal, speed and preselected auto-route are respected",()=>{
  const s=clone(original),c=marchControls(s);c.speed=8;
  assert.equal(currentPlace(s,c),"1.1");
  assert.ok(marchAction(s,c,"mx-start","practice").save);
  assert.equal(stepMarch(s,c,1000),false);assert.ok(stepMarch(s,c,3000));assert.equal(s.operation.time,16);
  stepMarch(s,c,5000);assert.equal(s.operation.time,30);assert.ok(c.paused&&c.waiting);
  assert.ok(marchAction(s,c,"mx-go","1.2").save);assert.ok(!c.paused);
  marchAction(s,c,"mx-log");assert.equal(stepMarch(s,c,7000),false);
  marchAction(s,c,"mx-close");stepMarch(s,c,7500);stepMarch(s,c,9500);
  assert.equal(s.operation.time,40);assert.equal(s.operation.teams[0].loc,"1.2");
  assert.equal(marchAction(s,c,"mx-back").exit,undefined);
  marchAction(s,c,"mx-leave");assert.ok(marchAction(s,c,"mx-back").exit);
  marchAction(s,c,"mx-node","s1");marchAction(s,c,"mx-mode");marchAction(s,c,"mx-start","practice");
  assert.ok(s.operation.teams[0].auto);assert.equal(s.operation.teams[0].goal,"s1");play(s,100);
  assert.equal(s.operation.chests,1);
});
test("Local deputies can only command their assigned lane and have no reward, simulation or clock authority",()=>{
  const s=start("wuchao"),a=s.operation,c=marchControls(s);
  c.members=[1];
  assert.equal(canOrder(c,1),false);
  marchAction(s,c,"mx-army","1");
  assert.ok(marchAction(s,c,"mx-auto").error);assert.ok(guestOrder(s,c,2,"go","2.1").error);
  assert.ok(guestOrder(s,c,1,"go","2.3").save);
  assert.equal(a.teams[1].goal,"2.3");
  const shadow={operation:clone(a)},g=marchControls(shadow);g.guest=1;g.focus=1;g.paused=false;
  const before=clone(shadow);
  assert.ok(marchAction(shadow,g,"mx-go","2.4").order);
  assert.equal(marchAction(shadow,g,"mx-back").exit,undefined);
  marchAction(shadow,g,"mx-clock");stepMarch(shadow,g,1000);stepMarch(shadow,g,2000);
  assert.equal(g.paused,false);assert.deepEqual(before,shadow);
});

test("A waiting column responds to its next order after reviewing combat, changing tabs or reloading",()=>{
  for(const interruption of ["replay","formation","reload","legacy"]){
    let s=clone(original),c=marchControls(s);
    marchAction(s,c,"mx-start","practice");
    marchAction(s,c,"mx-speed");
    assert.equal(c.speed,8);
    stepMarch(s,c,1000);stepMarch(s,c,3000);stepMarch(s,c,5000);
    assert.ok(c.paused&&c.waiting);
    if(interruption==="replay"){
      const out=marchAction(s,c,"mx-report",String(s.operation.lastReport));
      assert.ok(out.replay>=0);
    }else if(interruption==="formation")changeClock(c,true);
    else{
      if(interruption==="reload")saveMarchClock(s,c);
      s=load(s);c=marchControls(s);
    }
    assert.equal(c.speed,interruption==="legacy"?4:8);
    assert.ok(c.paused&&c.waiting,interruption);
    assert.equal(stepMarch(s,c,14000),false);
    assert.equal(s.operation.time,30);
    marchAction(s,c,"mx-go","1.2");
    assert.ok(!c.paused&&!c.waiting,interruption);
    stepMarch(s,c,15000);stepMarch(s,c,16250);
    assert.equal(s.operation.time,interruption==="legacy"?35:40);
  }
});

test("Explicit pauses remain in force across replays and saves, with no orders spent twice",()=>{
  let s=clone(original),c=marchControls(s);
  marchAction(s,c,"mx-start","ranked");
  marchAction(s,c,"mx-speed");marchAction(s,c,"mx-speed");
  assert.equal(c.speed,1);
  stepMarch(s,c,1000);stepMarch(s,c,3000);
  marchAction(s,c,"mx-clock");saveMarchClock(s,c);
  const before=s.res.orders;
  s=load(s);c=marchControls(s);
  assert.ok(c.paused&&!c.waiting);assert.equal(c.speed,1);
  marchAction(s,c,"mx-go","1.2");
  assert.equal(stepMarch(s,c,100000),false);assert.equal(s.operation.time,2);
  assert.equal(before,s.res.orders);
  assert.deepEqual(Object.keys(s.operation.clock).sort(),["speed","waiting"]);
  s.operation.clock.speed=0;assert.equal(validMarchSave(s),false);
  s.operation.clock={speed:8,waiting:"yes"};assert.equal(validMarchSave(s),false);
});

test("Scouting each enemy shows the actual defender HP without changing orders, rolls or prizes",()=>{
  for(const m of fields)for(const elite of [false,true]){
    const s=start(m.id,0,elite),a=s.operation,c=marchControls(s),before=clone(s);
    for(const n of m.enemies){
      c.pick=n.key;c.dialog="intel";
      const html=renderMarch(s,{cmd:{field:c}},"");
      const soldiers=defenders(a,n);
      for(const u of soldiers){
        assert.ok(html.includes(u.hp+" / "+u.maxHp+" 兵"),m.id+" "+n.key);
        assert.ok(html.includes(u.name+"　"+u.level+" 级"));
      }
    }
    assert.deepEqual(s,before);
  }
});

test("The selected army's fight takes priority at a simultaneous arrival",()=>{
  const s=start("puyang");auto(s);marchSeconds(s,30);
  const c=marchControls(s),a=s.operation;
  assert.notEqual(a.lastReport,a.teams[0].last.serial);
  const html=renderMarch(s,{cmd:{field:c}},"");
  assert.ok(html.includes('data-act="mx-report" data-arg="'+a.teams[0].last.serial+'"'));
  const replay=marchAction(s,c,"mx-report",String(a.teams[0].last.serial));
  assert.equal(s.reports[replay.replay].snapshot.title.includes("1路"),true);
  assert.ok(c.paused);
});

test("Post-command estimates respect a speed boost expiring before the next step",()=>{
  const s=start(),a=s.operation;pauseAll(a);
  const t=a.teams[0];
  t.boost="gallop";t.until=15;orderTeam(a,0,"go","1.1");
  assert.equal(t.task.end,30);assert.equal(routeTo(a,0,"1.2").cost,10);
  t.until=31;assert.equal(routeTo(a,0,"1.2").cost,5);
});

test("A support flag improves one specific attack, survives a save and never consumes the sender's march",()=>{
  const s=start("wuchao"),a=auto(s),c=marchControls(s);
  marchSeconds(s,5);c.members=[1];
  const sender=a.teams[1],recipient=a.teams[0],target=recipient.task.to;
  const base=attackFactor(recipient.task),before=clone(sender.task);
  assert.equal(orderTeam(a,0,"aid",target).ok,false);
  assert.equal(orderTeam(a,0,"aid","missing").ok,false);
  assert.ok(guestOrder(s,c,1,"aid",target).save);
  assert.equal(attackFactor(recipient.task),base+.20);
  assert.deepEqual(sender.task,before);
  assert.equal(orderTeam(a,2,"aid",target).ok,false);
  assert.equal(orderTeam(a,1,"aid",a.teams[2].task.to).ok,false);
  assert.equal(a.teams[2].aidUsed,false);
  const r=load(s);assert.equal(r.operation.teams[0].task.aidBy,1);
  const fake=clone(s);fake.operation.teams[0].task.aidBy=0;assert.equal(validMarchSave(fake),false);
  marchSeconds(r,25);
  assert.equal(r.operation.teams[0].last.aidBy,1);assert.equal(r.operation.teams[0].task?.aidBy,undefined);
  assert.equal(r.operation.teams[1].aidUsed,true);
  assert.ok(r.operation.log.some(row=>row.text.includes("2路助战")));
});
