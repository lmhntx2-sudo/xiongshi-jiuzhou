/**
 * All tunable numbers for 雄視九州.
 * Time base: 1 real second = 1 game minute (60×), so a session can see
 * training, construction and a season change. Offline time catches up
 * from the saved timestamp. See docs/DESIGN.md.
 */

export const REAL_MS_PER_GAME_MIN = 1000;
export const DAY = 1440;
export const RESET_HOUR = 5;
export const QUEUE_SLOTS = 3;
export const TRAIN_SLOTS = 3;
export const RUSH_COOLDOWN = 10;
export const TRAIN_SHORT = 20;
export const TRAIN_LONG = 24 * 60;
export const LONG_TRAIN_GOLD = 5;
export const BATTLE_ROUNDS = 20;
export const MORALE_GAIN = 25;
export const MORALE_CAST = 100;
export const LOSS_LEVEL = 16;
export const ORDER_LOSS_LEVEL = 35;
export const DAILY_QUEST_LEVEL = 40;
export const REBIRTH_LEVEL = 51;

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
  spear: { cavalry: 1.28, infantry: 1.05, archer: 0.9 },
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
  return Math.min(7, Math.max(formationSlots(formationLevel), prestigeSlots(prestige)));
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
  if (doneToday < 8) return 1;
  return 1 + (doneToday - 7) * 0.1;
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
  const diff = Math.max(0, mainLevel - nodeLevel);
  return Math.max(1, Math.round(base * Math.max(0.2, 1 - diff * 0.06)));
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
