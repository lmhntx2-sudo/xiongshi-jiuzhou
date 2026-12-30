import { FORMATION, GENERAL, portraitSrc } from "./data.js?v=97f666ac0abd";
import { THEATRES, THEATRE_LIST, PACKS, SUPPLIES, fieldHP, maxFieldHP, marchLabel, LAND } from "./march-maps.js?v=97f666ac0abd";
import { activePower, approach, marchColumn, remaining } from "./march.js?v=97f666ac0abd";
import { formationAt, supportInReach, seals } from "./march-tactics.js?v=97f666ac0abd";
import { battlefield } from "./march-ui.js?v=97f666ac0abd";
import { REGIONS_LIVE, SITES, YIELDS, warAt } from "./alliance-world.js?v=97f666ac0abd";
const e=x=>String(x??"").replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
const b=(action,body,arg="",cls="",off=false,two="")=>`<button data-act="lg-${action}" data-arg="${e(arg)}" data-arg2="${e(two)}" type="button" class="wc-btn ${cls}" ${off?"disabled":""}>${body}</button>`;
const tab=(k,text,on)=>`<button data-act="lg-page" data-arg="${k}" type="button" aria-pressed="${on}">${text}</button>`;
const icon=k=>`<img alt="" src="assets/art/realm/${k}.webp">`;
const face=id=>`<img src="${portraitSrc(id)}" alt="" data-crest="${e(GENERAL[id]?.name?.[0])}">`;
const list=(xs,f)=>xs.map(f).join("");
const fmt=x=>Math.max(0,Math.ceil(x));
const ms=t=>Math.floor(fmt(t)/60)+":"+String(fmt(t)%60).padStart(2,"0");
const stamp=at=>new Date(at+28800000).toISOString().slice(5,16).replace("T"," ");
const typeLabel={farm:"屯田",mine:"银矿",city:"城池"};
const goods={silver:"银",merit:"军功",food:"粮",tokens:"疾符",soul:"将魄"};
const value=r=>Object.entries(r||{}).filter(([,v])=>v).map(([k,v])=>goods[k]+" "+v).join("　")||"暂无";
const label=(x,defaultName="守军")=>e(x?.name||defaultName);
const section=(title,body,other="")=>`<section class="lg-pane"><header><h2>${title}</h2>${other}</header>${body}</section>`;
const row=(left,right)=>`<div class="lg-row"><div>${left}</div>${right}</div>`;
const blank=x=>`<p class="lg-empty">${x}</p>`;
const textInput=(name,help,limit=8,val="")=>`<input name="lg-${name}" placeholder="${e(help)}" aria-label="${e(help)}" maxlength="${limit}" autocomplete="off" value="${e(val)}">`;
function officers(army,compact=false){
  if(!army?.units)return blank(e(army?.error||"没有可用部队"));
  return `<div class="lg-portraits ${compact?"mini":""}">${list(army.units,u=>`<div title="${e(GENERAL[u.id]?.name)} · ${u.pos} 号位 · ${u.hp} 兵">${face(u.id)}<span>${e(GENERAL[u.id]?.name)}</span>${compact?"":`<small>${u.level} 级</small>`}</div>`)}</div>`;
}
function identity(v){
  return `<div class="lg-id"><b>${v.hosted?"主机战区":"本机战区"}</b>${v.data?`<span>${label(v.data.people[v.data.me.id])}</span>`:""}${b("back","返回军营","","minor")}</div>`;
}
function join(v){
  const army=v.army;
  return `<main class="lg-intro">
    <div class="lg-poster"><span>共守山河　·　同征九州</span><h1>九州联军</h1>
    <p>各领一军，分路合围。与同袍争城、夺矿、守田。</p></div>
    <div class="lg-scroll"><div class="lg-intro-head">${icon("insignia-lion")}<div><small>${v.hosted?"主机战区 · 主机保存战局":"本机战区 · 存档在浏览器"}</small><h2>登记出征阵容</h2></div></div>
    ${officers(army)}
    <p>${army.error?"在军营布阵并补足兵力，即可带队入场。":`${e(FORMATION[army.form].name)} · ${army.units.length} 将 · ${army.units.reduce((n,u)=>n+u.hp,0)} 兵`}</p>
    ${army.error?"":`<label>战区名号${textInput("name","公开给本战区玩家的名号",8,v.name)}</label>`}
    <div class="lg-line">${b("array","调整阵型")}${b("register","领兵入营","","primary",!!army.error||v.sending)}</div>
    <small>${v.hosted?"用同一浏览器和存档返回。其他玩家可在另一浏览器取名入营。":"同一浏览器内的玩家共享战局。"}${v.preview?" 单人试联机，入营后点「第二席」。":""} 战利品各自入账。</small>
    ${v.problem?b("refresh","重新连接"):""}</div></main>`;
}
function nav(v){
  const d=v.data;
  const pages=[["hall",d?.room?"我的队伍":"联军战役"],["world","九州舆图"],["guild","军团"],["wars","会战"],["reports","战报"]];
  return `<header class="lg-bar"><div class="lg-logo">${icon("insignia-lion")}<b>九州联军</b></div>
    ${d?`<nav aria-label="联军">${list(pages,([k,text])=>tab(k,text+(k==="wars"&&d.wars.length?" "+d.wars.length:""),v.tab===k))}</nav>`:""}
    ${identity(v)}</header>`;
}
function peopleLine(d,ids){return ids.map(id=>label(d.people[id])).join("、")||"暂无";}
function extraSeats(v){
  if(!v.preview)return "";
  return `<div class="lg-line lg-seats"><small>本机试战</small>${list([1,2,3].filter(i=>i!==v.instance),i=>b("other",["","第一席","第二席","第三席"][i],i,"minor"))}</div>`;
}
function myArmy(v){
  const d=v.data,me=d.people[d.me.id],a=me.army;
  return section("出征阵容",officers(a)+`<p>${e(FORMATION[a.form]?.name)}　${a.units.reduce((n,u)=>n+u.hp,0)} 兵</p>
    <div class="lg-line">${b("array","布阵","","",!!d.room&&d.room.state!=="lobby")}${b("sync","更新阵容","","",!!v.army.error||!!d.room&&d.room.state!=="lobby")}</div>
    ${v.army.error?blank(e(v.army.error)):""}<div class="lg-note">下次出征使用上方阵容。变更布阵或补兵后，点「更新阵容」。</div>${extraSeats(v)}`,`<small>府城 ${a.level} 级</small>`);
}
function signal(room){
  return `<div class="lg-signal"><div>${list(room.lines.slice(0,3),l=>`<p><b>${e(l.name)}</b>　${e(l.line)}</p>`)||"<small>队内传令仅本队可见。</small>"}</div>
  <div class="lg-line">${textInput("signal","与队友约定进军路线",48)}${b("signal","传令")}</div></div>`;
}
function roomList(d){
  if(!d.lobbies.length)return "";
  return section("待出发的队伍",list(d.lobbies,x=>{
    const m=THEATRES[x.map],n=x.seats.filter(Boolean).length;
    return row(`<b>${m.name}</b> · ${label(d.people[x.host])}　${n} / ${m.roots.length}`,
      `<div class="lg-line">${list(x.seats,(id,i)=>id?"":b("join","加入"+m.labels[i],x.id,"",!d.people[d.me.id].army.access.includes(m.id),i))||"<small>已满</small>"}</div>`);
  }));
}
function lobby(v){
  const d=v.data,r=d.room,m=THEATRES[r?.map||v.map],me=d.people[d.me.id],id=me.id;
  const seat=r?r.seats.indexOf(id):v.seat;
  const allowed=me.army.access.includes(m.id),ready=r?.ready[id],all=r?.seats.filter(Boolean).every(uid=>r.ready[uid]&&d.people[uid].online);
  const start=r?r.host===id?b("start","全军出发","","primary",!all):"<small>等待主帅开战</small>":b("create","召集队伍","","primary",!allowed||d.me.orders<d.me.cost);
  const banner=`<div class="lg-briefing" style="background-image:linear-gradient(90deg,#061d20fa,#10272e66),url(assets/art/expedition/${m.id}.webp)">
      <small>${r?label(d.people[r.host])+" 领军":"分路进军"}　·　${m.motto}</small>
      <h1>${m.name}</h1><p>${m.goal}</p>
      <div>${m.roots.length} 路　·　推荐 ${m.recommended} 级　·　限时 ${ms(m.limit)}　·　${r?.speed||v.speed} 倍速</div></div>`;
  const slots=list(m.labels,(name,i)=>{
    const u=r?d.people[r.seats[i]]:i===seat?me:null;
    const own=i===seat,locked=!!u&&!!r;
    const buttons=own?(ready?"已准备":"本阵"):locked?`${!u.online?"暂离":r.ready[u.id]?"已准备":"待准备"} ${r.host===id?b("remove","移出",u.id,"minor"):""}`:b("seat","选此路",i,"minor");
    return `<div class="lg-lane ${own?"own":""}"><strong>${name}</strong><div>${u?`<b>${label(u)}</b><small> ${e(FORMATION[u.army.form].name)}</small>`:"<small>空位 · 出发时由援军接手</small>"}</div>
      ${u?officers(u.army,true):'<div class="lg-empty-army">—</div>'}<div>${buttons}</div></div>`;
  });
  return `<div class="lg-split"><div class="lg-stack">
    ${r?"":roomList(d)}
    <section class="lg-pane lg-staging">${r?"":`<div class="lg-tabs">${list(THEATRE_LIST,k=>b("map",k.name,k.id,k.id===v.map?"active":"minor"))}</div>`}
    ${banner}${slots}
    ${allowed?"":blank("需先攻克"+m.unlock+"，再更新阵容")}
    <div class="lg-line lg-launch">${r?b("leave","离队","","minor")+b("ready",ready?"取消准备":"准备",ready?"0":"1",ready?"":"active"):
      `<span>行军</span>${list([1,2,4],s=>b("speed",s+"×",s,s===v.speed?"active":"minor"))}`}
      ${start}</div>
    <small>${r?"所有玩家准备后由主帅开战。缺席路线由援军推进。队伍保留 30 分钟。":"可以独自领军，也可等同一战区的玩家加入。每次只走一步，计时不中断。"}</small>
    ${r?signal(r):""}</section></div>
    <div class="lg-stack">${myArmy(v)}${section("联军行令",`<p>本次每人 ${d.me.cost} 令　·　可用 ${d.me.orders} / 12</p>
    <small>每人每次出征独立扣令。每 5 分钟恢复 1 令，消耗从 1 令递增至 6 令，香港时间 05:00 重计。每人至少完成一步才能领胜利奖。</small>
    <div class="lg-note">三星 ≤ ${ms(m.marks[0])}　双星 ≤ ${ms(m.marks[1])}<br>${e(m.intro)}</div>`)}
    </div></div>`;
}
function guild(v){
  const d=v.data,me=d.people[d.me.id],g=d.guilds[me.guild],people=Object.values(d.people);
  const count=id=>people.filter(p=>p.guild===id);
  if(!g)return `<div class="lg-duo"><div class="lg-stack">
    <div class="lg-banner"><small>同袍聚义　·　共守一城</small><h1>招兵买马</h1><p>发起会战，集结援军。占领田矿，全团各自收取物资。</p></div>
    ${section("创立军团",`<div class="lg-line">${textInput("guild","军团名，最多 8 字")}${b("found","创立","","primary")}</div><small>军团长可任命副将，审批新成员并指定共同目标。</small>`)}
    ${extraSeats(v)}</div>${section("申请入团",list(Object.values(d.guilds),x=>row(
      `<b>${label(x)}</b>　${count(x.id).length} 人<p>团长 ${label(d.people[x.lead])}　战功 ${x.points}</p>`,
      b("apply",x.pending.includes(me.id)?"已申请":"申请",x.id,"",x.pending.includes(me.id))))||blank("尚无军团。率先树起你的旗号。"))}</div>`;
  const lead=g.lead===me.id,officer=lead||g.deputy===me.id;
  const role=p=>p.id===g.lead?"团长":p.id===g.deputy?"副将":"成员";
  const mission=g.mission;
  const members=count(g.id).sort((a,b)=>b.contribution-a.contribution);
  return `<div class="lg-duo"><div class="lg-stack">
    <div class="lg-banner"><small>${role(me)}　·　${members.length} 人　·　战功 ${g.points}</small><h1>${label(g)}</h1>
      <p>领地　${Object.values(d.towns).filter(t=>t.owner===g.id).map(t=>SITES[t.id].name).join("、")||"尚未占领"}</p></div>
    ${officer&&g.pending.length?section("入团申请",list(g.pending,id=>row(label(d.people[id]),
      `<div class="lg-line">${b("approve","接纳",id)}${b("reject","婉拒",id,"minor")}</div>`))):""}
    ${section("军团名册",list(members,p=>row(`<b>${label(p)}</b>　<small>${role(p)} · ${p.online?"在线":"离线"} · 贡献 ${p.contribution}</small>`,
      lead&&p.id!==me.id?`<div class="lg-line">${b("promote",g.deputy===p.id?"卸任":"任命副将",p.id)}${b("transfer","移交",p.id,"minor")}</div>`:""))+
      (lead?members.length===1?b("disband","解散军团","","minor"):"":b("leaveGuild","离团","","minor")))}
    ${extraSeats(v)}</div>
    <div class="lg-stack">${section("共同军令",mission?`<h3>据守${SITES[mission.site].name}　${mission.done?"已完成":mission.work+" / 100"}</h3>
    <div class="lg-meter"><i style="width:${mission.work}%"></i></div>
    <p>${mission.done?"全员已获 500 银、100 军功和 10 将魄。":"占据目标并积累 100 战功。攻城、换防、会战或联军通关都可推进。全团每人得 500 银、100 军功和 10 将魄。"}</p>
    ${b("goto","查看目标",mission.site)}`:`<p>团长或副将可在舆图指定城池、田地或银矿，交由全团合力攻守。</p>${b("page","前往舆图","world")}`)}
    ${section("团内军情",`<div class="lg-line">${textInput("dispatch","仅本团可见，最多 64 字",64)}${b("notice","传令")}</div>
    ${list(g.messages,m=>row(`<small>${stamp(m.at)} · ${e(m.name)}</small><p>${e(m.line)}</p>`,""))||blank("尚无军情。") }`)}</div></div>`;
}
function wars(v){
  const d=v.data,p=d.people[d.me.id];
  const member=d.wars.some(w=>w.red.includes(p.id)||w.blue.includes(p.id));
  const active=list(d.wars,w=>{
    const inside=[...w.red,...w.blue].includes(p.id),can=p.guild&&(p.guild===w.attacker||p.guild===w.defender);
    return section(SITES[w.site].name,`<p>香港时间 ${stamp(w.at)} 开战</p>
      <h3>攻 · ${label(d.guilds[w.attacker])}　${w.red.length} / 8</h3><p>${peopleLine(d,w.red)}</p>
      <h3>守 · ${label(d.guilds[w.defender],"驻军")}　${w.blue.length} / 8</h3><p>${w.blue.length?peopleLine(d,w.blue):"无人报名则由驻军应战"}</p>
      <div class="lg-line">${b("goto","查勘领地",w.site)}${can?b("enlist",inside?"已报名":"率军参战",w.id,"primary",member):""}</div>`,
      `<strong>${ms((w.at-d.at)/1000)}</strong>`);
  });
  return `<div class="lg-duo"><div class="lg-stack">
    ${section("会战集结",`<p>团长或副将在舆图宣战。双方各出至多八支军队，按报名顺序交锋。胜者以余兵迎下一阵，平局双方退场。守方守住平局。</p>
      <small>报名后阵容锁定，离线也能参战。胜者每人 125 军功、6 将魄，失利每人 40 军功、2 将魄。</small>
      ${b("page","前往舆图","world")}`)}
    ${active||blank("暂无待开战的场次。")}</div>
    <div class="lg-stack">${section("战史",list(d.history,x=>row(`<small>${stamp(x.at)}</small><p><b>${e(x.headline)}</b></p>
      ${list(x.rounds,r=>`<p>${label(d.people[r.a])} 对 ${label(d.people[r.b])}　${r.win?"攻胜":r.draw?"平局":"守胜"}</p>`)}`,""))||blank("开战后将在这里记录双方的交锋。"))}
    ${myArmy(v)}</div></div>`;
}
function reports(v){
  const d=v.data;
  return `<div class="lg-duo"><div class="lg-stack">${section("我的战报",`<small>最近七场个人交锋。攻方在左，战报标注攻方结果。回放不重复发放收益。</small>
    ${list(d.me.reports,x=>row(`<small>${stamp(x.at)} · ${x.draw?"平局":x.win?"攻胜":"守胜"}</small><p>${e(x.title)}</p>`,b("replay","回放",x.key)))||blank("进军战役或争夺领地后，可在此观看逐招回放。")}`)}
    </div><div class="lg-stack">${section("联军战绩",list(THEATRE_LIST,m=>{
      const best=d.me.clears[m.id];
      return row(m.name,best?`<b>${"★".repeat(best.stars)}　${best.wins} 胜　最快 ${ms(best.time)}</b>`:"<small>尚未取胜</small>");
    })+`<small>战区累计入账</small><p>${value(d.me.bank)}</p>`)}${news(d)}</div></div>`;
}
function current(v){
  const a=v.data.room.field,m=THEATRES[a.id],t=a.teams.find(x=>x.owner===v.data.me.id);
  const held=k=>a.teams.some(q=>q!==t&&fieldHP(q)&&(q.loc===k||q.task?.to===k));
  const here=m.nodes[t.loc],next=m.lanes[t.i][m.lanes[t.i].indexOf(t.loc)+1];
  const options=here.near.filter(k=>!held(k));
  const key=t.task?.to||v.picked||(options.includes(next)?next:options.find(k=>remaining(a,m.nodes[k]))||options[0]);
  const n=m.nodes[key];
  const edge=n&&!held(n.key)?approach(a,t.loc,n.key,t):null;
  return {t,a,m,options,n,edge};
}
const targetName=(a,n)=>a.taken[n.key]?LAND[n.ground][0]:marchLabel(n);
function fieldActions(v,info){
  const {t,a,m,options,n,edge}=info,free=!t.task&&!t.refitAt;
  const active=activePower(a,t);
  const nearby=list(options,k=>b("pick",targetName(a,m.nodes[k])+" "+k,k,n?.key===k?"active":"minor"));
  const rate=fmt(t.resupplyReady-a.time);
  if(!fieldHP(t)){
    if(t.rallyAt)return blank("重整中，"+(t.rallyAt-a.time)+" 秒后归队");
    return t.awaitingReserve&&a.reserves?`<h3>前军败退</h3>${b("recover","重整 · 36 秒恢复 65%","reform")}${b("recover","驰援 · 12 秒恢复 85% · 耗 1 符","rapid","",seals(a)<1)}`:blank("本路已无援兵。其他队伍仍可完成目标。");
  }
  let command="";
  if(!free){
    const task=t.task;
    const dur=(t.refitAt||task.end)-a.time;
    command=`<div class="lg-cool"><h3>${task?((task.combat?"交战 · ":"行军 · ")+marchLabel(m.nodes[task.to])):"原地征补"}　${dur} 秒</h3>
    <div class="lg-meter"><i style="width:${100-100*dur/(task?.seconds||22)}%"></i></div>
    <small>本路行动中 · 友军仍可独立行动</small></div>`;
  }else if(!edge)command=blank("选择相邻且未被友军占用的据点。");
  else{
    const f=edge.combat&&!a.resistance[n.key]&&formationAt(n);
    const text=edge.combat?"进攻":"行军";
    command=`<div class="lg-choices">${f?`<strong>${f.name}</strong><p>${f.reason}${edge.flank?" · 侧击可破阵":""}</p>
      ${b("move","强攻 "+edge.seconds+"秒",n.key,"",false,"press")}
      ${b("move",f.counter+" "+(edge.seconds+f.delay)+"秒",n.key,"active",false,"counter")}
      ${b("move","奇袭 "+Math.max(8,edge.seconds-10)+"秒 · 1符",n.key,"",seals(a)<1,"raid")}`:
      b("move",text+" "+targetName(a,n)+" · "+edge.seconds+" 秒",n.key,"primary",false,"press")}</div>`;
  }
  const assist=list(a.teams.filter(x=>x!==t&&x.task?.combat&&x.task.aidBy==null&&supportInReach(a,t,x.task.to)),x=>
    b("aid","援 "+x.name+" · 攻势 +20%",x.task.to,"",t.aidUsed||t.refitAt));
  return `${command}${free?`<div class="lg-near"><small>相邻据点 · 每令一步</small><div class="lg-line">${nearby}</div></div>`:""}
    ${!t.aidUsed?assist:""}<div class="lg-line lg-packs">${list(["gallop","swift","rally","mend"],k=>b("supply",SUPPLIES[k][0]+" ×"+t.bag[k],k,"minor",!free||!t.bag[k]||active===k||k==="mend"&&fieldHP(t)>=maxFieldHP(t)))}</div>
    ${active?`<small>${SUPPLIES[active][0]} · 剩 ${t.until-a.time} 秒</small>`:""}
    ${b("refit","征补 52% · "+(rate?"冷却 "+rate+" 秒":"22 秒")+" · 粮车 "+t.rations,"","",!free||rate>0||!t.rations||fieldHP(t)>=maxFieldHP(t))}`;
}
function field(v){
  const {t,a,m,n,edge}=current(v),room=v.data.room,live=a.status==="active",win=a.status==="won";
  const c={focus:t.i,zoom:v.zoom,speed:room.speed,paused:false};
  const rank=a.time<=m.marks[0]?"三星 "+ms(m.marks[0]-a.time):a.time<=m.marks[1]?"二星 "+ms(m.marks[1]-a.time):"争取一星";
  const ledger=`<div class="lg-ledger">${list(a.teams,x=>`<div><b>${m.labels[x.i]} · ${e(x.name)}</b><small>${x.steps} 步　${x.kills} 胜　${x.losses} 败${x.aidUsed?"　助战":""}</small></div>`)}</div>`;
  const map=battlefield(m,c,a,a.teams,n?.key,edge&&!t.task?{path:[edge.to]}:null);
  const finish=`<div class="mx-result ${win?"good":"bad"}"><div class="mx-victory" role="status"><small>${m.name} · ${ms(a.time)}</small>
    <h2>${win?m.title:"未能破阵"}</h2><span class="mx-star">${"★".repeat(a.stars)+"☆".repeat(3-a.stars)}</span>
    <p>${room.reward?"已入本阵存档　"+value(room.reward):win?"本路未完成行动，无个人奖励。":"本场无奖励"}</p>
    ${b("page","战报","reports")}${b("leave","回营","","primary")}</div></div>`;
  const armyLabel=x=>x.task?(x.task.combat?"战":"行")+(x.task.end-a.time)+"s":x.refitAt?"征补":fieldHP(x)?"待令":"败退";
  const line=`<div class="lg-status">${list(a.teams,x=>`<div class="${x===t?"me":""}"><span>${m.labels[x.i]} · ${e(x.name)}</span><b>${armyLabel(x)}</b>
    <div class="lg-meter"><i style="width:${100*fieldHP(x)/maxFieldHP(x)}%"></i></div></div>`)}</div>`;
  const intel=n?`<p>${n.key} · ${targetName(a,n)}　${LAND[n.ground][0]}　${remaining(a,n)?PACKS[n.kind][2].map(k=>GENERAL[k].name).join("、"):!a.taken[n.key]?SUPPLIES[n.kind]?.[1]||"无敌军":"已控制"}</p>`:"";
  return `<main class="lg-field"><section class="lg-live-map"><div class="lg-line lg-clock"><h2>${m.name}</h2><b>${ms(m.limit-a.time)}</b><small>${room.speed}×　兵符 ${seals(a)}　全军共用</small>
      ${live?`<small class="lg-rank">${rank}</small>`+b("leave","撤军","","minor"):""}</div>
    <div class="lg-theater">${map}${live?"":finish}</div>${line}
    <div class="lg-dispatch"><small>战况 · ${ms(a.log[0]?.at||0)}</small>　${e(a.log[0]?.text)}</div></section>
    ${section(m.labels[t.i]+" · "+e(t.name),`<div class="lg-own">${face(t.leader)}<div><b>${e(GENERAL[t.leader].name)}　${t.loc}</b><p>${fieldHP(t)} / ${maxFieldHP(t)} 兵　·　${t.kills} 胜</p></div></div>
    ${live?fieldActions(v,{t,a,m,n,edge,options:current(v).options}):ledger}
    ${v.intel?intel:""}${live?signal(room):""}`,`<small>${live?"实时行军":"战役结束"}</small>`)}
    </main>`;
}
export function leagueUI(v){
  const d=v.data,play=d?.room?.field&&v.tab==="hall";
  const paint={world:atlas,hall:play?field:lobby,guild,wars,reports};
  const body=d?paint[v.tab](v):v.loading?"<main class='lg-wait'>正在接入战区…</main>":join(v);
  return `<div class="board wc lg${play?" mx":""}" data-screen="command" data-panel="league">
    <div class="wc-bg"></div>${nav(v)}<div class="lg-main">${body}</div>
    ${v.problem||v.message?`<div class="lg-alert${v.problem?" error":""}" role="status">${e(v.problem||v.message)}</div>`:""}
  </div>`;
}
function news(d){
  return section("九州军情",list(d.news.slice(0,6),n=>row(`<small>${stamp(n.at)}</small>　${e(n.line)}`,""))||blank("军团建立、战役捷报和领地变更将记入军情。"));
}
function atlas(v){
  const d=v.data,p=d.people[d.me.id],g=d.guilds[p.guild],lead=g&&(g.lead===p.id||g.deputy===p.id);
  const t=d.towns[v.site],s=SITES[t.id],owner=d.guilds[t.owner],my=!!g&&t.owner===g.id;
  const war=d.wars.find(x=>x.site===t.id),cool=fmt((d.me.nextAssault-d.at)/1000),shield=fmt((t.shield-d.at)/1000);
  const map=`<div class="lg-chart" aria-label="领地地图">${list(REGIONS_LIVE,a=>{
    const town=d.towns[a.id],o=d.guilds[town.owner],mark=d.wars.some(x=>x.site===a.id);
    return `<button data-act="lg-site" data-arg="${a.id}" aria-pressed="${a.id===v.site}" style="left:${a.x}%;top:${a.y}%" class="lg-pin ${o?o.id===g?.id?"ours":"foe":""} ${mark?"besieged":""}">
      ${icon("camps-"+({city:"citadel",mine:"tower",farm:"supply"})[a.type])}<b>${a.name}</b><small>${mark?"会战集结":label(o,"中立")}</small></button>`;
  })}</div>`;
  const order=g?`<div class="lg-line">${my?b("guard","换防驻军"):war?b("page","查看会战","wars"):owner?"":b("assault",cool?cool+" 秒":"进攻","","primary",!!cool)}
    ${lead&&(!g.mission||g.mission.done)&&g.mission?.site!==s.id?b("mission","定为军令"):""}</div>`:b("page","先加入军团","guild","primary");
  const schedule=lead&&!my&&!war?`<div class="lg-book"><h3>预约会战</h3><div class="lg-line">${list([1,5,15,30,60,"evening"],n=>b("delay",n==="evening"?"21:00":n+"分",n,v.delay===n?"active":"minor"))}</div>
    <small>香港时间 ${stamp(warAt(d.at,v.delay))}　主帅自动参战</small>
    ${b("declare",shield?"免战 "+shield+" 秒":"向"+s.name+"宣战","","primary",!!shield)}</div>`:"";
  return `<div class="lg-split"><div class="lg-stack"><div class="lg-atlas">${map}
    <div class="lg-key"><span>中立</span><span>本团</span><span>敌军</span><small>点击城池、银山或屯田查看守备</small></div></div>${news(d)}</div>
    <div class="lg-stack">${section(s.name,`<div class="lg-owner">${icon("insignia-world")}<div><b>${label(owner,"中立守军")}</b><p>${owner?"守将 "+label(d.people[t.guard]):"推荐 "+s.level+" 级"}　·　每分钟 ${YIELDS[s.type][1]} ${YIELDS[s.type][0]}</p></div></div>
      ${t.defense?officers({units:t.defense.map(id=>({id}))},true):""}
      ${owner?"":list(Object.entries(t.progress),([id,n])=>`<p>${label(d.guilds[id])} 占有度 ${n}%</p>`)}
      <p>${my?"我军控制中，遇袭由驻军应战。":owner?"需宣战集结，与敌方军团正面交手。":"本团每胜一次积累 50% 占有度。先达到 100% 的军团驻防。"}</p>
      ${order}${schedule}`,`<small>${typeLabel[s.type]}</small>`)}
      ${g?section("领地仓储",`<p>${value(d.me.stock)}</p><small>每处领地每分钟结算，全团各自领取，最多储备 120 分钟的单处产出。</small>
      ${b("harvest","收取物资","","",!Object.values(d.me.stock).some(Boolean))}`):""}
    </div></div>`;
}
