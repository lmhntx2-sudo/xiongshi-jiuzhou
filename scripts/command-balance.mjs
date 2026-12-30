// Run with node scripts/command-balance.mjs [trials] [route or "all"].
// Every game starts from an independent checkpoint. Only the seed and the
// choices available through the UI differ within a comparison.
import assert from "node:assert/strict";
import { prepareSouth } from "../tests/fixtures/campaign.mjs";
import { LINEUPS } from "../js/command.js";
import { commandSample, startRaid, marchRaid, reserveInto, raidStatus, resupplyRaid, canSend, RAIDS } from "../js/legion.js";
import { awaken } from "../js/strategy.js";
import { dismissResult } from "../js/state.js";

const trials=Number(process.argv[2]||100);
const filter=process.argv[3]||"all";
const base=commandSample(prepareSouth());
const tier=filter==="all"?RAIDS:RAIDS.filter(r=>r.id===filter||filter==="south"&&r.id.startsWith("h"));
assert.ok(tier.length);
const variants=[
  ["direct",[0,1,2],false,false],
  ["supplied",[0,1,2],true,false],
  ["flank",[1,0,2],true,false],
  ["horse",[2,0,1],true,false],
  ["awake",[0,1,2],true,true],
  ["reversed",[0,1,2],true,false,["gongsunzan","liubiao","caiyan","jiaxu","xurong"]],
  ["defence",[0,1,2],true,false,LINEUPS[1][1]],
  ["twodrum",[0,1,2],true,false,LINEUPS[2][1]],
];
const out=[];
for(const r of tier)for(const [name,order,support,wake,ids] of variants){
  const ref=structuredClone(base);
  if(ids)ref.formation.slots=Object.fromEntries([1,2,3,5,8].map((p,k)=>[p,ids[k]]));
  if(wake)for(const id of ["caiyan","gongsunzan","jiaxu"])for(let t=0;t<2;t++)assert.ok(awaken(ref,id,"art").ok);
  assert.ok(startRaid(ref,r.id).ok);
  let wins=0,three=0,loss=0,draws=0,turns=0,backup=0,total=0,first=0,carry=0,open=0,ally=0,damage=0;
  for(let j=0;j<trials;j++){
    const s=structuredClone(ref);
    s.battleNonce=j;
    const a=s.raid;
    let played=false;
    while(a.status==="active"){
      if(support){
        for(const dead of a.teams[0].filter(u=>u.hp<=0)) {
          if(!a.bench.length)break;
          assert.ok(reserveInto(s,a.bench[0].id,dead.pos).ok);
          backup++;
        }
      }
      const i=order.find(i=>canSend(a,i) && (i===0 || !played || !canSend(a,0)));
      if(i==null){assert.ok(!a.teams.some((_,k)=>canSend(a,k)));break;}
      if(support && i===0 && a.rations && (a.wave===2||a.teams[0].some(u=>u.hp>0&&u.hp<.45*u.maxHp)))resupplyRaid(s,i,"heal");
      const before=a.enemy.reduce((n,u)=>n+u.hp,0);
      assert.ok(marchRaid(s,i).ok);
      const entry=a.results.at(-1);
      if(i>0 && entry.win) ally++;
      if(!played){
        open+=entry.win?1:0;
        damage+=1-entry.theirs/before;
        if(s.result.events.some(e=>e.round===1 && e.actorId==="gongsunzan" && e.skill)) first++;
      }
      if(!entry.win&&entry.theirs<before)carry++;
      if(s.result.draw)draws++;
      played=true;
      dismissResult(s);
    }
    const stats=raidStatus(a);
    assert.ok(a.turns<=7);
    if(a.status==="won")wins++;
    if(a.stars===3)three++;
    if(a.status!=="won")loss++;
    turns+=a.turns;total+=stats.rate;
  }
  assert.equal(wins+loss,trials);
  const rate=n=>+(100*n/trials).toFixed(1);
  out.push([r.id,name,rate(wins),rate(three),rate(open),rate(damage),rate(first),+(total/trials).toFixed(1),+(turns/trials).toFixed(2),backup,carry,draws,ally]);
}
console.log("route style win% 3stars% firstWin% firstDmg% round1Cast% left% clashes reserves handoffs draws alliedWins");
for(const row of out)console.log(row.join(" "));
console.log(trials*out.length+" expeditions");
