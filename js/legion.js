import { NODE } from "./data.js?v=97f666ac0abd";
import { simulate } from "./battle.js?v=97f666ac0abd";
import { squad, makeNpc, makePlayerUnit, defendersFor, encounterSeed, battleFace, maxTroops, enlistCompanion, rememberReport } from "./state.js?v=97f666ac0abd";
import { refreshReserves, reserveLimit, moraleUser, seatsFor, fieldLimit } from "./strategy.js?v=97f666ac0abd";
import { openTavern } from "./tavern.js?v=97f666ac0abd";

import { RAIDS, SQUAD_NAMES, WAVE_NAMES, countHP, raidTier } from "./raids.js?v=97f666ac0abd";
export { RAIDS, SQUAD_NAMES, WAVE_NAMES, countHP, raidTier };
const active=units=>units.filter(u=>u.hp>0);
const fail=error=>({ok:false,error});
const success=text=>({ok:true,text});

// A separate demonstration slot. No officers, XP or resources are injected
// into the normal campaign, its imports, or the unmodified southern checkpoint.
export function commandSample(s) {
  s.lord="长风";
  s.commandTrial=true;
  s.buildings.main=45;
  s.buildings.strategy=45;
  s.buildings.drill=18;
  for(const id of Object.keys(s.forms))s.forms[id]=10;
  s.res.prestige=s.peakPrestige=190000;
  openTavern(s);
  for(const id of ["caiyan","liubiao","gongsunzan","xurong","jiaxu","huaxiong","huatuo","pw_wei_60","pw_wu_53","qiantao"]){
    if(!s.generals.some(g=>g.id===id) && !enlistCompanion(s,id).ok)throw Error("Failed to muster "+id);
  }
  for(const g of s.generals) {
    g.level=22;g.xp=0;g.troops=maxTroops(s,g);g.train=null;
  }
  s.formation={id:"yulin",slots:{1:"caiyan",2:"liubiao",3:"gongsunzan",5:"jiaxu",8:"xurong"},reserves:["zhaolin","huaxiong"],armed:true};
  s.raidChoice="hz19";
  s.raidElite=true;
  s.news=[];s.reports=[];
  return s;
}
export function raidLock(s,r) {
  if(s.river?.run?.status==="active")return "请先结束赤壁水战";
  if(!r) return "请选择战区";
  if(s.operation?.status==="active")return "请先结束协同战役";
  if(!s.cleared[r.gate]) return "先攻克 "+NODE[r.gate].name;
  if(s.result) return "请先结束当前战斗";
  if(s.raid?.status==="active")return "请先结束本次远征";
  if(s.res.orders<1)return "军令不足";
  if(!s.formation.armed)return "请先确认阵型";
  const ready=squad(s);
  if(ready.error)return ready.error;
  if(ready.units.length<2)return "至少两名有兵力的武将方可出征";
  return "";
}

function guestSquads(r) {
  const lvl=r.ally;
  const hp=Math.round(120+lvl*14);
  return [
    [["hz_pike",1,1],["hz_wall",2,1.2],["hz_bolt",5,.85]],
    [["hn_rider",2,1.1],["hn_watch",3,1.05],["hn_bow",6,.92]],
  ].map((team,k)=>team.map(([id,p,m])=>{
    const u=makeNpc(id,lvl,p,Math.round(hp*m));
    u.uid="ally"+k+"-"+p;
    u.outgoing=1.1;
    u.star=r.star+2;
    return u;
  }));
}
export function waveUnits(r,i) {
  const units=defendersFor(NODE[r.waves[i]]);
  for (const u of units) {
    u.hp=u.maxHp=Math.round(u.hp*r.health*(i===0&&r.id==="hz19" ? .90:1));
    u.outgoing=r.power;
    u.star=r.star;
    if(u.skill==="miji")u.traits.ironLimit=2;
  }
  return units;
}
export function muster(s,r) {
  const lead=squad(s);
  if(lead.error)return null;
  const bench=(s.formation.reserves||[]).slice(0,reserveLimit(s)).map(id=>s.generals.find(g=>g.id===id))
    .filter(g=>g && g.troops>0).map(g=>makePlayerUnit(s,g,0));
  const teams=[lead.units,...guestSquads(r)];
  for(const u of [...lead.units,...bench]) if(u.role==="medic")u.healsLeft=2;
  const pool=teams.reduce((n,t)=>n+countHP(t),countHP(bench));
  return {version:1,route:r.id,elite:!!r.elite,cap:fieldLimit(s),formation:s.formation.id,status:"active",wave:0,teams,bench,pool,
    enemy:waveUnits(r,0),rations:1,turns:0,results:[],rests:[false,false,false],streak:[0,0,0],earned:[]};
}
export function startRaid(s,id) {
  const r=raidTier(id,s.raidElite===true), lock=raidLock(s,r);
  if(lock) return fail(lock);
  refreshReserves(s);
  const army=muster(s,r);
  s.res.orders--;
  s.raidChoice=id;
  s.raid=army;
  return success("三军就位 · 每次交战后保留残兵");
}
export function raidStatus(a) {
  let n=0;
  for(const t of a.teams) n+=countHP(t);
  const total=n+countHP(a.bench);
  const alive=a.teams.filter(team=>countHP(team)>0).length;
  return {remaining:total,rate:Math.round(total*100/Math.max(1,a.pool)),alive,cleared:a.wave};
}
export function canSend(a,i) {
  return a?.status==="active" && !!a.teams[i] && countHP(a.teams[i])>0 && !a.rests[i];
}
export function bestTeam(a) {
  if(!a)return 0;
  return [0,1,2].find(i=>canSend(a,i)) ?? 0;
}
export function reservePositions(a) {
  if(a?.status!=="active")return [];
  const team=a.teams[0];
  const fallen=team.filter(u=>!u.hp).map(u=>u.pos);
  if(team.length>=a.cap)return fallen;
  return [...fallen,...seatsFor(a.formation).filter(p=>!team.some(u=>u.pos===p))];
}
export function reserveInto(s,id,pos) {
  const a=s.raid;
  if(s.result || a?.status!=="active") return fail("当前不能调援");
  const j=a.bench.findIndex(u=>u.id===id);
  if(j<0 || !reservePositions(a).includes(pos))return fail("请选择本阵空缺");
  const u=a.bench.splice(j,1)[0];
  u.pos=pos;
  a.teams[0]=a.teams[0].filter(t=>t.pos!==pos).concat(u).sort((x,y)=>x.pos-y.pos);
  return success(u.name+" 入阵 · 第 "+pos+" 位");
}
export function resupplyRaid(s,i,mode) {
  const a=s.raid;
  if(s.result||a?.status!=="active"||!a.rations||!a.teams[i]||!["heal","rally"].includes(mode))return fail("无法使用军资");
  let changed=0;
  for(const u of active(a.teams[i])) {
    if(mode==="heal") {
      const gain=Math.min(u.maxHp-u.hp,Math.ceil(u.maxHp*.25));
      changed+=gain;u.hp+=gain;
    }else if(moraleUser(u)){
      const gain=Math.min(34,250-u.morale);
      changed+=gain;u.morale+=gain;
    }
  }
  if(!changed) return fail(mode==="heal"?"此队无需补给":"此队没有可激励的战法将");
  a.rations--;
  return success(mode==="heal"?SQUAD_NAMES[i]+" 恢复 "+changed+" 兵":SQUAD_NAMES[i]+" 战法将士气 +34");
}
export function raidClash(s,a,i,peek=false) {
  if(!canSend(a,i)) return null;
  const left=active(a.teams[i]), right=active(a.enemy);
  const seed=encounterSeed("expedition-"+a.route+"-"+a.wave,s.battleNonce+1,left,right);
  const sim=simulate(left,right,seed,peek?1:20);
  return {left,right,seed,sim};
}
function preserve(team,after) {
  for(const u of team){
    const end=after.find(x=>x.uid===u.uid);
    if(!end)continue;
    u.hp=end.hp;
    u.morale=end.hp>0&&moraleUser(end)?Math.min(150,end.morale):0;
    if(Number.isFinite(end.ironsLeft))u.traits.ironLimit=end.ironsLeft;
    if(end.healsLeft!=null)u.healsLeft=end.healsLeft;
  }
}
function finish(s,a) {
  const stats=raidStatus(a);
  const cleared=a.wave===3;
  a.status=cleared?"won":"lost";
  a.stars=cleared?1+Number(stats.alive>=2)+Number(stats.rate>=25):0;
  if(!cleared) return;
  const r=raidTier(a.route,a.elite);
  const prior=(s.raidRecord||{})[r.key]||{stars:0,wins:0};
  const first=!prior.wins;
  const soul=(first?20:4)+2*a.stars, merit=(first?300:60)+20*a.stars;
  s.res.soul=(s.res.soul||0)+soul;
  s.res.merit+=merit;
  a.earned=["将魄 "+soul,"军功 "+merit];
  if(first){
    s.res.prestige+=r.prestige;
    s.peakPrestige=Math.max(s.peakPrestige||0,s.res.prestige);
    refreshReserves(s);
    a.earned.push("威望 "+r.prestige);
  }
  s.raidRecord={...s.raidRecord,[r.key]:{wins:prior.wins+1,stars:Math.max(prior.stars,a.stars)}};
}
export function marchRaid(s,i) {
  const a=s.raid;
  if(s.result || !canSend(a,i))return fail("该部无法出战");
  const r=raidTier(a.route,a.elite), wave=a.wave;
  const {sim,left,right}=raidClash(s,a,i);
  s.battleNonce++;
  const win=sim.winner==="attacker", draw=sim.winner==="draw";
  const title=r.name+(r.elite?"·锐":"")+" · "+WAVE_NAMES[wave]+" / "+SQUAD_NAMES[i];
  const snap={kind:"battle",stage:r.front,raid:true,win,draw,rounds:sim.rounds,
    title,left:left.map(battleFace),right:right.map(battleFace),events:sim.log,lines:sim.log.map(e=>e.text),
    rewards:[],recruited:null,serial:s.battleNonce};
  preserve(a.teams[i],sim.A);
  preserve(a.enemy,sim.B);
  a.turns++;
  a.results.push({i,wave,serial:s.battleNonce,win,draw,ours:countHP(sim.A),theirs:countHP(sim.B)});
  a.rests=[false,false,false];
  a.streak=a.streak.map((v,n)=>n===i && win ? v+1 : 0);
  if(win){
    a.wave++;
    if(a.wave<3) a.enemy=waveUnits(r,a.wave);
    if(a.streak[i]>=2 && a.teams.some((t,k)=>k!==i&&countHP(t)>0)) a.rests[i]=true;
  } else if(draw && a.teams.some((t,k)=>k!==i&&countHP(t)>0)) a.rests[i]=true;
  if(!a.teams.some(t=>countHP(t)>0)) a.rests=[false,false,false];
  if(a.wave===3 || a.turns>=7 || (!a.teams.some(t=>countHP(t)>0)&&!a.bench.length))finish(s,a);
  const leftEnemy=countHP(sim.B);
  snap.rewards=a.earned.slice();
  snap.raidNote=a.status==="won"?"已夺三关 · "+a.stars+" 星":
    a.status==="lost"?"此次撤军 · 已破 "+a.wave+" 营":
    win?"已破 "+a.wave+" 营 · 下一阵保留余兵":"敌余 "+leftEnemy+" 兵 · 可遣援军接战";
  rememberReport(s,{abs:s.abs,title,win,draw,serial:s.battleNonce,lines:snap.lines.slice(-14),snapshot:{...snap,replay:true}});
  s.result=snap;
  return success("");
}
export function leaveRaid(s) {
  if(s.result||!s.raid)return fail("没有可结束的远征");
  delete s.raid;
  return success("部队已回营");
}
