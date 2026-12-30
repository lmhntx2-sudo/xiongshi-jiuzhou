import { GENERAL, FORMATION, SKILLS, portraitSrc } from "./data.js?v=97f666ac0abd";
import { THEATRES, THEATRE_LIST, SUPPLIES, LAND, PACKS, fieldHP, maxFieldHP, marchPrice, marchLabel, marchScore, marchThresholds } from "./march-maps.js?v=97f666ac0abd";
import { RATING, musterMarch, marchLock, routeTo, approach, activePower, marchLoot, defenders, allyAt } from "./march.js?v=97f666ac0abd";
import { canOrder, currentPlace } from "./march-control.js?v=97f666ac0abd";
import { firstSeals, seals, reserveLimit, supportInReach, councilDue, inCouncil, decisionKey, councilOptions, formationAt, formationEffect } from "./march-tactics.js?v=97f666ac0abd";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const img=(p,cls="")=>`<img alt="" draggable="false" class="${cls}" src="assets/art/${p}.webp">`;
const icon=(k)=>img("ui/icon_"+k+"_32","mx-ico");
const em=(id)=>`<img alt="" draggable="false" src="${portraitSrc(id)}" data-crest="${esc(GENERAL[id]?.name?.slice(0,1)||"兵")}">`;
const clock=x=>Math.floor(Math.max(0,x)/60)+":"+String(Math.max(0,x)%60).padStart(2,"0");
const fmt=x=>x.toLocaleString("en-US");
const btn=(act,label,arg="",cls="",disable=false,extras="")=>`<button type="button" data-act="mx-${act}" data-arg="${esc(arg)}" class="${cls}" ${disable?"disabled":""} ${extras}>${label}</button>`;
const pressed=b=>'aria-pressed="'+!!b+'"';
const pc=t=>Math.round(100*fieldHP(t)/Math.max(1,maxFieldHP(t)));
const hp=t=>`<span class="mx-health${pc(t)<33?" low":""}"><i style="width:${pc(t)}%"></i></span>`;
const recordKey=c=>c.map+(c.elite?"-elite":"");
const top=m=>m.roots.length+" 路";
const rankStars=n=>"★".repeat(n)+"☆".repeat(3-n);
const tileXY=(x,y)=>`left:${x/10}%;top:${y/5.6}%`;
const escapedStyle=m=>`background-image:url(assets/art/expedition/${m.id}.webp)`;
const status=(a,t)=>!a?"待命":a.status!=="active"?t.kills+" 胜 "+t.losses+" 败":!fieldHP(t)?t.rallyAt?"重整 "+(t.rallyAt-a.time)+"s":"退场":
  t.task?(t.task.combat?"交战 ":"行军 ")+(t.task.end-a.time)+"s":t.blocked&&t.goal?"等候让路":t.auto?"策应":"待命";
const orderMode=(c,t)=>c.members.includes(t.i)&&c.guest!==t.i?"副将":t.auto?"自动":"手动";
const flag=(i)=>"一二三四五六"[i];

function mast(s,m,c,a) {
  const live=a?.status==="active";
  const panel=a?
    `<div class="mx-timer ${live&&m.limit-a.time<=45?"urgent":""}"><b>${clock(live?m.limit-a.time:a.time)}</b><span>${a.status==="won"?"通关用时":a.status==="lost"?"战役用时":c.waiting?"等待军令":c.paused?"已暂停":"剩余军时"}<small>${a.training?"演练":"实战"} · ${c.elite?"精锐":"普通"}</small></span></div>
     <div class="mx-transport">${c.guest!=null?`<span>${c.speed} 倍速</span>`:live?
       btn("clock",c.paused?"▶ 继续":"Ⅱ 暂停","","wc-btn")+btn("speed",c.speed+" 倍","","wc-btn")+btn("join","分兵","","wc-btn")+btn("leave","撤退","","wc-btn minor"):""}</div>`:
    `<nav class="mx-pickmap" aria-label="选择战场">${THEATRE_LIST.map(row=>{
      const rec=s.marchRecords?.[row.id+(c.elite?"-elite":"")], lock=!s.cleared[row.gate]&&!s.commandTrial;
      return btn("map",`<b>${row.name}</b><small>${lock?"未开放":rec?rankStars(rec.stars):top(row)+" · "+(row.recommended+(c.elite?3:0))+"级"}</small>`,row.id,"mx-terrace",false,pressed(c.map===row.id)+' style="'+escapedStyle(row)+'"');
    }).join("")}</nav>`;
  return `<div class="mx-mast">
    <div class="mx-title"><span class="mx-seal">战<br>役</span><div><small>${m.motto}　·　${top(m)}协攻</small><h1>${m.name}</h1></div></div>
    ${panel}
    <div class="mx-quota">${a?`<span>${icon("chest")} ${a.v===2?"兵符 "+seals(a):"军资 "+a.chests+"/"+m.crates}</span>`:`<span>${icon("junling")} 军令 <b>${s.res.orders}</b></span>${btn("enter-link","加入","","wc-btn minor",false,'title="用邀请码加入联军"')}`}${btn("help","玩法","","wc-btn minor")}</div>
  </div>`;
}
function wires(m,path) {
  const selected=new Set(path.slice(1).map((p,i)=>path[i]+"/"+p));
  const group=["","",""];
  for(const [u,v,flank] of m.edges){
    const a=m.nodes[u],b=m.nodes[v],active=selected.has(u+"/"+v)||selected.has(v+"/"+u);
    const trace=`M${a.x} ${a.y} L${b.x} ${b.y}`;
    group[active?2:flank?1:0]+=trace;
  }
  return `<svg class="mx-trails" viewBox="0 0 1000 560" aria-hidden="true" preserveAspectRatio="none">
      <path d="${group[0]+group[2]}" stroke="#381c09" stroke-opacity=".49" stroke-width="5"/>
      <path d="${group[0]}" stroke="#fff0bc" stroke-opacity=".91" stroke-width="2" stroke-dasharray="5 6"/>
      <path d="${group[1]}" stroke="#35240d" stroke-opacity=".56" stroke-width="3"/>
      <path d="${group[1]}" stroke="#fff1bb" stroke-opacity=".84" stroke-width="2" stroke-dasharray="1 7"/>
      <path d="${group[2]}" stroke="#7f4a08" stroke-width="8"/>
      <path d="${group[2]}" stroke="#ffe274" stroke-width="4"/>
      <path class="mx-dash" d="${group[2]}" stroke="#fffade" stroke-width="3" stroke-dasharray="3 12"/>
    </svg>`;
}
function point(m,n,a,sel,teams) {
  const {kind,key,x,y}=n,defeated=a?.taken[key], enemy=n.enemy&&!defeated, item=n.pickup&&!defeated;
  const resident=teams.find(t=>t.loc===key&&fieldHP(t));
  const atWar=teams.some(t=>t.task?.to===key&&t.task.combat);
  const flash=a&&teams.some(t=>t.last?.to===key&&a.time-t.last.at<5);
  const special=kind==="grain"||n.tower||n.chief||n.ground==="bridge";
  const label=resident?flag(resident.i)+"路":defeated?LAND[n.ground][0]:marchLabel(n);
  let glyph="";let cls="mx-dot";
  if(enemy){
    const sprite=kind==="grain"?"camps-supply":n.tower?"camps-tower":"opponents-"+PACKS[kind][1];
    glyph=`<span class="mx-base"></span>${img("realm/"+sprite,"mx-enemy-img")}${special?
       `<b class="mx-label">${label}</b>`:`<i class="mx-hostile"></i>`}`;
    cls="mx-foe"+(special?" key":"")+(n.chief?" chief":"")+(atWar?" under-fire":"");
  }else if(item){
    glyph=kind==="chest"?icon("chest"):`<i>${SUPPLIES[kind][2]}</i>`;
    cls="mx-item "+kind;
  }else if(defeated&&n.enemy){
    cls="mx-taken";glyph="✓";
  }else if(!resident)glyph=`<i></i>`;
  return btn("node",glyph,key,"mx-point "+cls+(sel===key?" target":"")+(resident?" occupied":"")+(flash?" captured":""),false,
    `style="${tileXY(x,y)}" aria-label="${flag(n.lane)}路 ${label} · ${LAND[n.ground][0]}" title="${label} · ${LAND[n.ground][0]}"`);
}
function position(m,t,a){
  const n=m.nodes[t.loc],task=t.task,dest=m.nodes[task?.to];
  const fraction=task?Math.min(task.combat?0.34:0.94,(a.time-task.start)/task.seconds):0;
  const x=task?n.x+(dest.x-n.x)*fraction:n.x,y=task?n.y+(dest.y-n.y)*fraction:n.y;
  return {x,y,n,dest};
}
function signals(m,a){
  if(!a)return "";
  const lines=a.teams.filter(t=>t.task?.aidBy!=null).map(t=>{
    const from=position(m,a.teams[t.task.aidBy],a),to=m.nodes[t.task.to];
    const dx=to.x-from.x,dy=to.y-from.y;
    const curve=`M${from.x} ${from.y} Q${from.x+dx/2+dy*.16} ${Math.max(10,from.y+dy/2-Math.abs(dx)*.26-25)} ${to.x} ${to.y}`;
    return `<path d="${curve}" stroke="#04191f" stroke-width="5" opacity=".7"/><path class="mx-signal" d="${curve}"/>`;
  });
  return lines.length?`<svg class="mx-trails mx-support" viewBox="0 0 1000 560" aria-hidden="true" preserveAspectRatio="none">${lines.join("")}</svg>`:"";
}
function column(m,t,c,a){
  if(!fieldHP(t))return `<span class="mx-outpost"></span>`;
  const {x,y,n,dest}=position(m,t,a),task=t.task;
  const facing=task&&dest.x<n.x?" west":"";
  const actor=task?.combat?"advance":"guard";
  const sel=c.focus===t.i;
  const troop=GENERAL[t.leader]?.klass;
  const kind=a?.live?({spear:"spearman",shield:"infantry",support:"support",mechanic:"mechanic",scheme:"scheme",cavalry:"cavalry",archer:"archer",medic:"medic"})[troop]||"infantry":["infantry","cavalry","archer","spearman","cavalry","spearman"][t.i];
  return btn("army",`<span class="mx-halo"></span>
    <div class="mx-soldiers${facing}">${img("realm/"+actor+"-"+kind)}</div>
    <span class="mx-flag">${flag(t.i)}</span>${hp(t)}
    ${task?.combat?`<i class="mx-blades">${img("realm/insignia-campaign")}</i>`:""}
    ${task?`<strong>${task.end-a.time}s</strong>`:""}
    ${task?.aidBy!=null?`<span class="mx-aided">援 +20%</span>`:""}
    ${a&&t.last&&a.time-t.last.at<7?`<span class="mx-impact">${t.last.win?"破阵":"受阻"}</span>`:""}`,
    t.i,"mx-column"+(sel?" selected":"")+(task?.combat?" clashing":"")+(task&&!task.combat?" moving":""),false,
    `style="${tileXY(x,y)}" aria-label="${flag(t.i)}路 ${GENERAL[t.leader].name} ${status(a,t)}" ${pressed(sel)}`);
}
export function battlefield(m,c,a,teams,choice,plan){
  const t=teams[c.focus],start=t?.task?.to||t?.loc;
  let path=start?[t.loc,...(t.task?[t.task.to]:[])]:[];
  if(plan)path.push(...plan.path);
  else if(!a&&t){
    const row=m.lanes[t.i],index=row.indexOf(choice);
    if(index>0)path=row.slice(0,index+1);
  }
  const live=a?.status==="active";
  const score=a?marchScore(a):null;
  const threats=m.enemies.filter(n=>n.tower&&!a?.taken[n.key]).length;
  const strike=m.pulse-(a?.time||0)%m.pulse;
  const goal=`<div class="mx-goal"><b>${a?(m.id==="wuchao"?"粮仓":"已破")+" "+score.count+" / "+score.total:m.goal}</b>
    ${!a?`<span>限时 ${clock(m.limit)}　·　${m.enemies.length} 营</span>`:`<span>援兵 ${a.reserves}　·　行军 ${clock(a.time)}</span>`}</div>`;
  let warning="";
  if(live&&threats)warning=`<div class="mx-pulse ${strike<=12?"urgent":""}">烽火台 ×${threats}　${strike}s 后齐射</div>`;
  return `<div class="mx-battlefield">
    <div class="mx-topline">${goal}${warning}<div class="mx-tools">${(!a||live)&&t?btn("intel","侦察","","mx-zoom"):""}${btn("zoom",c.zoom?"全图":"放大","","mx-zoom")}</div></div>
    <div class="mx-pan${c.zoom?" magnify":""}"><div class="mx-plane ${m.id}" style="${escapedStyle(m)};--stride:${Math.max(0.2,1/c.speed)}s">
      <div class="mx-atmos" aria-hidden="true"></div>
      ${wires(m,path)}
      ${signals(m,a)}
      <div class="mx-points">${Object.values(m.nodes).map(n=>point(m,n,a,choice,teams)).join("")}</div>
      <div class="mx-armies">${teams.map(team=>column(m,team,c,a)).join("")}</div>
      ${live&&a.volleyAt&&a.time-a.volleyAt<5?'<div class="mx-volley">烽火台齐射</div>':""}
    </div></div>
    ${live&&c.paused?`<div class="mx-pause-mark">${c.waiting?c.regroup?c.pick?"各路待令 · "+flag(c.focus)+"路可接手"+marchLabel(m.nodes[c.pick]):"各路待令 · 选友军接手剩余目标":"本阵待令 · 选定目标后进军":"暂停中 · 可部署下一步"}</div>`:""}
    ${a&&!a.live&&a.status!=="active"?finishPanel(a,m,c):""}
  </div>`;
}
function teamTabs(c,m,a,teams){
  return `<div class="mx-teams size-${teams.length}">${teams.map(t=>{
    const sel=c.focus===t.i;
    return btn("army",`<span class="mx-effigy">${em(t.leader)}<i>${flag(t.i)}</i></span>
      <span class="mx-unit-info"><b>${m.labels[t.i]}</b><small>${!a?(t.main?"本阵":GENERAL[t.leader].name):status(a,t)}</small>${a?hp(t):""}</span>`,
       t.i,"mx-team"+(sel?" selected":""),false,pressed(sel)+' aria-label="'+flag(t.i)+'路 '+m.labels[t.i]+' '+GENERAL[t.leader].name+'"');
  }).join("")}</div>`;
}
function finishPanel(a,m,c){
  const won=a.status==="won";
  return `<div class="mx-result ${won?"good":"bad"}">
    <div class="mx-victory" role="status">
      <small>${m.name}　·　${a.training?"演练":"实战"}　·　${clock(a.time)}</small>
      <h2>${won?m.title:a.time>=m.limit?"军期已过":"兵力耗尽"}</h2>
      <div class="mx-star">${won?rankStars(a.stars)+"　"+RATING[a.stars]:"兵败收军"}</div>
      <p>${a.training?"本场为演练，未消耗军令 · 不发奖励":won?a.earned.map(e=>esc(e)).join("　"):"下次可提前压制弩阵，适时使用补给。"}</p>
      <div>${btn("log","战役回顾","","wc-btn")}${c.guest==null?btn("back","回营","","wc-btn primary"):btn("disconnect","离开","","wc-btn")}</div>
    </div>
  </div>`;
}
function briefing(m,c,s,t,n,plan){
  const error=marchLock(s,m,true);
  const price=marchPrice(s),cost=price>s.res.orders;
  const best=s.marchRecords?.[recordKey(c)];
  const extra=c.elite&&s.marchRecords?.[m.id]?.stars===3;
  const tip=extra?"初始兵符 "+firstSeals(s,m,true)+" · 三星 +1":cost?"军令不足":"遇阵停表 · 亲自下令";
  const help=c.pick&&plan?`首令 · ${marchLabel(n)}　${plan.path.length} 步，约 ${plan.cost} 秒。${c.auto?"抵达后由副将推进。":"抵达后暂停待令。"}`:m.intro;
  return `<div class="mx-brief">
    <div class="mx-heading"><h3>出阵武将</h3><button data-act="war-tab" data-arg="array">${FORMATION[s.formation.id].name}　布阵 ›</button></div>
    <div class="mx-faces">${t?.units.map(u=>`<span>${em(u.id)}<b>${esc(GENERAL[u.id].name)}</b></span>`).join("")||""}</div>
    <p>${esc(error||help)}</p>
    <div class="mx-summary">
      <span>三星军期 <b>${clock(marchThresholds(m,c.elite)[0])}</b></span>
      <span>共享援兵 <b>${reserveLimit(m,c.elite)}</b></span>
      <span>初始兵符 <b>${firstSeals(s,m,c.elite)}</b></span>
    </div>
    <div class="mx-record">${btn("awards",icon("chest")+" 通关奖赏 ›")}<span>${best?rankStars(best.stars)+" "+clock(best.time):"首胜额外 24 将魄"}</span></div>
  </div>
  <div class="mx-orders">
    <div class="mx-choice">${btn("mode",(c.auto?"☑":"□")+" 自动行军","","mx-tick",false,pressed(c.auto))}<small class="${extra?"mx-earned":""}">${tip}</small></div>
    <div class="mx-actions">${btn("start","演练","practice","wc-btn",!!error,'title="免费演练，不计奖励"')}
    ${btn("start","出征　"+icon("junling")+" ×"+price,"ranked","wc-btn primary",!!error||cost)}</div>
  </div>`;
}
function portraitLine(c,m,t,a){
  const power=activePower(a,t);
  return `<div class="mx-leader">
    <span class="mx-hero">${em(t.leader)}</span>
    <div><b>${GENERAL[t.leader].name}</b> <small>${orderMode(c,t)} · 破 ${t.kills} 营</small>
    ${hp(t)}<span>${fieldHP(t)} / ${maxFieldHP(t)} 兵　${power?SUPPLIES[power][0]+" "+(t.until-a.time)+"s":""}</span></div>
  </div>`;
}
function commandPane(a,m,c,t,n,plan){
  const own=canOrder(c,c.focus),live=a.status==="active",selection=!!c.pick;
  const ready=fieldHP(t)>0&&live&&own;
  const next=plan?.path[0];
  const dest=t.task?.to||t.loc;
  const info=next&&approach(a,dest,next,t);
  const hostile=n.enemy&&!a.taken[n.key];
  const desc=hostile?marchLabel(n):n.pickup&&!a.taken[n.key]?marchLabel(n):LAND[n.ground][0];
  const ally=live&&allyAt(a,c.focus,n.key);
  const aidable=ally&&ally.task.aidBy==null&&!t.aidUsed&&supportInReach(a,t,n.key);
  const brief=ally?flag(ally.i)+"路正在攻打"+desc+(ally.task.aidBy!=null?" · 助战中":!supportInReach(a,t,n.key)?" · 超出援旗范围":""):plan?.path.length?
    `${desc} · ${plan.path.length} 步 · 约 ${plan.cost+(t.task?t.task.end-a.time:0)}s${info?.flank?" · 夹击 +"+info.flank+"%":""}`:
    !plan?"友军占道 · 另选目标":t.task?marchLabel(m.nodes[t.task.to])+" · "+status(a,t):status(a,t);
  const lock=!plan?.path.length||!ready;
  const text=!fieldHP(t)?status(a,t):!own?"他人指挥":!plan?"无法通行":t.task&&!selection?"执行中":t.task?"续令":hostile?"进攻":"进军";
  return `<div class="mx-command">
    ${portraitLine(c,m,t,a)}
    ${!live?`<div class="mx-after">${a.teams.map(u=>`<span>${flag(u.i)}路　${u.kills} 胜　${u.losses} 败</span>`).join("")}</div>`:
    `<div class="mx-pack">${Object.keys(t.bag).map(k=>btn("use",`<b>${SUPPLIES[k][0]}</b><small>${t.bag[k]?"×"+t.bag[k]:"—"}</small>`,
      k,"mx-power "+k,!ready||!t.bag[k]||k==="mend"&&fieldHP(t)===maxFieldHP(t)||activePower(a,t)===k,'title="'+SUPPLIES[k][1]+'"')).join("")}</div>
    <div class="mx-target"><b>${esc(brief)}</b><small>${t.task?`当前 · ${status(a,t)}　${t.goal?"前往"+marchLabel(m.nodes[t.goal]):t.auto?"副将执行":"行动后待命"}`:
       t.blocked&&t.goal?"等待道路畅通":ready?"点选据点可规划连续行动":own?"可切换至其他部队":"本路由另一窗口指挥"}</small></div>`}
  </div>
  <div class="mx-orders">
    ${live?
    `<div class="mx-choice">${c.guest==null?btn("resume-all",a.v===2?"各路行军 ›":"全军托管 ›","","mx-link"):""}${btn("allies",t.aidUsed?"援旗已用":"援旗助战","","mx-link mx-aid",!ready||t.aidUsed)}<small>${a.chests} 箱 · ${a.clashes} 战</small></div>
    <div class="mx-actions">${btn("auto",t.auto?"接管":a.v===2?"自动行军":"托管","","wc-btn",!ready,pressed(t.auto))}
      ${aidable&&ready?btn("aid","助战 +20%",n.key,"wc-btn primary"):btn("go",text,n.key,"wc-btn primary",lock||t.task&&!selection)}</div>`:
    btn("log","查看战役战报","","wc-btn")}</div>`;
}
function ribbon(m,a,c,s) {
  if(!a)return `<div class="mx-strip"><div class="mx-key"><span><i class="mk-blue"></i>友军</span><span><i class="mk-red"></i>敌军</span><span><i class="mk-box"></i>令牌</span></div>
    <small>选择出发路线　·　点击地标可设置首令</small></div>`;
  const e=a.log[0];
  const own=a.teams[c.focus].last?.serial;
  const focusReplay=own&&s.reports?.some(r=>r.serial===own&&r.snapshot?.march);
  return `<div class="mx-strip">${btn("log","战况 ›","","mx-link")}<span class="mx-recent">${clock(e.at)}　${esc(e.text)}</span>
    ${a.lastReport&&c.guest==null?btn("report",focusReplay?"回放"+flag(c.focus)+"路":"回放最近一战",focusReplay?own:a.lastReport,"mx-link"):""}</div>`;
}
function intelligence(m,n,t,a,plan){
  const hostile=n.enemy&&!a.taken[n.key],item=n.pickup&&!a.taken[n.key];
  const units=hostile?defenders(a,n):[];
  const route=t.task?[t.task.to,...(plan?.path||[])]:plan?.path||[];
  const delay=t.task?t.task.end-a.time:0;
  const total=delay+(plan?.cost||0);
  const from=route.length>1?route.at(-2):t.loc;
  const flank=hostile&&route.length&&plan?approach(a,from,n.key,t)?.flank:0;
  const note=n.tower?"攻克后可少受一座烽火台的齐射。":n.kind==="grain"?"本战目标之一，夺取三座粮仓即可取胜。":n.chief?"守将坐镇，建议补兵或鼓舞后再战。":"攻下此营即可通行。";
  const f=a.v!==1&&hostile&&!a.resistance?.[n.key]&&formationAt(n);
  const desc=hostile?note+(f?" 敌布"+f.name+"，可用「"+f.counter+"」破阵，另耗 "+f.delay+" 秒。":""):
    item?(n.kind==="chest"&&a.v!==1?"拾取后全军兵符 +1，胜利另结算军资。":SUPPLIES[n.kind][1]+"。"):a.taken[n.key]?"此处已控制。":"可由此处继续前进。";
  const tip=flank===20?"背袭 +20%":flank===10?"侧攻 +10%":"";
  return `<div class="mx-intel">
    <div class="mx-intel-head"><b>${flag(n.lane)}路 · ${marchLabel(n)}</b><span>${LAND[n.ground][0]}${tip?"　"+tip:""}</span></div>
    <p>${desc}</p>${units.map(u=>`<div class="mx-scout">
      <span class="mx-hero">${em(u.id)}</span><div><b>${esc(u.name)}　${u.level} 级</b><small>${SKILLS[u.skill]?.name||"普攻"}</small>
      ${hp({units:[u]})}</div><span>${u.hp?u.hp+" / "+u.maxHp+" 兵":"已击退"}</span></div>`).join("")}
    <div class="mx-intel-head"><b>${flag(t.i)}路 · ${GENERAL[t.leader].name}</b><span>${!fieldHP(t)?status(a,t):!plan?"友军占道":total?"预计 "+total+" 秒":"已在此处"}</span></div>
    ${plan&&route.length?`<div class="mx-route">${route.map((key,i)=>{
      const spot=m.nodes[key];
      return `<span class="${spot.enemy&&!a.taken[key]?"hostile":""}">${i+1}. ${a.taken[key]?LAND[spot.ground][0]:marchLabel(spot)}</span>`;
    }).join("")}</div><small>按当前道路和令牌估算。友军让道、交战失利或更换令牌会影响时间。</small>`:""}
  </div>`;
}
function council(m,c,a){
  const pending=a.teams.filter(t=>councilDue(a,t));
  const t=pending.find(x=>x.i===c.consult)||pending.find(x=>canOrder(c,x.i))||pending[0];
  const own=canOrder(c,t.i),guest=c.guest!=null,routed=!!t.awaitingReserve;
  const q=t.task,n=m.nodes[routed?t.last.to:q.to],f=formationAt(n);
  const D=decisionKey(t),gold=marchThresholds(m,a.elite)[0];
  const name=marchLabel(n),enemy=PACKS[n.kind][2][0];
  const due=m.pulse&&m.enemies.some(x=>x.tower&&!a.taken[x.key])?m.pulse-a.time%m.pulse:0;
  const assist=!routed&&q.aidBy==null?a.teams.filter(u=>u.i!==t.i&&canOrder(c,u.i)&&!u.aidUsed&&fieldHP(u)&&supportInReach(a,u,n.key)):[];
  const lastStand=routed&&!a.teams.some(u=>u!==t&&(fieldHP(u)||u.rallyAt||u.awaitingReserve));
  const threat=!routed&&formationEffect(a,n,{...q,plan:"press"});
  const readout=routed?"此路已溃退，敌军保留战损。":q.aidBy!=null?flag(q.aidBy)+"路援旗已到，攻势 +20%，敌阵失效。":
    q.flank?"已从侧后方切入，攻势 +"+q.flank+"%，敌阵失效。":f.reason+"。敌攻 +"+Math.round(100*(threat.force-1))+"%，减伤 "+Math.round(100*(1-threat.armor))+"%。";
  const tabs=pending.length>1?`<div class="mx-council-tabs">${pending.map(x=>btn("consult",flag(x.i)+"路 · "+
    (x.awaitingReserve?"请援":marchLabel(m.nodes[x.task.to])),x.i,"",false,pressed(t===x))).join("")}</div>`:"";
  const moves=councilOptions(a,t).map(o=>{
    const late=o.seconds+a.time>m.limit, spent=o.cost>seals(a),last=lastStand&&o.id==="retire";
    const price=o.cost?(spent?"兵符不足":"兵符 −1"):o.id==="retire"?"保留援兵":"";
    const misses=!routed&&a.time<=gold&&a.time+o.seconds>gold&&(m.id!=="wuchao"||n.kind==="grain");
    return btn("strategy",`<strong>${o.title}</strong><span>${last?"最后一路不可撤下":o.detail}</span>
        <b>${o.seconds?o.seconds+" 秒":""}${price?`<small>${price}</small>`:""}${late?"<small>超出军期</small>":misses?"<small>错过三星</small>":""}</b>`,
        D+"|"+o.id,"mx-plan "+o.id,spent||last,'data-plan="'+o.id+'"');
  }).join("");
  const available=!routed&&own&&!q.prepared?["swift","rally"].filter(k=>t.bag[k]&&q.boost!==k):[];
  const active=!routed&&(q.boost==="rally"||q.boost==="swift")?(q.boost==="swift"?"速战 · 耗时减半":"鼓舞 · 攻势 +25%"):"";
  const canMend=!routed&&own&&t.bag.mend&&fieldHP(t)<maxFieldHP(t);
  const extras=assist.length||canMend||available.length?`<div class="mx-aidline">
      ${canMend?btn("muster","补给 +38% ×"+t.bag.mend,t.i,"wc-btn"):""}
      ${available.map(k=>btn("prepare",(active?"改用":"")+(k==="swift"?"速战 ½ 时":"鼓舞 +25%"),D+"|"+k,"wc-btn",false,'data-supply="'+k+'"')).join("")}
      ${assist.length?"<small>调援旗破阵</small>":""}${assist.map(u=>btn("cover",flag(u.i)+"路",u.i,"wc-btn",false,'data-arg2="'+t.i+'"')).join("")}</div>`:"";
  return `<div class="mx-shade mx-convene"><section tabindex="-1" role="dialog" aria-modal="true" class="mx-dialog mx-council" aria-label="临阵军议">
    <div class="mx-scroll"><div class="mx-council-top"><b>临阵军议</b><span>已停表　·　${clock(a.time)} / ${clock(m.limit)}</span>
       ${guest?btn("disconnect","离开","","mx-link"):btn("leave","撤军","","mx-link")}</div>
    ${tabs}
    <div class="mx-duel" style="${escapedStyle(m)}">
      <div>${em(t.leader)}<b>${GENERAL[t.leader].name}</b></div>
      <div class="mx-duel-text"><small>${m.name}　·　第${flag(t.i)}路　·　${m.labels[t.i]}</small>
        <h2>${routed?"请调援兵":f.name}</h2><span>我方兵力 ${pc(t)}%　·　${routed?"已败退":active||(q.flank?"侧后突击":"正面接敌")}</span></div>
      <div>${em(enemy)}<b>${name}</b></div>
    </div>
    <div class="mx-council-stock"><span>兵符 <b>${seals(a)}</b>　援兵 <b>${a.reserves}</b></span>
    ${due?`<span>齐射 ${due}s</span>`:""}<span>三星 ${clock(gold)}</span></div>
    <div class="mx-action-note">${readout}</div>
    ${extras}
    ${own?`<div class="mx-plans">${moves}</div>`:`<div class="mx-pending">正等${flag(t.i)}路指挥下令
      ${!guest?btn("takeover","收回指挥",t.i,"wc-btn"):""}</div>`}
    <div class="mx-council-foot">${routed?"撤下后，需手动改派友军接应。":"兵符全军共用，拾取军资箱可补充。"}${pending.length>1?"　待令 "+pending.length+" 路":""}</div>
    </div></section></div>`;
}
function overlay(s,c,m,a,t,n,plan){
  if(!c.dialog)return "";
  const guest=c.guest!=null;
  const titles={help:"协同战役 · 军议",log:"行军战报",leave:"撤回联军",join:"分兵指挥",awards:"军功与奖赏",intel:"前线侦察",allies:"援旗助战"};
  let content="";
  if(c.dialog==="allies"&&a){
    const targets=a.teams.filter(u=>u.i!==c.focus&&u.task?.combat);
    content=`<p>${flag(c.focus)}路可为${a.v===2?"四段路内的":""}友军助战，使本次攻势提升 <b>20%</b>。每路限一次，每场交战只接收一面援旗。助战不影响自身军令。</p>
     <div class="mx-feed">${targets.map(u=>`<div><time>${flag(u.i)}路</time><span>${GENERAL[u.leader].name} · ${marchLabel(m.nodes[u.task.to])}　${u.task.end-a.time}s</span>
      ${btn("aid",u.task.aidBy!=null?"已支援":supportInReach(a,t,u.task.to)?"发援旗":"过远",u.task.to,"wc-btn",u.task.aidBy!=null||t.aidUsed||!supportInReach(a,t,u.task.to))}</div>`).join("")||"<p>暂无友军交战。交战时也可以在地图上点选友军正进攻的营地。</p>"}</div>`;
  }
  if(c.dialog==="intel"&&t)content=intelligence(m,n,t,a||{id:m.id,elite:c.elite,time:0,taken:{},resistance:{}},plan);
  if(c.dialog==="help")content=`<p><b>攻取据点</b>　选择自己的路线与首个目标，点出征或免费演练。点远处据点可连续行军，友军占位时要换路。手动本阵执行完军令会暂停等你，分屏时不停表。</p>
    <p><b>行军与交战</b>　平地、桥面 10 秒，树林、山道 16 秒，城内 18 秒，战斗 30 秒。经岔路侧攻 +10%，从敌后突击 +20%。倒计时结束前达成目标。</p>
    <p><b>拾取令牌</b>　疾驰让行军减半，速战让交战基础耗时减半，鼓舞增攻 25%。三者只保留最新一个。行军中下令从下一步生效，临阵军议中可改令一次，本战生效。补给立即为各将恢复 38% 兵力。</p>
    ${a?.v===1?"<p>本场沿用旧军令，下一场开启临阵军议。</p>":`<p><b>临阵军议</b>　首次进攻设防据点，全军停表。强攻省时，侧击或友军援旗可瓦解敌阵。稳妥破阵额外用时，奇袭消耗一枚兵符。军资箱补一枚，所有路线共用。</p>
    <p><b>分路指挥</b>　自动行军只追击本路目标，本阵的令牌由你使用。换路增援要选蓝旗，再点要接手的营地。战损只在本场保留。</p>
    <p><b>援兵</b>　溃退后，可花一支援兵用 36 秒重整至 65%，或再花一枚兵符用 12 秒恢复至 85%。也可撤下此路，再手动派友军接应。</p>`}
    <p><b>援旗助战</b>　点选友军正攻打的营地，或按「援旗助战」选择目标。每路可为四段路内的友军助战一次，攻势提升 20%，不占用道路。</p>
    <p><b>分兵</b>　开战后点「分兵」，可在同机分屏，或点「联机」邀请同一局域网的队友。队友打开同版游戏，点「加入」换取回执交给主帅。主帅管计时和存档，副将只指挥获分配的一路。</p>
    <p><b>奖赏</b>　每日游戏时间 05:00 重计军令消耗，依次为 1、2、3…… 演练不花军令，不发奖励。疾符可在演武时替代军功突飞。</p>`;
  if(c.dialog==="awards")content=`<p>${m.name}　·　${c.elite?"精锐":"普通"}　·　首胜额外 24 将魄</p>
    <p>初始兵符 <b>${firstSeals(s,m,c.elite)}</b>　共享援兵 <b>${reserveLimit(m,c.elite)}</b>　军资箱 <b>${m.crates}</b></p>${[3,2,1].map(st=>{
    const loot=marchLoot(m,st,0,false,c.elite);
    return `<div class="mx-award"><b>${RATING[st]}　≤ ${clock(st===1?m.limit:marchThresholds(m,c.elite)[3-st])}</b>
    <p>银币 ${fmt(loot.silver)}　疾符 ${loot.tokens}　军功 ${loot.merit}　将魄 ${loot.soul}</p></div>`;
  }).join("")}<p>普通实战三星后，本战场精锐模式初始兵符永久 +1。每只军资箱另加 320 银币、35 军功与 3 将魄，战败和演练均无奖励。</p>`;
  if(c.dialog==="log"&&a)content=`<div class="mx-feed">${a.log.map(e=>{
    const row=!guest&&s.reports?.find(r=>r.snapshot?.march&&r.serial===e.serial);
    return `<div><time>${clock(e.at)}</time><span>${esc(e.text)}</span>${row?btn("report","观战",e.serial,"wc-btn"):""}</div>`;
  }).join("")}</div>`;
  if(c.dialog==="leave")content=`<p>当前战役将结束，没有通关奖励。${a.training?"本场是免费演练。":"已用军令不返还。"}</p><div class="mx-actions">${btn("close","继续战役","","wc-btn")}${btn("back","确认撤退","","wc-btn primary")}</div>`;
  if(c.dialog==="join"&&a)content=`<p>「分屏」在本机打开副将窗口。「联机」邀请同一局域网的队友，双方共享战场和计时，存档与奖赏归主帅。</p>
    <div class="mx-feed">${a.teams.filter(t=>!t.main).map(t=>`<div><time>${flag(t.i)}路</time><span>${GENERAL[t.leader].name}　${m.labels[t.i]}</span>
       ${c.members.includes(t.i)?btn("takeover","收回指挥",t.i,"wc-btn"):btn("invite","分屏",t.i,"wc-btn",!fieldHP(t))+btn("connect","联机",t.i,"wc-btn primary",!fieldHP(t))}</div>`).join("")}</div>
    <p>关闭副将窗口后，主帅收回该路。临阵军议会同时停表，其他面板需由主帅手动暂停。</p>`;
  return `<div class="mx-shade"><section tabindex="-1" role="dialog" aria-modal="true" class="mx-dialog" aria-label="${titles[c.dialog]}">
    <div class="mx-heading"><h2>${titles[c.dialog]}</h2>${btn("close","关闭","","wc-btn minor")}</div><div class="mx-scroll">${content}</div></section></div>`;
}
export function renderMarch(s,view,bar) {
  const c=view.cmd.field,m=THEATRES[c.map],a=s.operation;
  const teams=a?.teams||musterMarch(s,m,c.seat)||[];
  const t=teams[c.focus];
  const choice=currentPlace(s,c);
  const preview=a||{id:m.id,time:0,teams,taken:{}};
  const n=m.nodes[choice],plan=t?routeTo(preview,t.i,n.key):null;
  const guest=c.guest!=null;
  const header=guest?`<header class="wc-bar mx-guest"><h2>雄狮九州 · 副将</h2><b>第${flag(c.guest)}路</b>${btn("disconnect","离开","","wc-btn")}</header>`:bar;
  return `<div class="board wc mx" data-screen="command" data-panel="march">
    <div class="wc-bg" style="${escapedStyle(m)}"></div>
    <div class="wc-frame" ${c.dialog||inCouncil(a)?"inert":""}>${header}
      <div class="mx-body ${a?"playing":"planning"} ${a&&a.status!=="active"?"finished":""}">
        ${mast(s,m,c,a)}
        <section class="mx-main">
          <div class="mx-map">${battlefield(m,c,a,teams,choice,plan)}${ribbon(m,a,c,s)}</div>
          <aside class="mx-panel">
            <div class="mx-heading"><h2>${a?"联军调度":"选择起点"}</h2>${a?`<small>${a.training?"演练":a.elite?"精锐战役":"协同作战"}</small>`:
            `<div class="mx-toggle">${btn("level","普通","normal","",false,pressed(!c.elite))}${btn("level","精锐","elite","",false,pressed(c.elite))}</div>`}</div>
            ${teamTabs(c,m,a,teams)}
            ${a?commandPane(a,m,c,t,n,plan):briefing(m,c,s,t,n,plan)}
          </aside>
        </section>
      </div>
    </div>
    ${!c.dialog&&inCouncil(a)?council(m,c,a):overlay(s,c,m,a,t,n,plan)}
    ${view.toast?`<div class="toast wc-toast" role="status">${esc(view.toast)}</div>`:""}
  </div>`;
}
