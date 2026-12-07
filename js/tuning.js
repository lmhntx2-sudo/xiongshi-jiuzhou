/**
 * Numbers that public guides do not pin down, plus the caps they do.
 * Change them here. docs/ORIGINAL-RULES.md says which lines are estimates.
 * Time base stays 1 real second = 1 game minute, so these minutes are game minutes.
 */

/** Caps from the 37.com CD table. Minutes. */
export const CD_CAP = {
  build: 4 * 60,
  tech: 4 * 60,
  campaign: 30,
  levy: 30,
  rush: 60,
};

/**
 * Building/tech "time" in the old cost curve is reused as cooldown added,
 * then multiplied by this. Calibrated so a 15→16 主城 with no fatigue is
 * about 40 minutes, and high fatigue reaches about 2 hours (FAQ anecdote).
 * ESTIMATE.
 */
export const BUILD_CD_SCALE = 0.125;

/** ESTIMATE. 1 gold clears this many minutes, minimum 1 gold. */
export const CD_CLEAR_PER_GOLD = 15;

/**
 * Daily fatigue. First 8 actions of the day are ×1. Then +0.25 each, cap ×3.
 * ESTIMATE. 05:00 clears the counter, not the bank.
 */
export function fatigueMul(doneToday) {
  const n = Math.max(0, doneToday || 0);
  if (n < 8) return 1;
  return Math.min(3, 1 + (n - 7) * 0.25);
}

/** ESTIMATE. Flat minutes added per 征战 / 征收 / 突飞. Caps are sourced. */
export const CAMPAIGN_CD_ADD = 2;
export const LEVY_CD_ADD = 2;
export const RUSH_CD_ADD = 8;

/** Elite refresh windows where 征战 CD cannot stack. [start, end) in clock minutes. Sourced. */
export const CAMPAIGN_LOCK_WINDOWS = [
  [8 * 60 + 25, 9 * 60],
  [12 * 60 + 25, 13 * 60],
  [18 * 60 + 55, 19 * 60 + 30],
  [20 * 60 + 55, 21 * 60 + 30],
];

export const MORALE_GAIN = 34;
export const MORALE_CAST = 100;
export const CRIT_NORMAL = 1.6;
export const CRIT_TACTIC = 1.3;

/** Bahamut: 0.7% per attribute point, capped near 55. */
export const ATTR_PER_POINT = 0.007;
export const ATTR_CAP = 55;
/** Bahamut: attack morale from a base of 100, +0.7% each; defense +0.2% from 0. */
export const MORALE_ATK_PER = 0.007;
export const MORALE_DEF_PER = 0.002;
/** Bahamut: formation status +0.5% per level. */
export const FORM_LEVEL_BONUS = 0.005;

/** aoshitang tip: 0.6 star per level. */
export const STAR_PER_LEVEL = 0.6;
/** 37.com worked example: first rebirth at 51, the next at 53. */
export const REBIRTH_BASE = 51;
export const REBIRTH_STEP = 2;

/**
 * ESTIMATE. Player level above the NPC reduces merit (the direction is sourced).
 * NPC above the player pays more (player practice; no published coefficient).
 */
export const MERIT_OVER_STEP = 0.06;
export const MERIT_OVER_FLOOR = 0.2;
export const MERIT_UNDER_STEP = 0.08;
export const MERIT_UNDER_CAP = 1.8;

/** ESTIMATE. Inherent troop power so level-1 fights are not zero. */
export const TROOP_POWER = {
  cavalry: { atk: 78, def: 34, tAtk: 62, tDef: 28, sAtk: 8, sDef: 10, atkCoef: 1, defCoef: 0.08 },
  spear: { atk: 72, def: 36, tAtk: 54, tDef: 30, sAtk: 8, sDef: 12, atkCoef: 1, defCoef: 0.1 },
  archer: { atk: 70, def: 26, tAtk: 48, tDef: 22, sAtk: 10, sDef: 8, atkCoef: 1, defCoef: 0.06 },
  infantry: { atk: 64, def: 40, tAtk: 40, tDef: 32, sAtk: 6, sDef: 12, atkCoef: 1, defCoef: 0.12 },
  shield: { atk: 48, def: 58, tAtk: 30, tDef: 46, sAtk: 6, sDef: 16, atkCoef: 0.92, defCoef: 0.2 },
  mechanic: { atk: 88, def: 42, tAtk: 24, tDef: 30, sAtk: 8, sDef: 14, atkCoef: 1.08, defCoef: 0.12 },
  scheme: { atk: 28, def: 22, tAtk: 16, tDef: 18, sAtk: 70, sDef: 20, atkCoef: 0.9, defCoef: 0.08 },
  support: { atk: 24, def: 24, tAtk: 14, tDef: 16, sAtk: 20, sDef: 16, atkCoef: 0.85, defCoef: 0.1 },
  medic: { atk: 18, def: 22, tAtk: 12, tDef: 14, sAtk: 36, sDef: 14, atkCoef: 0.8, defCoef: 0.1 },
};

/** ESTIMATE. Extra troop power per level above 1. */
export const TROOP_PER_LEVEL = 3;

/** ESTIMATE. Mechanical normal attacks hit harder, and pierce the rank behind. */
export const MECHANIC_NORMAL = 1.35;
export const MECHANIC_PIERCE = 0.35;

/**
 * Skill coefficients. `sourced: true` matches the Bahamut / 傲世堂 repost.
 * Patterns with sourced:false are filled in so the skill still resolves.
 */
export const SKILL = {
  qinzei: { coef: 1.45, pattern: "single", sourced: true },
  tiechong: { coef: 0.9, pattern: "charge", sourced: false },
  houjiao: { coef: 0.35, pattern: "roar", sourced: true },
  miji: { coef: 0.55, pattern: "iron", sourced: true },
  xingye: { coef: 1.1, pattern: "zero", sourced: true },
  shengdong: { coef: 0.9, pattern: "row", sourced: true },
  quanmian: { coef: 0.35, pattern: "all", sourced: true },
  shimian: { coef: 0.95, pattern: "confuse", sourced: true },
  changqu: { coef: 0.85, pattern: "col", sourced: true },
  fanke: { coef: 0.95, pattern: "steal", sourced: true },
  beishui: { coef: 0.8, pattern: "water", sourced: true },
  dacao: { coef: 0.25, pattern: "single", sourced: true },
  wushuang: { coef: 0.65, pattern: "twice", sourced: true },
  zuoyou: { coef: 0.9, pattern: "single", sourced: true },
  yingzi: { coef: 0.9, pattern: "single", sourced: true },
  panluan: { coef: 0.95, pattern: "single", sourced: true },
  andu: { coef: 1.05, pattern: "single", sourced: true },
  kuangnu: { coef: 1.05, pattern: "rage", sourced: true },
  mata: { coef: 0.35, pattern: "single", sourced: true },
  fangshou: { coef: 0.35, pattern: "single", sourced: true },
  sanduan: { coef: 0.65, pattern: "thrice", sourced: true },
  anying: { coef: 0.4, pattern: "single", sourced: true },
  qiyi: { coef: 0.4, pattern: "single", sourced: true },
  manyu: { coef: 2.15, pattern: "full", sourced: true },
  huoji: { coef: 0.9, pattern: "scheme-row", sourced: false },
  zhenfen: { coef: 1, pattern: "buff", sourced: true },
  zhanggu: { coef: 1, pattern: "drum", sourced: true },
  yiliao: { coef: 1, pattern: "heal", sourced: true },
};

/** ESTIMATE. Body counts for campaign nodes, tuned so starters clear 平原 around city 4–7. */
export const NODE_HP = {
  grunt: 150,
  elite: 240,
  leader: 320,
  boss: 420,
  legion: 280,
};

/** 小秘书. Levels, gold, and order counts are from the 37.com 资料大全. */
export const SECRETARY = [
  { level: 1, main: 30, gold: 0, tasks: 1, orders: 1 },
  { level: 2, main: 40, gold: 50, tasks: 2, orders: 2 },
  { level: 3, main: 50, gold: 150, tasks: 3, orders: 3 },
  { level: 4, main: 60, gold: 400, tasks: 4, orders: 4 },
];

/**
 * 大都督 star prestige gates are not published as a table.
 * ESTIMATE: +10,000 prestige per star after the 500,000 title.
 */
export const DUDU_STAR_STEP = 10000;

/** Sourced: each rush grants 10–20 武魂, unrelated to level. */
export const SOUL_MIN = 10;
export const SOUL_MAX = 20;

/**
 * Trainer effect sizes the guides describe only as 小幅 / 大幅.
 * ESTIMATE except where a post gives a number (马云禄 10%, 关凤 20%, 左慈约 3 倍, 张春华约 5%).
 */
export const TRAINER_XP = { small: 0.1, large: 0.25 };
export const TRAINER_CRIT_CHANCE = { small: 0.15, large: 0.35 };
export const TRAINER_CRIT_MULT = { base: 1.5, small: 2, large: 3 };
export const TRAINER_TOKEN_CHANCE = { small: 0.08, large: 0.16, pair: 0.05 };
export const TRAINER_DOUBLE_RUSH = 0.1;
export const TRAINER_SOUL_BONUS = { small: 0.1, large: 0.2 };
export const TRAINER_SOUL_DOUBLE = 0.12;

/**
 * A few levy choices are named in the guides with no reward written down.
 * ESTIMATE so the button still does something small.
 */
export const LEVY_UNSPECIFIED = {
  bullyPeace: 2,
  harvestExtra: 20,
  thiefMercy: 2,
  deserterExecute: 4,
  jailLaw: 4,
};
