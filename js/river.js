import { simulate } from "./battle.js?v=97f666ac0abd";
import { battleFace, encounterSeed, factionDone, makeNpc, rememberReport, squad } from "./state.js?v=97f666ac0abd";
import { moraleUser } from "./strategy.js?v=97f666ac0abd";
import { openTavern } from "./tavern.js?v=97f666ac0abd";
import { RIVER_SITES, RIVER_MODES, RIVER_STEPS, riverWind, nextSites, fleetCount, campaignStars } from "./river-chart.js?v=97f666ac0abd";

const fail=error=>({ok:false,error});
const done=text=>({ok:true,text});
export function riverReady(s){
  return factionDone(s,"hanzhong")&&factionDone(s,"huainan");
}
export function sailLock(s,mode){
  if(!riverReady(s))return "平定汉中、淮南后可从战役出航";
  if(!Object.hasOwn(RIVER_MODES,mode))return "请选择战役难度";
  if(mode==="veteran"&&!s.river?.best.story)return "先在演义难度击破曹操帅舰";
  if(s.result||s.pending)return "请先处理军报与征收";
  if(s.river?.run?.status==="active")return "水师已出航";
  if(s.operation?.status==="active"||s.raid?.status==="active")return "请先结束进行中的协同战役或远征";
  const side=squad(s);
  return side.error||(side.units.length<2?"至少派两名武将出航":"");
}
// The river is a self-contained expedition. A sortie locks in its own copy
// of the departure formation. Neither casualties nor waiting spend city troops.
export function setSail(s,mode="story"){
  const lock=sailLock(s,mode);
  if(lock)return fail(lock);
  const r=s.river??={version:1,trips:0,best:{}};
  r.trips++;
  r.run={mode,status:"active",turn:0,path:["dock"],eastUntil:0,food:mode==="story"?2:1,fire:1,
    bend:"",haven:"",army:squad(s).units,log:[],earned:[]};
  return done("");
}
export function riverFoes(a,id){
  const site=RIVER_SITES[id];
  if(!site?.foes)return [];
  const mode=RIVER_MODES[a.mode],elite=a.mode==="veteran",path=a.path;
  const roster=site.foes.filter(g=>!(id==="flag"&&path.includes("drums")&&g==="hn_drum"));
  if(elite&&site.step>2&&id!=="flag"&&roster.length===3)roster.push("hn_bow");
  if(elite&&id==="flag")roster.push("pw_wei_39");
  return roster.map((g,i)=>{
    const pos=[1,2,3,5,6][i],level=site.level+(elite?2:0);
    const strength=(i===1?1.14:.89)*(path.includes("shore")?.8:1);
    const unit=makeNpc(g,level,pos,Math.round((118+level*13)*mode.health*strength));
    unit.outgoing=site.power*mode.damage*(path.includes("beacon")?.90:1);
    unit.star=mode.stars+(site.step-4)*.32;
    if(unit.skill==="miji")unit.traits.ironLimit=1;
    return unit;
  });
}
export function riverPlans(a,site){
  if(site.id==="bend")return [
    ["arrows","草船借箭","以后每战，齐射先削敌军 10%"],
    ["rest","靠岸整军","立即补回各部 55% 兵力"],
  ];
  if(site.id==="haven")return [
    ["wind","借东风","得火船 1 艘，后三回合皆东风"],
    ["supplies","夜渡接应","补给 +1，立即补回各部 40%"],
  ];
  const wind=riverWind(a);
  return [
    ["charge","突击","战法初始士气 +"+(a.path.includes("locks")?85:55)],
    ["guard","掩护","本战承伤 −"+wind.guard+"%"],
    ["fire","火攻","耗火船 1 艘，先削敌军 "+wind.fire+"%"],
  ];
}
function restore(a,fraction){
  let total=0;
  for(const u of a.army){
    const gain=Math.min(u.maxHp-u.hp,Math.ceil(u.maxHp*fraction));
    u.hp+=gain;
    total+=gain;
  }
  return total;
}
export function riverSlack(a){
  return RIVER_MODES[a.mode].limit-a.turn-(RIVER_STEPS.length-a.path.length);
}
function advance(a,text){
  a.turn++;
  a.log.push(text);
  if(a.path.at(-1)==="flag")a.status="won";
  else if(riverSlack(a)<0||(!fleetCount(a).hp&&(!a.food||riverSlack(a)===0)))a.status="lost";
}
export function riverRest(s,kind){
  const a=s.river?.run;
  if(!a||s.result||a.status!=="active")return fail("当前不能整备");
  if(riverSlack(a)<1)return fail("军期将至，须立即进军");
  if(kind==="wait"){
    if(!fleetCount(a).hp)return fail("请先补给水师");
    advance(a,"收帆候风，前方转为"+riverWind(a,1).name);
  }else if(kind==="heal"){
    if(!a.food)return fail("船上没有补给");
    const n=restore(a,.55);
    if(!n)return fail("各部已满员");
    a.food--;
    advance(a,"修船整军，各部共补 "+n+" 兵");
  }else return fail("没有这项整备");
  return done(a.log.at(-1));
}
function award(s,a){
  const mode=RIVER_MODES[a.mode],stats=s.river.best,prior=stats[a.mode];
  const stars=campaignStars(a),pct=fleetCount(a).pct;
  const visited=[...new Set([...(prior?.visited||[]),...a.path])];
  // Each new star and each newly charted branch can pay only once.
  const extra=Math.max(0,stars-(prior?.stars||0));
  const complete=visited.length===Object.keys(RIVER_SITES).length&&visited.length!==prior?.visited.length;
  const soul=(prior?0:mode.soul)+extra*5;
  const tickets=(prior?0:mode.tickets)+(complete?2:0);
  if(soul){ s.res.soul=(s.res.soul||0)+soul;a.earned.push("将魄 "+soul); }
  if(tickets){ openTavern(s).tickets+=tickets;a.earned.push("招募令 "+tickets); }
  if(complete)a.earned.push("水路全图");
  if(!prior&&a.mode==="story")a.earned.push("解锁鏖战与江陵");
  const improved=!prior||stars>prior.stars||stars===prior.stars&&
    (a.turn<prior.turn||a.turn===prior.turn&&pct>prior.pct);
  stats[a.mode]={...(improved?{stars,turn:a.turn,pct}:prior),wins:(prior?.wins||0)+1,visited};
}
function decide(a,id,plan){
  a[id]=plan;
  let note;
  if(plan==="arrows")note="借得十万箭，每战先射一轮";
  else if(plan==="rest")note="靠岸整军，补回 "+restore(a,.55)+" 兵";
  else if(plan==="wind"){a.fire++;a.eastUntil=a.turn+4;note="火船就绪，东风持续三回合";}
  else {a.food++;note="援军送来补给，补回 "+restore(a,.40)+" 兵";}
  a.path.push(id);
  advance(a,RIVER_SITES[id].name+" · "+note);
  return done(note);
}
function volley(left,right,fire,arrows){
  const aim=left.find(u=>u.pos===2)||left[0];
  const skill=fire?"火烧连舟":"万箭齐发";
  if(!fire&&!arrows)return [];
  return right.map(u=>{
    const amount=Math.floor(u.maxHp*(fire+(arrows?10:0))/100);
    u.hp-=amount;
    return {kind:fire?"scheme":"normal",actor:aim.name,actorId:aim.uid,target:u.name,targetId:u.uid,skill,turn:0,round:1,
      amount,text:skill+"，"+u.name+" 损兵 "+amount};
  });
}
export function riverOrder(s,id,plan){
  const a=s.river?.run;
  if(s.result||!a||!nextSites(a).includes(id))return fail("请选择相邻的水路");
  if(!fleetCount(a).hp)return fail("请先补给水师");
  const site=RIVER_SITES[id],choice=riverPlans(a,site).find(([k])=>k===plan);
  if(!choice)return fail("此处不能使用该计");
  if(!site.foes)return decide(a,id,plan);
  if(plan==="fire"&&!a.fire)return fail("已无火船");
  const wind=riverWind(a);
  const left=a.army.filter(u=>u.hp).map(u=>{
    const boost=moraleUser(u)&&plan==="charge"?(a.path.includes("locks")?85:55):0;
    return {...u,morale:Math.min(150,u.morale+boost),takenMul:u.takenMul*(plan==="guard"?1-wind.guard/100:1)};
  });
  const right=riverFoes(a,id),rightStart=right.map(battleFace);
  const opening=volley(left,right,plan==="fire"?wind.fire:0,a.bend==="arrows");
  // Capture the capped bonus before casualties are carried back to the fleet.
  const naval={wind:wind.name,order:choice[1],volley:opening.reduce((sum,e)=>sum+e.amount,0),
    guard:plan==="guard"?wind.guard:0,
    morale:left.reduce((sum,u)=>sum+u.morale-a.army.find(v=>v.uid===u.uid).morale,0)};
  if(plan==="fire")a.fire--;
  const seed=encounterSeed("chibi/"+id+"/"+a.mode,a.turn,left,right);
  const sim=simulate(left,right,seed);
  const win=sim.winner==="attacker",draw=sim.winner==="draw";
  for(const u of a.army){
    const end=sim.A.find(t=>t.uid===u.uid);
    if(!end)continue;
    u.hp=end.hp;
    u.morale=end.hp&&moraleUser(end)?Math.min(80,end.morale):0;
  }
  if(win){
    a.path.push(id);
    s.daily.progress.campaign=(s.daily.progress.campaign||0)+1;
    if(id==="stores")a.food++;
    if(id==="gate")a.fire++;
  }
  const title="赤壁 · "+site.name;
  const note=site.name+" · "+wind.name+choice[1]+" · "+(win?"告捷":draw?"未决":"受挫");
  advance(a,note+"，余兵 "+fleetCount(a).pct+"%");
  if(a.status==="won")award(s,a);
  const events=[...opening,...sim.log],lines=events.map(e=>e.text);
  const serial=++s.battleNonce;
  const raidNote=a.status==="won"?"曹军退却 · 赤壁大捷 "+campaignStars(a)+" 星":
    a.status==="lost"?"水师撤回夏口 · 重新出航可另选水路":a.log.at(-1);
  const snapshot={kind:"battle",stage:"chibi",raid:true,win,draw,rounds:sim.rounds,title,serial,
    left:left.map(battleFace),right:rightStart,events,lines,naval,raidNote,rewards:a.earned.slice(),recruited:null};
  rememberReport(s,{abs:s.abs,title,win,draw,serial,lines:lines.slice(-14),snapshot:{...snapshot,replay:true}});
  s.result=snapshot;
  return done("");
}
