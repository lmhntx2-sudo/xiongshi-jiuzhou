import { GENERAL } from "./data.js?v=97f666ac0abd";
import { arm, place, pickForm } from "./state.js?v=97f666ac0abd";
import { reserveFirst, refreshReserves, awaken, changePath, seatsFor, fieldLimit } from "./strategy.js?v=97f666ac0abd";
import { RAIDS, raidTier, canSend, bestTeam, startRaid, marchRaid, leaveRaid, resupplyRaid, reserveInto } from "./legion.js?v=97f666ac0abd";

export const TABS=[["march","协同战役"],["raid","军团副本"],["array","布阵"],["wake","武将觉醒"],["reports","战报"]];
export const LINEUPS=[
  ["鼓舞突击",["caiyan","liubiao","gongsunzan","jiaxu","xurong"]],
  ["铁壁反攻",["huaxiong","liubiao","gongsunzan","huatuo","jiaxu"]],
  ["双鼓齐鸣",["caiyan","liubiao","pw_wu_53","gongsunzan","jiaxu"]],
];
const ok=(text="")=>({ok:true,text});
const error=error=>({ok:false,error});
const known=(s,id)=>s.generals.some(u=>u.id===id);
export function selectedRoute(s) {
  if(s.raid)return raidTier(s.raid.route,s.raid.elite===true);
  const hard=s.raidElite===true;
  const selected=raidTier(s.raidChoice,hard);
  if(selected)return selected;
  const size=Object.keys(s.formation.slots).length;
  const ready=RAIDS.filter(r=>s.cleared[r.gate]).map(r=>raidTier(r.id,hard)).filter(r=>r.recommended<=size).reverse();
  return ready.find(r=>!s.raidRecord?.[r.key]?.wins)||ready[0]||raidTier(RAIDS[0].id);
}
export function commandState(s,tab="raid",id) {
  return {tab,team:bestTeam(s.raid),selected:known(s,id)?id:Object.values(s.formation.slots)[0]||s.mainGeneral,
    targeting:false,step:0,report:0,slot:null,query:"",forecast:false,confirm:"",focus:null};
}
export function swapInRaid(s,from,to) {
  const a=s.raid, mask=a&&seatsFor(a.formation);
  if(!a||a.status!=="active"||s.result||!mask.includes(from)||!mask.includes(to))return error("选取本阵亮起的位置");
  const u=a.teams[0].find(v=>v.pos===from), dest=a.teams[0].find(v=>v.pos===to);
  if(!u?.hp)return error("请先选取我军武将");
  if(dest)dest.pos=from;
  u.pos=to;
  a.teams[0].sort((a,b)=>a.pos-b.pos);
  return ok("已调整本次远征阵位");
}

function arrange(s,gid,p) {
  if(p===0 && Object.keys(s.formation.slots).length<=1)return error("至少留一人守阵");
  const draft={...s,formation:{...s.formation,slots:{...s.formation.slots}},news:[]};
  const change=place(draft,gid,p);
  if(!change.ok)return change;
  const set=arm(draft);
  if(!set.ok)return set;
  s.formation=draft.formation;
  return ok(p?"阵位已保存":"已撤下"+GENERAL[gid].name);
}
export function commandChoice(s,c,name,arg="",arg2="") {
  const a=s.raid, pos=+arg, who=c?.selected;
  if(!c||s.result) return error("请先结束本次交战");
  if(name==="war-tab"&&TABS.some(([k])=>k===arg)) {
    c.tab=arg;c.confirm="";c.targeting=false;c.focus=null;c.slot=null;c.forecast=false;c.query="";
    return ok();
  }
  if(name==="war-route" && !a && RAIDS.some(r=>r.id===arg)) {
    s.raidChoice=arg;c.team=0;c.focus=null;c.forecast=false;return ok();
  }
  if(name==="war-tier"&&!a && ["elite","standard"].includes(arg) && selectedRoute(s).toggle){
    s.raidElite=arg==="elite";c.focus=null;c.forecast=false;
    return ok();
  }
  if(name==="war-confirm"&&["","quit","art","guard"].includes(arg)){c.confirm=arg;return ok();}
  if(name==="war-select"&&known(s,arg)){
    c.selected=arg;c.targeting=true;c.confirm="";return ok();
  }
  if(name==="war-cell"){
    const at=s.formation.slots[pos];
    if(at&&(!c.targeting||at===who)) {
      c.selected=at;c.targeting=!c.targeting;return ok();
    }
    if(!c.targeting)return error("先选一名武将，再点空位或友军");
    const out=arrange(s,who,pos);
    if(out.ok)c.targeting=false;
    return out;
  }
  if(name==="war-bench"&&Object.values(s.formation.slots).includes(who)) {
    c.targeting=false;return arrange(s,who,0);
  }
  if(name==="war-reserve")return reserveFirst(s,who);
  if(name==="war-arm")return arm(s);
  if(name==="war-form"&&Object.hasOwn(s.forms,arg)) {
    const out=pickForm(s,arg);
    if(!out.ok)return out;
    c.targeting=false;
    if(!Object.keys(s.formation.slots).length)return ok("请选一人出阵");
    return arm(s);
  }
  if(name==="war-template"&&LINEUPS[pos]) {
    const [label,ids]=LINEUPS[pos];
    if(!ids.every(id=>known(s,id))||fieldLimit(s,"yulin")<5)return error("尚未集齐武将或五人阵位");
    s.formation.id="yulin";
    s.formation.slots=Object.fromEntries([1,2,3,5,8].map((p,j)=>[p,ids[j]]));
    refreshReserves(s);
    c.selected=ids[0];c.targeting=false;
    arm(s);
    return ok("已采用"+label);
  }
  if(name==="war-wake"){c.confirm="";return awaken(s,who,arg);}
  if(name==="war-switch")return changePath(s,who);
  if(name==="war-team"&&[0,1,2].includes(pos)){
    c.team=pos;c.focus=null;c.slot=null;c.confirm="";
    return ok();
  }
  if(name==="war-peek"){c.forecast=!c.forecast;return ok();}
  if(name==="war-focus"){
    if(arg2==="home" && a?.status==="active" && c.team===0 && c.slot!==null){
      const old=c.slot;c.slot=null;c.focus=null;
      if(old===pos)return ok();
      return swapInRaid(s,old,pos);
    }
    c.focus=arg2+":"+arg;
    if(arg2==="home" && a?.status==="active" && c.team===0 && a.teams[0].some(u=>u.pos===pos&&u.hp>0))c.slot=pos;
    else c.slot=null;
    return ok();
  }
  if(name==="war-reinforce"){
    const added=reserveInto(s,arg,+arg2);
    if(added.ok){c.team=0;c.focus=null;c.slot=null;}
    return added;
  }
  if(name==="war-ration")return resupplyRaid(s,c.team,arg);
  if(name==="war-go"){
    if(![0,1,2].includes(c.team))return error("请先选择一部出战");
    if(!a){
      const start=startRaid(s,selectedRoute(s).id);
      if(!start.ok)return start;
    }
    if(!canSend(s.raid,c.team))return error("该部已损尽或正在休整，请改派援军");
    const fight=marchRaid(s,c.team);
    if(fight.ok){
      c.team=bestTeam(s.raid);c.focus=null;c.slot=null;c.forecast=false;c.confirm="";
    }
    return fight;
  }
  if(name==="war-leave"){
    c.confirm="";c.team=0;c.focus=null;c.slot=null;c.forecast=false;
    return leaveRaid(s);
  }
  if(name==="war-open-report" && s.reports[pos]?.snapshot) {
    c.report=pos;c.step=0;c.tab="reports";return ok();
  }
  if(name==="war-turn"){c.step=Math.max(0,pos||0);return ok();}
  if(name==="war-watch" && s.reports[c.report]?.snapshot) {
    s.result={...s.reports[c.report].snapshot,replay:true,sourceIndex:c.report};
    return ok();
  }
  return error("该操作当前不可用");
}
