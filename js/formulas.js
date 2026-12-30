/**
 * Published structure lives in docs/ORIGINAL-RULES.md.
 * Numbers that guides do not pin down live in js/tuning.js.
 * Time base: 1 real second = 1 game minute. See docs/DESIGN.md.
 */

import {
  ATTR_CAP, ATTR_PER_POINT, BUILD_CD_SCALE, CAMPAIGN_CD_ADD, CD_CAP, CD_CLEAR_PER_GOLD,
  CRIT_NORMAL, CRIT_TACTIC, FORM_LEVEL_BONUS, LEVY_CD_ADD, MERIT_OVER_FLOOR, MERIT_OVER_STEP,
  MERIT_UNDER_CAP, MERIT_UNDER_STEP, MORALE_ATK_PER, MORALE_DEF_PER, MORALE_CAST, MORALE_GAIN,
  REBIRTH_BASE, REBIRTH_STEP, RUSH_CD_ADD, STAR_PER_LEVEL, fatigueMul as tuningFatigue,
} from "./tuning.js?v=97f666ac0abd";

export {
  CD_CAP, CD_CLEAR_PER_GOLD, CRIT_NORMAL, CRIT_TACTIC, MORALE_CAST, MORALE_GAIN, STAR_PER_LEVEL,
};

export const REAL_MS_PER_GAME_MIN = 1000;
export const DAY = 1440;
export const RESET_HOUR = 5;
export const TRAIN_SLOTS = 3;
export const TRAIN_SHORT = 20;
export const TRAIN_LONG = 24 * 60;
export const LONG_TRAIN_GOLD = 5;
export const BATTLE_ROUNDS = 20;
/** 15 级及以下自动补兵，与「15 级前（含 15 级）不用征兵」一致。 */
export const LOSS_LEVEL = 16;
export const ORDER_LOSS_LEVEL = 35;
export const DAILY_QUEST_LEVEL = 40;
export const REBIRTH_LEVEL = REBIRTH_BASE;

export const SEASONS = [
  { id: "spring", name: "春", taxBonus: 0, farm: 1, train: 1, pvp: true, orderCap: 1, note: "军令上限 +1" },
  { id: "summer", name: "夏", taxBonus: 3, farm: 1, train: 1, pvp: true, orderCap: 0, note: "征收上限 +3，共 15 次" },
  { id: "autumn", name: "秋", taxBonus: 0, farm: 1.2, train: 1, pvp: true, orderCap: 0, note: "农田产量 +20%" },
  { id: "winter", name: "冬", taxBonus: 0, farm: 0, train: 1.15, pvp: false, orderCap: 0, note: "农田停产。不能国战、竞技、攻打地区城、夺田、夺矿、征服。训练经验 +15%" },
];

export const COMBAT = {
  leadAtk: 0.86,
  leadDef: 0.18,
  levelAtk: 2.2,
  levelDef: 1.1,
  courageAtk: 3.45,
  courageDef: 0.22,
  levelTactic: 6,
  levelTacticDef: 1.2,
  intelAtk: 2.8,
  intelDef: 0.35,
  levelScheme: 5,
  qinzei: 1.18,
};

export const COUNTER = {
  cavalry: { spear: 0.78, archer: 1.2, shield: 0.88 },
  spear: { cavalry: 1.5, infantry: 1.05, archer: 0.9 },
  archer: { infantry: 1.18, spear: 1.12, shield: 0.72, cavalry: 0.86 },
  shield: { archer: 1.22, cavalry: 0.92 },
  infantry: { archer: 0.9, spear: 0.92, cavalry: 0.95 },
  mechanic: { shield: 1.12, support: 1.15, infantry: 1.05 },
};

export function counterOf(atk, def) {
  return (COUNTER[atk] && COUNTER[atk][def]) || 1;
}

export function clock(abs) {
  const minute = Math.max(0, Math.floor(abs));
  const shifted = minute - RESET_HOUR * 60;
  const dayIndex = Math.floor(shifted / DAY);
  const clockMin = ((minute % DAY) + DAY) % DAY;
  const hh = Math.floor(clockMin / 60);
  const mm = clockMin % 60;
  const season = ((dayIndex % 4) + 4) % 4;
  const year = 184 + Math.floor(dayIndex / 4);
  return { year, season, hh, mm, dayIndex, clockMin, abs: minute };
}

export function clockLabel(abs) {
  const c = clock(abs);
  const hh = String(c.hh).padStart(2, "0");
  const mm = String(c.mm).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function seasonOf(abs) {
  return SEASONS[clock(abs).season];
}

/** XP to leave `level`. Level 1 matches the earlier build: 38. */
export function xpNeed(level) {
  return Math.floor(38 * level * (1 + (level - 1) * 0.22));
}

/** Level 1, no gear, no tech → 138, matching the earlier build. */
export function troopMax({ level = 1, reborn = 0, armorTech = 0, bannerTech = 0, seal = 0 } = {}) {
  return 120 + level * 18 + reborn * 40 + armorTech * 10 + bannerTech * 20 + seal;
}

export function orderCap(mainLevel, seasonIndex) {
  const bonus = SEASONS[seasonIndex]?.orderCap || 0;
  return 8 + Math.max(0, mainLevel - 1) + bonus;
}

export function foodCap(mainLevel, granary) {
  return 800 + granary * 1600 + mainLevel * 500;
}

export function silverCap(mainLevel, vault) {
  return 8000 + vault * 12000 + mainLevel * 4000;
}

export function trainXpPerMin(drillLevel, mode, seasonIndex) {
  const season = SEASONS[seasonIndex] || SEASONS[0];
  const drill = 1 + Math.max(0, drillLevel - 1) * 0.08;
  const modeMul = mode === "long" ? 1.5 : 1;
  return 9 * modeMul * drill * season.train;
}

/** Rush XP depends on both yards; cost depends only on the first. */
export function rushXp(drill, drill2 = 0) {
  const primary = Math.floor(90 * drill * (1 + Math.max(0, drill - 1) * 0.14));
  if (!drill2 || !drill) return primary;
  return primary + Math.floor(primary * Math.min(1, drill2 / drill));
}

export function rushCost(drill) {
  return Math.floor(10 * drill * (1 + Math.max(0, drill - 1) * 0.12));
}

/**
 * Cultivate ceiling is the general's base stat plus level and the tier's
 * extra. Bases already sit in the 40–80 range, so an absolute cap of
 * level+20 would lock 培养 until the late campaign.
 */
export function statCap(level, tier, base = 0) {
  const extra = tier === "supreme" ? 40 : tier === "strong" ? 30 : 20;
  const cap = Math.max(0, base) + level + extra;
  return tier === "supreme" ? Math.min(120, cap) : cap;
}

/** Silver paid each game hour, on the hour. Independent of the season. */
export function cityTax(mainLevel) {
  return 15 + Math.max(1, mainLevel) * 8;
}

export const SIGN_REWARDS = [
  { silver: 400 },
  { food: 500 },
  { merit: 40 },
  { silver: 650 },
  { gold: 2 },
  { food: 700 },
  { merit: 50, silver: 300 },
];

export function signReward(dayIndex) {
  const index = ((Math.floor(dayIndex) % SIGN_REWARDS.length) + SIGN_REWARDS.length) % SIGN_REWARDS.length;
  return { index, cycleDay: index + 1, ...SIGN_REWARDS[index] };
}

export function signRewardText(reward) {
  const bits = [];
  if (reward?.silver) bits.push(`银 ${reward.silver}`);
  if (reward?.food) bits.push(`粮 ${reward.food}`);
  if (reward?.merit) bits.push(`军功 ${reward.merit}`);
  if (reward?.gold) bits.push(`金 ${reward.gold}`);
  return bits.join("、") || "无";
}

export function cultivateGain(tier) {
  if (tier === "strong") return 2;
  if (tier === "supreme") return 3;
  return 1;
}

export function formationSlots(level) {
  if (level >= 10) return 5;
  if (level >= 5) return 4;
  if (level >= 2) return 3;
  return level >= 1 ? 2 : 0;
}

export function prestigeSlots(prestige) {
  if (prestige >= 190000) return 7;
  if (prestige >= 70000) return 6;
  if (prestige >= 15000) return 5;
  if (prestige >= 100) return 4;
  return 0;
}

export function deployCap(formationLevel, prestige) {
  // Prestige expands the marching roster, never the nine-square battlefield.
  return Math.min(formationSlots(formationLevel), Math.max(3, prestigeSlots(prestige)));
}

export function vassalCap(prestige) {
  if (prestige >= 20000) return 3;
  if (prestige >= 8000) return 2;
  if (prestige >= 2000) return 1;
  return 0;
}

export function levyLimit(seasonIndex) {
  return 12 + (SEASONS[seasonIndex]?.taxBonus || 0);
}

export function levySilver({ houses, main, account, prosperity, loyalty, corpsTax = 0, taxTech = 0 }) {
  const houseSum = houses.reduce((a, b) => a + b, 0);
  const base = 120 + houseSum * 58 + main * 28;
  const acc = 1 + account * 0.05;
  const pros = 0.8 + prosperity / 500;
  const loy = 0.25 + (Math.max(0, Math.min(100, loyalty)) / 100) * 0.9;
  const corps = 1 + corpsTax * 0.03;
  const tech = 1 + taxTech * 0.03;
  return Math.floor(base * acc * pros * loy * corps * tech);
}

export function levyGoldChance(mintLevel) {
  return Math.min(0.5, 0.02 + mintLevel * 0.015);
}

export function grainPrice(abs) {
  const x = Math.sin((abs / 480) * Math.PI * 2);
  return Math.round((1.2 + x * 0.7) * 100) / 100;
}

export function marketVolume(marketLevel, tradeTech = 0) {
  return Math.floor((200 + marketLevel * 160) * (1 + tradeTech * 0.05));
}

/** 0.58–0.96, peaks about every 3 game hours. */
export function magicRate(abs, boostUntil = 0) {
  const x = 0.5 + 0.5 * Math.sin((abs / 180) * Math.PI * 2);
  const natural = 0.58 + 0.38 * x;
  const boosted = abs < boostUntil ? 0.92 : 0;
  return Math.round(Math.max(natural, boosted) * 1000) / 1000;
}

export function upgradeCost(def, level) {
  const n = level + 1;
  const silver = Math.floor(def.silver * Math.pow(n, def.silverExp ?? 1.56));
  const food = Math.floor(def.food * Math.pow(n, def.foodExp ?? 1.38));
  const minutes = Math.max(1, Math.round(def.minutes * Math.pow(n, def.timeExp ?? 1.25)));
  return { silver, food, minutes };
}

export function techCost(def, level) {
  const n = level + 1;
  return {
    merit: Math.floor(def.merit * n * (1 + level * 0.18)),
    silver: Math.floor(def.silver * Math.pow(n, 1.25)),
    minutes: Math.max(1, Math.round(def.minutes * Math.pow(n, 1.12))),
  };
}

export function fatigueMul(doneToday) {
  return tuningFatigue(doneToday);
}

/** Minutes added to a cooldown bank. `baseMinutes` is the building/tech cost curve. */
export function addedCooldown(kind, baseMinutes, doneToday = 0) {
  const fatigue = kind === "levy" || kind === "rush" ? 1 : fatigueMul(doneToday);
  let raw = 1;
  if (kind === "campaign") raw = CAMPAIGN_CD_ADD;
  else if (kind === "levy") raw = LEVY_CD_ADD;
  else if (kind === "rush") raw = RUSH_CD_ADD;
  else raw = Math.max(1, Math.round((baseMinutes || 1) * BUILD_CD_SCALE));
  return Math.max(1, Math.ceil(raw * fatigue));
}

export function rebirthNeed(reborn = 0) {
  return REBIRTH_BASE + Math.max(0, reborn) * REBIRTH_STEP;
}

export function troopStar(level = 1, rebirthStar = 0) {
  return (rebirthStar || 0) + Math.max(0, level - 1) * STAR_PER_LEVEL;
}

/**
 * Community damage formula (巴哈姆特转载的傲世堂帖).
 * Troop bases, mechanic extras, and a few missing skill coefficients are estimates.
 */
export function communityDamage({
  kind = "normal",
  att,
  def,
  skillMul = 1,
  crit = false,
  swing = 1,
  skipRemnant = false,
}) {
  const tech = att.tech || {};
  const dtech = def.tech || {};
  const gear = att.gear || {};
  const dgear = def.gear || {};
  const tp = att.troop || {};
  const dp = def.troop || {};
  const star = att.star || 0;
  const dstar = def.star || 0;
  let base;
  let statDiff;
  if (kind === "tactic") {
    base = (tech.chongfeng || 0) * 25 - (dtech.liedui || 0) * 18
      + star * 25 - dstar * 18
      + (gear.horse || 0) - (dgear.cloak || 0)
      + (tp.tAtk || 0) - (dp.tDef || 0);
    base = Math.max((att.level || 1) * 6, base);
    statDiff = (att.courage || 0) - (def.courage || 0);
  } else if (kind === "scheme") {
    base = (tech.gongcheng || 0) * 12 - (dtech.zhencha || 0) * 8
      + star * 10 - dstar * 10
      + (gear.book || 0)
      + (tp.sAtk || 0) - (dp.sDef || 0);
    base = Math.max((att.level || 1) * 5, base);
    statDiff = (att.intel || 0) - (def.intel || 0);
  } else {
    base = (tech.bingqi || 0) * 10 - (dtech.kaijia || 0) * 7
      + star * 10 - dstar * 7
      + (gear.weapon || 0) - (dgear.armor || 0)
      + (tp.atk || 0) - (dp.def || 0);
    base = Math.max((att.level || 1) * 2, base);
    statDiff = (att.lead || 0) - (def.lead || 0);
  }
  const attr = 1 + clamp(statDiff, -ATTR_CAP, ATTR_CAP) * ATTR_PER_POINT;
  const counter = counterOf(att.klass, def.klass);
  const coef = Math.max(0.35, (tp.atkCoef ?? 1) - (dp.defCoef ?? 0));
  const atkM = att.morale || 0;
  const defM = def.morale || 0;
  const defMor = Math.max(0.2, 1 - defM * MORALE_DEF_PER);
  let morale = defMor;
  if (kind === "tactic") morale = (1 + (atkM - 100) * MORALE_ATK_PER) * defMor;
  else if (kind === "normal" && atkM >= 100) morale = (1 + (atkM - 100) * MORALE_ATK_PER) * defMor;
  const formStatus = 1 + (att.formStatus || 0) - (def.formStatus || 0);
  const lost = 1 - ((att.hp ?? att.maxHp ?? 1) / Math.max(1, att.maxHp || 1));
  const remnant = skipRemnant ? 1 : (1 - lost / 2);
  let dmg = base * attr * counter * coef * skillMul * morale * Math.max(0.2, formStatus) * remnant;
  dmg *= 1 + (att.form?.[kind] || 0);
  dmg *= att.outgoing || 1;
  dmg *= def.takenMul ?? 1;
  dmg *= swing;
  if (crit && kind === "normal") dmg *= CRIT_NORMAL;
  if (crit && kind === "tactic") dmg *= CRIT_TACTIC;
  if ((def.iron || 0) > 0 && kind !== "scheme") dmg = 1;
  dmg *= 1 - (def.form?.defense || 0);
  return Math.max(1, Math.round(dmg));
}

export function itemPower(base, qualityMul, enhance) {
  return Math.floor(base * qualityMul * (1 + enhance * 0.12));
}

export function enhanceCost(basePrice, qualityMul, enhance) {
  return Math.floor((basePrice / 4) * (enhance + 1) * qualityMul * (1 + enhance * 0.18));
}

export function enhanceLabel(level) {
  const grades = ["新兵", "老兵", "百夫", "千夫", "精锐", "禁军", "校尉", "都尉", "将军", "总督", "诸侯", "国家", "帝国", "传奇"];
  if (level <= 0) return "新兵0星";
  const idx = Math.floor((level - 1) / 10);
  const star = ((level - 1) % 10) + 1;
  return `${grades[Math.min(idx, grades.length - 1)]}${star}星`;
}

export function growStat(base, level) {
  return base + Math.floor((level - 1) * 0.5);
}

export function prestigeDecay(prestige) {
  const steps = [
    [600000, 20000], [590000, 15000], [580000, 12000], [570000, 10000],
    [560000, 8000], [550000, 6000], [540000, 5000], [530000, 4000],
    [520000, 3000], [510000, 2000],
  ];
  for (const [thr, loss] of steps) if (prestige >= thr) return loss;
  return 0;
}

export function meritAfterLevelGap(base, mainLevel, nodeLevel) {
  const gap = (nodeLevel || 0) - (mainLevel || 0);
  let mul = 1;
  if (gap > 0) mul = Math.min(MERIT_UNDER_CAP, 1 + gap * MERIT_UNDER_STEP);
  else if (gap < 0) mul = Math.max(MERIT_OVER_FLOOR, 1 + gap * MERIT_OVER_STEP);
  return Math.max(1, Math.round(base * mul));
}

export function formDamageBonus(level) {
  return Math.max(0, level || 0) * FORM_LEVEL_BONUS;
}

export function refillFood(missing, mainLevel) {
  return Math.ceil(missing * (0.35 + mainLevel * 0.02));
}

export function farmHour(kind, seasonIndex, nongzheng = 0, corpsFarm = 0) {
  const base = { garden: 40, thin: 90, normal: 150, rich: 240, npc: 200 }[kind] || 0;
  const season = SEASONS[seasonIndex] || SEASONS[0];
  return base * season.farm * (1 + nongzheng * 0.04) * (1 + corpsFarm * 0.05);
}

export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function formatNum(n) {
  const v = Math.floor(n);
  if (Math.abs(v) >= 10000) {
    const w = v / 10000;
    const text = w >= 10 ? w.toFixed(1) : w.toFixed(1);
    return `${text.replace(/\.0$/, "")}万`;
  }
  return String(v);
}
