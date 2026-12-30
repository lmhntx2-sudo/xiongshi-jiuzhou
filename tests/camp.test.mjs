import test from "node:test";
import assert from "node:assert/strict";
import { createGame, train, tick, recoverCamp, dailyOrders, claimDaily, campaignFight, dismissResult, enqueueBuild, levy, resolveLevy, revive } from "../js/state.js";
import { displayHonor, wearHonor, laurels } from "../js/achievements.js";
import { renderModal } from "../js/ui.js";

test("First day orders use real actions, pay once and roll over in the next campaign day",()=>{
  const s=createGame();
  const tasks=dailyOrders(s);
  assert.equal(tasks.length,3);
  assert.equal(claimDaily(s,tasks[0].id).ok,false);
  assert.ok(levy(s).ok);
  if(s.pending)assert.ok(resolveLevy(s,0).ok);
  assert.ok(train(s,s.mainGeneral,"short").ok);
  assert.ok(campaignFight(s,"py1").ok);
  assert.ok(s.result.win);
  dismissResult(s);
  const before=s.res.merit;
  for(const t of dailyOrders(s)){
    assert.ok(t.ready);
    assert.ok(claimDaily(s,t.id).ok);
    assert.equal(claimDaily(s,t.id).ok,false);
  }
  assert.equal(s.res.merit,before+55);
  assert.equal(dailyOrders(revive(structuredClone(s))).filter(t=>t.claimed).length,3);
  tick(s,s.lastReal+1440000);
  assert.equal(dailyOrders(s).filter(t=>t.ready||t.claimed).length,0);
  assert.doesNotMatch(renderModal(s,{modal:{name:"quest"}}),/暂未开放每日任务/);
});

test("A closed local game completes training, production and work orders but holds season and military progress",()=>{
  const s=createGame(),now=Date.now();
  assert.ok(enqueueBuild(s,"main").ok);
  assert.ok(train(s,s.mainGeneral,"short").ok);
  s.res.silver=50;
  s.investReady=s.abs+60;
  s.volunteerReady=s.abs+30;
  s.caravans=[{name:"江夏",payout:100,until:s.abs+80}];
  s.weave={payout:17,until:s.abs+40};
  const ref=structuredClone(s);
  ref.lastReal=now;
  tick(ref,now+18000);
  recoverCamp(s,now,now+18000);
  assert.equal(s.abs,ref.abs-18);
  assert.equal(s.generals[0].train.until-s.abs,2);
  assert.equal(s.generals[0].xp,ref.generals[0].xp);
  assert.equal(s.caravans[0].until-s.abs,62);
  assert.equal(s.weave.until-s.abs,22);
  assert.deepEqual(s.cd,ref.cd);
  const daily=structuredClone(s.daily);
  const report=recoverCamp(s,now+18000,now+5*86400000);
  assert.equal(report.minutes,1440);
  assert.deepEqual(s.daily,daily);
  assert.equal(s.res.silver,167);
  assert.equal(s.generals[0].train,null);
  assert.equal(s.weave,null);
  assert.deepEqual(s.caravans,[]);
  assert.equal(s.volunteerReady,s.abs);
  assert.equal(s.investReady,s.abs);
  assert.ok(s.res.orders>6);
  assert.ok(s.news[0].text.includes("训练结束"));
  const before=structuredClone(s);
  for(const time of [null,0,-12,NaN,Infinity,now+1])assert.equal(recoverCamp(s,time,now),null);
  assert.deepEqual(s,before);
  assert.ok(revive(structuredClone(s)));
});

test("Marks derive from existing clears, cannot be forged by wearing a locked title and survive reload",()=>{
  const s=createGame();
  assert.equal(laurels(s).length,15);
  assert.equal(wearHonor(s,"wind").ok,false);
  s.honor="wind";
  assert.equal(displayHonor(s),"");
  assert.ok(campaignFight(s,"py1").ok);
  dismissResult(s);
  const before=structuredClone(s.res);
  assert.ok(wearHonor(s,"scout").ok);
  assert.equal(displayHonor(revive(structuredClone(s))),"平原先锋");
  assert.ok(wearHonor(s,"").ok);
  assert.equal(displayHonor(s),"");
  assert.deepEqual(s.res,before);
});
