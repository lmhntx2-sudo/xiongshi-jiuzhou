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
ITEMS.push(
  { id: "wujin_sword", name: "乌金剑", slot: "weapon", quality: "white", base: 22, price: 640, shop: false },
  { id: "chixia_sword", name: "赤霞剑", slot: "weapon", quality: "blue", base: 28, price: 1400, shop: false },
);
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
  xingye: { name: "星夜突袭", brief: "单体伤害，目标士气归零" },
  shengdong: { name: "声东击西", brief: "攻击同一横排" },
  quanmian: { name: "全面出击", brief: "攻击全体" },
  shimian: { name: "十面埋伏", brief: "全体伤害，可能混乱" },
  changqu: { name: "长驱直入", brief: "攻击同一纵列" },
  fanke: { name: "反客为主", brief: "偷取目标士气" },
  beishui: { name: "背水奋战", brief: "发动后士气不回落，可连续施放" },
  dacao: { name: "打草惊蛇", brief: "单体低伤" },
  wushuang: { name: "三国无双", brief: "同一目标连击两次" },
  zuoyou: { name: "左右击杀", brief: "单体" },
  yingzi: { name: "影子追击", brief: "单体" },
  panluan: { name: "叛乱攻击", brief: "单体" },
  andu: { name: "暗渡陈仓", brief: "单体" },
  kuangnu: { name: "狂怒之师", brief: "残兵越多，伤害越高" },
  mata: { name: "马踏千里", brief: "单体" },
  fangshou: { name: "防守反击", brief: "单体" },
  sanduan: { name: "三段击", brief: "同一目标连击三次" },
  anying: { name: "暗影突袭", brief: "单体" },
  qiyi: { name: "起义攻击", brief: "单体" },
  manyu: { name: "满血玉石", brief: "满兵时伤害极高" },
  zhenfen: { name: "振奋", brief: "尝试使一名友军士气满盈" },
  zhanggu: { name: "战鼓", brief: "友军战法部队士气 +34，敌军 -5" },
  yiliao: { name: "医疗", brief: "按兵书与将星恢复兵力" },
  huoji: { name: "火计", brief: "计策攻击一横排，可能落空" },
};

function g(row) {
  return { traits: {}, foe: false, starter: false, ...row };
}

export const GENERALS = [
  g({ id: "zhaolin", name: "赵林", troop: "黄金骑", klass: "cavalry", skill: "qinzei", lead: 52, courage: 80, intel: 48, role: "tactic", traits: { dodge: 0.08, block: 0.08, crit: 0.1 }, brief: "综合能力强", art: "zhaolin", starter: true }),
  g({ id: "qiantao", name: "钱涛", troop: "战弓骑", klass: "cavalry", skill: "tiechong", lead: 47, courage: 66, intel: 74, role: "tactic", traits: { crit: 0.18 }, brief: "擅长暴击", art: "qiantao", starter: true }),
  g({ id: "suncheng", name: "孙成", troop: "烈火掷矛", klass: "spear", skill: "houjiao", lead: 74, courage: 57, intel: 49, role: "tactic", traits: { crit: 0.16 }, brief: "高暴击", art: "suncheng", starter: true }),
  g({ id: "lili", name: "李立", troop: "铁锤重步", klass: "infantry", skill: "miji", lead: 76, courage: 50, intel: 54, role: "tactic", traits: { block: 0.12 }, brief: "伤害高", art: "lili", starter: true }),
  g({ id: "zhouyue", name: "周月", troop: "踏雪轻步", klass: "infantry", skill: "xingye", lead: 79, courage: 49, intel: 52, role: "tactic", traits: { dodge: 0.18, block: 0.1 }, brief: "机动性高", art: "zhouyue", starter: true }),
  g({ id: "wuna", name: "吴娜", troop: "烈火骑", klass: "cavalry", skill: "shengdong", lead: 43, courage: 77, intel: 60, role: "tactic", traits: { dodge: 0.1, crit: 0.08 }, brief: "机动与伤害并重", art: "wuna", starter: true }),
  g({ id: "zhangliang", name: "张梁", troop: "刀兵", klass: "infantry", skill: "quanmian", lead: 68, courage: 50, intel: 49, role: "tactic", silver: 500, traits: { crit: 0.06 }, brief: "伤害高", art: "rebel" }),
  g({ id: "zhangbao", name: "张宝", troop: "投矛兵", klass: "spear", skill: "xingye", lead: 43, courage: 69, intel: 63, role: "tactic", silver: 800, traits: { crit: 0.08 }, brief: "伤害高", art: "zhangbao" }),
  g({ id: "zhangjiao", name: "张角", troop: "游击骑", klass: "cavalry", skill: "shimian", lead: 63, courage: 42, intel: 81, role: "tactic", silver: 1000, traits: { dodge: 0.16 }, brief: "机动性高", art: "zhangjiao" }),
  g({ id: "xurong", name: "徐荣", troop: "箭楼车", klass: "mechanic", skill: "none", lead: 62, courage: 51, intel: 51, role: "mechanic", silver: 2000, traits: { block: 0.06 }, brief: "对单体造成伤害", art: "xurong" }),
  g({ id: "huaxiong", name: "华雄", troop: "盾兵", klass: "shield", skill: "miji", lead: 62, courage: 87, intel: 38, role: "tactic", silver: 3000, traits: { block: 0.24 }, brief: "弓兵伤害减少", art: "huaxiong" }),
  g({ id: "liru", name: "李儒", troop: "雷击术士", klass: "scheme", skill: "huoji", lead: 46, courage: 35, intel: 88, role: "scheme", silver: 3000, traits: { dodge: 0.06 }, brief: "成功率低，威力大", art: "jiaxu" }),
  g({ id: "dongzhuo", name: "董卓", troop: "劲弩兵", klass: "archer", skill: "qinzei", lead: 61, courage: 80, intel: 28, role: "tactic", silver: 4000, traits: { crit: 0.16 }, brief: "擅长爆击", art: "lord" }),
  g({ id: "caiyan", name: "蔡琰", troop: "舞姬", klass: "support", skill: "zhenfen", lead: 43, courage: 29, intel: 87, role: "support", traits: { dodge: 0.06 }, brief: "振奋友军", art: "caiyan" }),
  g({ id: "jiaxu", name: "贾诩", troop: "火策士", klass: "scheme", skill: "huoji", lead: 33, courage: 28, intel: 93, role: "scheme", traits: { dodge: 0.08 }, brief: "计策易中", art: "jiaxu" }),
  g({ id: "gongsunzan", name: "公孙瓒", troop: "枪兵", klass: "spear", skill: "changqu", lead: 77, courage: 78, intel: 48, role: "tactic", traits: { block: 0.12 }, brief: "白马义从", art: "gongsunzan" }),
  g({ id: "huatuo", name: "华佗", troop: "医疗队", klass: "medic", skill: "yiliao", lead: 68, courage: 40, intel: 103, role: "medic", traits: {}, brief: "救治兵力", art: "huatuo" }),
  g({ id: "liubiao", name: "刘表", troop: "战鼓队", klass: "support", skill: "zhanggu", lead: 69, courage: 43, intel: 72, role: "drum", traits: {}, brief: "稳定提升士气", art: "liubiao" }),
  g({ id: "yanbaihu", name: "严白虎", troop: "烈火轻步", klass: "infantry", skill: "fanke", lead: 72, courage: 88, intel: 43, role: "tactic", traits: { dodge: 0.14, crit: 0.08 }, brief: "江东豪帅", art: "yanbaihu" }),
  g({ id: "huangjin_zu", name: "黄巾卒", troop: "刀兵", klass: "infantry", skill: "none", lead: 22, courage: 16, intel: 11, role: "tactic", traits: { block: 0.04 }, brief: "乌合", art: "rebel", foe: true }),
  g({ id: "huangjin_qi", name: "黄巾骑", troop: "轻骑", klass: "cavalry", skill: "none", lead: 28, courage: 24, intel: 12, role: "tactic", traits: { dodge: 0.08 }, brief: "游骑", art: "zhangbao", foe: true }),
  g({ id: "dong_bing", name: "西凉兵", troop: "重步", klass: "infantry", skill: "none", lead: 36, courage: 30, intel: 16, role: "tactic", traits: { block: 0.1 }, brief: "董卓部众", art: "xurong", foe: true }),
  g({ id: "bandit", name: "山贼", troop: "短兵", klass: "infantry", skill: "shengdong", lead: 34, courage: 40, intel: 18, role: "tactic", traits: { crit: 0.08, dodge: 0.06 }, brief: "江东山寨", art: "yanbaihu", foe: true }),
  g({ id: "guanhai", name: "管亥", troop: "刀兵", klass: "infantry", skill: "houjiao", lead: 40, courage: 36, intel: 18, role: "tactic", traits: { block: 0.06 }, brief: "黄巾渠帅", art: "rebel", foe: true }),
  g({ id: "chengyuanzhi", name: "程远志", troop: "刀兵", klass: "infantry", skill: "none", lead: 44, courage: 32, intel: 20, role: "tactic", traits: { block: 0.08 }, brief: "黄巾都尉", art: "rebel", foe: true }),
  g({ id: "dengmao", name: "邓茂", troop: "刀兵", klass: "infantry", skill: "none", lead: 38, courage: 34, intel: 16, role: "tactic", traits: {}, brief: "黄巾部将", art: "rebel", foe: true }),
  g({ id: "gaosheng", name: "高升", troop: "刀兵", klass: "infantry", skill: "dacao", lead: 42, courage: 30, intel: 22, role: "tactic", traits: {}, brief: "黄巾部将", art: "rebel", foe: true }),
  g({ id: "gongdu", name: "龚都", troop: "刀兵", klass: "spear", skill: "none", lead: 40, courage: 33, intel: 20, role: "tactic", traits: {}, brief: "黄巾部将", art: "rebel", foe: true }),
  g({ id: "heyi", name: "何仪", troop: "刀兵", klass: "infantry", skill: "none", lead: 36, courage: 28, intel: 24, role: "tactic", traits: {}, brief: "黄巾部将", art: "rebel", foe: true }),
  g({ id: "liubi", name: "刘辟", troop: "轻骑", klass: "cavalry", skill: "none", lead: 41, courage: 35, intel: 18, role: "tactic", traits: { dodge: 0.06 }, brief: "黄巾部将", art: "zhangbao", foe: true }),
  g({ id: "peiyuanshao", name: "裴元绍", troop: "轻骑", klass: "cavalry", skill: "mata", lead: 39, courage: 37, intel: 16, role: "tactic", traits: { dodge: 0.08 }, brief: "黄巾部将", art: "zhangbao", foe: true }),
  g({ id: "zhangliang_boss", name: "张良", troop: "策士", klass: "scheme", skill: "huoji", lead: 48, courage: 30, intel: 70, role: "scheme", traits: { dodge: 0.06 }, brief: "黄巾军师", art: "jiaxu", foe: true }),
  g({ id: "fanchou", name: "樊稠", troop: "西凉骑", klass: "cavalry", skill: "changqu", lead: 50, courage: 48, intel: 28, role: "tactic", traits: { dodge: 0.06 }, brief: "董卓部将", art: "xurong", foe: true }),
  g({ id: "huzhen", name: "胡轸", troop: "西凉步", klass: "infantry", skill: "none", lead: 46, courage: 40, intel: 24, role: "tactic", traits: { block: 0.08 }, brief: "董卓部将", art: "xurong", foe: true }),
  g({ id: "guosi", name: "郭汜", troop: "西凉骑", klass: "cavalry", skill: "shengdong", lead: 52, courage: 46, intel: 30, role: "tactic", traits: { crit: 0.06 }, brief: "董卓部将", art: "huaxiong", foe: true }),
  g({ id: "lijue", name: "李傕", troop: "西凉步", klass: "infantry", skill: "quanmian", lead: 54, courage: 44, intel: 32, role: "tactic", traits: { block: 0.08 }, brief: "董卓部将", art: "huaxiong", foe: true }),
  g({ id: "lisu", name: "李肃", troop: "西凉步", klass: "spear", skill: "none", lead: 48, courage: 42, intel: 36, role: "tactic", traits: {}, brief: "董卓部将", art: "xurong", foe: true }),
  g({ id: "niufu", name: "牛辅", troop: "西凉步", klass: "shield", skill: "miji", lead: 55, courage: 40, intel: 26, role: "tactic", traits: { block: 0.14 }, brief: "董卓女婿", art: "lord", foe: true }),
  g({ id: "yangfeng", name: "杨奉", troop: "西凉骑", klass: "cavalry", skill: "none", lead: 50, courage: 46, intel: 28, role: "tactic", traits: { dodge: 0.06 }, brief: "董卓部将", art: "xurong", foe: true }),
  g({ id: "zhangji", name: "张济", troop: "西凉骑", klass: "cavalry", skill: "tiechong", lead: 52, courage: 50, intel: 30, role: "tactic", traits: { crit: 0.06 }, brief: "董卓部将", art: "huaxiong", foe: true }),
  g({ id: "diaochan", name: "貂蝉", troop: "舞姬", klass: "support", skill: "zhenfen", lead: 40, courage: 36, intel: 78, role: "support", traits: { dodge: 0.1 }, brief: "洛阳难关", art: "zhouyue", foe: true }),
  g({ id: "dongjun", name: "董卓亲军", troop: "重甲", klass: "infantry", skill: "none", lead: 48, courage: 40, intel: 20, role: "tactic", traits: { block: 0.1 }, brief: "军团", art: "lord", foe: true }),
];

const PRESTIGE_ROWS = [
  ["wei", "王双", 500, "qinzei", "cavalry"],
  ["shu", "张苞", 500, "changqu", "spear"],
  ["wu", "朱然", 500, "shengdong", "archer"],
  ["wei", "荀攸", 6000, "huoji", "scheme"],
  ["shu", "法正", 6000, "shimian", "scheme"],
  ["wu", "大乔", 6000, "zhenfen", "support"],
  ["wei", "郝昭", 20000, "miji", "shield"],
  ["shu", "赵广", 20000, "qinzei", "spear"],
  ["wu", "孙尚香", 20000, "xingye", "archer"],
  ["wei", "陈琳", 25000, "huoji", "scheme"],
  ["shu", "孙乾", 25000, "zhenfen", "support"],
  ["wu", "张纮", 25000, "huoji", "scheme"],
  ["wei", "夏侯霸", 30000, "tiechong", "cavalry"],
  ["shu", "费祎", 30000, "yiliao", "medic"],
  ["wu", "张悌", 30000, "changqu", "spear"],
  ["wei", "杨修", 38000, "fanke", "scheme"],
  ["shu", "傅士仁", 38000, "shengdong", "infantry"],
  ["wu", "诸葛瑾", 38000, "huoji", "scheme"],
  ["wei", "曹洪", 43000, "quanmian", "cavalry"],
  ["shu", "糜芳", 43000, "dacao", "infantry"],
  ["wu", "董袭", 43000, "tiechong", "infantry"],
  ["wei", "华歆", 50000, "beishui", "scheme"],
  ["shu", "秦宓", 50000, "huoji", "scheme"],
  ["wu", "步骘", 50000, "changqu", "spear"],
  ["wei", "文鸳", 60000, "xingye", "cavalry"],
  ["shu", "马良", 60000, "zhenfen", "support"],
  ["wu", "小乔", 60000, "zhenfen", "support"],
  ["wei", "陈群", 80000, "miji", "shield"],
  ["shu", "马谡", 80000, "shimian", "scheme"],
  ["wu", "李异", 80000, "houjiao", "infantry"],
  ["wei", "李典", 90000, "fangshou", "infantry"],
  ["shu", "邓芝", 90000, "changqu", "spear"],
  ["wu", "凌操", 90000, "qinzei", "cavalry"],
  ["wei", "乐进", 100000, "tiechong", "cavalry"],
  ["shu", "廖化", 100000, "quanmian", "infantry"],
  ["wu", "潘璋", 100000, "shengdong", "infantry"],
  ["wei", "曹植", 130000, "huoji", "scheme"],
  ["shu", "蒋琬", 130000, "yiliao", "medic"],
  ["wu", "程普", 130000, "miji", "shield"],
  ["wei", "程昱", 150000, "shimian", "scheme"],
  ["shu", "王平", 150000, "changqu", "spear"],
  ["wu", "周泰", 150000, "beishui", "infantry"],
  ["wei", "庞德", 170000, "qinzei", "cavalry"],
  ["shu", "关平", 170000, "qinzei", "spear"],
  ["wu", "张昭", 170000, "huoji", "scheme"],
  ["wei", "曹彰", 190000, "wushuang", "cavalry"],
  ["shu", "关索", 190000, "sanduan", "spear"],
  ["wu", "凌统", 190000, "xingye", "cavalry"],
  ["wei", "曹仁", 210000, "miji", "shield"],
  ["shu", "周仓", 210000, "houjiao", "infantry"],
  ["wu", "蒋钦", 210000, "changqu", "spear"],
  ["wei", "司马师", 240000, "fanke", "scheme"],
  ["shu", "关兴", 240000, "qinzei", "spear"],
  ["wu", "鲁肃", 240000, "zhanggu", "support"],
  ["wei", "于禁", 260000, "fangshou", "infantry"],
  ["shu", "徐庶", 260000, "huoji", "scheme"],
  ["wu", "韩当", 260000, "tiechong", "archer"],
  ["wei", "司马昭", 310000, "shimian", "scheme"],
  ["shu", "赵统", 310000, "changqu", "spear"],
  ["wu", "黄盖", 310000, "huoji", "scheme"],
  ["wei", "典韦", 340000, "wushuang", "infantry"],
  ["shu", "黄忠", 340000, "qinzei", "archer"],
  ["wu", "陆逊", 340000, "huoji", "scheme"],
  ["wei", "徐晃", 370000, "changqu", "cavalry"],
  ["shu", "庞统", 370000, "shimian", "scheme"],
  ["wu", "朱桓", 370000, "shengdong", "infantry"],
  ["wei", "荀彧", 420000, "beishui", "scheme"],
  ["shu", "魏延", 420000, "kuangnu", "cavalry"],
  ["wu", "孙坚", 420000, "qinzei", "spear"],
  ["wei", "张郃", 440000, "sanduan", "infantry"],
  ["shu", "马超", 440000, "tiechong", "cavalry"],
  ["wu", "徐盛", 440000, "miji", "shield"],
  ["wei", "夏侯渊", 450000, "xingye", "cavalry"],
  ["shu", "姜维", 450000, "changqu", "spear"],
  ["wu", "甘宁", 450000, "xingye", "cavalry"],
  ["wei", "许褚", 460000, "wushuang", "infantry"],
  ["shu", "张飞", 460000, "houjiao", "infantry"],
  ["wu", "太史慈", 460000, "qinzei", "archer"],
  ["wei", "郭嘉", 470000, "huoji", "scheme"],
  ["shu", "刘备", 470000, "zhenfen", "support"],
  ["wu", "孙策", 470000, "beishui", "cavalry"],
  ["wei", "司马懿", 480000, "shimian", "scheme"],
  ["shu", "关羽", 480000, "qinzei", "cavalry"],
  ["wu", "孙权", 480000, "changqu", "spear"],
  ["wei", "夏侯惇", 490000, "tiechong", "cavalry"],
  ["shu", "赵云", 490000, "sanduan", "spear"],
  ["wu", "吕蒙", 490000, "fanke", "infantry"],
  ["wei", "曹操", 500000, "qinzei", "cavalry"],
  ["shu", "诸葛亮", 500000, "huoji", "scheme"],
  ["wu", "周瑜", 500000, "huoji", "scheme"],
];
const PRESTIGE_ART = ["zhaolin", "qiantao", "suncheng", "lili", "zhouyue", "wuna", "huaxiong", "xurong"];
PRESTIGE_ROWS.forEach(([nation, name, prestige, skill, klass], index) => {
  const tier = Math.min(36, Math.floor(prestige / 15000));
  const role = klass === "scheme" ? "scheme" : klass === "support" ? "support" : klass === "medic" ? "medic" : klass === "mechanic" ? "mechanic" : "tactic";
  GENERALS.push(g({
    id: `pw_${nation}_${index}`,
    name,
    troop: "威望部",
    klass,
    skill,
    lead: 58 + tier,
    courage: 56 + tier,
    intel: 54 + tier,
    role,
    nation,
    prestige,
    silver: 0,
    art: PRESTIGE_ART[index % PRESTIGE_ART.length],
    brief: "威望将",
    traits: {},
  }));
});

export const GENERAL = Object.fromEntries(GENERALS.map((row) => [row.id, row]));
export const STARTERS = GENERALS.filter((row) => row.starter);

export const FORMATIONS = [
  { id: "yulin", name: "鱼鳞阵", stat: "block", base: 0.08, step: 0.015, unlock: 1, desc: "军机处 1 级。提高格挡。弓兵在此阵中也能格挡。" },
  { id: "changshe", name: "长蛇阵", stat: "normal", base: 0.1, step: 0.02, unlock: 5, desc: "军机处 5 级。提高普通攻击。每级另加 0.5% 伤害。" },
  { id: "fengshi", name: "锋矢阵", stat: "tactic", base: 0.12, step: 0.02, unlock: 10, desc: "军机处 10 级。提高战法伤害，每级 0.5%。" },
  { id: "yanyue", name: "偃月阵", stat: "crit", base: 0.08, step: 0.012, unlock: 20, desc: "军机处 20 级。提高暴击。暴击无视闪避与格挡。" },
  { id: "zhuixing", name: "锥形阵", stat: "dodge", base: 0.08, step: 0.012, unlock: 30, desc: "军机处 30 级。提高闪避。闪避后双方都不涨士气。" },
  { id: "bagua", name: "八卦阵", stat: "scheme", base: 0.12, step: 0.02, unlock: 35, desc: "军机处 35 级。提高计策伤害，每级 0.5%。" },
  { id: "qixing", name: "七星阵", stat: "counter", base: 0.25, step: 0.03, unlock: 40, desc: "军机处 40 级。受到普通攻击时有机会反击。" },
  { id: "yanxing", name: "雁行阵", stat: "defense", base: 0.08, step: 0.012, unlock: 45, desc: "军机处 45 级。降低受到的伤害，每级 0.5%。" },
];
export const FORMATION = Object.fromEntries(FORMATIONS.map((f) => [f.id, f]));

export const TECHS = [
  { id: "bingqi", name: "兵器", group: "mil", gov: "strategy", need: 1, per: 10, unit: "普通攻击", merit: 12, silver: 80, minutes: 8 },
  { id: "jiazhou", name: "将领甲胄", group: "mil", gov: "strategy", need: 5, per: 10, unit: "带兵", merit: 18, silver: 120, minutes: 10 },
  { id: "chongfeng", name: "冲锋", group: "mil", gov: "strategy", need: 10, per: 25, unit: "战法攻击", merit: 16, silver: 100, minutes: 10 },
  { id: "kaijia", name: "铠甲", group: "mil", gov: "strategy", need: 15, per: 7, unit: "普通防御", merit: 12, silver: 80, minutes: 8 },
  { id: "liedui", name: "列队", group: "mil", gov: "strategy", need: 15, per: 18, unit: "战法防御", merit: 16, silver: 100, minutes: 10 },
  { id: "gongcheng", name: "工程", group: "mil", gov: "strategy", need: 30, per: 12, unit: "计策攻击", merit: 14, silver: 90, minutes: 9 },
  { id: "zhencha", name: "侦查", group: "mil", gov: "strategy", need: 35, per: 8, unit: "计策防御", merit: 14, silver: 90, minutes: 9 },
  { id: "junqi", name: "军旗", group: "mil", gov: "strategy", need: 40, per: 20, unit: "带兵", merit: 22, silver: 140, minutes: 12 },
  { id: "xiwen", name: "战争檄文", group: "mil", gov: "strategy", need: 50, per: 1, unit: "%军功", merit: 20, silver: 100, minutes: 8 },
  { id: "nongzheng", name: "农政", group: "civ", gov: "shangshu", per: 4, unit: "%农田", merit: 8, silver: 60, minutes: 6 },
  { id: "huozhi", name: "货殖", group: "civ", gov: "shangshu", per: 5, unit: "%交易量", merit: 8, silver: 60, minutes: 6 },
  { id: "zhengshou", name: "征收术", group: "civ", gov: "shangshu", per: 3, unit: "%征收", merit: 8, silver: 60, minutes: 6 },
  { id: "guanzhen", name: "官箴", group: "civ", gov: "shangshu", per: 2, unit: "%威望", merit: 8, silver: 60, minutes: 6 },
];

function bld(row) {
  return { silverExp: 1.5, foodExp: 1.38, timeExp: 1.25, silver: 200, food: 60, minutes: 8, start: 0, unlock: 0, house: false, ...row };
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
  bld({ id: "shangshu", name: "尚书台", start: 1, x: 62, y: 44, silver: 140, food: 30, minutes: 8, blurb: "内政科技：农政、货殖、征收术、官箴。等级限制这些科技的上限。" }),
  bld({ id: "strategy", name: "军机处", unlock: 0, start: 1, x: 30, y: 44, silver: 220, food: 80, minutes: 14, blurb: "军事科技与阵法。1 级鱼鳞，5 长蛇，10 锋矢，20 偃月，30 锥形，35 八卦，40 七星，45 雁行。科技不能超过军机处。" }),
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
  { id: "pingyuan", name: "平原", min: 1, max: 9, need: null, nation: null, desc: "新手区。主城上限 9 级。击败张角后可迁洛阳。" },
  { id: "luoyang", name: "洛阳", min: 1, max: 20, need: "huangjin", nation: null, desc: "主城上限 20 级。击败董卓势力后选择国家。" },
  { id: "beiping", name: "北平", min: 1, max: 30, need: "dongzhuo", nation: "wei", desc: "魏国 30 级区。" },
  { id: "jianning", name: "建宁", min: 1, max: 30, need: "dongzhuo", nation: "shu", desc: "蜀国 30 级区。" },
  { id: "wu", name: "吴", min: 1, max: 30, need: "dongzhuo", nation: "wu", desc: "吴国 30 级区。" },
];
export const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export const FACTIONS = [
  { id: "huangjin", name: "黄巾", region: "平原" },
  { id: "dongzhuo", name: "董卓", region: "洛阳" },
];

function spot(index, cols = 6) {
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { x: 12 + col * 14.5, y: 32 + row * 12 };
}

function rewardFor(level, extra = {}) {
  return {
    silver: 160 + level * 70,
    food: 80 + level * 30,
    merit: 18 + level * 6,
    prestige: 6 + level * 3,
    ...extra,
  };
}

function node(row, index) {
  const at = spot(index);
  return { kind: "normal", req: [], reward: rewardFor(row.level || 1), eliteLimit: 3, ...at, ...row };
}

const PINGYUAN = [
  ["py1", "前哨1", "normal", 1, [{ who: "huangjin_zu", level: 1, pos: 2, hp: 150 }]],
  ["py2", "前哨2", "normal", 1, [{ who: "huangjin_zu", level: 1, pos: 2, hp: 160 }]],
  ["py3", "管亥", "elite", 3, [{ who: "guanhai", level: 3, pos: 2, hp: 240 }], { gear: "armor_white" }],
  ["py4", "先锋部队1", "normal", 2, [{ who: "huangjin_zu", level: 2, pos: 2, hp: 170 }]],
  ["py5", "先锋部队2", "normal", 2, [{ who: "huangjin_qi", level: 2, pos: 1, hp: 150 }]],
  ["py6", "先锋部队3", "normal", 3, [{ who: "huangjin_zu", level: 3, pos: 2, hp: 160 }]],
  ["py7", "程远志", "elite", 4, [{ who: "chengyuanzhi", level: 4, pos: 2, hp: 210 }], { gear: "armor_blue" }],
  ["py8", "邓茂", "elite", 4, [{ who: "dengmao", level: 4, pos: 2, hp: 200 }]],
  ["py9", "张梁", "leader", 5, [{ who: "zhangliang", level: 5, pos: 2, hp: 320 }], { recruit: "zhangliang" }],
  ["py10", "中军部队1", "normal", 5, [{ who: "huangjin_zu", level: 5, pos: 2, hp: 200 }]],
  ["py11", "中军部队2", "normal", 5, [{ who: "huangjin_zu", level: 5, pos: 5, hp: 200 }]],
  ["py12", "中军部队3", "normal", 6, [{ who: "huangjin_qi", level: 6, pos: 1, hp: 170 }]],
  ["py13", "中军部队4", "normal", 6, [{ who: "huangjin_zu", level: 6, pos: 2, hp: 180 }]],
  ["py14", "高升", "elite", 6, [{ who: "gaosheng", level: 6, pos: 2, hp: 210 }]],
  ["py15", "龚都", "elite", 6, [{ who: "gongdu", level: 6, pos: 2, hp: 200 }]],
  ["py16", "何仪", "elite", 6, [{ who: "heyi", level: 6, pos: 5, hp: 190 }]],
  ["py17", "刘辟", "elite", 7, [{ who: "liubi", level: 7, pos: 1, hp: 200 }]],
  ["py18", "裴元绍", "elite", 7, [{ who: "peiyuanshao", level: 7, pos: 2, hp: 210 }]],
  ["py19", "张宝", "leader", 7, [{ who: "zhangbao", level: 7, pos: 2, hp: 260 }], { recruit: "zhangbao" }],
  ["py20", "张良", "boss", 8, [{ who: "zhangliang_boss", level: 8, pos: 5, hp: 240 }, { who: "huangjin_zu", level: 6, pos: 2, hp: 140 }]],
  ["py21", "张角", "leader", 9, [{ who: "zhangjiao", level: 9, pos: 5, hp: 220 }, { who: "huangjin_qi", level: 7, pos: 1, hp: 120 }], { recruit: "zhangjiao" }],
];

const LUOYANG = [
  ["ly1", "前哨1", "normal", 10, [{ who: "dong_bing", level: 10, pos: 2, hp: 220 }]],
  ["ly2", "前哨2", "normal", 10, [{ who: "dong_bing", level: 10, pos: 2, hp: 230 }]],
  ["ly3", "前哨3", "normal", 10, [{ who: "dong_bing", level: 10, pos: 5, hp: 230 }]],
  ["ly4", "樊稠", "elite", 11, [{ who: "fanchou", level: 11, pos: 2, hp: 320 }]],
  ["ly5", "徐荣", "leader", 12, [{ who: "xurong", level: 12, pos: 2, hp: 360 }], { recruit: "xurong" }],
  ["ly6", "先锋部队1", "normal", 12, [{ who: "dong_bing", level: 12, pos: 2, hp: 240 }]],
  ["ly7", "先锋部队2", "normal", 12, [{ who: "dong_bing", level: 12, pos: 1, hp: 220 }]],
  ["ly8", "先锋部队3", "normal", 13, [{ who: "dong_bing", level: 13, pos: 2, hp: 240 }]],
  ["ly9", "先锋部队4", "normal", 13, [{ who: "dong_bing", level: 13, pos: 3, hp: 240 }]],
  ["ly10", "胡轸", "elite", 13, [{ who: "huzhen", level: 13, pos: 2, hp: 340 }]],
  ["ly11", "郭汜", "elite", 14, [{ who: "guosi", level: 14, pos: 1, hp: 340 }]],
  ["ly12", "华雄", "leader", 14, [{ who: "huaxiong", level: 14, pos: 2, hp: 420 }], { recruit: "huaxiong" }],
  ["ly13", "左翼部队1", "normal", 14, [{ who: "dong_bing", level: 14, pos: 2, hp: 250 }]],
  ["ly14", "左翼部队2", "normal", 15, [{ who: "dong_bing", level: 15, pos: 5, hp: 250 }]],
  ["ly15", "左翼部队3", "normal", 15, [{ who: "dong_bing", level: 15, pos: 1, hp: 240 }]],
  ["ly16", "左翼部队4", "normal", 15, [{ who: "dong_bing", level: 15, pos: 3, hp: 240 }]],
  ["ly17", "左翼部队5", "normal", 16, [{ who: "dong_bing", level: 16, pos: 2, hp: 260 }]],
  ["ly18", "李傕", "elite", 16, [{ who: "lijue", level: 16, pos: 2, hp: 380 }]],
  ["ly19", "李肃", "elite", 16, [{ who: "lisu", level: 16, pos: 5, hp: 340 }]],
  ["ly20", "李儒", "leader", 16, [{ who: "liru", level: 16, pos: 5, hp: 360 }], { recruit: "liru" }],
  ["ly21", "中军部队1", "normal", 17, [{ who: "dong_bing", level: 17, pos: 2, hp: 270 }]],
  ["ly22", "中军部队2", "normal", 17, [{ who: "dong_bing", level: 17, pos: 5, hp: 270 }]],
  ["ly23", "中军部队3", "normal", 17, [{ who: "dong_bing", level: 17, pos: 1, hp: 250 }]],
  ["ly24", "中军部队4", "normal", 18, [{ who: "dong_bing", level: 18, pos: 3, hp: 260 }]],
  ["ly25", "牛辅", "elite", 18, [{ who: "niufu", level: 18, pos: 2, hp: 400 }]],
  ["ly26", "杨奉", "elite", 18, [{ who: "yangfeng", level: 18, pos: 1, hp: 360 }]],
  ["ly27", "张济", "elite", 18, [{ who: "zhangji", level: 18, pos: 2, hp: 380 }]],
  ["ly28", "貂蝉", "elite", 19, [{ who: "diaochan", level: 19, pos: 5, hp: 280 }, { who: "dong_bing", level: 16, pos: 2, hp: 220 }]],
  ["ly29", "董卓", "boss", 20, [{ who: "dongzhuo", level: 20, pos: 2, hp: 480 }, { who: "dong_bing", level: 16, pos: 4, hp: 200 }], { recruit: "dongzhuo" }],
  ["ly30", "董卓军团", "legion", 20, [{ who: "dongjun", level: 20, pos: 2, hp: 320 }, { who: "dong_bing", level: 18, pos: 1, hp: 220 }, { who: "dong_bing", level: 18, pos: 3, hp: 220 }]],
];

function chain(faction, rows) {
  return rows.map((row, index) => {
    const [id, name, kind, level, enemies, extra] = row;
    const prev = index === 0 ? (faction === "dongzhuo" ? ["py21"] : []) : [rows[index - 1][0]];
    return node({
      id,
      faction,
      name,
      kind,
      level,
      enemies,
      req: prev,
      reward: rewardFor(level, extra || {}),
    }, index);
  });
}

export const NODES = [...chain("huangjin", PINGYUAN), ...chain("dongzhuo", LUOYANG)];
export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));

export const PINGYUAN_ORDER = PINGYUAN.map((row) => row[1]);
export const LUOYANG_ORDER = LUOYANG.map((row) => row[1]);

export const FACTION_REWARDS = {
  huangjin: { silver: 1200, merit: 160, prestige: 200, gear: "wujin_sword" },
  dongzhuo: { silver: 2000, merit: 240, prestige: 360, gear: "chixia_sword" },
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
  { id: "mine1", name: "洛阳小矿", region: "luoyang", perHour: 50, needMain: 16, enemy: "dong_bing", level: 14 },
  { id: "mine2", name: "北平富矿", region: "beiping", perHour: 120, needMain: 28, enemy: "dong_bing", level: 22 },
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

const OFFICE = [
  ["白身", 0, 0],
  ["武卫校尉", 100, 2000],
  ["破贼校尉", 500, 4000],
  ["长水校尉", 1000, 5000],
  ["奋威校尉", 2000, 7000],
  ["建议校尉", 4000, 7500],
  ["儒林校尉", 6000, 8000],
  ["昭信校尉", 9000, 8500],
  ["忠义校尉", 12000, 9000],
  ["裨将军", 15000, 9500],
  ["偏将军", 20000, 10000],
  ["护军", 25000, 10500],
  ["牙门将军", 30000, 11000],
  ["平北将军", 38000, 11500],
  ["平西将军", 43000, 12000],
  ["平南将军", 50000, 12500],
  ["平东将军", 60000, 13000],
  ["讨逆将军", 70000, 13500],
  ["破虏将军", 80000, 14000],
  ["安国将军", 90000, 14500],
  ["军师将军", 100000, 15000],
  ["后将军", 120000, 15500],
  ["前将军", 130000, 16000],
  ["右将军", 150000, 16500],
  ["左将军", 170000, 17000],
  ["安北将军", 190000, 17500],
  ["安西将军", 210000, 18000],
  ["安南将军", 240000, 18500],
  ["安东将军", 260000, 19000],
  ["镇北将军", 280000, 19500],
  ["镇西将军", 310000, 20000],
  ["镇南将军", 340000, 21000],
  ["镇东将军", 370000, 22000],
  ["征北将军", 420000, 23000],
  ["征西将军", 440000, 24000],
  ["征南将军", 450000, 25000],
  ["征东将军", 460000, 26000],
  ["车骑将军", 470000, 27000],
  ["骠骑将军", 480000, 28000],
  ["卫将军", 490000, 29000],
  ["大都督", 500000, 30000],
];
const DUDU_DMG = [0.05, 0.05, 0.1, 0.1, 0.15, 0.15, 0.2, 0.2, 0.25, 0.25];
const DUDU_RED = [0, 0.05, 0.05, 0.1, 0.1, 0.15, 0.15, 0.2, 0.2, 0.25];

export const RANKS = [
  ...OFFICE.map(([name, prestige, silver], i) => ({
    id: `off${i}`,
    name,
    prestige,
    silver,
    gold: 0,
    dmg: 0,
    red: 0,
  })),
  ...DUDU_DMG.map((dmg, i) => ({
    id: `dudu${i + 1}`,
    name: `大都督${i + 1}星`,
    prestige: 500000 + (i + 1) * 10000,
    silver: 30000,
    gold: 0,
    dmg,
    red: DUDU_RED[i],
  })),
];

export function rankOf(prestige, nation = null) {
  if (!nation) return RANKS[0];
  let cur = RANKS[0];
  for (const r of RANKS) if (prestige >= r.prestige) cur = r;
  return cur;
}

export function nextRank(prestige, nation = null) {
  if (!nation) return RANKS.find((r) => r.prestige > 0) || null;
  return RANKS.find((r) => r.prestige > prestige) || null;
}

export const MAIN_QUESTS = [
  { id: "hq", title: "将主城升到 2 级", hint: "点开主城，升级立即完成，并计入建筑冷却。", reward: { silver: 300, merit: 20 } },
  { id: "tr", title: "训练任意武将", hint: "打开校场，开始一次训练或突飞。", reward: { food: 400, merit: 15 } },
  { id: "bt", title: "击败前哨1", hint: "从征战进入平原黄巾。", reward: { merit: 40, prestige: 20, gear: "weapon_white" } },
  { id: "buy", title: "在商店购买一件武器", hint: "底部商店可购环首刀。", reward: { silver: 200, merit: 15 } },
  { id: "eq", title: "为主将装备武器", hint: "在校场行囊中点选武器。", reward: { merit: 20, food: 200 } },
  { id: "drill", title: "将校场升至 3 级", hint: "校场等级决定训练与突飞。", reward: { gold: 8, merit: 30 } },
  { id: "scout", title: "击败管亥", hint: "前哨之后的第一名黄巾渠帅。", reward: { merit: 40, silver: 500 } },
  { id: "levy3", title: "完成 3 次征收", hint: "点主城。民忠影响所得，并可能遇到事件。", reward: { silver: 300, loyalty: 2 } },
  { id: "recruit", title: "招募一名武将", hint: "击败张梁后，以 500 银招募。", reward: { merit: 50, prestige: 40 } },
  { id: "jingxiang", title: "迁都洛阳", hint: "扫平黄巾，包括张角，再迁往洛阳。", reward: { silver: 800, merit: 100, prestige: 200, gear: "cloak_blue" } },
];

function levyEvent(id, text, choices) {
  return { id, text, choices };
}

/** A playable set of the original's level-scaled 征收 events. Effects that scale use `per`. */
export const LEVY_EVENTS = [
  levyEvent("famine", "灾民聚在城门求赈。", [
    { label: "开仓赈济（粮按主城扣，民忠 +4）", foodPer: -40, loyalty: 4, prestige: 2 },
    { label: "闭门（民忠 -4）", loyalty: -4 },
  ]),
  levyEvent("rich", "富户愿为这一次征收加捐。", [
    { label: "收捐（本次银币 +30%，民忠 -1）", silverMul: 1.3, loyalty: -1 },
    { label: "婉拒（民忠 +2）", loyalty: 2 },
  ]),
  levyEvent("deserter", "巡夜抓到逃兵。", [
    { label: "编入行伍（军功随主城）", meritPer: 6 },
    { label: "释放（民忠 +3）", loyalty: 3 },
  ]),
  levyEvent("omen", "市井传言有祥瑞。", [
    { label: "祭告（威望随主城，金 -1）", prestigePer: 2, gold: -1 },
    { label: "置之不理" },
  ]),
  levyEvent("bandit", "乡间有小股盗匪。", [
    { label: "出兵（军功随主城，民忠 +1）", meritPer: 4, loyalty: 1 },
    { label: "不管（民忠 -2）", loyalty: -2 },
  ]),
  levyEvent("merchant", "行商请求减税换取金币。", [
    { label: "减税（本次银币 -20%，金 +2）", silverMul: 0.8, gold: 2 },
    { label: "照常征收（民忠 -1）", loyalty: -1 },
  ]),
  levyEvent("school", "学宫请主公题字。", [
    { label: "题字（威望随主城）", prestigePer: 3 },
    { label: "推说军务", },
  ]),
  levyEvent("flood", "河水漫过田埂。", [
    { label: "发粮堵口（粮按主城，民忠 +5）", foodPer: -30, loyalty: 5 },
    { label: "听天由命（民忠 -5）", loyalty: -5 },
  ]),
  levyEvent("wedding", "城中大户办喜事。", [
    { label: "致贺（银按主城，威望 +4）", silverPer: -20, prestige: 4 },
    { label: "不扰民（民忠 +1）", loyalty: 1 },
  ]),
  levyEvent("extra", "里正说今天还能再征一次。", [
    { label: "再征一次（征收次数 -1，等于退回一次）", levy: -1, loyalty: -1 },
    { label: "到此为止（民忠 +1）", loyalty: 1 },
  ]),
  levyEvent("cd", "账房请示，要不要把征收的歇息缩短。", [
    { label: "催办（征收冷却 -8 分，民忠 -2）", levyCd: -8, loyalty: -2 },
    { label: "让民户歇一歇（民忠 +2）", loyalty: 2 },
  ]),
  levyEvent("goldfind", "库吏在税银里翻出零碎金子。", [
    { label: "入账（金 +1）", gold: 1 },
    { label: "分给里正（民忠 +2）", loyalty: 2 },
  ]),
  levyEvent("rumor", "有人散布主公苛税的话。", [
    { label: "辟谣（威望随主城，民忠 +1）", prestigePer: 2, loyalty: 1 },
    { label: "不理会（民忠 -2）", loyalty: -2 },
  ]),
  levyEvent("granary", "粮商愿用粮食换这一次的宽限。", [
    { label: "换粮（粮随主城，本次银币减半）", foodPer: 25, silverMul: 0.5 },
    { label: "只要银币" },
  ]),
  levyEvent("veteran", "老兵请领安家银。", [
    { label: "发给（银随主城，军功 +8）", silverPer: -15, merit: 8 },
    { label: "记在军功上（军功随主城）", meritPer: 5 },
  ]),
  levyEvent("festival", "城中赛神。", [
    { label: "出资（银随主城，民忠 +4，威望 +3）", silverPer: -18, loyalty: 4, prestige: 3 },
    { label: "只去看一看（民忠 +1）", loyalty: 1 },
  ]),
  levyEvent("spy", "抓住一名探子。", [
    { label: "审讯（威望 +6，军功 +6）", prestige: 6, merit: 6 },
    { label: "逐出城外（民忠 +1）", loyalty: 1 },
  ]),
  levyEvent("double", "今年收成好，里正建议加重这一次。", [
    { label: "加重（本次银币 +50%，民忠 -3）", silverMul: 1.5, loyalty: -3 },
    { label: "维持常例（民忠 +1）", loyalty: 1 },
  ]),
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
  return `assets/portraits/portrait-${art}.jpg`;
}

export const NATIONS = [
  { id: "wei", name: "魏", color: "#8eb4e8" },
  { id: "shu", name: "蜀", color: "#8fce8f" },
  { id: "wu", name: "吴", color: "#e07060" },
];

export const AI_LORDS = [
  { id: "cao", name: "曹洪", nation: "wei", color: "blue", level: 14, region: "beiping", foe: "dong_bing" },
  { id: "xia", name: "夏侯恩", nation: "wei", color: "green", level: 18, region: "beiping", foe: "dong_bing" },
  { id: "guan", name: "关平", nation: "shu", color: "blue", level: 15, region: "jianning", foe: "huangjin_qi" },
  { id: "zhang", name: "张苞", nation: "shu", color: "gold", level: 22, region: "jianning", foe: "huangjin_qi" },
  { id: "han", name: "韩当", nation: "wu", color: "green", level: 16, region: "wu", foe: "bandit" },
  { id: "jiang", name: "蒋钦", nation: "wu", color: "white", level: 12, region: "wu", foe: "bandit" },
  { id: "li", name: "李典", nation: "wei", color: "gold", level: 24, region: "luoyang", foe: "dong_bing" },
  { id: "ma", name: "马谡", nation: "shu", color: "blue", level: 13, region: "pingyuan", foe: "huangjin_zu" },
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
  { ch: "魏", text: "曹洪：北平缺粮，谁有余粮通商。" },
  { ch: "蜀", text: "关平：荆襄道上黄巾余部又聚了。" },
  { ch: "吴", text: "韩当：会稽海风大，商队晚半个时辰。" },
  { ch: "世", text: "系统：弱势两国自动结盟，彼此不能互攻。" },
  { ch: "世", text: "系统：狩猎场近郊今日还可入场。" },
  { ch: "世", text: "系统：商城兵符限购，子时后的亥时刷新。" },
  { ch: "魏", text: "李典：洛阳城门免战的，别白跑。" },
  { ch: "蜀", text: "张苞：绿名可以打，黄名威望更高。" },
  { ch: "吴", text: "蒋钦：白名受保护，是新立或休整的城，打不了，也不扣军令。" },
  { ch: "世", text: "系统：军团战不耗军令，连胜记在贡献上。" },
];

export const LEGION_MATES = [
  { name: "王磊", role: "都伯" },
  { name: "陈起", role: "什长" },
  { name: "周泰", role: "伍长" },
  { name: "冯礼", role: "团卒" },
];
