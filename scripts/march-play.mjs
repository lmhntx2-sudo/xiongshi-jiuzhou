import { fieldHP, maxFieldHP, marchThresholds, THEATRES } from "../js/march-maps.js";
import { marchSeconds, orderTeam } from "../js/march.js";
import { councilDue, decisionKey, seals, supportInReach, councilOptions } from "../js/march-tactics.js";

// Play a repeatable policy through the real engine. No time, victory,
// health or location overrides, even when a column is eliminated.
export function chooseMarchOrder(a,t,policy="lead"){
  if(t.awaitingReserve)return policy!=="press"&&seals(a)&&a.reserves===1?"rapid":"reform";
  if(policy==="press"||policy==="counter")return policy;
  if(t.bag.mend&&fieldHP(t)<maxFieldHP(t)*.74)orderTeam(a,t.i,"supply","mend");
  if(t.bag.swift&&t.task.boost!=="swift")orderTeam(a,t.i,"prepare",decisionKey(t)+"|swift");
  else if(t.bag.rally&&t.task.boost==="")orderTeam(a,t.i,"prepare",decisionKey(t)+"|rally");
  if(t.task.flank||t.task.aidBy!=null)return "press";
  const support=a.teams.find(x=>x!==t&&fieldHP(x)&&!x.aidUsed&&supportInReach(a,x,t.task.to));
  if(support&&fieldHP(t)>.7*maxFieldHP(t)&&orderTeam(a,support.i,"aid",t.task.to).ok)return "press";
  const m=THEATRES[a.id],goal=marchThresholds(m,a.elite)[0];
  if(seals(a)===1&&m.lanes[t.i].at(-1)===t.task.to&&a.teams.some(u=>u.task&&u.steps<t.steps)&&
     a.time+councilOptions(a,t).find(o=>o.id==="counter").seconds<=goal)return "counter";
  return seals(a)?"raid":"counter";
}
export function simulateOrders(s,policy="lead",record=false,seconds=600){
  const a=s.operation,limit=a.time+seconds;
  for(let j=0;j<50&&a.status==="active"&&a.time<limit;j++){
    marchSeconds(s,limit-a.time,record);
    const waiting=a.teams.filter(t=>councilDue(a,t));
    if(!waiting.length||a.time===limit)break;
    for(const t of waiting)if(councilDue(a,t)){
      const choice=chooseMarchOrder(a,t,policy);
      const out=orderTeam(a,t.i,"strategy",decisionKey(t)+"|"+choice);
      if(!out.ok)throw Error(out.error);
    }
  }
  return a;
}
