import test from "node:test";
import assert from "node:assert/strict";
import {prepareRiver,prepareJiangling,prepareSummit} from "./fixtures/campaign.mjs";
import {createGame,revive,lessonQuote,teachOfficer,enlistCompanion,rebirth,rebirthPreview,holdJiangling,challengeBanner,supplyArmy} from "../js/state.js";
import {openTavern,claimTask,markCampaign,advanceDay} from "../js/tavern.js";
import {riverOrder,setSail} from "../js/river.js";

const summit=prepareSummit();
const officer=(s,id)=>s.generals.find(g=>g.id===id);
const newOfficer="qiantao";
function join(s){
  openTavern(s);
  assert.ok(enlistCompanion(s,newOfficer).ok);
  return officer(s,newOfficer);
}
test("传习 costs only the quoted resources, preserves the teacher, and cannot be retried after payment",()=>{
  const s=structuredClone(summit),student=join(s);
  const q=lessonQuote(s,newOfficer);
  assert.equal(q.target,55);
  assert.deepEqual(q.cost,{merit:1296,silver:4320});
  const res={...s.res},mentor=structuredClone(officer(s,q.teacher)),inn=structuredClone(s.tavern);
  assert.equal(teachOfficer(s,newOfficer,q.token+"x").ok,false);
  assert.deepEqual(s.res,res);
  for(const key of Object.keys(q.cost)){
    s.res[key]=q.cost[key]-1;
    const before={...s.res};
    assert.equal(teachOfficer(s,newOfficer,q.token).ok,false);
    assert.deepEqual(s.res,before);
    assert.equal(student.level,1);
    s.res[key]=res[key];
  }
  assert.ok(teachOfficer(s,newOfficer,q.token).ok);
  assert.equal(student.level,55);
  assert.equal(student.xp,0);
  assert.deepEqual(officer(s,q.teacher),mentor);
  assert.deepEqual(s.tavern,inn);
  assert.equal(lessonQuote(s,newOfficer),null);
  assert.equal(teachOfficer(s,newOfficer,q.token).ok,false);
  assert.deepEqual(s.res,{...res,merit:res.merit-q.cost.merit,silver:res.silver-q.cost.silver});
  assert.equal(officer(revive(structuredClone(s)),newOfficer).level,55);
});
test("Lessons require an established city and cannot farm rebirths",()=>{
  const fresh=createGame();join(fresh);
  assert.equal(lessonQuote(fresh,newOfficer),null);
  const s=structuredClone(summit),student=join(s);
  assert.equal(lessonQuote(s,"unknown"),null);
  assert.equal(lessonQuote(s,s.generals[0].id),null);
  assert.ok(teachOfficer(s,newOfficer,lessonQuote(s,newOfficer).token).ok);
  assert.ok(rebirth(s,newOfficer).ok);
  const q=lessonQuote(s,newOfficer);
  assert.equal(q.target,rebirthPreview(s,newOfficer).need-5);
  assert.ok(teachOfficer(s,newOfficer,q.token).ok);
  assert.equal(student.level,q.target);
  assert.equal(rebirth(s,newOfficer).ok,false);
  assert.equal(lessonQuote(s,newOfficer),null);
});
test("All three late campaigns count for both daily tracks, once per real victory and never by watching a report",()=>{
  for(const [stage,make,act] of [
    ["chibi",prepareRiver,s=>{assert.ok(setSail(s).ok);return riverOrder(s,"watch","guard")}],
    ["jiangling",prepareJiangling,s=>{supplyArmy(s);return holdJiangling(s,0,1,"brace")}],
    ["summit",()=>structuredClone(summit),s=>challengeBanner(s,0,"huatuo")]
  ]){
    const s=make(),t=openTavern(s),tickets=t.tickets,progress=s.daily.progress.campaign||0;
    assert.ok(act(s).ok);
    assert.equal(s.result.stage,stage);assert.ok(s.result.win);
    assert.equal(s.daily.progress.campaign,progress+1);
    const real=s.result;
    for(const invalid of [{...real,replay:true},{...real,win:false},{...real,stage:"practice"}]){
      s.result=invalid;markCampaign(s);assert.equal(claimTask(s,"win"),false);
    }
    s.result=real;markCampaign(s);markCampaign(s);assert.equal(t.tickets,tickets);
    assert.ok(claimTask(s,"win"));assert.equal(claimTask(s,"win"),false);
    assert.equal(t.tickets,tickets+2);
    advanceDay(s);markCampaign(s);assert.equal(claimTask(s,"win"),false);
    s.result=s.reports[0].snapshot;markCampaign(s);
    assert.equal(claimTask(s,"win"),false);assert.equal(t.tickets,tickets+2);
  }
});
