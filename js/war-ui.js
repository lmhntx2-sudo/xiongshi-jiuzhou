import { GENERAL, NODE, FORMATION, FORMATIONS, SKILLS, portraitSrc } from "./data.js?v=97f666ac0abd";
import { counterOf } from "./formulas.js?v=97f666ac0abd";
import { makePlayerUnit } from "./state.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { targetOf, initiative } from "./battle.js?v=97f666ac0abd";
import { WARDROBE, styleFace } from "./tavern.js?v=97f666ac0abd";
import { HOME_GRID, AWAY_GRID, seatsFor, fieldLimit, nextField, reserveLimit, school, moraleUser, dancePool, GUARD, SPECIALTY, doctrine, wakePrice } from "./strategy.js?v=97f666ac0abd";
import { RAIDS, raidTier, WAVE_NAMES, SQUAD_NAMES, muster, raidLock, raidClash, raidStatus, countHP, canSend, reservePositions } from "./legion.js?v=97f666ac0abd";
import { TABS, LINEUPS, selectedRoute } from "./command.js?v=97f666ac0abd";
import { plansShelf } from "./muster-ui.js?v=97f666ac0abd";
import { renderMarch } from "./march-ui.js?v=97f666ac0abd";
import { marchControls } from "./march-control.js?v=97f666ac0abd";
import { openingRows, review } from "./chronicle.js?v=97f666ac0abd";

const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const art="assets/art/realm/";
const names={tactic:"战法",scheme:"施法",support:"鼓舞",drum:"战鼓",line:"突击",mechanic:"器械",medic:"救治"};
const clan={infantry:"步",spear:"枪",archer:"弓",cavalry:"骑",mechanic:"械",support:"辅",shield:"盾",scheme:"策",medic:"医"};
const format=n=>Number(n||0).toLocaleString("en-US");
const picked=(s,c)=>s.generals.find(g=>g.id===c.selected)||s.generals[0];
const stars=n=>"★".repeat(Math.max(0,Math.min(n||0,3)))+"☆".repeat(Math.max(0,3-Math.min(n||0,3)));
const emblem=(asset,cls="")=>`<img class="wc-icon ${cls}" alt="" src="${art}${asset}.webp">`;
function portrait(id,s,cls="") {
  const g=GENERAL[id], look=s?.tavern?.equipped?.includes(id)&&WARDROBE[id];
  return `<img class="wc-portrait ${g?.detachment?"trooper":""} ${cls}" src="${look?styleFace(id):portraitSrc(id)}" data-crest="${esc(g?.name?.slice(0,1)||"兵")}" alt="">`;
}
function btn(act,label,arg="",cls="",locked=false,arg2="") {
  return `<button type="button" class="wc-btn ${cls}" data-act="${act}" data-arg="${esc(arg)}" data-arg2="${esc(arg2)}" ${locked?"disabled":""}>${label}</button>`;
}
function meter(n,max,colour="") {
  const pct=Math.max(0,Math.min(100,Math.round(100*n/Math.max(max,1))));
  return `<i class="wc-gauge ${colour}"><b style="width:${pct}%"></b></i>`;
}
function tabBar(s,c,view){
  return `<header class="wc-bar"><div class="wc-brand">${emblem("insignia-lion")}<div>雄狮九州<small>${view.commandTrial?"整军试玩 · 独立存档":esc(s.lord)+" · 府城 "+s.buildings.main}</small></div></div>
    <nav aria-label="军务">${TABS.map(([id,label])=>`<button data-act="war-tab" data-arg="${id}" aria-pressed="${c.tab===id}">${label}${(id==="raid"&&s.raid?.status==="active"||id==="march"&&s.operation?.status==="active")?"<i></i>":""}</button>`).join("")}</nav>
    <div class="wc-exits">${btn("league-open","九州联军","","league-entry")}${btn("war-inn","酒馆")}${btn("war-city","主城")}${btn("title","标题")}</div></header>`;
}
function stageHead(s,r,a) {
  const routeBar=RAIDS.map(row=>raidTier(row.id,s.raidElite===true)).map(k=>`<button data-act="war-route" data-arg="${k.id}" aria-pressed="${r.id===k.id}" ${a?"disabled":""}>
    <b>${k.name}</b><small>${!s.cleared[k.gate]?"未开放":s.raidRecord?.[k.key]?.wins?stars(s.raidRecord[k.key].stars):"推荐 "+k.level+" 级"}</small></button>`).join("");
  const steps=r.waves.map((id,i)=>`<li class="${i<(a?.wave||0)?"clear":i===(a?.wave||0)?"active":""}">${emblem("camps-"+["tent","gate","citadel"][i])}
    <span>${i<(a?.wave||0)?"已破":WAVE_NAMES[i]}<b>${esc(NODE[id].name.replace(/^前队2$/,"虎牢营").replace(/^中营2$/,"白马营"))}</b></span></li>`).join("");
  return `<div class="wc-mast"><div class="wc-map-title"><small>${a?"联军出征　·　第 "+(a.turns+1)+" / 7 战":"联军沙盘　·　单机协战"}</small><h1>${r.name}</h1></div>
    ${a?"":`<div class="wc-roads" aria-label="战区">${routeBar}</div>`}
    <ol class="wc-route">${steps}</ol>
  </div>`;
}
function armyBoard(s,units,mode,opt={}) {
  const host=mode!=="enemy", edit=mode==="edit";
  const order=host?HOME_GRID:AWAY_GRID;
  const seats=opt.form?seatsFor(opt.form):[];
  return `<div class="wc-grid ${host?"home":"enemy"} ${edit?"edit":""}">${order.map(p=>{
    const u=units.find(v=>+v.pos===p);
    const legal=seats.includes(p);
    const label=(host?"我":"敌")+"军 "+p+" 位 "+(u?u.name+" "+u.hp+" 兵":legal?"空位":"禁用");
    const selected=(u&&u.id===opt.selected)||opt.focus===p;
    const target=u && opt.targets?.includes(u.uid);
    const classes=[u?"occupied":"empty",u?.hp===0?"fallen":"",selected?"selected":"",target?"aimed":"",legal?"legal":""].join(" ");
    const attr=edit?`data-act="war-cell" data-arg="${p}"`:`data-act="war-focus" data-arg="${p}" data-arg2="${mode}"`;
    const title=u?u.name+" · "+(GENERAL[u.id]?.troop||"军士")+" · "+u.hp+" 兵"+(moraleUser(u)?" / 士气 "+(u.morale||0):""):label;
    const flag=u?.awake?`<em>${u.awake===2?"二":"醒"}</em>`:"";
    return `<button type="button" aria-label="${esc(label)}" title="${esc(title)}" ${attr} class="wc-cell ${classes}" ${u||legal?"":"disabled"}>
      ${u?`${portrait(u.id,host?s:null)}<i>${p}</i>${flag}<span>${esc(u.name)}<small>${u.hp?" "+u.hp:" 撤"}</small></span>${meter(u.hp,u.maxHp)}`:
        legal?`<span class="wc-slot">${p}</span>`:'<i class="wc-cross"></i>'}
    </button>`;
  }).join("")}</div>`;
}
function priority(lead,rows,expanded){
  const keys=rows.map((e,i)=>{
    const qi=expanded?e.charge.map(u=>esc(u.name)+" "+u.from+" → "+u.to).join("　"):"";
    return `<li class="${e.home?"our":"their"}" title="${esc(e.actor+" · "+e.move+(e.to?" → "+e.to:""))}">
      <i>${i+1}</i><b>${esc(e.actor)}</b><span>${esc(e.move)}${e.failed?"未成":""}${e.to?" → "+esc(e.to):""}${qi?`<small>士气　${qi}</small>`:""}</span></li>`;
  }).join("");
  return `<section class="wc-sequence"><div><b>首轮推演</b><small>${lead}</small>${btn("war-peek",expanded?"收起 −":"逐招 ＋","","minor")}</div>
    <ol class="${expanded?"expanded":""}">${keys}</ol></section>`;
}
function matchupText(foe,ally) {
  if(!foe||!ally)return "";
  const mul=counterOf(ally.klass,foe.klass);
  return (mul>1?"克制":mul<1?"受制":"相持")+" ×"+mul;
}
function focusText(unit,enemy,rows,side,swapping) {
  if(!unit)return "点阵中将领查看首招目标及兵种相克。";
  const e=rows.find(e=>e.id===unit.uid);
  const title=signature(unit.id)?.title||GENERAL[unit.id]?.troop||"";
  const about=[unit.name,title,unit.hp+" 兵",moraleUser(unit)?"士气 "+unit.morale:unit.role==="medic"?"余药 "+(unit.healsLeft??"不限"):names[school(unit)]].join(" · ");
  let action=e?e.move+(e.failed?"未成":"")+(e.to?" → "+e.to:""):"本轮未出手";
  const aim=e&&enemy.find(x=>e.targets.includes(x.uid));
  if(aim)action+="　"+matchupText(aim,unit);
  return `<b>${esc(about)}</b><span>${esc(swapping?"点另一阵位调位，或再点本将取消":action)}</span>`;
}
function reservePanel(s,c,a,bench) {
  const options=reservePositions(a), focus=c.focus?.split(":");
  const first=c.team===0&&focus?.[0]==="home"&&options.includes(+focus[1])?+focus[1]:options[0];
  if(!bench?.length)return `<p class="wc-quiet">${a?"本阵暂无后备。":reserveLimit(s)?"可在布阵中指派后备。":"威望达 7 万解锁后备。"}</p>`;
  return `<div class="wc-bench"><span>后备</span>${bench.map(u=>btn("war-reinforce",portrait(u.id,s)+`<b>${esc(u.name)}</b><small>${first?"补入 "+first+" 位":u.hp+" 兵"}</small>`,u.id,"reserve",!first,first)).join("")}</div>`;
}
function goalBoxes(a){
  const st=raidStatus(a);
  return [[st.cleared===3,"攻下大营"],[st.alive>=2,"至少两部在场"],[st.rate>=25,"总兵力余 25%"]].map(([met,label])=>`<span class="${met?"met":""}">${met?"◆":"◇"} ${label}</span>`).join("");
}
function endPanel(s,r,a) {
  const st=raidStatus(a);
  return `<section class="wc-ending"><div class="wc-hero-text">${emblem("insignia-campaign")}<small>${r.name}${r.elite?" · 精锐":""} · ${a.turns} 战</small>
    <h1>${a.status==="won"?"三军凯旋":"鸣金收兵"}</h1><div class="wc-stars">${stars(a.stars)}</div>
    <p>攻破 ${a.wave} 营　余兵 ${format(st.remaining)} / ${format(a.pool)}（${st.rate}%）</p>
    <div class="wc-goals">${goalBoxes(a)}</div><p>${esc(a.earned.join("　"))||"本次未夺大营，保留战报，下次可以换阵再战。"}</p>
    ${btn("war-leave","返回选营","","primary")}</div>
    <aside><h2>行军纪要</h2>${a.results.map((e,i)=>{
      const index=s.reports.findIndex(row=>row.serial===e.serial&&row.snapshot);
      return btn("war-open-report",`<span>${i+1}　${SQUAD_NAMES[e.i]} · ${WAVE_NAMES[e.wave]}</span><span>${e.win?"攻克":e.draw?"相持":"退守"}　敌余 ${e.theirs}　›</span>`,index,"history",index<0);
    }).join("")}</aside></section>`;
}
function raidPage(s,c) {
  const r=selectedRoute(s),a=s.raid;
  if(a&&a.status!=="active")return endPanel(s,r,a);
  const army=a||muster(s,r);
  const lock=a?"":raidLock(s,r);
  const status=a&&raidStatus(a);
  const willing=army&&canSend(army,c.team);
  const team=army?.teams[c.team]||[], enemy=army?.enemy||[];
  const peek=willing?raidClash(s,army,c.team,true):null;
  const rows=peek?openingRows(peek.left,peek.right,peek.sim.log):[];
  const focus=c.focus?.split(":"),their=focus?.[0]==="enemy";
  const person=focus?(their?enemy:team).find(u=>u.pos===+focus[1]):team.find(t=>t.hp>0);
  const opening=rows.find(row=>row.id===person?.uid);
  const targets=opening?.targets||[];
  const squadCards=army?.teams.map((t,i)=>{
    const now=countHP(t),max=t.reduce((n,u)=>n+u.maxHp,0);
    return `<button class="wc-company" data-act="war-team" data-arg="${i}" aria-pressed="${i===c.team}">
      ${emblem(["insignia-lion","advance-spearman","advance-cavalry"][i])}
      <span><b>${SQUAD_NAMES[i]}</b><small>${army.rests[i]?"休整一战":!now?"已撤退":format(now)+" 兵"}</small>${meter(now,max)}</span></button>`;
  }).join("")||"";
  const dance=rows.find(e=>e.home&&team.some(u=>u.uid===e.id&&u.skill==="zhenfen")&&e.to);
  const focusMsg=person?.hp?focusText(person,their?team:enemy,rows,their,c.slot!==null):a?"点选后备补齐空位，或改派友军继续进攻。":"点选阵中武将查看首招，或到布阵调整位置。";
  const advice=army?dispatchHint(s,c,r,army):"";
  const head=stageHead(s,r,a);
  if(!army)return head+`<div class="wc-empty"><h2>请先整军</h2><p>${esc(lock)}</p>${btn("war-tab","前往布阵","array","primary")}${btn("war-city","回城补兵")}</div>`;
  const won=a?.results.at(-1);
  const msg=won?(won.win?WAVE_NAMES[won.wave]+"已破。":SQUAD_NAMES[won.i]+"退守，敌余 "+won.theirs+" 兵。"):"";
  return `${head}<div class="wc-theatre">
    <main class="wc-board" style="background-image:var(--wc-shade),url(${art}${r.terrain}.webp)">
      <div class="wc-side-head"><strong>${SQUAD_NAMES[c.team]} <small>${c.team?"援军":FORMATION[army.formation].name}</small></strong>
         <span>${btn("war-tab","调整阵型","array","minor",!!a)} </span>
         <strong>${WAVE_NAMES[army.wave]} <small>${format(countHP(enemy))} 兵</small></strong></div>
      <div class="wc-versus">
        ${armyBoard(s,team,"home",{form:c.team===0?army.formation:null,focus:!their?(focus?+focus[1]:person?.pos):null,targets})}
        <div class="wc-line"><i></i><b>战</b><i></i></div>
        ${armyBoard(s,enemy,"enemy",{focus:their?person?.pos:null,targets})}
      </div>
      <div class="wc-prediction">${focusMsg}</div>
      ${priority(dance?esc(dance.actor+" → "+dance.to+(dance.failed?" · 鼓舞未成":" · 鼓舞")):"我方先手 · 双方交替",rows,c.forecast)}
    </main>
    <aside class="wc-orders"><div class="wc-order-inner">
      <div class="wc-heading wc-dispatch"><h2>调兵遣将</h2>${r.toggle&&!a?`<div class="wc-tiers">${btn("war-tier","普通","standard",r.elite?"":"active",!r.elite)}${btn("war-tier","精锐","elite",r.elite?"active":"",r.elite)}</div>`:r.toggle?"<small>"+(r.elite?"精锐":"普通")+"</small>":""}<span>${a?"余兵 "+status.rate+"%":"军令 "+s.res.orders}</span></div>
      <div class="wc-squads">${squadCards}</div>
      ${reservePanel(s,c,a,army.bench)}
      ${a?`<div class="wc-ration"><b>军资 ×${a.rations}</b>
        ${btn("war-ration","补兵 25%","heal","",!a.rations||!team.some(u=>u.hp>0&&u.hp<u.maxHp))}
        ${btn("war-ration","士气 +34","rally","",!a.rations||!team.some(u=>u.hp>0&&moraleUser(u)))}</div>`:""}
      <p class="wc-hint">${esc(msg+(lock||advice))}</p>
      <div class="wc-command-line">${btn("war-go",a?"迎战 · "+SQUAD_NAMES[c.team]:"出征　·　军令 ×1","","primary",!!lock||!willing)}
      ${a?btn("war-confirm","撤军","quit","minor"):btn("war-tab","布阵","array")}</div>
      ${a?.results.length?btn("war-open-report","上阵复盘　›",s.reports.findIndex(row=>row.serial===won.serial&&row.snapshot),"wc-return",!s.reports.some(row=>row.serial===won.serial&&row.snapshot)):""}
      <details class="wc-guide"><summary>出战建议与军令规则</summary><p>建议 ${r.recommended} 将、平均 ${r.level} 级${r.elite?"，另备一至两名援将":""}。${r.goal}</p><p>每趟只耗一令。三支部队轮番攻破三营，最多七战。两连胜或战平的部队在有友军时休整一战。敌我保留余兵，士气最多保留 150，医将限用两次。</p>
        <p>双方按阵位从小到大交替行动，我方先动。普通攻击命中后，攻守双方的战法将各加 34 士气。满 100 可在出手时发动战法，计策不等士气。</p>
        <p>选定本阵后可点两名将领换位。败退后点后备补入空位。军资仅一次，可给选中队补兵或鼓舞。副本伤亡不扣主城兵力，途中养成在下次出征生效。</p>
        <p>夺营一星，至少两部在场、总兵力剩余 25% 各加一星。首次通关此难度获得 ${format(r.prestige)} 威望、20 将魄与 300 军功，再胜奖 4 将魄与 60 军功，每星另加 2 将魄与 20 军功。</p>
      </details>
    </div></aside>
  </div>`;
}
function dispatchHint(s,c,r,a) {
  if(!s.raid) {
    if(a.teams[0].length<r.recommended) {
      const tip=fieldLimit(s)<r.recommended?nextField(s)+"。":"布阵补齐，或在军营补兵。";
      return "建议 "+r.recommended+" 将出战。"+tip;
    }
    if(r.elite&&!a.bench.length)return "精锐建议带后备。"+(!reserveLimit(s)?nextField(s)+"。":"在布阵选择未出阵的武将，点优先候援。");
    const avg=a.teams[0].reduce((n,u)=>n+u.level,0)/a.teams[0].length;
    if(avg<r.level-2)return "主军平均 "+Math.floor(avg)+" 级，建议练到 "+r.level+" 级。可先到主城演武训练。";
    return r.goal+" 三营连战，敌我保留余兵。";
  }
  if(!canSend(a,c.team))return a.rests[c.team]?"该部需要休整，请改派友军。":"此部已撤退，请指派后备或换队。";
  if(a.bench.length&&a.teams[0].some(u=>!u.hp))return "本阵有空位，点后备将领可立即补入。";
  if(a.rests.some(Boolean))return "一部休整，换队接战消耗守军。";
  if(a.rations&&a.teams[c.team].some(u=>u.hp>0&&u.hp<u.maxHp))return "军资仅一次，补兵与提振士气可择其一。";
  return "敌军损失会保留，任一部队皆可接战。";
}
function roster(s,c) {
  const actives=Object.values(s.formation.slots), bench=s.formation.reserves||[];
  const units=s.generals.filter(g=>!c.query||(GENERAL[g.id].name+GENERAL[g.id].troop+names[school(GENERAL[g.id])]).includes(c.query));
  return `<aside class="wc-roster"><div class="wc-heading"><h2>将册 <small>${s.generals.length}</small></h2>
    <input name="war-query" aria-label="按将名或兵种搜索" value="${esc(c.query)}" placeholder="将名 / 兵种" maxlength="12"></div>
    <div class="wc-people">${units.map(g=>{
      const d=GENERAL[g.id], at=actives.includes(g.id), n=bench.indexOf(g.id);
      return `<button data-act="war-select" data-arg="${g.id}" aria-pressed="${g.id===c.selected}">
        ${portrait(g.id,s)}<span><b>${esc(d.name)} ${g.awake?'<em>◆</em>':""}</b><small>${g.level} 级 · ${names[school(d)]}</small></span>
        <i class="${at?"on":n>=0?"reserve":""}">${at?"出阵":n>=0?"援 "+(n+1):""}</i></button>`;
    }).join("")||'<p class="wc-quiet">未找到武将</p>'}</div></aside>`;
}
function officerDetails(s,g) {
  const d=GENERAL[g.id], sig=signature(g.id);
  return `<div class="wc-who">${portrait(g.id,s)}<div><h2>${esc(d.name)}<small>${d.troop} · ${g.level} 级</small></h2>
    <div class="wc-atts"><span>统 <b>${g.lead}</b></span><span>勇 <b>${g.courage}</b></span><span>智 <b>${g.intel}</b></span></div>
    <p>${names[school(d)]} · ${esc(sig?.title||SKILLS[d.skill]?.name||"普攻")}</p></div></div>`;
}
function lineupPage(s,c) {
  const g=picked(s,c), d=GENERAL[g.id], f=s.formation, active=Object.values(f.slots), on=active.includes(g.id);
  const current=FORMATION[f.id], cap=fieldLimit(s), list=Object.entries(f.slots).map(([p,id])=>{
    const officer=s.generals.find(x=>x.id===id);
    return {...makePlayerUnit(s,officer,+p),hp:officer.troops};
  });
  const dance=dancePool(list);
  const hasDancer=list.some(u=>u.skill==="zhenfen");
  const templates=LINEUPS.map(([name,ids],i)=>ids.every(id=>s.generals.some(x=>x.id===id))&&fieldLimit(s,"yulin")===5?btn("war-template",name,i,"minor"):"").join("");
  return `<div class="wc-edit-page">${roster(s,c)}<section class="wc-deploy">
    <div class="wc-heading"><h2>${current.name} <small>${s.forms[f.id]} 级</small></h2><span>${active.length} / ${cap}　${btn("plans-open","阵卷","","minor")}</span></div>
    <div class="wc-form-list">${FORMATIONS.map(form=>btn("war-form",form.name,form.id,form===current?"active":"",!s.forms[form.id])).join("")}</div>
    <div class="wc-legend">后军<span>中军</span>前军 →</div>
    ${armyBoard(s,list,"edit",{form:f.id,selected:g.id})}
    <div class="wc-turn-list">${initiative(list).map(u=>`<b>${u.pos} ${esc(u.name)}</b>`).join("<i>›</i>")}</div>
    <p>${c.targeting?"已选 "+esc(d.name)+"，点亮起的阵位完成移动或换将。":"点选武将，再点另一阵位。调整即时保存。"}${s.raid?.status==="active"?" 本次远征已锁定，改动下次生效。":""}</p>
    ${templates?`<div class="wc-templates">${templates}</div>`:""}
  </section>
  <aside class="wc-folio">${officerDetails(s,g)}
    <p>${esc(signature(g.id)?.about||d.brief)}</p>
    <div class="wc-action-pair">${on?btn("war-bench","撤下","","",active.length<=1):btn("war-reserve","优先候援","","",!reserveLimit(s))}${btn("war-tab","武将觉醒","wake")}</div>
    <h3>军机</h3><p>${current.desc} ${nextField(s)}。</p>
    ${hasDancer?`<p>可受鼓舞　<b>${dance.map(u=>esc(u.name)).join("、")||"无人"}</b>。只选未满 100 士气的战法将。</p>`:""}
    <p>后备　${(f.reserves||[]).map(id=>esc(GENERAL[id].name)).join("、")||"未指派"}</p>
    ${f.armed?btn("war-tab","查看首轮推演","raid","primary"):btn("war-arm","确认当前阵型","","primary",!active.length)}
  </aside></div>`;
}
function wakePage(s,c) {
  const g=picked(s,c),d=GENERAL[g.id],spec=SPECIALTY[school(d)], price=wakePrice(g);
  const enough=price&&g.level>=price.level&&s.res.soul>=price.soul&&s.res.merit>=price.merit;
  const route=(path,e)=>{
    const current=path===g.path;
    const allowed=!g.path||current;
    return `<article class="wc-path ${current?"chosen":""}">
      <div class="wc-heading"><h2>${e[0]}</h2><span>${current?"修习中":path==="art"?names[school(d)]+"专精":"守御专精"}</span></div>
      <p class="${current&&g.awake?"met":""}"><b>壹</b> ${e[1]}</p>
      <p class="${current&&g.awake===2?"met":""}"><b>贰</b> ${e[2]}</p>
      ${!allowed?btn("war-switch","免费改修"+e[0],"",""):price?btn("war-confirm",g.awake?"二重觉醒":"觉醒 · "+e[0],path,"primary",!enough):'<strong class="wc-max">已至二重</strong>'}
    </article>`;
  };
  return `<div class="wc-edit-page wc-awake">${roster(s,c)}
    <div class="wc-scroll-hero" data-id="${g.id}">${portrait(g.id,s)}
      <div><small>${esc(d.troop)}　·　${g.level} 级　${g.awake?"觉醒 "+g.awake+" 重":"尚未觉醒"}</small>
      <h1>${esc(d.name)}</h1>
      <strong>${esc(signature(g.id)?.title)}　˙　${names[school(d)]}</strong>
      <p>统 ${g.lead}　　勇 ${g.courage}　　智 ${g.intel}</p></div></div>
    <aside class="wc-folio"><div class="wc-heading"><h2>将星觉醒</h2><span>将魄 ${format(s.res.soul)}　军功 ${format(s.res.merit)}</span></div>
      <p>${price?"下一重需武将 "+price.level+" 级、将魄 "+price.soul+"、军功 "+price.merit+"。":"两项能力均已生效。"}${s.raid?.status==="active"?" 已出征的部队下次生效。":""}</p>
      ${route("art",spec)}${route("guard",GUARD)}
      <p class="wc-quiet">两条路线可免费切换，保留觉醒重数。突飞猛进或通关副本均可获得将魄。</p>
      ${btn("war-tab","返回阵前","raid","minor")}</aside></div>`;
}
function reviewPage(s,c) {
  const available=s.reports.map((r,i)=>({...r,i})).filter(r=>r.snapshot?.events?.length);
  const k=available.find(r=>r.i===c.report)||available[0];
  if(!k)return `<div class="wc-empty">${emblem("insignia-archive")}<h2>战报未至</h2><p>征战或出击一次便可逐行动查看兵力、士气与克制关系。</p>${btn("war-tab","前往军团副本","raid","primary")}</div>`;
  const snap=k.snapshot, data=review(snap),pivot=data.pivot;
  const index=Math.min(data.turns.length-1,Math.max(0,c.step)),turn=data.turns[index];
  if(!turn)return `<div class="wc-empty"><p>这份旧战报没有逐招记录。</p>${btn("war-tab","返回","raid")}</div>`;
  const rail=available.map(r=>btn("war-open-report",`<b>${r.draw?"平":r.win?"胜":"负"}</b><span>${esc(r.title)}<small>${esc(r.snapshot.rounds)} 回合</small></span>`,r.i,"paper "+(r===k?"active":"")+(r.win?" victory":""))).join("");
  const ranks=turn.gauge.map((line,i)=>`<div><h3>${i?"敌军":"我军"}<span>${countHP(line)} 兵</span></h3>
    ${line.map((u,n)=>{
      const t=data.side[i][n],label=moraleUser(GENERAL[t.id]||t)?"士气 "+u.spirit:names[school(GENERAL[t.id]||t)];
      return `<div class="wc-health ${u.uid===turn.actor.uid?"actor":""} ${u.hp?"":"out"}">
        ${portrait(u.id,i?null:s)}<span><b>${esc(u.name)}</b><small>${u.hp}　${label}</small>
        ${meter(u.hp,u.start,i?"red":"")}</span></div>`;
    }).join("")}</div>`).join("");
  const rounds=Array.from({length:Math.min(20,snap.rounds||1)},(_,i)=>btn("war-turn",""+(i+1),data.turns.findIndex(t=>t.round===i+1),i===turn.round-1?"active":"")).join("");
  const desc=turn.rows.map(({e,flags})=>`<p>${esc(e.text)} ${flags.map(f=>`<i>${esc(f)}</i>`).join("")}</p>`).join("");
  const qi=turn.benefits.map(d=>`<span class="${d.from>d.to?"drop":""}">${esc(d.name)} ${d.from} → ${d.to}</span>`).join("");
  const damage=[...data.side[0]].sort((x,y)=>y.damage-x.damage);
  const peak=Math.max(1,...damage.map(d=>d.damage));
  return `<div class="wc-reading">
    <aside class="wc-archive"><h2>战报 <small>${available.length} 场可回放</small></h2><div>${rail}</div></aside>
    <section class="wc-scroll-play">
      <div class="wc-heading"><h2>${esc(k.title)}</h2>${btn("war-watch","▶ 完整回放","","primary")}</div>
      <div class="wc-rounds"><b>回合</b>${rounds}</div>
      <div class="wc-lines">${ranks}</div>
      <div class="wc-inspection"><small>第 ${esc(turn.round)} 回合　·　${turn.actor.side?"敌军":"我军"} ${esc(turn.actor.name)}　·　${esc(turn.move)}${moraleUser(GENERAL[turn.actor.id]||turn.actor)?"　出手士气 "+turn.spirit:""}</small>
        ${desc}${qi?`<div>士气　${qi}</div>`:""}</div>
      <div class="wc-transport">${btn("war-turn","‹ 上一手",index-1,"",index===0)}<b>${index+1} / ${data.turns.length}</b>${btn("war-turn","下一手 ›",index+1,"",index===data.turns.length-1)}</div>
    </section>
    <aside class="wc-notes"><div class="wc-heading"><h2>战局复盘</h2><span>${snap.draw?"相持":snap.win?"胜利":"退守"}</span></div>
      ${pivot?btn("war-turn",`<small>关键一手　·　第 ${pivot.round} 回合　›</small><b>${pivot.actor.side?"敌":"我"} · ${esc(pivot.actor.name)}　${esc(pivot.move)}</b><span>伤敌 ${pivot.hpLoss}　击溃 ${pivot.kills} 队</span>`,pivot.index,"wc-pivot"):""}
      ${data.notes.slice(0,3).map(n=>`<p>${esc(n)}</p>`).join("")}
      <h3>全场战绩</h3>${damage.map(t=>`<div class="wc-contribution"><span>${esc(t.name)} ${t.discipline?"· "+esc(t.discipline):""}</span><b>${t.damage}${t.healing?"　医 "+t.healing:""}</b>${meter(t.damage,peak)}</div>`).join("")}
      ${snap.nodeId?btn("war-campaign","返回征战",snap.nodeId,"minor"):btn("war-tab",s.raid?"返回远征":"查看阵势",s.raid?"raid":"array","minor")}</aside></div>`;
}
function confirmation(s,c) {
  if(!c.confirm)return "";
  if(c.confirm==="plans")return `<div class="wc-veil"><div class="mu-popup" role="dialog" tabindex="-1" aria-modal="true" aria-label="我的阵容">${plansShelf(s,c.replacing)}</div></div>`;
  const leave=c.confirm==="quit",g=picked(s,c),p=wakePrice(g);
  const title=leave?"撤回三军":g?"觉醒 · "+GENERAL[g.id].name:"";
  const msg=leave?"本次战果将保留在战报，已消耗的军令不返还。":p?"消耗 "+p.soul+" 将魄、"+p.merit+" 军功。此后换专精免费。":"";
  return `<div class="wc-veil"><div role="dialog" tabindex="-1" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${msg}</p>
    <div>${btn("war-confirm","取消")}${btn(leave?"war-leave":"war-wake",leave?"确认撤军":"确认觉醒",c.confirm,"primary")}</div></div></div>`;
}
export function renderCommand(s,view) {
  const c=view.cmd;
  if(c.tab==="march"){
    c.field ||=marchControls(s);
    return renderMarch(s,view,c.field.guest!=null?"":tabBar(s,c,view));
  }
  const r=selectedRoute(s);
  const land=c.tab==="raid"?r.terrain:c.tab==="wake"?"luoyang":"valley";
  return `<div class="board wc" data-screen="command" data-panel="${c.tab}">
    <div class="wc-bg" style="background-image:url(${art}${land}.webp)"></div>
    <div class="wc-frame" ${c.confirm?"inert":""}>${tabBar(s,c,view)}<div class="wc-content">
      ${c.tab==="raid"?raidPage(s,c):c.tab==="array"?lineupPage(s,c):c.tab==="wake"?wakePage(s,c):reviewPage(s,c)}
    </div></div>
    ${confirmation(s,c)}
    ${view.toast?`<div class="toast wc-toast" role="status">${esc(view.toast)}</div>`:""}
  </div>`;
}
