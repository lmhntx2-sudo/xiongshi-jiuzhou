import {
  ACHIEVEMENTS, AI_LORDS, BUILDINGS, CARAVAN_CITIES, CHAT_SEED, FACTIONS, FORMATIONS, GENERAL, GENERALS, ITEM, ITEMS, MALL, NATIONS,
  LEVY_EVENTS, MAIN_QUESTS, MINES, NODES, NPC_FARMS, ONLINE_TIERS, PLOTS, QUALITY, RANKS, REGIONS,
  SIGN_REWARDS, SKILLS, SLOTS, VASSALS, nextRank, portraitSrc, rankOf, rowOf,
} from "./data.js";
import {
  clock, deployCap, enhanceCost, enhanceLabel, farmHour, foodCap, formatNum, grainPrice,
  itemPower, levyGoldChance, magicRate, marketVolume, orderCap, refillFood, rushCost,
  rushXp, silverCap, statCap, xpNeed,
} from "./formulas.js";
import {
  accelCost, buildingView, currentQuest, factionDone, featuredNow, gearOf, itemOf, levyPreview,
  listLords, maxTroops, publicView, reminders,
} from "./state.js";
import { districtSvg, farmSvg, gearMark, keep, worldSvg } from "./iso.js";
import { ART } from "./artmeta.js";
import {
  BUILD_SPOT, FORM, HOUSE_SPOT, campDraw, flagDraw, foot, placed, stackDraw, stackKind,
} from "./sceneart.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function icon(kind) {
  const common = `viewBox="0 0 32 32" fill="none" stroke="#1c140e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`;
  const paths = {
    gold: `<svg ${common}><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="4" stroke="#9c2a22"/></svg>`,
    silver: `<svg ${common}><circle cx="16" cy="16" r="10"/><path d="M11 16h10"/></svg>`,
    order: `<svg ${common}><path d="M9 6h14v20H9z"/><path d="M12 12h8M12 17h8M12 22h5"/></svg>`,
    food: `<svg ${common}><path d="M16 26c-5-3.2-7-7.2-7-11 3.2.8 5.6 0 7-3.2 1.4 3.2 3.8 4 7 3.2 0 3.8-2 7.8-7 11z" fill="#a6844a" stroke="#1c140e"/></svg>`,
    merit: `<svg ${common}><circle cx="16" cy="16" r="10"/><path d="M16 9l1.6 4h4.2l-3.4 2.5 1.3 4L16 17.2 12.3 19.5l1.3-4L10.2 13h4.2z" fill="#9c2a22" stroke="#1c140e"/></svg>`,
    fame: `<svg ${common}><path d="M8 20l8-11 8 11"/><path d="M7 22h18"/></svg>`,
  };
  return paths[kind] || "";
}

function portrait(art, cls = "portrait") {
  const src = portraitSrc(art || "lord");
  return `<img class="${cls}" src="${src}" alt="" />`;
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

export function render(state, view) {
  if (view.mode !== "play" || !state) return renderTitle(state, view);
  const pub = publicView(state);
  return `<div class="board">
    <main class="stage">${renderStage(state, view, pub)}</main>
    ${renderChrome(state, view, pub)}
    ${renderModal(state, view)}
    ${view.toast ? `<div class="toast">${esc(view.toast)}</div>` : ""}
    ${view.fx === "levy" ? `<div class="levyfall" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>` : ""}
    ${view.flash ? `<div class="inkseal" aria-hidden="true">${esc(view.flash)}</div>` : ""}
  </div>`;
}

function renderTitle(state, view) {
  const picked = view.pick || "zhaolin";
  const cards = GENERALS.filter((g) => g.starter).map((g) => `
    <button type="button" class="card ${g.id === picked ? "on" : ""}" data-act="pick" data-arg="${g.id}">
      ${portrait(g.art, "portrait sm")}
      <span><b>${esc(g.name)}</b><br><span class="muted">${esc(g.troop)}</span></span>
    </button>`).join("");
  return `<div class="board titleboard"><div class="create">
    <p class="create-title">立足乱世的英雄，请先给自己取个响亮的名字</p>
    <section class="plaque">
      <p>英雄，请输入您的大名</p>
      <input name="lord" type="text" maxlength="8" value="${esc(view.lordName || "测君")}" />
      <div class="starters">${cards}</div>
      <div class="create-actions">
        ${state ? `<button type="button" class="metal-ok" data-act="continue">继续</button>` : ""}
        <button type="button" class="metal-ok ${state ? "ghost" : ""}" data-act="begin">${state ? (view.armNew ? "确认覆盖" : "新开一局") : "确定"}</button>
      </div>
    </section>
  </div></div>`;
}

function mark(kind) {
  const pen = `viewBox="0 0 16 16" fill="none" stroke="#1c140e" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"`;
  const svg = {
    coin: `<svg ${pen}><circle cx="8" cy="8" r="5.2"/><circle cx="8" cy="8" r="2" stroke="#9c2a22"/></svg>`,
    ingot: `<svg ${pen}><path d="M3.5 11.2 L5.2 6.2 H10.8 L12.5 11.2 Z" fill="#a6844a"/></svg>`,
    gift: `<svg ${pen}><path d="M3.5 7.2 H12.5 V12.5 H3.5 Z"/><path d="M8 7.2 V12.5 M3.5 9.2 H12.5"/><path d="M6.2 7.2 C6.2 4.6 8 4.8 8 6.4 C8 4.8 9.8 4.6 9.8 7.2"/></svg>`,
    sack: `<svg ${pen}><path d="M6.2 3.2 H9.8 L10.6 6.2 C12.2 7.6 12.4 11.6 8 12.6 C3.6 11.6 3.8 7.6 5.4 6.2 Z" fill="#e6d8c2"/></svg>`,
    troop: `<svg ${pen}><circle cx="8" cy="4" r="1.6"/><path d="M5.4 13.2 L6.4 7.2 H9.6 L10.6 13.2"/><path d="M10.4 5.2 H13.2 V7.6" stroke="#9c2a22"/></svg>`,
    star: `<svg ${pen}><path d="M8 2.2 L9.3 5.8 H13.2 L10.2 8 L11.3 11.8 L8 9.6 L4.7 11.8 L5.8 8 L2.8 5.8 H6.7 Z" fill="#a6844a"/></svg>`,
    pagoda: `<svg ${pen}><path d="M8 1.6 L11.4 5 H4.6 Z"/><path d="M3.4 6.6 H12.6 L11.6 8.4 H4.4 Z"/><path d="M4.4 9.2 H11.6 L10.6 12.4 H5.4 Z"/></svg>`,
    globe: `<svg ${pen}><circle cx="8" cy="8" r="5.2"/><path d="M2.8 8 H13.2"/><path d="M8 2.8 C6.4 5 6.4 11 8 13.2 C9.6 11 9.6 5 8 2.8"/></svg>`,
    jar: `<svg ${pen}><path d="M6.2 2.4 H9.8 V4.2 C11.6 5.2 12.4 7.6 11.6 12.2 H4.4 C3.6 7.6 4.4 5.2 6.2 4.2 Z" fill="#e6d8c2"/></svg>`,
    book: `<svg ${pen}><path d="M3.2 3.2 H8 V12.8 H3.2 Z"/><path d="M8 3.2 H12.8 V12.8 H8 Z"/></svg>`,
  };
  return `<i class="mark">${svg[kind] || ""}</i>`;
}

function renderChrome(state, view, pub) {
  const fighting = view.screen === "battle";
  const cap = pub.orderCap || 8;
  const pct = Math.max(4, Math.min(100, Math.round((state.res.orders / cap) * 100)));
  const troops = state.generals.reduce((sum, g) => sum + (g.troops || 0), 0);
  const region = view.screen === "campaign"
    ? (FACTIONS.find((f) => f.id === (view.faction || "huangjin"))?.region || "平原")
    : (REGIONS.find((r) => r.id === state.region)?.name || "平原");
  const quest = currentQuest(state);
  const plaque = quest ? quest.title : (state.news[0]?.text || "城中无事");
  const advice = !quest
    ? "主公，先升主城，再练兵，然后出征。"
    : state.quest.ready
      ? `这一步可以交付了：${quest.title}`
      : (quest.hint || quest.title);
  const general = GENERAL[state.mainGeneral] || GENERAL.zhaolin;
  const tools = view.tools ? `<div class="toolpop">
      <button type="button" data-act="screen" data-arg="farm">农田</button>
      <button type="button" data-act="screen" data-arg="world" data-arg2="region">地区</button>
      <button type="button" data-act="open" data-arg="tech">尚书台</button>
      <button type="button" data-act="open" data-arg="enhance">强化</button>
      <button type="button" data-act="open" data-arg="secretary">秘书</button>
      <button type="button" data-act="open" data-arg="corps" title="创立需要 150 军功">军团</button>
      <button type="button" data-act="open" data-arg="welfare">签到</button>
      <button type="button" data-act="open" data-arg="market" title="市场在主城 12 级解锁">粮商</button>
      <button type="button" data-act="mute">${state.settings?.mute ? "开声" : "静音"}</button>
    </div>` : "";
  const advisor = !fighting && view.screen === "city" && !view.hideAdvisor && !view.modal ? `<aside class="koei">
      <div class="koei-port">${portrait("lord", "portrait")}</div>
      <div class="koei-field">
        <p>${esc(advice)}</p>
        <b class="koei-who">${esc(state.lord)}</b>
        <button type="button" class="koei-more" data-act="open" data-arg="quest" aria-label="下一步"></button>
        <button type="button" class="koei-skip" data-act="skip-advisor" aria-label="跳过"></button>
      </div>
    </aside>` : "";
  return `<header class="ironhud">
      <button type="button" class="thumb" data-act="build" data-arg="main">${portrait("lord", "portrait")}</button>
      <div class="lordline"><b>${esc(state.lord)}</b><span>${state.buildings.main}</span></div>
      <div class="strips">
        <button type="button" class="iron gold" title="金 ${state.res.gold}" data-act="help" data-arg="gold">${mark("coin")}<span>金</span><b data-live="gold">${formatNum(state.res.gold)}</b></button>
        <button type="button" class="iron" title="银 ${state.res.silver} / ${pub.silverCap}。建设、商店、强化都花银币。" data-act="help" data-arg="silver">${mark("ingot")}<span>银</span><b data-live="silver">${formatNum(state.res.silver)}</b><small>/${formatNum(pub.silverCap)}</small></button>
        <button type="button" class="iron meter" title="军令 ${state.res.orders} / ${cap}" data-act="help" data-arg="orders">${mark("pagoda")}<span>令</span><b data-live="orders">${state.res.orders}</b><i style="width:${pct}%"></i></button>
        <button type="button" class="iron" title="粮 ${state.res.food} / ${pub.foodCap}" data-act="help" data-arg="food">${mark("sack")}<span>粮</span><b data-live="food">${formatNum(state.res.food)}</b><small>/${formatNum(pub.foodCap)}</small></button>
        <button type="button" class="iron" title="兵力 ${troops}" data-act="open" data-arg="roster">${mark("troop")}<span>兵</span><b>${troops}</b></button>
        <button type="button" class="iron star" title="军功 ${state.res.merit}。威望在升官里看。" data-act="help" data-arg="merit">${mark("star")}<span>功</span><b data-live="merit">${formatNum(state.res.merit)}</b></button>
      </div>
    </header>
    <button type="button" class="stage-x" data-act="stage-x" aria-label="关闭">×</button>
    ${fighting ? "" : `<footer class="ironfoot">
      <div class="chatbar">
        <button type="button" data-act="tools" aria-label="展开">⌃</button>
        <input name="chat" type="text" maxlength="40" placeholder="" />
        <button type="button" data-act="say" aria-label="发送">✓</button>
        <button type="button" data-act="screen" data-arg="world" data-arg2="chat">C</button>
        ${tools}
      </div>
      <button type="button" class="questplaque" data-act="open" data-arg="quest">${esc(plaque)}</button>
      <div class="corner">
        <button type="button" class="util" data-act="open" data-arg="shop" title="商店">${mark("jar")}</button>
        <button type="button" class="util" data-act="open" data-arg="quest" title="任务">${mark("book")}</button>
        <button type="button" class="util bust" data-act="open" data-arg="drill" title="部队">${portrait(general.art, "portrait")}</button>
        <button type="button" class="util" data-act="screen" data-arg="campaign" title="征战">${mark("troop")}</button>
        <button type="button" class="util" data-act="screen" data-arg="world" data-arg2="war" title="世界">${mark("globe")}</button>
        <button type="button" class="minimap" data-act="screen" data-arg="city" title="${esc(region)}"><span>${esc(region)}</span></button>
      </div>
    </footer>`}
    ${advisor}`;
}

function paint(file, inner) {
  return `<div class="canvas"><img class="scene-img" alt="" src="assets/scenes/${file}"><div class="canvas-ui">${inner}</div></div>`;
}

function vectorStage(svg, inner) {
  return `<div class="canvas flash"><div class="scene-svg">${svg}</div><div class="canvas-ui">${inner}</div></div>`;
}

function renderStage(state, view, pub) {
  if (view.screen === "battle") return renderBattle(state, view);
  if (view.screen === "campaign") return renderCampaign(state, view);
  if (view.screen === "world") return renderWorld(state, view);
  if (view.screen === "farm") return renderFarm(state);
  return renderCity(state, pub);
}

function lifeLayer() {
  return `<div class="life" aria-hidden="true">
    <i class="mist m1"></i><i class="mist m2"></i>
    <i class="fig soldier" style="left:250px;top:330px;z-index:36"></i>
    <i class="fig farmer" style="left:120px;top:250px;z-index:28"></i>
    <i class="fig merchant" style="left:520px;top:390px;z-index:48"></i>
    <i class="fig horse" style="left:680px;top:300px;z-index:40"></i>
  </div>`;
}

const MEDAL_AT = {
  main: [78, 34], shangshu: [60, 28], strategy: [46, 26], vault: [70, 46],
  market: [54, 44], shop: [64, 54], bank: [40, 38], mint: [26, 32],
  granary: [16, 42], barracks: [20, 56], drill: [34, 64], smith: [44, 58],
  drill2: [36, 74], post: [86, 48], textile: [74, 62], account: [52, 62],
};
const HOUSE_AT = [[14, 50], [22, 46], [12, 60], [24, 66], [32, 48], [48, 70], [58, 66], [68, 70], [80, 56], [88, 40]];
const SHORT = {
  main: "主城", drill: "校场", barracks: "兵营", market: "市集", shop: "商铺",
  bank: "钱庄", smith: "铁匠", granary: "粮仓", vault: "银库", shangshu: "尚书",
  strategy: "军机", mint: "铸币", post: "驿站", textile: "织造", account: "账房", drill2: "箭楼",
};

function medalButton(id, name, level, xPct, yPct, locked) {
  const left = Math.round(xPct / 100 * 1000 - 36);
  const top = Math.round(yPct / 100 * 575 - 28);
  const label = locked ? name : `${name}`;
  return `<button type="button" class="medalbtn${locked ? " locked" : ""}" style="left:${left}px;top:${top}px;z-index:${20 + Math.round(yPct)}" data-act="build" data-arg="${id}" title="${esc(name)} ${level || ""}"><span class="medal"><b>${esc(label)}</b>${level ? `<small>${level}</small>` : ""}</span></button>`;
}

function renderCity(state) {
  const buttons = [];
  for (const [id, spec] of Object.entries(BUILD_SPOT)) {
    const level = state.buildings[id] || 0;
    const at = MEDAL_AT[id];
    if (!at) continue;
    const def = BUILDINGS.find((b) => b.id === id);
    const name = SHORT[id] || def?.name || id;
    if (level > 0) buttons.push(medalButton(id, name, level, at[0], at[1], false));
    else if (!def?.house && (def?.unlock || 0) <= state.buildings.main + 5) {
      buttons.push(medalButton(id, name, 0, at[0], at[1], true));
    }
  }
  HOUSE_SPOT.forEach(([id], index) => {
    const level = state.buildings[id] || 0;
    const at = HOUSE_AT[index];
    if (!at || level <= 0) return;
    buttons.push(medalButton(id, "民居", level, at[0], at[1], false));
  });
  const rems = reminders(state).map((r) => `<button type="button" data-act="${r.act}">${esc(r.text)}</button>`).join("");
  const queue = state.queue.length
    ? state.queue.map((j) => `<div class="qrow">${esc(j.label)} <b data-live="job-${j.id}">${Math.max(0, j.finish - state.abs)}</b>分 <button type="button" data-act="accel" data-arg="${j.id}">加速 ${accelCost(j, state.abs)}金</button><button type="button" data-act="cancel" data-arg="${j.id}">×</button></div>`).join("")
    : "";
  return `<div class="canvas flash">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="575" style="width:1000px;height:575px">
      <img class="city-base" src="${ART}/city-base.webp" alt="" width="1000" height="575" decoding="sync" fetchpriority="high">
      ${buttons.join("")}
    </div></div>
    <div class="canvas-ui"><aside class="reminders">${rems}${queue}</aside></div></div>`;
}

function renderCampaign(state, view) {
  const faction = view.faction || "huangjin";
  const tabs = FACTIONS.map((f) => {
    const all = NODES.filter((n) => n.faction === f.id && n.kind !== "locked");
    const got = all.filter((n) => state.cleared[n.id]).length;
    return `<button type="button" class="btn ${f.id === faction ? "" : "ghost"}" data-act="faction" data-arg="${f.id}">${esc(f.name)} ${got}/${all.length}</button>`;
  }).join("");
  const done = factionDone(state, faction);
  const claimed = state.claimedFaction[faction];
  const camps = NODES.filter((n) => n.faction === faction).map((n, index) => {
    const c = campDraw(n.kind, index);
    const x = (n.x / 100) * 1000;
    const y = (n.y / 100) * 562;
    const locked = n.kind === "locked" || n.req.some((id) => !state.cleared[id]);
    const doneNode = state.cleared[n.id];
    const label = n.kind === "locked" ? "???" : `${n.name}${doneNode ? " ✓" : ""}${n.level ? ` ${n.level}级` : ""}`;
    return `<button type="button" class="campbtn ${doneNode ? "done" : ""} ${locked ? "locked" : ""}" style="left:${x - c.ax}px;top:${y - c.ay}px;width:${c.w}px;height:${c.h}px;z-index:${Math.round(y)}" data-act="node" data-arg="${n.id}" ${n.kind === "locked" ? "disabled" : ""} title="${esc(label)}"><img src="${c.src}" alt="" decoding="async"><span class="lvtag">${esc(label)}</span></button>`;
  }).join("");
  return `<div class="canvas flash">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="562" style="width:1000px;height:562px;background-image:url(${ART}/campaign/bg_countryside.webp)">
      ${camps}
    </div></div>
    <div class="canvas-ui">
      <div class="free">免费 ${state.freeCampaign || 0}</div>
      <div class="ftabs">${tabs}</div>
      ${done && !claimed ? `<button type="button" class="btn chapter" data-act="open" data-arg="chapter">领取奖励</button>` : ""}
    </div></div>`;
}

function renderWorld(state, view) {
  const cards = REGIONS.map((r) => {
    const open = !r.need || factionDone(state, r.need);
    return `<article><b>${esc(r.name)}</b> ${r.min}-${r.max}级<br><span class="muted">${esc(r.desc)}</span><br>
      ${r.id === state.region ? `<span class="good">当前 · 繁荣 ${state.prosperity}</span>` : `<button type="button" class="btn" data-act="move" data-arg="${r.id}" ${open ? "" : "disabled"}>${open ? "迁移" : "未开放"}</button>`}
    </article>`;
  }).join("");
  const mines = MINES.map((m) => `<article>${esc(m.name)} · ${esc(REGIONS.find((r) => r.id === m.region).name)} · ${m.perHour}/时
    ${state.mines[m.id] ? `<button class="btn ghost" data-act="drop-mine" data-arg="${m.id}">放弃</button>` : `<button class="btn" data-act="mine" data-arg="${m.id}">争夺</button>`}</article>`).join("");
  const vassals = VASSALS.map((v) => `<article>${esc(v.name)} · 每日上缴约 ${Math.floor(90 * v.power * 0.1)} 银 · 需威望 ${v.needPrestige}
    ${state.vassals[v.id] ? `<button class="btn ghost" data-act="release" data-arg="${v.id}">放弃</button>` : `<button class="btn" data-act="subdue" data-arg="${v.id}">征服</button>`}</article>`).join("");
  const tab = view?.worldTab || "region";
  const tabs = [["region", "地区"], ["war", "国战"], ["rank", "竞技"], ["hunt", "狩猎"], ["mall", "商城"], ["chat", "聊天"]]
    .map(([id, name]) => `<button type="button" class="btn ${tab === id ? "" : "ghost"}" data-act="world-tab" data-arg="${id}">${name}</button>`).join("");
  let body = "";
  if (tab === "war") body = renderNation(state);
  else if (tab === "rank") body = renderRank(state);
  else if (tab === "hunt") body = renderHunt(state, view);
  else if (tab === "mall") body = renderMall(state);
  else if (tab === "chat") body = renderChat(state);
    else body = `<p>点地图上的名字即可出征。投资当前城池可提高繁荣与威望。冷却 60 分。${state.abs < state.investReady ? `剩余 ${state.investReady - state.abs} 分` : ""}</p>
      <button type="button" class="btn" data-act="invest">投资 500 银</button>
      <button type="button" class="btn ghost" data-act="truce">${state.abs < (state.truceUntil || 0) ? `免战中 ${state.truceUntil - state.abs} 分` : "免战一个时辰"}</button>
      <h3>地区</h3><div class="shop">${cards}</div>
      <h3>城池</h3><div class="shop">${renderLordCards(state)}</div>
      <h3>银矿</h3><div class="shop">${mines}</div>
      <h3>属臣 · 上缴其征收的一成</h3><div class="shop">${vassals}</div>`;
  const pins = tab === "region" ? listLords(state).map((lord, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 22 + col * 16;
    const y = 28 + row * 18;
    return `<button type="button" class="lvl" style="left:${x}%;top:${y}%" data-act="attack-lord" data-arg="${lord.id}">${esc(lord.name.slice(0, 1))}<br>${esc(lord.name)}</button>`;
  }).join("") : "";
  const ground = tab === "region"
    ? districtSvg().replace("</svg>", `${listLords(state).map((_, i) => keep(180 + (i % 4) * 160, 150 + Math.floor(i / 4) * 90)).join("")}</svg>`)
    : worldSvg();
  return `${vectorStage(ground, pins)}<div class="veil mapveil">
    <section class="sheet frame mapcard"><header><h2>${tab === "region" ? "地区" : "天下"}</h2></header><div class="body">
      <div class="rowline">${tabs}</div>
      ${body}
    </div></section></div>`;
}

function renderLordCards(state) {
  return listLords(state).map((lord) => `<article class="tone-${lord.color}"><b>${esc(lord.name)}</b> · ${esc(NATIONS.find((n) => n.id === lord.nation)?.name || "")} · Lv.${lord.level}<br>
    <span class="muted">${esc(REGIONS.find((r) => r.id === lord.region)?.name || "")} · ${lord.color === "white" ? "白名受保护" : lord.color === "gold" ? "黄名" : lord.color === "green" ? "绿名" : "蓝名"}</span><br>
    <button class="btn" data-act="attack-lord" data-arg="${lord.id}">攻打</button></article>`).join("");
}

function renderNation(state) {
  const scores = state.nationScore || { wei: 3, shu: 2, wu: 2 };
  const bars = NATIONS.map((n) => `<article><b style="color:${n.color}">${n.name}</b> 城 ${scores[n.id] || 0}<br>
    ${state.nation === n.id ? `<span class="good">本国</span>` : `<button class="btn" data-act="nation-war" data-arg="${n.id}">地区战</button>`}
    ${state.nation ? "" : `<button class="btn ghost" data-act="nation" data-arg="${n.id}">投效</button>`}
  </article>`).join("");
  const mine = state.nation ? NATIONS.find((n) => n.id === state.nation).name : "未定";
  return `<p>本国：${mine}。城池少的两国自动结盟，彼此不能互攻。冬季不能开战。</p><div class="shop">${bars}</div>`;
}

function renderRank(state) {
  const rows = [{ name: state.lord, prestige: state.res.prestige, self: true }, ...listLords(state).map((l) => ({ name: l.name, prestige: { white: 200, blue: 800, green: 2200, gold: 6000 }[l.color] || 400, id: l.id }))]
    .sort((a, b) => b.prestige - a.prestige);
  return `<p>竞技按威望排列。挑战会打一场，胜则按对方颜色记威望。</p>` + rows.map((r, i) => `<div class="rowline"><span>${i + 1}. ${esc(r.name)} · ${r.prestige}</span>${r.self ? `<span class="good">自己</span>` : `<button class="btn ghost" data-act="attack-lord" data-arg="${r.id}">挑战</button>`}</div>`).join("");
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
  return `<p>只用游戏里的金子。不连接任何支付。亥时刷新限购。</p><div class="shop">${MALL.map((item) => `<article><b>${esc(item.name)}</b><br>${item.gold} 金 · 今日 ${bought[item.id] || 0}/${item.daily}
    <button class="btn" data-act="mall" data-arg="${item.id}">购买</button></article>`).join("")}</div>`;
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

function renderFarm(state) {
  const season = clock(state.abs).season;
  const plots = PLOTS.map((p) => {
    const hour = Math.floor(farmHour(p.kind, season, state.techs.nongzheng || 0, state.corps?.farm || 0));
    const owned = state.plots[p.id];
    return `<article><b>${esc(p.name)}</b><br>约 ${hour} 粮/时辰 · 主城 ${p.need} 级<br>
      ${owned ? `<span class="good">耕种中</span> <button class="btn ghost" data-act="drop-plot" data-arg="${p.id}">放弃</button>` : `<button class="btn" data-act="take-plot" data-arg="${p.id}">占领</button>`}
    </article>`;
  }).join("");
  const npc = NPC_FARMS.map((f) => {
    const hour = Math.floor(farmHour("npc", season, state.techs.nongzheng || 0, state.corps?.farm || 0));
    return `<article><b>${esc(f.name)}</b><br>约 ${hour} 粮/时辰<br>
      ${state.npcFarms[f.id] ? `<button class="btn ghost" data-act="drop-plot" data-arg="${f.id}">放弃</button>` : `<button class="btn" data-act="npc-farm" data-arg="${f.id}">争夺</button>`}
    </article>`;
  }).join("");
  return `${vectorStage(farmSvg(), "")}<div class="veil mapveil">
    <section class="sheet frame mapcard"><header><h2>农田</h2><span class="spacer"></span><button class="x" data-act="screen" data-arg="city">×</button></header>
    <div class="body"><p class="muted">产量按游戏内的时辰累计。秋季 +20%，冬季停产。主城 10 级后可经营正式田亩。</p>
    <div class="shop">${plots}${npc}</div></div></section></div>`;
}

function applyPlayback(result, index) {
  const left = (result.left || []).map((u) => ({ ...u }));
  const right = (result.right || []).map((u) => ({ ...u }));
  const byId = Object.fromEntries([...left, ...right].map((u) => [u.uid || u.id, u]));
  const events = result.events || [];
  const shown = events.slice(0, index);
  let last = null;
  for (const ev of shown) {
    if (!ev.amount || !ev.targetId) continue;
    const t = byId[ev.targetId];
    if (!t) continue;
    if (ev.kind === "heal") t.hp = Math.min(t.maxHp, t.hp + ev.amount);
    else if (ev.kind === "miss" || ev.kind === "block" || ev.kind === "buff" || ev.kind === "info") continue;
    else t.hp = Math.max(0, t.hp - ev.amount);
    last = ev;
  }
  return { left, right, shown, last };
}

function troopSprite(klass) {
  const ink = "#e7d3a4";
  const body = {
    cavalry: `<ellipse cx="14" cy="20" rx="8" ry="4" fill="none" stroke="${ink}" stroke-width="1.7"/><circle cx="23" cy="16" r="3" fill="${ink}"/><path d="M6 20l3 6M18 20l3 6" stroke="${ink}" stroke-width="1.7"/>`,
    spear: `<path d="M16 3l3 6h-6z" fill="${ink}"/><path d="M16 8v16M8 26h16" stroke="${ink}" stroke-width="1.7"/>`,
    archer: `<path d="M6 22c6-14 14-14 20 0" fill="none" stroke="${ink}" stroke-width="1.7"/><path d="M16 10v12M12 16h8" stroke="${ink}" stroke-width="1.7"/>`,
    shield: `<path d="M16 3l9 4v8c0 7-9 12-9 12S7 22 7 15V7z" fill="none" stroke="${ink}" stroke-width="1.7"/>`,
    mechanic: `<rect x="5" y="14" width="16" height="8" fill="none" stroke="${ink}" stroke-width="1.7"/><path d="M21 16h6M8 14V9h8v5" stroke="${ink}" stroke-width="1.7"/>`,
    support: `<circle cx="16" cy="9" r="4" fill="none" stroke="${ink}" stroke-width="1.7"/><path d="M8 26c2-8 14-8 16 0" fill="none" stroke="${ink}" stroke-width="1.7"/>`,
    scheme: `<path d="M16 4v8M8 22c3-8 13-8 16 0" fill="none" stroke="${ink}" stroke-width="1.7"/><circle cx="16" cy="16" r="2" fill="${ink}"/>`,
    medic: `<path d="M13 5h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="${ink}"/>`,
  };
  const d = body[klass] || body.spear;
  return `<svg class="sprite" viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
}

const WEDGE = [7, 4, 1, 8, 2];
const KIND_CHAR = { cavalry: "骑", spearman: "枪", archer: "弓", huangjin: "黄", infantry: "步" };

function sideStacks(units) {
  const list = units || [];
  const out = [];
  const used = new Set();
  for (const u of list) {
    if (out.length >= 5) break;
    let pos = Number(u.pos);
    if (!WEDGE.includes(pos) || used.has(pos)) pos = WEDGE.find((slot) => !used.has(slot));
    if (pos == null) break;
    used.add(pos);
    out.push({ u, pos, escort: false });
  }
  const lead = list.find((u) => u.hp > 0) || list[0];
  if (lead) {
    for (const pos of WEDGE) {
      if (out.length >= 5) break;
      if (used.has(pos)) continue;
      used.add(pos);
      out.push({ u: lead, pos, escort: true });
    }
  }
  return out;
}

function armyHtml(units, last, mirror) {
  return sideStacks(units).map(({ u, pos, escort }) => {
    const spot = FORM[pos] || FORM[5];
    const footX = mirror ? 1000 - spot[0] : spot[0];
    const footY = spot[1];
    const id = u.uid || u.id;
    const attacking = !escort && last && last.actorId && last.actorId === id;
    const kind = stackKind(u);
    const draw = stackDraw(kind, attacking ? "attack" : "idle", mirror ? "l" : "r");
    const flag = flagDraw(mirror ? "red" : "blue", mirror);
    const ch = escort ? (KIND_CHAR[kind] || "兵") : (u.name || "兵").slice(0, 1);
    const hit = !escort && last && last.targetId === id;
    const boom = hit && last.amount ? `<b class="float ${last.kind === "skill" || last.kind === "scheme" ? "skill" : ""}">${last.kind === "heal" ? "+" : "-"}${last.amount}</b>` : "";
    const fx = hit && last.amount && last.kind !== "heal" && last.kind !== "miss"
      ? `<img class="fx" src="${ART}/battle/${last.kind === "skill" || last.kind === "scheme" ? "fx_fire_cone" : "fx_slash_arc"}.webp" alt="">`
      : "";
    return `<div class="unitstack ${mirror ? "foe" : ""} ${escort ? "escort" : ""} ${attacking ? "atk" : ""} ${hit ? "hit" : ""} ${!escort && u.hp <= 0 ? "down" : ""}" style="left:${footX - draw.w / 2}px;top:${footY - draw.h}px;width:${draw.w}px;height:${draw.h}px;z-index:${Math.round(footY)}">
      <span class="bflag" style="width:${flag.w}px;height:${flag.h}px"><img src="${flag.src}" alt=""><b>${esc(ch)}</b></span>
      <img class="troop" src="${draw.src}" alt="">${fx}${boom}
    </div>`;
  }).join("");
}

function renderBattle(state, view) {
  const result = state.result;
  if (!result) return `<div class="scene battle"></div>`;
  const play = view.play || { i: result.events?.length || 0, done: true };
  const frame = applyPlayback(result, play.i || 0);
  const log = frame.shown.slice(-8).map((e) => `<div>${esc(e.text)}</div>`).join("");
  const done = play.done || (play.i || 0) >= (result.events?.length || 0);
  const reward = (result.rewards || []).join("，");
  const round = frame.shown.length ? (frame.shown[frame.shown.length - 1].round || 1) : 1;
  const skill = frame.last?.skill;
  const foe = String(result.title || "").replace(`${state.lord} VS `, "");
  const sidePct = (list) => {
    const max = (list || []).reduce((s, u) => s + (u.maxHp || 0), 0) || 1;
    const now = (list || []).reduce((s, u) => s + Math.max(0, u.hp || 0), 0);
    return Math.round((now / max) * 100);
  };
  const loot = (result.rewards || []).map((bit) => `<i class="loot">${esc(bit)}</i>`).join("");
  return `<div class="canvas flash">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="562" style="width:1000px;height:562px;background-image:url(${ART}/battle/bg_dusty_plain.webp)">
      ${armyHtml(frame.left, frame.last, false)}
      ${armyHtml(frame.right, frame.last, true)}
      ${skill ? `<div class="skillfloat">${esc(skill)}</div>` : ""}
    </div></div>
    <div class="canvas-ui">
    <div class="vsart">
      <div class="vsplate ally"><img src="${ART}/battle/ui_vsbar_blue.webp" alt=""><b>${esc(state.lord)}</b><i style="width:${sidePct(frame.left)}%"></i></div>
      <img class="seal" src="${ART}/battle/ui_vs_seal.webp" alt="">
      <div class="vsplate foe"><img src="${ART}/battle/ui_vsbar_red.webp" alt=""><b>${esc(foe)}</b><i style="width:${sidePct(frame.right)}%"></i></div>
    </div>
    <div class="roundchip">第 ${round} 回合</div>
    <div class="battlelog">${log || "<span class='muted'>两军对峙</span>"}</div>
    <div class="speeds">
      <button type="button" class="btn ghost" data-act="pause">${play.paused ? "继续" : "暂停"}</button>
      <button type="button" class="btn ghost" data-act="speed">${play.speed || 1}x</button>
      <button type="button" class="btn" data-act="skip">跳过</button>
    </div>
    </div></div>
    ${done ? `<div class="veil"><section class="sheet frame verdict ${result.win ? "win" : "loss"}"><header><h2>${result.win ? "胜" : "败"}</h2></header><div class="body">
      <p class="verdict-line">${result.win ? "敌军溃散。" : "我军收兵。"} ${result.rounds || ""} 回合。</p>
      <div class="lootrow">${loot || `<p>${esc(reward || (result.win ? "没有额外缴获。" : "主城 35 级前，战败不消耗军令。"))}</p>`}</div>
      ${result.recruited ? `<p class="good">${esc(GENERAL[result.recruited].name)} 归入帐下。</p>` : ""}
      <button type="button" class="btn" data-act="leave-battle">返回</button>
    </div></section></div>` : ""}`;
}

function renderDock(state, view, pub) {
  if (view.screen === "battle") return `<footer class="dock"></footer>`;
  const news = state.news[0];
  const nav = [
    ["tech", "策", "尚书台"],
    ["quest", "卷", "任务"],
    ["roster", "将", "部队"],
    ["shop", "市", "商店"],
    ["enhance", "锤", "强化"],
    ["secretary", "书", "秘书"],
    ["corps", "团", "军团"],
  ].map(([id, seal, name]) => `<button type="button" data-act="open" data-arg="${id}"><em>${seal}</em><small>${name}</small></button>`).join("");
  const rounds = [
    ["campaign", "", "征战"],
    ["world", "region", "地区"],
    ["world", "war", "世界"],
    ["farm", "", "农田"],
  ].map(([id, tab, name], index) => {
    const color = ["red", "teal", "blue", "amber"][index];
    return `<button type="button" class="jewel j-${color} ${view.screen === id ? "on" : ""}" data-act="screen" data-arg="${id}" data-arg2="${tab}"><small>${name}</small></button>`;
  }).join("");
  const region = view.screen === "campaign" ? (FACTIONS.find((f) => f.id === (view.faction || "huangjin"))?.region || "平原") : (REGIONS.find((r) => r.id === state.region)?.name || "平原");
  return `<footer class="dock">
    <button type="button" class="ticker" data-act="open" data-arg="news"><b>近况</b><span>${esc(news ? news.text : "")}</span><span data-live="clock">${esc(pub.time)}</span></button>
    <button type="button" class="region" data-act="screen" data-arg="world">${esc(region)}</button>
    <nav class="nav">${nav}</nav>
    <div class="rounds">${rounds}</div>
    <button type="button" class="dial" data-act="open" data-arg="calendar"><span data-live="season">${esc(pub.clockText)}</span></button>
  </footer>`;
}

function renderModal(state, view) {
  const modal = view.modal;
  if (!modal) return "";
  const name = modal.name;
  if (name === "drill") return sheet("校场", renderDrill(state, view), { wide: true });
  if (name === "shop") return sheet("商店", renderShop(state, view), { wide: true });
  if (name === "build") return sheet(BUILDINGS.find((b) => b.id === modal.id)?.name || "建筑", renderBuild(state, modal.id));
  if (name === "buildings") return sheet("建筑", renderBuildingList(state));
  if (name === "tech") return sheet("尚书台", renderTech(state));
  if (name === "quest") return sheet("任务", renderQuest(state));
  if (name === "welfare") return sheet("签到", renderWelfare(state));
  if (name === "enhance") return sheet("强化", renderEnhance(state, view), { wide: true });
  if (name === "roster") return sheet("部队", renderRoster(state));
  if (name === "market") return sheet("市场", renderMarket(state));
  if (name === "barracks") return sheet("兵营", renderBarracks(state));
  if (name === "corps") return sheet("军团", renderCorps(state));
  if (name === "secretary") return sheet("秘书", renderSecretary(state));
  if (name === "calendar") return sheet("时令", renderCalendar(state));
  if (name === "news") return sheet("近况", state.news.map((n) => `<div>${esc(n.t)} ${esc(n.text)}</div>`).join("") || "尚无记录");
  if (name === "chapter") return sheet("战役", renderChapter(state, view));
  if (name === "node") return sheet("出战", renderNode(state, modal.id));
  if (name === "help") return sheet("说明", renderHelp(modal.id, state));
  if (name === "office") return sheet("升官", renderOffice(state));
  if (name === "levy") return sheet("征收", renderLevy(state));
  return "";
}

function currentGeneral(state, view) {
  return state.generals.find((g) => g.id === (view.gid || state.mainGeneral)) || state.generals[0];
}

function renderDrill(state, view) {
  const tab = view.tab || "train";
  const g = currentGeneral(state, view);
  const d = GENERAL[g.id];
  const names = ["train", "equip", "recruit", "form", "tech", "grow"];
  const labels = ["训练", "装备", "招募", "布阵", "科技", "培养"];
  const tabs = `<div class="tabs">${names.map((id, i) => `<button type="button" class="${tab === id ? "on" : ""}" data-act="tab" data-arg="${id}">${labels[i]}</button>`).join("")}</div>`;
  let body = "";
  if (tab === "form") body = renderFormation(state, view);
  else if (tab === "grow") body = renderGrow(state, g, d);
  else if (tab === "equip") body = renderEquip(state, g, d);
  else if (tab === "recruit") body = renderRecruit(state);
  else if (tab === "tech") body = renderTech(state);
  else body = renderTrain(state, view);
  const yard = buildingView(state, "drill");
  return `${tabs}<div class="rowline" style="margin:6px 0"><button type="button" class="btn ghost" data-act="upgrade" data-arg="drill">校场 ${yard.level} 级 · 升至 ${yard.level + 1} 级（${yard.minutes}分）</button></div>${body}`;
}

function renderTrain(state, view) {
  const rows = state.generals.map((g) => {
    const d = GENERAL[g.id];
    const on = g.id === (view.gid || state.mainGeneral);
    const xpCap = xpNeed(g.level);
    const pct = Math.min(100, Math.round((g.xp / xpCap) * 100));
    const rushLeft = Math.max(0, g.rushReady - state.abs);
    const status = g.train ? `训练 ${Math.max(0, g.train.until - state.abs)} 分` : "空闲";
    const slots = SLOTS.map((s) => {
      const uid = g.equip[s.id];
      const item = itemOf(state, uid);
      const label = item ? ITEM[item.tpl].name : s.name;
      return `<button type="button" class="slot" data-act="tab" data-arg="equip">${gearMark(s.id)}<small>${esc(label)}</small></button>`;
    }).join("");
    return `<article class="genrow desk ${on ? "on" : ""}">
      <button type="button" class="genhero" data-act="gid" data-arg="${g.id}">${portrait(d.art, "portrait")}</button>
      <div class="genbody">
      <p><b>${esc(d.name)}</b> Lv.${g.level}${g.id === state.mainGeneral ? " ★" : ""} · ${esc(d.troop)} · ${esc(status)} · 经验 ${Math.floor(g.xp)}/${xpCap}</p>
      <div class="seals"><i>统<b>${g.lead}</b></i><i>勇<b>${g.courage}</b></i><i>智<b>${g.intel}</b></i></div>
      <div class="slotrow">${slots}</div>
      <div class="xp"><i style="width:${pct}%"></i></div>
      <div class="genact">
        <button type="button" class="btn" data-act="train" data-arg="${g.id}" data-arg2="short">20 分</button>
        <button type="button" class="btn ghost" data-act="train" data-arg="${g.id}" data-arg2="long">24 时</button>
        <button type="button" class="btn rush" data-act="rush" data-arg="${g.id}">突飞猛进${rushLeft ? ` ${rushLeft}分` : ""}</button>
        ${g.train ? `<button type="button" class="btn ghost" data-act="stop-train" data-arg="${g.id}">中止</button>` : ""}
        <button type="button" class="btn ghost" data-act="tab" data-arg="grow">洗属性</button>
        <button type="button" class="btn ghost" data-act="open" data-arg="enhance">强化</button>
      </div>
      </div>
    </article>`;
  }).join("");
  const drill = state.buildings.drill || 1;
  return `<div class="genlist">${rows}</div>
    <p class="muted">20 分免费，按 100% 记经验。24 时花费 5 金，按 150%。突飞猛进看校场：经验 ${rushXp(drill, state.buildings.drill2 || 0)}，军功 ${rushCost(drill)}。等级不能超过主城。</p>`;
}

function renderEquip(state, g, d) {
  const gear = gearOf(state, g);
  const slots = SLOTS.map((s) => {
    const uid = g.equip[s.id];
    const item = itemOf(state, uid);
    const name = item ? ITEM[item.tpl].name : "空";
    return `<button type="button" class="card ${uid ? "" : ""}" data-act="unequip" data-arg="${g.id}" data-arg2="${s.id}">${gearMark(s.id)}<span>${esc(s.name)}<br>${esc(name)}</span></button>`;
  }).join("");
  const bag = state.bag.map((uid) => {
    const item = itemOf(state, uid);
    const tpl = ITEM[item.tpl];
    return `<button type="button" class="btn ghost" data-act="equip" data-arg="${g.id}" data-arg2="${uid}">${esc(tpl.name)}</button>`;
  }).join(" ") || "空";
  return `<div class="formdesk">
    <div>${portrait(d.art)}<p><b>${esc(d.name)}</b><br>统 ${g.lead + gear.ench.lead}　勇 ${g.courage + gear.ench.courage}　智 ${g.intel + gear.ench.intel}</p></div>
    <div class="slotgrid">${slots}</div>
    <div><p>行囊</p><div class="rowline">${bag}</div>
      <p>${g.level >= 51 ? `<button class="btn" data-act="rebirth" data-arg="${g.id}">转生</button>` : `<span class="muted">51 级可转生。点已装备的格子可卸下。</span>`}</p></div>
  </div>`;
}

function renderRecruit(state) {
  const owned = new Set(state.generals.map((g) => g.id));
  const cards = GENERALS.filter((g) => !g.foe).map((g) => {
    const have = owned.has(g.id);
    return `<article class="card ${have ? "on" : ""}"><span><b>${esc(g.name)}</b><br>${esc(g.troop)} · ${esc(SKILLS[g.skill].name)}</span><span>${have ? "在营" : "征战招降"}</span></article>`;
  }).join("");
  return `<p class="muted">武将在征战里击败后归入帐下，不另收银币。</p><div class="shop">${cards}</div><button type="button" class="btn" data-act="screen" data-arg="campaign">前往征战</button>`;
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
  return `<p>${esc(d.name)} 的培养。稳固花费 4×主城等级的军功，加强 2 金，至尊 20 金。</p>${rows}
    <p class="muted">统管普通攻防，勇管战法攻防，智管计策、火计命中与治疗。</p>`;
}

function renderFormation(state, view) {
  const id = state.formation.id;
  const level = state.forms[id] || 0;
  const cap = deployCap(level, state.res.prestige);
  const g = currentGeneral(state, view);
  const d = GENERAL[g.id];
  const list = state.generals.map((one) => {
    const def = GENERAL[one.id];
    return `<button type="button" class="card ${one.id === g.id ? "on" : ""}" data-act="gid" data-arg="${one.id}"><span>${esc(def.name)}</span><span>Lv.${one.level}</span></button>`;
  }).join("");
  const cells = [7, 4, 1, 8, 5, 2, 9, 6, 3].map((pos) => {
    const gid = state.formation.slots[pos] || state.formation.slots[String(pos)];
    const name = gid ? GENERAL[gid].name : "空";
    const face = gid ? portrait(GENERAL[gid].art, "portrait tiny") : "";
    return `<button type="button" data-act="slot" data-arg="${pos}">${face}${esc(name)}<em>${pos}</em></button>`;
  }).join("");
  const form = FORMATIONS.find((f) => f.id === id);
  const forms = FORMATIONS.map((f) => {
    const lv = state.forms[f.id] || 0;
    return `<button type="button" class="btn ${f.id === id ? "" : "ghost"}" data-act="form" data-arg="${f.id}">${esc(f.name)} ${lv ? lv + "级" : ""}</button>`;
  }).join("");
  return `<div class="formdesk">
    <div><h3>武将列表</h3>${list}<p class="muted">先点将领，再点格子。可上阵 ${cap} 人。</p></div>
    <div><div class="formgrid">${cells}</div><div class="rowline" style="margin-top:8px">${state.generals.map((one) => `<button type="button" class="btn ghost" data-act="bench" data-arg="${one.id}">${esc(GENERAL[one.id].name)}</button>`).join("")}</div></div>
    <div>
      ${portrait(d.art, "portrait sm")}
      <p><b>${esc(d.name)}</b> ${g.level} 级<br>兵力 ${g.troops}/${maxTroops(state, g)}<br>统 ${g.lead} 勇 ${g.courage} 智 ${g.intel}<br>${esc(d.troop)} · ${esc(SKILLS[d.skill].name)}</p>
      <p><b>${esc(form.name)} ${level ? level + "级" : "未研习"}</b><br>${esc(form.desc)}</p>
      <p class="muted">${state.formation.armed ? "已是默认阵" : "改动后需设为默认"}。右列是前排。</p>
      <div class="rowline">${forms}</div>
      <div class="rowline">
        <button type="button" class="btn" data-act="arm">设为默认</button>
        <button type="button" class="btn ghost" data-act="research-form" data-arg="${id}">研习</button>
      </div>
    </div>
  </div>`;
}

function renderBuild(state, id) {
  const view = buildingView(state, id);
  const def = view.def;
  if (!def) return "没有这座建筑";
  const extra = specialBuilding(state, id);
  return `<p>${esc(def.blurb)}</p>
    <p>当前 ${view.level} 级。升至 ${view.level + 1} 级需要银 ${view.cost.silver}（现有 ${formatNum(state.res.silver)}）、粮 ${view.cost.food}，游戏内 ${view.minutes} 分，现实约 ${view.minutes} 秒。${view.block ? `<span class="bad">${esc(view.block)}</span>` : ""}</p>
    <button type="button" class="btn" data-act="upgrade" data-arg="${id}" ${view.can ? "" : "disabled"}>${view.can ? (view.level ? "升级" : "建造") : esc(view.block || "不能升级")}</button>
    ${extra}`;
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
  if (!ready) return `<p class="muted">主城 30 级，且商店或市场达到 21 级后，可委派马商、披风商。档位越高，高品质越多。</p>`;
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
    const rank = rankOf(state.res.prestige);
    return `${meter("军令", state.res.orders, pub.orderCap)}
      <p class="muted">下一点军令约 ${pub.orderIn} 分。免费征战 ${pub.freeCampaign}。今日征收还剩 ${preview.left}/${preview.limit}。</p>
      <p>普通征收约 <b>${preview.silver}</b> 银。强征收约 <b>${preview.forced}</b> 银，民忠 -5，花 2 金。出 10 金的概率 ${Math.round(preview.goldChance * 100)}%。</p>
      <div class="rowline"><button class="btn" data-act="do-levy">征收</button><button class="btn ghost" data-act="do-force">强征</button>
      <button class="btn ghost" data-act="open" data-arg="office">升官 · ${esc(rank.name)}</button></div>`;
  }
  if (id === "granary") return meter("粮食", state.res.food, foodCap(state.buildings.main, state.buildings.granary || 0));
  if (id === "vault") return meter("银币", state.res.silver, silverCap(state.buildings.main, state.buildings.vault || 0));
  if (id === "drill" || id === "drill2") {
    const xp = rushXp(state.buildings.drill || 1, state.buildings.drill2 || 0);
    return `<p>此刻突飞经验 ${xp}，军功 ${rushCost(state.buildings.drill || 1)}。训练每分 ${Math.round(9 * (1 + Math.max(0, (state.buildings.drill || 1) - 1) * 0.08))} 起。</p>
      <button class="btn" data-act="open" data-arg="drill">进入校场</button>`;
  }
  if (id === "shop") return `<div class="rowline"><button class="btn" data-act="open" data-arg="shop">购买</button><button class="btn ghost" data-act="open" data-arg="enhance">强化</button></div>${delegateBox(state)}`;
  if (id === "market") return `<p>现价 ${pub.price.toFixed(2)}。交易量 ${marketVolume(state.buildings.market || 0, state.techs.huozhi || 0)}。</p><button class="btn" data-act="open" data-arg="market">进入市场</button>`;
  if (id === "barracks") return `<p class="muted">主城 16 级前战损自动补满。16 级起按剩余比例扣兵。义兵 = 兵营等级 × 200。</p><button class="btn" data-act="open" data-arg="barracks">补兵 / 义兵</button>`;
  if (id === "account") return `<p>账房使征收 ×${(1 + (state.buildings.account || 0) * 0.05).toFixed(2)}。下一级 ×${(1 + ((state.buildings.account || 0) + 1) * 0.05).toFixed(2)}。</p>`;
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
  if (id === "smith") return `<p>魔化需要铁匠铺 100 级，且魔力不低于 90%。当前魔力 ${Math.round(pub.magic * 100)}%，玉石 ${state.res.jade}。</p><button class="btn" data-act="open" data-arg="enhance">去强化</button>`;
  if (id === "shangshu" || id === "strategy") return `<button class="btn" data-act="open" data-arg="tech">打开${id === "strategy" ? "军机处" : "尚书台"}</button>`;
  if (String(id).startsWith("house")) {
    const sum = BUILDINGS.filter((b) => b.house).reduce((n, b) => n + (state.buildings[b.id] || 0), 0);
    return `<p>民居等级和 ${sum}。征收基础里，每 1 级民居 +48 银。</p>`;
  }
  return "";
}

function renderBuildingList(state) {
  return BUILDINGS.map((b) => {
    const level = state.buildings[b.id] || 0;
    const locked = state.buildings.main < (b.unlock || 0) && !level;
    if (b.house && locked) return "";
    return `<button type="button" class="card" data-act="build" data-arg="${b.id}"><span>${esc(b.name)}</span><span>${locked ? `${b.unlock}级解锁` : level + "级"}</span></button>`;
  }).join("");
}

function renderTech(state) {
  const groups = [
    ["内政 · 尚书台", (t) => t.group === "civ"],
    ["军事 · 军机处", (t) => t.group === "mil"],
  ];
  const techs = groups.map(([title, pred]) => `<h3>${title}</h3>` + (awaitTechList()).filter(pred).map((t) => {
    const lv = state.techs[t.id] || 0;
    return `<button type="button" class="card" data-act="research" data-arg="${t.id}"><span>${esc(t.name)} ${lv}级</span><span class="muted">每级 ${t.unit} +${t.per}</span></button>`;
  }).join("")).join("");
  const forms = FORMATIONS.map((f) => `<button type="button" class="card" data-act="research-form" data-arg="${f.id}"><span>${esc(f.name)} ${state.forms[f.id] || 0}级</span><span class="muted">${esc(f.desc)}</span></button>`).join("");
  return `${techs}<h3>阵法</h3>${forms}<p class="muted">科技和阵法占用 3 个建筑队列。军事科技不能超过军机处，内政不能超过尚书台。</p>`;
}

function awaitTechList() {
  return [
    { id: "nongzheng", name: "农政", group: "civ", per: 4, unit: "%农田" },
    { id: "huozhi", name: "货殖", group: "civ", per: 5, unit: "%交易量" },
    { id: "zhengshou", name: "征收术", group: "civ", per: 3, unit: "%征收" },
    { id: "guanzhen", name: "官箴", group: "civ", per: 2, unit: "%威望" },
    { id: "bingqi", name: "兵器", group: "mil", per: 10, unit: "普通攻击" },
    { id: "kaijia", name: "铠甲", group: "mil", per: 7, unit: "普通防御" },
    { id: "chongfeng", name: "冲锋", group: "mil", per: 25, unit: "战法攻击" },
    { id: "liedui", name: "列队", group: "mil", per: 18, unit: "战法防御" },
    { id: "gongcheng", name: "工程", group: "mil", per: 12, unit: "计策攻击" },
    { id: "zhencha", name: "侦查", group: "mil", per: 8, unit: "计策防御" },
    { id: "jiazhou", name: "将领甲胄", group: "mil", per: 10, unit: "带兵" },
    { id: "junqi", name: "军旗", group: "mil", per: 20, unit: "带兵" },
    { id: "xiwen", name: "战争檄文", group: "mil", per: 1, unit: "%军功" },
  ];
}

function renderQuest(state) {
  const cur = currentQuest(state);
  const main = cur ? `<article><b>${esc(cur.title)}</b><br>${esc(cur.hint || "")}<br>${state.quest.ready ? `<button class="btn" data-act="claim-main">交付</button>` : `<span class="muted">进行中</span>`}</article>` : `<p>主线已完。</p>`;
  const dailies = (state.daily.tasks || []).map((t) => {
    const prog = state.daily.progress[t.type] || 0;
    const claimed = state.daily.claimed[t.id];
    const ready = prog >= t.need && !claimed;
    return `<article>${"★".repeat(t.stars)} ${esc(t.name)} ${Math.min(prog, t.need)}/${t.need} · 军功 ${t.merit}${t.book ? " · 兵书" : ""}<br>
      ${claimed ? "已领" : ready ? `<button class="btn" data-act="claim-daily" data-arg="${t.id}">领取</button>` : `<span class="muted">进行中</span>`}</article>`;
  }).join("");
  const done = MAIN_QUESTS.slice(0, state.quest.index).map((q) => `<div class="muted">已完成 ${esc(q.title)}</div>`).join("");
  return `<h3>主线</h3>${main}${done}<h3>每日</h3><div class="shop">${dailies}</div><button class="btn" data-act="open" data-arg="welfare">签到与功名</button>`;
}

function renderWelfare(state) {
  const signed = state.sign?.lastDay === state.dayKey;
  const streak = state.sign?.streak || 0;
  const next = SIGN_REWARDS[signed ? streak % SIGN_REWARDS.length : (streak % SIGN_REWARDS.length)];
  const rewardText = (r) => [r.silver && `银${r.silver}`, r.food && `粮${r.food}`, r.merit && `军功${r.merit}`, r.gold && `金${r.gold}`].filter(Boolean).join(" ");
  const online = ONLINE_TIERS.map((t) => {
    const got = state.online?.claimed?.[t.id];
    const sec = Math.floor(state.online?.sec || 0);
    const ready = sec >= t.sec && !got;
    const pct = Math.min(100, Math.round((sec / t.sec) * 100));
    return `<article class="otile" style="--p:${pct}"><span class="ring"></span><div><b>${esc(t.name)}</b><br>${Math.min(sec, t.sec)}/${t.sec} 秒 · ${rewardText(t.reward)}<br>
      ${got ? "已领" : ready ? `<button class="btn" data-act="claim-online" data-arg="${t.id}">领取</button>` : `<span class="muted">未到</span>`}</div></article>`;
  }).join("");
  const deeds = ACHIEVEMENTS.map((a) => {
    const got = state.achievements?.[a.id];
    const ready = a.test(state) && !got;
    return `<article class="deed ${got ? "got" : ""}"><b>${esc(a.name)}</b><span>${esc(a.blurb)}</span>${got ? "<em>印</em>" : ready ? `<button class="btn" data-act="claim-deed" data-arg="${a.id}">领取</button>` : `<span class="muted">未达成</span>`}</article>`;
  }).join("");
  const stamped = signed ? ((streak - 1) % 7) + 1 : (streak % 7);
  const days = SIGN_REWARDS.map((reward, index) => {
    const stateClass = index < stamped ? "stamped" : index === stamped && !signed ? "today" : "";
    const act = stateClass === "today" ? `data-act="sign"` : "";
    return `<button type="button" class="daycard ${stateClass}" ${act}><b>第${index + 1}日</b><span>${rewardText(reward)}</span>${index < stamped ? `<em>印</em>` : ""}</button>`;
  }).join("");
  const loyalty = state.res.loyalty;
  return `<div class="dlg">
    <img class="dlg-art" src="assets/portraits/portrait-lord.webp" alt="" loading="lazy" />
    <div>
    <h3>签到</h3>
    <p>连续 ${streak} 日。${signed ? "今日已签。" : `今日可领 ${rewardText(next)}。`}</p>
    <div class="dayrow">${days}</div>
    <p>民忠 ${loyalty}</p><div class="loyalty"><i style="width:${loyalty}%"></i></div>
    <h3>功名</h3><div class="deeds">${deeds}</div>
    <h3>在线</h3><div class="otiles">${online}</div>
    <div class="rowline">
      <button class="btn ghost" data-act="open" data-arg="office">官职俸禄</button>
      <button class="btn ghost" data-act="open" data-arg="market">粮商</button>
      <button class="btn ghost" data-act="levy-open">征收</button>
    </div>
    </div>
  </div>`;
}

function renderShop(state, view) {
  const featured = featuredNow(state);
  const list = ITEMS.filter((it) => it.shop || it.id === featured.id);
  const pick = list.find((it) => it.id === view.shopId) || list[0];
  const rows = list.map((it) => `<button type="button" class="card ${it.id === pick.id ? "on" : ""}" data-act="shop-pick" data-arg="${it.id}"><span class="q-${it.quality}">${esc(it.name)}</span><span>${it.id === featured.id && !it.shop ? "特选" : esc(QUALITY[it.quality].name)}</span></button>`).join("");
  const slot = SLOTS.find((s) => s.id === pick.slot);
  return `<div class="formdesk">
    <div class="shoplist">${rows}</div>
    <div class="shopdetail">
      ${gearMark(pick.slot)}
      <p><b class="q-${pick.quality}">${esc(pick.name)}</b><br>品质 ${esc(QUALITY[pick.quality].name)}<br>部位 ${esc(slot.name)}<br>${esc(slot.stat)} +${itemPower(pick.base, QUALITY[pick.quality].mul, 0)}<br>购买价格 ${pick.price} 银币</p>
      <button class="btn" data-act="buy" data-arg="${pick.id}">购买</button>
      <p class="muted">仓库 ${state.bag.length} 件。白装常驻，每日另有一件特选。主城 10 级及以下，强化必成。</p>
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
      <p>威力 ${itemPower(tpl.base, QUALITY[tpl.quality].mul, item.enhance)}，下一级 ${itemPower(tpl.base, QUALITY[tpl.quality].mul, item.enhance + 1)}</p>
      <p>成功率 ${Math.round(rate * 100)}% · 花费银 ${cost}</p>
      ${spark(Array.from({ length: 17 }, (_, i) => magicRate(state.abs + i * 20, state.magicBoostUntil)))}
      <p>魔化 统${item.ench.lead} 勇${item.ench.courage} 智${item.ench.intel} · 玉石 ${state.res.jade}</p>
      <div class="rowline">
        <button class="btn" data-act="enhance" data-arg="${item.uid}">强化</button>
        <button class="btn ghost" data-act="magic" ${(state.buildings.smith || 0) >= 100 ? "" : "disabled"} title="铁匠铺 100 级">推高魔力 2 金</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="1" ${(state.buildings.smith || 0) >= 100 ? "" : "disabled"} title="铁匠铺 100 级">魔化 1</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="3" ${(state.buildings.smith || 0) >= 100 ? "" : "disabled"}>魔化 3</button>
        <button class="btn ghost" data-act="enchant" data-arg="${item.uid}" data-arg2="6" ${(state.buildings.smith || 0) >= 100 ? "" : "disabled"}>魔化 6</button>
        <p class="muted">铁匠铺 ${state.buildings.smith || 0}/100。未满 100 级时，魔化和推高魔力不可用。</p>
        ${state.bag.includes(item.uid) ? `<button class="btn ghost" data-act="sell" data-arg="${item.uid}">出售</button>` : ""}
      </div>`;
  }
  return `<div class="grid2"><div>${list}</div><div>${detail}</div></div>`;
}

function renderRoster(state) {
  return state.generals.map((g) => {
    const d = GENERAL[g.id];
    return `<button type="button" class="card" data-act="open-general" data-arg="${g.id}">${portrait(d.art, "")}<span><b>${esc(d.name)}</b> Lv.${g.level}${g.reborn ? ` · 转${g.reborn}` : ""}<br>${esc(d.troop)} · 兵力 ${g.troops}/${maxTroops(state, g)}<br>统${g.lead} 勇${g.courage} 智${g.intel}</span></button>`;
  }).join("") + `<p><button class="btn" data-act="open" data-arg="drill">前往校场布阵</button></p>`;
}

function renderMarket(state) {
  const curve = spark(Array.from({ length: 17 }, (_, i) => grainPrice(state.abs + i * 30)));
  if ((state.buildings.market || 0) < 1) return `<p class="bad">粮商未开。市场在主城 12 级解锁，当前主城 ${state.buildings.main} 级。粮价在 0.50 到 1.90 之间。</p>${curve}`;
  const price = grainPrice(state.abs);
  const vol = marketVolume(state.buildings.market, state.techs.huozhi || 0);
  const left = Math.max(0, vol - state.market.used);
  return `${curve}<p>现价 <b>${price.toFixed(2)}</b> 银 / 粮。今日剩余交易量 ${left} / ${vol}。黑市按现价两倍，不占交易量。</p>
    <div class="field"><input name="qty" type="number" min="1" value="100" /></div>
    <div class="rowline">
      <button class="btn" data-act="trade" data-arg="buy">买入</button>
      <button class="btn ghost" data-act="trade" data-arg="sell">卖出</button>
      <button class="btn ghost" data-act="trade" data-arg="black">黑市买</button>
    </div>`;
}

function renderBarracks(state) {
  const rows = state.generals.map((g) => {
    const max = maxTroops(state, g);
    const miss = Math.max(0, max - g.troops);
    const cost = state.buildings.main >= 16 ? refillFood(miss, state.buildings.main) : 0;
    return `<div class="rowline"><span>${esc(GENERAL[g.id].name)} ${g.troops}/${max}</span><button class="btn" data-act="refill" data-arg="${g.id}">补满${cost ? ` · 粮 ${cost}` : ""}</button></div>`;
  }).join("");
  const ready = Math.max(0, state.volunteerReady - state.abs);
  return `<p>义兵数量为兵营等级 × 200，冷却 30 分，每日 10 次。主城 16 级前战损会自动补满。今日 ${state.daily.volunteer || 0}/10。${ready ? `冷却 ${ready} 分` : ""}</p>
    <button class="btn" data-act="volunteer">募集义兵</button>${rows}`;
}

function renderCorps(state) {
  if (!state.corps) return `<p>以 150 军功创立军团「义从」。现有军功 ${formatNum(state.res.merit)}。团里会有同袍。军团战不耗军令。</p><button class="btn" data-act="found-corps" ${state.res.merit >= 150 ? "" : "disabled"}>${state.res.merit >= 150 ? "创立" : "军功不足 150"}</button>`;
  const c = state.corps;
  const mates = (c.members || []).map((m) => `<article>${esc(m.name)} · ${esc(m.role)} · 贡献 ${m.contrib || 0}</article>`).join("");
  return `<p>义从 ${c.level} 级 · 军徽 ${c.badge || 1} · 征收 ${c.tax} · 农事 ${c.farm} · 鼓舞 ${state.inspire || 0}/5</p>
    <div class="rowline">
      <button class="btn" data-act="corps-up">升级军团</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="tax">升级征收</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="farm">升级农事</button>
      <button class="btn ghost" data-act="harvest">收取军粮</button>
      <button class="btn" data-act="corps-war">军团战</button>
      <button class="btn ghost" data-act="inspire" data-arg="merit">军功鼓舞</button>
      <button class="btn ghost" data-act="inspire" data-arg="gold">金币鼓舞</button>
      <button class="btn ghost" data-act="badge">升级军徽</button>
    </div>
    <div class="shop">${mates}</div>`;
}

function renderSecretary(state) {
  const owned = new Set(state.generals.map((g) => g.id));
  const codex = GENERALS.filter((g) => !g.foe).map((g) => `<article>${owned.has(g.id) ? esc(g.name) : "???"} · ${owned.has(g.id) ? esc(g.troop) : "未相识"}<br><span class="muted">${owned.has(g.id) ? esc(SKILLS[g.skill].brief) : ""}</span></article>`).join("");
  const reports = state.reports.map((r, index) => `<article><b>${r.win ? "胜" : "负"} ${esc(r.title)}</b><br>${(r.lines || []).slice(-3).map(esc).join("<br>")}
    ${r.snapshot?.events?.length ? `<button class="btn ghost" data-act="replay" data-arg="${index}">回放</button>` : ""}</article>`).join("") || "<p>尚无战报</p>";
  return `<p>战斗 ${state.stats.battles} · 胜 ${state.stats.wins} · 征收 ${state.stats.levy} · 玉石 ${state.res.jade}</p>
    <h3>图鉴</h3><div class="shop">${codex}</div>
    <h3>战报</h3>${reports}
    <h3>存档</h3>
    <textarea name="savejson" rows="4" style="width:100%"></textarea>
    <div class="rowline"><button class="btn ghost" data-act="export">填入当前存档</button><button class="btn" data-act="import">导入</button><button class="btn ghost" data-act="reset">重开</button></div>`;
}

function renderCalendar(state) {
  const pub = publicView(state);
  const notes = ["春：军令上限 +1", "夏：征收 15 次", "秋：农田 +20%", "冬：农田停产，不可夺田矿与征服，训练 +15%"];
  return `<p>${esc(pub.clockText)} ${esc(pub.time)}</p><ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>
    <p class="muted">游戏里的 1 分钟等于现实 1 秒，离线也会结算。季节在每日卯时更换。卯时刷新征收、俸禄、日常、属臣上缴；子时刷新粮价交易量。</p>
    <p>下一官职：${pub.nextRank ? `${esc(pub.nextRank.name)}（威望 ${pub.nextRank.prestige}）` : "已至最高"}</p>`;
}

function renderChapter(state, view) {
  const faction = view.faction || "huangjin";
  const done = factionDone(state, faction);
  return `<p>${esc(FACTIONS.find((f) => f.id === faction).name)} ${done ? "已经扫平。" : "尚未扫平。"}</p>
    ${done && !state.claimedFaction[faction] ? `<button class="btn" data-act="claim-faction" data-arg="${faction}">领取 100% 奖励</button>` : ""}
    <p class="muted">灰旗是普通部队，金边是精英，红边是可招降的主将。问号是尚未开放的后续战役。</p>`;
}

function renderNode(state, id) {
  const node = NODES.find((n) => n.id === id);
  if (!node) return "没有这场战斗";
  const locked = node.req.some((r) => !state.cleared[r]);
  const lead = node.enemies?.[0];
  const who = lead ? GENERAL[lead.who] : null;
  const kind = node.kind === "leader" ? "主将" : node.kind === "elite" ? "精英" : "普通";
  const foes = (node.enemies || []).map((e) => `${GENERAL[e.who].name} Lv.${e.level}`).join("、");
  const elite = node.kind === "elite" ? `本轮还可打 ${Math.max(0, (node.eliteLimit || 3) - (state.eliteUses[node.id] || 0))} / ${node.eliteLimit || 3} 次。` : "";
  return `<div class="atk">
    ${who ? portrait(who.art) : ""}
    <div>
      <b>${esc(node.name)}</b> ${kind} Lv.${node.level}
      <p>${esc(who ? who.brief : "")}</p>
      <p>敌军：${esc(foes)}</p>
      <p class="muted">${elite}${locked ? "前路未清。" : "攻击获得军功。胜利消耗 1 个军令，35 级前战败返还。有免费征战时优先使用。"}</p>
      <div class="rowline">
        <button class="btn sword" data-act="fight" data-arg="${id}" ${locked ? "disabled" : ""}>攻击</button>
        <button class="btn ghost" data-act="open" data-arg="chapter">攻略</button>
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
  const cur = rankOf(state.res.prestige);
  const next = nextRank(state.res.prestige);
  const rows = RANKS.map((r) => `<div class="${r.id === cur.id ? "good" : "muted"}">${esc(r.name)} · 威望 ${r.prestige} · 俸禄 银${r.silver}${r.gold ? ` 金${r.gold}` : ""}${r.dmg ? ` · 伤害 +${Math.round(r.dmg * 100)}% / 减伤 ${Math.round((r.red || 0) * 100)}%` : ""}</div>`).join("");
  return `<p>当前威望 <b>${formatNum(state.res.prestige)}</b>，品级 <b>${esc(cur.name)}</b>（此品所需威望 ${cur.prestige}）。${next ? `下一级 ${esc(next.name)} 还差 ${next.prestige - state.res.prestige}。` : "已至品级顶点。"}</p>
    <p class="muted">大都督才有战斗加减成。威望超过 51 万后，每日卯时按档扣减。</p>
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
    gold: "金币。用于 24 时训练、强征、加强培养、推高魔力与部分委派。征收有小概率直接获得 10 金，铸币厂会提高这个概率。",
    silver: "银币。建设、买卖粮食、强化和委派的主要花费。银库决定上限。",
    orders: "军令。征战、夺田、夺矿和征服各消耗 1 个。每时辰回复 1 个，直到上限。上限为基础 8，再加主城等级与春季加成。升级主城立刻再得 1 个。每天辰时、午时、酉时各有一次免费征战。",
    food: "粮食。建设、补兵、织布都要用。农田按内置时辰产出，粮仓决定上限。",
    merit: "军功。突飞、科技、阵法和军团都消耗它。打赢征战和完成任务会得到军功，主公等级高出目标越多，同一股敌军给的军功越少。",
    fame: "威望。决定官职、俸禄、属臣数量，以及能多带的将领。投资城池、战胜和部分征收事件会增加威望。",
  };
  const live = pub ? `<p>此刻银 ${formatNum(state.res.silver)}/${formatNum(pub.silverCap)}，粮 ${formatNum(state.res.food)}/${formatNum(pub.foodCap)}，军令 ${state.res.orders}/${pub.orderCap}（约 ${pub.orderIn} 分后 +1）。民忠 ${state.res.loyalty}。魔力 ${Math.round(pub.magic * 100)}%。</p>` : "";
  return `<p>${text[id] || "征战、建设、训练与布阵构成这盘棋。"}</p>${live}`;
}

export function patch(root, state) {
  if (!state) return;
  const pub = publicView(state);
  const map = {
    gold: formatNum(state.res.gold),
    silver: formatNum(state.res.silver),
    orders: String(state.res.orders),
    food: formatNum(state.res.food),
    merit: formatNum(state.res.merit),
    prestige: formatNum(state.res.prestige),
    clock: pub.time,
    season: pub.clockText,
  };
  for (const job of state.queue) map[`job-${job.id}`] = String(Math.max(0, job.finish - state.abs));
  root.querySelectorAll("[data-live]").forEach((node) => {
    const value = map[node.dataset.live];
    if (value != null && node.textContent !== value) node.textContent = value;
  });
}

export function readField(root, name) {
  return root.querySelector(`[name="${name}"]`)?.value ?? "";
}
