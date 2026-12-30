import { THEATRES, fieldHP } from "./march-maps.js?v=97f666ac0abd";
import { inCouncil, councilDue, decisionKey } from "./march-tactics.js?v=97f666ac0abd";
import { startMarch, orderTeam, leaveMarch, deployOrders, marchSeconds, suggestedOrder, reliefRoute } from "./march.js?v=97f666ac0abd";

export function marchControls(s){
  const a=s.operation, which=a?.seat||0, hero=a?.teams[which];
  // Old saves only describe the army. A manual column that completed its
  // order can be waiting, but an in-flight or explicitly paused one must stay put.
  const regroup=!!(a?.status==="active"&&a.clock?.regroup&&!a.teams.some(u=>u.task||u.rallyAt));
  const waiting=regroup||a?.status==="active"&&!hero.auto&&!hero.task&&!hero.goal&&fieldHP(hero)>0&&
    (a.clock?.waiting??(hero.steps>0));
  const relief=regroup?reliefRoute(a):null;
  return {map:a?.id||s.marchChoice||"puyang",elite:a?.elite||false,seat:which,focus:relief?.i??which,pick:relief?.key??null,
    auto:false,speed:a?.clock?.speed??4,paused:!!a&&(!inCouncil(a)||waiting||!!a.clock?.paused),waiting,dialog:"",zoom:false,members:[],guest:null,
    last:0,bank:0,notice:"",follow:true,regroup};
}
export function saveMarchClock(s,c){
  const a=s.operation;
  if(a?.status!=="active"||!c||c.guest!=null||c.map!==a.id)return;
  // Never serialize real time, fractional animation time, or connected peers.
  a.clock={speed:c.speed,waiting:!!c.waiting,...(inCouncil(a)&&c.paused?{paused:true}:{}),...(c.regroup?{regroup:true}:{})};
}
export const canOrder=(c,i)=>c.guest!=null?c.guest===i:!c.members.includes(i);
export function currentPlace(s,c){
  const a=s.operation,m=THEATRES[c.map];
  if(c.pick&&m.nodes[c.pick])return c.pick;
  if(!a)return m.lanes[c.seat][1];
  const t=a.teams[c.focus];
  return t.goal||t.task?.to||suggestedOrder(a,c.focus)?.to||t.loc;
}
export function changeClock(c,stop=false) {
  // Opening a report or changing tabs while awaiting orders is a temporary
  // suspension. Retain the auto-resume trigger until the player gives an order.
  c.paused=stop;c.last=0;c.waiting=stop&&c.waiting;c.bank=0;
  if(!stop)c.regroup=false;
}
function execute(a,c,i,cmd,target){
  const result=orderTeam(a,i,cmd,target);
  if(result.ok) {
    if(!["supply","strategy","prepare"].includes(cmd)&&c.focus===i)c.pick=null;
    if(cmd==="strategy"){c.last=0;c.bank=0;}
    if(c.waiting&&(a.teams[a.seat].task||c.regroup&&a.teams[i].task)){c.regroup=false;changeClock(c);}
  }
  return {...result,save:result.ok};
}
export function guestOrder(s,c,seat,cmd,target){
  if(!c.members.includes(seat)||!["go","auto","hold","supply","aid","strategy","prepare"].includes(cmd))return {error:"席位已失效"};
  return execute(s.operation,c,seat,cmd,target);
}
function enter(s,c,practice) {
  const m=THEATRES[c.map],plan=c.pick||m.lanes[c.seat][1];
  const out=startMarch(s,m.id,practice,c.seat,c.elite);
  if(!out.ok)return out;
  const a=s.operation;
  c.focus=c.seat;c.pick=null;c.dialog="";c.consult=null;c.regroup=false;
  if(c.auto)a.teams[c.seat].goal=plan;
  const choice=c.auto?{ok:true}:orderTeam(a,c.seat,"go",plan);
  if(!choice.ok)orderTeam(a,c.seat,"go",m.lanes[c.seat][1]);
  a.teams[c.seat].auto=c.auto;
  deployOrders(a);
  changeClock(c);
  return {ok:true,save:true};
}
export function marchAction(s,c,name,arg="",arg2=""){
  const a=s.operation,m=THEATRES[c.map],playing=a?.status==="active",i=c.focus;
  const guest=c.guest!=null;
  if(name==="mx-close"){c.dialog="";return {};}
  if(name==="mx-help"||name==="mx-log"||name==="mx-awards"||name==="mx-intel"||name==="mx-allies"||(!guest&&name==="mx-join")){
    c.dialog=name.slice(3);return {};
  }
  if(name==="mx-zoom"){c.zoom=!c.zoom;return {};}
  if(name==="mx-army"&&m.roots[+arg]){
    c.focus=+arg;c.pick=null;
    if(!a)c.seat=c.focus;
    return {};
  }
  if(name==="mx-node"&&Object.hasOwn(m.nodes,arg)){
    if(!a){
      const home=m.roots.indexOf(arg);
      if(home>=0){c.seat=home;c.focus=home;c.pick=null;return {};}
    }
    c.pick=c.pick===arg?null:arg;return {};
  }
  if(!a&&!guest){
    if(name==="mx-map"&&Object.hasOwn(THEATRES,arg)){
      c.map=arg;c.seat=c.focus=0;c.pick=null;c.zoom=false;c.dialog="";
      s.marchChoice=arg;
      return {save:true};
    }
    if(name==="mx-level"){c.elite=arg==="elite";return {};}
    if(name==="mx-mode"){c.auto=!c.auto;return {};}
    if(name==="mx-start")return enter(s,c,arg==="practice");
  }
  if(!a)return {};
  if(playing&&name==="mx-consult"&&councilDue(a,a.teams[+arg])){c.consult=+arg;return {};}
  if(playing&&(name==="mx-strategy"||name==="mx-prepare")){
    const command=name.slice(3);
    const army=a.teams.find(u=>councilDue(a,u)&&decisionKey(u)===arg.split("|")[0]);
    if(!army||!canOrder(c,army.i))return {error:"军情已变，请核对指挥席位"};
    if(guest)return {order:{cmd:command,target:arg}};
    return execute(a,c,army.i,command,arg);
  }
  if(playing&&name==="mx-muster"&&councilDue(a,a.teams[+arg])&&canOrder(c,+arg)){
    if(guest)return {order:{cmd:"supply",target:"mend"}};
    return execute(a,c,+arg,"supply","mend");
  }
  if(playing&&name==="mx-cover"&&canOrder(c,+arg)&&councilDue(a,a.teams[+arg2])){
    const target=a.teams[+arg2].task?.to;
    if(!target)return {};
    if(guest)return {order:{cmd:"aid",target}};
    return execute(a,c,+arg,"aid",target);
  }
  if(!guest){
    if(name==="mx-back"&&(!playing||c.dialog==="leave")){
      const ended=leaveMarch(s);c.dialog="";c.focus=c.seat;c.pick=null;c.members=[];changeClock(c);
      return {save:ended.ok,exit:true};
    }
    if(name==="mx-leave"&&playing){c.dialog="leave";return {};}
    if(name==="mx-clock"&&playing){changeClock(c,!c.paused);return {save:true};}
    if(name==="mx-speed"&&playing){c.speed=c.speed>=8?1:c.speed*2;c.last=0;return {save:true};}
    if(name==="mx-resume-all"&&playing){
      for(const t of a.teams)if(canOrder(c,t.i)&&fieldHP(t))orderTeam(a,t.i,"auto");
      c.pick=null;changeClock(c);
      return {save:true,text:"无人指挥的各路由副将推进"};
    }
    if(name==="mx-report"){
      const index=s.reports.findIndex(r=>r.serial===+arg&&r.snapshot?.march);
      if(index<0)return {error:"本场回放已超出最近七战"};
      c.dialog="";changeClock(c,true);
      return {replay:index};
    }
    if(name==="mx-invite"&&playing&&m.roots[+arg]&&+arg!==a.seat&&!c.members.includes(+arg))return {invite:+arg};
    if(name==="mx-takeover"&&c.members.includes(+arg))return {drop:+arg};
  }
  if(playing&&["mx-go","mx-auto","mx-use","mx-hold","mx-aid"].includes(name)){
    if(!canOrder(c,i))return {error:"该路由另一窗口指挥"};
    const cmd=name==="mx-use"?"supply":name==="mx-auto"?(a.teams[i].auto?"hold":"auto"):name.slice(3);
    const target=cmd==="go"?(arg||currentPlace(s,c)):arg;
    if(cmd==="aid")c.dialog="";
    if(guest)return {order:{cmd,target}};
    return execute(a,c,i,cmd,target);
  }
  return {};
}
export function stepMarch(s,c,at){
  const a=s.operation;
  if(!a||a.status!=="active"||c.guest!=null||c.paused||inCouncil(a)||c.dialog&&c.members.length===0){
    c.last=0;return false;
  }
  if(!c.last){c.last=at;return false;}
  const dt=Math.min(2000,Math.max(0,at-c.last));c.last=at;
  c.bank+=dt*c.speed;
  const n=Math.floor(c.bank/1000);
  if(!n)return false;
  c.bank-=n*1000;
  const hero=a.teams[a.seat];
  const manual=c.members.length===0&&!hero.auto;
  const stopAt=manual&&(hero.rallyAt||(hero.task?.to===hero.goal&&hero.task?.end));
  const dtGame=stopAt>a.time?Math.min(n,stopAt-a.time):n;
  const had=!!(hero.task||hero.rallyAt);
  marchSeconds(s,dtGame,true,a.v===2&&!c.members.length);
  if(inCouncil(a)){c.last=0;c.bank=0;}
  if(a.status==="active"&&manual&&had&&!hero.task&&!hero.goal&&fieldHP(hero)){
    changeClock(c,true);c.waiting=true;
  }
  if(a.v===2&&a.status==="active"&&!c.members.length&&!inCouncil(a)&&
     !a.teams.some(t=>t.task||t.rallyAt)&&(!fieldHP(hero)||hero.auto)){
    changeClock(c,true);c.waiting=true;c.regroup=true;
    const help=reliefRoute(a);
    c.focus=help?.i??a.teams.find(t=>fieldHP(t)).i;c.pick=help?.key??null;
  }
  if(a.status!=="active"){c.dialog="";c.pick=null;}
  return true;
}
