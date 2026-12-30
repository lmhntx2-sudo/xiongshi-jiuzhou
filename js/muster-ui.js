import { GENERAL, ITEM, SLOTS, SKILLS, QUALITY, FORMATION } from "./data.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { gearOf, rebirthPreview } from "./state.js?v=97f666ac0abd";
import { HOME_GRID, seatsFor } from "./strategy.js?v=97f666ac0abd";
import { PLAN_NAMES, readPlans, drillLine, compareKit } from "./muster.js?v=97f666ac0abd";

const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const btn=(act,arg,label,disabled=false,cls="ghost")=>`<button type="button" class="btn ${cls}" data-act="${act}" data-arg="${arg}" ${disabled?"disabled":""}>${label}</button>`;

export function musterRoster(s,view){
  const {busy,field,candidates,max}=drillLine(s);
  const {crewQuery="",crewPage=0,crewFilter="all"}=view.modal||{};
  const query=crewQuery.trim();
  const group=s.generals.filter(g=>{
    if(crewFilter==="field"&&!field.has(g.id)||crewFilter==="busy"&&!g.train)return false;
    if(!query)return true;
    const d=GENERAL[g.id];
    return [d.name,d.troop,SKILLS[d.skill]?.name,signature(d.id)?.title].some(x=>x?.includes(query));
  });
  const per=6,last=Math.max(0,Math.ceil(group.length/per)-1),page=Math.min(last,crewPage);
  const rows=group.slice(page*per,(page+1)*per);
  const filters=[["all","全部",s.generals.length],["field","出阵",field.size],["busy","在训",busy.length]];
  const head=`<div class="mu-tools">
    <div class="mu-filters">${filters.map(([key,label,n])=>`<button type="button" data-act="crew-filter" data-arg="${key}" aria-pressed="${crewFilter===key}">${label} ${n}</button>`).join("")}</div>
    <input type="search" name="crew-search" placeholder="将名、兵种、战法" aria-label="搜寻麾下武将" maxlength="16" value="${esc(crewQuery)}">
    ${last?`<div class="mu-pager">${btn("crew-page",page-1,"‹",!page)}<span>${page+1} / ${last+1}</span>${btn("crew-page",page+1,"›",page===last)}</div>`:""}
  </div>`;
  const groupText=candidates.length?candidates.map(g=>GENERAL[g.id].name).join("、")+" · 免费 20 秒":
    busy.length===max?"训练位已满":"暂无空闲出阵将";
  const quick=`<div class="mu-quick"><strong>训练 ${busy.length} / ${max}</strong><span>${esc(groupText)}</span>
    ${btn("train-field","","出阵短训",!candidates.length,"")}</div>`;
  const empty=`<p class="mu-empty">${query?"未找到相符的武将":crewFilter==="busy"?"目前没有武将在训练":"阵中暂无武将"}　${btn("crew-clear","","查看全部")}</p>`;
  return {head,quick,empty,rows,field,busy,max};
}

export function pickOfficer(s,view,portrait){
  const roster=musterRoster(s,view);
  return `<div class="mu-back">${btn("crew-close","","‹ 返回")} <strong>选择武将</strong></div>${roster.head}
    <div class="mu-picker">${roster.rows.map(g=>{
      const d=GENERAL[g.id];
      return `<button type="button" class="card" data-act="crew-choose" data-arg="${g.id}" aria-pressed="${g.id===(view.gid||s.mainGeneral)}">
        ${portrait(d.art,"portrait sm",s.tavern?.equipped)}<span><b>${esc(d.name)}</b> ${g.level} 级　${roster.field.has(g.id)?"出阵":""}
          <small>${esc(d.troop)} · ${esc(signature(d.id)?.title||SKILLS[d.skill]?.name||"普攻")}</small>
          <small>统 ${g.lead}　勇 ${g.courage}　智 ${g.intel}</small></span>
      </button>`;
    }).join("")||roster.empty}</div>`;
}

const sign=n=>n>0?"+"+n:String(n);
const detail=vals=>vals.map((n,i)=>n?["统","勇","智"][i]+sign(n):"").filter(Boolean).join(" ");
const labels={weapon:"普攻",armor:"普防",horse:"战攻",cloak:"战防",book:"策攻",seal:"带兵"};
export function kitPage(s,g,portrait,gearMark){
  const d=GENERAL[g.id],rebirth=rebirthPreview(s,g.id),gear=gearOf(s,g),{all,picks}=compareKit(s,g);
  const upgrades=new Set(picks.map(t=>t.uid));
  const slots=SLOTS.map(slot=>{
    const it=s.items[g.equip[slot.id]],tpl=it&&ITEM[it.tpl];
    const enchant=it?.ench?detail([it.ench.lead,it.ench.courage,it.ench.intel]):"";
    return `<button type="button" class="card ${it?"":"empty"}" ${it?"":"disabled"} data-act="unequip" data-arg="${g.id}" data-arg2="${slot.id}">
       ${gearMark(slot.id)}<span><small>${slot.name} · ${labels[slot.id]}</small>
       ${it?`<b style="color:${QUALITY[tpl.quality].color}">${esc(tpl.name)}${it.enhance?" +" +it.enhance:""}</b>
       <small>＋${gear[slot.id]} ${esc(enchant)}</small>`:"空"}</span></button>`;
  }).join("");
  const bag=all.sort((a,b)=>Number(upgrades.has(b.uid))-Number(upgrades.has(a.uid))||b.delta-a.delta).map(row=>{
    const it=s.items[row.uid],tpl=ITEM[it.tpl],down=row.delta<0||row.changes.some(v=>v<0);
    const comparison=detail(row.changes);
    return `<button type="button" class="mu-choice ${upgrades.has(row.uid)?"better":""}" data-act="equip" data-arg="${g.id}" data-arg2="${row.uid}">
       ${gearMark(row.slot)}<span><b style="color:${QUALITY[tpl.quality].color}">${esc(tpl.name)}${it.enhance?" +" +it.enhance:""}</b>
       <small>${labels[row.slot]} ${row.from} → ${row.to}${comparison?`<br>${esc(comparison)}`:""}</small></span>
       <em class="${down?"bad":row.safe?"good":""}">${down?"有损":row.delta?sign(row.delta):row.extra?"附魔↑":"持平"}</em>
      </button>`;
  }).join("");
  return `<div class="mu-reco"><span><b>${picks.length?"推荐提升":"暂无可直接提升的装备"}</b>
    ${picks.map(row=>`<strong>${labels[row.slot]} ${row.delta?sign(row.delta):"附魔↑"}</strong>`).join("")}</span>
    ${btn("equip-best",g.id,"一键换装"+(picks.length?" · "+picks.length+" 件":""),!picks.length,"")}</div>
    <div class="formdesk mu-kit">
      <div>${portrait(d.art,"portrait",s.tavern?.equipped)}<p><b>${esc(d.name)} · ${g.level} 级</b><br>统 ${g.lead+gear.ench.lead}　勇 ${g.courage+gear.ench.courage}　智 ${g.intel+gear.ench.intel}</p>
      ${btn("crew-open","","换将",s.generals.length===1)}
      ${rebirth.ready?btn("rebirth",g.id,"转生"):(s.buildings.main>=40&&rebirth.need<=105?`<small>${rebirth.need} 级可转生</small>`:"")}</div>
      <div class="slotgrid">${slots}</div>
      <div><h3>行囊 <small>${all.length} 件</small></h3><div class="mu-bag">${bag||'<p class="muted">行囊已空，可前往商铺添置装备。</p>'}</div></div>
    </div><p class="muted mu-tip">一键换装只用行囊中的装备，保留各项附魔加成。点已装备的格子可卸下。</p>`;
}

function grid(f) {
  const seats=seatsFor(f.id);
  return `<span class="mu-grid" aria-hidden="true">${HOME_GRID.map(p=>`<i class="${f.slots[p]?"filled":seats.includes(p)?"legal":""}"></i>`).join("")}</span>`;
}
export function plansShelf(s,editing=-1){
  const plans=readPlans(s),f=s.formation;
  const active=f.armed&&Object.keys(f.slots).length;
  return `<div class="mu-plans">
   <div class="mu-top"><div><h3>我的阵卷</h3></div>${btn("plans-close","","返回布阵")}</div>
   <div class="mu-current">${grid(f)}<div><b>当前 · ${FORMATION[f.id].name}</b>
     <span>${Object.values(f.slots).map(id=>esc(GENERAL[id].name)).join("、")||"未布阵"}</span></div></div>
   <p>${active?"每卷只记录将领、站位和后备顺序。调阵沿用现有兵力与装备。":"请先把当前阵型设为默认，或调取已有阵卷。"}</p>
   <div class="mu-books">${plans.map((plan,i)=>`<article class="${plan?"":"vacant"}">
     <div><b>${PLAN_NAMES[i]}卷</b>${plan?grid(plan):""}</div>
     ${plan?`<strong>${FORMATION[plan.id].name}</strong>
        <p>${Object.entries(plan.slots).map(([k,id])=>k+" "+esc(GENERAL[id].name)).join("　")}</p>
        <small>后备 · ${plan.reserves.map(id=>esc(GENERAL[id].name)).join("、")||"无"}</small>`:'<p>尚未保存</p>'}
     <footer>${editing===i&&plan?btn("plans-store",i,"确认覆盖",!active,"")+btn("plans-cancel","","取消"):
        (plan?btn("plans-use",i,"启用",false,""):"")+btn(plan?"plans-replace":"plans-store",i,plan?"覆盖":"存入此卷",!active)}</footer>
   </article>`).join("")}</div>
   ${s.raid||s.river?.run?.status==="active"||s.operation?.status==="active"?"<p>已出征的部队保持原阵容，下次出征生效。</p>":""}</div>`;
}
