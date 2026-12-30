import { GENERAL, portraitSrc } from "./data.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { lessonQuote } from "./state.js?v=97f666ac0abd";
import { browseOfficers } from "./officers.js?v=97f666ac0abd";
import { grade, gradeCount, GRADES, entranceQueue } from "./tavern.js?v=97f666ac0abd";
import { entranceMarkup } from "./arrival.js?v=97f666ac0abd";
import { FINERY, WARDROBE, PASS_STYLE, TAVERN_POOL, TAVERN_TASKS, PRICE, openTavern, inviteQuote, wishList, invite, daysLeft, activatePass, dailyPass, buyStyle, equipStyle, advanceDay, claimTask, markTask, styleFace } from "./tavern.js?v=97f666ac0abd";

const pages=[["inn","招贤","jug"],["silk","锦衣阁","halberd"],["moon","月卡","pass"],["tasks","日课","journal"]];
const icon=(id,clazz="")=>`<img class="ji-item ${clazz}" src="assets/art/tavern/${id}.webp" alt="" draggable="false">`;
const officer=(id,look=false)=>`<img class="ji-portrait" src="${look && WARDROBE[id]?styleFace(id):portraitSrc(id)}" data-crest="${GENERAL[id].name[0]}" alt="${GENERAL[id].name}" draggable="false">`;
const button=(act,label,arg="",cls="",attr="")=>`<button type="button" class="ji-btn ${cls}" data-act="inn-${act}" data-arg="${arg}" ${attr}>${label}</button>`;
const seal=word=>`<span class="ji-stamp">${word}</span>`;
const reward=(art,amount)=>`<span class="ji-reward">${icon(art)}<b>${amount}</b></span>`;
const costLabel=q=>q.cost?reward("order",q.cost):'<b class="ji-gift">今日免费</b>';
const outfitName=id=>GENERAL[id].name+" · "+WARDROBE[id].title;
const owned=(state,id)=>state.generals.some(g=>g.id===id);
const badgeFor=id=>`<i class="ji-rank ji-${grade(id).key}">${grade(id).name}</i>`;
const perPage=12;
const escapeField=value=>value.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const resetCatalog=(v,id)=>{v.query="";v.rank="all";v.page=Math.max(0,Math.floor(TAVERN_POOL.indexOf(id)/perPage));};
export function catalog(v) {
  const search=v.query?.trim();
  const allowed=search?new Set(browseOfficers({search,group:"all"}).list.map(g=>g.id)):null;
  const list=TAVERN_POOL.filter(id=>(!allowed||allowed.has(id))&&(v.rank==="all"||grade(id).key===v.rank));
  const pages=Math.max(1,Math.ceil(list.length/perPage)),page=Math.max(0,Math.min(pages-1,v.page||0));
  return {count:list.length,pages,page,ids:list.slice(page*perPage,(page+1)*perPage)};
}
export function newInn(state,preview=false){
  const t=openTavern(state);
  return {preview,tab:"inn",featured:TAVERN_POOL.find(id=>!owned(state,id))||TAVERN_POOL[1],
    skin:t.equipped.at(-1)||FINERY[0].id,base:false,dialog:"",result:null,choice:"",notice:"",serial:0,
    page:0,rank:"all",query:"",show:null};
}

// Preview shortcuts are a property of the running build, never of a save.
// Battle and formation transitions stay under the normal play controller.
export function innAction(state,v,action,arg="",now=Date.now(),reduced=false){
  if(!v.preview&&(action==="inn-advance"||action==="inn-refill"||(action==="inn-panel"&&arg==="next")))return "";
  // While a reveal is active the whole underlying room is inert. This also
  // protects against fast double taps and delayed animation callbacks.
  if(v.show){
    if(action==="inn-again"&&v.show.preview){
      v.serial++;
    }else if(action==="inn-next" && v.show.index+1<v.show.cards.length){
      v.show.index++;v.serial++;
    }else if(["inn-next","inn-skip","inn-back"].includes(action)){
      v.dialog=v.show.back;v.show=null;v.serial++;
    }
    return "";
  }
  const t=openTavern(state,now);
  v.notice="";
  const close=()=>{v.dialog="";v.choice="";v.result=null;};
  const goto=tab=>{close();v.tab=tab;v.base=false;};
  const say=text=>{v.notice=text;};
  const tab=action==="inn-tab" && pages.some(x=>x[0]===arg);
  function show(cards,preview=false){
    if(!cards.length||reduced&&!preview)return;
    v.show={cards,index:0,back:v.dialog,preview};
    v.dialog="arrival";v.serial++;
  }
  function draw(n,wish){
    const result=invite(state,n,wish,now);
    if(!result){close();say("招募令不足或人选已变，请重新确认。");return;}
    v.result=result;v.dialog="result";v.choice="";v.serial++;
    const order=entranceQueue(result.cards);
    const pick=result.cards.find(c=>c.chosen)||order[0]||result.cards[0];
    v.highlight=pick.id;v.highlightNumber=pick.n;
    v.featured=TAVERN_POOL.find(id=>!owned(state,id))||v.highlight;
    show(order);
  }
  if(action==="inn-back"){
    if(v.dialog)close();
    else return "exit";
  }else if(tab)goto(arg);
  else if(action==="inn-panel"&&["rules","wallet","history","pass","next","pool"].includes(arg)){
    v.dialog=arg;
    if(arg==="pool")resetCatalog(v,v.featured);
  }else if(action==="inn-entrance"&&!v.dialog&&v.tab==="inn"&&grade(v.featured).key!=="r"){
    show([{id:v.featured}],true);
  }else if(action==="inn-replay"&&["history","result"].includes(v.dialog)){
    const rows=v.dialog==="history"?t.history:v.result.cards;
    const picked=rows.find(c=>c.n===Number(arg));
    if(picked&&grade(picked.id).key!=="r")show([picked],true);
  }else if(action==="inn-rank"&&(arg==="all"||GRADES.some(r=>r.key===arg))){
    v.rank=arg;v.page=0;
  }else if(action==="inn-page"){
    const {pages,page}=catalog(v);
    v.page=Math.max(0,Math.min(pages-1,page+(arg==="prev"?-1:1)));
  }else if(action==="inn-feature"&&TAVERN_POOL.includes(arg)){
    v.featured=arg;close();
  }else if(action==="inn-cycle"){
    const i=TAVERN_POOL.indexOf(v.featured);
    v.featured=TAVERN_POOL[(i+(arg==="prev"?-1:1)+TAVERN_POOL.length)%TAVERN_POOL.length];
  }else if(action==="inn-invite"&&["1","10"].includes(arg)&&!v.dialog){
    const count=Number(arg),q=inviteQuote(t,count);
    if(!q.ok){v.dialog="wallet";say(v.preview?"招募令不足，可做日课或领取试玩补给。":"招募令不足。完成军中日课或首次攻克关卡可得招募令。");}
    else if(q.choice){v.dialog="choice";v.count=count;const list=wishList(state);v.choice=list.includes(v.featured)?v.featured:list[0];resetCatalog(v,v.choice);}
    else draw(count,"");
  }else if(action==="inn-wish"&&v.dialog==="choice"&&catalog(v).ids.includes(arg)&&wishList(state).includes(arg))v.choice=arg;
  else if(action==="inn-confirm"&&v.dialog==="choice"&&catalog(v).ids.includes(v.choice))draw(v.count,v.choice);
  else if(action==="inn-highlight"){
    const pick=v.result?.cards.find(c=>c.n===Number(arg));
    if(pick){v.highlight=pick.id;v.highlightNumber=pick.n;}
  }
  else if(action==="inn-skin"&&Object.hasOwn(WARDROBE,arg)){v.skin=arg;v.base=false;goto("silk");}
  else if(action==="inn-original")v.base=!v.base;
  else if(action==="inn-buy"&&v.tab==="silk"&&!v.dialog){
    if(!WARDROBE[v.skin].cost)goto("moon");
    else if(!t.closet.includes(v.skin))v.dialog="buy";
  }else if(action==="inn-pay"&&v.dialog==="buy"){
    close();
    if(buyStyle(state,v.skin,now)){v.base=false;say(outfitName(v.skin)+" 已穿戴");}
    else say(v.preview?"元宝不足，可领取试玩补给。":"元宝不足。可领取江月令每日赏。");
  }else if(action==="inn-wear"&&v.tab==="silk"){
    const wear=!t.equipped.includes(v.skin);
    if(equipStyle(state,v.skin,wear,now)){v.base=!wear;say(GENERAL[v.skin].name+(wear?" 已穿戴新装":" 已换回原装"));}
  }else if(action==="inn-activate"&&v.dialog==="pass"){
    close();if(activatePass(state,now))say("月卡已开启 · 元宝 +300，周瑜新装已入库");
  }else if(action==="inn-daily"&&dailyPass(state,now))say("今日已领 · 元宝 +60，招募令 +1");
  else if(action==="inn-claim"&&claimTask(state,arg,now)){
    say("日课完成 · 招募令 +"+TAVERN_TASKS.find(x=>x.id===arg).pay);
  }else if(action==="inn-refill"&&v.dialog==="wallet"){
    t.ingots+=600;t.tickets+=10;close();say("试玩补给 · 元宝 +600，招募令 +10");
  }else if(action==="inn-advance"&&v.dialog==="next"){
    advanceDay(state,now);close();say("已到次日 · 免费招募和日课已刷新");
  }else if(action==="inn-battle"&&(TAVERN_POOL.includes(arg)||Object.hasOwn(WARDROBE,arg))){
    markTask(state,"duel",now);return "fight";
  }else if(action==="inn-training"&&v.result&&lessonQuote(state,v.highlight))return "training";
  else if(action==="inn-army")return "formation";
  else if(action==="inn-war")return "campaign";
  return "";
}

function plates(state,v){
  const t=state.tavern,i=TAVERN_POOL.indexOf(v.featured),n=TAVERN_POOL.length;
  const plate=(delta)=>{
    const id=TAVERN_POOL[(i+delta+n)%n],d=GENERAL[id],active=t.equipped.includes(id);
    return button(delta?"feature":"battle",`<span class="ji-mat">${officer(id,active)}<i class="ji-shine"></i>
      <span class="ji-type">${d.troop}</span>
      ${badgeFor(id)}
      <span class="ji-cardname">${d.name}<small>${signature(id).title}</small></span>
      ${!delta?seal(owned(state,id)?"在营":"可招"):""}</span>`,id,"ji-card "+(delta<0?"ji-left":delta>0?"ji-right":"ji-mid"),`aria-label="${delta?"查看":"试战"}${d.name}"`);
  };
  return `<div class="ji-stack">
    <div class="ji-fan">${plate(-1)}${plate(1)}${plate(0)}</div>
    ${button("cycle","‹","prev","ji-arrow prev",'aria-label="上一位"')}
    ${button("cycle","›","next","ji-arrow next",'aria-label="下一位"')}
    </div>`;
}

function welcome(state,v){
  const t=state.tavern,q=inviteQuote(t,10),one=inviteQuote(t,1);
  const count=TAVERN_POOL.filter(id=>owned(state,id)).length;
  return `<section class="ji-welcome">
    <div class="ji-art">
      ${plates(state,v)}
      <div class="ji-subtools ji-catalog-links">${button("panel",`群英录 ${count}/${TAVERN_POOL.length}`,"pool","ji-text")}${grade(v.featured).key!=="r"?' <span>◆</span>'+button("entrance","登场预览","","ji-text"):""}<span>◆</span>${button("battle","试战 · "+GENERAL[v.featured].name,v.featured,"ji-text")}</div>
    </div>
    <div class="ji-summon">
      <div class="ji-kicker"><i></i>群英赴宴<i></i></div>
      <h1>招贤酒馆</h1>
      <div class="ji-meter" aria-label="自选进度 ${10-q.due}/10">${Array.from({length:10},(_,i)=>`<i class="${i<10-q.due?"lit":""}"></i>`).join("")}</div>
      <p class="ji-tip">再招 <strong>${q.due}</strong> 次，可自选一位武将</p>
      <div class="ji-draws">
        ${button("invite",`<span>${one.choice?"自选一将":"招募一次"}</span>${costLabel(one)}`,"1","ji-draw ji-green")}
        ${button("invite",`<span>招募十次</span>${costLabel(q)}`,"10","ji-draw ji-red")}
      </div>
      <div class="ji-subtools">${button("panel","招募说明","rules","ji-text")}<span>◆</span>${button("panel","招募记录","history","ji-text")}<span>◆</span>${button("army","前往布阵","","ji-text")}</div>
    </div></section>`;
}

function wardrobe(state,v){
  const t=state.tavern,id=v.skin,d=WARDROBE[id],g=GENERAL[id],have=t.closet.includes(id),wear=t.equipped.includes(id);
  const weapon=["lance","halberd","tiger","fan","jade","axes"][d.row];
  const ribbon=FINERY.map(s=>button("skin",`${officer(s.id,true)}<b>${GENERAL[s.id].name}</b>${t.equipped.includes(s.id)?"<i>穿</i>":""}`,s.id,"ji-mini",`aria-pressed="${s.id===v.skin}" aria-label="查看${outfitName(s.id)}"`)).join("");
  return `<section class="ji-closet" style="--look:${d.color[0]}">
    <div class="ji-picture"><div class="ji-hero">${officer(id,!v.base)}
      ${button("original",v.base?"看新装":"看原装","","ji-compare")}
      <div>${seal(g.troop)}<b>${g.name}</b></div></div></div>
    <div class="ji-details">
      <div class="ji-kicker"><i></i>${v.base?"原版战袍":d.cost?"锦衣典藏":"月卡珍藏"}<i></i></div>
      <h1>${v.base?signature(id).title:d.title}</h1>
      <div class="ji-itemline">${icon(v.base?"tiger":weapon)}<p><b>${v.base?g.name+" · "+g.troop:d.weapon}</b><br>${v.base?"原版战法 · "+signature(id).title:"特效 · "+d.effect}</p></div>
      <p>${v.base?"原版立绘与招式。试战可随时切换装束。":d.detail}</p>
      <small>仅改变外观与特效，战力不变${owned(state,id)?"":" · 未招募也可试战"}</small>
      <div class="ji-actions">
        ${button("battle",v.base?"原装试战":"新装试战",id,"ji-green")}
        ${have?button("wear",wear?"换回原装":"穿戴新装","","ji-red"):button("buy",d.cost?reward("coin",d.cost)+" 解锁":"查看月卡","","ji-red")}
      </div>
    </div>
    <div class="ji-switch" aria-label="选择武将造型">${ribbon}</div>
  </section>`;
}
function moon(state,v){
  const t=state.tavern,left=daysLeft(t),id=PASS_STYLE.id;
  return `<section class="ji-moon">
    <div class="ji-picture">
      <div class="ji-hero">${officer(id,true)}${icon("pass","ji-token")}
        <div>${seal("珍藏")}<b>周瑜<small>月映江潮</small></b></div>
        ${button("skin","查看新装",id,"ji-compare")}</div>
    </div>
    <div class="ji-details">
      <div class="ji-kicker"><i></i>${left?"剩余 "+left+" 天":"三十日赏"}<i></i></div><h1>江月令</h1>
      <p>首次开启永久收藏周瑜造型及「潮生明月」特效</p>
      <div class="ji-offers">
        <p><span>开启即得</span>${reward("coin",PRICE.instant)}<small>元宝</small></p>
        <p><span>每日可领</span>${reward("coin",PRICE.daily)}${reward("order",1)}</p>
      </div>
      <div class="ji-actions">
        ${button("battle","试战周瑜",id,"ji-green")}
        ${left?button("daily",t.passClaimed?"今日已领":"领取今日赏","","ji-red",t.passClaimed?"disabled":""):button("panel",v.preview?"模拟开启 HK$"+PRICE.monthly:"免费开启 30 天","pass","ji-red")}
      </div>
      <small>${v.preview?"试玩无扣款":"游戏内免费领取"} · 含开启当日 · 不自动续期</small>
      ${v.preview?button("panel","模拟次日 ›","next","ji-text"):""}
    </div></section>`;
}
function tasks(state,v){
  const t=state.tavern;
  const rows=TAVERN_TASKS.map((q,i)=>{
    const done=t.today.includes(q.id),paid=t.claimed.includes(q.id);
    return `<li>${icon(["jug","tiger","chest"][i])}<div><b>${q.title}</b><small>${q.description}</small></div>${reward("order","+"+q.pay)}
      ${done?button("claim",paid?"已领取":"领取",q.id,"ji-red",paid?"disabled":""):button(["tab","battle","war"][i],["去招募","去试战","去征战"][i],["inn",FINERY[0].id,""][i],"ji-green")}</li>`;
  }).join("");
  return `<section class="ji-daily">
    <div class="ji-kicker"><i></i>每日子时刷新<i></i></div><h1>军中日课</h1>
    <ul>${rows}</ul>
    <p>征战首胜每关另得 ${reward("order",2)} · 自动入账</p>
    ${v.preview?button("panel","模拟次日 ›","next","ji-text"):""}
  </section>`;
}

function choiceGrid(state,v,choosing) {
  const t=state.tavern, allowed=new Set(wishList(state));
  const {page,pages,count,ids}=catalog(v);
  const tabs=[{key:"all",name:"全部"},...GRADES].map(rank=>
    button("rank",rank.name,rank.key,"ji-filter",`aria-pressed="${rank.key===v.rank}"`)).join("");
  const q=inviteQuote(t,v.count||1);
  const selected=ids.includes(v.choice)&&allowed.has(v.choice);
  return `<div class="ji-catalog-tools">
      <div class="ji-filters">${tabs}</div>
      <input name="inn-search" type="search" placeholder="姓名、字号或招式" maxlength="16" aria-label="查找武将" value="${escapeField(v.query)}" autocomplete="off">
    </div><div class="ji-catalog-body"><div class="ji-index">${ids.map(id=>{
      const g=GENERAL[id],have=owned(state,id),canPick=!choosing||allowed.has(id);
      const technique=count===1?`<em>${g.troop} · ${signature(id).title}</em>`:"";
      return button(choosing?"wish":"feature",`${officer(id,t.equipped.includes(id))}${badgeFor(id)}<b>${g.name}</b>${technique}${have?"<small>在营</small>":""}`,
        id,"ji-choice",`aria-label="${g.name} · ${grade(id).name} · ${signature(id).title}${have?" · 在营":""}" aria-pressed="${(choosing?v.choice:v.featured)===id}" ${canPick?"":"disabled"}`);
    }).join("")}</div>${count?"":'<p class="ji-empty">未找到武将，请换个名字或切换品阶。</p>'}</div>
    <div class="ji-page">
      ${button("page","‹ 上一页","prev","ji-text",page===0?"disabled":"")}
      <span aria-live="polite">${page+1} / ${pages}　·　${count} 将</span>
      ${button("page","下一页 ›","next","ji-text",page>=pages-1?"disabled":"")}
    </div>
    ${choosing?`<div class="ji-actions">${button("back","取消","","ji-plain")}${button("confirm",selected?"招募"+GENERAL[v.choice].name+"　"+costLabel(q):"请选择武将","","ji-red",selected?"":"disabled")}</div>`:""}`;
}
function results(state,v){
  const result=v.result,t=state.tavern,n=result.cards.length;
  const rows=result.cards.map((c,i)=>button("highlight",`<span class="ji-flip" style="--seq:${i}">${officer(c.id,t.equipped.includes(c.id))}<b>${GENERAL[c.id].name}</b>
    ${badgeFor(c.id)}${c.chosen?seal("自选"):""}<small>${c.repeat?reward("coin","+"+PRICE.refund):"新"}</small></span>`,c.n,"ji-loot",`data-grade="${grade(c.id).key}" aria-pressed="${v.highlightNumber===c.n}"`)).join("");
  return `<div class="ji-grid ${n===1?"solo":""}">${rows}</div>
    ${grade(v.highlight).key!=="r"?button("replay","重看登场 · "+GENERAL[v.highlight].name,v.highlightNumber,"ji-text ji-reprise"):""}
    <p>新将 <b>${result.cards.filter(c=>!c.repeat).length}</b> 位${result.rebate?" · 重复将折为 "+reward("coin","+"+result.rebate):""}${result.usedFree?" · 已用今日免费":""}</p>
    <div class="ji-actions">${button("battle","试战"+GENERAL[v.highlight].name,v.highlight,"ji-green")}${lessonQuote(state,v.highlight)?button("training","前往传习","","ji-plain"):""}${button("army",GENERAL[v.highlight].name+"布阵","","ji-red")}${button("back","继续招募","","ji-plain")}</div>`;
}
function popup(state,v){
  const t=state.tavern, type=v.dialog, q=inviteQuote(t,v.count||1), d=WARDROBE[v.skin];
  let title="",body="",wide=false;
  const pair=(act,label)=>`<div class="ji-actions">${button("back","取消","","ji-plain")}${button(act,label,"","ji-red")}</div>`;
  if(type==="choice"){
    wide=true;
    title="第 "+(t.total+q.due)+" 招 · 自选武将";
    body=`<p>${TAVERN_POOL.every(id=>owned(state,id))?"群英已齐，重复将折为 20 元宝。":"任选一位未入营武将"} · 本次 ${v.count} 招${t.free?"，含首招免费":""}</p>${choiceGrid(state,v,true)}`;
  }else if(type==="result"){
    wide=v.result.cards.length>1;
    title=wide?"群英聚首":v.result.cards[0].repeat?"故友重逢":"新将来投";body=results(state,v);
  }else if(type==="pool"){
    wide=true;title="酒馆群英录";body=`<p>点选武将，回酒馆试战。无双、名将可预览登场。</p>${choiceGrid(state,v,false)}`;
  }else if(type==="history"){
    title="招募记录";
    body=t.history.length?`<ol class="ji-history">${t.history.map(c=>`<li><span>第 ${c.n} 招</span>${officer(c.id)}<b>${GENERAL[c.id].name}${c.chosen?"<small> 自选</small>":""}</b>${grade(c.id).key==="r"?"<span>良将</span>":button("replay",grade(c.id).name+" ▶",c.n,"ji-text ji-reprise",'aria-label="回放'+GENERAL[c.id].name+'登场"')}<small>${c.repeat?"元宝 +20":"新将入营"}</small></li>`).join("")}</ol><p>仅保留最近 60 招 · 点品阶回放</p>`:'<p>尚未招募，首次招募免费。</p>';
  }else if(type==="rules"){
    title="招募说明";
    body=`<div class="ji-rules"><p><b>每日首招免费</b> · 其余每招消耗 1 枚招募令。十连也会优先使用免费次数。元宝只用于造型。</p>
      <p><b>逢十自选</b> · 单招与十连累计。优先自选未入营的武将，收齐后可任选。选择前不扣令。</p>
      <p><b>随机招募 · 共 ${TAVERN_POOL.length} 将</b> · ${GRADES.map(r=>r.name+" "+gradeCount(r)+" 位（"+r.rate+"%）").join("、")}。同阶等概率，展示与筛选不影响抽取。</p>
      <p>本批自选前，选定武将暂时保留，同阶其他武将平分该阶概率。自选位必得所选武将，之后恢复正常。</p>
      <p><b>重复武将</b> · 每次折为 20 元宝。新将直接入营，默认阵有空位时自动上阵。</p>
      <p>每日按香港时间零时刷新。${v.preview?"此为独立试玩存档，无真实消费。":"新将、元宝和招募令随本地进度保存。无需付费。"}</p></div>${button("panel","查看群英录","pool","ji-green")}`;
  }else if(type==="buy"){
    title="解锁新装";
    body=`<div class="ji-confirm">${officer(d.id,true)}<b>${outfitName(d.id)}</b></div>
      <p>永久解锁造型、兵器与「${d.effect}」特效。${owned(state,d.id)?"":"不含武将，招募后自动穿戴。"}</p>
      ${t.ingots<d.cost?button("panel",v.preview?"领取试玩补给":"查看获取方式","wallet","ji-green"):pair("pay",reward("coin",d.cost)+" 解锁并穿戴")}`;
  }else if(type==="pass"){
    title=v.preview?"模拟开启月卡":"开启江月令";
    body=v.preview?`${icon("pass","ji-big")}<p>标价 HK$38，本次试玩费用为 <b>HK$0</b>。<br>无需支付，不会续费。每日奖励当日领取。</p>${pair("activate","免费体验 30 天")}`:
      `${icon("pass","ji-big")}<p>免费领取三十日赏，含今日。每日奖励当日领取，期满后可再次开启。</p>${pair("activate","免费开启")}`;
  }else if(type==="wallet"&&!v.preview){
    title="招募令与元宝";
    body=`${icon("chest","ji-big")}<p>每日首次招募免费。征战每关首胜可得 2 枚招募令，完成日课也可领取。</p><p>重复武将折算为 20 元宝。开启江月令后，每日可领 60 元宝与 1 枚招募令。元宝仅用于造型。</p>
      <div class="ji-actions">${button("tab","查看日课","tasks","ji-green")}${button("tab","江月令","moon","ji-red")}</div>`;
  }else if(type==="wallet"){
    title="试玩补给";
    body=`${icon("chest","ji-big")}<p>仅本试玩存档可用，不涉及真实付款。</p><div class="ji-bonus">${reward("coin","+600")}${reward("order","+10")}</div>
      <div class="ji-actions">${button("panel","模拟次日","next","ji-plain")}${button("refill","免费补给","","ji-red")}</div><p>招募令可通过日课、征战首胜或月卡获得。</p>`;
  }else if(type==="next"&&v.preview){
    title="模拟次日";
    body=`${icon("journal","ji-big")}<p>仅将酒馆推进一天。未领取的当日奖励会失效，月卡天数也将扣减。主城与征战时间不变。</p>${pair("advance","进入次日")}`;
  }else return "";
  return `<div class="ji-veil"><section class="ji-sheet ${wide?"ji-wide":""} ${type==="choice"||type==="pool"?"ji-catalog":""}" role="dialog" tabindex="-1" aria-modal="true" aria-label="${title}">
    ${button("back","×","","ji-x",'aria-label="关闭"')}<h2>${title}</h2>${body}</section></div>`;
}
export function renderInn(state,v) {
  const t=state.tavern;
  const badge=id=>id==="tasks"?t.today.some(task=>!t.claimed.includes(task)):id==="moon"?daysLeft(t)&&!t.passClaimed:id==="inn"?t.free:false;
  return `<div class="board inn-screen" data-screen="tavern" data-page="${v.tab}">
    <div class="ji-room" ${v.dialog?'inert aria-hidden="true"':""}>
      <div class="ji-sparks" aria-hidden="true">${Array.from({length:14},(_,i)=>`<i style="--x:${(i*29)%98}%;--d:${3+i%4}s;--t:-${(i*3.12)%6}s"></i>`).join("")}</div>
      <header class="ji-bar">${button("back","‹ <b>返回</b>","","ji-exit")}
        <span class="ji-demo">${v.preview?"试玩 · 不扣款":"本地存档 · 免费"}${v.preview&&t.offset?`<span class="ji-days"> +${t.offset}天</span>`:""}</span>
        <div class="ji-wallet">${button("panel",reward("order",t.tickets),"wallet","ji-count",'aria-label="招募令 '+t.tickets+'，查看获取方式"')}${button("panel",reward("coin",t.ingots)+(v.preview?"<i>+</i>":""),"wallet","ji-count",'aria-label="元宝 '+t.ingots+'，查看获取方式"')}</div>
      </header>
      <main class="ji-hall">${({inn:welcome,silk:wardrobe,moon,tasks})[v.tab](state,v)}</main>
      <nav class="ji-nav" aria-label="酒馆">${pages.map(([id,name,asset])=>button("tab",icon(asset)+`<span>${name}</span>${badge(id)?"<i></i>":""}`,id,"ji-navitem",`aria-pressed="${id===v.tab}"`)).join("")}</nav>
    </div>
    ${v.show?entranceMarkup(v.show):v.dialog?popup(state,v):""}
    ${v.notice?`<div class="ji-notice" role="status">${v.notice}</div>`:""}
  </div>`;
}
