import { hashStr, mulberry32, rollInt } from "./rng.js?v=97f666ac0abd";
import { validExpedition } from "./raids.js?v=97f666ac0abd";
import { validSummit, cityLimit, summonLock, DUELS, summitMark, guestUnit, crownGuard, crownReward, crownGrade, crownLine } from "./crown.js?v=97f666ac0abd";
import { applyPortOrder, defended, DEFENSE, portFoes, portLock, portNote, portOpen, portSpoils, portStars, portXp, repairPlan, worksSummary, validatePort } from "./jiangling.js?v=97f666ac0abd";
import { validRiver } from "./river-chart.js?v=97f666ac0abd";
import { validMarchSave, refreshMarchBests } from "./march-save.js?v=97f666ac0abd";
import { updateOfficers } from "./officer-save.js?v=97f666ac0abd";
import { simulate } from "./battle.js?v=97f666ac0abd";
import { sectorDefense } from "./fieldcraft.js?v=97f666ac0abd";
import { alignFormation, refreshReserves, fieldLimit, seatsFor, wakeUnit } from "./strategy.js?v=97f666ac0abd";
import {
  AI_LORDS, CHAPTERS, BUILDING, BUILDINGS, CARAVAN_CITIES, COLOR_DOWN, COLOR_PRESTIGE, FACTION_REWARDS,
  FACTIONS, FORMATION, FORMATIONS, GENERAL, ITEM, ITEMS, LEGION_MATES, LEVY_EVENTS, MALL,
  MAIN_QUESTS, MINES, NATIONS, NODE, NODES, NPC_FARMS, PLOTS, QUALITY, RANKS, REGION, REGIONS,
  SLOTS, TECHS, TRAINER, TRAINERS, VASSALS, featuredItem, nextRank, rankOf, rollDailies,
} from "./data.js?v=97f666ac0abd";
import {
  CD_CAP, DAILY_QUEST_LEVEL, LONG_TRAIN_GOLD, LOSS_LEVEL, ORDER_LOSS_LEVEL,
  REAL_MS_PER_GAME_MIN, TRAIN_LONG, TRAIN_SHORT, TRAIN_SLOTS,
  addedCooldown, clamp, clock, cityTax, enhanceCost, enhanceLabel, foodCap, formDamageBonus,
  grainPrice, itemPower, levyGoldChance, levyLimit, levySilver, magicRate, marketVolume,
  meritAfterLevelGap, orderCap, prestigeDecay, rebirthNeed, refillFood, rushCost, rushXp,
  seasonOf, silverCap, statCap, cultivateGain, techCost, trainXpPerMin, troopMax, troopStar,
  upgradeCost, vassalCap, xpNeed, farmHour, growStat,
} from "./formulas.js?v=97f666ac0abd";
import { CAMPAIGN_LOCK_WINDOWS, CD_CLEAR_PER_GOLD, SECRETARY, SOUL_MAX, SOUL_MIN, TROOP_PER_LEVEL, TROOP_POWER } from "./tuning.js?v=97f666ac0abd";

const SAVE_VERSION = 2;

function fail(error) { return { ok: false, error }; }
function ok(extra = {}) { return { ok: true, ...extra }; }

function blankMods() {
  return { normal: 0, tactic: 0, scheme: 0, dodge: 0, block: 0, crit: 0, counter: 0, defense: 0 };
}

export function freshDaily(dayIndex, bestStar, mainLevel) {
  return {
    builds: 0,
    techs: 0,
    campaigns: 0,
    levy: 0,
    secretary: false,
    salary: false,
    harvest: false,
    weave: 0,
    volunteer: 0,
    freeGiven: {},
    caravan: {},
    progress: {},
    claimed: {},
    tasks: mainLevel >= DAILY_QUEST_LEVEL ? rollDailies(dayIndex, bestStar) : null,
  };
}

function makeGeneral(id) {
  const d = GENERAL[id];
  return {
    id,
    level: 1,
    xp: 0,
    reborn: 0,
    lead: d.lead,
    courage: d.courage,
    intel: d.intel,
    star: 0,
    troops: troopMax({ level: 1 }),
    equip: { weapon: null, armor: null, horse: null, cloak: null, book: null, seal: null },
    train: null,
    rushReady: 0,
  };
}

export function createGame({ name = "测君", generalId = "zhaolin" } = {}) {
  if (!GENERAL[generalId] || !GENERAL[generalId].starter) generalId = "zhaolin";
  const buildings = {};
  for (const b of BUILDINGS) buildings[b.id] = b.start || 0;
  const g = makeGeneral(generalId);
  const abs = 8 * 60;
  const state = {
    version: SAVE_VERSION,
    officerEdition: 1,
    started: true,
    abs,
    lastReal: Date.now(),
    bank: 0,
    nextId: 1,
    battleNonce: 0,
    lord: name.trim().slice(0, 8) || "测君",
    mainGeneral: generalId,
    res: { gold: 40, silver: 3200, orders: 6, food: 600, merit: 140, prestige: 0, loyalty: 80, jade: 0, soul: 0, tokens: 0 },
    region: "pingyuan",
    prosperity: 100,
    investReady: 0,
    buildings,
    cd: { build: 0, tech: 0, campaign: 0, levy: 0, rush: 0 },
    techs: Object.fromEntries(["bingqi", "kaijia", "chongfeng", "liedui", "gongcheng", "zhencha", "jiazhou", "junqi", "xiwen", "nongzheng", "huozhi", "zhengshou", "guanzhen"].map((id) => [id, 0])),
    forms: { yulin: 1, changshe: 0, fengshi: 0, yanyue: 0, zhuixing: 0, bagua: 0, qixing: 0, yanxing: 0 },
    formation: { id: "yulin", slots: { 2: generalId }, reserves: [], armed: true },
    peakPrestige: 0,
    offers: {},
    trainers: {},
    secretary: 0,
    generals: [g],
    items: {},
    bag: [],
    cleared: {},
    eliteUses: {},
    claimedFaction: {},
    plots: { garden: true, thin: false, normal: false, rich: false },
    npcFarms: {},
    mines: {},
    vassals: {},
    corps: null,
    market: { used: 0 },
    weave: null,
    caravans: [],
    delegate: null,
    magicBoostUntil: 0,
    enhanceNonce: 1,
    freeCampaign: 0,
    frac: { food: 0, orders: 0, mines: 0 },
    daily: freshDaily(clock(abs).dayIndex, 0, 1),
    dayKey: clock(abs).dayIndex,
    quest: { index: 0, ready: false, bestStar: 0 },
    stats: { trains: 0, levy: 0, weapons: 0, equips: 0, battles: 0, wins: 0 },
    news: [],
    reports: [],
    result: null,
    pending: null,
    volunteerReady: 0,
    nation: null,
    truceUntil: 0,
    lords: {},
    inspire: 0,
    battleBuff: 1,
    chat: [],
    nationScore: { wei: 3, shu: 2, wu: 2 },
  };
  news(state, `选择主将 ${gName(generalId)}，于平原起兵。`);
  return state;
}

function usableSave(s) {
  const record = v => v && typeof v === "object" && !Array.isArray(v);
  const positive = v => Number.isSafeInteger(v) && v>0;
  const validNum = v => Number.isFinite(v) && v >= 0;
  if (!s || s.version !== SAVE_VERSION || !s.started || !Object.hasOwn(REGION,s.region)
      || !validNum(s.abs) || !positive(s.nextId) || !validNum(s.battleNonce) || typeof s.lord !== "string"
      || (s.nation && !NATIONS.some(n=>n.id===s.nation)) || !positive(s.buildings?.main)
      || ![s.res,s.cd,s.daily?.progress,s.daily?.freeGiven,s.daily?.claimed,s.quest,s.stats,
        s.cleared,s.claimedFaction,s.eliteUses,s.items,s.frac,s.techs,s.forms,s.formation?.slots,
        s.plots,s.npcFarms,s.mines,s.vassals,s.market].every(record)
      || !Object.hasOwn(FORMATION,s.formation.id) || !positive(s.forms[s.formation.id])
      || !Number.isInteger(s.quest.index) || s.quest.index<0 || s.quest.index>MAIN_QUESTS.length
      || ![s.generals,s.bag,s.news,s.reports,s.caravans].every(Array.isArray)) return false;
  if (!["gold","silver","orders","food","merit","prestige","loyalty","jade"].every(k=>validNum(s.res[k]))
      || !Object.keys(CD_CAP).every(k=>validNum(s.cd[k]))
      || !["orders","food","mines"].every(k=>validNum(s.frac[k]))
      || !Object.values(s.buildings).every(validNum)
      || (s.pending && (s.pending.kind!=="levy" || !LEVY_EVENTS.some(e=>e.id===s.pending.event)))) return false;
  const ids = new Set(s.generals.map(g=>g?.id));
  const seats = Object.entries(s.formation.slots);
  if (!ids.has(s.mainGeneral) || ids.size!==s.generals.length ||
      !seats.every(([pos,id])=>/^[1-9]$/.test(pos) && ids.has(id)) ||
      new Set(Object.values(s.formation.slots)).size!==seats.length) return false;
  const held = new Set(s.bag);
  if (held.size!==s.bag.length || !s.bag.every(key=>Object.hasOwn(s.items,key))) return false;
  for (const [key,it] of Object.entries(s.items)) {
    if (!/^i[1-9]\d*$/.test(key) || +key.slice(1)>=s.nextId || it?.uid!==key ||
        !Object.hasOwn(ITEM,it.tpl) || !validNum(it.enhance)) return false;
  }
  for (const g of s.generals) {
    if (!g || !Object.hasOwn(GENERAL,g.id) || !record(g.equip) ||
        !positive(g.level) || ![g.troops,g.xp,g.lead,g.courage,g.intel].every(validNum)) return false;
    for (const [slot,key] of Object.entries(g.equip)) {
      if (!key) continue;
      if (held.has(key) || !Object.hasOwn(s.items,key) || ITEM[s.items[key].tpl].slot!==slot) return false;
      held.add(key);
    }
  }
  return validExpedition(s) && validMarchSave(s) && validRiver(s) && validatePort(s) && validSummit(s) && s.reports.every(r=>record(r) && Array.isArray(r.lines) &&
    (!r.snapshot || [r.snapshot.events,r.snapshot.left,r.snapshot.right].every(rows=>Array.isArray(rows) && rows.every(record))));
}

export function revive(data) {
  if (!usableSave(data)) {
    const err = new Error("与当前版本不兼容或存档数据不完整");
    err.code = "reset";
    throw err;
  }
  updateOfficers(data);
  refreshMarchBests(data);
  data.peakPrestige = Math.max(Number.isSafeInteger(data.peakPrestige) ? data.peakPrestige : 0, data.res.prestige);
  if(!Array.isArray(data.formation.reserves)) data.formation.reserves=[];
  for(const g of data.generals){
    if(![1,2].includes(g.awake)||!["guard","art"].includes(g.path)){delete g.awake;delete g.path;}
  }
  alignFormation(data);
  data.res.soul = data.res.soul || 0;
  data.res.tokens = data.res.tokens || 0;
  data.trainers = data.trainers || {};
  data.lastReal = Date.now();
  data.bank = 0;
  refreshQuest(data);
  return data;
}

function gName(id) { return GENERAL[id]?.name || id; }

function news(state, text) {
  state.news.unshift({ t: clockLabelSafe(state.abs), text, abs: state.abs });
  if (state.news.length > 40) state.news.length = 40;
}

function clockLabelSafe(abs) {
  const c = clock(abs);
  return `${String(c.hh).padStart(2, "0")}:${String(c.mm).padStart(2, "0")}`;
}

function findGeneral(state, id) {
  return state.generals.find((g) => g.id === id) || null;
}

function addItem(state, tplId, extra = {}) {
  const uid = `i${state.nextId++}`;
  state.items[uid] = { uid, tpl: tplId, enhance: 0, ench: { lead: 0, courage: 0, intel: 0 }, ...extra };
  state.bag.push(uid);
  return state.items[uid];
}

export function itemOf(state, uid) {
  return uid ? state.items[uid] || null : null;
}

export function gearOf(state, g) {
  const out = { weapon: 0, armor: 0, horse: 0, cloak: 0, book: 0, seal: 0, ench: { lead: 0, courage: 0, intel: 0 } };
  for (const slot of SLOTS) {
    const item = itemOf(state, g.equip[slot.id]);
    if (!item) continue;
    const tpl = ITEM[item.tpl];
    if (!tpl) continue;
    out[slot.id] = itemPower(tpl.base, QUALITY[tpl.quality].mul, item.enhance);
    out.ench.lead += item.ench?.lead || 0;
    out.ench.courage += item.ench?.courage || 0;
    out.ench.intel += item.ench?.intel || 0;
  }
  return out;
}

export function maxTroops(state, g) {
  const gear = gearOf(state, g);
  return troopMax({
    level: g.level,
    reborn: g.reborn || 0,
    armorTech: state.techs.jiazhou || 0,
    bannerTech: state.techs.junqi || 0,
    seal: gear.seal,
  });
}

function grantXp(state, g, amount) {
  if (amount > 0) g.xp += amount;
  let ups = 0;
  const cap = state.buildings.main;
  while (g.level < cap && g.xp >= xpNeed(g.level)) {
    g.xp -= xpNeed(g.level);
    g.level += 1;
    g.troops += 18;
    ups += 1;
  }
  const max = maxTroops(state, g);
  if (g.troops > max) g.troops = max;
  return ups;
}

function promoteAll(state) {
  for (const g of state.generals) grantXp(state, g, 0);
}

function pay(state, cost) {
  for (const [k, v] of Object.entries(cost)) {
    if (!v) continue;
    if ((state.res[k] || 0) < v) return false;
  }
  for (const [k, v] of Object.entries(cost)) if (v) state.res[k] -= v;
  return true;
}

function gainSilver(state, n) {
  const cap = silverCap(state.buildings.main, state.buildings.vault || 0);
  const room = Math.max(0, cap - state.res.silver);
  const got = Math.max(0, Math.min(Math.floor(n), room));
  state.res.silver += got;
  return { got, capped: got < Math.floor(n) };
}

function gainFood(state, n) {
  const cap = foodCap(state.buildings.main, state.buildings.granary || 0);
  const room = Math.max(0, cap - state.res.food);
  const got = Math.max(0, Math.min(Math.floor(n), room));
  state.res.food += got;
  return got;
}

function gainMerit(state, n) {
  const mul = 1 + (state.techs.xiwen || 0) * 0.01;
  const got = Math.max(0, Math.floor(n * mul));
  state.res.merit += got;
  return got;
}

function gainPrestige(state, n) {
  const mul = 1 + (state.techs.guanzhen || 0) * 0.02;
  const got = Math.max(0, Math.floor(n * mul));
  state.res.prestige += got;
  state.peakPrestige=Math.max(state.peakPrestige||0,state.res.prestige);
  refreshReserves(state);
  return got;
}

function houseLevels(state) {
  return BUILDINGS.filter((b) => b.house).map((b) => state.buildings[b.id] || 0);
}

export function factionDone(state, faction) {
  const list = CHAPTERS[faction];
  return Boolean(list?.length && list.every(n => state.cleared[n.id]));
}

export function campaignGate(state, factionId) {
  const faction = FACTIONS.find(f => f.id === factionId);
  if (!faction) return "此处尚不可攻";
  if (factionId === "dongzhuo" && !factionDone(state,"huangjin")) return "请先平定黄帜，击败张角";
  if (faction.needNation && !state.nation) return "选定魏、蜀、吴之后，才能攻打这一路";
  const left = faction.after?.filter(id => !factionDone(state, id)) || [];
  return left.length ? "请先平定" + left.map(id => FACTIONS.find(f => f.id === id).name).join("、") : "";
}

function questDone(state, id) {
  const tests = {
    hq: () => state.buildings.main >= 2,
    tr: () => state.stats.trains >= 1,
    bt: () => !!state.cleared.py1,
    buy: () => state.stats.weapons >= 1,
    eq: () => state.stats.equips >= 1,
    drill: () => (state.buildings.drill || 0) >= 3,
    scout: () => !!state.cleared.py3,
    levy3: () => state.stats.levy >= 3,
    recruit: () => state.generals.length >= 2,
    jingxiang: () => factionDone(state, "huangjin") && state.region !== "pingyuan",
    nation: () => !!state.nation,
    gongsun: () => !!(state.cleared.gs1 || state.cleared.xs1),
    oneFront: () => factionDone(state, "gongsun") || factionDone(state, "xiaoshi"),
    bothFronts: () => factionDone(state, "gongsun") && factionDone(state, "xiaoshi"),
    advanceSouth: () => !!(state.cleared.hz1 || state.cleared.hn1),
    capturePass: () => !!(state.cleared.hz8 || state.cleared.hn8),
    takeCapital: () => factionDone(state,"hanzhong") || factionDone(state,"huainan"),
    uniteSouth: () => factionDone(state,"hanzhong") && factionDone(state,"huainan"),
  };
  return !!(tests[id] && tests[id]());
}

function campaignStage(state) {
  if (state.cleared?.gs1 || state.cleared?.xs1) return 5;
  if (state.nation || factionDone(state, "dongzhuo")) return 4;
  if (factionDone(state, "huangjin") || state.region === "luoyang" || state.cleared?.py21 || state.buildings.main >= 10) return 3;
  if (state.cleared?.py3 || state.buildings.main >= 4) return 2;
  if (state.buildings.main >= 2 || state.stats.trains >= 1 || state.cleared?.py1) return 1;
  return 0;
}

function refreshQuest(state) {
  const stage = campaignStage(state);
  while (state.quest.index < MAIN_QUESTS.length) {
    const q = MAIN_QUESTS[state.quest.index];
    const done = questDone(state, q.id);
    const obsolete = stage > (q.stage || 1);
    if (obsolete) {
      state.quest.index += 1;
      continue;
    }
    state.quest.ready = done;
    return;
  }
  state.quest.ready = false;
}

function bump(state, type) {
  state.daily.progress[type] = (state.daily.progress[type] || 0) + 1;
}

function giveReward(state, reward = {}) {
  const got = [];
  if (reward.silver) {
    const r = gainSilver(state, reward.silver);
    got.push(`银 ${r.got}${r.capped ? "（帑藏已满）" : ""}`);
  }
  if (reward.food) { const amount = gainFood(state, reward.food); got.push(`粮 ${amount}${amount < reward.food ? "（粮仓已满）" : ""}`); }
  if (reward.merit) got.push(`军功 ${gainMerit(state, reward.merit)}`);
  if (reward.prestige) got.push(`威望 ${gainPrestige(state, reward.prestige)}`);
  if (reward.gold) { state.res.gold += reward.gold; got.push(`金 ${reward.gold}`); }
  if (reward.jade) { state.res.jade += reward.jade; got.push(`玉石 ${reward.jade}`); }
  if (reward.loyalty) state.res.loyalty = clamp(state.res.loyalty + reward.loyalty, 0, 100);
  if (reward.gear) {
    const it = addItem(state, reward.gear);
    got.push(ITEM[it.tpl]?.name || "装备");
  }
  return got;
}

function cdLeft(state, key) {
  return Math.max(0, state.cd?.[key] || 0);
}

export function cdSnapshot(state) {
  return Object.fromEntries(Object.keys(CD_CAP).map((key) => {
    const left = cdLeft(state, key);
    const cap = CD_CAP[key];
    return [key, { left, cap, hot: left >= cap }];
  }));
}

export function clearCooldown(state, key) {
  if (!CD_CAP[key]) return fail("没有这项冷却");
  const left = cdLeft(state, key);
  if (left <= 0) return fail("这项冷却已经结束");
  const gold = Math.max(1, Math.ceil(left / CD_CLEAR_PER_GOLD));
  if (state.res.gold < gold) return fail(`消除冷却需要 ${gold} 金`);
  state.res.gold -= gold;
  state.cd[key] = 0;
  news(state, `花费 ${gold} 金，消除冷却`);
  return ok({ gold, text: `花费 ${gold} 金，冷却已清` });
}

function bankFull(state, key) {
  return cdLeft(state, key) >= CD_CAP[key];
}

export function buildingView(state, id) {
  const def = BUILDING[id];
  const level = state.buildings[id] || 0;
  const main = state.buildings.main;
  const region = REGION[state.region];
  const locked = main < (def.unlock || 0);
  const capped = id !== "main" && level >= main;
  const maxCity=region.id==="jiangling"?cityLimit(state):region.max;
  const regionCap = id === "main" && level >= maxCity;
  const cost = upgradeCost(def, Math.max(0, level));
  const minutes = addedCooldown("build", cost.minutes, state.daily.builds || 0);
  let block = "";
  if (locked) block = `府城 ${def.unlock} 级解锁`;
  else if (capped) block = "不可超过府城";
  else if (regionCap) block = region.id==="jiangling"
    ? maxCity>=105?"府城已达本篇上限 105 级":"府城已达当前上限 "+maxCity+" 级，问鼎九州首胜可继续升府"
    : region.max===30?"赤壁告捷后可迁入江陵，府城上限 60 级":region.name + "上限 " + region.max + " 级，请先迁移";
  else if (bankFull(state, "build")) block = "建筑冷却已满，请等待或花费金币消除";
  else if (state.res.silver < cost.silver) block = "银币不足";
  else if (state.res.food < cost.food) block = "粮食不足";
  return { def, level, locked, cost, minutes, block, can: !block };
}

function applyBuild(state, id, to) {
  state.buildings[id] = to;
  if (id === "main") {
    state.res.orders += 1;
    promoteAll(state);
    if (state.buildings.main >= DAILY_QUEST_LEVEL && !state.daily.tasks) {
      state.daily.tasks = rollDailies(state.dayKey, state.quest.bestStar || 0);
    }
    if (state.buildings.main >= 30 && !state.secretary) {
      state.secretary = 1;
      news(state, "府城 30 级，获得 1 级小秘书");
    }
  }
  if (id === "market") state.market.used = 0;
}

export function enqueueBuild(state, id) {
  const view = buildingView(state, id);
  if (!view.can) return fail(view.block || "无法建造");
  const level = state.buildings[id] || 0;
  if (!pay(state, { silver: view.cost.silver, food: view.cost.food })) return fail("资源不足");
  applyBuild(state, id, level + 1);
  state.cd.build = cdLeft(state, "build") + view.minutes;
  state.daily.builds = (state.daily.builds || 0) + 1;
  const hot = state.cd.build >= CD_CAP.build ? "，冷却已满" : "";
  news(state, `${view.def.name} 升至 ${level + 1} 级，建筑冷却 +${view.minutes} 分${hot}`);
  refreshQuest(state);
  return ok({ minutes: view.minutes, text: `${view.def.name} 已升至 ${level + 1} 级` });
}

export function enqueueTech(state, id) {
  const tech = TECHS.find((t) => t.id === id);
  if (!tech || state.techs[id] === undefined) return fail("没有这项科技");
  const level = state.techs[id] || 0;
  const office = tech.group === "civ" ? (state.buildings.shangshu || 0) : (state.buildings.strategy || 0);
  if ((tech.need || 0) > (state.buildings.strategy || 0)) return fail(`幕府 ${tech.need} 级后研习`);
  if (tech.group === "mil" && (state.buildings.strategy || 0) < 1) return fail("幕府未开启");
  if (level >= office) return fail(`不能超过${tech.group === "civ" ? "台阁" : "幕府"}等级`);
  if (bankFull(state, "tech")) return fail("科技冷却已满，请等待或花费金币消除");
  const cost = techCost(tech, level);
  const minutes = addedCooldown("tech", cost.minutes, state.daily.techs || 0);
  if (!pay(state, { silver: cost.silver, merit: cost.merit })) return fail("资源不足");
  state.techs[id] = level + 1;
  state.cd.tech = cdLeft(state, "tech") + minutes;
  state.daily.techs = (state.daily.techs || 0) + 1;
  news(state, `${tech.name} 升至 ${level + 1} 级，科技冷却 +${minutes} 分`);
  return ok({ minutes, text: `${tech.name} 已升至 ${level + 1} 级` });
}

export function enqueueForm(state, id) {
  const def = FORMATION[id];
  if (!def) return fail("没有这个阵法");
  const level = state.forms[id] || 0;
  const strategy = state.buildings.strategy || 0;
  if (strategy < def.unlock) return fail(`幕府 ${def.unlock} 级后研习`);
  if (level >= strategy) return fail("已达幕府等级");
  if (level >= 10) return fail("阵法已满级");
  if (bankFull(state, "tech")) return fail("科技冷却已满，请等待或花费金币消除");
  const cost = techCost({ merit: 14, silver: 80, minutes: 8 }, level);
  const minutes = addedCooldown("tech", cost.minutes, state.daily.techs || 0);
  if (!pay(state, { silver: cost.silver, merit: cost.merit })) return fail("资源不足");
  state.forms[id] = level + 1;
  state.cd.tech = cdLeft(state, "tech") + minutes;
  state.daily.techs = (state.daily.techs || 0) + 1;
  news(state, `${def.name} 升至 ${level + 1} 级，科技冷却 +${minutes} 分`);
  return ok({ minutes, text: `${def.name} 已升至 ${level + 1} 级` });
}

export function cancelJob() {
  return fail("升级已经立即完成，冷却只能等待或用金币消除");
}

export function levyPreview(state) {
  const season = clock(state.abs).season;
  const limit = levyLimit(season);
  const silver = levySilver({
    houses: houseLevels(state),
    main: state.buildings.main,
    account: state.buildings.account || 0,
    prosperity: state.prosperity,
    loyalty: state.res.loyalty,
    corpsTax: state.corps?.tax || 0,
    taxTech: state.techs.zhengshou || 0,
  });
  return {
    silver,
    forced: Math.floor(silver * 1.6),
    left: Math.max(0, limit - (state.daily.levy || 0)),
    limit,
    goldChance: levyGoldChance(state.buildings.mint || 0),
  };
}

export function levy(state, mode = "normal") {
  if (state.pending) return fail("请先处理眼前的征收事件");
  if (bankFull(state, "levy")) return fail("征收冷却已满，请等待或花费金币消除");
  const season = clock(state.abs).season;
  const limit = levyLimit(season);
  if (state.daily.levy >= limit) return fail(`今日征收已用尽（${limit} 次）`);
  if (mode === "force" && state.res.gold < 2) return fail("强征需要 2 金");
  if (mode === "force") state.res.gold -= 2;
  state.daily.levy += 1;
  state.stats.levy += 1;
  state.cd.levy = cdLeft(state, "levy") + addedCooldown("levy");
  bump(state, "levy");
  let silver = levySilver({
    houses: houseLevels(state),
    main: state.buildings.main,
    account: state.buildings.account || 0,
    prosperity: state.prosperity,
    loyalty: state.res.loyalty,
    corpsTax: state.corps?.tax || 0,
    taxTech: state.techs.zhengshou || 0,
  });
  if (mode === "force") {
    silver = Math.floor(silver * 1.6);
    state.res.loyalty = clamp(state.res.loyalty - 5, 0, 100);
  }
  const rng = mulberry32(hashStr(`levy:${state.dayKey}:${state.stats.levy}:${state.abs}`));
  const gold = rng() < levyGoldChance(state.buildings.mint || 0) ? 10 : 0;
  if (rng() < 0.35) {
    const event = LEVY_EVENTS[Math.floor(rng() * LEVY_EVENTS.length)];
    state.pending = { kind: "levy", silver, gold, forced: mode === "force", event: event.id, silverMul: 1 };
    refreshQuest(state);
    return ok({ event });
  }
  return applyLevy(state, silver, gold, 1);
}

function applyLevy(state, silver, gold, mul) {
  const packed = Math.floor(silver * mul);
  const got = gainSilver(state, packed);
  if (gold) state.res.gold += gold;
  const bits = [`征收银币 ${got.got}`];
  if (got.capped) bits.push("帑藏已满");
  if (gold) bits.push(`额外获得 ${gold} 金`);
  news(state, bits.join("，"));
  refreshQuest(state);
  return ok({ silver: got.got, gold, text: bits.join("，") });
}

export function resolveLevy(state, choiceIndex) {
  const pending = state.pending;
  if (!pending || pending.kind !== "levy") return fail("没有待处理的征收");
  const event = LEVY_EVENTS.find((e) => e.id === pending.event);
  const choice = event?.choices?.[choiceIndex];
  if (!choice) return fail("没有这个选项");
  const main = state.buildings.main || 1;
  const gold = (choice.gold || 0);
  const food = (choice.food || 0) + Math.floor((choice.foodPer || 0) * main);
  const merit = (choice.merit || 0) + Math.floor((choice.meritPer || 0) * main);
  const prestige = (choice.prestige || 0) + Math.floor((choice.prestigePer || 0) * main);
  const silverDelta = (choice.silver || 0) + Math.floor((choice.silverPer || 0) * main);
  if (gold && state.res.gold + gold < 0) return fail("金币不足");
  if (food && state.res.food + food < 0) return fail("粮食不足");
  if (silverDelta < 0 && state.res.silver + silverDelta < 0) return fail("银币不足");
  if (gold) state.res.gold += gold;
  if (food) {
    if (food > 0) gainFood(state, food);
    else state.res.food = Math.max(0, state.res.food + food);
  }
  if (silverDelta > 0) gainSilver(state, silverDelta);
  if (silverDelta < 0) state.res.silver += silverDelta;
  if (choice.loyalty) state.res.loyalty = clamp(state.res.loyalty + choice.loyalty, 0, 100);
  if (merit) gainMerit(state, merit);
  if (prestige) gainPrestige(state, prestige);
  if (choice.levy) state.daily.levy = Math.max(0, state.daily.levy + choice.levy);
  if (choice.levyCd) state.cd.levy = Math.max(0, cdLeft(state, "levy") + choice.levyCd);
  const mul = choice.silverMul || pending.silverMul || 1;
  state.pending = null;
  const applied = applyLevy(state, pending.silver, pending.gold, mul);
  news(state, choice.label);
  return applied;
}

export function train(state, gid, mode) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  if (g.train) return fail("该武将已在训练");
  const busy = state.generals.filter((x) => x.train).length;
  if (busy >= TRAIN_SLOTS) return fail("训练位已满（3/3）");
  if (mode === "long") {
    if (state.res.gold < LONG_TRAIN_GOLD) return fail(`长时训练需要 ${LONG_TRAIN_GOLD} 金`);
    state.res.gold -= LONG_TRAIN_GOLD;
  }
  const duration = mode === "long" ? TRAIN_LONG : TRAIN_SHORT;
  g.train = { mode: mode === "long" ? "long" : "short", until: state.abs + duration };
  state.stats.trains += 1;
  bump(state,"train");
  news(state, `${GENERAL[g.id].name} 开始${mode === "long" ? "24 时" : "20 分"}训练`);
  refreshQuest(state);
  return ok();
}

export function stopTrain(state, gid) {
  const g = findGeneral(state, gid);
  if (!g?.train) return fail("该武将不在训练");
  g.train = null;
  news(state, `${GENERAL[g.id].name} 中止训练`);
  return ok();
}

function activeTrainers(state) {
  return TRAINERS.filter((row) => (state.trainers?.[row.id] || 0) > 0 && row.id !== "zhangxingcai");
}

function consumeTrainers(state) {
  for (const row of activeTrainers(state)) {
    state.trainers[row.id] = Math.max(0, state.trainers[row.id] - 1);
  }
}

export function openTrainer(state, id, pay = "soul") {
  const row = TRAINER[id];
  if (!row) return fail("没有这位训练师");
  if ((state.buildings.main || 1) < row.need) return fail(`府城 ${row.need} 级后可请${row.name}`);
  if ((state.trainers?.[id] || 0) > 0) return fail(`${row.name}还有 ${state.trainers[id]} 次没用完`);
  state.trainers = state.trainers || {};
  if (pay === "gold") {
    if (state.res.gold < row.gold) return fail(`金币开启需要 ${row.gold} 金`);
    state.res.gold -= row.gold;
  } else {
    let cost = row.soul;
    const xing = state.trainers.zhangxingcai || 0;
    if (id !== "zhangxingcai" && xing > 0) cost = Math.max(1, Math.floor(cost * 0.9));
    if ((state.res.soul || 0) < cost) return fail(`需要 ${cost} 将魄`);
    state.res.soul -= cost;
    if (id !== "zhangxingcai" && xing > 0) state.trainers.zhangxingcai = xing - 1;
  }
  state.trainers[id] = row.uses;
  news(state, `${row.name}入驻演武，可用 ${row.uses} 次`);
  return ok({ text: `${row.name}已开启`, uses: row.uses });
}

function oneRush(state, g, baseXp, rng, payMerit) {
  const rows = activeTrainers(state);
  let xp = baseXp;
  let xpBonus = 0;
  let critChance = 0;
  let critMult = 1.5;
  let soulBonus = 0;
  let soulDouble = 0;
  let tokenChance = 0;
  let tokenCount = 0;
  let cdCut = 0;
  let doubleChance = 0;
  for (const row of rows) {
    xpBonus += row.xp || 0;
    critChance += row.critChance || 0;
    if (row.critMult) critMult = Math.max(critMult, row.critMult);
    soulBonus += row.soulBonus || 0;
    soulDouble = Math.max(soulDouble, row.soulDouble || 0);
    if ((row.tokenChance || 0) > tokenChance) {
      tokenChance = row.tokenChance;
      tokenCount = row.token || 0;
    }
    cdCut += row.cdCut || 0;
    doubleChance = Math.max(doubleChance, row.doubleChance || 0);
  }
  xp = Math.floor(xp * (1 + xpBonus));
  const crit = critChance > 0 && rng() < Math.min(0.85, critChance);
  if (crit) xp = Math.floor(xp * critMult);
  const ups = grantXp(state, g, xp);
  let soul = rollInt(rng, SOUL_MIN, SOUL_MAX);
  soul = Math.floor(soul * (1 + soulBonus));
  if (soulDouble > 0 && rng() < soulDouble) soul *= 2;
  state.res.soul = (state.res.soul || 0) + soul;
  let tokens = 0;
  if (tokenCount && rng() < tokenChance) {
    tokens = tokenCount;
    state.res.tokens = (state.res.tokens || 0) + tokens;
  }
  consumeTrainers(state);
  return { xp, ups, soul, tokens, crit, cdCut, doubleChance, payMerit };
}

export function rush(state, gid) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  if (bankFull(state, "rush")) return fail("突飞冷却已满，请等待或花费金币消除");
  const drill = state.buildings.drill || 1;
  const cost = rushCost(drill);
  const baseXp = rushXp(drill, state.buildings.drill2 || 0);
  const useToken = (state.res.tokens || 0) > 0;
  if (!useToken && state.res.merit < cost) return fail(`军功不足（需要 ${cost}）`);
  if (useToken) state.res.tokens -= 1;
  else state.res.merit -= cost;
  const rng = mulberry32(hashStr(`rush:${gid}:${state.abs}:${state.stats.trains}`));
  const first = oneRush(state, g, baseXp, rng, !useToken);
  let extra = null;
  if (first.doubleChance > 0 && rng() < first.doubleChance) {
    extra = oneRush(state, g, baseXp, rng, false);
  }
  const add = Math.max(0, addedCooldown("rush") - first.cdCut);
  state.cd.rush = cdLeft(state, "rush") + add;
  state.stats.trains += 1;
  bump(state,"train");
  const xp = first.xp + (extra?.xp || 0);
  const ups = grantXp(state, g, 0);
  news(state, `${GENERAL[g.id].name} 突飞猛进，经验 +${xp}，将魄 +${first.soul + (extra?.soul || 0)}${ups ? `，升至 ${g.level} 级` : ""}`);
  refreshQuest(state);
  return ok({ xp: first.xp, ups: first.ups, soul: first.soul + (extra?.soul || 0), extra: extra?.xp || 0 });
}

export function cultivate(state, gid, stat, tier) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  if (!["lead", "courage", "intel"].includes(stat)) return fail("没有这项属性");
  const names = { lead: "统", courage: "勇", intel: "智" };
  const gain = cultivateGain(tier);
  const baseStat = GENERAL[g.id]?.[stat] || 0;
  const cap = statCap(g.level, tier === "strong" || tier === "supreme" ? tier : "steady", baseStat);
  if (g[stat] >= cap) return fail(`${names[stat]}已达此法上限 ${cap}`);
  const real = Math.min(gain, cap - g[stat]);
  if (tier === "strong") {
    if (state.res.gold < 2) return fail("加强培养需要 2 金");
    state.res.gold -= 2;
  } else if (tier === "supreme") {
    if (state.res.gold < 20) return fail("至尊培养需要 20 金");
    state.res.gold -= 20;
  } else {
    const merit = 4 * state.buildings.main;
    if (state.res.merit < merit) return fail(`稳固培养需要 ${merit} 军功`);
    state.res.merit -= merit;
  }
  g[stat] += real;
  bump(state, "cultivate");
  news(state, `${GENERAL[g.id].name} 的${names[stat]} +${real}`);
  return ok({ gain: real });
}

// A veteran can teach a much lower-level officer without transferring gear,
// XP or troops. Leave several levels before the next rebirth: lessons alone
// cannot drive a cycle of rebirths. The displayed price is checked on commit.
export function lessonQuote(s,gid){
  const g=findGeneral(s,gid);
  if(!g||s.buildings.main<12)return null;
  const teacher=s.generals.reduce((best,x)=>x!==g&&(!best||x.level>best.level)?x:best,null);
  if(!teacher)return null;
  const level=Math.min(teacher.level,s.buildings.main,105);
  const target=Math.min(level-Math.max(2,Math.ceil(level*.08)),g.reborn?rebirthNeed(g.reborn)-5:105);
  const gap=target-g.level;
  if(gap<4)return null;
  let xp=-Math.floor(g.xp);
  for(let lv=g.level;lv<target;lv++)xp+=xpNeed(lv);
  if(xp<=0)return null;
  const cost={merit:gap*24,silver:gap*80};
  const token=[teacher.id,g.level,target].join("/");
  return {target,xp,cost,teacher:teacher.id,token,
    title:"传习 · "+gName(gid)+"　"+g.level+" → "+target+" 级",
    detail:gName(teacher.id)+"亲授兵法。需军功 "+cost.merit+"、银 "+cost.silver+"。师将经验与装备不变。"+(g.reborn?"转生武将须自练最后五级。":"")};
}
export function teachOfficer(s,gid,token){
  const lesson=lessonQuote(s,gid);
  if(!lesson||token!==lesson.token)return fail("等级已变，请重新查看传习");
  if(!pay(s,lesson.cost))return fail("传习需要军功 "+lesson.cost.merit+"、银 "+lesson.cost.silver);
  const g=findGeneral(s,gid);
  grantXp(s,g,lesson.xp);
  s.stats.trains++;
  bump(s,"train");
  const text=gName(lesson.teacher)+"传授兵法，"+gName(gid)+"升至 "+g.level+" 级";
  news(s,text);
  refreshQuest(s);
  return ok({text});
}
export function rebirthPreview(state,gid) {
  const g=findGeneral(state,gid);
  if(!g)return null;
  const need=rebirthNeed(g.reborn||0);
  return {need,ready:g.level>=need,star:Math.max(g.star||0,state.buildings.main-50)};
}

export function rebirth(state, gid) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  const need = rebirthNeed(g.reborn || 0);
  if (g.level < need) return fail(`需达到 ${need} 级`);
  g.star = Math.max(g.star || 0, Math.max(0, state.buildings.main - 50));
  g.level = 1;
  g.xp = 0;
  g.reborn = (g.reborn || 0) + 1;
  g.train = null;
  g.troops = maxTroops(state, g);
  news(state, `${GENERAL[g.id].name} 转生，将星 ${g.star}，下次需 ${rebirthNeed(g.reborn)} 级`);
  return ok();
}

export function pickForm(state, id) {
  const def = FORMATION[id];
  if (!def) return fail("没有这个阵法");
  const strategy = state.buildings.strategy || 0;
  if (strategy < def.unlock) return fail(`幕府 ${def.unlock} 级后开放`);
  if ((state.forms[id] || 0) < 1) return fail("此阵尚未研习");
  alignFormation(state,id);
  state.formation.armed = false;
  return ok();
}

export function place(state, gid, pos) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  const slots = { ...state.formation.slots };
  if (!Number.isInteger(pos) || pos < 0 || pos > 9) return fail("阵位无效");
  if (pos && !seatsFor(state.formation.id).includes(pos)) return fail("此处不属当前阵型，请选亮起的阵位");
  const origin = Object.keys(slots).find(k => slots[k] === gid);
  const outgoing = slots[pos];
  if (origin && Number(origin) === pos) return ok();
  if (origin) {
    if (pos && slots[pos]) slots[origin] = slots[pos];
    else delete slots[origin];
  }
  if (pos) {
    const cap = fieldLimit(state);
    if (!slots[pos] && Object.keys(slots).length >= cap) return fail(`此阵当前可上阵 ${cap} 人`);
    slots[pos] = gid;
  }
  state.formation.slots = slots;
  refreshReserves(state,!origin && outgoing ? [outgoing] : []);
  state.formation.armed = false;
  return ok();
}

// The scout board can reorder only the troops already in the field.
// Commit its draft atomically after applying the normal formation rules.
export function adoptPositions(state, slots) {
  const roster = Object.values(state.formation.slots).sort();
  if (!slots || Array.isArray(slots) || typeof slots!=="object" ||
      !Object.keys(slots).every(k=>/^[1-9]$/.test(k)) ||
      Object.keys(slots).length!==roster.length ||
      Object.values(slots).sort().some((id,i)=>id!==roster[i])) return fail("请只调整出阵武将的位置");
  const draft = {...state, formation:{...state.formation, slots:{...slots}},news:[...state.news]};
  const result = arm(draft);
  if (!result.ok) return result;
  state.formation = draft.formation;
  state.news = draft.news;
  return ok();
}

export function arm(state) {
  const level = state.forms[state.formation.id] || 0;
  if (level < 1) return fail("此阵尚未研习");
  const ids = Object.values(state.formation.slots);
  if (!ids.length) return fail("阵中无人");
  const cap = fieldLimit(state);
  if (Object.keys(state.formation.slots).some(p=>!seatsFor(state.formation.id).includes(+p))) return fail("阵位与阵型不符");
  if (ids.length > cap) return fail(`此阵当前只能上阵 ${cap} 人`);
  state.formation.armed = true;
  news(state, `默认阵型设为${FORMATION[state.formation.id].name}`);
  return ok();
}

export function buy(state, tplId) {
  const tpl = ITEM[tplId];
  if (!tpl) return fail("市肆没有这样东西");
  const featured = featuredNow(state);
  if (!tpl.shop && featured?.id !== tpl.id) return fail("今日不售此物");
  if (state.res.silver < tpl.price) return fail("银币不足");
  state.res.silver -= tpl.price;
  addItem(state, tpl.id);
  if (tpl.slot === "weapon") state.stats.weapons += 1;
  news(state, `购入${tpl.name}`);
  refreshQuest(state);
  return ok();
}

export function featuredNow(state) {
  return featuredItem(state.dayKey);
}

export function sell(state, uid) {
  const idx = state.bag.indexOf(uid);
  const item = itemOf(state, uid);
  if (idx < 0 || !item) return fail("行囊里没有这件装备");
  const tpl = ITEM[item.tpl];
  const value = Math.floor(tpl.price * 0.45 * (1 + item.enhance * 0.05));
  if (value + state.res.silver > silverCap(state.buildings.main,state.buildings.vault || 0)) return fail("帑藏已满，出售前请腾出空间");
  state.bag.splice(idx, 1);
  delete state.items[uid];
  gainSilver(state, value);
  news(state, `出售${tpl.name}，获得银币 ${value}`);
  return ok({ value, text: "获得 " + value + " 银" });
}

export function equip(state, gid, uid) {
  const g = findGeneral(state, gid);
  const item = itemOf(state, uid);
  if (!g || !item) return fail("无法装备");
  const idx = state.bag.indexOf(uid);
  if (idx < 0) return fail("这件装备不在行囊");
  const tpl = ITEM[item.tpl];
  const prev = g.equip[tpl.slot];
  state.bag.splice(idx, 1);
  if (prev) state.bag.push(prev);
  g.equip[tpl.slot] = uid;
  if (g.troops > maxTroops(state, g)) g.troops = maxTroops(state, g);
  if (tpl.slot === "weapon") state.stats.equips += 1;
  news(state, `${GENERAL[g.id].name} 装备${tpl.name}`);
  refreshQuest(state);
  return ok();
}

export function unequip(state, gid, slot) {
  const g = findGeneral(state, gid);
  if (!g?.equip[slot]) return fail("该栏为空");
  state.bag.push(g.equip[slot]);
  g.equip[slot] = null;
  if (g.troops > maxTroops(state, g)) g.troops = maxTroops(state, g);
  return ok();
}

export function enhanceItem(state, uid) {
  const item = itemOf(state, uid);
  if (!item) return fail("没有这件装备");
  const tpl = ITEM[item.tpl];
  const cost = enhanceCost(tpl.price, QUALITY[tpl.quality].mul, item.enhance);
  if (state.res.silver < cost) return fail(`需要银币 ${cost}`);
  state.res.silver -= cost;
  bump(state, "enhance");
  const rate = state.buildings.main <= 10 ? 1 : magicRate(state.abs, state.magicBoostUntil);
  const rng = mulberry32(hashStr(`enh:${uid}:${item.enhance}:${state.enhanceNonce++}`));
  const success = rng() < rate;
  if (success) {
    item.enhance += 1;
    news(state, `${tpl.name} 强化成功，现为${enhanceLabel(item.enhance)}`);
    return ok({ success: true, rate, cost });
  }
  if (item.enhance >= 6) item.enhance -= 1;
  news(state, `${tpl.name} 强化失败`);
  return ok({ success: false, rate, cost });
}

export function boostMagic(state) {
  if (state.res.gold < 2) return fail("需要 2 金");
  state.res.gold -= 2;
  state.magicBoostUntil = state.abs + 30;
  news(state, "以金币推高魔力，30 分钟内不低于 92%");
  return ok();
}

export function delegate(state, kind, tier) {
  if (state.delegate) return fail("已有委派在途");
  const shopOk = state.buildings.main >= 30 && ((state.buildings.shop || 0) >= 21 || (state.buildings.market || 0) >= 21);
  if (!shopOk) return fail("府城 30 级，且市肆或米市达到 21 级后开放委派");
  if (kind !== "horse" && kind !== "cloak") return fail("只能委派马商或披风商");
  const tierN = [1, 2, 3].includes(tier) ? tier : 1;
  const cost = tierN === 1 ? { silver: 1500 } : tierN === 2 ? { silver: 4000 } : { gold: 8 };
  const minutes = tierN === 1 ? 40 : tierN === 2 ? 70 : 50;
  if (!pay(state, cost)) return fail("资源不足");
  state.delegate = { kind, tier: tierN, until: state.abs + minutes };
  news(state, `委派${kind === "horse" ? "马商" : "披风商"}出发`);
  return ok();
}

export function enchantItem(state, uid, jade) {
  const item = itemOf(state, uid);
  if (!item) return fail("没有这件装备");
  if ((state.buildings.smith || 0) < 100) return fail("冶坊需达到 100 级");
  const rate = magicRate(state.abs, state.magicBoostUntil);
  if (rate < 0.9) return fail("魔力不足 90%，此时不可魔化");
  const spend = [1, 3, 6].includes(jade) ? jade : 1;
  if (state.res.jade < spend) return fail("玉石不足");
  state.res.jade -= spend;
  const cap = 1 + Math.floor((state.buildings.smith || 0) / 20);
  const rolls = spend >= 6 ? 3 : spend >= 3 ? 2 : 1;
  const rng = mulberry32(hashStr(`enc:${uid}:${state.enhanceNonce++}`));
  const stats = ["lead", "courage", "intel"];
  let gained = 0;
  for (let i = 0; i < rolls; i++) {
    if (rng() > 0.72) continue;
    const stat = stats[Math.floor(rng() * 3)];
    const total = (item.ench.lead || 0) + (item.ench.courage || 0) + (item.ench.intel || 0);
    if (total >= cap) break;
    item.ench[stat] += 1;
    gained += 1;
  }
  if (gained === 0 && spend >= 3) state.res.jade += 1;
  const tpl = ITEM[item.tpl];
  news(state, gained ? `${tpl.name} 魔化，附加属性 +${gained}` : `${tpl.name} 魔化没有成色`);
  return ok({ gained });
}

function formationMods(state) {
  const mods = blankMods();
  const id = state.formation.id;
  const def = FORMATION[id];
  const level = state.forms[id] || 0;
  if (!def || level <= 0) return mods;
  if (["block", "dodge", "crit", "counter", "normal", "tactic", "scheme", "defense"].includes(def.stat)) {
    mods[def.stat] = def.base + def.step * (level - 1);
  }
  mods.status = formDamageBonus(level);
  return mods;
}

function troopBundle(klass, level) {
  const base = TROOP_POWER[klass] || TROOP_POWER.infantry;
  const grow = Math.max(0, (level || 1) - 1) * TROOP_PER_LEVEL;
  return {
    atk: base.atk + grow,
    def: base.def + grow,
    tAtk: base.tAtk + Math.floor(grow * 0.8),
    tDef: base.tDef + Math.floor(grow * 0.8),
    sAtk: base.sAtk + Math.floor(grow * 0.5),
    sDef: base.sDef + Math.floor(grow * 0.5),
    atkCoef: base.atkCoef,
    defCoef: base.defCoef,
  };
}

function techBundle(state) {
  return {
    bingqi: state.techs.bingqi || 0,
    kaijia: state.techs.kaijia || 0,
    chongfeng: state.techs.chongfeng || 0,
    liedui: state.techs.liedui || 0,
    gongcheng: state.techs.gongcheng || 0,
    zhencha: state.techs.zhencha || 0,
  };
}

export function makePlayerUnit(state, g, pos) {
  const d = GENERAL[g.id];
  const gear = gearOf(state, g);
  const rank = rankOf(state.res.prestige, state.nation);
  const form = formationMods(state);
  const capacity = maxTroops(state, g);
  const max = state.buildings.main < LOSS_LEVEL ? capacity : Math.max(1, g.troops);
  // Reinforcement matters when a detachment marches at less than a fifth
  // strength. Keep in-battle healing capped at the number that set out.
  const strength = Math.min(1, 5 * max / Math.max(1, capacity));
  return wakeUnit({
    uid: g.id,
    id: g.id,
    name: d.name,
    art: d.art,
    pos,
    level: g.level,
    lead: g.lead + gear.ench.lead,
    courage: g.courage + gear.ench.courage,
    intel: g.intel + gear.ench.intel,
    tech: techBundle(state),
    gear: { weapon: gear.weapon, armor: gear.armor, horse: gear.horse, cloak: gear.cloak, book: gear.book },
    troop: troopBundle(d.klass, g.level),
    star: troopStar(g.level, g.star || 0),
    klass: d.klass,
    role: d.role,
    skill: d.skill,
    traits: { ...d.traits },
    form,
    formStatus: form.status || 0,
    reborn: g.reborn || 0,
    outgoing: strength * (1 + (rank.dmg || 0)) * (state.battleBuff || 1),
    takenMul: 1 - (rank.red || 0),
    hp: max,
    maxHp: max,
    morale: 0,
  },g);
}

export function makeNpc(who, level, pos, hp, heals) {
  const d = GENERAL[who];
  const max = hp || troopMax({ level });
  const form = blankMods();
  return {
    uid: `${who}@${pos}`,
    npc: true,
    healsLeft: heals,
    id: d.id,
    name: d.name,
    art: d.art,
    pos,
    level,
    lead: growStat(d.lead, level),
    courage: growStat(d.courage, level),
    intel: growStat(d.intel, level),
    tech: { bingqi: 0, kaijia: 0, chongfeng: 0, liedui: 0, gongcheng: 0, zhencha: 0 },
    gear: { weapon: 0, armor: 0, horse: 0, cloak: 0, book: 0 },
    troop: troopBundle(d.klass, level),
    star: 0,
    klass: d.klass,
    role: d.role,
    skill: d.skill,
    traits: { ...d.traits },
    form,
    formStatus: 0,
    reborn: 0,
    outgoing: 1,
    takenMul: 1,
    hp: max,
    maxHp: max,
    morale: 0,
  };
}

function seatRecruit(state, gid) {
  const cap = fieldLimit(state);
  const slots = { ...state.formation.slots };
  const taken = new Set(Object.keys(slots).map((key) => Number(key)));
  const name = gName(gid);
  if (Object.keys(slots).length >= cap) {
    refreshReserves(state);
    news(state, `${name} 归降。默认阵已满，可到演武替换`);
    return;
  }
  const pos = seatsFor(state.formation.id).find((p) => !taken.has(p));
  if (pos == null) {
    news(state, `${name} 归降`);
    return;
  }
  slots[pos] = gid;
  state.formation.slots = slots;
  refreshReserves(state);
  state.formation.armed = true;
  news(state, `${name} 归降，已编入默认阵`);
}

export function recruitGeneral(state, id) {
  const d = GENERAL[id];
  if (!d || d.foe || d.starter) return fail("不能招募");
  if (findGeneral(state, id)) return fail("已在营中");
  if (d.prestige) {
    if (!state.nation) return fail("先选定国家");
    if (d.nation !== state.nation) return fail("这是别国的威望将");
    if (state.res.prestige < d.prestige) return fail(`需要威望 ${d.prestige}（${rankOf(d.prestige, state.nation).name}）`);
  } else {
    if (!state.offers?.[id]) return fail("尚未击败，不能招募");
    const price = d.silver || 0;
    if (state.res.silver < price) return fail(`需要 ${price} 银`);
    if (price) state.res.silver -= price;
  }
  return joinArmy(state, d);
}

// The local 酒馆 save can invite any named officer, including a defender.
// This does not change the campaign's silver, nation or prestige checks.
export function enlistCompanion(state, id) {
  const d = Object.hasOwn(GENERAL,id) && GENERAL[id];
  if (!state.tavern || !d || d.detachment || findGeneral(state,id)) return fail("不可邀约");
  return joinArmy(state, d);
}

function joinArmy(state,d) {
  const id = d.id;
  const ng = makeGeneral(id);
  ng.troops = maxTroops(state, ng);
  state.generals.push(ng);
  if (state.offers) delete state.offers[id];
  seatRecruit(state, id);
  refreshQuest(state);
  return ok({ text: `${d.name} 归入帐下` });
}

export function roadBlock(state, node) {
  const names = (node?.req || [])
    .filter((id) => !state.cleared[id])
    .map((id) => NODE[id]?.name)
    .filter(Boolean);
  if (!names.length) return "";
  return `前路未清，须先击败${names.join("、")}`;
}

export function winterReason(state, kind) {
  const season = seasonOf(state.abs);
  if (season.pvp) return "";
  const c = clock(state.abs);
  const when = `${c.year}年冬 ${String(c.hh).padStart(2, "0")}:${String(c.mm).padStart(2, "0")}，下一次交春在 05:00`;
  const lines = {
    war: `${when}。冬季不能国战，大军不出塞。`,
    rank: `${when}。冬季不能竞技，演武封冻。`,
    lord: `${when}。冬季不能攻打地区城池，寒冬封路。`,
    farm: `${when}。冬季不能夺田，农田已经停产。`,
    mine: `${when}。冬季不能新占银矿，已占的矿只按八成出银。`,
    vassal: `${when}。冬季不能征服，寒冬封路。`,
  };
  return lines[kind] || `${when}。冬季不能夺田、夺矿或征服。`;
}

export function questCopy(state) {
  const q = MAIN_QUESTS[state.quest?.index];
  if (!q) return { title: "城中无事", line: "主线已经走完。先把城池料理妥当。" };
  if (state.quest.ready) return { title: `可交付 · ${q.title}`, line: `「${q.title}」已经完成，可以交付。` };
  return { title: q.title, line: q.hint || q.title };
}

export function squad(state) {
  const team=Object.entries(state.formation.slots);
  if (team.length>fieldLimit(state)||team.some(([p])=>!seatsFor(state.formation.id).includes(+p))) return {error:"请重新确认阵位与出阵人数"};
  if (!state.formation.armed) return { error: "请先在演武布阵，并设为默认" };
  const units = [];
  for (const [pos, gid] of Object.entries(state.formation.slots)) {
    const g = findGeneral(state, gid);
    if (!g) continue;
    if (state.buildings.main >= LOSS_LEVEL && g.troops <= 0) continue;
    units.push(makePlayerUnit(state, g, Number(pos)));
  }
  if (!units.length) return { error: "上阵武将没有兵力，请到军营补充" };
  return { units };
}

function applyCasualties(state, ended) {
  for (const g of state.generals) {
    const unit = ended.find((u) => u.uid === g.id);
    if (!unit) continue;
    const max = maxTroops(state, g);
    if (state.buildings.main < LOSS_LEVEL) g.troops = max;
    else g.troops = Math.max(0, Math.min(max, unit.hp));
  }
}

export function battleFace(u) {
  return { uid:u.uid,id:u.id,name:u.name,art:u.art,pos:u.pos,hp:u.hp,maxHp:u.maxHp,klass:u.klass,
    morale:u.morale||0,role:u.role,skill:u.skill,discipline:u.discipline,awake:u.awake,path:u.path };
}
export function encounterSeed(tag,nonce,left,right) {
  const armyKey = units => units.map(u => [u.uid,u.level,u.pos,u.hp].join(":")).join(",");
  return hashStr([tag,nonce,armyKey(left),armyKey(right)].join("|"));
}
export function scoutOpening(state,node,slots) {
  const scout={...state,formation:{...state.formation,armed:true,slots}};
  const side=squad(scout);
  if(side.error)return null;
  const right=sectorDefense(node.id,side.units,defendersFor(node));
  const seed=encounterSeed("campaign",state.battleNonce+1,side.units,right);
  return {left:side.units,right,log:simulate(side.units,right,seed,1).log};
}
export function rememberReport(state,entry) {
  state.reports.unshift(entry);
  if(state.reports.length>12)state.reports.length=12;
  // A full expedition can run seven times. Ordinary combat keeps five replays.
  state.reports.forEach((row,index)=>{
    if(row.snapshot && index>=(row.snapshot.raid?7:5)) delete row.snapshot;
  });
}
function fightUnits(state, enemies, title, tag, sector="") {
  if (state.result) return fail("请先关闭上一场战报");
  const season = seasonOf(state.abs);
  if (tag !== "campaign" && tag !== "legion" && tag!=="defense" && tag!=="summit" && !season.pvp) return fail("寒冬禁止夺田、夺矿与征服");
  const side = squad(state);
  if (side.error) return fail(side.error);
  if(tag==="defense")applyPortOrder(sector.order,sector.lane,side.units,enemies);
  else if(tag==="summit"){
    if(sector.guest)side.units.push(sector.guest);
  }else if(sector)sectorDefense(sector,side.units,enemies);
  const spent = tag === "legion"
    ? { free: true, keep: true }
    : tag === "campaign" && state.freeCampaign > 0
      ? (state.freeCampaign -= 1, { free: true })
      : (state.res.orders < 1 ? null : (state.res.orders -= 1, { free: false }));
  if (!spent) return fail("军令不足");
  state.battleNonce += 1;
  // Translation and display names must never decide a fight.
  const seed = encounterSeed(tag,state.battleNonce,side.units,enemies);
  const sim = simulate(side.units, enemies, seed);
  const win = sim.winner === "attacker";
  const draw = sim.winner === "draw";
  state.stats.battles += 1;
  if (win) state.stats.wins += 1;
  if (!win && state.buildings.main < ORDER_LOSS_LEVEL && !spent.keep) {
    if (spent.free) state.freeCampaign += 1;
    else state.res.orders += 1;
  }
  applyCasualties(state, sim.A);
  const face = battleFace;
  const left = side.units.map(face);
  const right = enemies.map(face);
  rememberReport(state,{
    abs: state.abs,
    title,
    win, draw,
    lines: sim.log.slice(-14).map((l) => l.text),
    snapshot: {
      kind: "battle",
      title,
      win, draw,
      rounds: sim.rounds,
      events: sim.log,
      lines: sim.log.map((l) => l.text),
      rewards: [],
      recruited: null,
      replay: true,
      left,
      right,
    },
  });

  return ok({ sim, win, draw, seed, spent, left, right });
}

// Battle settlement stays on the same path as ordinary campaign battles.
// First clears fund the captured works. Replaying only improves a star score.
export function holdJiangling(state,index,lane,order){
  const w=Number.isInteger(index)?DEFENSE[index]:null;
  const block=portLock(state,w,lane,order);
  if(block)return fail(block);
  const title="江陵 · "+w.name;
  const fight=fightUnits(state,portFoes(w,makeNpc),title,"defense",{order,lane});
  if(!fight.ok)return fight;
  const stars=portStars(fight),first=fight.win&&index===defended(state);
  const rewards=[];
  if(fight.win){
    const r=state.jiangling??={version:1,stars:[]};
    r.stars[index]=Math.max(stars,r.stars[index]||0);
    bump(state,"campaign");
    if(first){
      const veterans=new Set(fight.left.map(u=>u.id));
      const grant=portXp(w);
      for(const g of state.generals)if(veterans.has(g.id))grantXp(state,g,grant);
      rewards.push(...giveReward(state,portSpoils(w)),"出阵经验 "+grant);
      if(w.restore>state.buildings.main)rewards.push("可修复府城至 "+w.restore+" 级");
    }
  }
  const note=portNote(w,lane,order)+" · "+(fight.win?"★".repeat(stars)+(first?" 初捷":" 再战"):"失守");
  const record={...battleResult(state,{...fight,title},rewards),stage:"jiangling",portStage:index,
    raidNote:note,serial:state.battleNonce};
  state.result=record;
  state.reports[0].snapshot={...record,replay:true};
  news(state,w.name+" · "+note);
  refreshQuest(state);
  return ok({stars,first});
}

// A guest fights once, receives no permanent XP and never enters the roster.
// Each newly defeated captain raises the limit and funds one tier of works.
export function challengeBanner(s,index,ally=""){
  const w=Number.isInteger(index)?DUELS[index]:null;
  const block=summonLock(s,w,ally);
  if(block)return fail(block);
  const guest=guestUnit(s,w,ally,makeNpc);
  if(ally&&!guest)return fail("阵中没有接应援将的位置");
  const title="问鼎 · "+w.name;
  const fight=fightUnits(s,crownGuard(s,w,makeNpc),title,"summit",{guest});
  if(!fight.ok)return fight;
  const stars=crownGrade(fight),prior=summitMark(s,index),first=fight.win&&!prior;
  const rewards=[];
  if(fight.win){
    bump(s,"campaign");
    if(first){
      const prize=crownReward(s,w);
      const track=s.crown??={version:1,marks:[]};
      track.marks.push({i:index,stars,rounds:fight.sim.rounds});
      const active=new Set(fight.left.map(u=>u.uid));
      for(const g of s.generals)if(active.has(g.id))grantXp(s,g,prize.xp);
      for(let lv=s.buildings.main+1;lv<=prize.next;lv++)applyBuild(s,"main",lv);
      for(const f of prize.facilities)applyBuild(s,f.id,f.target);
      rewards.push("府城 "+prize.next+" 级",...prize.facilities.map(f=>f.name+" "+f.target+" 级"),
        "结盟 "+GENERAL[w.boss].name,...giveReward(s,prize.spoils));
    }else{
      const best=Math.max(prior.stars,stars);
      prior.rounds=Math.min(fight.sim.rounds,prior.rounds);
      if(best>prior.stars)rewards.push("星级提升至 "+best);
      prior.stars=best;
    }
  }
  const line=crownLine(w,ally)+" · "+(fight.win?"★".repeat(stars):"退兵");
  s.result={...battleResult(s,{...fight,title},rewards),stage:"summit",challenge:index,
    raidNote:line,serial:s.battleNonce,guest:ally,first};
  s.reports[0].snapshot={...s.result,replay:true};
  news(s,w.name+" · "+line);
  refreshQuest(s);
  return ok({stars,first});
}

// Town improvements are optional. They come from recaptured facilities and
// are proportional to the farthest line held, never to the number of retries.
export function acceptWorks(state){
  const plan=repairPlan(state);
  if(state.result||state.pending||!plan.length)return fail("当前没有待修复的城防");
  for(const {id,from,target} of plan){
    if(id==="main")for(let lv=from+1;lv<=target;lv++)applyBuild(state,id,lv);
    else applyBuild(state,id,target);
  }
  refreshQuest(state);
  const text="江陵修复 · "+worksSummary(plan);
  news(state,text);
  return ok({text});
}

function inCampaignLock(state) {
  const minute = clock(state.abs).clockMin;
  return CAMPAIGN_LOCK_WINDOWS.some(([start, end]) => minute >= start && minute < end);
}

export function campaignBlock(state, nodeId) {
  const node = NODE[nodeId];
  if (!node || node.kind === "locked") return "此处尚不可攻";
  const faction = FACTIONS.find((f) => f.id === node.faction);
  const gate = campaignGate(state, node.faction);
  if (gate) return gate;
  const road = roadBlock(state, node);
  if (road) return road;
  if ((node.kind === "leader" || node.kind === "boss") && state.cleared[node.id]) return "此部已破，不能再战";
  if (node.kind === "elite" && (!faction?.needNation || state.cleared[node.id]) && (state.eliteUses[node.id] || 0) >= (node.eliteLimit || 1)) {
    return "本轮精英可攻击次数已尽，等待下一次刷新";
  }
  if (bankFull(state, "campaign")) return "征战冷却已满，请等待或花费金币消除";
  if (inCampaignLock(state) && cdLeft(state, "campaign") > 0) return "精英刷新前后，有征战冷却时不能连续出征";
  return "";
}

// The scouting exercise may borrow the opposition without issuing an order.
export function defendersFor(node) {
  return node.enemies.map(e=>makeNpc(e.who,e.level,e.pos,e.hp,e.heals));
}

export function campaignFight(state, nodeId) {
  const blocked = campaignBlock(state, nodeId);
  if (blocked) return fail(blocked);
  const node = NODE[nodeId];
  const faction = FACTIONS.find(f => f.id === node.faction);
  const enemies = defendersFor(node);
  const fought = fightUnits(state, enemies, node.name, "campaign",node.id);
  if (!fought.ok) return fought;
  state.lastFront = node.faction;
  state.cd.campaign = cdLeft(state, "campaign") + addedCooldown("campaign", 0, state.daily.campaigns || 0);
  state.daily.campaigns = (state.daily.campaigns || 0) + 1;
  const first = !state.cleared[node.id];
  // Preserve the existing farming limit. A failed first clear on a new front
  // still costs cooldown and troops, but does not lock the player out.
  if (node.kind === "elite" && !(faction?.needNation && first && !fought.win)) {
    state.eliteUses[node.id] = faction?.needNation && first ? 1 : (state.eliteUses[node.id] || 0) + 1;
  }
  const reward = {};
  if (fought.win) {
    const scale = first ? 1 : 0.4;
    reward.silver = Math.floor((node.reward.silver || 0) * scale);
    reward.food = Math.floor((node.reward.food || 0) * scale);
    reward.merit = meritAfterLevelGap(Math.floor((node.reward.merit || 0) * scale), state.buildings.main, node.level);
    reward.prestige = Math.floor((node.reward.prestige || 0) * scale);
    if (first) {
      reward.gold = node.reward.gold || 0;
      reward.jade = node.reward.jade || 0;
      reward.gear = node.reward.gear;
    }
    state.cleared[node.id] = (state.cleared[node.id] || 0) + 1;
    bump(state, "campaign");
  }
  let offer = null;
  if (fought.win && first && node.reward.recruit && !findGeneral(state, node.reward.recruit)) {
    state.offers = state.offers || {};
    state.offers[node.reward.recruit] = true;
    offer = node.reward.recruit;
    const price = GENERAL[offer]?.silver || 0;
    news(state, `${gName(offer)} 可招募，需要 ${price} 银`);
  }
  const got = fought.win ? giveReward(state, reward) : [];
  state.result = {
    kind: "battle",
    title: `${state.lord} VS Lv.${node.level} ${node.name}`,
    nodeId,
    win: fought.win,
    draw: fought.draw,
    offer,
    rounds: fought.sim.rounds,
    events: fought.sim.log,
    lines: fought.sim.log.map((l) => l.text),
    rewards: got,
    recruited: null,
    repeat: !first && fought.win,
    left: fought.left,
    right: fought.right,
  };
  if (state.reports[0]?.snapshot) {
    state.reports[0].snapshot.rewards = got;
    state.reports[0].snapshot.nodeId = nodeId;
    state.reports[0].snapshot.recruited = null;
    state.reports[0].snapshot.offer = offer;
    state.reports[0].snapshot.title = state.result.title;
  }
  if (fought.win) news(state, `战胜 ${node.name}`);
  else if (fought.draw) news(state, `与 ${node.name} 战成平局`);
  else news(state, `兵败于 ${node.name}`);
  refreshQuest(state);
  return ok({ result: state.result });
}

function simpleBattle(state, title, enemyId, level, tag) {
  const enemies = [makeNpc(enemyId, level, 2)];
  const fought = fightUnits(state, enemies, title, tag);
  if (!fought.ok) return fought;
  return { ...fought, title };
}

export function conquerMine(state, id) {
  const locked = winterReason(state, "mine");
  if (locked) return fail(locked);
  const mine = MINES.find((m) => m.id === id);
  if (!mine) return fail("没有这座矿");
  if (state.buildings.main < mine.needMain) return fail(`府城 ${mine.needMain} 级可争夺`);
  if (state.region !== mine.region) return fail("不在该矿所在地区");
  if (state.mines[id]) return fail("已占此矿");
  const fought = simpleBattle(state, mine.name, mine.enemy, mine.level, "world");
  if (!fought.ok) return fought;
  if (fought.win) {
    state.mines[id] = true;
    bump(state, "mine");
    gainMerit(state, 20);
    news(state, `占领${mine.name}`);
  }
  state.result = battleResult(state, fought, fought.win ? [`占领${mine.name}`] : []);
  return ok();
}

export function abandonMine(state, id) {
  if (!state.mines[id]) return fail("并未占领");
  delete state.mines[id];
  news(state, "放弃银矿");
  return ok();
}

export function conquerFarm(state, id) {
  const locked = winterReason(state, "farm");
  if (locked) return fail(locked);
  const farm = NPC_FARMS.find((f) => f.id === id);
  if (!farm) return fail("没有这块田");
  if (state.buildings.main < farm.needMain) return fail(`府城 ${farm.needMain} 级可争夺`);
  if (state.npcFarms[id]) return fail("已占此田");
  const fought = simpleBattle(state, farm.name, farm.enemy, farm.level, "world");
  if (!fought.ok) return fought;
  if (fought.win) {
    state.npcFarms[id] = true;
    bump(state, "farm");
    news(state, `占领${farm.name}`);
  }
  state.result = battleResult(state, fought, fought.win ? [`占领${farm.name}`] : []);
  return ok();
}

export function dropFarm(state, id) {
  if (state.plots[id]) {
    state.plots[id] = false;
    news(state, "放弃农田");
    return ok();
  }
  if (state.npcFarms[id]) {
    delete state.npcFarms[id];
    state.res.prestige = Math.max(0, state.res.prestige - 20);
    news(state, "放弃田土，威望 -20");
    return ok();
  }
  return fail("并未占领");
}

export function takePlot(state, id) {
  const plot = PLOTS.find((p) => p.id === id);
  if (!plot) return fail("没有这块田");
  if (state.buildings.main < plot.need) return fail(`府城 ${plot.need} 级可开垦`);
  if (state.plots[id]) return fail("已在耕种");
  state.plots[id] = true;
  bump(state, "farm");
  news(state, `占领${plot.name}`);
  return ok();
}

function battleResult(state, fought, rewards) {
  return {
    kind: "battle",
    title: fought.title,
    win: fought.win,draw:fought.draw,
    rounds: fought.sim.rounds,
    events: fought.sim.log,
    lines: fought.sim.log.map((l) => l.text),
    rewards,
    recruited: null,
    left: fought.left,
    right: fought.right,
  };
}

export function dismissResult(state) {
  state.result = null;
  return ok();
}

export function subdueVassal(state, id) {
  const locked = winterReason(state, "vassal");
  if (locked) return fail(locked);
  const v = VASSALS.find((x) => x.id === id);
  if (!v) return fail("没有此人");
  if (state.vassals[id]) return fail("已是属臣");
  if (state.res.prestige < v.needPrestige) return fail(`威望达到 ${v.needPrestige} 可征服`);
  if (state.region !== v.region) return fail("人不在本郡");
  const owned = Object.keys(state.vassals).length;
  if (owned >= vassalCap(state.res.prestige)) return fail("属臣名额已满");
  const fought = simpleBattle(state, v.name, v.enemy, v.level, "world");
  if (!fought.ok) return fought;
  if (fought.win) {
    state.vassals[id] = true;
    bump(state, "attack");
    gainPrestige(state, 30);
    news(state, `${v.name} 称臣`);
  }
  state.result = battleResult(state, fought, fought.win ? [`${v.name} 称臣`] : []);
  return ok();
}

export function releaseVassal(state, id) {
  if (!state.vassals[id]) return fail("并非属臣");
  delete state.vassals[id];
  news(state, "放弃属臣");
  return ok();
}

export function claimMain(state) {
  if (!state.quest.ready) return fail("任务尚未完成");
  const q = MAIN_QUESTS[state.quest.index];
  if (!q) return fail("主线已尽");
  const got = giveReward(state, q.reward);
  state.quest.index += 1;
  news(state, `完成任务「${q.title}」`);
  refreshQuest(state);
  return ok({ got, title: q.title });
}

// Keep the legacy high-level pool. Before it opens, every assignment
// uses a building and an action available on the first day.
export function dailyOrders(state) {
  const tasks=state.daily.tasks||[
    {id:"camp-levy",type:"levy",name:"征收城税",need:1,stars:1,merit:15},
    {id:"camp-train",type:"train",name:"派武将训练",need:1,stars:1,merit:15},
    {id:"camp-win",type:"campaign",name:"征战获胜",need:1,stars:1,merit:25},
  ];
  // Land and vassals can be exhausted permanently. Give each finite order
  // a repeatable option with the same claim id, including on an older save.
  const alternatives={
    farm:["train","训练"],mine:["levy","征收"],attack:["campaign","征战获胜"],
  };
  return tasks.map(task=>{
    const extra=alternatives[task.type];
    const done=(state.daily.progress[task.type]||0)+(extra?state.daily.progress[extra[0]]||0:0);
    const progress=task.auto?task.need:Math.min(task.need,done);
    const claimed=!!state.daily.claimed[task.id];
    const name=extra?task.name+"或"+extra[1]:task.name;
    return {...task,name,go:extra?.[0]||task.type,progress,claimed,ready:!claimed&&progress>=task.need};
  });
}
export function claimDaily(state, id) {
  const task = dailyOrders(state).find((t) => t.id === id);
  if (!task) return fail("没有这个日常");
  if (state.daily.claimed[id]) return fail("已领取");
  if (!task.ready) return fail("尚未完成");
  const earned=gainMerit(state, task.merit);
  let book = null;
  if (task.book && ITEM[task.book]) {
    addItem(state, task.book);
    book = ITEM[task.book].name;
  }
  state.daily.claimed[id] = true;
  if (task.stars > (state.quest.bestStar || 0)) state.quest.bestStar = task.stars;
  news(state, `领取日常「${task.name}」`);
  return ok({book,text:`军功 +${earned}${book?" · "+book:""}`});
}

export function claimFaction(state, faction) {
  if (!factionDone(state, faction)) return fail("该势力尚未扫平");
  if (state.claimedFaction[faction]) return fail("奖励已领");
  const reward = FACTION_REWARDS[faction];
  const got = giveReward(state, reward);
  state.claimedFaction[faction] = true;
  const name = FACTIONS.find((f) => f.id === faction)?.name || faction;
  news(state, `领取${name}平定奖励`);
  return ok({ got });
}

export function claimSalary(state) {
  if (!state.nation) return fail("选定国家之后才有官职");
  if (state.daily.salary) return fail("今日俸禄已领");
  const rank = rankOf(state.res.prestige, state.nation);
  if (!rank.silver && !rank.gold) return fail("白身没有俸禄");
  state.daily.salary = true;
  const got = giveReward(state, { silver: rank.silver, gold: rank.gold });
  news(state, `领取${rank.name}俸禄`);
  return ok({ got, rank });
}

export function tradeFood(state, dir, qty, black = false, quotedAt = state.abs) {
  if ((state.buildings.market || 0) < 1) return fail("米市未开");
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n <= 0) return fail("数量无效");
  if (!Number.isInteger(quotedAt) || quotedAt > state.abs || state.abs - quotedAt > 20) return fail("报价已过期，请按现价重新确认");
  const price = grainPrice(quotedAt);
  const vol = marketVolume(state.buildings.market, state.techs.huozhi || 0);
  if (dir === "buy") {
    const p = black ? price * 2 : price;
    const cost = Math.ceil(n * p);
    if (!black && state.market.used + n > vol) return fail(`交易量不足，今日剩余 ${Math.max(0, vol - state.market.used)}`);
    if (state.res.silver < cost) return fail("银币不足");
    const room = foodCap(state.buildings.main, state.buildings.granary) - state.res.food;
    if (room < n) return fail("廒仓装不下");
    state.res.silver -= cost;
    state.res.food += n;
    if (!black) state.market.used += n;
  } else {
    if (state.res.food < n) return fail("粮食不足");
    if (state.market.used + n > vol) return fail("交易量不足");
    const income = Math.floor(n*price);
    if (income <= 0) return fail("数量过少，请增加卖出数量");
    if (state.res.silver + income > silverCap(state.buildings.main,state.buildings.vault || 0)) return fail("帑藏装不下这笔银币，请先腾出空间");
    state.res.food -= n;
    gainSilver(state, income);
    state.market.used += n;
  }
  bump(state, "trade");
  news(state, dir === "buy" ? `买入粮食 ${n}` : `卖出粮食 ${n}`);
  return ok({ price, text: (dir === "buy" ? "买入粮食 " : "卖出粮食 ") + n });
}

export function investCity(state) {
  if (state.abs < state.investReady) return fail(`投资冷却中，还需 ${state.investReady - state.abs} 分`);
  if (state.res.silver < 500) return fail("需要 500 银");
  state.res.silver -= 500;
  const gain = Math.max(8, Math.floor(4800 / Math.max(20, state.prosperity)));
  state.prosperity += 3;
  gainPrestige(state, gain);
  state.investReady = state.abs + 60;
  news(state, `投资${REGION[state.region].name}，繁荣 +3，威望 +${gain}`);
  return ok({ gain });
}

export function relocationPreview(state, regionId) {
  const dest = REGION[regionId];
  if (!Object.hasOwn(REGION,regionId)) return fail("没有这个地区");
  if(dest.id==="jiangling"&&!portOpen(state))return fail("平定汉中与淮南，在赤壁击破曹操帅舰后开放");
  if((dest.id==="jiangling"||state.region==="jiangling")&&(state.river?.run?.status==="active"||state.operation?.status==="active"||state.raid?.status==="active"))return fail("请先完成当前出征");
  if (dest.id === state.region) return fail("已在此地");
  if (dest.need && !factionDone(state, dest.need)) return fail("去路未开");
  if (dest.nation && state.nation !== dest.nation) return fail(state.nation ? "这是别国的城" : "先选定国家");
  if (state.buildings.main < dest.min) return fail(`府城达到 ${dest.min} 级后可迁入`);
  if (state.buildings.main > dest.max) return fail("等级已超过该地上限");
  const idx = REGIONS.findIndex((r) => r.id === dest.id);
  const cost = 800 * (idx + 1);
  if (state.res.silver < cost) return { ...fail(`迁移需要 ${cost} 银`), cost };
  return { ok:true,idx,cost,dest };
}

export function relocate(state, regionId) {
  const quote = relocationPreview(state,regionId);
  if (!quote.ok) return fail(quote.error);
  const {idx,cost,dest} = quote;
  state.res.silver -= cost;
  state.region = dest.id;
  state.prosperity = 80 + idx * 15;
  state.mines = {};
  state.npcFarms = {};
  news(state, `迁往${dest.name}。外地的矿与客田已经放弃。`);
  refreshQuest(state);
  return ok();
}

export function foundCorps(state) {
  if (state.corps) return fail("已经有军团");
  if (state.res.merit < 150) return fail("需要 150 军功");
  state.res.merit -= 150;
  state.corps = {
    level: 1, tax: 0, farm: 0, badge: 1, contrib: 0,
    members: [
      { name: state.lord, role: "军团长", contrib: 0, self: true },
      ...LEGION_MATES.map((m) => ({ ...m, contrib: 20 })),
    ],
  };
  news(state, "创立军团「义从」，四名同袍入团");
  return ok();
}

export function raiseCorps(state) {
  if (!state.corps) return fail("尚未创立军团");
  if (state.corps.level >= 10) return fail("军团已满级");
  const cost = 100 * state.corps.level;
  if (state.res.merit < cost) return fail(`需要 ${cost} 军功`);
  state.res.merit -= cost;
  state.corps.level += 1;
  news(state, `义从升至 ${state.corps.level} 级`);
  return ok();
}

export function raiseCorpsTech(state, which) {
  if (!state.corps) return fail("尚未创立军团");
  if (which !== "tax" && which !== "farm") return fail("没有这项军团科技");
  if (state.corps[which] >= 5) return fail("已满级");
  if (state.corps[which] >= state.corps.level) return fail("不能超过军团等级");
  const cost = 50 * (state.corps[which] + 1);
  if (state.res.merit < cost) return fail(`需要 ${cost} 军功`);
  state.res.merit -= cost;
  state.corps[which] += 1;
  news(state, which === "tax" ? "军团征收科技提升" : "军团农事科技提升");
  return ok();
}

export function harvestCorps(state) {
  if (!state.corps) return fail("尚未创立军团");
  if (state.daily.harvest) return fail("今日军粮已收");
  state.daily.harvest = true;
  const food = Math.floor(150 * state.corps.level * (1 + state.corps.farm * 0.05));
  const got = gainFood(state, food);
  news(state, `军团收粮 ${got}`);
  return ok({ got });
}

export function volunteers(state) {
  const barracks = state.buildings.barracks || 0;
  if (barracks < 1) return fail("军营未开");
  if ((state.daily.volunteer || 0) >= 10) return fail("今日义兵次数已尽");
  if (state.abs < state.volunteerReady) return fail(`义兵冷却中，还需 ${state.volunteerReady - state.abs} 分`);
  const pool = barracks * 200;
  let left = pool;
  const wounded = state.generals
    .map((g) => ({ g, miss: maxTroops(state, g) - g.troops }))
    .filter((x) => x.miss > 0)
    .sort((a, b) => b.miss - a.miss);
  if (!wounded.length) return fail("全军满员，无需募集义兵");
  for (const row of wounded) {
    if (left <= 0) break;
    const add = Math.min(left, row.miss);
    row.g.troops += add;
    left -= add;
  }
  state.daily.volunteer += 1;
  state.volunteerReady = state.abs + 30;
  const used = pool - left;
  const text = `已补充义兵 ${used}`;
  news(state,text);
  return ok({ used, text });
}

// Refill the active formation atomically. Never partially charge a short order.
export function supplyArmy(state) {
  if (state.buildings.main >= LOSS_LEVEL && !state.buildings.barracks) return fail("请先建造军营");
  const formation = new Set(Object.values(state.formation.slots));
  const party = state.generals.filter(g => formation.has(g.id) && g.troops < maxTroops(state,g));
  if (!party.length) return fail("出阵武将兵力已满");
  const cost = state.buildings.main < LOSS_LEVEL ? 0 : party.reduce((sum,g) =>
    sum + refillFood(maxTroops(state,g) - g.troops,state.buildings.main),0);
  if (state.res.food < cost) return fail(`需要粮食 ${cost}，可先到农田或米市补粮`);
  state.res.food -= cost;
  for (const g of party) g.troops = maxTroops(state, g);
  const text = `已补满 ${party.length} 队，耗粮 ${cost}`;
  news(state,text);
  return ok({ cost, text });
}

export function refillTroops(state, gid) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  if ((state.buildings.barracks || 0) < 1 && state.buildings.main >= LOSS_LEVEL) return fail("需要军营");
  const max = maxTroops(state, g);
  const miss = max - g.troops;
  if (miss <= 0) return fail("兵力已满");
  const cost = state.buildings.main >= LOSS_LEVEL ? refillFood(miss, state.buildings.main) : 0;
  if (state.res.food < cost) return fail(`需要粮食 ${cost}`);
  state.res.food -= cost;
  g.troops = max;
  news(state, `${GENERAL[g.id].name} 补兵 ${miss}`);
  return ok({ cost, miss });
}

export function sendCaravan(state, cityId) {
  const post = state.buildings.post || 0;
  if (post < 1) return fail("传舍未开");
  const city = CARAVAN_CITIES.find((c) => c.id === cityId);
  if (!city) return fail("没有这个城");
  if (state.daily.caravan[cityId]) return fail("今日已与该城通商");
  if (state.caravans.length >= Math.min(3, post)) return fail("商队都在路上");
  const payout = 350 + post * 60 + (state.buildings.bank || 0) * 90;
  state.caravans.push({ city: cityId, name: city.name, until: state.abs + 80, payout });
  state.daily.caravan[cityId] = true;
  news(state, `商队前往${city.name}`);
  return ok();
}

export function startWeave(state) {
  const level = state.buildings.textile || 0;
  if (level < 1) return fail("织室未开");
  if (state.weave) return fail("正在织布");
  if ((state.daily.weave || 0) >= level) return fail("今日纺织次数已尽");
  if (state.res.food < 100) return fail("需要粮食 100");
  state.res.food -= 100;
  state.daily.weave += 1;
  const payout = 400 + level * 150;
  state.weave = { until: state.abs + 40, payout };
  news(state, "织室开工");
  return ok();
}

function onDay(state) {
  const c = clock(state.abs);
  const prevSeason = SEASONS_SAFE(state.dayKey);
  state.dayKey = c.dayIndex;
  const best = state.quest.bestStar || 0;
  state.daily = freshDaily(c.dayIndex, best, state.buildings.main);
  const sec = SECRETARY[(state.secretary || 0) - 1];
  if (sec && state.daily.tasks) {
    for (const task of state.daily.tasks.slice(0, sec.tasks)) task.auto = true;
  }
  const loss = prestigeDecay(state.res.prestige);
  if (loss) state.res.prestige = Math.max(0, state.res.prestige - loss);
  let tithe = 0;
  for (const id of Object.keys(state.vassals)) {
    const v = VASSALS.find((x) => x.id === id);
    if (!v) continue;
    tithe += Math.floor(90 * v.power * 0.1);
  }
  if (tithe) gainSilver(state, tithe);
  const season = seasonOf(state.abs);
  const bits = [`进入${c.year}年${season.name}`];
  if (tithe) bits.push(`属臣上缴银 ${tithe}`);
  if (loss) bits.push(`威望衰减 ${loss}`);
  news(state, bits.join("，"));
  if (prevSeason !== season.id) news(state, season.note);
}

function SEASONS_SAFE(dayIndex) {
  return ["spring", "summer", "autumn", "winter"][((dayIndex % 4) + 4) % 4];
}

function hourProduction(state) {
  const season = clock(state.abs).season;
  let hour = 0;
  for (const plot of PLOTS) {
    if (!state.plots[plot.id]) continue;
    hour += farmHour(plot.kind, season, state.techs.nongzheng || 0, state.corps?.farm || 0);
  }
  for (const farm of NPC_FARMS) {
    if (!state.npcFarms[farm.id]) continue;
    hour += farmHour("npc", season, state.techs.nongzheng || 0, state.corps?.farm || 0);
  }
  return hour;
}

function advance(state, notes) {
  state.abs += 1;
  const c = clock(state.abs);
  if (c.dayIndex !== state.dayKey) onDay(state);
  if (c.mm === 0) gainSilver(state, cityTax(state.buildings.main));
  if (c.clockMin === 0) {
    state.market.used = 0;
    notes.push("米市交易量已刷新");
  }
  const mark = `${String(c.hh).padStart(2, "0")}:${String(c.mm).padStart(2, "0")}`;
  if (["08:30", "12:30", "19:00"].includes(mark) && !state.daily.freeGiven[mark]) {
    state.daily.freeGiven[mark] = true;
    state.freeCampaign = Math.min(3, (state.freeCampaign || 0) + 1);
    notes.push("获得一次免费征战");
  }
  if (["08:30", "12:30", "19:00", "21:00"].includes(mark)) {
    state.eliteUses = {};
  }
  if (mark === "22:00") state.daily.mall = {};
  campMinute(state,notes,c,state.abs);
}

// Production and jobs share the same arithmetic while the local campaign is
// closed. Only deadlines move. Calendar, politics, encounters and daily
// rewards stay where the player left them.
function campMinute(state,notes,c,at){
  const cap = orderCap(state.buildings.main, c.season);
  if (state.res.orders < cap) {
    state.frac.orders += 1;
    if (state.frac.orders >= 60) {
      state.frac.orders -= 60;
      state.res.orders += 1;
    }
  }
  state.frac.food += hourProduction(state) / 60;
  if (state.frac.food >= 1) {
    const whole = Math.floor(state.frac.food);
    state.frac.food -= whole;
    gainFood(state, whole);
  }
  let mineHour = 0;
  for (const mine of MINES) if (state.mines[mine.id]) mineHour += mine.perHour;
  if (c.season === 3) mineHour *= 0.8;
  state.frac.mines += mineHour / 60;
  if (state.frac.mines >= 1) {
    const whole = Math.floor(state.frac.mines);
    state.frac.mines -= whole;
    gainSilver(state, whole);
  }
  for (const g of state.generals) {
    if (!g.train) continue;
    if (at <= g.train.until) {
      const per = trainXpPerMin(state.buildings.drill || 1, g.train.mode, c.season);
      grantXp(state, g, per);
    }
    if (at >= g.train.until) {
      g.train = null;
      notes.push(`${GENERAL[g.id].name} 训练结束`);
      news(state, `${GENERAL[g.id].name} 训练结束`);
    }
  }
  if (state.cd) {
    for (const key of Object.keys(state.cd)) {
      if (state.cd[key] > 0) state.cd[key] -= 1;
    }
  }
  if (state.weave && at >= state.weave.until) {
    const payout = state.weave.payout;
    state.weave = null;
    gainSilver(state, payout);
    news(state, `织成布匹，银 +${payout}`);
  }
  if (state.delegate && at >= state.delegate.until) {
    const job = state.delegate;
    state.delegate = null;
    const rng = mulberry32(hashStr(`del:${at}:${job.kind}`));
    const tables = [
      [["white", 70], ["blue", 25], ["green", 5]],
      [["blue", 45], ["green", 35], ["yellow", 20]],
      [["green", 30], ["yellow", 40], ["red", 25], ["purple", 5]],
    ];
    let roll = rng() * 100;
    let quality = "white";
    for (const [q, w] of tables[job.tier - 1]) {
      roll -= w;
      if (roll <= 0) { quality = q; break; }
    }
    const tpl = `${job.kind}_${quality}`;
    if (ITEM[tpl]) addItem(state, tpl);
    news(state, `委派归来，获得${ITEM[tpl]?.name || "货物"}`);
  }
  const arrived = state.caravans.filter((cvan) => at >= cvan.until);
  if (arrived.length) {
    state.caravans = state.caravans.filter((cvan) => at < cvan.until);
    for (const cvan of arrived) {
      gainSilver(state, cvan.payout);
      news(state, `${cvan.name}商队归来，银 +${cvan.payout}`);
    }
  }
}

export function recoverCamp(state,savedAt,now=Date.now(),fraction=0){
  if(!Number.isSafeInteger(savedAt)||savedAt<=0||!Number.isSafeInteger(now)||now<savedAt||!state.started)return null;
  const elapsed=(now-savedAt)/REAL_MS_PER_GAME_MIN+(fraction>=0&&fraction<1&&Number.isFinite(fraction)?fraction:0);
  const minutes=Math.min(24*60,Math.floor(elapsed));
  state.bank=elapsed-Math.floor(elapsed);
  state.lastReal=now;
  if(!minutes)return null;
  const epoch=clock(state.abs),prior={...state.res},notes=[];
  const jobs=state.caravans.length+Number(!!state.weave)+Number(!!state.delegate);
  const waiting=Object.values(state.cd).filter(x=>x>0).length;
  for(let step=1;step<=minutes;step++)campMinute(state,notes,epoch,state.abs+step);
  for(const job of [state.weave,state.delegate,...state.caravans,...state.generals.map(g=>g.train)])if(job)job.until-=minutes;
  for(const timer of ["volunteerReady","investReady"])if(state[timer]>state.abs)state[timer]=Math.max(state.abs,state[timer]-minutes);
  const complete=jobs-state.caravans.length-Number(!!state.weave)-Number(!!state.delegate);
  const cleared=waiting-Object.values(state.cd).filter(x=>x>0).length;
  const gains=[["orders","军令"],["silver","银"],["food","粮"]].filter(([k])=>state.res[k]>prior[k])
    .map(([k,label])=>label+" +"+(state.res[k]-prior[k]));
  if(cleared)gains.push("冷却完成 "+cleared+" 项");
  if(complete)gains.push("差事完成 "+complete+" 项");
  gains.push(...notes);
  refreshQuest(state);
  if(!gains.length)return null;
  const text="离营休整 · "+gains.join("，");
  news(state,text);
  return {text,minutes,gains};
}

function lordState(state, id) {
  const base = AI_LORDS.find((l) => l.id === id);
  if (!base) return null;
  const over = state.lords?.[id] || {};
  return { ...base, color: over.color || base.color };
}

export function listLords(state) {
  return AI_LORDS.map((l) => lordState(state, l.id));
}

export function chooseNation(state, id) {
  if (!NATIONS.some((n) => n.id === id)) return fail("没有这个国家");
  if (state.nation) return fail("国家一旦选定，不能更改");
  if (!factionDone(state, "dongzhuo")) return fail("须先击破凉府，才能选定国家");
  state.nation = id;
  const name = NATIONS.find((n) => n.id === id).name;
  const home = { wei: "beiping", shu: "jianning", wu: "wu" }[id];
  if (home && (state.region === "pingyuan" || state.region === "luoyang")) {
    state.region = home;
    state.prosperity = 90;
    state.mines = {};
    state.npcFarms = {};
    news(state, `投效${name}国，迁入${REGION[home].name}`);
  } else {
    news(state, `投效${name}国`);
  }
  refreshQuest(state);
  state.chat = state.chat || [];
  state.chat.push({ ch: name, text: `${state.lord} 入籍${name}国`, self: true, abs: state.abs });
  return ok();
}

export function setTruce(state) {
  const used = state.daily.truceMin || 0;
  if (used >= 8 * 60) return fail("今日免战已满八个时辰");
  if (state.abs < (state.truceUntil || 0)) return fail("免战尚未结束");
  state.truceUntil = state.abs + 60;
  state.daily.truceMin = used + 60;
  news(state, "开启一个时辰免战");
  return ok();
}

export function attackLord(state, id) {
  const lord = lordState(state, id);
  if (!lord) return fail("没有这座城");
  if (lord.color === "white") return fail("白名受保护：这是新立或休整中的城，不能攻打，也不会扣军令。");
  const locked = winterReason(state, "lord");
  if (locked) return fail(locked);
  if (state.nation && lord.nation === state.nation) return fail("不能攻打本国城池");
  if (allied(state, state.nation, lord.nation)) return fail("盟国之间不能互攻");
  if (state.abs < (state.truceUntil || 0)) {
    state.truceUntil = state.abs;
    news(state, "主动出战，免战解除");
  }
  const fought = simpleBattle(state, lord.name, lord.foe, lord.level, "world");
  if (!fought.ok) return fought;
  const bits = [];
  if (fought.win) {
    const gain = COLOR_PRESTIGE[lord.color] || 40;
    gainPrestige(state, gain);
    bits.push(`威望 +${gain}`);
    state.lords = state.lords || {};
    state.lords[id] = { color: COLOR_DOWN[lord.color] || "white" };
    if (state.nationScore && lord.nation) {
      state.nationScore[lord.nation] = Math.max(0, (state.nationScore[lord.nation] || 0) - 1);
      if (state.nation) state.nationScore[state.nation] = (state.nationScore[state.nation] || 0) + 1;
    }
  }
  state.result = battleResult(state, fought, bits);
  return ok();
}

function allied(state, a, b) {
  if (!a || !b || a === b) return false;
  const scores = state.nationScore || { wei: 3, shu: 2, wu: 2 };
  const ranked = Object.entries(scores).sort((x, y) => y[1] - x[1]);
  const top = ranked[0][0];
  return a !== top && b !== top;
}

export function nationWar(state, target) {
  const locked = winterReason(state, "war");
  if (locked) return fail(locked);
  if (!state.nation) return fail("先选定国家");
  if (!NATIONS.some((n) => n.id === target)) return fail("没有这个国家");
  if (target === state.nation) return fail("不能向本国开战");
  if (allied(state, state.nation, target)) return fail("盟国不能开战");
  const level = 10 + (state.nationScore?.[target] || 1) * 2;
  const enemies = [
    makeNpc("dong_bing", level, 2),
    makeNpc("huangjin_qi", level - 1, 1),
    makeNpc("huangjin_zu", level - 1, 3),
  ];
  const fought = fightUnits(state, enemies, `${NATIONS.find((n) => n.id === target).name}国军`, "world");
  if (!fought.ok) return fought;
  const bits = [];
  if (fought.win) {
    state.nationScore[state.nation] = (state.nationScore[state.nation] || 0) + 1;
    state.nationScore[target] = Math.max(0, (state.nationScore[target] || 0) - 1);
    gainPrestige(state, 80);
    gainMerit(state, 30);
    bits.push("占领一座城池", "威望 +80", "军功 +30");
  }
  state.result = battleResult(state, { ...fought, title: `${NATIONS.find((n) => n.id === target).name}国地区战` }, bits);
  return ok();
}

export function hunt(state, gid, field) {
  const g = findGeneral(state, gid);
  if (!g) return fail("没有这位武将");
  const near = field !== "deep";
  const key = near ? "huntNear" : "huntDeep";
  const used = state.daily[key] || 0;
  const cap = near ? 3 : 1;
  if (used >= cap) return fail("今日这个猎场的次数已尽");
  if (near) {
    if (state.res.food < 80) return fail("近郊猎场需要 80 粮");
    state.res.food -= 80;
  } else if (state.res.gold < 5) return fail("深山猎场需要 5 金");
  else state.res.gold -= 5;
  state.daily[key] = used + 1;
  const stats = ["lead", "courage", "intel"];
  const rng = mulberry32(hashStr(`hunt:${gid}:${field}:${state.abs}:${used}`));
  const stat = stats[Math.floor(rng() * 3)];
  const limit = statCap(g.level, near ? "steady" : "strong", GENERAL[g.id]?.[stat] || 0);
  const names = { lead: "统", courage: "勇", intel: "智" };
  if (g[stat] >= limit) {
    news(state, `${GENERAL[g.id].name} 的${names[stat]}已到猎场上限`);
    return ok({ stat, gain: 0 });
  }
  const gain = Math.min(near ? 1 : 2, limit - g[stat]);
  g[stat] += gain;
  news(state, `${GENERAL[g.id].name} 狩猎，${names[stat]} +${gain}`);
  return ok({ stat, gain });
}

export function buyMall(state, id) {
  const item = MALL.find((m) => m.id === id);
  if (!item) return fail("商城没有这样东西");
  if (item.need && state.buildings.main < item.need) return fail(`府城 ${item.need} 级后，商城才出售${item.name}`);
  state.daily.mall = state.daily.mall || {};
  const used = state.daily.mall[id] || 0;
  if (used >= item.daily) return fail("今日限购已满，亥时刷新");
  if (state.res.gold < item.gold) return fail(`需要 ${item.gold} 金`);
  state.res.gold -= item.gold;
  state.daily.mall[id] = used + 1;
  if (item.orders) state.res.orders += item.orders;
  if (item.jade) state.res.jade += item.jade;
  if (item.gear) addItem(state, item.gear);
  news(state, `商城购入${item.name}`);
  return ok();
}

export function postChat(state, text) {
  const body = String(text || "").trim().slice(0, 40);
  if (!body) return fail("话还没写");
  if (!state.nation) return fail("先选定国家，才能在国家频道说话");
  if (state.res.prestige < 100) return fail("威望满 100 才能在国家频道发言");
  state.chat = state.chat || [];
  state.chat.push({ ch: NATIONS.find((n) => n.id === state.nation).name, text: `${state.lord}：${body}`, self: true, abs: state.abs });
  if (state.chat.length > 30) state.chat = state.chat.slice(-30);
  return ok();
}

export function inspireCorps(state, mode) {
  if (!state.corps) return fail("尚未创立军团");
  if ((state.inspire || 0) >= 5) return fail("鼓舞已满");
  if (mode === "gold") {
    if (state.res.gold < 2) return fail("金币鼓舞需要 2 金");
    state.res.gold -= 2;
  } else if (state.res.merit < 20) return fail("军功鼓舞需要 20 军功");
  else state.res.merit -= 20;
  const chance = Math.max(0.25, 0.85 - (state.inspire || 0) * 0.12);
  const spent = mode === "gold" ? "2 金" : "20 军功";
  const rng = mulberry32(hashStr(`ins:${state.abs}:${state.inspire}`));
  if (rng() < chance) {
    state.inspire += 1;
    const text = `鼓舞成功，消耗${spent}。军团战伤害 +${state.inspire * 4}%（${state.inspire}/5）`;
    news(state, text);
    return ok({ text, okBoost: true });
  }
  const text = `鼓舞失败，${spent}已消耗。加成仍是 ${state.inspire || 0}/5，军团战伤害 +${(state.inspire || 0) * 4}%`;
  news(state, text);
  return ok({ text, okBoost: false });
}

export function corpsWar(state) {
  if (!state.corps) return fail("尚未创立军团");
  const inspireBonus = (state.inspire || 0) * 0.04;
  const badgeBonus = Math.max(0, (state.corps.badge || 1) - 1) * 0.03;
  state.battleBuff = (1 + inspireBonus) * (1 + badgeBonus);
  const enemies = [
    makeNpc("bandit", 8 + state.corps.level, 2),
    makeNpc("huangjin_zu", 7 + state.corps.level, 1),
    makeNpc("huangjin_qi", 7 + state.corps.level, 3),
  ];
  const fought = fightUnits(state, enemies, "军团农场", "legion");
  state.battleBuff = 1;
  if (!fought.ok) return fought;
  const bits = [];
  if (fought.win) {
    state.corps.contrib += 40;
    const self = state.corps.members?.find((m) => m.self);
    if (self) self.contrib += 40;
    gainFood(state, 200 + state.corps.level * 40);
    bits.push("贡献 +40", `军粮 +${200 + state.corps.level * 40}`);
  }
  state.result = battleResult(state, { ...fought, title: "军团战" }, bits);
  if (fought.win) news(state, "军团战获胜");
  return ok();
}

export function upgradeBadge(state) {
  if (!state.corps) return fail("尚未创立军团");
  if (state.corps.badge >= 5) return fail("军徽已满");
  const cost = 5 * state.corps.badge;
  if (state.res.gold < cost) return fail(`升级军徽需要 ${cost} 金`);
  state.res.gold -= cost;
  state.corps.badge += 1;
  const extra = (state.corps.badge - 1) * 3;
  const text = `军徽升至 ${state.corps.badge} 级，花费 ${cost} 金。军团战伤害额外 +${extra}%`;
  news(state, text);
  return ok({ text });
}

export function tick(state, now) {
  const notes = [];
  if (!state.started) return { notes };
  const elapsed = Math.max(0, now - (state.lastReal ?? now));
  state.lastReal = now;
  state.bank = (state.bank || 0) + elapsed / REAL_MS_PER_GAME_MIN;
  const whole = Math.floor(state.bank);
  const steps = Math.min(whole, 60000);
  state.bank -= whole;
  if (!steps) return { notes };
  if (whole > steps) notes.push("离线过久，只结算了最近一段时日");
  const questBefore = `${state.quest?.index}:${state.quest?.ready}`;
  for (let i = 0; i < steps; i++) advance(state, notes);
  refreshQuest(state);
  const questAfter = `${state.quest?.index}:${state.quest?.ready}`;
  if (questAfter !== questBefore) notes.push(state.quest.ready ? "任务可以交付" : "接到新的任务");
  return { notes };
}

export function currentQuest(state) {
  return MAIN_QUESTS[state.quest.index] || null;
}

export function claimSecretary(state) {
  const spec = SECRETARY[(state.secretary || 0) - 1];
  if (!spec) return fail("府城 30 级获得 1 级小秘书");
  if (state.daily.secretary) return fail("今日的免费军令已经领过");
  state.daily.secretary = true;
  state.res.orders += spec.orders;
  news(state, `小秘书送来军令 ${spec.orders}`);
  return ok({ text: `领取军令 ${spec.orders}`, orders: spec.orders });
}

export function upgradeSecretary(state) {
  const next = SECRETARY[state.secretary || 0];
  if (!next) return fail("小秘书已满级");
  if (state.buildings.main < next.main) return fail(`府城 ${next.main} 级可升到 ${next.level} 级`);
  if (next.gold && state.res.gold < next.gold) return fail(`需要 ${next.gold} 金`);
  if (next.gold) state.res.gold -= next.gold;
  state.secretary = next.level;
  news(state, `小秘书升至 ${next.level} 级`);
  return ok({ text: `小秘书 ${next.level} 级` });
}

export function describeForm(state, id) {
  const def = FORMATION[id];
  if (!def) return fail("没有这个阵法");
  const level = state.forms[id] || 0;
  const strategy = state.buildings.strategy || 0;
  if (strategy < def.unlock) return fail(`幕府 ${def.unlock} 级后研习`);
  if (level >= strategy) return fail("已达幕府等级");
  if (level >= 10) return fail("阵法已满级");
  const cost = techCost({ merit: 14, silver: 80, minutes: 8 }, level);
  const minutes = addedCooldown("tech", cost.minutes, state.daily.techs || 0);
  return ok({
    title: "研习确认",
    detail: `${def.name} 立即升至 ${level + 1} 级。花费军功 ${cost.merit}、银 ${cost.silver}，科技冷却 +${minutes} 分。`,
  });
}

export function describeTech(state, id) {
  const tech = TECHS.find((t) => t.id === id);
  if (!tech || state.techs[id] === undefined) return fail("没有这项科技");
  const level = state.techs[id] || 0;
  const cap = tech.group === "civ" ? (state.buildings.shangshu || 0) : (state.buildings.strategy || 0);
  if ((tech.need || 0) > (state.buildings.strategy || 0)) return fail(`幕府 ${tech.need} 级后研习`);
  if (tech.group === "mil" && (state.buildings.strategy || 0) < 1) return fail("幕府未开启");
  if (level >= cap) return fail(`不能超过${tech.group === "civ" ? "台阁" : "幕府"}等级`);
  const cost = techCost(tech, level);
  const minutes = addedCooldown("tech", cost.minutes, state.daily.techs || 0);
  return ok({
    title: "研习确认",
    detail: `${tech.name} 立即升至 ${level + 1} 级。花费军功 ${cost.merit}、银 ${cost.silver}，科技冷却 +${minutes} 分。`,
  });
}

export function describeEnhance(state, uid) {
  const item = itemOf(state, uid);
  if (!item) return fail("没有这件装备");
  const tpl = ITEM[item.tpl];
  const cost = enhanceCost(tpl.price, QUALITY[tpl.quality].mul, item.enhance);
  const rate = state.buildings.main <= 10 ? 1 : magicRate(state.abs, state.magicBoostUntil);
  return ok({
    title: "强化确认",
    detail: `${tpl.name}（${enhanceLabel(item.enhance)}）再强化一档。花费银 ${cost}，成功率 ${Math.round(rate * 100)}%。失败不销毁；强化到 6 级以上失败会掉 1 级。`,
  });
}

export function describeTrade(state, dir, qty, black) {
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n <= 0) return fail("数量无效");
  const price = grainPrice(state.abs);
  const unit = dir === "buy" && black ? price * 2 : price;
  const silver = dir === "buy" ? Math.ceil(n * unit) : Math.floor(n * unit);
  const verb = dir === "buy" ? (black ? "黑市投机买入" : "投机买入") : "投机卖出";
  return ok({
    title: "投机确认",
    detail: `${verb} ${n} 粮，单价 ${unit.toFixed(2)}。${dir === "buy" ? `花费银 ${silver}` : `可得银约 ${silver}`}。报价保留 20 秒。`,
  });
}

export function reminders(state) {
  const lines = [];
  const limit = levyLimit(clock(state.abs).season);
  if (state.pending || state.daily.levy < limit) lines.push({ act: "levy-open", text: state.pending ? "处理征收" : "征收 " + (limit - state.daily.levy) + " 次" });
  const training = state.generals.filter((g) => g.train).length;
  lines.push({ act: "open-drill", text: `训练 ${training}/${TRAIN_SLOTS}` });
  const rushReady = !bankFull(state, "rush") && state.res.merit >= rushCost(state.buildings.drill || 1);
  if (rushReady) lines.push({ act: "open-drill", text: "突飞猛进可用" });
  if ((state.buildings.strategy || 0) > 0) lines.push({ act: "open-tech", text: "幕府已开" });
  const q = currentQuest(state);
  if (q) lines.push({ act: "open-quest", text: `任务：${state.quest.ready ? "可交付 · " : ""}${q.title}` });
  return lines;
}

export function publicView(state) {
  const c = clock(state.abs);
  return {
    clockText: `${c.year}年${["春", "夏", "秋", "冬"][c.season]}`,
    seasonName: ["春", "夏", "秋", "冬"][c.season],
    dayNo: c.dayIndex + 1,
    time: clockLabelSafe(state.abs),
    season: c.season,
    tax: cityTax(state.buildings.main),
    winter: c.season === 3,
    orderCap: orderCap(state.buildings.main, c.season),
    orderIn: 60 - Math.floor(state.frac?.orders || 0),
    freeCampaign: state.freeCampaign || 0,
    foodCap: foodCap(state.buildings.main, state.buildings.granary || 0),
    silverCap: silverCap(state.buildings.main, state.buildings.vault || 0),
    price: grainPrice(state.abs),
    magic: magicRate(state.abs, state.magicBoostUntil),
    rank: rankOf(state.res.prestige, state.nation),
    nextRank: nextRank(state.res.prestige, state.nation),
    trainCount: state.generals.filter((g) => g.train).length,
  };
}

export { RANKS, clockLabelSafe as formatTime };
