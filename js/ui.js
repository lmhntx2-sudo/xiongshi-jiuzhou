import {
  AI_LORDS, BUILDINGS, CARAVAN_CITIES, CHAT_SEED, FACTIONS, FACTION_REWARDS, FORMATIONS, GENERAL, GENERALS, ITEM, ITEMS, MALL, NATIONS,
  LEVY_EVENTS, MAIN_QUESTS, MINES, NODES, NPC_FARMS, PLOTS, QUALITY, RANKS, REGIONS,
  SKILLS, SLOTS, TRAINERS, VASSALS, nextRank, portraitSrc, rankOf, rowOf,
} from "./data.js";
import {
  CD_CAP, clock, deployCap, enhanceCost, enhanceLabel, farmHour, foodCap, formatNum, grainPrice,
  itemPower, levyGoldChance, magicRate, marketVolume, orderCap, refillFood, rushCost,
  rushXp, silverCap, statCap, xpNeed,
} from "./formulas.js";
import { SECRETARY } from "./tuning.js";
import {
  buildingView, campaignBlock, currentQuest, factionDone, featuredNow, gearOf, itemOf, levyPreview,
  listLords, maxTroops, publicView, questCopy, reminders, winterReason,
} from "./state.js";
import { districtSvg, farmSvg, gearMark, keep, worldSvg } from "./iso.js";
import { ART } from "./artmeta.js";
import {
  BUILD_SPOT, FORM, HOUSE_SPOT, campDraw, flagDraw, foot, placed, stackDraw, stackKind,
} from "./sceneart.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function icon(kind) {
  const common = `viewBox="0 0 32 32"`;
  const paths = {
    gold: `<svg ${common}><circle cx="16" cy="16" r="13" fill="#8a5a12" stroke="#f3e0b0"/><circle cx="16" cy="16" r="8" fill="#e6c15a"/></svg>`,
    silver: `<svg ${common}><circle cx="16" cy="16" r="13" fill="#4e555c" stroke="#f3e0b0"/><circle cx="16" cy="16" r="8" fill="#d5dde4"/></svg>`,
    order: `<svg ${common}><rect x="7" y="5" width="18" height="22" rx="2" fill="#6a3b22" stroke="#f3e0b0"/><path d="M11 11h10M11 16h10M11 21h7" stroke="#f3e0b0"/></svg>`,
    food: `<svg ${common}><path d="M16 27c-6-4-8-9-8-13 4 1 7 0 8-4 1 4 4 5 8 4 0 4-2 9-8 13z" fill="#c4a24a" stroke="#f3e0b0"/></svg>`,
    merit: `<svg ${common}><circle cx="16" cy="16" r="12" fill="#7a221c" stroke="#f3e0b0"/><path d="M16 8l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z" fill="#f3e0b0"/></svg>`,
    fame: `<svg ${common}><path d="M8 20l8-12 8 12" fill="#8a6a32" stroke="#f3e0b0"/><rect x="7" y="20" width="18" height="5" fill="#5c4120" stroke="#f3e0b0"/></svg>`,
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
    ${renderConfirm(view)}
    ${view.toast ? (view.toastAct
      ? `<button type="button" class="toast toastbtn" data-act="${esc(view.toastAct)}">${esc(view.toast)}</button>`
      : `<div class="toast">${esc(view.toast)}</div>`) : ""}
  </div>`;
}

function renderTitle(state, view) {
  const picked = view.pick || "zhaolin";
  const hero = GENERAL[picked];
  const seal = `<div class="game-name"><h1>雄狮九州</h1>${view.preview ? '<span>试玩</span>' : ""}</div>`;
  const resume = state ? `<button class="metal-ok" data-act="continue">继续 · ${esc(state.lord)}</button>` : "";
  const notice = view.resetNotice ? `<p class="save-note">${esc(view.resetNotice)}</p>` : "";
  if (view.preview && !view.creating) {
    const fronts = FACTIONS.filter(f => f.needNation).map(f => {
      const stages = NODES.filter(n => n.faction === f.id);
      const won = stages.filter(n => view.trialSave?.cleared[n.id]).length;
      const guide = f.id === "gongsun" ? "破骑阵 · 取霜蹄" : "破医阵 · 取兔褐";
      return `<button class="front-gate ${f.id}" data-act="trial" data-arg="${f.id}">
        <span class="gate-rank">${f.region}　·　${won ? won + " / " + stages.length : "十九关"}</span>
        <strong>${f.name}</strong><span class="gate-hint">${guide}</span>
        <span class="march">${won === stages.length ? "回营" : won ? "续战" : "出征"}<i></i></span>
      </button>`;
    }).join("");
    return `<div class="board titleboard gates">
      ${portrait("gongsunzan", "gate-hero left")}${portrait("jiaxu", "gate-hero right")}
      <div class="horizon"></div>${seal}
      <div class="front-pair">${fronts}</div>
      <div class="gate-foot">
        <p>${view.trialSave ? "战役进度已保存" : "赵衡、张禾已整军"}　·　两路共用战役存档</p>
        <button class="metal-ok" data-act="new-lord">从平原开局</button> ${resume}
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
      <p class="hero-stats"><b>${hero.name}</b>　统 ${hero.lead}　勇 ${hero.courage}　智 ${hero.intel}　·　${hero.brief}</p>
      <div class="create-actions">
        ${view.preview ? '<button type="button" class="metal-ok" data-act="title">选择战役</button>' : ""}
        ${resume}
        <button type="button" class="metal-ok begin" data-act="begin">开局</button>
      </div>
    </section>${notice}
  </div>`;
}

function mark(kind) {
  const svg = {
    coin: `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.2" fill="#e2b34a" stroke="#7a4e12"/><circle cx="8" cy="8" r="3.2" fill="none" stroke="#8a5a18"/></svg>`,
    ingot: `<svg viewBox="0 0 16 16"><path d="M3 11 L5 6 H11 L13 11 Z" fill="#e6c15a" stroke="#7a5010"/></svg>`,
    gift: `<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="6" fill="#a33a32" stroke="#f0d2a0"/><path d="M8 7 V13 M3 9 H13 M6 7 C6 4 8 4 8 6 C8 4 10 4 10 7" fill="none" stroke="#f0d2a0"/></svg>`,
    sack: `<svg viewBox="0 0 16 16"><path d="M6 3 H10 L11 6 C13 8 13 13 8 13 C3 13 3 8 5 6 Z" fill="#d9d0c0" stroke="#6a5a40"/></svg>`,
    troop: `<svg viewBox="0 0 16 16"><circle cx="8" cy="4" r="2" fill="#9ec4e8"/><path d="M5 14 L6 7 H10 L11 14" fill="#2a4a88"/><path d="M11 5 H14 V8" stroke="#c4473a" stroke-width="1.4"/></svg>`,
    star: `<svg viewBox="0 0 16 16"><path d="M8 2 L9.6 6.2 H14 L10.5 8.7 L11.8 13 L8 10.4 L4.2 13 L5.5 8.7 L2 6.2 H6.4 Z" fill="#d7c07a" stroke="#6a5018"/></svg>`,
    pagoda: `<svg viewBox="0 0 16 16"><path d="M8 1 L12 5 H4 Z M3 7 H13 L12 9 H4 Z M4 10 H12 L11 13 H5 Z" fill="#6a8eb8" stroke="#d8e4f0"/></svg>`,
    globe: `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#2a4a38" stroke="#c8b888"/><path d="M2 8 H14 M8 2 C6 5 6 11 8 14 C10 11 10 5 8 2" fill="none" stroke="#8fbf9a"/></svg>`,
    jar: `<svg viewBox="0 0 16 16"><path d="M6 2 H10 V4 C12 5 13 8 12 13 H4 C3 8 4 5 6 4 Z" fill="#6a4030" stroke="#e0c8a0"/></svg>`,
    book: `<svg viewBox="0 0 16 16"><path d="M3 3 H8 V13 H3 Z M8 3 H13 V13 H8 Z" fill="#c8b070" stroke="#5a4018"/><path d="M8 3 V13" stroke="#5a4018"/></svg>`,
  };
  return `<i class="mark">${svg[kind] || ""}</i>`;
}

function formatCd(mins) {
  const left = Math.max(0, Math.floor(mins || 0));
  if (!left) return "0";
  const h = Math.floor(left / 60);
  const m = left % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}` : `${m}分`;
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

function renderChrome(state, view, pub) {
  if (view.screen === "battle") return "";
  const cap = pub.orderCap || 8;
  const troops = state.generals.reduce((sum, g) => sum + (g.troops || 0), 0);
  const region = REGIONS.find((r) => r.id === state.region)?.name || "平原";
  const speech = questCopy(state);
  const plaque = speech.title;
  const advice = speech.line;
  const general = GENERAL[state.mainGeneral] || GENERAL.zhaolin;
  const tools = view.tools ? `<div class="toolpop">
      <button type="button" data-act="screen" data-arg="farm">农田</button>
      <button type="button" data-act="screen" data-arg="world" data-arg2="region">地区</button>
      <button type="button" data-act="open" data-arg="tech">台阁</button>
      <button type="button" data-act="open" data-arg="enhance">强化</button>
      <button type="button" data-act="open" data-arg="secretary">秘书</button>
      <button type="button" data-act="open" data-arg="corps">军团</button>
    </div>` : "";
  const advisor = view.screen === "city" && !view.hideAdvisor && !view.modal && !view.tools ? `<div class="advisor">
      <div class="advisor-ring">${portrait("lord", "portrait")}</div>
      <div class="advisor-plaque"><p>${esc(advice)}</p></div>
      <button type="button" class="plate-next" data-act="open" data-arg="quest">${state.quest.ready ? "交付" : "下一步"}</button>
      <button type="button" class="plate-skip" data-act="skip-advisor" title="跳过"></button>
    </div>` : "";
  return `<header class="ironhud">
      <button type="button" class="thumb" data-act="build" data-arg="main"><img src="${ART}/city/bld_zhucheng.webp" alt=""></button>
      <div class="lordline">
        <b>${esc(state.lord)}</b><span>${state.buildings.main}</span>
        <button type="button" class="clockchip" data-act="open" data-arg="calendar">${esc(pub.seasonName)} 第${pub.dayNo}日<br>${live("clock", pub.time)}</button>
      </div>
      <div class="hudcol">
      <div class="strips">
        <button type="button" class="iron gold" data-act="help" data-arg="gold">${mark("coin")}<b data-live="gold">${formatNum(state.res.gold)}</b></button>
        <button type="button" class="iron" data-act="help" data-arg="silver">${mark("ingot")}<b data-live="silver">${formatNum(state.res.silver)}</b></button>
        <button type="button" class="iron signet" data-act="open" data-arg="aide">${mark("gift")}<b>秘书</b></button>
        <button type="button" class="iron" data-act="help" data-arg="orders">军令 ${live("orders", state.res.orders)}/${cap}</button>
        <button type="button" class="iron" data-act="screen" data-arg="world" data-arg2="mall">${mark("pagoda")}商铺</button>
        <button type="button" class="iron" data-act="help" data-arg="food">${mark("sack")}<b data-live="food">${formatNum(state.res.food)}</b>/${formatNum(pub.foodCap)}</button>
        <button type="button" class="iron" data-act="open" data-arg="roster">${mark("troop")}<b>${troops}</b></button>
        <button type="button" class="iron star" data-act="help" data-arg="merit">${mark("star")}<b data-live="merit">${formatNum(state.res.merit)}</b></button>
        ${state.buildings.main >= 20 ? `<button type="button" class="iron star" data-act="open" data-arg="office">${mark("fame")}<b data-live="prestige">${formatNum(state.res.prestige)}</b></button>` : ""}
      </div>
      ${cdBars(state)}
      </div>
    </header>
    ${view.preview
      ? '<button type="button" class="return-title" data-act="title">返回标题</button>'
      : '<button type="button" class="stage-x" data-act="stage-x" aria-label="关闭">×</button>'}
    <footer class="ironfoot">
      <div class="chatbar">
        <button type="button" data-act="tools" aria-label="展开">⌃</button>
        <input name="chat" type="text" maxlength="40" placeholder="" />
        <button type="button" data-act="say" aria-label="发送">✓</button>
        <button type="button" data-act="screen" data-arg="world" data-arg2="chat">C</button>
        ${tools}
      </div>
      <button type="button" class="questplaque ${state.quest.ready ? "ready" : ""}" data-act="open" data-arg="quest">${state.quest.ready ? "<em>可交付</em>" : ""}${esc(state.quest.ready ? (currentQuest(state)?.title || plaque) : plaque)}</button>
      <div class="corner">
        <button type="button" class="util" data-act="open" data-arg="shop" title="市肆">${mark("jar")}</button>
        <button type="button" class="util" data-act="open" data-arg="quest" title="任务">${mark("book")}</button>
        <button type="button" class="util bust" data-act="open" data-arg="drill" title="部队">${portrait(general.art, "portrait")}</button>
        <button type="button" class="util" data-act="screen" data-arg="campaign" title="征战">${mark("troop")}</button>
        <button type="button" class="util" data-act="screen" data-arg="world" data-arg2="war" title="世界">${mark("globe")}</button>
        <button type="button" class="minimap" data-act="screen" data-arg="city" title="${esc(region)}"><span>${esc(region)}</span></button>
      </div>
    </footer>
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

function renderCity(state) {
  const spots = [];
  for (const [id, spec] of Object.entries(BUILD_SPOT)) {
    const level = state.buildings[id] || 0;
    if (level <= 0) continue;
    const def = BUILDINGS.find((b) => b.id === id);
    spots.push({ id, name: def?.name || id, level, file: spec[0], i: spec[1], j: spec[2], fp: spec[3] });
  }
  for (const [id, i, j] of HOUSE_SPOT) {
    const level = state.buildings[id] || 0;
    if (level <= 0) continue;
    spots.push({ id, name: "闾舍", level, file: level >= 8 ? "city/bld_minju_lv2.webp" : "city/bld_minju.webp", i, j, fp: 1 });
  }
  const locks = [];
  const consider = (id, i, j, fp) => {
    const level = state.buildings[id] || 0;
    if (level > 0) return;
    const def = BUILDINGS.find((b) => b.id === id);
    if (!def) return;
    if (def.house && (def.unlock || 0) > state.buildings.main + 40) return;
    const f = fp === 2 ? foot(i + 0.5, j + 0.5) : foot(i, j);
    const text = (def.unlock || 0) > state.buildings.main ? `${def.name} ${def.unlock}` : def.name;
    locks.push(`<button type="button" class="slotlock" style="left:${f.x}px;top:${f.y}px;z-index:3" data-act="build" data-arg="${id}">${esc(text)}</button>`);
  };
  for (const [id, spec] of Object.entries(BUILD_SPOT)) consider(id, spec[1], spec[2], spec[3]);
  for (const [id, i, j] of HOUSE_SPOT) consider(id, i, j, 1);
  const buttons = spots.map((s) => {
    const p = placed(s.file, s.i, s.j, s.fp);
    return `<button type="button" class="plotbtn" style="left:${p.left}px;top:${p.top}px;width:${p.w}px;height:${p.h}px;z-index:${p.z}" data-act="build" data-arg="${s.id}" title="${esc(s.name)} ${s.level}级"><img src="${p.src}" alt=""><span class="lvtag">${s.level}级</span></button>`;
  }).join("");
  const rems = reminders(state).map((r) => `<button type="button" data-act="${r.act}">${esc(r.text)}</button>`).join("");
  return `<div class="canvas flash">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="575" style="width:1000px;height:575px">
      <img class="city-base" src="${ART}/city-base.webp" alt="" width="1000" height="575" decoding="sync" fetchpriority="high">
      ${locks.join("")}
      ${buttons}
    </div></div>
    <div class="canvas-ui"><aside class="reminders">${rems}</aside></div></div>`;
}

// A continuous march across three rows on the two nineteen-stage fronts.
function frontSpot(i) {
  if (i < 6) return [85 + 166 * i, 154 + [8, -10, 6, 0, -12, 10][i]];
  if (i < 13) return [915 - 138 * (i - 6), 280 + [0, 11, -7, 8, -7, 10, -3][i - 6]];
  return [85 + 166 * (i - 13), 405 + [-3, 8, -8, 6, -2, 7][i - 13]];
}

function renderCampaign(state, view) {
  const faction = view.faction || "huangjin";
  const tabs = FACTIONS.map(f => {
    const all = NODES.filter(n => n.faction === f.id && n.kind !== "locked");
    const got = all.filter(n => state.cleared[n.id]).length;
    const selected = f.id === faction;
    return `<button type="button" class="btn ${selected ? "" : "ghost"}" aria-pressed="${selected}" data-act="faction" data-arg="${f.id}">${esc(f.name)} ${got}/${all.length}</button>`;
  }).join("");
  const done = factionDone(state, faction);
  const claimed = state.claimedFaction[faction];
  const front = FACTIONS.find(f => f.id === faction)?.needNation;
  const nationLock = front && !state.nation;
  const nodes = NODES.filter(n => n.faction === faction);
  const next = nodes.find(n => n.kind !== "locked" && !state.cleared[n.id]);
  const points = nodes.map((n, i) => front ? frontSpot(i) : [n.x * 10, n.y * 5.62]);
  const road = front ? `<svg class="march-road" viewBox="0 0 1000 562" aria-hidden="true">
    <polyline points="${points.join(" ")}"/><polyline points="${points.join(" ")}"/>
  </svg>` : "";
  const camps = nodes.map((n, index) => {
    const c = campDraw(n.kind, index);
    const [x, y] = points[index];
    const locked = nationLock || n.kind === "locked" || n.req.some(id => !state.cleared[id]);
    const doneNode = Boolean(state.cleared[n.id]);
    const current = n === next && !locked;
    const label = n.kind === "locked" ? "???" : `${n.name}${doneNode ? " ✓" : ""}${n.level ? " " + n.level + "级" : ""}`;
    const tag = front ? `<em>${doneNode ? "✓" : index + 1}</em>${esc(n.name)}` : esc(label);
    return `<button type="button" class="campbtn ${doneNode ? "done" : ""} ${locked ? "locked" : ""} ${current ? "current" : ""}"
      style="left:${x - c.ax}px;top:${y - c.ay}px;width:${c.w}px;height:${c.h}px;z-index:${Math.round(y)}"
      data-act="node" data-arg="${n.id}" ${n.kind === "locked" ? "disabled" : ""} title="${esc(label)}"
      aria-label="第${index + 1}关 ${esc(label)}${current ? " 可出征" : ""}" ${current ? 'aria-current="step"' : ""}>
      <img src="${c.src}" alt="" decoding="async"><span class="lvtag">${tag}</span></button>`;
  }).join("");
  return `<div class="canvas flash campaign-map ${front ? "new-front" : ""}">
    <div class="iso-fit"><div class="iso-stage" data-w="1000" data-h="562" style="width:1000px;height:562px;background-image:url(${ART}/campaign/bg_countryside.webp)">
      ${road}${camps}
    </div></div>
    <div class="canvas-ui">
      <div class="freechip">免费征战 ${state.freeCampaign || 0}</div>
      <div class="ftabs">${tabs}</div>
      ${view.trial ? '<button class="btn ghost rest" data-act="rest">休整一日</button>' : ""}
      ${nationLock ? '<button class="btn chapter" data-act="open" data-arg="chapter">选国后开放</button>' : ""}
      ${done && !claimed ? '<button type="button" class="btn chapter" data-act="open" data-arg="chapter">领取奖励</button>' : ""}
      ${front && next && !nationLock ? `<button class="btn advance" data-act="node" data-arg="${next.id}">进军 · ${esc(next.name)} ›</button>` : ""}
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
  else body = `<p>投资当前城池，提高繁荣与威望。冷却 60 分。${state.abs < state.investReady ? `剩余 ${state.investReady - state.abs} 分` : ""}</p>
      ${winterReason(state, "lord") ? `<p class="bad">眼下是冬季：不能攻打地区城、夺矿或征服。点下方按钮会说明原因。开春在 05:00。</p>` : ""}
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
    ${state.nation === n.id ? `<span class="good">本国</span>` : `<button class="btn" data-act="nation-war" data-arg="${n.id}">地区战</button>`}
    ${!state.nation && ready ? `<button class="btn ghost" data-act="nation" data-arg="${n.id}">投效${n.name}</button>` : ""}
  </article>`).join("");
  const mine = state.nation ? NATIONS.find((n) => n.id === state.nation).name : "未定";
  const winter = winterReason(state, "war");
  const choose = state.nation
    ? ""
    : ready
      ? `<p class="good">董亢大营已破。选定魏、蜀或吴，选定之后不能改。北平是魏，建宁是蜀，吴是吴。</p>`
      : `<p class="muted">击破董亢大营、完成度满了，才能选定国家。</p>`;
  return `<p>本国：${mine}。城池少的两国自动结盟，彼此不能互攻。</p>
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

function renderFarm(state) {
  const season = clock(state.abs).season;
  const plots = PLOTS.map((p) => {
    const hour = Math.floor(farmHour(p.kind, season, state.techs.nongzheng || 0, state.corps?.farm || 0));
    const owned = state.plots[p.id];
    return `<article><b>${esc(p.name)}</b><br>约 ${hour} 粮/时辰 · 府城 ${p.need} 级<br>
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
    <div class="body"><p class="muted">产量按游戏内的时辰累计。秋季 +20%，冬季停产。府城 10 级后可经营正式田亩。</p>
    ${winterReason(state, "farm") ? `<p class="bad">${esc(winterReason(state, "farm"))}</p>` : ""}
    <div class="shop">${plots}${npc}</div></div></section></div>`;
}

export function applyPlayback(result, index) {
  const left = (result.left || []).map((u) => ({ ...u }));
  const right = (result.right || []).map((u) => ({ ...u, uid: u.uid || `${u.id}@${u.pos}` }));
  const byId = Object.fromEntries([...left, ...right].map((u) => [u.uid || u.id, u]));
  const events = result.events || [];
  const shown = events.slice(0, index);
  const last = shown.at(-1) || null;
  for (const ev of shown) {
    if (!ev.amount || !ev.targetId) continue;
    const t = byId[ev.targetId];
    if (!t) continue;
    if (ev.kind === "heal") t.hp = Math.min(t.maxHp, t.hp + ev.amount);
    else if (ev.kind === "miss" || ev.kind === "block" || ev.kind === "buff" || ev.kind === "info") continue;
    else t.hp = Math.max(0, t.hp - ev.amount);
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

function armyHtml(units, last, mirror) {
  return units.map(u => {
    const spot = FORM[u.pos] || FORM[5];
    const footX = mirror ? 1000 - spot[0] : spot[0];
    const footY = spot[1];
    const id = u.uid || u.id;
    const attacking = last && last.actorId && last.actorId === id;
    const kind = stackKind(u);
    const draw = stackDraw(kind, attacking ? "attack" : "idle", mirror ? "l" : "r");
    const flag = flagDraw(mirror ? "red" : "blue", mirror);
    const ch = (u.name || "兵").slice(0, 1);
    const hit = last && last.targetId === id;
    const boom = hit && last.amount ? `<b class="float ${last.kind === "skill" || last.kind === "scheme" ? "skill" : ""}">${last.kind === "heal" ? "+" : "-"}${last.amount}</b>` : "";
    const fx = hit && last.amount && last.kind !== "heal" && last.kind !== "miss"
      ? `<img class="fx" src="${ART}/battle/${last.kind === "skill" || last.kind === "scheme" ? "fx_fire_cone" : "fx_slash_arc"}.webp" alt="">`
      : "";
    return `<div class="unitstack ${mirror ? "foe" : ""} ${attacking ? "atk" : ""} ${u.hp <= 0 ? "down" : ""}" style="left:${footX - draw.w / 2}px;top:${footY - draw.h}px;width:${draw.w}px;height:${draw.h}px;z-index:${Math.round(footY)}">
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
  const log = frame.shown.slice(-3).map((e) => `<div>${esc(e.text)}</div>`).join("");
  const done = play.done || (play.i || 0) >= (result.events?.length || 0);
  const reward = (result.rewards || []).join("，");
  const round = frame.shown.length ? (frame.shown[frame.shown.length - 1].round || 1) : 1;
  const skill = frame.last?.skill;
  const node = result.nodeId && NODES.find(n => n.id === result.nodeId);
  const chapterDone = node && factionDone(state, node.faction);
  const goNext = node && !result.replay && (!result.win || (!chapterDone && !result.repeat) || (chapterDone && !state.claimedFaction[node.faction]));
  const foe = String(result.title || "").replace(`${state.lord} VS `, "");
  const sidePct = (list) => {
    const max = (list || []).reduce((s, u) => s + (u.maxHp || 0), 0) || 1;
    const now = (list || []).reduce((s, u) => s + Math.max(0, u.hp || 0), 0);
    return Math.round((now / max) * 100);
  };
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
    ${done ? `<div class="veil"><section class="sheet frame"><header><h2>${result.draw ? "平局" : result.win ? "胜利" : "败北"}</h2></header><div class="body">
      <p>${result.draw ? "二十回合已尽，两军未分胜负，判为平局。" : result.win ? "敌军溃散。" : "我军收兵。"} ${result.rounds || ""} 回合。</p>
      <p>${esc(reward || (result.win ? "没有额外缴获。" : "府城 35 级前，战败或平局不消耗军令。"))}</p>
      ${result.offer && state.offers?.[result.offer] && !result.replay ? `<p class="good">${esc(GENERAL[result.offer].name)} 可以招募，需要 ${GENERAL[result.offer].silver || 0} 银。</p><button type="button" class="btn" data-act="recruit" data-arg="${result.offer}">招募</button>` : ""}
      ${!result.win && node ? `<p class="muted">${esc(frontAdvice(node))}</p>` : ""}
      <div class="rowline">
        <button type="button" class="btn ghost" data-act="leave-battle">返回</button>
        ${goNext ? `<button type="button" class="btn" data-act="next-battle">${!result.win ? "再战" : chapterDone ? "领取平定奖励" : "下一关"}</button>` : ""}
      </div>
    </div></section></div>` : ""}`;
}

function renderDock(state, view, pub) {
  if (view.screen === "battle") return `<footer class="dock"></footer>`;
  const news = state.news[0];
  const nav = [
    ["tech", "策", "台阁"],
    ["quest", "卷", "任务"],
    ["roster", "将", "部队"],
    ["shop", "市", "市肆"],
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
  const region = REGIONS.find((r) => r.id === state.region)?.name || "平原";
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
  if (name === "drill") return sheet("演武", renderDrill(state, view), { wide: true });
  if (name === "shop") return sheet("市肆", renderShop(state, view), { wide: true });
  if (name === "build") return sheet(BUILDINGS.find((b) => b.id === modal.id)?.name || "建筑", renderBuild(state, modal.id));
  if (name === "buildings") return sheet("建筑", renderBuildingList(state));
  if (name === "tech") return sheet("台阁", renderTech(state));
  if (name === "quest") return sheet("任务", renderQuest(state));
  if (name === "enhance") return sheet("强化", renderEnhance(state, view), { wide: true });
  if (name === "roster") return sheet("部队", renderRoster(state));
  if (name === "market") return sheet("米市", renderMarket(state));
  if (name === "barracks") return sheet("军营", renderBarracks(state));
  if (name === "corps") return sheet("军团", renderCorps(state));
  if (name === "secretary") return sheet("秘书", renderSecretary(state));
  if (name === "calendar") return sheet("时令", renderCalendar(state));
  if (name === "aide") return sheet("小秘书", renderAide(state));
  if (name === "news") return sheet("近况", state.news.map((n) => `<div>${esc(n.t)} ${esc(n.text)}</div>`).join("") || "尚无记录");
  if (name === "chapter") return sheet("战役", renderChapter(state, view));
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
  return `${tabs}<div class="rowline" style="margin:6px 0"><button type="button" class="btn ghost" data-act="upgrade" data-arg="drill">演武 ${yard.level} 级 · 升至 ${yard.level + 1} 级（${yard.minutes}分）</button></div>${body}`;
}

function renderTrain(state, view) {
  const rows = state.generals.map((g) => {
    const d = GENERAL[g.id];
    const on = g.id === (view.gid || state.mainGeneral);
    const xpCap = xpNeed(g.level);
    const pct = Math.min(100, Math.round((g.xp / xpCap) * 100));
    const rushLeft = Math.max(0, state.cd?.rush || 0);
    const status = g.train ? `训练 ${Math.max(0, g.train.until - state.abs)} 分` : "空闲";
    return `<article class="genrow ${on ? "on" : ""}">
      <button type="button" class="card" data-act="gid" data-arg="${g.id}">${portrait(d.art, "portrait sm")}<span><b>${esc(d.name)}</b> Lv.${g.level}${g.id === state.mainGeneral ? " ★" : ""}<br>${esc(d.troop)} · ${esc(status)}<br>经验 ${Math.floor(g.xp)}/${xpCap}</span></button>
      <div class="xp"><i style="width:${pct}%"></i></div>
      <div class="genact">
        <button type="button" class="btn" data-act="train" data-arg="${g.id}" data-arg2="short">20 分</button>
        <button type="button" class="btn ghost" data-act="train" data-arg="${g.id}" data-arg2="long">24 时</button>
        <button type="button" class="btn rush" data-act="rush" data-arg="${g.id}">突飞猛进${rushLeft ? ` ${rushLeft}分` : ""}</button>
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
  return `<div class="genlist">${rows}</div>
    <p class="muted">20 分免费，按 100% 记经验。24 时花费 5 金，按 150%。突飞经验 ${rushXp(drill, state.buildings.drill2 || 0)}，军功 ${rushCost(drill)}，或用 1 枚疾符。将魄 ${state.res.soul || 0}，疾符 ${state.res.tokens || 0}。每次突飞得 10 到 20 将魄。</p>
    <h3>训练师</h3><div class="trainerlist">${trainers}</div>`;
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
  const offers = GENERALS.filter((g) => !g.foe && !g.starter && !g.prestige && (state.offers?.[g.id] || owned.has(g.id)));
  const fame = GENERALS.filter((g) => g.prestige && g.nation === state.nation);
  const card = (g) => {
    const have = owned.has(g.id);
    const price = g.prestige ? `威望 ${g.prestige}` : `${g.silver || 0} 银`;
    const ready = !have && (g.prestige ? state.res.prestige >= g.prestige : state.offers?.[g.id]);
    return `<article class="card ${have ? "on" : ""}"><span><b>${esc(g.name)}</b><br>${esc(g.troop)} · ${esc(SKILLS[g.skill]?.name || "")}<br>${esc(price)}</span>
      ${have ? "<span>在营</span>" : ready ? `<button type="button" class="btn" data-act="recruit" data-arg="${g.id}">招募</button>` : "<span class=\"muted\">未开放</span>"}</article>`;
  };
  return `<p class="muted">击败主将后用银币招募。选定国家后，威望够了会有本国威望将。</p>
    <h3>过图将</h3><div class="shop">${offers.map(card).join("") || "<p class=\"muted\">还没有可招募的过图将。</p>"}</div>
    <h3>威望将</h3><div class="shop">${state.nation ? fame.map(card).join("") : "<p class=\"muted\">击破董亢并选定国家后开放。</p>"}</div>`;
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
        <button type="button" class="btn ${view.highlightArm ? "attn" : ""}" data-act="arm">设为默认</button>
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
    <p>当前 ${view.level} 级。升至 ${view.level + 1} 级需要银 ${view.cost.silver}、粮 ${view.cost.food}，约 ${view.minutes} 分。${view.block ? `<span class="bad">${esc(view.block)}</span>` : ""}</p>
    <button type="button" class="btn" data-act="upgrade" data-arg="${id}" ${view.can ? "" : "disabled"}>${view.level ? "升级" : "建造"}</button>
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
  const cur = currentQuest(state);
  const main = cur ? `<article><b>${esc(cur.title)}</b><br>${esc(cur.hint || "")}<br>${state.quest.ready ? `<button class="btn" data-act="claim-main">交付</button>` : `<span class="muted">进行中</span>`}</article>` : `<p>主线已完。</p>`;
  const dailies = state.buildings.main < 40
    ? `<p class="muted">每日任务在府城 40 级开放。奖励军功，四星以上附兵书。</p>`
    : (state.daily.tasks || []).map((t) => {
      const prog = state.daily.progress[t.type] || 0;
      const claimed = state.daily.claimed[t.id];
      return `<article>${"★".repeat(t.stars)} ${esc(t.name)} ${prog}/${t.need} · 军功 ${t.merit}${t.book ? " · 兵书" : ""}<br>
        ${claimed ? "已领" : `<button class="btn" data-act="claim-daily" data-arg="${t.id}">领取</button>`}</article>`;
    }).join("");
  const done = MAIN_QUESTS.slice(0, state.quest.index).map((q) => `<div class="muted">已完成 ${esc(q.title)}</div>`).join("");
  return `<h3>主线</h3>${main}${done}<h3>每日</h3><div class="shop">${dailies}</div>`;
}

function renderShop(state, view) {
  const featured = featuredNow(state);
  const list = ITEMS.filter((it) => it.shop || it.id === featured.id);
  const pick = list.find((it) => it.id === view.shopId) || list[0];
  const rows = list.map((it) => `<button type="button" class="card ${it.id === pick.id ? "on" : ""}" data-act="shop-pick" data-arg="${it.id}"><span class="q-${it.quality}">${esc(it.name)}</span><span>${it.id === featured.id && !it.shop ? "特选" : esc(QUALITY[it.quality].name)}</span></button>`).join("");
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
      ${portrait(d.art, "portrait")}
      <span class="gencard-copy">
        <span class="gencard-name"><b>${esc(d.name)}</b>${lead}<em>Lv.${g.level}${g.reborn ? ` · 转${g.reborn}` : ""}</em></span>
        <span class="gencard-line">${esc(d.troop)} · ${esc(SKILLS[d.skill]?.name || "无")}</span>
        <span class="gencard-line">兵力 ${g.troops}/${maxTroops(state, g)}</span>
        <span class="gencard-stats"><span>统 ${g.lead}</span><span>勇 ${g.courage}</span><span>智 ${g.intel}</span></span>
      </span>
    </button>`;
  }).join("");
  return `<div class="gencards">${cards}</div><p><button class="btn" data-act="open" data-arg="drill">前往演武布阵</button></p>`;
}

function renderMarket(state) {
  const curve = spark(Array.from({ length: 17 }, (_, i) => grainPrice(state.abs + i * 30)));
  if ((state.buildings.market || 0) < 1) return `<p>米市在府城 12 级解锁。粮价在 0.50 到 1.90 之间，大约八个时辰走完一轮。</p>${curve}`;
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
  const rows = state.generals.map((g) => {
    const max = maxTroops(state, g);
    const miss = Math.max(0, max - g.troops);
    const cost = state.buildings.main >= 16 ? refillFood(miss, state.buildings.main) : 0;
    return `<div class="rowline"><span>${esc(GENERAL[g.id].name)} ${g.troops}/${max}</span><button class="btn" data-act="refill" data-arg="${g.id}">补满${cost ? ` · 粮 ${cost}` : ""}</button></div>`;
  }).join("");
  const ready = Math.max(0, state.volunteerReady - state.abs);
  return `<p>义兵数量为军营等级 × 200，冷却 30 分，每日 10 次。府城 16 级前战损会自动补满。今日 ${state.daily.volunteer || 0}/10。${ready ? `冷却 ${ready} 分` : ""}</p>
    <button class="btn" data-act="volunteer">募集义兵</button>${rows}`;
}

function renderCorps(state) {
  if (!state.corps) return `<p>以 150 军功创立军团「义从」。团里会有同袍。军团战不耗军令。</p><button class="btn" data-act="found-corps">创立</button>`;
  const c = state.corps;
  const mates = (c.members || []).map((m) => `<article>${esc(m.name)} · ${esc(m.role)} · 贡献 ${m.contrib || 0}</article>`).join("");
  const inspire = state.inspire || 0;
  const chance = Math.round(Math.max(0.25, 0.85 - inspire * 0.12) * 100);
  const badgeCost = 5 * (c.badge || 1);
  const badgeLeft = Math.max(0, (c.badge || 1) - 1) * 3;
  const badgeNote = badgeLeft ? `军团战伤害 +${badgeLeft}%` : "尚未附加军团战伤害";
  return `<p>义从 ${c.level} 级 · 军徽 ${c.badge || 1} 级（${badgeNote}）· 征收 ${c.tax} · 农事 ${c.farm}</p>
    <p>鼓舞 ${inspire}/5，军团战伤害 +${inspire * 4}%。军功鼓舞花 20 军功，金币鼓舞花 2 金，成功率约 ${chance}%。失败也照扣，加成不变。</p>
    <div class="rowline">
      <button class="btn" data-act="corps-up">升级军团 · ${100 * c.level} 军功</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="tax">升级征收 · ${50 * (c.tax + 1)} 军功</button>
      <button class="btn ghost" data-act="corps-tech" data-arg="farm">升级农事 · ${50 * (c.farm + 1)} 军功</button>
      <button class="btn ghost" data-act="harvest">收取军粮</button>
      <button class="btn" data-act="corps-war">军团战 · 不耗军令</button>
      <button class="btn ghost" data-act="inspire" data-arg="merit">军功鼓舞 · 20 军功</button>
      <button class="btn ghost" data-act="inspire" data-arg="gold">金币鼓舞 · 2 金</button>
      <button class="btn ghost" data-act="badge">升级军徽 · ${badgeCost} 金</button>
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

function renderChapter(state, view) {
  const faction = view.faction || "huangjin";
  const meta = FACTIONS.find(f => f.id === faction);
  const done = factionDone(state, faction);
  const locked = meta?.needNation && !state.nation;
  const gift = FACTION_REWARDS[faction];
  const count = NODES.filter(n => n.faction === faction && state.cleared[n.id]).length;
  const total = NODES.filter(n => n.faction === faction && n.kind !== "locked").length;
  const guide = faction === "gongsun" ? "幽州兵从两翼合围。先练好两将，再招张隗分担伤害。公孙砺擅长冲阵，出战前调整阵位。"
    : faction === "xiaoshi" ? "贾沉用计，蔡纫鼓舞，华歧治伤。攻破护卫后，敌方援将会改用普通攻击。"
    : "沿路击破各营。击败可招降的主将后，前往部队招募。";
  return `<p><b>${esc(meta?.name)} · ${count} / ${total}</b>　${locked ? "先扫平董亢，再到世界投效一国。" : done ? "全境已平定。" : guide}</p>
    ${gift ? `<p class="good">平定奖励　${ITEM[gift.gear]?.name || ""}　银 ${gift.silver}　军功 ${gift.merit}　威望 ${gift.prestige}</p>` : ""}
    ${done && !state.claimedFaction[faction] ? `<button class="btn" data-act="claim-faction" data-arg="${faction}">领取平定奖励</button>` : ""}
    ${state.claimedFaction[faction] ? '<p class="muted">平定奖励已领取。</p>' : ""}
    ${locked && factionDone(state, "dongzhuo") ? '<button class="btn" data-act="screen" data-arg="world" data-arg2="war">选择国家</button>' : ""}`;
}

function frontAdvice(node) {
  const tactics = {
    gs15: "杨植持矛克骑。把步兵调往中路前排，让骑兵从侧翼进攻。",
    gs17: "公孙揖的敛阵能抵挡兵刃。上阵计策将，或带第三队分担伤害。",
    gs18: "公孙砺的冲阵可击中多队。避开密集阵位，派步兵迎击长矟。",
    xs5: "鄂霆擅破骑兵。用张禾在前排迎敌，护住骑兵主将。",
    xs8: "贾沉有护卫。击败他后，可在部队中招募这名计策将。",
    xs17: "蔡纫会鼓舞潘翀。集中进攻中路，先破前排，截断鼓舞。",
    xs18: "华歧最多能治疗两次。击破护卫后，他会放弃治疗，亲自出战。",
  };
  if (node.kind === "legion" && node.level === 30) return "大营三路齐出。建议上阵三名12级武将，或两将练到14级并换上前两章的奖励武器。";
  if (tactics[node.id]) return tactics[node.id];
  if (node.level >= 21) return "建议两将练到12级，再装备黄帜与董亢的平定奖励。遇到夹击可增派第三名武将。";
  return node.level > state.buildings.main + 1 ? "先练将，装备兵器与护甲。击败张禾后可招他入阵。" : "";
}

function renderNode(state, id, view) {
  const node = NODES.find(n => n.id === id);
  if (!node) return "没有这场战斗";
  const blocked = campaignBlock(state, id);
  const lead = GENERAL[node.enemies?.[0]?.who];
  const front = FACTIONS.find(f => f.id === node.faction)?.needNation;
  const kind = ({ leader: "主将", boss: "主将", elite: "精英", legion: "大营" })[node.kind] || "普通";
  const foes = (node.enemies || []).map(e => `${GENERAL[e.who].name} · ${e.hp || "?"}兵`).join("　");
  const limit = node.eliteLimit || 3;
  const elite = node.kind !== "elite" ? "" : front && !state.cleared[id] ? "首胜前可重试。" : `本轮可打 ${Math.max(0, limit - (state.eliteUses[id] || 0))} / ${limit} 次。`;
  const paid = !state.freeCampaign;
  const needRest = (paid && !state.res.orders) || blocked.includes("冷却");
  const advice = frontAdvice(node);
  const offer = node.reward.recruit && !state.cleared[id] ? `首胜可招募 ${GENERAL[node.reward.recruit].name}` : "";
  const disabled = blocked || (paid && !state.res.orders);
  return `<div class="atk battle-plan">
    ${lead ? portrait(lead.art) : ""}
    <div>
      <b>${esc(node.name)}</b>　${kind}　敌军 ${node.level} 级
      <p>${esc(foes)}</p>
      ${offer ? `<p class="good">${offer}</p>` : ""}
      ${advice ? `<p class="orders-note">${esc(advice)}</p>` : ""}
      <p class="muted">${elite}${paid ? "出征消耗 1 军令，剩余 " + state.res.orders + "。" : "优先使用免费征战，剩余 " + state.freeCampaign + " 次。"}${state.buildings.main < 35 ? "未胜返还。" : ""}</p>
      ${disabled ? `<p class="bad">${esc(blocked || (view.trial ? "军令不足，等待恢复或休整。" : "军令不足，请等待恢复。"))}</p>` : ""}
      <div class="rowline">
        <button class="btn sword" data-act="fight" data-arg="${id}" ${disabled ? "disabled" : ""}>攻击</button>
        <button class="btn ghost" data-act="open-form">布阵</button>
        <button class="btn ghost" data-act="open" data-arg="chapter">攻略</button>
        ${state.buildings.main >= 16 ? '<button class="btn ghost" data-act="open" data-arg="barracks">补兵</button>' : ""}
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
    <p class="muted">${state.nation ? "官职在选定国家后按威望自动升迁。总帅星级才有伤害加减。威望超过 51 万后，每日 05:00 按档扣减。" : "击破董亢并选定国家后，府城才开放官职。"}</p>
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
    gold: "金币。用于 24 时训练、强征、加强培养、推高魔力与部分委派。征收有小概率直接获得 10 金，钱监会提高这个概率。",
    silver: "银币。建设、买卖粮食、强化和委派的主要花费。帑藏决定上限。",
    orders: "军令。征战、夺田、夺矿和征服各消耗 1 个。每时辰回复 1 个，直到上限。上限为基础 8，再加府城等级与春季加成。升级府城立刻再得 1 个。每天辰时、午时、酉时各有一次免费征战。",
    food: "粮食。建设、补兵、织布都要用。农田按内置时辰产出，廒仓决定上限。",
    merit: "军功。突飞、科技、阵法和军团都消耗它。打赢比自己等级高的敌军，军功更多；主公等级高出目标，军功会下降。",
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

export function readField(root, name) {
  return root.querySelector(`[name="${name}"]`)?.value ?? "";
}
