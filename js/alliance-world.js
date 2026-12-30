import { makeNpc, encounterSeed, battleFace } from "./state.js?v=97f666ac0abd";
import { simulate } from "./battle.js?v=97f666ac0abd";

export const REGIONS_LIVE=[
  ["liang","西凉银山","mine",23,27,14],["ye","邺城","city",65,20,17],
  ["hexi","河西屯田","farm",39,39,12],["luo","洛阳","city",55,46,22],
  ["dong","东海银山","mine",79,45,15],["cheng","成都","city",28,68,17],
  ["xiang","襄阳","city",49,73,18],["jiang","江东屯田","farm",70,68,12]
].map(([id,name,type,x,y,level])=>({id,name,type,x,y,level}));
export const SITES=Object.fromEntries(REGIONS_LIVE.map(t=>[t.id,t]));
export const YIELDS={city:["军功",12,"merit"],farm:["粮",90,"food"],mine:["银",180,"silver"]};
const numbers=w=>Object.values(w.people);
const corps=(w,id)=>numbers(w).filter(p=>p.guild===id);
const need=(yes,text)=>{if(!yes)throw Error(text);};
const item=(table,id)=>typeof id==="string"&&Object.hasOwn(table,id)?table[id]:null;
export function cleanName(text,n=8){
  const s=typeof text==="string"?text.trim():"";
  need(s&&s.length<=n&&/^[\p{L}\p{N}·_-]+$/u.test(s),"请用 1–"+n+" 个汉字、字母或数字");
  return s;
}
export function noteWorld(w,at,line){
  w.news.unshift({at,line});w.news.length=Math.min(18,w.news.length);
}
export function fund(p,reward){
  for(const [k,v] of Object.entries(reward))p.bank[k]=(p.bank[k]||0)+v;
}
export function logBattle(w,person,title,at,snap){
  person.reports.unshift({key:"r"+(++w.seq),at,title,win:snap.win,draw:snap.draw,snap});
  if(person.reports.length>7)person.reports.pop();
}
function garrison(t){
  const {level:l,type}=SITES[t.id];
  const ids=type==="city"?["hz_wall","hn_rider","hz_bow","hn_drum"]:type==="mine"?["hz_pike","hz_bolt","hn_watch"]:["hn_watch","hn_bow","hn_drum"];
  return ids.map((id,i)=>makeNpc(id,l,[2,1,3,5][i],175+11*l));
}
function fight(w,attack,defend,site,at,phase){
  const toSide=(line,tag)=>line.map(u=>({...u,uid:tag+u.pos}));
  const left=toSide(attack.units,"A"),right=toSide(defend.units,"B");
  const seed=encounterSeed("border-"+site.id,++w.seq,left,right);
  const battle=simulate(left,right,seed),win=battle.winner==="attacker",draw=battle.winner==="draw";
  const title=SITES[site.id].name+" · "+phase+" · "+w.people[attack.id].name+" 对 "+(w.people[defend.id]?.name||"守军");
  const snap={kind:"battle",title,stage:"hanzhong",win,draw,replay:true,rounds:battle.rounds,
    left:left.map(battleFace),right:right.map(battleFace),events:battle.log,lines:battle.log.map(e=>e.text),rewards:[]};
  logBattle(w,w.people[attack.id],title,at,snap);
  // Everyone watches the same replay with the attackers on the left.
  if(defend.id)logBattle(w,w.people[defend.id],title,at,snap);
  return {win,draw,left:battle.A.filter(u=>u.hp>0),right:battle.B.filter(u=>u.hp>0)};
}
function takeSite(w,t,who,at){
  t.owner=who.guild;t.guard=who.id;t.units=structuredClone(who.units||who.army.units);
  t.since=at;t.paid=at;t.progress={};t.shield=at+60000;
  noteWorld(w,at,w.guilds[t.owner].name+" 夺取"+SITES[t.id].name+"，"+w.people[t.guard].name+" 驻防");
}
export function guildWork(w,p,value,at,key){
  const g=w.guilds[p.guild];if(!g)return;
  p.contribution+=value;g.points+=value;
  const m=g.mission;
  if(!m||m.done||key&&key!==m.site)return;
  m.work=Math.min(100,m.work+value);
  if(m.work>=100&&w.towns[m.site].owner===g.id){
    m.done=true;
    for(const member of corps(w,g.id))fund(member,{soul:10,merit:100,silver:500});
    noteWorld(w,at,g.name+" 完成军令「据守"+SITES[m.site].name+"」· 全团领赏");
  }
}
function accrue(w,now){
  for(const t of Object.values(w.towns)){
    if(!t.owner)continue;
    const minutes=Math.floor((now-t.paid)/60000);
    if(minutes<=0)continue;
    const [,amount,key]=YIELDS[SITES[t.id].type];
    for(const p of corps(w,t.owner)){
      const ticks=Math.min(minutes,Math.floor((now-p.joined)/60000));
      p.stock[key]=Math.min(120*amount,(p.stock[key]||0)+Math.max(0,ticks)*amount);
    }
    t.paid+=minutes*60000;
  }
}
export function warAt(at,delay){
  if(delay==="evening"){
    const day=86400000,evening=Math.floor((at+8*3600000)/day)*day+13*3600000;
    return evening-at>=60000?evening:evening+day;
  }
  need([1,5,15,30,60].includes(delay),"请选择开战时间");
  return at+delay*60000;
}
function joinWar(w,war,p){
  const side=war.attacker===p.guild?"red":war.defender===p.guild?"blue":"";
  need(side,"本团未参与这场会战");
  need(!w.wars.some(x=>x.red.concat(x.blue).some(u=>u.id===p.id)),"已报名其他会战");
  need(war[side].length<8,"本方席位已满");
  war[side].push({id:p.id,guild:p.guild,units:structuredClone(p.army.units)});
}
function resolveWar(w,war){
  const t=w.towns[war.site],at=war.at;
  const red=structuredClone(war.red),blue=structuredClone(war.blue);
  if(!blue.length)blue.push({id:t.guard,units:t.units||garrison(t)});
  const rounds=[];
  while(red.length&&blue.length){
    const a=red[0],b=blue[0],r=fight(w,a,b,t,at,"会战");
    rounds.push({a:a.id,b:b.id,win:r.win,draw:r.draw});
    // Surviving troops face the next army. A draw retires both columns.
    if(r.win||r.draw)blue.shift();else b.units=r.right;
    if(!r.win)red.shift();else a.units=r.left;
  }
  const win=red.length>0;
  if(win)takeSite(w,t,war.red.find(u=>u.id===red[0].id),at);
  else t.shield=at+60000;
  for(const u of [...war.red,...war.blue]){
    const p=w.people[u.id],victory=win===(u.guild===war.attacker);
    fund(p,{merit:victory?125:40,soul:victory?6:2});
    guildWork(w,p,victory?45:20,at,t.id);
  }
  const headline=w.guilds[war.attacker].name+" · "+SITES[war.site].name+(win?" 攻下":" 攻城受阻");
  noteWorld(w,at,headline);
  w.history.unshift({at,headline,win,rounds});
  if(w.history.length>8)w.history.pop();
}
// Resolve due events in chronological order, including while the host was
// offline. Pay the old owner up to the transfer before switching ownership.
export function advanceWorld(w,now){
  while(w.wars.length&&w.wars[0].at<=now){
    const next=w.wars.shift();accrue(w,next.at);resolveWar(w,next);
  }
  accrue(w,now);
}
function enroll(w,p,g,at){
  p.guild=g.id;p.joined=at;p.contribution=0;
  for(const other of Object.values(w.guilds))other.pending=other.pending.filter(id=>id!==p.id);
  noteWorld(w,at,p.name+" 加入 "+g.name);
}
export function worldAction(w,p,c,at){
  const g=w.guilds[p.guild],target=item(w.towns,c.site),person=item(w.people,c.who);
  const isLead=g&&(g.lead===p.id||g.deputy===p.id);
  if(c.kind==="found"){
    need(!g,"已加入军团");
    const name=cleanName(c.name);
    need(!Object.values(w.guilds).some(x=>x.name===name),"已有同名军团");
    const id="g"+(++w.seq);
    const guild=w.guilds[id]={id,name,lead:p.id,deputy:null,pending:[],points:0,mission:null,messages:[]};
    enroll(w,p,guild,at);return "军团已建立";
  }
  if(c.kind==="apply"){
    const other=item(w.guilds,c.guild);
    need(!g&&other,"不能申请此军团");
    if(!other.pending.includes(p.id))other.pending.push(p.id);
    return "已递交入团申请";
  }
  need(g,"请先创立或加入军团");
  if(c.kind==="approve"||c.kind==="reject"){
    need(isLead&&person&&g.pending.includes(person.id)&&!person.guild,"没有待审批的申请");
    if(c.kind==="approve")enroll(w,person,g,at);
    else g.pending=g.pending.filter(id=>id!==person.id);
    return "申请已处理";
  }
  if(c.kind==="promote"){
    need(g.lead===p.id&&person&&person.guild===g.id&&person!==p,"只有军团长可以任免副将");
    g.deputy=g.deputy===person.id?null:person.id;return "职务已更新";
  }
  if(c.kind==="notice"){
    const line=typeof c.line==="string"?c.line.trim():"";
    need(line&&line.length<=64,"请输入 1–64 字军情");
    g.messages.unshift({name:p.name,at,line});g.messages.length=Math.min(16,g.messages.length);
    return "军情已发至本团";
  }
  if(c.kind==="disband"){
    need(g.lead===p.id&&corps(w,g.id).length===1,"须先移交团长或等其他成员离开");
    need(!w.wars.some(x=>x.attacker===g.id||x.defender===g.id),"本团会战结束后方可解散");
    for(const t of Object.values(w.towns)){
      delete t.progress[g.id];
      if(t.owner===g.id)w.towns[t.id]={id:t.id,owner:null,guard:null,progress:{},shield:0};
    }
    fund(p,p.stock);p.stock={};p.guild=null;p.contribution=0;
    delete w.guilds[g.id];noteWorld(w,at,g.name+" 已解散");
    return "军团已解散，库存已结清";
  }
  if(c.kind==="leaveGuild"){
    need(g.lead!==p.id,"请先移交团长");
    need(!w.wars.some(x=>x.red.concat(x.blue).some(u=>u.id===p.id)),"会战结束后方可离团");
    need(!Object.values(w.towns).some(t=>t.guard===p.id),"请让同袍接防后再离团");
    if(g.deputy===p.id)g.deputy=null;
    fund(p,p.stock);p.stock={};p.guild=null;p.contribution=0;return "已离开军团，库存已结清";
  }
  if(c.kind==="transfer"){
    need(g.lead===p.id&&person&&person!==p&&person.guild===g.id,"请选择本团成员");
    g.lead=person.id;g.deputy=null;return "团长已移交";
  }
  if(c.kind==="harvest"){
    need(Object.values(p.stock).some(Boolean),"暂无产出，每分钟入库一次");
    fund(p,p.stock);p.stock={};return "领地产出已送入军需库";
  }
  if(c.kind==="enlist"){
    const war=w.wars.find(x=>x.id===c.id);
    need(war,"会战已截止");joinWar(w,war,p);return "已锁定当前阵容";
  }
  need(target,"请选择城池或资源点");
  const t=target,site=SITES[t.id],booked=w.wars.some(x=>x.site===t.id);
  if(c.kind==="mission"){
    need(isLead,"请由团长或副将下令");
    need(!g.mission||g.mission.site!==t.id,"请改选其他目标");
    need(!g.mission||g.mission.done,"须先完成本团军令");
    g.mission={site:t.id,work:0,done:false};
    return "军令已下达";
  }
  if(c.kind==="guard"){
    need(t.owner===p.guild,"此处不是本团领地");
    need(t.guard!==p.id||at>=p.nextGuard,"换防冷却中");
    if(t.guard!==p.id&&at>=p.nextGuard){guildWork(w,p,15,at,t.id);p.nextGuard=at+60000;}
    t.guard=p.id;t.units=structuredClone(p.army.units);
    return "驻防军已更新";
  }
  need(t.owner!==p.guild&&!booked,"本团已控制或已约战");
  need(t.shield<=at,"该地暂受免战保护");
  if(c.kind==="declare"){
    need(isLead,"只有团长或副将可以宣战");
    need(!w.wars.some(x=>x.attacker===g.id),"本团已有进攻会战");
    const war={id:"w"+(++w.seq),site:t.id,attacker:g.id,defender:t.owner,at:warAt(at,c.delay),red:[],blue:[]};
    joinWar(w,war,p);w.wars.push(war);w.wars.sort((a,b)=>a.at-b.at);
    noteWorld(w,at,g.name+" 宣战 "+site.name);return "已集结 · 阵容已锁定";
  }
  need(c.kind==="assault"&&!t.owner,"争夺其他军团的领地须先宣战");
  need(at>=p.nextAssault,"出击冷却中");
  const r=fight(w,{id:p.id,units:p.army.units},{id:null,units:garrison(t)},t,at,"攻城");
  p.nextAssault=at+18000;
  if(r.win){
    t.progress[g.id]=(t.progress[g.id]||0)+50;
    if(t.progress[g.id]>=100)takeSite(w,t,p,at);
    guildWork(w,p,30,at,t.id);
    fund(p,{merit:20});
  }
  return r.win?(t.owner?"已占领"+site.name:"占有度 +50%，再胜一次可占领"):"攻城受阻，请查看战报";
}
