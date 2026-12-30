import {
  AI_LORDS, CHAPTERS, BUILDINGS, CARAVAN_CITIES, CHAT_SEED, FACTIONS, FACTION_REWARDS, FORMATIONS, GENERAL, GENERALS, ITEM, ITEMS, MALL, NATIONS,
  LEVY_EVENTS, MAIN_QUESTS, MINES, NODES, NPC_FARMS, PLOTS, QUALITY, RANKS, REGIONS,
  SKILLS, SLOTS, TRAINERS, VASSALS, nextRank, portraitSrc, rankOf, rowOf,
} from "./data.js?v=97f666ac0abd";
import {
  CD_CAP, LOSS_LEVEL, clock, enhanceCost, enhanceLabel, farmHour, foodCap, formatNum, grainPrice,
  itemPower, levyGoldChance, magicRate, marketVolume, orderCap, refillFood, rushCost,
  rushXp, silverCap, statCap, xpNeed,
} from "./formulas.js?v=97f666ac0abd";
import { SECRETARY } from "./tuning.js?v=97f666ac0abd";
import {
  buildingView, campaignGate, campaignBlock, lessonQuote, currentQuest, dailyOrders, factionDone, featuredNow, itemOf, levyPreview,
  listLords, maxTroops, publicView, questCopy, relocationPreview, reminders, winterReason, scoutOpening, squad,
} from "./state.js?v=97f666ac0abd";
import { kitPage, musterRoster, pickOfficer, plansShelf } from "./muster-ui.js?v=97f666ac0abd";
import { officerBook } from "./officers.js?v=97f666ac0abd";
import { laurels, displayHonor } from "./achievements.js?v=97f666ac0abd";
import { signature, replayLines } from "./signatures.js?v=97f666ac0abd";
import { costume, strideFor } from "./commanders.js?v=97f666ac0abd";
import { readSector } from "./fieldcraft.js?v=97f666ac0abd";
import { renderCommand } from "./war-ui.js?v=97f666ac0abd";
import { renderPort } from "./jiangling-ui.js?v=97f666ac0abd";
import { slotName } from "./save-backup.js?v=97f666ac0abd";
import { cityLimit, summitReady, BANNERS, DUELS, seals } from "./crown.js?v=97f666ac0abd";
import { portOpen, defended, DEFENSE, rebuildTarget } from "./jiangling.js?v=97f666ac0abd";
import { renderRiver, riverContinuation } from "./river-ui.js?v=97f666ac0abd";
import { riverReady } from "./river.js?v=97f666ac0abd";
import { openingRows } from "./chronicle.js?v=97f666ac0abd";
import { seatsFor, fieldLimit, nextField, moraleUser } from "./strategy.js?v=97f666ac0abd";
import { soundOn } from "./battle-sound.js?v=97f666ac0abd";
import { afterHit } from "./motion.js?v=97f666ac0abd";
import { sheetFor } from "./battle-paint.js?v=97f666ac0abd";
import { ART } from "./artmeta.js?v=97f666ac0abd";
import {
  BUILD_SPOT, FORM, flagDraw, stackKind,
} from "./sceneart.js?v=97f666ac0abd";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function gearMark(slot) {
  const image = {weapon:"sword",armor:"armor",horse:"horse",cloak:"robe",book:"tome",seal:"badge"}[slot];
  return image ? `<img class="gear-art" src="${ART}/realm/kit-${image}.webp" alt="">` : "";
}

function portrait(art, cls = "portrait", looks) {
  const def = GENERAL[art];
  const unit = def?.detachment ? " detachment" : "";
  const crest = esc(def?.name?.slice(0,1) || "将");
  return `<img class="${cls}${unit}" src="${looks?.includes(art)&&WARDROBE[art]?styleFace(art):portraitSrc(art)}" data-crest="${crest}" alt=""${cls==="skill-face"?" hidden":""} />`;
}

function sheet(title, body, { wide = false } = {}) {
  return `<div class="veil"><section class="sheet frame${wide ? " wide" : ""}">
    <header><h2>${title}</h2><span class="spacer"></span><button type="button" class="x" data-act="close" aria-label="关闭">×</button></header>
    <div class="body">${body}</div>
  </section></div>`;
}

function live(key, text) {
  return `<span data-live="${key}">${esc(text)}</span>`;
}

import { renderInn } from "./inn-ui.js?v=97f666ac0abd";
import { WARDROBE, styleFace, dressedCard } from "./tavern.js?v=97f666ac0abd";

export function render(state, view) {
  if(view.inn)return renderInn(state,view.inn);
  if(view.mode==="play"&&view.screen==="port"&&view.port)return renderPort(state,view,portrait,esc);
  if(view.mode==="play"&&view.screen==="river"&&view.river)return renderRiver(state,view,portrait,esc);
  if(view.mode==="play"&&view.screen==="command"&&view.cmd)return renderCommand(state,view);
  if (view.album) return officerBook(state || view.trialSave,view,portrait,esc);
  if (view.practice) return `<div class="board exercise" data-screen="battle">
    <div class="game-field"><main class="stage">${renderBattle(state,view)}</main></div>
    <div class="phone-bar"><b>战法演武</b>${state.backToInn?'<button data-act="choose-hero">‹ 返回酒馆</button>':state.champion?'<button data-act="choose-hero">‹ 返回选将</button>':'<button data-act="title">返回标题</button>'}</div>
    <aside class="pocket" aria-label="演武指挥">${fieldOrders(state,view)}</aside>
  </div>`;
  if (view.mode !== "play" || !state) return renderTitle(state, view);
  const pub = publicView(state);
  return `<div class="board" data-screen="${view.screen}">
    <div class="game-field">
      <main class="stage">${renderStage(state, view, pub)}</main>
      ${renderChrome(state, view, pub)}
      ${["city","campaign"].includes(view.screen) && !view.overview ? `<nav class="pan-guides" aria-label="查看地图"><button type="button" data-act="pan" data-arg="-1" aria-label="向左移动地图">‹</button><button type="button" data-act="pan" data-arg="1" aria-label="向右移动地图">›</button></nav>` : ""}
    </div>
    <div class="phone-bar"><b>雄狮九州</b>${["city","campaign"].includes(view.screen) ? `<button data-act="zoom-map" aria-pressed="${!!view.overview}">${view.overview?"近览":"全景"}</button>` : ""}${view.screen==="battle"?"":'<button data-act="title">返回标题</button>'}</div>
    <aside class="pocket" aria-label="指挥">${fieldOrders(state,view)}</aside>
    ${renderModal(state, view)}
    ${renderConfirm(view)}
    ${view.toast ? (view.toastAct
      ? `<button type="button" class="toast toastbtn" data-act="${esc(view.toastAct)}">${esc(view.toast)}</button>`
      : `<div class="toast">${esc(view.toast)}</div>`) : ""}
  </div>`;
}

function fieldRoster(state, battle, done) {
  const seats=Object.values(state.formation.slots);
  const troops=battle ? (done ? applyPlayback(battle,battle.events?.length || 0).left : battle.left || []) :
    seats.map(id=>state.generals.find(g=>g.id===id)).filter(Boolean).map(g=>({
      id:g.id, hp:g.troops, maxHp:maxTroops(state,g), level:g.level,
    }));
  if (!troops.length) return "";
  return `<section class="field-roster"><h3>${battle ? (done ? "战后兵力" : "我军兵力") : "出阵武将"}</h3>${troops.map(u=>{
    const def=GENERAL[u.id];
    const cls=battle?"div":"button";
    return `<${cls} class="field-officer" ${battle ? `data-hpfor="${esc(u.uid || u.id)}"` : `type="button" data-act="field-officer" data-arg="${esc(u.id)}"`}>
      ${portrait(def?.art,"portrait tiny",state.looks||state.tavern?.equipped)}<span>${esc(def?.name || u.name || "部队")}<small>${battle ? esc(def?.troop || "") : `${u.level} 级`}</small></span>
      <span class="strength"><em>${u.hp}</em> / ${u.maxHp}<i><b style="transform:scaleX(${Math.max(0,Math.min(1,u.hp/Math.max(1,u.maxHp)))})"></b></i></span>
    </${cls}>`;
  }).join("")}</section>`;
}

// The compact control panel shares actions with the landscape map. It never
// resolves battles or spends resources on its own.
function fieldOrders(state,view) {
  const button = (action,label,arg="",primary=false) =>
    `<button type="button" data-act="${action}" data-arg="${esc(arg)}" class="${primary?"primary":""}">${esc(label)}</button>`;
  const top = (title,sub="") => `<div class="pocket-title"><span>${esc(sub)}</span><h2>${esc(title)}</h2></div>`;
  const row = (...links)=>`<div class="pocket-actions">${links.join("")}</div>`;
  if (view.screen==="battle" && state.result) {
    const r=state.result;
    const heading = r.title?.split(" VS ").at(-1) || "战场";
    if (view.practice && view.play?.done) return top("演武结束",exerciseName(state)) +
      exerciseActions(state) + vanguard(r) + fieldRoster(state,r,true);
    if (!view.play?.done) return top(view.practice?exerciseName(state):heading,view.practice?(state.stageId?heading:"战法演武"):r.replay?"战报回放":"交战中") +
      (view.practice && state.champion ? exerciseActions(state):"") +
      `<p class="pocket-log" data-battle-lines>两军对峙</p>` +
      row(button("pause","暂停"),button("speed",(view.play?.speed||1)+"×"),button("step","下一手"),button("names","军情"),soundControl(),button("skip","跳过","",true)) + fieldRoster(state,r,false) +
      (r.events?.some(e=>e.charge) ? '<p class="morale-tip"><i></i> 金条为士气，满 100 后可出战法。计策按智力判定。</p>' : "");
    const node=NODES.find(n=>n.id===r.nodeId);
    const end=node && factionDone(state,node.faction);
    const next=node && !r.replay && (!r.win || (!end && !r.repeat) || (end && !state.claimedFaction[node.faction]));
    const offer=r.offer && state.offers?.[r.offer] && !r.replay ? GENERAL[r.offer] : null;
    return top(r.win?"胜利":r.draw?"平局":"败北",heading+" · "+r.rounds+" 回合") + navalSummary(r) + vanguard(r) +
      (r.rewards?.length ? spoils(r.rewards) : `<p>${esc(node && !r.win ? frontAdvice(node,state) : "战斗结束")}</p>`) +
      (offer ? row(button("recruit",`招募${offer.name} · 银 ${offer.silver || 0}`,r.offer)):"") +
      (r.raidNote?`<p>${esc(r.raidNote)}</p>`:"")+
      row(button("leave-battle",view.back==="port"?(r.stage==="summit"?"返回盟台":"返回江陵"):view.back==="river"?"返回赤壁":r.fromMap?"返回战役":r.replay?"返回战报":r.raid?"返回远征" :"返回"),button("rewatch","再看一遍"),["river","port"].includes(view.back)?"":button("analyse","逐招复盘",r.sourceIndex||"0"),next?button("next-battle",!r.win?"再战":end?"领取平定奖励":"下一关","",true):"") + fieldRoster(state,r,true);
  }
  const quest = currentQuest(state);
  let body = "";
  if (view.screen==="campaign") {
    const id=view.faction;
    const f=FACTIONS.find(f=>f.id===id);
    const paths=CHAPTERS[id] || [];
    const next=paths.find(n=>!state.cleared[n.id]);
    const block=campaignGate(state,id);
    const count=paths.filter(n=>state.cleared[n.id]).length;
    const heading = block ? "尚未开放" : next?.name || "全境平定";
    const note = block || (next ? frontAdvice(next,state) || "点进军查看敌军，确认准备就绪后再攻击。"
      : state.claimedFaction[id] ? "平定奖励已领取。可选择另一条战线。" : "前往战役图志，领取平定奖励。");
    const action = !next&&riverReady(state)&&state.claimedFaction[id]?button("river-open","赤壁风云","",true):block || !next
      ? button("open",!next&&!state.claimedFaction[id]?"领取奖励":"战役图志","chapter",true)
      : button("node","进军 · "+next.name,next.id,true);
    body = top(heading,`${f?.name || "征战"}　${count} / ${paths.length}`) + `<p>${esc(note)}</p>` +
      row(action,button("open-form","布阵"),button("open","图志","chapter"),view.trial?button("rest","休整一日"):"") +
      `<nav class="pocket-routes" aria-label="切换战役">${FACTIONS.map(item=>`<button data-act="faction" data-arg="${item.id}" aria-pressed="${item.id===id}">${esc(item.name)}</button>`).join("")}</nav>`;
  } else if (view.screen==="city") {
    const speech=questCopy(state);
    const mark=displayHonor(state);
    body=top(quest?speech.title:portOpen(state)?portLabel(state):riverReady(state)?"赤壁风云":"城内政务",`${mark?mark+" · ":""}${state.lord}　府城 ${state.buildings.main} 级`) +
      `<p>${esc(quest?speech.line:portOpen(state)?portGuide(state):"军政齐备，前往征战或查阅战报。")}</p>` +
      row(quest?button(state.quest.ready?"claim-main":"quest-go",state.quest.ready?"交付任务":"前往","",true):portOpen(state)?button("port-open",portLabel(state),"",true):riverReady(state)?button("river-open","赤壁风云","",true):button("open","战报","secretary"),button("build","府城","main"),button("open","建筑","buildings")) +
      row(button("levy-open","征收"),button("open","科技","tech"),button("open","军营","barracks"),button("open",dailyOrders(state).some(t=>t.ready)?"任务可领":"任务","quest")) + cdBars(state);
  } else {
    const current=REGIONS.find(r=>r.id===state.region);
    body=top(view.screen==="farm"?"田亩":current.name+" · 驻地",state.lord) +
      `<p>${view.screen==="farm"?"点选田块可查看产量和开垦条件。秋季增产两成，冬季停产。":esc(current.desc)}</p>` +
      row(button("open","米市","market"),button("open","军团","corps"),button("open","战报与存档","secretary"));
  }
  return body + fieldRoster(state);
}

function renderTitle(state, view) {
  const picked = view.pick || "zhaolin";
  const hero = GENERAL[picked];
  const seal = `<div class="game-name"><h1>雄狮九州</h1>${view.preview ? '<span>试玩</span>' : ""}</div>`;
  const resume = state ? `<button class="metal-ok" data-act="continue">继续 · ${esc(state.lord)}</button>` : "";
  const notice = view.resetNotice ? `<p class="save-note">${esc(view.resetNotice)}</p>` : "";
  if (view.preview && !view.creating) {
    const fronts = FACTIONS.filter(f => f.after).map(f => {
      const stages = NODES.filter(n => n.faction === f.id);
      const won = stages.filter(n => view.trialSave?.cleared[n.id]).length;
      const guide = f.tagline;
      return `<button class="front-gate ${f.id}" data-act="trial" data-arg="${f.id}">
        <span class="gate-rank">${f.region}　·　${won ? won + " / " + stages.length : "十九关"}</span>
        <strong>${f.name}</strong><span class="gate-hint">${guide}</span>
        <span class="march">${won === stages.length ? "回营" : won ? "续战" : "出征"}<i></i></span>
      </button>`;
    }).join("");
    const jump=(act,caption,count,total)=>`<button type="button" class="jp-jump" data-act="${act}">${caption}${count?` <small>${count}/${total}</small>`:""} ›</button>`;
    const river=view.riverSave?.river;
    const onward=riverContinuation(view.riverSave);
    const current=river?.run?.status==="active"?river.run:null;
    const chibi=view.riverPreview?`<button class="front-gate chibi" data-act="river-preview">
      <span class="gate-rank">长江　·　${current?"第 "+(current.turn+1)+" 回合":river?.best.story?"已破帅舰":"水师新章"}</span>
      <strong>赤壁</strong><span class="gate-hint">${onward||"借东风 · 破连舟"}</span>
      <span class="march">${current?"续航":onward?"续战":"出航"}<i></i></span></button>`:"";
    return `<div class="board titleboard gates ${chibi?"river-home":""}">
      <div class="gate-atmosphere" aria-hidden="true"></div>
      <div class="horizon"></div>${seal}
      <div class="gate-start">${resume}<button class="metal-ok" data-act="new-lord">${state?"新开局":"从平原开局"}</button>${view.earlierSave?'<button class="metal-ok" data-act="earlier">辽东旧档</button>':""}</div>
      <div class="front-pair">${fronts}${chibi}</div>
      <div class="gate-foot">
        <p><span>汉中、淮南共用主城。其余试玩各自存档。</span>${view.portPreview?jump("port-preview","固守江陵",view.portCount,DEFENSE.length):""}${view.crownPreview?jump("crown-preview","问鼎九州",view.crownCount,DUELS.length):""}</p>
        <nav aria-label="快速入口">
          <button class="metal-ok city-gate" data-act="trial-city">进入主城</button>
          <button class="metal-ok gate-inn" data-act="inn">招贤酒馆</button>
          <button class="metal-ok" data-act="officers">群英谱</button>
          <button class="metal-ok gate-drill" data-act="arena">战法演武</button>
          <button class="metal-ok gate-muster" data-act="muster">协同战役</button>
          <button class="metal-ok" data-act="league-preview">联机天下</button>
        </nav>
      </div>${notice}
    </div>`;
  }
  const cards = GENERALS.filter(g => g.starter).map(g => `
    <button type="button" class="card ${g.id === picked ? "on" : ""}" aria-pressed="${g.id === picked}" data-act="pick" data-arg="${g.id}">
      ${portrait(g.art, "portrait sm")}
      <span><b>${esc(g.name)}</b><br><span class="muted">${esc(g.troop)}</span></span>
    </button>`).join("");
  return `<div class="board titleboard create">${seal}
    <section class="plaque">
      <label>主公名号 <input name="lord" type="text" maxlength="8" value="${esc(view.lordName || "长风")}" /></label>
      <div class="starters">${cards}</div>
      <p class="hero-stats" aria-live="polite"><b>${esc(hero.name)}</b>　统 ${hero.lead}　勇 ${hero.courage}　智 ${hero.intel}
        <span class="signature"><strong>${esc(signature(hero.id)?.title || SKILLS[hero.skill].name)}</strong>　${esc(SKILLS[hero.skill].brief)}</span></p>
      <div class="create-actions">
        <button type="button" class="metal-ok" data-act="officers">群英谱</button>
        ${view.preview ? '<button type="button" class="metal-ok" data-act="title">选择战役</button>'
          : '<button type="button" class="metal-ok" data-act="arena">战法演武</button>'}
        ${resume}
        <button type="button" class="metal-ok begin" data-act="begin">开局</button>
      </div>
    </section>${notice}
  </div>`;
}

const DISTRICTS = {
  main: [504,157,210,118], shangshu:[136,139,100,92], strategy:[250,143,110,78],
  granary:[770,111,113,62], vault:[884,155,118,77], drill:[217,262,185,90],
  barracks:[103,234,100,65], market:[637,273,130,83], shop:[788,263,129,82],
  account:[612,347,100,65], mint:[406,277,86,65], post:[357,371,106,72],
  bank:[672,161,87,58], textile:[934,353,88,57], smith:[917,274,114,85], drill2:[315,217,77,50],
};
function sealIcon(id) {
  return `<i class="seal-icon" aria-hidden="true"><img src="${ART}/realm/insignia-${id}.webp" alt=""></i>`;
}
function mark(kind) {
  const glyph = {coin:"gold",ingot:"silver",order:"junling",sack:"grain",troop:"troops",star:"jungong",gift:"gift"};
  return glyph[kind] ? `<i class="mark" aria-hidden="true"><img src="${ART}/ui/icon_${glyph[kind]}_32.webp" alt=""></i>` : "";
}

function formatCd(mins) {
  const seconds = Math.max(0,Math.ceil(mins || 0));
  if (!seconds) return "就绪";
  return seconds < 60 ? `${seconds}秒` : `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
}

function cdBars(state) {
  const names = [["build", "建筑"], ["tech", "科技"], ["campaign", "征战"], ["levy", "征收"], ["rush", "突飞"]];
  return `<div class="cdbars">${names.map(([key, name]) => {
    const left = Math.max(0, state.cd?.[key] || 0);
    const cap = CD_CAP[key] || 1;
    const pct = Math.min(100, Math.round((left / cap) * 100));
    return `<button type="button" class="cdbar ${left >= cap ? "hot" : ""}" data-cd="${key}" data-act="clear-cd" data-arg="${key}" title="冷却满了会变红。点这里用金币消除。">
      <span>${name} <em data-live="cd-${key}">${formatCd(left)}</em></span>
      <i><b style="width:${pct}%"></b></i>
    </button>`;
  }).join("")}</div>`;
}

function mapChrome(state, view, pub) {
  const f = FACTIONS.find(f=>f.id===view.faction) || FACTIONS[0];
  return `<header class="march-head">
    <button class="march-name" data-act="open" data-arg="chapter"><small>${esc(f.region)}</small>${f.name}</button>
    <button data-act="help" data-arg="orders">${mark("order")}军令 ${live("orders",state.res.orders)}/${live("cap",pub.orderCap)}</button>
    <span>免费 ${live("free",state.freeCampaign || 0)}</span>
    <button data-act="help" data-arg="food">${mark("sack")}粮 ${live("food",formatNum(state.res.food))}</button>
    <button data-act="clear-cd" data-arg="campaign">冷却 ${live("cd-campaign",formatCd(state.cd.campaign))}</button>
    ${view.trial ? '<button data-act="rest">休整一日</button>' : ""}
    <button data-act="title">返回标题</button>
  </header>`;
}
function bottomNav(view, state) {
  const link = (id, name, type, icon, secondary = "") =>
    `<button class="dock-link" data-act="${type}" data-arg="${id}" ${secondary ? `data-arg2="${secondary}"` : ""} ${view.screen===id?'aria-current="page"':""}>${sealIcon(icon)}<span>${name}</span></button>`;
  const q = currentQuest(state);
  const daily=dailyOrders(state).filter(t=>t.ready).length;
  return `<footer class="main-dock">
    <button class="dock-quest ${state.quest.ready||daily?"ready":""}" data-act="open" data-arg="quest">${sealIcon("quest")}<span><small>${state.quest.ready?"可交付":daily?daily+" 项可领":"任务与功勋"}</small><b>${esc(q?.title || (portOpen(state)?portLabel(state):riverReady(state)?"赤壁风云":"每日军务"))}</b></span></button>
    ${link("city","主城","screen","city")}
    ${link("campaign","征战","screen","campaign")}
    ${link("drill","部队","open","drill")}
    ${link("raid","军团","command","lion")}
    <button class="dock-link tavern-dock" data-act="inn"><i class="seal-icon"><img src="assets/art/tavern/jug.webp" alt=""></i><span>酒馆</span></button>
    ${link("shop","市肆","open","shop")}
    ${link("world","世界","screen","world","atlas")}
    ${link("more","更多","open","archive")}
  </footer>`;
}

function renderMore(state) {
  const list = [
    ...(portOpen(state)?[["port-open","",portLabel(state)]]:[]),
    ...(riverReady(state)?[["river-open","","赤壁风云"]]:[]),
    ["command","march","协同战役"],["command","raid","军团副本"],["command","wake","武将觉醒"],["command","array","阵位与援军"],
    ["open","buildings","建筑"],["screen","farm","农田"],["screen","world","地区","region"],["open","tech","科技"],
    ["open","enhance","强化"],["open","barracks","军营"],["open","market","米市"],["open","corps","军团"],
    ["open","secretary","战报与存档"],["open","calendar","时令"],["open","news","近况"],["screen","world","聊天","chat"],
    ["open","aide","小秘书"],["screen","world","商铺","mall"],["open","office","官职"],["open","roster","武将册"],["officers","","群英谱"],
  ];
  return `<div class="shortcut-list">${list.map(([action,id,label,tab])=>`<button class="btn ghost" data-act="${action}" data-arg="${id}" ${tab ? `data-arg2="${tab}"` : ""}>${tab==="chat"||id==="secretary"?sealIcon("mail"):""}${label}</button>`).join("")}</div>`;
}

function renderChrome(state, view, pub) {
  if (view.screen === "battle") return "";
  if (view.screen === "campaign") return mapChrome(state,view,pub) + bottomNav(view,state);
  const troops = state.generals.reduce((sum,g)=>sum + g.troops,0);
  const speech = questCopy(state);
  const riverNext=!currentQuest(state)&&riverReady(state);
  const portNext=riverNext&&portOpen(state)&&state.river?.run?.status!=="active";
  const honor=displayHonor(state);
  const advisor = view.screen === "city" && !view.hideAdvisor && !view.modal && (currentQuest(state)||riverNext)
    ? `<aside class="guide-note">
        <button type="button" class="guide-close" data-act="skip-advisor" aria-label="收起指引">×</button>
        <b>${portNext?portLabel(state):riverNext?"赤壁风云":esc(speech.title)}</b>
        <p>${portNext?portGuide(state):riverNext?(state.river?.run?.status==="active"?"水师正在江上待命，继续上次的航程。":state.river?.best.story?"再探支流，或在鏖战难度下挑战曹军。":"六路已平，率本阵前往夏口迎击曹军。"):esc(speech.line)}</p>
        <button class="guide-go" data-act="${portNext?"port-open":riverNext?"river-open":state.quest.ready ? "claim-main" : "quest-go"}">${state.quest.ready ? "交付任务" : "前往"} ›</button>
      </aside>` : "";
  return `<header class="court-hud">
    <button class="lord-card" data-act="build" data-arg="main">
      ${portrait(state.mainGeneral,"portrait",state.tavern?.equipped)}<span>${honor?`<small class="honor-name">${honor}</small>`:""}<b>${esc(state.lord)}</b>府城 ${state.buildings.main} 级</span>
    </button>
    <div class="court-center">
      <nav class="resources" aria-label="资源">
        <button data-act="help" data-arg="gold">${mark("coin")}金 ${live("gold",formatNum(state.res.gold))}</button>
        <button data-act="help" data-arg="silver">${mark("ingot")}银 ${live("silver",formatNum(state.res.silver))}</button>
        <button data-act="help" data-arg="orders">${mark("order")}军令 ${live("orders",state.res.orders)}/${live("cap",pub.orderCap)}</button>
        <button data-act="help" data-arg="food">${mark("sack")}粮 ${live("food",formatNum(state.res.food))}</button>
        <button data-act="open" data-arg="roster">${mark("troop")}兵 ${live("troops",formatNum(troops))}</button>
        <button data-act="help" data-arg="merit">${mark("star")}军功 ${live("merit",formatNum(state.res.merit))}</button>
      </nav>
      ${cdBars(state)}
    </div>
    <button class="season" data-act="open" data-arg="calendar">${live("day",pub.seasonName+" 第"+pub.dayNo+"日")}${live("clock",pub.time)}</button>
    <button class="to-title" data-act="title">返回<br>标题</button>
  </header>
  ${bottomNav(view,state)}${advisor}`;
}

function renderStage(state, view, pub) {
  if (view.screen === "battle") return renderBattle(state, view);
  if (view.screen === "campaign") return renderCampaign(state, view);
  if (view.screen === "world") return renderWorld(state, view);
  if (view.screen === "farm") return renderFarm(state);
  return renderCity(state, view);
}

function renderCity(state, view) {
  // Anchor each plaque to the foot of its compound in the 1000 x 562 painting.
  // The two stages share roads and foundations. Future sites have no active
  // button until their unlock level, even if the district already has scenery.
  const hall = state.buildings.main;
  const city = hall >= 8 ? "capital" : "county";
  const structures = BUILDINGS.filter(b=> !b.house && (state.buildings[b.id] || b.unlock <= hall)).map(b=>{
    const [x,y,w,h] = DISTRICTS[b.id];
    const lv = state.buildings[b.id] || 0;
    const label = `${b.name} ${lv ? lv+"级" : "可建造"}`;
    return `<button type="button" class="landmark ${lv ? "" : "foundation"} ${b.id==="main"?"palace":""}"
      style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" data-act="build" data-arg="${b.id}" aria-label="${esc(label)}" title="${esc(label)}">
      <span>${esc(b.name)}<em>${lv || "＋"}</em></span></button>`;
  }).join("");
  const houses = BUILDINGS.filter(b=>b.house && state.buildings[b.id]).length;
  const shortcuts = [
    [835,388,192,85,"open","homes","闾舍",houses],
    [501,422,156,58,"screen","campaign","出征"],
    [167,373,150,65,"screen","farm","田庄"],
  ].map(([x,y,w,h,type,id,name,n])=>`<button type="button" class="landmark lane ${id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" data-act="${type}" data-arg="${id}"><span>${name}${n ? `<em>${n}</em>` : ""}</span></button>`).join("");
  const rems = reminders(state).filter(r=>r.act!=="open-quest" && r.act!=="open-tech" && r.text!=="突飞猛进可用")
    .map(r=>`<button type="button" data-act="${r.act}">${esc(r.text)}</button>`).join("");
  return `<div class="canvas city-view ${view.quietCity?"quiet-city":""}">
    <div class="iso-fit"><div class="pan-width"><div class="iso-stage citadel">
      <img class="city-base" src="${ART}/realm/${city}.webp" alt="" width="1000" height="562" decoding="sync" fetchpriority="high">
      <div class="street-life" aria-hidden="true"><i class="forge-light"></i><i class="chimney"></i><i class="canal"></i>${[0,1,2,3,4,5].map(i=>`<i class="sparkle s${i}"></i>`).join("")}</div>
      ${structures}${shortcuts}
    </div></div></div>
    <nav class="city-orders" aria-label="城务"><button data-act="open" data-arg="buildings">${sealIcon("archive")}城内建筑</button>${rems}
      <button type="button" class="quiet-toggle" data-act="city-labels" aria-pressed="${!!view.quietCity}">${view.quietCity?"显示地名":"隐去地名"}</button></nav>
  </div>`;
}

// Coordinates are feet of the different sites in each painting. Reserve the
// lower edge for names and the chapter selector, even on the 30-stop road.
const ROUTES = {
  hanzhong: [
    [81,397],[204,372],[335,407],[461,372],[604,404],[738,379],[875,398],
    [927,265],[792,259],[646,276],[496,239],[339,273],[213,253],[78,257],
    [132,146],[333,155],[481,143],[634,159],[829,146],
  ],
  huainan: [
    [91,383],[222,405],[352,381],[489,405],[658,385],[806,406],
    [921,375],[838,258],[707,255],[550,266],[391,261],[231,273],[76,255],
    [111,143],[280,160],[442,141],[581,157],[707,143],[878,147],
  ],
  gongsun: [
    [86,392],[222,359],[372,404],[543,368],[695,413],[828,368],[929,285],
    [786,256],[641,275],[520,262],[379,280],[236,222],[92,257],
    [115,141],[342,149],[467,142],[596,158],[737,145],[899,145],
  ],
  xiaoshi: [
    [67,303],[195,379],[340,414],[471,386],[614,405],[773,382],[919,396],
    [876,266],[699,263],[568,255],[429,270],[299,258],[172,251],
    [70,143],[258,141],[410,152],[569,142],[713,147],[863,145],
  ],
  huangjin: [
    [78,385],[203,356],[349,409],[487,365],[622,408],[766,380],[916,408],
    [919,284],[774,254],[638,300],[489,255],[357,288],[207,241],[76,277],
    [89,146],[227,138],[355,163],[501,145],[651,156],[780,138],[911,152],
  ],
};
function frontSpot(i, faction) {
  if (ROUTES[faction]) return ROUTES[faction][i];
  const r = i<7 ? 0 : i<15 ? 1 : i<23 ? 2 : 3;
  const index=i-[0,7,15,23][r];
  const step=[137,121,121,137][r];
  return [(r%2 ? 914 : 86) + index*step*(r%2?-1:1), 407-r*88+[-2,3,-3,2,-3,3,-2,3][index]];
}
function waypoint(n,i,total) {
  if (i===total-1) return "citadel";
  if (n.kind === "boss" || n.kind === "legion") return "gate";
  if (n.kind === "leader" || n.kind === "elite") return i%2?"camp":"tower";
  return ["tent","supply","tower","tent","camp"][i%5];
}
function trail(points) {
  if (!points.length) return "";
  let d="M"+points[0].join(" ");
  for (let i=1;i<points.length;i++) {
    const [x,y]=points[i], [a,b]=points[i-1];
    const off=(i%2?1:-1)*(Math.abs(x-a)>90?14:4);
    d+=` C${a+(x-a)*.38} ${b+off} ${x-(x-a)*.38} ${y+off} ${x} ${y}`;
  }
  return d;
}

function renderCampaign(state, view) {
  const faction = view.faction || "huangjin";
  const meta = FACTIONS.find(f => f.id === faction);
  const tabs = FACTIONS.map(f => {
    const all = CHAPTERS[f.id];
    const got = all.filter(n => state.cleared[n.id]).length;
    const selected = f.id === faction;
    const lock = campaignGate(state,f.id);
    const complete = got === all.length && !state.claimedFaction[f.id];
    return `<button type="button" class="route-tab${complete ? " available" : ""}" aria-pressed="${selected}" data-act="faction" data-arg="${f.id}" title="${esc(lock || f.region)}">
      <b>${esc(f.name)}</b><small>${complete ? "可领奖" : `${got}/${all.length}`}</small></button>`;
  }).join("");
  const done = factionDone(state, faction);
  const claimed = state.claimedFaction[faction];
  const lock = campaignGate(state, faction);
  const nodes = CHAPTERS[faction];
  const next = nodes.find(n => !state.cleared[n.id]);
  const points = nodes.map((n, i) => frontSpot(i,faction,nodes.length));
  const cleared = next ? nodes.indexOf(next) : nodes.length;
  const line=trail(points);
  const road = `<svg class="march-road" viewBox="0 0 1000 562" aria-hidden="true">
    <path d="${line}"/><path d="${line}"/>
    ${cleared ? `<path class="traversed" d="${trail(points.slice(0,cleared+1))}"/>` : ""}
  </svg>`;
  const camps = nodes.map((n, index) => {
    const [x,y] = points[index];
    const locked = !!lock || n.req.some(id => !state.cleared[id]);
    const won = Boolean(state.cleared[n.id]);
    const current = n === next && !locked;
    const label = `${n.name} ${n.level}级${won ? " 已攻克" : locked ? " 未开放" : ""}`;
    const icon = waypoint(n,index,nodes.length);
    return `<button type="button" class="campbtn ${won ? "done" : ""} ${locked ? "locked" : ""} ${current ? "current" : ""} ${n.kind} site-${icon}"
      style="left:${x}px;top:${y}px;z-index:${y}"
      data-act="node" data-arg="${n.id}" title="${esc(label)}" aria-label="第${index+1}关 ${esc(label)}${current ? " 可出征" : ""}" ${current?'aria-current="step"':""}>
      <img src="${ART}/realm/camps-${icon}.webp" alt=""><span class="lvtag"><em>${won ? "✓" : index+1}</em>${esc(n.name)}</span></button>`;
  }).join("");
  const background = meta.after ? `campaign/${faction}` : ({
    huangjin:"realm/provinces",dongzhuo:"realm/luoyang",gongsun:"realm/snow",xiaoshi:"realm/orchards",
  })[faction];

  const blocked = lock || (next && next.req.some(id=>!state.cleared[id]) ? "先过前关" : "");
  const naval=done&&claimed&&riverReady(state);
  const action = naval ? "赤壁风云" : done && !claimed ? "领取奖励" : blocked ? "开放条件" : next ? `进军 · ${next.name}` : "全境平定";
  const target = naval ? 'data-act="river-open"' : !blocked && next ? `data-act="node" data-arg="${next.id}"` : 'data-act="open" data-arg="chapter"';
  return `<div class="canvas flash campaign-map new-front land-${faction} ${nodes.length>21?"dense":""}">
    <div class="iso-fit"><div class="pan-width"><div class="iso-stage" style="width:1000px;height:562px;background-image:url(${ART}/${background}.webp)">
      ${road}${camps}
    </div></div></div>
    <div class="canvas-ui">
      <div class="route-dock">
        <button type="button" class="chapter-guide" data-act="open" data-arg="chapter">战役图志</button>
        <nav class="route-list" aria-label="战役">${tabs}</nav>
        <button type="button" class="march-now" ${target}>${esc(action)}</button>
      </div>
    </div></div>`;
}

function provinceCard(state,r,detail=false) {
  const move=relocationPreview(state,r.id), current=r.id===state.region;
  return `<article class="province-info">
    <b>${esc(r.name)}</b> · 府城 ${r.min}–${current&&r.id==="jiangling"?cityLimit(state):r.max} 级
    <p>${esc(r.desc)}</p>
    ${current?`<span class="good">驻地 · 繁荣 ${state.prosperity}</span>${r.id==="jiangling"?'<button class="btn" data-act="port-open">守城</button>':""}`:detail?
      `${move.cost?`<p>迁移将放弃外地银矿与客田。现有 ${formatNum(state.res.silver)} 银。</p>`:""}
       ${move.error?`<p class="bad">${esc(move.error)}</p>`:""}`:""}
    ${!current?`<button class="btn ${detail?"":"ghost"}" data-act="${detail?"move":"province"}" data-arg="${r.id}" ${detail&&move.error?"disabled":""}>${detail?move.cost?`迁移 · ${move.cost} 银`:"未开放":"查看"}</button>`:""}
    ${detail?`<button class="btn ghost" data-act="world-tab" data-arg="region">地区军务</button>
      ${!current&&r.id==="jiangling"&&!portOpen(state)&&riverReady(state)?'<button class="btn" data-act="river-open">赤壁风云</button>':!current && r.need && !factionDone(state,r.need)?'<button class="btn" data-act="screen" data-arg="campaign">征战</button>':
        r.nation && !state.nation?'<button class="btn" data-act="world-tab" data-arg="war">选择国家</button>':""}`:""}
  </article>`;
}

const SEATS={
  beiping:[74,23,74,21,"gate"],pingyuan:[62,47,66,45,"tower"],luoyang:[45,38,32,37,"citadel"],
  jianning:[31,67,25,67,"camp"],wu:[75,68,76,72,"gate"],jiangling:[51,71,51,72,"citadel"],
};
function renderWorld(state,view) {
  const tab=view?.worldTab || "atlas";
  const tabs=[["region","地区"],["war","国战"],["rank","竞技"],["hunt","狩猎"],["mall","商城"],["chat","聊天"]]
    .map(([id,name])=>`<button type="button" class="btn ${tab===id?"":"ghost"}" data-act="world-tab" data-arg="${id}">${name}</button>`).join("");
  if (tab==="atlas") {
    const seats=REGIONS.map(r=>{
      const [x,y,px,py,model]=SEATS[r.id];
      const current=state.region===r.id;
      const nation=NATIONS.find(n=>n.id===r.nation);
      return `<button class="seat ${current?"held":""}" style="--x:${x}%;--y:${y}%;--px:${px}%;--py:${py}%" data-act="province" data-arg="${r.id}">
        <img src="${ART}/realm/camps-${model}.webp" alt="">
        <span>${current?"<small>驻</small>":nation?`<small>${esc(nation.name)}</small>`:""}${esc(r.id==="wu"?"吴郡":r.name)}</span>
      </button>`;
    }).join("");
    return `<div class="canvas chart empire">
      <div class="chart-ground"><div class="chart-label"><b>天下舆图</b><span>繁荣 ${state.prosperity}</span></div>${seats}</div>
      <nav class="atlas-commands" aria-label="天下">${tabs}</nav>
    </div>`;
  }
  const cards=REGIONS.map(r=>provinceCard(state,r)).join("");
  const mines = MINES.filter(m=>m.region===state.region).map((m) => `<article>${esc(m.name)} · ${esc(REGIONS.find((r) => r.id === m.region).name)} · ${m.perHour}/时
    ${state.mines[m.id] ? `<button class="btn ghost" data-act="drop-mine" data-arg="${m.id}">放弃</button>` : `<button class="btn" data-act="mine" data-arg="${m.id}">争夺</button>`}</article>`).join("");
  const vassals = VASSALS.filter(v=>v.region===state.region||state.vassals[v.id]).map((v) => `<article>${esc(v.name)} · 每日上缴约 ${Math.floor(90 * v.power * 0.1)} 银 · 需威望 ${v.needPrestige}
    ${state.vassals[v.id] ? `<button class="btn ghost" data-act="release" data-arg="${v.id}">放弃</button>` : `<button class="btn" data-act="subdue" data-arg="${v.id}">征服</button>`}</article>`).join("");
  let body = "";
  if (tab === "war") body = renderNation(state);
  else if (tab === "rank") body = renderRank(state);
  else if (tab === "hunt") body = renderHunt(state, view);
  else if (tab === "mall") body = renderMall(state);
  else if (tab === "chat") body = renderChat(state);
  else body = `<p>投资当前城池，提高繁荣与威望。冷却 60 分。${state.abs < state.investReady ? `剩余 ${state.investReady - state.abs} 分` : ""}</p>
      ${winterReason(state, "lord") ? `<p class="bad">眼下是冬季：不能攻打地区城、夺矿或征服。点下方按钮会说明原因。开春在 05:00。</p>` : ""}
      <button type="button" class="btn" data-act="invest">投资 500 银</button>
      <button type="button" class="btn ghost" data-act="truce">${state.abs < (state.truceUntil || 0) ? `免战中 ${state.truceUntil - state.abs} 分` : "免战一个时辰"}</button>
      <h3>地区</h3><div class="shop">${cards}</div>
      <h3>城池</h3><div class="shop">${renderLordCards(state)}</div>
      <h3>银矿</h3><div class="shop">${mines}</div>
      <h3>属臣 · 上缴其征收的一成</h3><div class="shop">${vassals}</div>`;
  return `<div class="canvas chart empire"></div><div class="veil mapveil">
    <section class="sheet frame mapcard"><header><button type="button" class="map-back" data-act="world-tab" data-arg="atlas">‹ 舆图</button>
      <nav class="world-nav">${tabs}</nav><button class="x" aria-label="返回主城" data-act="screen" data-arg="city">×</button></header><div class="body">
      ${body}
    </div></section></div>`;
}

function renderLordCards(state) {
  return listLords(state).map((lord) => {
    const white = lord.color === "white";
    const tone = white ? "白名受保护，新立或休整，不能攻打，不扣军令" : lord.color === "gold" ? "黄名，可攻打" : lord.color === "green" ? "绿名，可攻打" : "蓝名，可攻打";
    return `<article class="tone-${lord.color}"><b>${esc(lord.name)}</b> · ${esc(NATIONS.find((n) => n.id === lord.nation)?.name || "")} · Lv.${lord.level}<br>
    <span class="muted">${esc(REGIONS.find((r) => r.id === lord.region)?.name || "")} · ${esc(tone)}</span><br>
    <button class="btn" data-act="attack-lord" data-arg="${lord.id}">${white ? "不可攻打" : "攻打"}</button></article>`;
  }).join("");
}

function renderNation(state) {
  const scores = state.nationScore || { wei: 3, shu: 2, wu: 2 };
  const ready = factionDone(state, "dongzhuo");
  const bars = NATIONS.map((n) => `<article><b style="color:${n.color}">${n.name}</b> 城 ${scores[n.id] || 0}<br>
    ${!state.nation ? "" : state.nation === n.id ? `<span class="good">本国</span>` : `<button class="btn" data-act="nation-war" data-arg="${n.id}">地区战</button>`}
    ${!state.nation && ready ? `<button class="btn ghost" data-act="nation" data-arg="${n.id}">投效${n.name}</button>` : ""}
  </article>`).join("");
  const mine = state.nation ? NATIONS.find((n) => n.id === state.nation).name : "未定";
  const winter = winterReason(state, "war");
  const choose = state.nation
    ? ""
    : ready
      ? `<p class="good">董卓大营已破。选定魏、蜀或吴，选定之后不能改。北平是魏，建宁是蜀，吴是吴。</p>`
      : `<p class="muted">打通洛阳的三十关后，可在这里投效魏、蜀或吴。</p>`;
  return `<p>所属国家　${mine}。城池少的两国自动结盟，彼此不能互攻。</p>
    ${choose}
    ${winter ? `<p class="bad">${esc(winter)}</p>` : `<p class="muted">开春、入夏、入秋都可以地区战。冬季在 05:00 封路，要等下一次交春。</p>`}
    <div class="shop">${bars}</div>`;
}

function renderRank(state) {
  const rows = [{ name: state.lord, prestige: state.res.prestige, self: true }, ...listLords(state).map((l) => ({ name: l.name, prestige: { white: 200, blue: 800, green: 2200, gold: 6000 }[l.color] || 400, id: l.id }))]
    .sort((a, b) => b.prestige - a.prestige);
  const winter = winterReason(state, "rank");
  return `<p>竞技按威望排列。挑战会打一场，胜则按对方颜色记威望。</p>
    ${winter ? `<p class="bad">${esc(winter)}</p>` : ""}` + rows.map((r, i) => `<div class="rowline"><span>${i + 1}. ${esc(r.name)} · ${r.prestige}</span>${r.self ? `<span class="good">自己</span>` : `<button class="btn ghost" data-act="attack-lord" data-arg="${r.id}">挑战</button>`}</div>`).join("");
}

function renderHunt(state, view) {
  const gid = view?.gid || state.mainGeneral;
  const names = state.generals.map((g) => `<button class="btn ${g.id === gid ? "" : "ghost"}" data-act="gid" data-arg="${g.id}">${esc(GENERAL[g.id].name)}</button>`).join(" ");
  return `<p>近郊每日 3 次，80 粮，三维 +1，不超过等级+20。深山每日 1 次，5 金，+2，不超过等级+30。</p>
    <div class="rowline">${names}</div>
    <div class="rowline">
      <button class="btn" data-act="hunt" data-arg="${gid}" data-arg2="near">近郊 ${state.daily.huntNear || 0}/3</button>
      <button class="btn ghost" data-act="hunt" data-arg="${gid}" data-arg2="deep">深山 ${state.daily.huntDeep || 0}/1</button>
    </div>`;
}

function renderMall(state) {
  const bought = state.daily.mall || {};
  return `<p>只用游戏里的金子。不连接任何支付。亥时刷新限购。</p><div class="shop">${MALL.map((item) => {
    const locked = item.need && state.buildings.main < item.need;
    return `<article><b>${esc(item.name)}</b><br>${item.gold} 金 · 今日 ${bought[item.id] || 0}/${item.daily}${locked ? ` · 府城 ${item.need} 级` : ""}
    <button class="btn" data-act="mall" data-arg="${item.id}" ${locked ? "disabled" : ""}>${locked ? "未开放" : "购买"}</button></article>`;
  }).join("")}</div>`;
}

function chatLines(state) {
  const n = Math.floor((state.abs || 0) / 40);
  const seeded = [0, 1, 2, 3, 4, 5].map((i) => CHAT_SEED[(n + i) % CHAT_SEED.length]);
  return [...seeded, ...(state.chat || [])].slice(-12);
}

function renderChat(state) {
  const lines = chatLines(state).map((line) => `<div><b>${esc(line.ch)}</b> ${esc(line.text)}</div>`).join("");
  return `<div class="battlelog" style="position:static;width:auto;max-height:180px">${lines}</div>
    <p class="muted">国家频道需要已选国家，且威望至少 100。世界频道只有系统公告。</p>
    <div class="field"><input name="chat" type="text" maxlength="40" placeholder="写给本国" /></div>
    <button class="btn" data-act="say">发送</button>`;
}

const FARMLANDS={
  garden:[47,45,48,45],thin:[26,66,25,68],normal:[58,68,61,72],
  rich:[73,48,80,45],nf1:[20,36,20,34],
};
function fields(state) {
  const season=clock(state.abs).season;
  return [...PLOTS,...NPC_FARMS].map(p=>{
    const npc=p.needMain!=null;
    const owned=!!(npc?state.npcFarms[p.id]:state.plots[p.id]);
    const hour=Math.floor(farmHour(npc?"npc":p.kind,season,state.techs.nongzheng||0,state.corps?.farm||0));
    const need=npc?p.needMain:p.need;
    return {...p,npc,owned,hour,need,ready:state.buildings.main>=need};
  });
}

function renderFarm(state) {
  const plots=fields(state);
  const pins=plots.map(p=>{
    const [x,y,px,py]=FARMLANDS[p.id];
    return `<button class="plot-post ${p.owned?"held":""}" style="--x:${x}%;--y:${y}%;--px:${px}%;--py:${py}%" data-act="field" data-arg="${p.id}">
      <span>${esc(p.name)}</span><em>${p.owned?`＋${p.hour} 粮`:p.ready?(p.npc?"可争夺":"可开垦"):`府城 ${p.need} 级`}</em>
    </button>`;
  }).join("");
  const total=plots.reduce((sum,p)=>sum+(p.owned?p.hour:0),0);
  return `<div class="canvas chart harvest">
    <div class="chart-ground"><div class="chart-label"><b>城郊田庄</b><span>${mark("sack")} ${total} 粮 / 时辰</span></div>${pins}</div>
    <nav class="atlas-commands">
      <button class="btn" data-act="open" data-arg="fields">田册</button>
      <button class="btn ghost" data-act="open" data-arg="market">米市</button>
      <button class="btn ghost" data-act="build" data-arg="granary">粮仓</button>
      <button class="btn ghost" data-act="screen" data-arg="city">回城</button>
    </nav>
  </div>`;
}

function renderFields(state,id) {
  const plots=fields(state).filter(p=>!id||p.id===id);
  const winter=winterReason(state,"farm");
  return `<p class="muted">产量按游戏内的时辰累计。秋季增产两成，冬季停产。</p>
    ${winter?`<p class="bad">${esc(winter)}</p>`:""}
    <div class="${id?"selected-plot":"shop"}">${plots.map(p=>`<article><b>${esc(p.name)}</b> · ${p.hour} 粮 / 时辰
      <p>${p.owned?`<span class="good">耕种中</span>${p.npc?" · 放弃将失去 20 威望":""}`:p.npc?`敌军 ${p.level} 级 · 府城 ${p.need} 级可争夺`:`府城 ${p.need} 级可开垦`}</p>
      ${id?`<button class="btn ${p.owned?"ghost":""}" data-act="${p.owned?"drop-plot":p.npc?"npc-farm":"take-plot"}" data-arg="${p.id}" ${!p.owned && (!p.ready || (p.npc && winter))?"disabled":""}>${p.owned?"放弃":p.ready?p.npc?"争夺":"占领":"未开放"}</button>`:
        `<button type="button" class="btn ghost" data-act="field" data-arg="${p.id}">查看</button>`}
    </article>`).join("")}</div>`;
}

export function applyPlayback(result, index) {
  const left = (result.left || []).map((u) => ({ ...u }));
  const right = (result.right || []).map((u) => ({ ...u, uid: u.uid || `${u.id}@${u.pos}` }));
  const byId = Object.fromEntries([...left, ...right].map((u) => [u.uid || u.id, u]));
  const events = result.events || [];
  const shown = events.slice(0, index);
  const last = shown.at(-1) || null;
  for (const ev of shown) {
    if (Array.isArray(ev.charge)) for (const pair of ev.charge) {
      if (Array.isArray(pair) && Object.hasOwn(byId,pair[0])) byId[pair[0]].morale=pair[1];
    }
    if (!ev.amount || !ev.targetId) continue;
    const t = byId[ev.targetId];
    if (!t) continue;
    t.hp = afterHit(t.hp, t.maxHp, ev);
  }
  return { left, right, shown, last };
}

// Count only losses inflicted on opponents. Replays use the same recorded hits.
  function navalSummary(result) {
    const n=result.naval;
    if(!n)return "";
    const effects=[];
    if(n.guard)effects.push("本战承伤 −"+n.guard+"%");
    if(n.morale)effects.push("全军士气合计 +"+n.morale);
    if(n.volley)effects.push("开战前削敌 "+formatNum(n.volley)+" 兵");
    if(!effects.length)effects.push("无可提升士气的部队");
    return `<div class="battle-orders"><strong>${esc(n.wind)} · ${esc(n.order)}</strong><span>${esc(effects.join("　"))}</span></div>`;
  }
  function vanguard(result) {
    const foes = new Map((result.right || []).map(u=>[u.uid || `${u.id}@${u.pos}`,{...u}]));
    const squad = new Map((result.left || []).map(u=>[u.uid || u.id,{unit:u, damage:0, routed:0}]));
    for (const e of result.events || []) {
      const target=foes.get(e.targetId);
      if (!target) continue;
      const before=target.hp;
      target.hp=afterHit(before,target.maxHp,e);
      if(e.turn===0)continue;
      const tally=squad.get(e.actorId);
      if (!tally || target.hp>=before) continue;
      tally.damage+=before-target.hp;
      if (target.hp===0) tally.routed++;
    }
    const first=[...squad.values()].sort((a,b)=>b.damage-a.damage || b.routed-a.routed)[0];
    if (!first?.damage) return "";
    const d=GENERAL[first.unit.id];
    if (!d || d.detachment) return "";
    return `<div class="battle-honor">
      ${portrait(d.art,"honor-face")}<div><small>破敌先锋</small><strong>${esc(d.name)}</strong></div>
      <span>伤敌 <b>${formatNum(first.damage)}</b></span><span>击溃 <b>${first.routed}</b> 队</span>
    </div>`;
  }

function spoils(list) {
  return `<div class="spoils">${list.map(entry=>{
    const kind=({银:"ingot",粮:"sack",金:"coin",军功:"star"})[entry.split(" ")[0]] || "gift";
    return `<span>${mark(kind)}${esc(entry)}</span>`;
  }).join("")}</div>`;
}

function battleAssets(frame,looks) {
  const names=new Set(["letters"]);
  for (const [side,army] of [frame.left,frame.right].entries()) {
    for (const u of army) {
      const type=sheetFor(u.klass || GENERAL[u.id]?.klass);
      if (type) names.add((side ? "red-" : "") + type);
      if (["jiaxu","zhaolin","zhangjiao","qiantao"].includes(u.id)) names.add("aces");
      const card=dressedCard(u.id,side===0&&looks?.includes(u.id));
      if(card?.skin)names.add("portents");
      if(card){
        const model=costume(card,GENERAL[u.id]);
        if(model)names.add(model[0]);
        const stride=strideFor(model);
        if(stride)names.add(stride[0]);
        if(card.model!=="dian")names.add("omens");
        names.add(card.art);
        if(!card.skin && card.model!=="dian")names.add("inscriptions"+Math.floor(card.index/40));
      }
      if (u.id==="pw_wei_60") for (const key of ["warrior","dash","comic","shout"]) names.add(key);
    }
  }
  return `<div hidden aria-hidden="true">${[...names].map(key=>
    `<img data-paint="${key}" src="${ART}/motion/${key}.webp" alt="" decoding="async" fetchpriority="high">`
  ).join("")}</div>`;
}

function meterCharge(unit,tracked) {
  const g=GENERAL[unit.id];
  if (!tracked || !g || !moraleUser(g)) return "";
  const value=Math.min(100,Math.max(0,Number(unit.morale)||0));
  return `<em class="spirit${value===100?" primed":""}" style="--qi:${value/100}" title="士气 ${unit.morale||0}/100" aria-label="士气 ${unit.morale||0}/100"></em>`;
}

function exerciseName(scene) {
  const card=signature(scene.champion);
  const look=scene.looks?.includes(scene.champion)&&WARDROBE[scene.champion];
  return card ? card.name+" · "+(look?look.effect:card.title) : "虎卫 · 典韦";
}
function exerciseActions(scene) {
  if(scene.backToInn)return `<nav aria-label="酒馆试战" class="hero-actions inn-actions">
    <button type="button" data-act="choose-hero">回酒馆</button>
    <button type="button" data-act="drill">重演</button>
    ${scene.lookAvailable?`<button type="button" data-act="swap-look">${scene.looks.length?"看原版":"试新装"}</button>`:""}
  </nav>`;
  if(!scene.champion) return `<div class="rowline legacy-try"><button type="button" class="btn" data-act="drill">再演一次</button>
    <button type="button" class="btn ghost" data-act="choose-hero">换将</button><button type="button" class="btn ghost" data-act="title">返回标题</button></div>`;
  return `<nav aria-label="演武选将" class="hero-actions">
    <button type="button" data-act="hero-prev">‹ 上一将</button>
    <button type="button" data-act="drill">重演</button>
    <button type="button" data-act="hero-next">下一将 ›</button>
    <button type="button" data-act="choose-hero">换将</button>
  </nav>`;
}

// In an open drill centre the leading file and keep its ranks aligned on
// both sides. Campaign encounters always retain the map's original lanes.
const exhibitionLane=[0,2,1,3,5,4,6,8,7,9];
function armyHtml(units, mirror, tracked, exhibition, looks) {
  const flag = flagDraw(mirror ? "red" : "blue", mirror);
  return units.map(u => {
    const spot = FORM[exhibition?exhibitionLane[u.pos]:u.pos] || FORM[5];
    const x = mirror ? 1000 - spot[0] : spot[0];
    const y = spot[1];
    const kind = stackKind(u.klass?u:GENERAL[u.id]||u);
    const sprite = (sheet, cls) => `<img class="troop ${cls}" src="${ART}/realm/${sheet}-${kind}.webp" alt="" decoding="sync">`;
    const layer = (pos) => `<span class="rank-file ${pos}">${sprite(mirror?"opponents":"guard","standing")}${sprite(mirror?"retort":"advance","striking")}</span>`;
    const rear = !["mechanic","scheme","medic","support"].includes(kind);
    const flagName = (u.name || "兵").slice(0,1);
    return `<div class="unitstack ${mirror ? "foe" : ""} ${u.hp <= 0 ? "down" : ""}" ${looks?.includes(u.id)&&WARDROBE[u.id]?'data-look="silk"':""} data-unit="${esc(u.uid || u.id)}" data-class="${esc(GENERAL[u.id]?.klass || u.klass)}" data-rank="${(u.pos-1)%3}" data-x="${x}" data-y="${y}" style="left:${x/10}%;top:${y/6}%;z-index:${y}">
      ${portrait(u.id,"skill-face",looks)}
      <div class="squad">
        <span class="bflag" style="width:${flag.w}px;height:${flag.h}px"><img src="${flag.src}" alt=""><b>${esc(flagName)}</b></span>
        ${rear ? layer("rear") : ""}${layer(rear ? "vanguard":"engine")}
        <div class="unit-tally"><b>${esc(u.name)}</b><span>${u.hp}</span><i style="transform:scaleX(${u.hp / Math.max(1,u.maxHp)})"></i>${meterCharge(u,tracked)}</div>
      </div>
    </div>`;
  }).join("");
}

function soundControl() {
  const on=soundOn();
  return `<button type="button" class="btn ghost" data-act="sound" title="战斗音效" aria-label="战斗音效" aria-pressed="${on}">${on?"有声":"静音"}</button>`;
}

function renderBattle(state, view) {
  const result = state.result;
  if (!result) return `<div class="scene battle"></div>`;
  const play = view.play || { i: result.events?.length || 0, done: true };
  const frame = applyPlayback(result, play.i || 0);
  const log = replayLines(frame.shown).slice(-2).map(text=>`<div>${esc(text)}</div>`).join("");
  const looks=state.looks||state.tavern?.equipped;
  const exhibition = !!(view.practice && state.champion && !result.stage);
  const done = play.done || (play.i || 0) >= (result.events?.length || 0);
  const reward = (result.rewards || []).join("，");
  const round = frame.shown.length ? (frame.shown[frame.shown.length - 1].round || 1) : 1;
  const node = result.nodeId && NODES.find(n => n.id === result.nodeId);
  const chapterDone = node && factionDone(state, node.faction);
  const goNext = node && !result.replay && (!result.win || (!chapterDone && !result.repeat) || (chapterDone && !state.claimedFaction[node.faction]));
  const foe = String(result.title || "").replace(`${state.lord} VS `, "");
  const foePlate=result.raid?foe.split("/")[0].replace("·锐","").trim():foe;
  const sidePct = (list) => {
    const max = (list || []).reduce((s, u) => s + (u.maxHp || 0), 0) || 1;
    const now = (list || []).reduce((s, u) => s + Math.max(0, u.hp || 0), 0);
    return now / max;
  };
  const tracked=result.events?.some(e=>e.charge)||[...frame.left,...frame.right].some(u=>u.morale>0);
  const terrain=result.stage==="summit"?(BANNERS[DUELS[result.challenge]?.banner]?.ground||"realm/valley"):result.stage==="jiangling"?(result.portStage<3?"realm/river":result.portStage<6?"motion/field":result.portStage<9?"realm/pass":"realm/luoyang"):result.stage==="chibi"?"battle/river-deck":result.stage ? (["huainan","xiaoshi"].includes(result.stage)?"realm/river":result.stage==="hanzhong"?"motion/field":"realm/pass") :
    view.practice || node?.faction==="hanzhong" ? "motion/field" :
    node?.faction==="huainan" || node?.faction==="xiaoshi" ? "realm/river" : "realm/pass";
  return `<div class="canvas flash battlefield${result.stage==="chibi"?" river-battle":""}${play.names ? " labels" : ""}">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="600" style="width:1000px;height:600px;background-image:url(${ART}/${terrain}.webp),url(${ART}/realm/valley.webp)">
      ${battleAssets(frame,looks)}
      ${result.stage==="chibi"?'<div class="rb-embers" aria-hidden="true"></div>':""}
      <div class="battle-light" aria-hidden="true"></div>
      <canvas class="ink-ranks" aria-hidden="true"></canvas>
      ${armyHtml(frame.left, false, tracked, exhibition,looks)}
      ${armyHtml(frame.right, true, tracked, exhibition)}
      <div class="effects" aria-hidden="true"><canvas class="ink-effects"></canvas></div>
    </div></div>
    <div class="canvas-ui">
    <div class="vsart">
      <div class="vsplate ally"><img src="${ART}/battle/ui_vsbar_blue.webp" alt=""><b>${esc(state.lord)}</b><i style="transform:scaleX(${sidePct(frame.left)})"></i></div>
      <img class="seal" src="${ART}/battle/ui_vs_seal.webp" alt="">
      <div class="vsplate foe"><img src="${ART}/battle/ui_vsbar_red.webp" alt=""><b title="${esc(foe)}">${esc(foePlate)}</b><i style="transform:scaleX(${sidePct(frame.right)})"></i></div>
    </div>
    <div class="roundchip">第 ${round} 回合</div>
    <canvas class="ink-cut" aria-hidden="true"></canvas>
    ${view.practice && state.champion && !done ? exerciseActions(state):""}
    <div class="move-name" role="status" aria-live="polite"></div>
    <div class="battle-progress"><i style="transform:scaleX(${done ? 1 : 0})"></i></div>
    <div class="battlelog">${log || "<span class='muted'>两军对峙</span>"}</div>
    <div class="speeds"${done?" inert":""}>
      <button type="button" class="btn ghost" data-act="pause">${play.paused ? "继续" : "暂停"}</button>
      <button type="button" class="btn ghost" data-act="speed">${play.speed || 1}×</button>
      <button type="button" class="btn ghost" data-act="step" title="前进至下一手结束（→）">下一手</button>
      <button type="button" class="btn ghost" data-act="names" aria-pressed="${!!play.names}">军情</button>
      ${soundControl()}
      <button type="button" class="btn" data-act="skip">跳过</button>
    </div>
    </div></div>
    ${done && view.practice ? `<div class="veil"><section class="sheet frame verdict win"><header><h2>演武结束</h2></header>
      <div class="body"><p>${esc(exerciseName(state))}　/　${result.rounds} 回合</p>${vanguard(result)}${exerciseActions(state)}</div>
      </section></div>` : done ? `<div class="veil"><section class="sheet frame verdict ${result.win?"win":"retreat"}"><header><h2>${result.replay?"回放 · ":""}${result.draw ? "平局" : result.win ? "胜利" : "败北"}</h2></header><div class="body">
      <p>${result.draw ? "二十回合已尽，两军未分胜负，判为平局。" : result.win ? "敌军溃散。" : "我军收兵。"} ${result.rounds || ""} 回合。</p>
      ${navalSummary(result)}${vanguard(result)}
      ${result.raidNote?`<p class="good">${esc(result.raidNote)}</p>`:""}
      ${reward ? spoils(result.rewards) : result.raid?"":`<p>${result.win?"没有额外缴获。":"府城 35 级前，战败或平局不消耗军令。"}</p>`}
      ${result.offer && state.offers?.[result.offer] && !result.replay ? `<p class="good">${esc(GENERAL[result.offer].name)} 可以招募，需要 ${GENERAL[result.offer].silver || 0} 银。</p><button type="button" class="btn" data-act="recruit" data-arg="${result.offer}">招募</button>` : ""}
      ${!result.win && node ? `<p class="muted">${esc(frontAdvice(node, state))}</p>` : ""}
      <div class="rowline">
        <button type="button" class="btn ghost" data-act="leave-battle">${view.back==="port"?(result.stage==="summit"?"返回盟台":"返回江陵"):view.back==="river"?"返回赤壁":result.fromMap?"返回战役":result.replay ? "返回战报" : result.raid?"返回远征":"返回"}</button>
        <button type="button" class="btn ghost" data-act="rewatch">再看一遍</button>
        ${["river","port"].includes(view.back)?"":`<button type="button" class="btn" data-act="analyse" data-arg="${result.sourceIndex||0}">逐招复盘</button>`}
        ${goNext ? `<button type="button" class="btn" data-act="next-battle">${!result.win ? "再战" : chapterDone ? "领取平定奖励" : "下一关"}</button>` : ""}
      </div>
    </div></section></div>` : ""}`;
}

export function renderModal(state, view) {
  const modal = view.modal;
  if (!modal) return "";
  const name = modal.name;
  if (name === "province") return sheet("地区",provinceCard(state,REGIONS.find(r=>r.id===modal.id),true));
  if (name === "fields") return sheet("田册",renderFields(state));
  if (name === "field") return sheet("田庄",renderFields(state,modal.id));
  if (name === "more") return sheet("军务",renderMore(state));
  if (name === "drill") return sheet("演武", renderDrill(state, view), { wide: true });
  if (name === "shop") return sheet("市肆", renderShop(state, view), { wide: true });
  if (name === "build") return sheet(BUILDINGS.find((b) => b.id === modal.id)?.name || "建筑", renderBuild(state, modal.id));
  if (name === "homes") return sheet("闾舍",renderBuildingList(state,true));
  if (name === "buildings") return sheet("建筑", renderBuildingList(state));
  if (name === "tech") return sheet("台阁", renderTech(state));
  if (name === "quest") return sheet("任务", renderQuest(state));
  if (name === "honors") return sheet("功勋录",renderHonors(state),{wide:true});
  if (name === "enhance") return sheet("强化", renderEnhance(state, view), { wide: true });
  if (name === "roster") return sheet("部队", renderRoster(state));
  if (name === "market") return sheet("米市", renderMarket(state));
  if (name === "barracks") return sheet("军营", renderBarracks(state));
  if (name === "corps") return sheet("军团", renderCorps(state));
  if (name === "secretary") return sheet("军情簿", renderSecretary(state,view));
  if (name === "calendar") return sheet("时令", renderCalendar(state));
  if (name === "aide") return sheet("小秘书", renderAide(state));
  if (name === "news") return sheet("近况", state.news.map((n) => `<div>${esc(n.t)} ${esc(n.text)}</div>`).join("") || "尚无记录");
  if (name === "chapter") return sheet("战役", renderChapter(state, view));
  if (name === "tactics") return sheet("阵前推演",renderTactics(state,modal),{wide:true});
  if (name === "node") return sheet("出战", renderNode(state, modal.id, view));
  if (name === "help") return sheet("说明", renderHelp(modal.id, state));
  if (name === "office") return sheet("升官", renderOffice(state));
  if (name === "levy") return sheet("征收", renderLevy(state));
  return "";
}

function currentGeneral(state, view) {
  return state.generals.find((g) => g.id === (view.gid || state.mainGeneral)) || state.generals[0];
}

function renderDrill(state, view) {
  if(view.modal?.plans)return plansShelf(state,view.modal.replacing);
  if(view.modal?.choosing)return pickOfficer(state,view,portrait);
  const tab = view.tab || "train";
  const g = currentGeneral(state, view);
  const d = GENERAL[g.id];
  const names = ["train", "equip", "recruit", "form", "tech", "grow"];
  const labels = ["训练", "装备", "招募", "布阵", "科技", "培养"];
  const tabs = `<div class="tabs">${names.map((id, i) => `<button type="button" class="${tab === id ? "on" : ""}" data-act="tab" data-arg="${id}">${labels[i]}</button>`).join("")}</div>`;
  let body = "";
  if (tab === "form") body = renderFormation(state, view);
  else if (tab === "grow") body = renderGrow(state, g, d);
  else if (tab === "equip") body = kitPage(state,g,portrait,gearMark);
  else if (tab === "recruit") body = renderRecruit(state);
  else if (tab === "tech") body = renderTech(state);
  else body = renderTrain(state, view);
  const yard = buildingView(state, "drill");
  const actions=tab==="form"?'<button class="btn ghost" data-act="plans-open">阵卷 · 保存与调阵</button>':
    tab==="grow"?'<button class="btn ghost" data-act="crew-open">换将</button>':"";
  return `${tabs}<div class="rowline mu-drill-actions" style="margin:6px 0">${actions}<button type="button" class="btn ghost" data-act="upgrade" data-arg="drill">演武 ${yard.level} 级 · 升至 ${yard.level + 1} 级（冷却 ${formatCd(yard.minutes)}）</button></div>${body}`;
}

function renderTrain(state, view) {
  const roster=musterRoster(state,view);
  const rows = roster.rows.map((g) => {
    const d = GENERAL[g.id];
    const on = g.id === (view.gid || state.mainGeneral);
    const lesson=lessonQuote(state,g.id);
    const xpCap = xpNeed(g.level);
    const pct = Math.min(100, Math.round((g.xp / xpCap) * 100));
    const rushLeft = Math.max(0, state.cd?.rush || 0);
    const status = g.train ? `训练中 · ${formatCd(g.train.until-state.abs)}` : "空闲";
    return `<article class="genrow ${on ? "on" : ""}">
      <button type="button" class="card" data-act="gid" data-arg="${g.id}">${portrait(d.art, "portrait sm",state.tavern?.equipped)}<span><b>${esc(d.name)}</b> Lv.${g.level}${roster.field.has(g.id)?" · 出阵":""}${g.id === state.mainGeneral ? " ★" : ""}<br>${esc(d.troop)} · ${esc(status)}<br>经验 ${Math.floor(g.xp)}/${xpCap}${g.level>=state.buildings.main?" · 待升府":""}</span></button>
      <div class="xp"><i style="width:${pct}%"></i></div>
      <div class="genact">
        <button type="button" class="btn" data-act="train" data-arg="${g.id}" data-arg2="short" ${g.train||roster.busy.length>=roster.max?"disabled":""}>训练 20秒</button>
        <button type="button" class="btn ghost" data-act="train" data-arg="${g.id}" data-arg2="long" ${g.train||roster.busy.length>=roster.max?"disabled":""}>24分钟 · 5金</button>
        <button type="button" class="btn rush" data-act="rush" data-arg="${g.id}">突飞猛进${rushLeft ? ` ${formatCd(rushLeft)}` : ""}</button>
        ${lesson?`<button type="button" class="btn" data-act="lesson" data-arg="${g.id}" data-arg2="${lesson.token}">传习至 ${lesson.target} 级</button>`:""}
        <button type="button" class="btn ghost" data-act="crew-kit" data-arg="${g.id}">装备</button>
        ${g.train ? `<button type="button" class="btn ghost" data-act="stop-train" data-arg="${g.id}">中止</button>` : ""}
      </div>
    </article>`;
  }).join("");
  const drill = state.buildings.drill || 1;
  const trainers = TRAINERS.map((row) => {
    const left = state.trainers?.[row.id] || 0;
    const open = state.buildings.main >= row.need;
    return `<div class="rowline"><b>${esc(row.name)}</b><span>${esc(row.brief)} · ${row.need}级${left ? ` · 剩 ${left} 次` : ""}</span>
      ${left ? "" : `<button type="button" class="btn ghost" data-act="trainer" data-arg="${row.id}" data-arg2="soul" ${open ? "" : "disabled"}>将魄 ${row.soul}</button><button type="button" class="btn ghost" data-act="trainer" data-arg="${row.id}" data-arg2="gold" ${open ? "" : "disabled"}>金 ${row.gold}</button>`}
    </div>`;
  }).join("");
  return `${roster.quick}${roster.head}<div class="genlist">${rows||roster.empty}</div>
    <p class="muted">${state.buildings.main>=12?"传习可用军功与银币让低级武将追上老将，确认前可查看价格。":""}等级受府城限制，多出的经验在升府后结算。游戏内 1 分钟等于现实 1 秒。短训免费，长训获得 150% 经验。突飞经验 ${rushXp(drill, state.buildings.drill2 || 0)}，军功 ${rushCost(drill)}，或用 1 枚疾符。将魄 ${state.res.soul || 0}，疾符 ${state.res.tokens || 0}。每次突飞得 10 到 20 将魄。</p>
    <h3>训练师</h3><div class="trainerlist">${trainers}</div>`;
}



function renderRecruit(state) {
  const owned = new Set(state.generals.map((g) => g.id));
  const offers = GENERALS.filter((g) => !g.foe && !g.starter && !g.prestige && (state.offers?.[g.id] || owned.has(g.id)));
  const fame = GENERALS.filter((g) => g.prestige && g.nation === state.nation);
  const card = (g) => {
    const have = owned.has(g.id);
    const price = g.prestige ? `威望 ${g.prestige}` : `${g.silver || 0} 银`;
    const ready = !have && (g.prestige ? state.res.prestige >= g.prestige : state.offers?.[g.id]);
    return `<article class="card available-lord ${have ? "on" : ""}">${portrait(g.art,"portrait sm")}<span><b>${esc(g.name)}</b><br>${esc(g.troop)} · ${esc(signature(g.id)?.title || SKILLS[g.skill]?.name || "")}<br>${esc(price)}</span>
      ${have ? "<span>在营</span>" : ready ? `<button type="button" class="btn" data-act="recruit" data-arg="${g.id}">招募</button>` : "<span class=\"muted\">未开放</span>"}</article>`;
  };
  return `<p class="muted">击败主将后用银币招募。选定国家后，威望够了会有本国威望将。</p>
    <h3>过图将</h3><div class="shop">${offers.map(card).join("") || "<p class=\"muted\">还没有可招募的过图将。</p>"}</div>
    <h3>威望将</h3><div class="shop">${state.nation ? fame.map(card).join("") : "<p class=\"muted\">击破董卓并选定国家后开放。</p>"}</div>`;
}

function renderGrow(state, g, d) {
  const rows = ["lead", "courage", "intel"].map((stat) => {
    const label = { lead: "统", courage: "勇", intel: "智" }[stat];
    return `<div class="rowline"><b>${label} ${g[stat]}</b>
      <button class="btn ghost" data-act="cult" data-arg="${g.id}" data-arg2="${stat}" data-arg3="steady">稳固 +1</button>
      <button class="btn ghost" data-act="cult" data-arg="${g.id}" data-arg2="${stat}" data-arg3="strong">加强 +2</button>
      <button class="btn ghost" data-act="cult" data-arg="${g.id}" data-arg2="${stat}" data-arg3="supreme">至尊 +3</button>
      <span class="muted">上限 ${statCap(g.level, "steady", d[stat])} / ${statCap(g.level, "strong", d[stat])} / ${statCap(g.level, "supreme", d[stat])}</span>
    </div>`;
  }).join("");
  return `<p>${esc(d.name)} 的培养。稳固花费 4×府城等级的军功，加强 2 金，至尊 20 金。</p>${rows}
    <p class="muted">统管普通攻防，勇管战法攻防，智管计策、纵火命中与治疗。</p>`;
}

function renderFormation(state, view) {
  const id = state.formation.id;
  const level = state.forms[id] || 0;
  const cap = fieldLimit(state);
  const g = currentGeneral(state, view);
  const d = GENERAL[g.id];
  const inField = Object.values(state.formation.slots);
  const roster=musterRoster(state,view);
  const list = roster.rows.map((one) => {
    const def = GENERAL[one.id];
    return `<button type="button" class="card ${one.id === g.id ? "on" : ""}" aria-pressed="${one.id===g.id}" data-act="gid" data-arg="${one.id}"><span>${esc(def.name)}</span><span>Lv.${one.level}</span></button>`;
  }).join("");
  const cells = [7, 4, 1, 8, 5, 2, 9, 6, 3].map((pos) => {
    const gid = state.formation.slots[pos] || state.formation.slots[String(pos)];
    const legal=seatsFor(id).includes(pos);
    const name = gid ? GENERAL[gid].name : legal?"空":"×";
    const face = gid ? portrait(GENERAL[gid].art, "portrait tiny",state.tavern?.equipped) : "";
    return `<button type="button" data-act="slot" data-arg="${pos}" ${legal?"":"disabled"} aria-pressed="${gid === g.id}">${face}${esc(name)}<em>${pos}</em></button>`;
  }).join("");
  const form = FORMATIONS.find((f) => f.id === id);
  const forms = FORMATIONS.map((f) => {
    const lv = state.forms[f.id] || 0;
    return `<button type="button" class="btn ${f.id === id ? "" : "ghost"}" data-act="form" data-arg="${f.id}">${esc(f.name)} ${lv ? lv + "级" : ""}</button>`;
  }).join("");
  return `${roster.head}<div class="formdesk">
    <div><h3>武将 · ${inField.length}/${cap}</h3>${state.tavern?`<div class="ji-roster">${list}</div>`:list}<p class="muted">选将后点阵位。${esc(nextField(state))}。</p></div>

    <div><div class="formgrid">${cells}</div>
    <button type="button" class="btn ghost" data-act="command" data-arg="array" data-arg2="${esc(g.id)}">阵位与后备</button>
    <button type="button" class="btn ghost" data-act="command" data-arg="wake" data-arg2="${esc(g.id)}">觉醒</button>
    <p>已选　<b>${esc(d.name)}</b> · ${esc(d.troop)}</p>
    <div class="rowline">${inField.includes(g.id) ? `<button type="button" class="btn ghost" data-act="bench" data-arg="${g.id}">撤下</button>` : ""}
    <button type="button" class="btn ${!state.formation.armed ? "attn" : ""}" data-act="arm">设为默认</button></div></div>
    <div>
      <p><b>${esc(d.name)}</b> ${g.level} 级<br>兵力 ${g.troops}/${maxTroops(state, g)}<br>统 ${g.lead} 勇 ${g.courage} 智 ${g.intel}<br>${esc(d.troop)} · ${esc(signature(d.id)?.title || SKILLS[d.skill].name)}</p>
      ${signature(d.id)?`<button type="button" data-act="try-leader" data-arg="${esc(d.id)}" class="btn ghost">试招 · ${esc(signature(d.id).title)}</button>`:""}
      <p><b>${esc(form.name)} ${level ? level + "级" : "未研习"}</b><br>${esc(form.desc)}</p>
      <p class="muted">${state.formation.armed ? "已是默认阵" : "改动后需设为默认"}。右列是前排。</p>
      <div class="rowline available-forms">${forms}</div>
      <div class="rowline">
        <button type="button" class="btn ghost" data-act="research-form" data-arg="${id}">研习</button>
      </div>
    </div>
  </div>`;
}

function buildingImage(id) {
  const file=BUILD_SPOT[id]?.[0] || "city/bld_minju.webp";
  return `<img class="hall-portrait" src="${ART}/${file}" alt="">`;
}

function renderBuild(state, id) {
  const view=buildingView(state,id);
  const def=view.def;
  if (!def) return "没有这座建筑";
  const extra=view.level ? specialBuilding(state,id) : "";
  return `<section class="blueprint">
    ${buildingImage(id)}
    <div><h3>${esc(def.name)}　${view.level} 级 <span>› ${view.level + 1} 级</span></h3>
      <p>${esc(def.blurb)}</p>
      <div class="price-row"><span>${mark("ingot")}银 ${view.cost.silver}</span><span>${mark("sack")}粮 ${view.cost.food}</span><span>冷却 +${formatCd(view.minutes)}</span></div>
      ${view.block ? `<p class="bad">${esc(view.block)}</p>` : ""}
      <button type="button" class="btn" data-act="upgrade" data-arg="${id}" ${view.can?"":"disabled"}>${view.level?"升级":"建造"}</button>
    </div>
  </section>${extra}`;
}

function meter(label, now, cap) {
  const pct = cap > 0 ? Math.min(100, Math.round((now / cap) * 100)) : 0;
  return `<p>${label} ${formatNum(now)} / ${formatNum(cap)}</p><div class="hp"><i style="width:${pct}%"></i></div>`;
}

function delegateBox(state) {
  if (state.delegate) {
    const left = Math.max(0, state.delegate.until - state.abs);
    return `<p>委派进行中：${state.delegate.kind === "horse" ? "马商" : "披风商"} ${state.delegate.tier} 档，剩余 ${left} 分。</p>`;
  }
  const ready = state.buildings.main >= 30 && ((state.buildings.shop || 0) >= 21 || (state.buildings.market || 0) >= 21);
  if (!ready) return `<p class="muted">府城 30 级，且市肆或米市达到 21 级后，可委派马商、披风商。档位越高，高品质越多。</p>`;
  const tier = (kind) => [1, 2, 3].map((n) => {
    const cost = n === 3 ? "8 金" : `${n === 1 ? 1500 : 4000} 银`;
    return `<button class="btn ghost" data-act="delegate" data-arg="${kind}" data-arg2="${n}">${kind === "horse" ? "马" : "披"} ${n}档 · ${cost}</button>`;
  }).join("");
  return `<div class="rowline">${tier("horse")}</div><div class="rowline">${tier("cloak")}</div>`;
}

function specialBuilding(state, id) {
  const pub = publicView(state);
  if (id === "main") {
    const preview = levyPreview(state);
    const rank = rankOf(state.res.prestige, state.nation);
    return `${meter("军令", state.res.orders, pub.orderCap)}
      <p class="muted">${state.res.orders >= pub.orderCap ? "军令已满。" : `下一点军令还需 ${formatCd(pub.orderIn)}。`}免费征战 ${pub.freeCampaign}。今日征收还剩 ${preview.left}/${preview.limit}。</p>
      <p>普通征收约 <b>${preview.silver}</b> 银。强征收约 <b>${preview.forced}</b> 银，民忠 -5，花 2 金。出 10 金的概率 ${Math.round(preview.goldChance * 100)}%。</p>
      <div class="rowline"><button class="btn" data-act="do-levy">征收</button><button class="btn ghost" data-act="do-force">强征</button>
      <button class="btn ghost" data-act="open" data-arg="office">升官 · ${esc(rank.name)}</button></div>`;
  }
  if (id === "granary") return meter("粮食", state.res.food, foodCap(state.buildings.main, state.buildings.granary || 0));
  if (id === "vault") return meter("银币", state.res.silver, silverCap(state.buildings.main, state.buildings.vault || 0));
  if (id === "drill" || id === "drill2") {
    const xp = rushXp(state.buildings.drill || 1, state.buildings.drill2 || 0);
    return `<p>此刻突飞经验 ${xp}，军功 ${rushCost(state.buildings.drill || 1)}。训练每分 ${Math.round(9 * (1 + Math.max(0, (state.buildings.drill || 1) - 1) * 0.08))} 起。</p>
      <button class="btn" data-act="open" data-arg="drill">进入演武</button>`;
  }
  if (id === "shop") return `<div class="rowline"><button class="btn" data-act="open" data-arg="shop">购买</button><button class="btn ghost" data-act="open" data-arg="enhance">强化</button></div>${delegateBox(state)}`;
  if (id === "market") return `<p>现价 ${pub.price.toFixed(2)}。交易量 ${marketVolume(state.buildings.market || 0, state.techs.huozhi || 0)}。</p><button class="btn" data-act="open" data-arg="market">进入米市</button>`;
  if (id === "barracks") return `<p class="muted">府城 16 级前战损自动补满。16 级起按剩余比例扣兵。义兵 = 军营等级 × 200。</p><button class="btn" data-act="open" data-arg="barracks">补兵 / 义兵</button>`;
  if (id === "account") return `<p>计曹使征收 ×${(1 + (state.buildings.account || 0) * 0.05).toFixed(2)}。下一级 ×${(1 + ((state.buildings.account || 0) + 1) * 0.05).toFixed(2)}。</p>`;
  if (id === "mint") return `<p>征收额外获得 10 金的概率 ${Math.round(levyGoldChance(state.buildings.mint || 0) * 100)}%。下一级 ${Math.round(levyGoldChance((state.buildings.mint || 0) + 1) * 100)}%。</p>`;
  if (id === "post" || id === "bank") {
    const post = state.buildings.post || 0;
    const profit = 350 + post * 60 + (state.buildings.bank || 0) * 90;
    const buttons = CARAVAN_CITIES.map((c) => `<button class="btn ghost" data-act="caravan" data-arg="${c.id}">${esc(c.name)} · 约 ${profit} 银</button>`).join(" ");
    return `<p>同时可发 ${Math.min(3, post)} 支商队，80 分归来。在途 ${state.caravans.length}。</p><div class="rowline">${buttons}</div>`;
  }
  if (id === "textile") {
    const payout = 400 + (state.buildings.textile || 0) * 150;
    return `<p>本次可得约 ${payout} 银，耗粮 100，40 分。今日 ${state.daily.weave || 0}/${state.buildings.textile || 0}。</p><button class="btn" data-act="weave">织布</button>`;
  }
  if (id === "smith") return `<p>魔化需要冶坊 100 级，且魔力不低于 90%。当前魔力 ${Math.round(pub.magic * 100)}%，玉石 ${state.res.jade}。</p><button class="btn" data-act="open" data-arg="enhance">去强化</button>`;
  if (id === "shangshu" || id === "strategy") return `<button class="btn" data-act="open" data-arg="tech">打开${id === "strategy" ? "幕府" : "台阁"}</button>`;
  if (String(id).startsWith("house")) {
    const sum = BUILDINGS.filter((b) => b.house).reduce((n, b) => n + (state.buildings[b.id] || 0), 0);
    return `<p>闾舍等级和 ${sum}。征收基础里，每 1 级闾舍 +48 银。</p>`;
  }
  return "";
}

function renderBuildingList(state, housesOnly = false) {
  const groups = [[],[]];
  for (const b of BUILDINGS) {
    if (housesOnly && !b.house) continue;
    const level = state.buildings[b.id] || 0;
    if (b.unlock > Math.max(cityLimit(state),...REGIONS.map(r=>r.max)) && !level) continue;
    const locked = state.buildings.main < (b.unlock || 0) && !level;
    const label = locked ? `${b.unlock}级解锁` : level ? `${level} 级` : "可建造";
    groups[+locked].push(`<button type="button" class="card" data-act="build" data-arg="${b.id}">
      ${buildingImage(b.id)}<b>${esc(b.name)}</b><span class="${level||locked?"muted":"good"}">${label}</span></button>`);
  }
  return `<div class="build-grid">${groups[0].join("")}</div>` + (groups[1].length
    ? `<h3>升级府城开放</h3><div class="build-grid">${groups[1].join("")}</div>` : "");
}

function renderTech(state) {
  const groups = [
    ["内政 · 台阁", (t) => t.group === "civ"],
    ["军事 · 幕府", (t) => t.group === "mil"],
  ];
  const techs = groups.map(([title, pred]) => `<h3>${title}</h3>` + (awaitTechList()).filter(pred).map((t) => {
    const lv = state.techs[t.id] || 0;
    return `<button type="button" class="card" data-act="research" data-arg="${t.id}"><span>${esc(t.name)} ${lv}级</span><span class="muted">每级 ${t.unit} +${t.per}</span></button>`;
  }).join("")).join("");
  const forms = FORMATIONS.map((f) => `<button type="button" class="card" data-act="research-form" data-arg="${f.id}"><span>${esc(f.name)} ${state.forms[f.id] || 0}级</span><span class="muted">${esc(f.desc)}</span></button>`).join("");
  return `${techs}<h3>阵法</h3>${forms}<p class="muted">科技和阵法立刻完成，时间计入科技冷却。点下去会先问花费，确认后才扣军功和银。军事科技不能超过幕府，内政不能超过台阁。</p>`;
}

function awaitTechList() {
  return [
    { id: "nongzheng", name: "农政", group: "civ", per: 4, unit: "%农田" },
    { id: "huozhi", name: "货殖", group: "civ", per: 5, unit: "%交易量" },
    { id: "zhengshou", name: "征收术", group: "civ", per: 3, unit: "%征收" },
    { id: "guanzhen", name: "官箴", group: "civ", per: 2, unit: "%威望" },
    { id: "bingqi", name: "兵刃", group: "mil", per: 10, unit: "普通攻击" },
    { id: "kaijia", name: "甲札", group: "mil", per: 7, unit: "普通防御" },
    { id: "chongfeng", name: "冲阵", group: "mil", per: 25, unit: "战法攻击" },
    { id: "liedui", name: "行伍", group: "mil", per: 18, unit: "战法防御" },
    { id: "gongcheng", name: "工程", group: "mil", per: 12, unit: "计策攻击" },
    { id: "zhencha", name: "侦查", group: "mil", per: 8, unit: "计策防御" },
    { id: "jiazhou", name: "将甲", group: "mil", per: 10, unit: "带兵" },
    { id: "junqi", name: "旌旗", group: "mil", per: 20, unit: "带兵" },
    { id: "xiwen", name: "露布", group: "mil", per: 1, unit: "%军功" },
  ];
}

function renderQuest(state) {
  const cur=currentQuest(state),orders=dailyOrders(state);
  const main=cur ? `<article class="dispatch-goal">
    <div><small>主线　${state.quest.index+1} / ${MAIN_QUESTS.length}</small><h3>${esc(cur.title)}</h3><span>${esc(cur.hint)}</span></div>
    <button class="btn" data-act="${state.quest.ready?"claim-main":"quest-go"}">${state.quest.ready?"交付":"前往"}</button></article>`
    :riverReady(state)?riverEntry(state):`<p>主线已完。</p>`;
  const dailies=orders.map(t=>`<article class="dispatch-line">
    <div><b>${esc(t.name)}</b>　<span class="${t.ready||t.claimed?"good":"muted"}">${t.progress} / ${t.need}</span>
      <small>${"★".repeat(t.stars)}　军功 ${t.merit}${t.book?" · 兵书":""}</small></div>
    ${t.claimed?'<b class="good">已领取</b>':t.ready?`<button class="btn" data-act="claim-daily" data-arg="${esc(t.id)}">领取</button>`:
      `<button class="btn ghost" data-act="daily-go" data-arg="${esc(t.go)}">前往</button>`}
  </article>`).join("");
  const marks=laurels(state);
  const completed=MAIN_QUESTS.slice(0,state.quest.index);
  return `<section class="dispatch">${main}
    <div class="dispatch-head"><h3>每日军务　${orders.filter(t=>t.claimed).length} / ${orders.length}</h3><small>游戏内每日 05:00 刷新</small></div>
    ${dailies}
    <div class="dispatch-head"><button class="btn ghost" data-act="open" data-arg="honors">功勋录　${marks.filter(r=>r.earned).length} / ${marks.length}　›</button>
      ${displayHonor(state)?`<b class="honor-name">${displayHonor(state)}</b>`:""}</div>
    ${completed.length?`<details><summary>已完成主线　${completed.length}</summary>${completed.map(q=>`<div class="muted">✓　${esc(q.title)}</div>`).join("")}</details>`:""}
  </section>`;
}
function renderHonors(state){
  const marks=laurels(state);
  const go=dest=>{
    const actions={campaign:["screen","campaign"],train:["open-drill",""],build:["build","main"],roster:["open","roster"],tech:["open","tech"],wake:["command","wake"],raid:["command","raid"],march:["command","march"],river:["river-open",""],port:["port-open",""]};
    if(dest==="port"&&!portOpen(state))dest="river";
    if(dest==="river"&&!riverReady(state))dest="campaign";
    const [act,arg]=actions[dest];
    return `<button class="btn ghost" data-act="${act}" data-arg="${arg}">前往</button>`;
  };
  return `<div class="dispatch-head"><button class="btn ghost" data-act="open" data-arg="quest">‹ 任务</button><span>已获 ${marks.filter(x=>x.earned).length} / ${marks.length}　·　佩戴称号可在城中展示</span></div>
    <div class="dispatch-marks">${marks.map((m,i)=>`<article class="dispatch-line ${m.earned?"lit":""}">
      <em aria-hidden="true">${m.earned?"功":String(i+1).padStart(2,"0")}</em>
      <div><b>${m.title}</b><small>${m.desc}　${m.progress}/${m.goal}</small></div>
      ${m.earned?`<button class="btn ${m.id===state.honor?"ghost":""}" data-act="wear-honor" data-arg="${m.id===state.honor?"":m.id}">${m.id===state.honor?"卸下":"佩戴"}</button>`:go(m.dest)}
    </article>`).join("")}</div>`;
}

function renderShop(state, view) {
  const featured = featuredNow(state);
  const list = ITEMS.filter((it) => it.shop || it.id === featured.id);
  const pick = list.find((it) => it.id === view.shopId) || list[0];
  const rows = list.map((it) => `<button type="button" class="card ${it.id === pick.id ? "on" : ""}" data-act="shop-pick" data-arg="${it.id}">${gearMark(it.slot)}<span class="q-${it.quality}">${esc(it.name)}</span><span>${it.id === featured.id && !it.shop ? "特选" : esc(QUALITY[it.quality].name)}</span></button>`).join("");
  const slot = SLOTS.find((s) => s.id === pick.slot);
  return `<div class="formdesk">
    <div class="shoplist">${rows}</div>
    <div class="shopdetail ink">
      ${gearMark(pick.slot)}
      <p><b class="q-${pick.quality}">${esc(pick.name)}</b><br>品质 ${esc(QUALITY[pick.quality].name)}<br>部位 ${esc(slot.name)}<br>${esc(slot.stat)} +${itemPower(pick.base, QUALITY[pick.quality].mul, 0)}<br>购买价格 ${pick.price} 银币</p>
      <button class="btn" data-act="buy" data-arg="${pick.id}">购买</button>
      <p class="muted">仓库 ${state.bag.length} 件。白装常驻，每日另有一件特选。府城 10 级及以下，强化必成。</p>
    </div>
  </div>`;
}

function renderEnhance(state, view) {
  const uid = view.item || state.bag[0] || Object.values(state.generals[0]?.equip || {}).find(Boolean);
  const item = uid ? itemOf(state, uid) : null;
  const choices = [...state.bag, ...state.generals.flatMap((g) => Object.values(g.equip))].filter(Boolean);
  const uniq = [...new Set(choices)];
  const list = uniq.map((id) => {
    const it = itemOf(state, id);
    const tpl = ITEM[it.tpl];
    return `<button type="button" class="card ${id === uid ? "on" : ""}" data-act="select-item" data-arg="${id}"><span class="q-${tpl.quality}">${esc(tpl.name)}</span><span>${enhanceLabel(it.enhance)}</span></button>`;
  }).join("") || "行囊是空的";
  let detail = "";
  if (item) {
    const tpl = ITEM[item.tpl];
    const cost = enhanceCost(tpl.price, QUALITY[tpl.quality].mul, item.enhance);
    const rate = state.buildings.main <= 10 ? 1 : magicRate(state.abs, state.magicBoostUntil);
    detail = `<p class="q-${tpl.quality}">${esc(tpl.name)} · ${enhanceLabel(item.enhance)}</p>
      <p>当前加成 ${itemPower(tpl.base, QUALITY[tpl.quality].mul, item.enhance)}，下一级 ${itemPower(tpl.base, QUALITY[tpl.quality].mul, item.enhance + 1)}</p>
      <p>成功率 ${Math.round(rate * 100)}% · 花费银 ${cost}</p>
      ${spark(Array.from({ length: 17 }, (_, i) => magicRate(state.abs + i * 20, state.magicBoostUntil)))}
      <p>魔化 统${item.ench.lead} 勇${item.ench.courage} 智${item.ench.intel} · 玉石 ${state.res.jade}</p>
      <div class="rowline">
        <button class="btn" data-act="enhance" data-arg="${item.uid}">强化</button>
        <button class="btn ghost" data-act="magic">推高魔力 2 金</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="1">魔化 1</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="3">魔化 3</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="6">魔化 6</button>
        ${state.bag.includes(item.uid) ? `<button class="btn ghost" data-act="sell" data-arg="${item.uid}">出售</button>` : ""}
      </div>`;
  }
  return `<div class="grid2"><div>${list}</div><div>${detail}</div></div>`;
}

function renderRoster(state) {
  const cards = state.generals.map((g) => {
    const d = GENERAL[g.id];
    const lead = g.id === state.mainGeneral ? `<i>主将</i>` : "";
    return `<button type="button" class="gencard" data-act="open-general" data-arg="${g.id}">
      ${portrait(d.art, "portrait",state.tavern?.equipped)}
      <span class="gencard-copy">
        <span class="gencard-name"><b>${esc(d.name)}</b>${lead}<em>Lv.${g.level}${g.reborn ? ` · 转${g.reborn}` : ""}</em></span>
        <span class="gencard-line">${esc(d.troop)} · ${esc(signature(d.id)?.title || SKILLS[d.skill]?.name || "无")}</span>
        <span class="gencard-line">兵力 ${g.troops}/${maxTroops(state, g)}</span>
        <span class="gencard-stats"><span>统 ${g.lead}</span><span>勇 ${g.courage}</span><span>智 ${g.intel}</span></span>
      </span>
    </button>`;
  }).join("");
  return `<div class="gencards">${cards}</div><p><button class="btn" data-act="open" data-arg="drill">前往演武布阵</button> <button class="btn ghost" data-act="officers">群英谱</button></p>`;
}

function renderMarket(state) {
  const curve = spark(Array.from({ length: 17 }, (_, i) => grainPrice(state.abs + i * 30)));
  if (!state.buildings.market) return renderBuild(state,"market") + curve;
  const price = grainPrice(state.abs);
  const vol = marketVolume(state.buildings.market, state.techs.huozhi || 0);
  const left = Math.max(0, vol - state.market.used);
  return `${curve}<p>现价 <b>${price.toFixed(2)}</b> 银 / 粮。今日剩余交易量 ${left} / ${vol}。黑市按现价两倍，不占交易量。</p>
    <div class="field"><input name="qty" type="number" min="1" value="100" /></div>
    <div class="rowline">
      <button class="btn" data-act="trade" data-arg="buy">投机买入</button>
      <button class="btn ghost" data-act="trade" data-arg="sell">投机卖出</button>
      <button class="btn ghost" data-act="trade" data-arg="black">黑市投机</button>
    </div>`;
}

function renderBarracks(state) {
  const built = state.buildings.barracks || 0;
  const consumes = state.buildings.main >= 16;
  const build = built ? "" : renderBuild(state,"barracks");
  if (!built && consumes) return build;
  let missing = 0;
  const rows = state.generals.map((g) => {
    const max = maxTroops(state,g);
    const miss = Math.max(0,max-g.troops);
    const cost = consumes ? refillFood(miss,state.buildings.main) : 0;
    missing += miss;
    const action = miss
      ? `<button class="btn" data-act="refill" data-arg="${g.id}">补满${cost ? ` · 粮 ${cost}` : ""}</button>`
      : `<span class="good">满员</span>`;
    return `<div class="rowline"><span>${esc(GENERAL[g.id].name)} ${g.troops}/${max}</span>${action}</div>`;
  }).join("");
  if (!built) return build + `<p class="muted">当前战损自动补满，新增兵额可免费补充。</p>` + rows;
  const ready = Math.max(0,state.volunteerReady - state.abs);
  const used = state.daily.volunteer || 0;
  const block = !missing ? "全军满员" : used>=10 ? "今日已募满" : ready ? `冷却 ${formatCd(ready)}` : "";
  return `<p>每次最多募集 ${built*200} 名义兵，优先补充缺兵较多的部队。今日已用 ${used}/10 次。${consumes ? "战损需补兵。" : "府城 16 级前战损自动补满。"}</p>
    <button class="btn" data-act="volunteer" ${block?"disabled":""}>${block || "募集义兵"}</button>${rows}`;
}

function renderCorps(state) {
  const shared=`<div class="rowline"><button class="btn sword" data-act="league-open">九州联军</button><span>玩家组队 · 军团会战 · 城池田矿</span></div>`;
  if (!state.corps) return `${shared}<p>单机玩法 · 以 150 军功创立军团「义从」。军团战不耗军令。</p><button class="btn" data-act="found-corps">创立</button> <button class="btn ghost" data-act="command" data-arg="raid">单机军团副本</button>`;
  const c = state.corps;
  const mates = (c.members || []).map((m) => `<article>${esc(m.name)} · ${esc(m.role)} · 贡献 ${m.contrib || 0}</article>`).join("");
  const inspire = state.inspire || 0;
  const chance = Math.round(Math.max(0.25, 0.85 - inspire * 0.12) * 100);
  const badgeCost = 5 * (c.badge || 1);
  const badgeLeft = Math.max(0, (c.badge || 1) - 1) * 3;
  const badgeNote = badgeLeft ? `军团战伤害 +${badgeLeft}%` : "尚未附加军团战伤害";
  return `${shared}<p>单机义从 ${c.level} 级 · 军徽 ${c.badge || 1} 级（${badgeNote}）· 征收 ${c.tax} · 农事 ${c.farm}</p>
    <p>鼓舞 ${inspire}/5，军团战伤害 +${inspire * 4}%。军功鼓舞花 20 军功，金币鼓舞花 2 金，成功率约 ${chance}%。失败也照扣，加成不变。</p>
    <div class="rowline">
      <button class="btn" data-act="corps-up">升级军团 · ${100 * c.level} 军功</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="tax">升级征收 · ${50 * (c.tax + 1)} 军功</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="farm">升级农事 · ${50 * (c.farm + 1)} 军功</button>
      <button class="btn ghost" data-act="harvest">收取军粮</button>
      <button class="btn" data-act="command" data-arg="raid">三军副本</button>
      <button class="btn" data-act="corps-war">军团战 · 不耗军令</button>
      <button class="btn ghost" data-act="inspire" data-arg="merit">军功鼓舞 · 20 军功</button>
      <button class="btn ghost" data-act="inspire" data-arg="gold">金币鼓舞 · 2 金</button>
      <button class="btn ghost" data-act="badge">升级军徽 · ${badgeCost} 金</button>
    </div>
    <div class="shop">${mates}</div>`;
}

function renderSecretary(state, view) {
  const section = view.archive || "reports";
  const tabs = [["reports","战报"],["save","存档"],["codex","图鉴"]]
    .map(([key,title])=>`<button class="btn ${key===section?"":"ghost"}" data-act="archive" data-arg="${key}">${title}</button>`).join("");
  const summary = `<div class="rowline archive-nav">${tabs}<span>战斗 ${state.stats.battles} · 胜 ${state.stats.wins} · 征收 ${state.stats.levy} · 玉石 ${state.res.jade}</span></div>`;
  if (section === "save") {
    const slot = slotName(view);
    return `${summary}<h3>${slot} · ${esc(state.lord)} · 府城 ${state.buildings.main} 级</h3>
      <p>${view.resetNotice ? esc(view.resetNotice) : "进度保存在当前浏览器。换浏览器、换设备或改用离线版时，可下载本局存档，再从文件载入。联机世界独立保存。"}</p>
      <div class="rowline">
        <button class="btn" data-act="backup-download">下载本局存档</button>
        <button class="btn ghost" data-act="backup-choose">从文件载入</button>
        <input type="file" hidden name="savefile" accept=".json,application/json" aria-label="选取存档">
      </div>
      <textarea name="savejson" rows="3" spellcheck="false" placeholder="在此粘贴存档全文，确认后导入。" aria-label="存档内容"></textarea>
      <div class="rowline"><button class="btn ghost" data-act="export">填入当前存档</button>
      <button class="btn" data-act="import">从文字载入</button>
      <button class="btn ghost" data-act="reset">${view.trial?"重置试玩":"重开"}</button></div>`;
  }
  if (section === "codex") {
    const owned = new Set(state.generals.map(g=>g.id));
    const entries = GENERALS.filter(g=>!g.foe);
    const codex = entries.filter(g=>owned.has(g.id) || state.offers?.[g.id])
      .map(g=>`<article>${esc(g.name)} · ${esc(g.troop)}<br><span class="muted">${esc(signature(g.id)?.title || "兵技")} · ${esc(signature(g.id)?.about || SKILLS[g.skill]?.brief || "")}</span>
        ${owned.has(g.id) ? "" : `<button class="btn ghost" data-act="recruit" data-arg="${g.id}">招募 · 银 ${g.silver}</button>`}</article>`).join("");
    return `${summary}<h3>已招募 ${owned.size} 名　<button class="btn ghost" data-act="officers">群英谱</button></h3><div class="shop">${codex}</div>`;
  }
  const reports = state.reports.map((r,index)=>`<article class="archive-item">
    <b class="${r.win?"good":"muted"}">${r.draw?"平":r.win?"胜":"负"}</b>
    <div><strong>${esc(r.title)}</strong><br><span class="muted">${esc(r.lines?.at(-1) || "")}</span></div>
    ${r.snapshot?.events?.length ? `<div><button class="btn" data-act="analyse" data-arg="${index}">复盘</button> <button class="btn ghost" data-act="replay" data-arg="${index}">回放</button></div>` : ""}</article>`).join("");
  return `${summary}${reports || "<p>尚无战报。出征后，近期对局可在此逐招复盘。</p>"}`;
}

function renderCalendar(state) {
  const pub = publicView(state);
  const notes = [
    ["春", "军令上限 +1"],
    ["夏", "征收 15 次"],
    ["秋", "农田 +20%"],
    ["冬", "农田停产；不能国战、竞技、攻打地区城、夺田、夺矿、征服。训练 +15%，已占银矿按八成出银"],
  ];
  const list = notes.map(([name, text], i) => `<li class="${pub.season === i ? "good" : ""}">${name}：${text}${pub.season === i ? " · 当下" : ""}</li>`).join("");
  return `<p><b>${esc(pub.clockText)} 第${pub.dayNo}日 ${esc(pub.time)}</b></p>
    <ul>${list}</ul>
    <p>每到整点，府城入账城税银 ${pub.tax}。游戏里的 1 分钟等于现实 1 秒。季节在每日 05:00 更换。05:00 还刷新征收次数、俸禄、建筑与征战疲劳、小秘书军令、日常和属臣上缴。建筑、科技、阵法升级立即完成，时间计入冷却。</p>
    <p>离营时，军令、训练、冷却、田矿和已派差事最多结算现实 24 分钟。季节、战况与每日任务保持不变。</p>
    <p class="muted">下一官职：${pub.nextRank ? `${esc(pub.nextRank.name)}（威望 ${pub.nextRank.prestige}）` : "已至最高"}</p>`;
}

function renderAide(state) {
  const lv = state.secretary || 0;
  const cur = SECRETARY[lv - 1];
  const next = SECRETARY[lv];
  const rows = SECRETARY.map((row) => `<div class="${row.level === lv ? "good" : "muted"}">${row.level} 级：府城 ${row.main}，自动完成 ${row.tasks} 个日常，每日军令 ${row.orders}${row.gold ? `，升级 ${row.gold} 金` : "，免费"}</div>`).join("");
  return `<p>府城 30 级免费获得 1 级小秘书。它在每日 05:00 之后可以领取军令，并替你完成对应数量的日常。</p>
    <p>当前 <b>${lv ? `${lv} 级` : "未获得"}</b>。${state.daily.secretary ? "今日军令已领。" : ""}</p>
    ${cur ? `<button type="button" class="btn" data-act="secretary-claim" ${state.daily.secretary ? "disabled" : ""}>领取军令 ${cur.orders}</button>` : ""}
    ${next ? `<button type="button" class="btn ghost" data-act="secretary-up">升到 ${next.level} 级${next.gold ? `（${next.gold} 金）` : ""}</button>` : ""}
    ${rows}`;
}

function renderConfirm(view) {
  const c = view.confirm;
  if (!c) return "";
  return `<div class="veil confirmveil"><section class="sheet frame confirm">
    <header><h2>${esc(c.title)}</h2></header>
    <div class="body">
      <p>${esc(c.detail)}</p>
      <div class="rowline">
        <button type="button" class="btn" data-act="confirm-yes">确认</button>
        <button type="button" class="btn ghost" data-act="confirm-no">取消</button>
      </div>
    </div>
  </section></div>`;
}

function portLabel(state){return summitReady(state)?"问鼎九州":"固守江陵";}
function portGuide(state){
  if(summitReady(state))return seals(state).length===12?"四方会盟，点将重战可提升星级。":"已结盟 "+seals(state).length+"/12 将，先破两翼，再取帅旗。";
  if(state.region!=="jiangling")return "赤壁已捷。迁入江陵，接掌四地城防。";
  if(rebuildTarget(state)>state.buildings.main)return "城防待接管，府城可修复至 "+rebuildTarget(state)+" 级。";
  return defended(state)===DEFENSE.length?"江陵十二阵已胜，可重战提升星级。":
    "第 "+(defended(state)+1)+" 阵 · "+DEFENSE[defended(state)].name+"。调兵布防。";
}
function riverEntry(state){
  const run=state.river?.run;
  const entry=portOpen(state)?`<button class="rb-entry jp-entry" data-act="port-open"><strong>${portLabel(state)}</strong><span>${portGuide(state)}　›</span></button>`:"";
  return `${entry}<button class="rb-entry" data-act="river-open"><strong>赤壁风云</strong><span>${run?.status==="active"?"续战 · 第 "+(run.turn+1)+" 回合":"水师出航"}　›</span></button>`;
}
function renderChapter(state, view) {
  const faction = view.faction || "huangjin";
  const meta = FACTIONS.find(f => f.id === faction);
  const done = factionDone(state, faction);
  const locked = campaignGate(state, faction);
  const gift = FACTION_REWARDS[faction];
  const count = NODES.filter(n => n.faction === faction && state.cleared[n.id]).length;
  const total = NODES.filter(n => n.faction === faction && n.kind !== "locked").length;
  const guide = meta?.guide || (faction === "gongsun" ? "幽州兵从两翼合围。先练好两将，再招张角分担伤害。公孙瓒擅长冲阵，出战前调整阵位。"
    : faction === "xiaoshi" ? "贾诩用计，蔡琰鼓舞，华佗治伤。攻破护卫后，敌方援将会改用普通攻击。"
    : "沿路击破各营。击败可招降的主将后，前往部队招募。");
  return `<p><b>${esc(meta?.name)} · ${count} / ${total}</b>　${locked ? esc(locked) : done ? "全境已平定。" : guide}</p>
    ${riverReady(state)?riverEntry(state):""}
    ${gift ? `<p class="good">平定奖励　${ITEM[gift.gear]?.name || ""}　银 ${gift.silver}　军功 ${gift.merit}　威望 ${gift.prestige}</p>` : ""}
    ${done && !state.claimedFaction[faction] ? `<button class="btn" data-act="claim-faction" data-arg="${faction}">领取平定奖励</button>` : ""}
    ${state.claimedFaction[faction] ? '<p class="muted">平定奖励已领取。</p>' : ""}
    ${locked && state.nation && meta.after ? '<div class="rowline">' + meta.after.filter(key=>!factionDone(state,key)).map(key=>`<button class="btn" data-act="faction" data-arg="${key}">前往${FACTIONS.find(f=>f.id===key).name}</button>`).join("") + '</div>' : ""}
    ${locked && !state.nation && !factionDone(state,"dongzhuo") ? (factionDone(state,"huangjin") ? '<button class="btn" data-act="faction" data-arg="dongzhuo">前往洛阳</button>' : '<button class="btn" data-act="faction" data-arg="huangjin">前往平原</button>') : ""}
    ${locked && !state.nation && factionDone(state, "dongzhuo") ? '<button class="btn" data-act="screen" data-arg="world" data-arg2="war">选择国家</button>' : ""}`;
}

function frontAdvice(node, state) {
  if (node.intel) return node.intel;
  const tactics = {
    gs15: "杨祚持矛克骑。把步兵调往中路前排，让骑兵从侧翼进攻。",
    gs17: "公孙恭的敛阵能抵挡兵刃。上阵计策将，或带第三队分担伤害。",
    gs18: "公孙瓒的冲阵可击中多队。避开密集阵位，派步兵迎击长矟。",
    xs5: "高定擅破骑兵。用张梁在前排迎敌，护住骑兵主将。",
    xs8: "贾诩有护卫。击败他后，可在部队中招募这名计策将。",
    xs17: "蔡琰会鼓舞韩馥。集中进攻中路，先破前排，截断鼓舞。",
    xs18: "华佗最多能治疗两次。击破护卫后，他会放弃治疗，亲自出战。",
  };
  if (node.kind === "legion" && node.level === 30) return "大营三路齐出。建议上阵三名12级武将，或两将练到14级并换上前两章的奖励武器。";
  if (tactics[node.id]) return tactics[node.id];
  if (node.level >= 21) return "建议两将练到12级，再装备黄帜与董卓的平定奖励。遇到夹击可增派第三名武将。";
  return node.level > state.buildings.main + 1 ? "先练将，装备兵器与护甲。击败张梁后可招他入阵。" : "";
}

function renderTactics(state,modal) {
  const node = NODES.find(n=>n.id===modal.id);
  const friends = Object.entries(modal.slots).map(([position,id])=>{
    const g=state.generals.find(unit=>unit.id===id);
    const hp=state.buildings.main<LOSS_LEVEL ? maxTroops(state,g) : g.troops;
    return {id, pos:+position, hp};
  });
  const enemies = node.enemies.map(e=>({pos:e.pos,hp:e.hp||1,id:e.who,uid:e.who+"@"+e.pos}));
  const selected = friends.find(g=>g.id===(modal.selected || modal.preview)) || friends.find(g=>g.hp>0) || friends[0];
  const commander = GENERAL[selected?.id];
  const forecast=scoutOpening(state,node,modal.slots);
  const sector=readSector(node.id,forecast?.left);
  const rows=forecast?openingRows(forecast.left,forecast.right,forecast.log):[];
  const first=rows.find(r=>r.id===selected?.id);
  const targets=first ? enemies.filter(u=>first.targets.includes(u.uid)) : [];
  const friendly=first ? friends.filter(u=>first.targets.includes(u.id)) : [];
  const aim=targets[0];
  const coords=(pos,foe)=>[
    foe ? 410+100*Math.floor((pos-1)/3) : 250-100*Math.floor((pos-1)/3),
    45+90*((pos-1)%3)
  ];
  let path="";
  if (aim) {
    const [x,y]=coords(selected.pos,false);
    path=`<svg class="plan-aim" viewBox="0 0 660 270" preserveAspectRatio="none" aria-hidden="true">${targets.map(unit=>{
      const [tx,ty]=coords(unit.pos,true);
      return `<path d="M ${x+33},${y} C 333,${y} 327,${ty} ${tx-43},${ty}" />
        <path class="tip" d="M ${tx-50},${ty-8} l20 8 -20 8 4 -8Z"/>`;
    }).join("")}</svg>`;
  }
  const grid=(other,positions)=>positions.map(pos=>{
    const unit=(other?enemies:friends).find(e=>e.pos===pos);
    const def=unit && GENERAL[unit.id];
    const selectedSeat=unit&&(other?targets.includes(unit):modal.selected===unit.id||friendly.includes(unit));
    const name=def?.name || "";
    const tag=other?"div":"button";
    const attrs=other?"":`type="button" data-act="tactic-seat" data-arg="${pos}" aria-label="${pos}位 ${esc(name || "空位")}" aria-pressed="${!!selectedSeat}"`;
    return `<${tag} class="plan-seat ${unit?"occupied":""} ${selectedSeat?"chosen":!other && unit && unit===selected?"previewed":""}" ${attrs} ${!other&&!seatsFor(state.formation.id).includes(pos)?"disabled":""}>
      ${def?`${portrait(def.art,"rank-face")}<span>${esc(name)}</span>`:other?"":`<small>${pos}</small>`}
      ${unit?.hp===0?'<i>缺兵</i>':""}</${tag}>`;
  }).join("");
  const title = !selected ? "演武中上阵后可调位" : !selected.hp ? `${commander.name} · 兵力已空，请补兵` :
    !first ? `${commander.name} · 本轮未出手` :
    `${commander.name} · ${first.move}${first.failed?"未成":""}${first.to?"　→　"+first.to:""}${targets.length===1?" · "+aim.hp+" 兵":""}`;
  return `<div class="tactic-map">
    <div class="plan-sides"><b>我军 · ${esc(FORMATIONS.find(f=>f.id===state.formation.id)?.name)}</b><b>${esc(node.name)} · 敌军</b></div>
    <div class="plan-table">
      <div class="plan-lines">${grid(false,[7,4,1,8,5,2,9,6,3])}</div>
      <div class="plan-lines hostile">${grid(true,[1,4,7,2,5,8,3,6,9])}</div>${path}
    </div>
    <p class="plan-target">起手预判　<strong>${esc(title)}</strong></p>
    <div class="wc-scout">${rows.map((row,i)=>`<span class="${row.home?"our":"their"}" title="${esc(row.move+" "+row.to)}">${i+1} ${esc(row.actor)}${row.home&&GENERAL[row.id]?.skill==="zhenfen"&&row.to?" → "+esc(row.to):""}</span>`).join("")}</div>
    <p class="plan-help ${sector?(sector.struck?"good":"bad"):""}">${sector?esc(sector.description)+(sector.struck?"。采用阵型后生效。":modal.selected?"。再点亮起的位置调换。":"。先点武将，再点阵位。"):"首轮按出手顺序排列。点我军再点亮起的阵位调换。箭头标明本轮实际攻击目标。"}</p>
    <div class="rowline">
      <button type="button" class="btn ghost" data-act="close">取消</button>
      <button type="button" class="btn ghost" data-act="plan-reset">还原</button>
      <button type="button" class="btn" data-act="plan-use" ${!selected?"disabled":""}>采用阵型</button>
    </div>
  </div>`;
}

function enemyLines(node) {
  const cells = [1,4,7,2,5,8,3,6,9].map(pos=>{
    const e=node.enemies.find(unit=>unit.pos===pos);
    if (!e) return '<div class="unmanned" aria-hidden="true"></div>';
    const soldier=GENERAL[e.who];
    return `<div title="${esc(soldier.troop)} · ${e.level || node.level} 级">
      <img src="${ART}/realm/opponents-${stackKind(soldier)}.webp" alt="">
      <span>${esc(soldier.name)} <b>${e.hp || "?"}</b></span>
    </div>`;
  }).join("");
  return `<section class="enemy-lines" aria-label="敌军阵型">
    <h3><span>前军</span><span>中军</span><span>后军</span></h3>
    <div class="enemy-grid">${cells}</div>
  </section>`;
}

function renderNode(state, id, view) {
  const node = NODES.find(n => n.id === id);
  if (!node) return "没有这场战斗";
  const blocked = campaignBlock(state, id);
  const lead = GENERAL[node.enemies?.[0]?.who];
  const front = FACTIONS.find(f => f.id === node.faction)?.needNation;
  const kind = ({ leader: "主将", boss: "主将", elite: "精英", legion: "大营" })[node.kind] || "普通";
  const limit = node.eliteLimit || 1;
  const elite = node.kind !== "elite" ? "" : front && !state.cleared[id] ? "首胜前可重试。" : `本轮可打 ${Math.max(0, limit - (state.eliteUses[id] || 0))} / ${limit} 次。`;
  const paid = !state.freeCampaign;
  const needRest = (paid && !state.res.orders) || /冷却|次数已尽/.test(blocked);
  const sector=readSector(node.id,squad(state).units);
  const advice = sector?sector.description+(sector.struck?"，敌阵减弱。":"。敌军攻防增强，点推演调位。"):frontAdvice(node, state);
  const deployed = new Set(Object.values(state.formation.slots));
  const wounded = state.generals.filter(g => deployed.has(g.id) && g.troops < maxTroops(state,g));
  const cost = wounded.reduce((sum,g) => sum+refillFood(maxTroops(state,g)-g.troops,state.buildings.main),0);
  const low = state.buildings.main>=LOSS_LEVEL ? wounded.filter(g=>g.troops<maxTroops(state,g)*.20) : [];
  const resupply = state.buildings.main >= LOSS_LEVEL && wounded.length
    ? state.buildings.barracks
      ? `<button class="btn ghost" data-act="supply">补满出阵将 · 粮 ${cost}</button>`
      : '<button class="btn ghost" data-act="build" data-arg="barracks">建造军营</button>' : "";
  const offer = node.reward.recruit && !state.cleared[id] ? `首胜可招募 ${GENERAL[node.reward.recruit].name}` : "";
  const disabled = blocked || (paid && !state.res.orders);
  return `<div class="atk battle-plan ${["huainan","xiaoshi"].includes(node.faction)?"riverside":""}">
    <div class="recon">${enemyLines(node)}<button class="btn ghost scout-button" data-act="tactics" data-arg="${esc(id)}">阵前推演 · 调位</button></div>
    <div class="brief">
      <div class="war-lord">${lead?portrait(lead.art):""}<div><b>${esc(node.name)}</b><br>${kind}　敌军 ${node.level} 级</div></div>
      ${offer ? `<p class="good">${offer}</p>` : ""}
      ${low.length ? `<p class="bad">${low.map(g=>esc(GENERAL[g.id].name)).join("、")} 兵力不足两成，出击威力降低。</p>` : ""}
      ${advice ? `<p class="orders-note ${sector?(sector.struck?"good":"bad"):""}">${esc(advice)}</p>` : ""}
      <p class="muted">${elite}${paid ? "出征消耗 1 军令，剩余 " + state.res.orders + "。" : "优先使用免费征战，剩余 " + state.freeCampaign + " 次。"}${state.buildings.main < 35 ? "未胜返还。" : ""}</p>
      ${disabled ? `<p class="bad">${esc(blocked || (view.trial ? "军令不足，等待恢复或休整。" : "军令不足，请等待恢复。"))}${blocked.includes("冷却") ? `　剩余 ${formatCd(state.cd.campaign)}` : ""}</p>` : ""}
      <div class="rowline">
        <button class="btn sword" data-act="fight" data-arg="${id}" ${disabled ? "disabled" : ""}>攻击</button>
        <button class="btn ghost" data-act="open-form">布阵</button>
        ${node.kind==="legion"?'<button class="btn ghost" data-act="command" data-arg="raid" data-arg2="'+esc(id)+'">三军副本</button>':""}
        <button class="btn ghost" data-act="open" data-arg="chapter">攻略</button>
        <button class="btn ghost guest-officer" data-act="arena" data-arg="${esc(id)}">试将</button>
        ${resupply}
        ${view.trial && needRest ? '<button class="btn" data-act="rest">休整一日</button>' : ""}
      </div>
    </div>
  </div>`;
}

function renderLevy(state) {
  const ev = state.pending;
  if (!ev) return `<p>今日还可以征收。</p><button class="btn" data-act="do-levy">征收</button>`;
  const event = LEVY_EVENTS.find((item) => item.id === ev.event);
  if (!event) return `<p>这场征收已经结束。</p>`;
  const choices = event.choices.map((choice, index) => `<button type="button" class="btn" data-act="levy-choice" data-arg="${index}">${esc(choice.label)}</button>`).join(" ");
  return `<p>${esc(event.text)}</p><div class="rowline">${choices}</div>`;
}

function renderOffice(state) {
  const cur = rankOf(state.res.prestige, state.nation);
  const next = nextRank(state.res.prestige, state.nation);
  const rows = RANKS.map((r) => `<div class="${r.id === cur.id ? "good" : "muted"}">${esc(r.name)} · 威望 ${r.prestige} · 俸禄 银${r.silver}${r.gold ? ` 金${r.gold}` : ""}${r.dmg ? ` · 伤害 +${Math.round(r.dmg * 100)}% / 减伤 ${Math.round((r.red || 0) * 100)}%` : ""}</div>`).join("");
  return `<p>当前 <b>${esc(cur.name)}</b>，威望 ${formatNum(state.res.prestige)}。${next ? `下一级 ${esc(next.name)} 还差 ${next.prestige - state.res.prestige}。` : "已至品级顶点。"}</p>
    <p class="muted">${state.nation ? "官职在选定国家后按威望自动升迁。总帅星级才有伤害加减。威望超过 51 万后，每日 05:00 按档扣减。" : "击破董卓并选定国家后，府城才开放官职。"}</p>
    <button class="btn" data-act="salary">领取今日俸禄</button>
    <div class="ranklist">${rows}</div>`;
}

function spark(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${i * 12},${(36 - ((v - min) / span) * 32).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${Math.max(12, (values.length - 1) * 12)} 40" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#e3c37a" stroke-width="2"/></svg>`;
}

function renderHelp(id, state) {
  const pub = state ? publicView(state) : null;
  const text = {
    gold: "金币。用于长时间训练、强征、加强培养、推高魔力与部分委派。征收有小概率直接获得 10 金，钱监会提高这个概率。",
    silver: "银币。建设、买卖粮食、强化和委派的主要花费。帑藏决定上限。",
    orders: "军令。征战、夺田、夺矿和征服各消耗 1 个。现实每分钟回复 1 个，直到上限。升级府城立刻再得 1 个。游戏内每天 08:30、12:30、19:00 各有一次免费征战。",
    food: "粮食。建设、补兵、织布都要用。农田按内置时辰产出，廒仓决定上限。",
    merit: "军功。突飞、科技、阵法和军团都消耗它。打赢比自己等级高的敌军，军功更多；主公等级高出目标，军功会下降。",
    fame: "威望。决定官职、俸禄、属臣数量，以及能多带的将领。投资城池、战胜和部分征收事件会增加威望。",
  };
  const live = pub ? `<p>此刻银 ${formatNum(state.res.silver)}/${formatNum(pub.silverCap)}，粮 ${formatNum(state.res.food)}/${formatNum(pub.foodCap)}，军令 ${state.res.orders}/${pub.orderCap}${state.res.orders < pub.orderCap ? `（${formatCd(pub.orderIn)} 后 +1）` : "（已满）"}。民忠 ${state.res.loyalty}。魔力 ${Math.round(pub.magic * 100)}%。</p>` : "";
  return `<p>${text[id] || "征战、建设、训练与布阵构成这盘棋。"}</p>${live}`;
}

export function patch(root, state) {
  if (!state) return;
  const pub = publicView(state);
  const map = {
    day: pub.seasonName + " 第" + pub.dayNo + "日", troops: formatNum(state.generals.reduce((sum,g)=>sum+(g.troops||0),0)),
    cap: String(pub.orderCap), free: String(state.freeCampaign || 0),
    gold: formatNum(state.res.gold),
    silver: formatNum(state.res.silver),
    orders: String(state.res.orders),
    food: formatNum(state.res.food),
    merit: formatNum(state.res.merit),
    prestige: formatNum(state.res.prestige),
    clock: pub.time,
    season: pub.clockText,
  };
  for (const key of Object.keys(CD_CAP)) map[`cd-${key}`] = formatCd(state.cd?.[key] || 0);
  root.querySelectorAll("[data-cd]").forEach((node) => {
    const key = node.dataset.cd;
    const left = Math.max(0, state.cd?.[key] || 0);
    const cap = CD_CAP[key] || 1;
    const fill = node.querySelector("b");
    if (fill) fill.style.width = `${Math.min(100, Math.round((left / cap) * 100))}%`;
    node.classList.toggle("hot", left >= cap);
  });
  root.querySelectorAll("[data-live]").forEach((node) => {
    const value = map[node.dataset.live];
    if (value != null && node.textContent !== value) node.textContent = value;
  });
}

// Keep a separate horizontal position for each mounted map. A phone's address
// bar can resize the viewport repeatedly during one gesture. Overview mode
// temporarily has no scroll range and must not erase the last close-up.
const mapPositions = new WeakMap();

export function rememberMapPan(map) {
  const reach = map.scrollWidth - map.clientWidth;
  if (reach > 1) mapPositions.set(map, Math.max(0, Math.min(1, map.scrollLeft / reach)));
}

export function fitMapPan(map, initialLeft) {
  const reach = map.scrollWidth - map.clientWidth;
  if (reach <= 1) return;
  const target = mapPositions.has(map)
    ? reach * mapPositions.get(map)
    : Math.min(reach, Math.max(0, initialLeft));
  if (Math.abs(target - map.scrollLeft) > 1) map.scrollLeft = target;
  rememberMapPan(map);
}

export function readField(root, name) {
  return root.querySelector(`[name="${name}"]`)?.value ?? "";
}
