import { hashStr } from "./rng.js";

export const SLOTS = [
  { id: "weapon", name: "武器", stat: "普通攻击" },
  { id: "armor", name: "盔甲", stat: "普通防御" },
  { id: "horse", name: "战马", stat: "战法攻击" },
  { id: "cloak", name: "披风", stat: "战法防御" },
  { id: "book", name: "兵书", stat: "计策攻击" },
  { id: "seal", name: "兵符", stat: "带兵" },
];

export const QUALITY = {
  white: { name: "白", mul: 1, price: 1, color: "#e8e0d2" },
  blue: { name: "蓝", mul: 1.25, price: 2.2, color: "#8eb4e8" },
  green: { name: "绿", mul: 1.55, price: 4, color: "#8fce8f" },
  yellow: { name: "黄", mul: 1.9, price: 7, color: "#e6c85a" },
  red: { name: "红", mul: 2.35, price: 12, color: "#e07060" },
  purple: { name: "紫", mul: 2.9, price: 20, color: "#c49ae0" },
};

const Q_ORDER = ["white", "blue", "green", "yellow", "red", "purple"];
const GEAR_NAMES = {
  weapon: ["环首刀", "青钢剑", "精钢刀", "百炼刀", "赤霄剑", "太阿"],
  armor: ["皮甲", "玄铁甲", "鱼鳞甲", "明光铠", "赤金甲", "紫金铠"],
  horse: ["驽马", "良马", "照夜", "踏雪", "赤兔", "紫骍"],
  cloak: ["布披风", "青披风", "织锦氅", "黄罗氅", "赤霞披", "紫绶氅"],
  book: ["竹简兵法", "六韬", "吴子", "三略", "孙子兵法", "鬼谷子"],
  seal: ["木兵符", "铜兵符", "虎符", "金符", "赤符", "紫符"],
};
const GEAR_BASE = { weapon: 16, armor: 12, horse: 14, cloak: 10, book: 12, seal: 26 };
const GEAR_PRICE = { weapon: 420, armor: 380, horse: 460, cloak: 340, book: 400, seal: 420 };

export const ITEMS = [];
for (const slot of Object.keys(GEAR_BASE)) {
  Q_ORDER.forEach((q, i) => {
    ITEMS.push({
      id: `${slot}_${q}`,
      name: GEAR_NAMES[slot][i],
      slot,
      quality: q,
      base: GEAR_BASE[slot],
      price: Math.floor(GEAR_PRICE[slot] * QUALITY[q].price),
      shop: q === "white",
    });
  });
}
export const ITEM = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export function featuredItem(dayIndex) {
  const pool = ITEMS.filter((it) => it.quality !== "white");
  return pool[((dayIndex % pool.length) + pool.length) % pool.length];
}

export const SKILLS = {
  none: { name: "无", brief: "不会发动战法" },
  qinzei: { name: "擒贼擒王", brief: "单体高伤害" },
  tiechong: { name: "铁甲冲锋", brief: "战法后再追一记普通攻击" },
  houjiao: { name: "战争吼叫", brief: "只打有士气的敌人，并削减其士气" },
  miji: { name: "密集阵型", brief: "短时间非计策伤害变为 1" },
  xingye: { name: "星夜偷袭", brief: "单体伤害，目标士气归零" },
  shengdong: { name: "声东击西", brief: "攻击同一横排" },
  quanmian: { name: "全面出击", brief: "攻击全体" },
  shimian: { name: "十面埋伏", brief: "全体伤害，可能混乱" },
  changqu: { name: "长驱直入", brief: "攻击同一纵列" },
  fanke: { name: "反客为主", brief: "偷取目标士气" },
  zhenfen: { name: "振奋", brief: "尝试使一名友军士气满盈" },
  zhanggu: { name: "战鼓", brief: "友军战法部队士气 +34，敌军 -5" },
  yiliao: { name: "医疗", brief: "按兵书、等级与智力恢复兵力" },
  huoji: { name: "火计", brief: "计策攻击一横排，可能落空" },
  beishui: { name: "背水奋战", brief: "发动后士气不回落，可连续施放" },
};

function g(row) {
  return { traits: {}, foe: false, starter: false, ...row };
}

export const GENERALS = [
  g({ id: "zhaolin", name: "赵霖", troop: "金甲骑", klass: "cavalry", skill: "qinzei", lead: 52, courage: 80, intel: 48, role: "tactic", traits: { dodge: 0.08, block: 0.08, crit: 0.1 }, brief: "综合能力强", art: "zhaolin", starter: true }),
  g({ id: "qiantao", name: "钱韬", troop: "弓骑兵", klass: "cavalry", skill: "tiechong", lead: 47, courage: 59, intel: 74, role: "tactic", traits: { crit: 0.18 }, brief: "擅长暴击", art: "qiantao", starter: true }),
  g({ id: "suncheng", name: "孙诚", troop: "火矛兵", klass: "spear", skill: "houjiao", lead: 74, courage: 57, intel: 49, role: "tactic", traits: { crit: 0.16 }, brief: "高暴击", art: "suncheng", starter: true }),
  g({ id: "lili", name: "李砺", troop: "锤步兵", klass: "infantry", skill: "miji", lead: 76, courage: 50, intel: 54, role: "tactic", traits: { block: 0.12 }, brief: "伤害高", art: "lili", starter: true }),
  g({ id: "zhouyue", name: "周玥", troop: "雪步兵", klass: "infantry", skill: "xingye", lead: 79, courage: 49, intel: 52, role: "tactic", traits: { dodge: 0.18, block: 0.1 }, brief: "机动性高", art: "zhouyue", starter: true }),
  g({ id: "wuna", name: "吴纳", troop: "焰骑兵", klass: "cavalry", skill: "shengdong", lead: 43, courage: 77, intel: 60, role: "tactic", traits: { dodge: 0.1, crit: 0.08 }, brief: "机动与伤害并重", art: "wuna", starter: true }),
  g({ id: "zhangbao", name: "张葆", troop: "掷矛卒", klass: "spear", skill: "xingye", lead: 43, courage: 69, intel: 63, role: "tactic", traits: { crit: 0.06 }, brief: "黄巾渠帅", art: "zhangbao" }),
  g({ id: "zhangjiao", name: "张皎", troop: "游骑兵", klass: "cavalry", skill: "shimian", lead: 63, courage: 42, intel: 81, role: "tactic", traits: { dodge: 0.16 }, brief: "机动性高", art: "zhangjiao" }),
  g({ id: "xurong", name: "徐嵘", troop: "楼车兵", klass: "mechanic", skill: "none", lead: 62, courage: 51, intel: 51, role: "mechanic", traits: { block: 0.06 }, brief: "机械单体", art: "xurong" }),
  g({ id: "huaxiong", name: "华泓", troop: "巨盾兵", klass: "shield", skill: "miji", lead: 62, courage: 87, intel: 38, role: "tactic", traits: { block: 0.24 }, brief: "善挡弓矢", art: "huaxiong" }),
  g({ id: "caiyan", name: "蔡晏", troop: "舞乐伎", klass: "support", skill: "zhenfen", lead: 43, courage: 29, intel: 87, role: "support", traits: { dodge: 0.06 }, brief: "振奋友军", art: "caiyan" }),
  g({ id: "jiaxu", name: "贾栩", troop: "火策师", klass: "scheme", skill: "huoji", lead: 33, courage: 28, intel: 93, role: "scheme", traits: { dodge: 0.08 }, brief: "计策易中", art: "jiaxu" }),
  g({ id: "gongsunzan", name: "裴瓒", troop: "长枪兵", klass: "spear", skill: "changqu", lead: 77, courage: 78, intel: 48, role: "tactic", traits: { block: 0.12 }, brief: "白马义从", art: "gongsunzan" }),
  g({ id: "huatuo", name: "华砣", troop: "医救护", klass: "medic", skill: "yiliao", lead: 68, courage: 40, intel: 103, role: "medic", traits: {}, brief: "救治兵力", art: "huatuo" }),
  g({ id: "liubiao", name: "刘标", troop: "鼓乐队", klass: "support", skill: "zhanggu", lead: 69, courage: 43, intel: 72, role: "drum", traits: {}, brief: "稳定提升士气", art: "liubiao" }),
  g({ id: "yanbaihu", name: "严琥", troop: "焰步兵", klass: "infantry", skill: "fanke", lead: 72, courage: 88, intel: 43, role: "tactic", traits: { dodge: 0.14, crit: 0.08 }, brief: "江东豪帅", art: "yanbaihu" }),
  g({ id: "huangjin_zu", name: "巾众", troop: "短刀卒", klass: "infantry", skill: "none", lead: 22, courage: 16, intel: 11, role: "tactic", traits: { block: 0.04 }, brief: "乌合", art: "rebel", foe: true }),
  g({ id: "huangjin_qi", name: "巾骑", troop: "轻骑兵", klass: "cavalry", skill: "none", lead: 28, courage: 24, intel: 12, role: "tactic", traits: { dodge: 0.08 }, brief: "游骑", art: "zhangbao", foe: true }),
  g({ id: "dong_bing", name: "凉兵", troop: "重步兵", klass: "infantry", skill: "none", lead: 36, courage: 30, intel: 16, role: "tactic", traits: { block: 0.1 }, brief: "董卓部众", art: "xurong", foe: true }),
  g({ id: "bandit", name: "山寇", troop: "短刃兵", klass: "infantry", skill: "shengdong", lead: 34, courage: 40, intel: 18, role: "tactic", traits: { crit: 0.08, dodge: 0.06 }, brief: "江东山寨", art: "yanbaihu", foe: true }),
];
export const GENERAL = Object.fromEntries(GENERALS.map((row) => [row.id, row]));
export const STARTERS = GENERALS.filter((row) => row.starter);

export const FORMATIONS = [
  { id: "changshe", name: "长蛇阵", stat: "normal", base: 0.1, step: 0.02, unlock: 0, desc: "提高普通攻击伤害。阵型较密，怕纵列与横排战法。" },
  { id: "yulin", name: "鱼鳞阵", stat: "block", base: 0.08, step: 0.015, unlock: 0, desc: "提高格挡。弓手在此阵中也能格挡。" },
  { id: "fengshi", name: "锋矢阵", stat: "tactic", base: 0.12, step: 0.02, unlock: 5, desc: "提高战法伤害。" },
  { id: "yanyue", name: "偃月阵", stat: "crit", base: 0.08, step: 0.012, unlock: 10, desc: "提高暴击。暴击无视闪避与格挡。" },
  { id: "zhuixing", name: "锥形阵", stat: "dodge", base: 0.08, step: 0.012, unlock: 15, desc: "提高闪避。闪避后双方都不涨士气。" },
  { id: "bagua", name: "八卦阵", stat: "scheme", base: 0.12, step: 0.02, unlock: 20, desc: "提高计策伤害。" },
  { id: "qixing", name: "七星阵", stat: "counter", base: 0.25, step: 0.03, unlock: 25, desc: "受到普通攻击时有机会反击。" },
  { id: "yanxing", name: "雁行阵", stat: "defense", base: 0.08, step: 0.012, unlock: 30, desc: "降低受到的伤害。阵型较疏，不易被一排打光。" },
];
export const FORMATION = Object.fromEntries(FORMATIONS.map((f) => [f.id, f]));

export const TECHS = [
  { id: "bingqi", name: "兵器", group: "mil", gov: "strategy", per: 10, unit: "普通攻击", merit: 12, silver: 80, minutes: 8 },
  { id: "kaijia", name: "铠甲", group: "mil", gov: "strategy", per: 7, unit: "普通防御", merit: 12, silver: 80, minutes: 8 },
  { id: "chongfeng", name: "冲锋", group: "mil", gov: "strategy", per: 25, unit: "战法攻击", merit: 16, silver: 100, minutes: 10 },
  { id: "liedui", name: "列队", group: "mil", gov: "strategy", per: 18, unit: "战法防御", merit: 16, silver: 100, minutes: 10 },
  { id: "gongcheng", name: "工程", group: "mil", gov: "strategy", per: 12, unit: "计策攻击", merit: 14, silver: 90, minutes: 9 },
  { id: "zhencha", name: "侦查", group: "mil", gov: "strategy", per: 8, unit: "计策防御", merit: 14, silver: 90, minutes: 9 },
  { id: "jiazhou", name: "将领甲胄", group: "mil", gov: "strategy", per: 10, unit: "带兵", merit: 18, silver: 120, minutes: 10 },
  { id: "junqi", name: "军旗", group: "mil", gov: "strategy", per: 20, unit: "带兵", merit: 22, silver: 140, minutes: 12 },
  { id: "xiwen", name: "战争檄文", group: "mil", gov: "strategy", per: 1, unit: "%军功", merit: 20, silver: 100, minutes: 8 },
  { id: "nongzheng", name: "农政", group: "civ", gov: "shangshu", per: 4, unit: "%农田", merit: 8, silver: 60, minutes: 6 },
  { id: "huozhi", name: "货殖", group: "civ", gov: "shangshu", per: 5, unit: "%交易量", merit: 8, silver: 60, minutes: 6 },
  { id: "zhengshou", name: "征收术", group: "civ", gov: "shangshu", per: 3, unit: "%征收", merit: 8, silver: 60, minutes: 6 },
  { id: "guanzhen", name: "官箴", group: "civ", gov: "shangshu", per: 2, unit: "%威望", merit: 8, silver: 60, minutes: 6 },
];

function bld(row) {
  return { silverExp: 1.56, foodExp: 1.38, timeExp: 1.25, silver: 200, food: 60, minutes: 8, start: 0, unlock: 0, house: false, ...row };
}

const HOUSE_UNLOCK = [0, 0, 0, 8, 14, 20, 26, 32, 40, 48];
const HOUSE_POS = [[14, 76], [24, 80], [12, 86], [20, 70], [32, 84], [8, 74], [36, 72], [18, 90], [28, 68], [6, 82]];

export const BUILDINGS = [
  bld({ id: "main", name: "主城", unlock: 0, start: 1, x: 50, y: 40, silver: 160, food: 70, minutes: 10, blurb: "城主府。等级即主公等级，其余建筑不得超过它。每升 1 级，军令上限 +1，并立即获得 1 个军令。主城不会被摧毁。" }),
  bld({ id: "granary", name: "粮仓", start: 1, x: 21, y: 54, silver: 120, food: 20, minutes: 8, blurb: "提高粮食储存上限。" }),
  bld({ id: "drill", name: "校场", start: 1, x: 24, y: 60, silver: 140, food: 40, minutes: 8, blurb: "提高训练效率。突飞猛进的经验和军功都随本场等级增长；二校场只加经验，不加军功。" }),
  bld({ id: "drill2", name: "二校场", unlock: 85, x: 34, y: 52, silver: 500, food: 160, minutes: 28, blurb: "主城 85 级后出现。与一校场同级时，突飞经验加倍，消耗的军功仍只看一校场。" }),
  bld({ id: "shop", name: "商店", start: 1, x: 84, y: 50, silver: 130, food: 20, minutes: 8, blurb: "购买装备。主城不超过 10 级时，强化成功率固定为 100%。主城 30 级且商店或市场达到 21 级后，可委派马商与披风商。" }),
  bld({ id: "vault", name: "银库", start: 1, x: 90, y: 42, silver: 150, food: 20, minutes: 8, blurb: "提高银币储存上限。满仓后征收与战利银币不再增加。" }),
  bld({ id: "shangshu", name: "尚书台", start: 1, x: 62, y: 44, silver: 140, food: 30, minutes: 8, blurb: "内政科技：农政、货殖、征收术、官箴。等级限制这些科技的上限。鱼鳞、长蛇的研究上限取尚书台与军机处中较高者。" }),
  bld({ id: "strategy", name: "军机处", unlock: 11, x: 30, y: 44, silver: 220, food: 80, minutes: 14, blurb: "军事科技与高阶阵法。科技等级不能超过军机处。每 5 级开放一种新阵法。" }),
  bld({ id: "market", name: "市场", unlock: 12, x: 70, y: 58, silver: 200, food: 40, minutes: 12, blurb: "买卖粮食。粮价约每 8 个时辰循环于 0.50 到 1.90 之间。每日交易量在子时刷新，升级市场也会立刻补满交易量。黑市按现价两倍无限购买。" }),
  bld({ id: "barracks", name: "兵营", unlock: 15, x: 38, y: 64, silver: 210, food: 90, minutes: 12, blurb: "补充兵力，并按等级×200 募集义兵。义兵冷却 30 分钟，每日 10 次。主城 16 级起，战损不再自动补满。" }),
  bld({ id: "account", name: "账房", unlock: 25, x: 8, y: 36, silver: 280, food: 60, minutes: 16, blurb: "按等级提高征收所得，每级 +5%。" }),
  bld({ id: "mint", name: "铸币厂", unlock: 35, x: 78, y: 30, silver: 320, food: 70, minutes: 18, blurb: "提高征收时获得 10 金的概率。" }),
  bld({ id: "post", name: "驿站", unlock: 41, x: 6, y: 54, silver: 340, food: 80, minutes: 18, blurb: "向邻郡派出商队。同时出发的商队数等于驿站等级（最多按等级计）。同一城池每日一次。" }),
  bld({ id: "bank", name: "钱庄", unlock: 45, x: 94, y: 56, silver: 360, food: 80, minutes: 18, blurb: "提高每支商队的利润。" }),
  bld({ id: "textile", name: "纺织局", unlock: 82, x: 48, y: 88, silver: 600, food: 140, minutes: 26, blurb: "以粮食织布换银。每日次数等于建筑等级，卯时刷新。" }),
  bld({ id: "smith", name: "铁匠铺", unlock: 101, x: 76, y: 78, silver: 800, food: 200, minutes: 30, blurb: "铁匠铺升到 100 级后可魔化装备。魔化要求魔力不低于 90%，消耗玉石，为装备附加统、勇、智。" }),
  ...HOUSE_UNLOCK.map((unlock, i) => bld({
    id: `house${i + 1}`,
    name: `民居${i + 1}`,
    unlock,
    start: i < 3 ? 1 : 0,
    x: HOUSE_POS[i][0],
    y: HOUSE_POS[i][1],
    silver: 90,
    food: 24,
    minutes: 6,
    house: true,
    blurb: "提高征收。民居尽量与主城同级。第 4 座起随主城等级开放，最多 10 座（主城 48 级）。",
  })),
];
export const BUILDING = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

export const REGIONS = [
  { id: "pingyuan", name: "平原", min: 1, max: 20, need: null, desc: "黄巾初起之地。主城上限 20 级。" },
  { id: "beiping", name: "北平", min: 15, max: 45, need: "huangjin", desc: "扫平黄巾后可迁入。主城上限 45 级。" },
  { id: "luoyang", name: "洛阳", min: 30, max: 70, need: "dongzhuo", desc: "击破董卓势力后可迁入。主城上限 70 级。" },
  { id: "jingxiang", name: "荆襄", min: 55, max: 100, need: "minor", desc: "平定小势力后可迁入。主城上限 100 级。" },
  { id: "kuaiji", name: "会稽", min: 80, max: 130, need: "yan", desc: "击败严琥后可迁入。主城上限 130 级。" },
];
export const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export const FACTIONS = [
  { id: "huangjin", name: "黄巾势力", region: "平原" },
  { id: "dongzhuo", name: "董卓势力", region: "汜水" },
  { id: "minor", name: "小势力", region: "北地" },
  { id: "yan", name: "严琥", region: "吴郡" },
];

function node(row) {
  return { kind: "normal", req: [], reward: {}, eliteLimit: 3, ...row };
}

export const NODES = [
  node({ id: "hj1", faction: "huangjin", name: "前哨部队", level: 1, x: 22, y: 70, enemies: [{ who: "huangjin_zu", level: 1, pos: 2, hp: 520 }], reward: { silver: 280, food: 180, merit: 36, prestige: 12 } }),
  node({ id: "hj2", faction: "huangjin", name: "游骑斥候", level: 3, x: 34, y: 52, req: ["hj1"], enemies: [{ who: "huangjin_qi", level: 3, pos: 1 }, { who: "huangjin_zu", level: 2, pos: 3 }], reward: { silver: 360, food: 240, merit: 44, prestige: 20 } }),
  node({ id: "hj3", faction: "huangjin", name: "渠帅亲卫", level: 6, kind: "elite", x: 48, y: 46, req: ["hj2"], enemies: [{ who: "huangjin_zu", level: 6, pos: 2, hp: 780 }, { who: "huangjin_qi", level: 5, pos: 5 }], reward: { silver: 520, food: 280, merit: 64, prestige: 36, gear: "armor_blue" } }),
  node({ id: "hj4", faction: "huangjin", name: "张葆", level: 8, kind: "leader", x: 40, y: 74, req: ["hj3"], enemies: [{ who: "zhangbao", level: 8, pos: 2 }, { who: "huangjin_zu", level: 6, pos: 1 }, { who: "huangjin_zu", level: 6, pos: 3 }], reward: { silver: 760, merit: 90, prestige: 80, recruit: "zhangbao" } }),
  node({ id: "hj5", faction: "huangjin", name: "张皎", level: 12, kind: "leader", x: 62, y: 40, req: ["hj4"], enemies: [{ who: "zhangjiao", level: 12, pos: 5 }, { who: "huangjin_qi", level: 10, pos: 1 }, { who: "huangjin_qi", level: 10, pos: 3 }, { who: "huangjin_zu", level: 9, pos: 8 }], reward: { silver: 1200, merit: 130, prestige: 160, gold: 15, gear: "horse_blue", recruit: "zhangjiao" } }),
  node({ id: "hjx1", faction: "huangjin", name: "???", level: 0, kind: "locked", x: 58, y: 66, req: ["never"] }),
  node({ id: "hjx2", faction: "huangjin", name: "???", level: 0, kind: "locked", x: 74, y: 54, req: ["never"] }),

  node({ id: "dz1", faction: "dongzhuo", name: "徐嵘游骑", level: 14, kind: "leader", x: 26, y: 58, req: ["hj5"], enemies: [{ who: "xurong", level: 14, pos: 2 }, { who: "dong_bing", level: 12, pos: 5 }], reward: { silver: 980, merit: 100, prestige: 110, recruit: "xurong" } }),
  node({ id: "dz2", faction: "dongzhuo", name: "虎牢壁垒", level: 16, kind: "elite", x: 46, y: 50, req: ["dz1"], enemies: [{ who: "dong_bing", level: 16, pos: 2 }, { who: "dong_bing", level: 15, pos: 1 }, { who: "dong_bing", level: 15, pos: 3 }], reward: { silver: 1100, merit: 120, prestige: 90, gear: "weapon_green", jade: 1 } }),
  node({ id: "dz3", faction: "dongzhuo", name: "华泓", level: 18, kind: "leader", x: 64, y: 42, req: ["dz2"], enemies: [{ who: "huaxiong", level: 18, pos: 2 }, { who: "dong_bing", level: 16, pos: 4 }, { who: "dong_bing", level: 16, pos: 6 }], reward: { silver: 1400, merit: 150, prestige: 180, recruit: "huaxiong", gold: 10 } }),
  node({ id: "dzx", faction: "dongzhuo", name: "???", level: 0, kind: "locked", x: 78, y: 64, req: ["never"] }),

  node({ id: "mi1", faction: "minor", name: "蔡晏行营", level: 16, kind: "leader", x: 28, y: 48, req: ["dz3"], enemies: [{ who: "caiyan", level: 16, pos: 5 }, { who: "dong_bing", level: 15, pos: 1 }, { who: "huangjin_qi", level: 15, pos: 3 }], reward: { silver: 1000, merit: 110, prestige: 120, recruit: "caiyan" } }),
  node({ id: "mi2", faction: "minor", name: "贾栩", level: 18, kind: "leader", x: 48, y: 62, req: ["mi1"], enemies: [{ who: "jiaxu", level: 18, pos: 5 }, { who: "dong_bing", level: 16, pos: 2 }], reward: { silver: 1200, merit: 130, prestige: 140, recruit: "jiaxu", gear: "book_green" } }),
  node({ id: "mi3", faction: "minor", name: "裴瓒", level: 20, kind: "leader", x: 66, y: 46, req: ["mi2"], enemies: [{ who: "gongsunzan", level: 20, pos: 2 }, { who: "huangjin_qi", level: 18, pos: 1 }, { who: "huangjin_qi", level: 18, pos: 3 }], reward: { silver: 1600, merit: 160, prestige: 200, recruit: "gongsunzan" } }),
  node({ id: "mix", faction: "minor", name: "???", level: 0, kind: "locked", x: 80, y: 70, req: ["never"] }),

  node({ id: "yb1", faction: "yan", name: "鼓吹营", level: 22, kind: "leader", x: 30, y: 56, req: ["mi3"], enemies: [{ who: "liubiao", level: 22, pos: 4 }, { who: "bandit", level: 20, pos: 2 }], reward: { silver: 1500, merit: 150, prestige: 160, recruit: "liubiao" } }),
  node({ id: "yb2", faction: "yan", name: "华砣", level: 24, kind: "leader", x: 50, y: 44, req: ["yb1"], enemies: [{ who: "huatuo", level: 24, pos: 5 }, { who: "bandit", level: 22, pos: 1 }, { who: "bandit", level: 22, pos: 3 }], reward: { silver: 1600, merit: 140, prestige: 150, recruit: "huatuo", jade: 2 } }),
  node({ id: "yb3", faction: "yan", name: "严琥", level: 26, kind: "leader", x: 68, y: 60, req: ["yb2"], enemies: [{ who: "yanbaihu", level: 26, pos: 2 }, { who: "bandit", level: 24, pos: 1 }, { who: "bandit", level: 24, pos: 3 }, { who: "bandit", level: 23, pos: 5 }], reward: { silver: 2200, merit: 220, prestige: 280, gold: 20, recruit: "yanbaihu", gear: "weapon_yellow" } }),
  node({ id: "ybx", faction: "yan", name: "???", level: 0, kind: "locked", x: 84, y: 48, req: ["never"] }),
];
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));

export const FACTION_REWARDS = {
  huangjin: { silver: 1500, merit: 150, prestige: 300, gold: 20, gear: "weapon_green", jade: 1 },
  dongzhuo: { silver: 2000, merit: 180, prestige: 360, gold: 20, gear: "armor_green", jade: 1 },
  minor: { silver: 2400, merit: 200, prestige: 420, gold: 25, gear: "book_yellow", jade: 2 },
  yan: { silver: 3000, merit: 260, prestige: 520, gold: 30, gear: "horse_red", jade: 3 },
};

export const PLOTS = [
  { id: "garden", name: "城南菜圃", kind: "garden", need: 1, x: 18, y: 62 },
  { id: "thin", name: "薄田", kind: "thin", need: 10, x: 32, y: 58 },
  { id: "normal", name: "常田", kind: "normal", need: 10, x: 46, y: 64 },
  { id: "rich", name: "沃田", kind: "rich", need: 12, x: 60, y: 56 },
];

export const NPC_FARMS = [
  { id: "nf1", name: "城西沃土", region: "pingyuan", per: "npc", needMain: 10, enemy: "huangjin_zu", level: 8, x: 24, y: 48 },
];

export const MINES = [
  { id: "mine1", name: "平原小矿", region: "pingyuan", perHour: 50, needMain: 21, enemy: "huangjin_zu", level: 12 },
  { id: "mine2", name: "北平富矿", region: "beiping", perHour: 120, needMain: 28, enemy: "dong_bing", level: 20 },
];

export const VASSALS = [
  { id: "v1", name: "县令刘艾", region: "pingyuan", power: 3, needPrestige: 2000, enemy: "huangjin_qi", level: 10 },
  { id: "v2", name: "亭侯韩猛", region: "beiping", power: 5, needPrestige: 8000, enemy: "dong_bing", level: 18 },
  { id: "v3", name: "都尉张济", region: "luoyang", power: 8, needPrestige: 20000, enemy: "bandit", level: 28 },
];

export const CARAVAN_CITIES = [
  { id: "lin", name: "邻县" },
  { id: "beihai", name: "北海" },
  { id: "guangling", name: "广陵" },
];

export const RANKS = [
  { id: "none", name: "白身", prestige: 0, silver: 0, gold: 0, dmg: 0, red: 0 },
  { id: "ting", name: "亭长", prestige: 80, silver: 120, gold: 0, dmg: 0, red: 0 },
  { id: "li", name: "里正", prestige: 200, silver: 200, gold: 0, dmg: 0, red: 0 },
  { id: "wei", name: "县尉", prestige: 500, silver: 320, gold: 1, dmg: 0, red: 0 },
  { id: "ling", name: "县令", prestige: 1200, silver: 520, gold: 1, dmg: 0, red: 0 },
  { id: "taishou", name: "太守", prestige: 3000, silver: 900, gold: 2, dmg: 0, red: 0 },
  { id: "cishi", name: "州刺史", prestige: 8000, silver: 1400, gold: 3, dmg: 0, red: 0 },
  { id: "zhoumu", name: "州牧", prestige: 20000, silver: 2200, gold: 5, dmg: 0, red: 0 },
  { id: "jiangjun", name: "将军", prestige: 50000, silver: 3500, gold: 8, dmg: 0, red: 0 },
  { id: "weijiang", name: "卫将军", prestige: 100000, silver: 5000, gold: 10, dmg: 0, red: 0 },
  { id: "dajiang", name: "大将军", prestige: 200000, silver: 8000, gold: 15, dmg: 0, red: 0 },
  ...[0.05, 0.05, 0.1, 0.1, 0.15, 0.15, 0.2, 0.2, 0.25, 0.25].map((dmg, i) => ({
    id: `dudu${i + 1}`,
    name: `大都督${i + 1}星`,
    prestige: 400000 + i * 80000,
    silver: 12000 + i * 2000,
    gold: 20 + i * 2,
    dmg,
    red: [0, 0.05, 0.05, 0.1, 0.1, 0.15, 0.15, 0.2, 0.2, 0.25][i],
  })),
];

export function rankOf(prestige) {
  let cur = RANKS[0];
  for (const r of RANKS) if (prestige >= r.prestige) cur = r;
  return cur;
}

export function nextRank(prestige) {
  return RANKS.find((r) => r.prestige > prestige) || null;
}

export const MAIN_QUESTS = [
  { id: "hq", title: "将主城升到 2 级", hint: "点开主城，放入建筑队列。", reward: { silver: 300, merit: 20 } },
  { id: "tr", title: "训练任意武将", hint: "打开校场，开始一次训练或突飞。", reward: { food: 400, merit: 15 } },
  { id: "bt", title: "击败前哨部队", hint: "从征战进入黄巾势力。", reward: { merit: 40, prestige: 20, gear: "weapon_white" } },
  { id: "buy", title: "在商店购买一件武器", hint: "底部商店可购环首刀。", reward: { silver: 200, merit: 15 } },
  { id: "eq", title: "为主将装备武器", hint: "在校场行囊中点选武器。", reward: { merit: 20, food: 200 } },
  { id: "drill", title: "将校场升至 3 级", hint: "校场等级决定训练与突飞。", reward: { gold: 8, merit: 30 } },
  { id: "scout", title: "击败黄巾游骑", hint: "前哨之后的第二战。", reward: { merit: 40, silver: 500 } },
  { id: "levy3", title: "完成 3 次征收", hint: "点主城，或左侧「征收可能」。", reward: { silver: 300, loyalty: 2 } },
  { id: "recruit", title: "招降一名武将", hint: "击败张葆即可招降。", reward: { merit: 50, prestige: 40 } },
  { id: "jingxiang", title: "荆襄在望", hint: "扫平黄巾势力，包括张皎。", reward: { silver: 800, merit: 100, prestige: 200, gear: "cloak_blue" } },
];

export const LEVY_EVENTS = [
  {
    id: "famine",
    text: "灾民聚在城门求赈。开仓会安民，闭门会伤民忠。",
    choices: [
      { label: "开仓（粮 -180，民忠 +4，威望 +2）", food: -180, loyalty: 4, prestige: 2 },
      { label: "请他们自谋生路（民忠 -3）", loyalty: -3 },
    ],
  },
  {
    id: "rich",
    text: "城中富户愿为这一次征收加捐。",
    choices: [
      { label: "收捐（本次银币 +25%，民忠 -1）", silverMul: 1.25, loyalty: -1 },
      { label: "婉拒（民忠 +1）", loyalty: 1 },
    ],
  },
  {
    id: "deserter",
    text: "巡夜抓到逃兵。",
    choices: [
      { label: "编入义从（军功 +25）", merit: 25 },
      { label: "释放（民忠 +2）", loyalty: 2 },
    ],
  },
  {
    id: "omen",
    text: "市井传言有祥瑞。",
    choices: [
      { label: "祭告（威望 +12，金 -1）", prestige: 12, gold: -1 },
      { label: "置之不理" },
    ],
  },
];

export const DAILY_TYPES = [
  { type: "campaign", name: "征战" },
  { type: "levy", name: "征收" },
  { type: "trade", name: "粮食买卖" },
  { type: "enhance", name: "升级装备" },
  { type: "cultivate", name: "洗属性" },
  { type: "farm", name: "农田占领" },
  { type: "mine", name: "银矿" },
  { type: "attack", name: "征服" },
];

export function rollDailies(dayIndex, bestStar) {
  const tasks = [];
  for (let i = 0; i < 3; i++) {
    const type = DAILY_TYPES[(dayIndex + i * 3) % DAILY_TYPES.length];
    let stars = 1 + (hashStr(`${dayIndex}:${i}`) % 3);
    if (bestStar >= 3 && hashStr(`${dayIndex}:s:${i}`) % 5 === 0) stars = 4 + (hashStr(`${dayIndex}:t:${i}`) % 2);
    const bookQ = ["", "", "", "", "white", "blue", "green", "yellow", "red", "purple"][stars] || "";
    tasks.push({
      id: `${dayIndex}-${type.type}-${i}`,
      type: type.type,
      name: type.name,
      stars,
      need: stars,
      merit: 15 * stars,
      book: stars >= 4 ? `book_${bookQ}` : null,
    });
  }
  return tasks;
}

/** Early daily tasks. The level-40 set in rollDailies replaces these. */
export function starterDailies() {
  return [
    { id: "s-levy", type: "levy", name: "征收一次", stars: 1, need: 1, merit: 8, book: null },
    { id: "s-campaign", type: "campaign", name: "出征一次", stars: 1, need: 1, merit: 10, book: null },
    { id: "s-cultivate", type: "cultivate", name: "培养一次", stars: 1, need: 1, merit: 8, book: null },
  ];
}

export const SIGN_REWARDS = [
  { silver: 200 },
  { food: 300 },
  { merit: 15 },
  { silver: 400 },
  { gold: 2 },
  { food: 500 },
  { merit: 30, gold: 3 },
];

export const ONLINE_TIERS = [
  { id: "m1", sec: 60, name: "在线一刻", reward: { food: 200 } },
  { id: "m2", sec: 180, name: "在线三刻", reward: { silver: 300 } },
  { id: "m3", sec: 600, name: "在线十刻", reward: { merit: 20 } },
];

export const ACHIEVEMENTS = [
  { id: "firstblood", name: "初阵", blurb: "赢得一场战斗", reward: { merit: 10 }, test: (s) => s.stats.wins >= 1 },
  { id: "taxman", name: "税吏", blurb: "完成三次征收", reward: { silver: 200 }, test: (s) => s.stats.levy >= 3 },
  { id: "builder", name: "筑城", blurb: "主城达到 2 级", reward: { food: 200 }, test: (s) => (s.buildings.main || 0) >= 2 },
];

export const ACT_ORDER = [7, 4, 1, 8, 5, 2, 9, 6, 3];

export function rowOf(pos) {
  if ([1, 4, 7].includes(pos)) return 0;
  if ([2, 5, 8].includes(pos)) return 1;
  return 2;
}
export function colOf(pos) {
  if (pos <= 3) return 0;
  if (pos <= 6) return 1;
  return 2;
}

export function portraitSrc(art) {
  return `assets/portraits/portrait-${art || "lord"}.webp`;
}

export const NATIONS = [
  { id: "wei", name: "魏", color: "#8eb4e8" },
  { id: "shu", name: "蜀", color: "#8fce8f" },
  { id: "wu", name: "吴", color: "#e07060" },
];

export const AI_LORDS = [
  { id: "cao", name: "曹泓", nation: "wei", color: "blue", level: 14, region: "beiping", foe: "dong_bing" },
  { id: "xia", name: "夏恩", nation: "wei", color: "green", level: 18, region: "beiping", foe: "dong_bing" },
  { id: "guan", name: "关坪", nation: "shu", color: "blue", level: 15, region: "jingxiang", foe: "huangjin_qi" },
  { id: "zhang", name: "张豹", nation: "shu", color: "gold", level: 22, region: "jingxiang", foe: "huangjin_qi" },
  { id: "han", name: "韩铛", nation: "wu", color: "green", level: 16, region: "kuaiji", foe: "bandit" },
  { id: "jiang", name: "蒋沁", nation: "wu", color: "white", level: 12, region: "kuaiji", foe: "bandit" },
  { id: "li", name: "李钿", nation: "wei", color: "gold", level: 24, region: "luoyang", foe: "dong_bing" },
  { id: "ma", name: "马肃", nation: "shu", color: "blue", level: 13, region: "pingyuan", foe: "huangjin_zu" },
];

export const COLOR_PRESTIGE = { white: 0, blue: 40, green: 90, gold: 160 };
export const COLOR_DOWN = { gold: "green", green: "blue", blue: "white", white: "white" };

export const MALL = [
  { id: "orders", name: "军令", gold: 8, orders: 1, daily: 5 },
  { id: "jade", name: "玉石", gold: 10, jade: 1, daily: 3 },
  { id: "book", name: "青囊书", gold: 12, gear: "book_blue", daily: 2 },
  { id: "seal", name: "铜兵符", gold: 15, gear: "seal_blue", daily: 2 },
];

export const CHAT_SEED = [
  { ch: "世", text: "系统：辰时已过，免费征战已刷新。" },
  { ch: "世", text: "系统：粮价正在上行，黑市仍是现价的两倍。" },
  { ch: "魏", text: "曹泓：北平缺粮，谁有余粮通商。" },
  { ch: "蜀", text: "关坪：荆襄道上黄巾余部又聚了。" },
  { ch: "吴", text: "韩铛：会稽海风大，商队晚半个时辰。" },
  { ch: "世", text: "系统：弱势两国自动结盟，彼此不能互攻。" },
  { ch: "世", text: "系统：狩猎场近郊今日还可入场。" },
  { ch: "世", text: "系统：商城兵符限购，子时后的亥时刷新。" },
  { ch: "魏", text: "李钿：洛阳城门免战的，别白跑。" },
  { ch: "蜀", text: "张豹：绿名可以打，黄名威望更高。" },
  { ch: "吴", text: "蒋沁：白名受保护，动手会空耗军令。" },
  { ch: "世", text: "系统：军团战不耗军令，连胜记在贡献上。" },
];

export const LEGION_MATES = [
  { name: "王磊", role: "都伯" },
  { name: "陈起", role: "什长" },
  { name: "周邰", role: "伍长" },
  { name: "冯礼", role: "团卒" },
];
