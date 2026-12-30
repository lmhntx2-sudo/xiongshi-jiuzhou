import { GENERAL, SKILLS } from "./data.js?v=97f666ac0abd";
import { squad, maxTroops } from "./state.js?v=97f666ac0abd";
import { refillFood } from "./formulas.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { seals, DUELS, BANNERS, invitations, reinforcements, crownLevel, summitMark, summitStars, summonLock, crownReward } from "./crown.js?v=97f666ac0abd";

const star=n=>"★".repeat(n)+"☆".repeat(3-n);
const btn=(id,text,arg="",cl="",disabled=false)=>`<button type="button" class="rb-btn ${cl}" data-act="port-${id}" data-arg="${arg}" ${disabled?"disabled":""}>${text}</button>`;
const count=(s,b)=>seals(s).filter(m=>DUELS[m.i].banner===b).length;
const activity=(s,w)=>summitMark(s,w.i)?"已结盟":invitations(s,w)?"未开放":"可挑战";
const allies=(s,w)=>reinforcements(s,w);
const hero=(id,portrait)=>portrait(GENERAL[id].art,"sm-face");
const moveName=id=>signature(id)?.title||SKILLS[GENERAL[id].skill]?.name||GENERAL[id].troop;
const describe=id=>SKILLS[GENERAL[id].skill]?.brief||GENERAL[id].troop;
export function summitState(s,focus=null,guest=null){
  const next=DUELS.find(w=>!summitMark(s,w.i)&&!invitations(s,w));
  const w=DUELS[focus]||next||DUELS.at(-1);
  const roster=allies(s,w);
  return {i:w.i,guest:guest===""||roster.includes(guest)?guest:roster[0]||"",picker:false,
    final:focus===null&&!next,message:""};
}

export function following(s,won,c){
  const w=DUELS[c.i];
  if(!won){
    c.message="未能破阵。补满兵力后，可改请一位援将。";
    return c;
  }
  const next=DUELS.find(k=>k.banner===w.banner&&!summitMark(s,k.i)&&!invitations(s,k));
  const gain=summitState(s,next?.i??null,c.guest);
  gain.message=GENERAL[w.boss].name+"已结盟，可在「换援将」中选用。";
  return gain;
}

function trophy(s,portrait,esc){
  const marks=seals(s),best=summitStars(s);
  const turns=marks.reduce((acc,m)=>acc+m.rounds,0);
  return `<section class="sm-final">
    <i class="sm-cinders"></i>
    <div class="sm-scroll"><em>${esc(s.lord)}　·　府城 ${s.buildings.main} 级</em>
      <h1>九州共主</h1>
      <p>${esc(s.lord)}自平原起兵，历赤壁风火，守江陵十二阵。今会诸侯于虎牢，四方归心。</p>
      <div class="sm-won"><span><b>12</b>结盟名将</span><span><b>${best} / 36</b>问鼎星数</span><span><b>${turns}</b>各战最短回合合计</span></div>
      <div class="sm-roll">${marks.map(m=>{
        const w=DUELS[m.i];
        return `<button type="button" data-act="port-select" data-arg="${m.i}" title="${w.name} · ${m.rounds} 回合">${hero(w.boss,portrait)}<span>${GENERAL[w.boss].name}</span><small>${star(m.stars)}</small></button>`;
      }).join("")}</div>
      <p class="sm-text">${best===36?"十二将皆获三星，山河同契。":"点选名将即可重战，保留最高星级。"}</p>
      <div class="sm-footer">${btn("seal",s.honor==="united"?"已佩戴 · 九州共主":"佩戴「九州共主」","","rb-primary",s.honor==="united")}${btn("city","回主城")}${btn("select","重访盟台",11)}</div>
    </div></section>`;
}
function guestPicker(s,w,c,portrait){
  const selection=[...allies(s,w),""];
  return `<div class="sm-picker" role="dialog" aria-modal="true" aria-label="选一位援将"><div>
    <header><h2>选择援将</h2>${btn("picker","返回")}</header>
    <p>援将随本战等级出阵，战后归营。已上阵或在敌阵的同名武将不会重复出场。</p>
    <div class="sm-roster">${selection.map(id=>`<button type="button" data-act="port-help" data-arg="${id}" aria-pressed="${id===c.guest}">
      ${id?hero(id,portrait):'<i class="sm-empty">独</i>'}<span><b>${id?GENERAL[id].name+" · "+moveName(id):"本阵独战"}</b><small>${id?describe(id):"只派本阵出战，不借援军"}</small></span></button>`).join("")}</div>
  </div></div>`;
}

export function renderSummit(s,view,portrait,esc){
  const c=view.port.crown,w=DUELS[c.i],b=BANNERS[w.banner],signed=seals(s).length,cleared=signed===DUELS.length;
  const rank=crownLevel(s,w),prior=summitMark(s,w.i),team=squad(s);
  const unitIds=Object.values(s.formation.slots);
  const party=s.generals.filter(g=>unitIds.includes(g.id));
  const need=party.reduce((v,g)=>v+refillFood(Math.max(0,maxTroops(s,g)-g.troops),s.buildings.main),0);
  const why=invitations(s,w);
  const locked=why||team.error||summonLock(s,w,c.guest);
  const reward=why?null:crownReward(s,w);
  const menu=`<nav>${btn("return","江陵")}${btn("office","整军")}${btn("city","主城")}<button type="button" class="rb-btn" data-act="title">标题</button></nav>`;
  return `<div class="board wc rb sm" data-screen="summit">
  ${c.final&&cleared?trophy(s,portrait,esc):`<div class="rb-frame">
    <header class="rb-header">
      <div class="rb-title"><em>终章</em><h1>问鼎九州</h1><small>${view.crownTrial?"独立试玩　":""}${signed} / 12 将　·　★ ${summitStars(s)} / 36</small></div>
      ${menu}
    </header>
    <main class="sm-main">
      <section class="sm-gallery">
        <nav aria-label="选战线" class="sm-banners">${BANNERS.map((v,i)=>{
          const n=count(s,i),group=DUELS.filter(d=>d.banner===i);
          const pick=group.find(d=>!summitMark(s,d.i))||group[2];
          return `<button class="${v.color}" type="button" data-act="port-select" data-arg="${pick.i}" aria-pressed="${i===w.banner}">
            <em>${v.tag}</em><span><b>${v.place}</b><small>${n===3?"已会盟":i===3&&signed<9?"待三旗":n+" / 3"}</small></span>
          </button>`;
        }).join("")}</nav>
        <div class="sm-field">
          <div class="sm-cinders"></div>
          <div class="sm-scene"><b>${b.oath}</b><small>府城 ${s.buildings.main} 级　·　${signed}/12 将</small></div>
          <div class="sm-list">${DUELS.filter(v=>v.banner===w.banner).map(v=>{
            const mark=summitMark(s,v.i);
            return `<button type="button" class="sm-card ${v.chief?"sm-lead":""}" data-act="port-select" data-arg="${v.i}" aria-pressed="${v.i===w.i}">
              ${hero(v.boss,portrait)}
              <span><small>${v.chief?"主帅":v.i%3===0?"左翼":"右翼"}</small><b>${GENERAL[v.boss].name}</b>
              <small class="sm-label">${mark?star(mark.stars):activity(s,v)}</small></span>
            </button>`;
          }).join("")}</div>
        </div>
        <div class="sm-foot"><p>${b.story}</p>${cleared?btn("final","会盟大典"):`<small>★ ${summitStars(s)} / 36</small>`}</div>
      </section>
      <aside class="sm-council">
        <div class="sm-budget"><b>粮 ${s.res.food}</b><b>军令 ${s.res.orders}</b>${btn("supply",need?"补兵 · 粮 "+need:"兵力已满","","",!need)}</div>
        <div class="sm-note"><small>${b.place}　·　${GENERAL[w.boss].name}领军${!why?"　"+(rank+2)+" 级":""}</small><h2>${w.name}</h2>
          <p>${w.hint}</p>
        </div>
        <div class="sm-hostile">${w.army.map(([id])=>`<span>${hero(id,portrait)}<b>${GENERAL[id].name}</b></span>`).join("")}</div>
        <div class="sm-ally">
          ${c.guest?hero(c.guest,portrait):'<i class="sm-empty">独</i>'}
          <div><b>${c.guest?"援 · "+GENERAL[c.guest].name+"　"+moveName(c.guest):"本阵独战"}</b>
          <small>${c.guest?describe(c.guest):"无援将随军"}</small></div>${btn("picker","换援将")}
        </div>
        <p class="sm-benefit">${prior?`重战 · 最高 ${star(prior.stars)}　最快 ${prior.rounds} 回合`:reward?`首胜 · 府城 ${reward.next} 级　${reward.facilities.map(f=>f.name+" "+f.target+" 级").join(" ")}<br>${GENERAL[w.boss].name}可作援将，玉石 +${reward.spoils.jade}`:"先达成条件，再递战书。"}</p>
        ${btn("challenge",(prior?"再战":"出战")+"　·　军令 1",w.i,"rb-primary",!!locked)}
        <p class="sm-outcome" role="status">${esc(locked||c.message||"胜利一星，六回合内、本阵余兵六成各加一星。")}</p>
      </aside>
    </main>
  </div>`}
  ${c.picker?guestPicker(s,w,c,portrait):""}
  </div>`;
}
