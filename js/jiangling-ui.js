import {GENERAL, rowOf} from "./data.js?v=97f666ac0abd";
import {refillFood} from "./formulas.js?v=97f666ac0abd";
import {summitReady} from "./crown.js?v=97f666ac0abd";
import {renderSummit} from "./crown-ui.js?v=97f666ac0abd";
import {squad, makeNpc, maxTroops} from "./state.js?v=97f666ac0abd";
import {DEFENSE, PORTS, LANE, ORDERS, portLock, portFoes, repairPlan, worksSummary, defended} from "./jiangling.js?v=97f666ac0abd";

const stars=n=>"★".repeat(n)+"☆".repeat(3-n);
const key=(id,title,arg="",cls="",blocked=false)=>`<button type="button" class="rb-btn ${cls}" data-act="port-${id}" data-arg="${arg}" ${blocked?"disabled":""}>${title}</button>`;
const mark=(team,row)=>team.filter(u=>rowOf(u.pos)===row).map(u=>`<b>${GENERAL[u.id].name}</b><small>${u.hp}${u.morale>=100?" · 战法":""}</small>`).join("<br>")||"—";

export function initialPort(s,i=Math.min(defended(s),DEFENSE.length-1)){
  const w=DEFENSE[i];
  return {i,lane:w.lane,order:"cut",message:""};
}

function cityMap(w,passed,marks){
  return `<div class="jp-map" aria-label="江陵四处要地">
    <div class="jp-river"></div>
    ${PORTS.map((p,n)=>{
      const first=n*3,done=passed>=first+3,here=w.port===n;
      const medal=marks.slice(first,first+3).reduce((a,b)=>a+b,0);
      const label=done?"★ "+medal+"/9":first>passed?"未开放":(passed-first)+" / 3";
      return `<button type="button" class="jp-pin ${done?"held":first<=passed?"hot":""}" style="left:${p.x}%;top:${p.y}%" aria-pressed="${here}" data-act="port-wave" data-arg="${first>passed?first:Math.min(passed,first+2)}" ${first>passed?"disabled":""}>
      <b>${p.name}</b><small>${label}</small></button>`;
    }).join("")}
    <div class="jp-ribbon">${passed===DEFENSE.length?"十二阵皆捷，江陵安定。":PORTS[w.port].story}</div>
  </div>`;
}

export function renderPort(s,view,portrait,esc){
  if(view.port?.crown&&summitReady(s))return renderSummit(s,view,portrait,esc);
  const c=view.port,w=DEFENSE[c.i],passed=defended(s),marks=s.jiangling?.stars||[];
  const foe=portFoes(w,makeNpc),side=squad(s),team=side.units||[];
  const repairs=repairPlan(s),current=s.buildings.main,build=repairs.length>0;
  const markTotal=marks.reduce((a,b)=>a+b,0);
  const troops=s.generals.filter(g=>Object.values(s.formation.slots).includes(g.id));
  const need=troops.reduce((n,g)=>n+refillFood(maxTroops(s,g)-g.troops,current),0);
  const chief=GENERAL[w.boss],known=marks[w.i],boss=foe.find(u=>u.id===chief.id);
  const lock=side.error||portLock(s,w,c.lane,c.order);
  const turn=ORDERS.find(o=>o.id===c.order);
  const section=PORTS[w.port];
  const selection=DEFENSE.filter(v=>v.port===w.port).map(v=>`<button type="button" data-act="port-wave" data-arg="${v.i}" aria-pressed="${w===v}" ${v.i>passed?"disabled":""}>
    <small>第 ${v.i+1} 阵</small><b>${v.name}</b><span>${marks[v.i]?stars(marks[v.i]):v.i>passed?"待破前阵":"待战"}</span></button>`).join("");
  return `<div class="board wc rb jp" data-screen="jiangling">
  <div class="rb-frame">
    <header class="rb-header">
      <div class="rb-title"><em>卷八</em><h1>固守江陵</h1><small>${view.portTrial?"独立试玩　":""}${passed} / 12 阵　·　★ ${markTotal} / 36</small></div>
      <nav>${key("office","整军")}${key("city","回主城")}<button class="rb-btn" data-act="title">标题</button></nav>
    </header>
    <main class="rb-main">
      <section class="rb-left">
        <div class="jp-hud"><span>府城 <b>${current} 级</b></span><span>粮 <b>${s.res.food}</b></span><span>军令 <b>${s.res.orders}</b></span>
          ${key("supply",need?"补兵 · 粮 "+need:"兵力已满","","",!need)}</div>
        ${cityMap(w,passed,marks)}
        <div class="jp-trail">${selection}</div>
        <div class="jp-works ${build?"ready":""}">
         ${build?`<div><b>可接管城防 · 免耗资源</b><span>${worksSummary(repairs)}</span></div>${key("works","接管城防","","rb-primary")}`:
           `<div><b>${passed===12?"江陵光复":section.name+" · "+section.work}</b>
           <span>${!known&&w.restore>current?"首胜后可将府城修复至 "+w.restore+" 级，出阵武将获经验。":known?"重战可刷新星级，首胜奖励仅发放一次。":"首胜可获经验、粮草与威望。"}</span></div>${summitReady(s)?key("crown","问鼎九州 ›","","rb-primary"):known&&passed<12?key("wave","前往第 "+(passed+1)+" 阵",passed):""}`}
        </div>
      </section>
      <aside class="rb-right">
        <div class="jp-officer">${portrait(chief.art,"jp-face")}<div>
          <small>第 ${w.i+1} 阵 · ${section.name}</small><h2>${w.name}</h2>
          <strong>${chief.name}　${boss.level} 级</strong></div></div>
        <p class="jp-hint">${w.advice}</p>
        <div class="jp-lanes">
          <div><b>我军</b><span>布防</span><b>来敌</b></div>
          ${LANE.map((v,i)=>`<button type="button" data-act="port-lane" data-arg="${i}" aria-pressed="${i===c.lane}">
            <span>${mark(team,i)}</span><strong>${v}路</strong><span>${mark(foe,i)}</span>
          </button>`).join("")}
        </div>
        <div class="jp-orders">${ORDERS.map(o=>`<button class="rb-btn" type="button" data-act="port-order" data-arg="${o.id}" aria-pressed="${o.id===c.order}">${o.name}</button>`).join("")}</div>
        <p class="jp-effect">${LANE[c.lane]}路 · ${turn.desc}</p>
        ${key("fight",(known?"再战":"迎敌")+"　·　军令 1",w.i,"rb-primary",!!lock)}
        <p class="jp-quiet">胜利获一星，六回合内、余兵达 65% 各加一星。${current<35?"未胜返还军令。":"战败仍消耗军令。"}</p>
        <div class="jp-alert" role="status">${esc(lock||c.message||"")}</div>
      </aside>
    </main>
  </div></div>`;
}
