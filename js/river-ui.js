import { GENERAL } from "./data.js?v=97f666ac0abd";
import { squad } from "./state.js?v=97f666ac0abd";
import { summitReady, seals, DUELS } from "./crown.js?v=97f666ac0abd";
import { portAvailable, defended, DEFENSE } from "./jiangling.js?v=97f666ac0abd";
import { RIVER_SITES, RIVER_STEPS, RIVER_MODES, riverWind, nextSites, fleetCount, campaignStars } from "./river-chart.js?v=97f666ac0abd";
import { riverPlans, riverFoes, riverSlack, sailLock } from "./river.js?v=97f666ac0abd";

// The Red Cliffs slot can hold the whole journey, including the ending.
// Advertise the destination of port-open, never a different trial's record.
export function riverContinuation(s){
  if(!s?.river?.best?.story||s.river.run?.status==="active")return "";
  if(summitReady(s))return "问鼎九州 · "+seals(s).length+"/"+DUELS.length+" 将";
  if(portAvailable(s))return "固守江陵 · "+defended(s)+"/"+DEFENSE.length+" 阵";
  return "卷八 · 前往江陵";
}
const sites=Object.values(RIVER_SITES);
const stars=n=>"★".repeat(n)+"☆".repeat(3-n);
const button=(act,name,arg="",cls="",disabled=false,extra="")=>`<button type="button" class="rb-btn ${cls}" data-act="river-${act}" data-arg="${arg}" ${disabled?"disabled":""} ${extra}>${name}</button>`;
const ship=`<svg class="rb-ship" viewBox="0 0 82 66" aria-hidden="true">
  <ellipse cx="39" cy="57" rx="35" ry="4" fill="#082e30aa"/><path d="M5 44L25 49H58L78 41L65 55L31 58L14 55Z" fill="#563122" stroke="#ffe5a1" stroke-width="2"/>
  <path d="M24 49V16M43 49V4M62 47V14" fill="none" stroke="#543020" stroke-width="3"/>
  <path d="M24 18Q10 25 10 41L28 44Q23 35 24 18ZM44 8Q27 22 27 41L51 45Q41 27 44 8ZM63 16Q49 25 50 40L67 39Q61 29 63 16Z" fill="#10627b" stroke="#ffe8a8" stroke-width="2"/>
  <path d="M44 4L24 3L40 11ZM19 52H55L72 48" fill="#dba457" stroke="#ffd780" stroke-width="2"/>
  <path d="M30 30L45 32M33 23L44 24M28 37L47 39M15 31L24 32M52 31H62M11 60L40 62L70 58" fill="none" stroke="#fff3be" stroke-width="1.4"/>
</svg>`;
function routeLines(path,compact){
  const point=id=>{
    const c=RIVER_SITES[id];return compact?[c.mx,c.my]:[c.x,c.y];
  };
  const lines=RIVER_STEPS.slice(1).map((row,i)=>row.map(to=>RIVER_STEPS[i].map(from=>{
    const [x,y]=point(from),[p,q]=point(to);
    const active=path[i]===from;
    const kind=active&&path[i+1]===to?"sailed":active&&!path[i+1]?"ahead":"later";
    const d=compact?`M${x} ${y} C${x} ${y-6} ${p} ${q+6} ${p} ${q}`:`M${x} ${y} C${x+6} ${y} ${p-6} ${q} ${p} ${q}`;
    return `<path class="${kind}" d="${d}" vector-effect="non-scaling-stroke"/>`;
  }).join("")).join("")).join("");
  return `<svg class="rb-lines ${compact?"rb-tall":"rb-wide"}" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>`;
}
function chart(a,selected,best){
  const path=a?.path||["dock"],here=path.at(-1);
  const options=a?nextSites(a):[];
  const at=RIVER_SITES[here],from=RIVER_SITES[path.at(-2)]||at;
  const visited=new Set(best?.visited||[]);
  const pins=sites.map(c=>{
    const reached=path.includes(c.id),open=options.includes(c.id),current=here===c.id;
    const kind=current?"here":open?"open":reached?"sailed":c.step<path.length?"skipped":"future";
    const label=current?"我军":open?"可前往":reached?"已过":(visited.has(c.id)?"已探明":"查看");
    return `<button type="button" class="rb-point ${kind} ${c.id==="flag"?"flag":""}" style="--x:${c.x}%;--y:${c.y}%;--mx:${c.mx}%;--my:${c.my}%"
      data-act="river-point" data-arg="${c.id}" aria-label="${c.name} · ${label}" aria-pressed="${selected===c.id}">
      <i aria-hidden="true" data-sigil="${current?"":reached?"✓":c.id==="flag"?"帅":c.foes?"战":c.step?"策":"港"}"></i><span>${c.name}</span></button>`;
  }).join("");
  return `<div class="rb-map" aria-label="赤壁行军图">
    ${routeLines(path,false)}${routeLines(path,true)}${pins}
    <div class="rb-flotilla" style="--x:${at.x}%;--y:${at.y}%;--mx:${at.mx}%;--my:${at.my}%;--from-x:${from.x}%;--from-y:${from.y}%;--from-mx:${from.mx}%;--from-my:${from.my}%">${ship}</div>
    <small class="rb-chart-seal">江 东 水 路 图</small>
  </div>`;
}
function fleet(units,portrait,enemy=false){
  return `<div class="rb-crew ${enemy?"foes":""}">${units.map(u=>`<div class="${u.hp?"":"fallen"}" title="${GENERAL[u.id].name} · ${u.level}级 · 兵力 ${u.hp} / ${u.maxHp}">
    ${portrait(GENERAL[u.id].art,"rb-face")}<b>${GENERAL[u.id].name}</b>
    ${enemy?"":`<span><i style="width:${Math.ceil(100*u.hp/u.maxHp)}%"></i></span>`}</div>`).join("")}</div>`;
}
function introduction(s,c,portrait,esc){
  const a=s.river?.run,mode=RIVER_MODES[c.mode],best=s.river?.best[c.mode],lock=sailLock(s,c.mode);
  const won=a?.status==="won",lost=a?.status==="lost";
  const ready=squad(s);
  return `<section class="rb-brief">
    <div class="rb-talk">${portrait(GENERAL.pw_wu_89.art,"rb-adviser")}
    <div><small>东吴都督　周瑜</small><h2>${won?"赤壁大捷":lost?"整军再战":"大江东去"}</h2></div></div>
    ${a?`<div class="rb-score"><strong>${stars(campaignStars(a))}</strong> ${RIVER_MODES[a.mode].name} · ${a.turn} 回合 · 余兵 ${fleetCount(a).pct}%</div>`:""}
    <p>${won?(a.earned.length?esc(a.earned.join("　·　")):"已守住长江。改走另一条航线，探明全部水路。"):lost?(riverSlack(a)<0?"援军赶到，已错过破敌时机。少候一轮风，或提早补兵。":"水师无力再战。雾中掩护可减伤一半，试着为帅舰留一艘火船。"):"曹军战舰连成一线。率本阵渡江，夺两岸要地，借东风火烧连舟。攻破曹操帅舰即胜。"}</p>
    <div class="rb-modes">${Object.entries(RIVER_MODES).map(([id,m])=>button("mode",m.name+(s.river?.best[id]?" "+stars(s.river.best[id].stars):id==="veteran"&&!s.river?.best.story?" · 通关解锁":""),id,"",id==="veteran"&&!s.river?.best.story,`aria-pressed="${c.mode===id}"`)).join("")}</div>
    <p class="rb-muted">${mode.limit} 回合内破敌 · ${mode.perfect} 回合内、余兵六成得三星<br>${best?`已探 ${best.visited.length}/12 处 · 最佳 ${best.turn} 回合 · 余兵 ${best.pct}%`:`首胜得招募令 ×${mode.tickets}、将魄 ×${mode.soul}`}</p>
    ${ready.units?fleet(ready.units,portrait):""}
    ${lock?`<p>${esc(lock)}</p>`:""}
    ${s.river?.best.story?`<button class="rb-btn rb-primary" data-act="port-open">${riverContinuation(s)}　›</button>`:""}
    ${button("sail",a?"重新出航":"水师出航","",s.river?.best.story?"":"rb-primary",!!lock)}
    <small>沿用当前阵容，战损仅在本次航程内生效。</small>
  </section>`;
}
function orders(a,c,selected,portrait){
  const options=nextSites(a),site=RIVER_SITES[selected],available=options.includes(selected);
  const needsSupply=fleetCount(a).hp===0;
  const foe=riverFoes(a,site.id);
  const general=GENERAL[site.guide];
  const alt=options.length>1&&available;
  return `<section class="rb-orders">
    <div class="rb-orderhead"><h2>${site.name}</h2><small>${available?(alt?"水路二选一":site.foes?"接舷战":"军议"):"水路情报"}</small></div>
    ${alt?`<div class="rb-modes">${options.map(id=>button("point",RIVER_SITES[id].name,id,"",false,`aria-pressed="${id===selected}"`)).join("")}</div>`:""}
    <div class="rb-talk">${portrait(general.art,"rb-adviser")}<div><b>${general.name}</b><p>${site.story}</p></div></div>
    ${foe.length?fleet(foe,portrait,true):""}
    ${!available?button("point","返回当前航线",options[0],"rb-primary"):needsSupply?
      button("rest","补给后再战","heal","rb-primary"):
      `<div class="rb-options">${riverPlans(a,site).map(([id,title,detail])=>button("order",`<strong>${title}</strong><span>${detail}</span>`,site.id,id==="fire"?"rb-fire":id==="guard"?"rb-guard":"",id==="fire"&&!a.fire,`data-arg2="${id}"`)).join("")}</div>`}
    ${available&&!needsSupply?`<small>选择${site.foes?"战术即开战":"计策即执行"}，用 1 回合。${alt?"另一条路将封闭。":""}</small>`:""}
  </section>`;
}
function journal(s,c,esc,portrait){
  const a=s.river?.run,mode=RIVER_MODES[a?.mode||c.mode],active=a?.status==="active";
  const records=(s.reports||[]).map((r,i)=>r.snapshot?.stage==="chibi"?button("replay",`${esc(r.title)} · ${r.win?"胜":"退"}　▶`,i):"").join("");
  let body;
  if(c.panel==="retire")body=`<h2>收兵回港？</h2><p>本次航程将结束，已取得的通关记录与奖励保留。只想暂时离开，可以直接回主城，稍后再战。</p>${button("retire","确认收兵","","rb-primary")}`;
  else if(c.panel==="log")body=`<h2>水师军报</h2>${a?fleet(a.army,portrait):""}<ol>${(a?.log||[]).map(row=>`<li>${esc(row)}</li>`).join("")||"尚未出航"}</ol>${records?`<h3>近战回放</h3>${records}`:""}${active?button("panel","收兵回港","retire"):""}`;
  else body=`<h2>水战兵法</h2><h3>水路</h3><p>从夏口出发。点地图查看前方敌情，亮起的金色地点可以进军。一路过八关，每次岔路只能选一边。用 ${mode.limit} 回合攻下帅舰。</p>
    <h3>风向与军令</h3><p>突击加战法士气。掩护减伤 27%，江雾中减伤 50%。火船在江雾、逆风、东风下先削敌军 25%、12%、45%。候风或补给各用一回合。</p>
    <h3>兵力与撤军</h3><p>余兵和部分士气随军保留。每份补给能恢复各部 55% 兵力，包括败退的部队。军期紧迫时无法再候风或补给。回主城会保留行军进度，军报里可收兵重来。</p>
    <h3>功勋</h3><p>攻下帅舰得一星，${mode.perfect} 回合内和余兵至少 60% 各加一星。最高星数每增加一颗得 5 将魄。同一难度累计通关走遍 12 处，另得 2 招募令。</p>`;
  return `<div class="rb-shade"><section role="dialog" aria-modal="true" aria-label="水师军务" class="rb-dialog">${button("panel","关闭","","rb-close")}${body}</section></div>`;
}
export function renderRiver(s,view,portrait,esc){
  const c=view.river,a=s.river?.run,active=a?.status==="active",options=active?nextSites(a):[];
  const selected=c.point||options[0]||"";
  const mode=RIVER_MODES[active?a.mode:c.mode];
  const stats=a&&fleetCount(a);
  const spare=active&&riverSlack(a)>0;
  return `<div class="board wc rb" data-screen="river">
    <div class="rb-frame"${c.panel?" inert":""}>
      <header class="rb-header"><div class="rb-title"><em>卷七</em><h1>赤壁风云</h1><small>${view.riverTrial?"独立试玩":"主线水战"}　·　${mode.name}</small></div>
        <nav>${button("panel","兵法","help")}${button("panel","军报","log")}${button("city","回主城")}<button class="rb-btn" data-act="title">标题</button></nav>
      </header>
      <main class="rb-main">
        <section class="rb-left">
          <div class="rb-sky">${active?`<strong>第 ${a.turn+1} / ${mode.limit} 回合</strong><span>风向</span>${[0,1,2].map(i=>`<b class="${riverWind(a,i).id}">${riverWind(a,i).name}</b>`).join("<i>›</i>")}<small>${riverWind(a).hint}</small>`:
          `<strong>建安十三年　·　冬</strong><small>长江　夏口至乌林</small>`}</div>
          ${chart(a,selected,s.river?.best[active?a.mode:c.mode])}
          ${active?`<div class="rb-deck"><div class="rb-strength"><b>水师 ${stats.pct}%</b><span><i style="width:${stats.pct}%"></i></span></div>
            <b>火船 ×${a.fire}</b>${button("rest","补给 ×"+a.food,"heal","",!spare||!a.food||stats.hp===stats.max)}${button("rest","候风","wait","",!spare||!stats.hp)}</div>
            <p class="rb-latest" role="status">${esc(c.note||a.log.at(-1)||"点击地图查看敌情，选择战术进军。")}</p>`:
            `<div class="rb-caption">${c.point?`<b>${RIVER_SITES[c.point].name}</b>　${RIVER_SITES[c.point].story}`:"夏口出航　◆　夺船破寨　◆　借东风　◆　决战乌林"}</div>`}
        </section>
        <aside class="rb-right">${active?orders(a,c,selected,portrait):introduction(s,c,portrait,esc)}</aside>
      </main>
    </div>${c.panel?journal(s,c,esc,portrait):""}
  </div>`;
}
