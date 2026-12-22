// A v2 save retains permanent IDs, but the old replays also stored display strings.
// Only rewrite engine-generated text. In particular, leave the lord and chat alone.
import { GENERAL } from "./data.js?v=47f978d959d2";

const aliases = {
  "赵衡": "zhaolin",
  "钱昭": "qiantao",
  "孙烈": "suncheng",
  "李峻": "lili",
  "周晏": "zhouyue",
  "吴绮": "wuna",
  "郑霜": "zhengbing",
  "王蘅": "wangxin",
  "张禾": "zhangliang",
  "张沅": "zhangbao",
  "张隗": "zhangjiao",
  "徐晏": "xurong",
  "华狰": "huaxiong",
  "李澈": "liru",
  "董亢": "dongzhuo",
  "蔡纫": "caiyan",
  "贾沉": "jiaxu",
  "公孙砺": "gongsunzan",
  "华歧": "huatuo",
  "刘琬": "liubiao",
  "严啸": "yanbaihu",
  "贾澜": "jiafan",
  "车右": "lunzi",
  "灰头": "yangang",
  "杨植": "yangzuo",
  "公孙阔": "gongsunkang",
  "公孙揖": "gongsungong",
  "空伍": "caobao",
  "陈澜": "chenyuanlong",
  "鄂霆": "ehuan",
  "孔沏": "kongrong",
  "刘岫": "liudai",
  "潘翀": "panfeng",
  "陶益": "taoqian",
  "王绎": "wangyun",
  "武穆": "wuanguo",
  "胡辕": "hucheer",
  "管筮": "guanlu",
  "管磐": "guanhai",
  "程迈": "chengyuanzhi",
  "邓桐": "dengmao",
  "高岑": "gaosheng",
  "龚垒": "gongdu",
  "何慎": "heyi",
  "刘阔": "liubi",
  "裴元": "peiyuanshao",
  "张策": "zhangliang_boss",
  "樊峙": "fanchou",
  "胡厉": "huzhen",
  "郭漫": "guosi",
  "李确": "lijue",
  "李慎": "lisu",
  "牛扈": "niufu",
  "杨峙": "yangfeng",
  "张渥": "zhangji",
  "晚姝": "diaochan",
  "王朔": "pw_wei_0",
  "张穗": "pw_shu_1",
  "朱湛": "pw_wu_2",
  "荀靖": "pw_wei_3",
  "法直": "pw_shu_4",
  "乔媛": "pw_wu_5",
  "郝曜": "pw_wei_6",
  "赵袤": "pw_shu_7",
  "孙绫": "pw_wu_8",
  "陈琅": "pw_wei_9",
  "孙祈": "pw_shu_10",
  "张纲": "pw_wu_11",
  "夏侯迈": "pw_wei_12",
  "费揖": "pw_shu_13",
  "张睦": "pw_wu_14",
  "杨询": "pw_wei_15",
  "傅仁": "pw_shu_16",
  "诸葛靖": "pw_wu_17",
  "曹泓": "pw_wei_18",
  "糜方": "pw_shu_19",
  "董钤": "pw_wu_20",
  "华朗": "pw_wei_21",
  "秦颂": "pw_shu_22",
  "步衡": "pw_wu_23",
  "文鸾": "pw_wei_24",
  "马缃": "pw_shu_25",
  "乔婉": "pw_wu_26",
  "陈牧": "pw_wei_27",
  "马芩": "pw_shu_28",
  "李峤": "pw_wu_29",
  "李峒": "pw_wei_30",
  "邓梧": "pw_shu_31",
  "凌朔": "pw_wu_32",
  "乐岐": "pw_wei_33",
  "廖岑": "pw_shu_34",
  "潘碣": "pw_wu_35",
  "曹渚": "pw_wei_36",
  "蒋畹": "pw_shu_37",
  "程麓": "pw_wu_38",
  "程岘": "pw_wei_39",
  "王岢": "pw_shu_40",
  "周澜": "pw_wu_41",
  "庞峙": "pw_wei_42",
  "关牟": "pw_shu_43",
  "张劭": "pw_wu_44",
  "曹骐": "pw_wei_45",
  "关桐": "pw_shu_46",
  "凌洄": "pw_wu_47",
  "曹垣": "pw_wei_48",
  "周磐": "pw_shu_49",
  "蒋浔": "pw_wu_50",
  "司马恂": "pw_wei_51",
  "关岑": "pw_shu_52",
  "鲁湄": "pw_wu_53",
  "于垒": "pw_wei_54",
  "徐湄": "pw_shu_55",
  "韩碣": "pw_wu_56",
  "司马昀": "pw_wei_57",
  "赵峒": "pw_shu_58",
  "黄壑": "pw_wu_59",
  "典亢": "pw_wei_60",
  "黄峤": "pw_shu_61",
  "陆询": "pw_wu_62",
  "徐嶂": "pw_wei_63",
  "庞岐": "pw_shu_64",
  "朱湄": "pw_wu_65",
  "荀澹": "pw_wei_66",
  "魏峤": "pw_shu_67",
  "孙峘": "pw_wu_68",
  "张岢": "pw_wei_69",
  "马霆": "pw_shu_70",
  "徐浦": "pw_wu_71",
  "夏侯砺": "pw_wei_72",
  "姜纬": "pw_shu_73",
  "甘洄": "pw_wu_74",
  "许嶷": "pw_wei_75",
  "张桓": "pw_shu_76",
  "太史劲": "pw_wu_77",
  "郭诩": "pw_wei_78",
  "刘衍": "pw_shu_79",
  "孙琚": "pw_wu_80",
  "司马晏": "pw_wei_81",
  "关霆": "pw_shu_82",
  "孙琅": "pw_wu_83",
  "夏侯峥": "pw_wei_84",
  "赵冉": "pw_shu_85",
  "吕湄": "pw_wu_86",
  "曹璟": "pw_wei_87",
  "诸葛澄": "pw_shu_88",
  "周珣": "pw_wu_89",
  "杨槿": "yangjin",
  "杜砚": "hz_gate",
  "张岑": "zhangcen",
  "乔音": "qiaoyin",
  "纪澜": "hn_guard",
  "袁旌": "yuanjing"
};
const formerly = new RegExp(Object.keys(aliases).sort((a,b) => b.length - a.length).join("|"), "g");
const update = s => typeof s === "string" ? s.replace(formerly, token => GENERAL[aliases[token]].name) : s;
function updateTitle(title) {
  if (typeof title !== "string") return title;
  const at = title.indexOf(" VS ");
  return at < 0 ? update(title) : title.slice(0, at+4) + update(title.slice(at+4));
}

function relabel(snapshot) {
  if (!snapshot || snapshot.kind !== "battle") return;
  const names = new Map();
  for (const u of [...snapshot.left, ...snapshot.right]) {
    const d = Object.hasOwn(GENERAL,u.id) && GENERAL[u.id];
    if (!d) continue;
    u.name = d.name;
    u.art = d.art;
    u.klass = d.klass;
    names.set(u.uid || u.id, d.name);
  }
  snapshot.title = updateTitle(snapshot.title);
  for (const e of snapshot.events) {
    e.actor = names.get(e.actorId) || update(e.actor);
    e.target = names.get(e.targetId) || update(e.target);
    e.text = update(e.text);
  }
  if (Array.isArray(snapshot.lines)) snapshot.lines = snapshot.lines.map(update);
}

export function updateOfficers(save) {
  if (save.officerEdition === 1) return;
  for (const report of save.reports) {
    report.title = update(report.title);
    report.lines = report.lines.map(update);
    relabel(report.snapshot);
  }
  if (save.result?.kind === "battle" && Array.isArray(save.result.events) &&
      Array.isArray(save.result.left) && Array.isArray(save.result.right)) relabel(save.result);
  for (const row of Array.isArray(save.news) ? save.news : []) if (row && typeof row.text === "string") row.text = update(row.text);
  save.officerEdition = 1;
}
