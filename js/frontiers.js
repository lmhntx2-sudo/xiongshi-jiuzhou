// Two original routes following the northern campaigns. Each tuple is a real
// formation. Rows are authored so that the player can flank a protected unit.
export const FRONTIERS = [
  { id: "hanzhong", name: "汉中", region: "秦岭", needNation: true, after: ["gongsun", "xiaoshi"],
    tagline: "穿栈道 · 取玄岩甲", guide: "山道狭窄，重弩能贯穿相邻的后队。把三将分在上、中、下三路，再从侧翼绕开盾阵。",
    gear: "xuanyan", captain: "zhangcen" },
  { id: "huainan", name: "淮南", region: "淮水", needNation: true, after: ["gongsun", "xiaoshi"],
    tagline: "夺渡口 · 取潮生符", guide: "渡口鼓声能催动战法。先派快骑直取鼓队，或让能削减士气的武将迎击主力。追击敌将时留意另一路的伏兵。",
    gear: "chaosheng", captain: "yuanjing" },
];

export const SPOILS = [
  { id: "xuanyan", name: "玄岩甲", slot: "armor", quality: "green", base: 21, price: 2400, shop: false, trophy: true },
  { id: "chaosheng", name: "潮生符", slot: "seal", quality: "green", base: 48, price: 2400, shop: false, trophy: true },
];

function unit(id, name, troop, klass, skill, lead, courage, intel, art, brief, traits = {}, silver = 0) {
  const role = ({ mechanic:"mechanic", scheme:"scheme", support:"drum" })[klass] || "tactic";
  return { id, name, troop, klass, skill, lead, courage, intel, role, art, brief, traits, foe: !silver, silver };
}
export const FRONTIER_UNITS = [
  unit("hz_path", "山哨", "山卒", "infantry", "none", 42, 42, 36, "rebel", "守卫栈道"),
  unit("hz_pike", "栈卫", "钩镰", "spear", "dacao", 51, 48, 32, "zhangbao", "扼守山口"),
  unit("hz_wall", "石垒卫", "重盾", "shield", "none", 55, 42, 40, "lili", "持盾护弩", {block:.08}),
  unit("hz_bow", "谷弓手", "猎弓", "archer", "none", 48, 48, 32, "zhengbing", "谷中伏兵"),
  unit("hz_bolt", "栈弩车", "重弩", "mechanic", "none", 56, 35, 44, "xurong", "贯穿前后两队"),
  unit("yangjin", "杨槿", "连机弩", "mechanic", "none", 78, 43, 75, "zhengbing", "机弩贯穿紧邻后队", {}, 6200),
  unit("hz_gate", "杜砚", "关卫", "shield", "miji", 70, 50, 44, "lili", "敛阵护关", {block:.08, ironLimit:1}),
  unit("zhangcen", "张岑", "山策士", "scheme", "huoji", 66, 42, 92, "zhangcen", "纵火攻同路数队", {}, 8200),
  unit("hn_watch", "津卫", "短戟", "infantry", "none", 44, 37, 38, "rebel", "沿岸巡哨"),
  unit("hn_bow", "舟弓手", "船弓", "archer", "dacao", 48, 47, 40, "qiantao", "守备渡船"),
  unit("hn_reed", "芦荡兵", "长矟", "spear", "none", 48, 45, 40, "suncheng", "伏于两岸"),
  unit("hn_rider", "淮骑", "轻骑", "cavalry", "tiechong", 54, 53, 40, "zhouyue", "冲阵后追击", {dodge:.05}),
  unit("hn_drum", "渡鼓手", "行鼓", "support", "zhanggu", 42, 38, 53, "liubiao", "催动全军士气"),
  unit("qiaoyin", "乔音", "潮鼓", "support", "zhanggu", 62, 39, 79, "caiyan", "擂鼓激励全军", {}, 6100),
  unit("hn_guard", "纪澜", "浪锋", "infantry", "xingye", 67, 68, 40, "huaxiong", "夜袭截断士气"),
  unit("yuanjing", "袁旌", "赤旄骑", "cavalry", "wushuang", 77, 86, 62, "yuanjing", "对同一目标连斩两次", {crit:.06}, 8200),
];

// Name, type, enemy rank, [unit, grid position, soldiers, optional rank offset],
// scouting intelligence, first-clear loot. The first unit is the portrait.
function line(prefix, entries) {
  return entries.map(([name, kind, rank, squad, intel, reward], i) => [
    prefix + (i + 1), name, kind, rank,
    squad.map(([who, pos, hp, offset = 0]) => ({ who, pos, hp, level: rank + offset })),
    reward || {}, intel,
  ]);
}

export const HZ = line("hz", [
  ["褒口", "normal", 30, [["hz_path",2,320],["hz_bow",1,225,-2],["hz_path",3,220,-2]], "北道雾散，先夺谷口。三将分路，骑兵走上路压制弓手。"],
  ["青松径", "normal", 30, [["hz_bow",5,265],["hz_wall",2,320],["hz_path",1,235,-2]], "松林后的弓手藏在重盾之后。让中路的主力先啃下盾墙。"],
  ["悬桥", "normal", 31, [["hz_bolt",2,285],["hz_path",3,260,-2],["hz_bow",1,230,-2]], "桥头第一辆弩车守在中路。重弩会伤及紧邻后队，别让两将前后相贴。"],
  ["折崖哨", "elite", 31, [["hz_pike",1,325],["hz_bolt",5,245,-1],["hz_wall",2,290,-1]], "上路钩镰专克骑兵。留重步接敌，中路分散防弩。", {gear:"armor_blue"}],
  ["石门", "normal", 32, [["hz_wall",2,380],["hz_bow",4,250,-1],["hz_bow",6,250,-1]], "石门正面难攻，两翼弓手却没有护卫。分兵断其臂膀。"],
  ["鸣泉", "normal", 32, [["hz_pike",3,315],["hz_path",2,325],["hz_bolt",4,265,-2]], "水声掩住了上路机弩。下路有钩镰，别把骑兵送入伏击。"],
  ["栈道营", "elite", 33, [["hz_bolt",5,325],["hz_wall",2,365,-1],["hz_bow",3,270,-2]], "前盾护弩，强攻中路会遭贯穿。用合击消耗后方弩手。"],
  ["杨槿", "leader", 33, [["yangjin",5,360],["hz_path",2,285,-2],["hz_path",1,265,-2]], "机师杨槿将弩架在第二列。中路只留一队，破阵后可招她掌弩。", {recruit:"yangjin"}],
  ["回马坡", "normal", 34, [["hz_path",2,345],["hz_pike",1,310,-1],["hz_bow",6,285,-1]], "栈道已通。下路弓队无人遮护，适合骑兵突入。"],
  ["定军麓", "elite", 34, [["hz_wall",1,365],["hz_bolt",4,295,-1],["hz_bow",3,305],["hz_path",2,220,-3]], "上路有盾有弩。带上新得的连机弩，可隔盾打伤后队。", {gear:"book_blue"}],
  ["沔水", "normal", 35, [["hz_bow",1,310],["hz_bow",3,310],["hz_path",2,385,-1]], "两岸对射。先派骑兵沿岸推进，不必把精锐都留在中路。"],
  ["白石寨", "normal", 35, [["hz_wall",2,400],["hz_bow",5,285,-2],["hz_bolt",3,280],["hz_path",1,235,-3]], "南岸弩车无人掩护。先断弩弦，再解中路之围。"],
  ["阳平关", "elite", 36, [["hz_gate",2,385,-1],["hz_bow",4,275,-1],["hz_bow",6,275,-1]], "杜砚每战只能敛阵一次。让计策将对付关卫，其他人清两翼。"],
  ["散关道", "normal", 36, [["hz_pike",3,345],["hz_wall",1,350],["hz_bow",4,295,-2],["hz_path",2,255,-2]], "山路再分三岔。别把骑兵放在下路钩镰前。"],
  ["北山仓", "elite", 37, [["hz_bolt",4,300],["hz_bolt",6,300],["hz_wall",2,405,-1],["hz_path",1,255,-3]], "两座弩台交叉封锁粮仓。靠前并排展开，不给贯穿留下机会。", {gear:"seal_blue"}],
  ["斩旗岭", "normal", 37, [["hz_bow",5,330],["hz_pike",2,360],["hz_path",3,315,-1],["hz_path",1,300,-1]], "守军以长兵拦路。步兵顶住中央，骑兵由两翼进场。"],
  ["夜渡", "elite", 38, [["hz_gate",2,435,-1],["hz_bolt",5,325,-2],["hz_bow",1,350,-1],["hz_bow",3,295,-1]], "最后一道水栅。强弩紧贴关卫，纵火或贯穿都能越过前排。"],
  ["张岑", "leader", 39, [["zhangcen",5,415],["hz_wall",2,350,-1],["hz_bolt",3,275,-2],["hz_path",1,235,-3]], "张岑纵火可烧穿同一路。三路分进，优先拔掉下方弩车。", {recruit:"zhangcen"}],
  ["南郑大营", "legion", 40, [["hz_gate",2,410,-1],["hz_bolt",4,310,-2],["hz_pike",1,300,-2],["hz_bow",6,275,-1],["hz_path",3,280,-3]], "南郑的最后五营。上路矛弩相连，中路守将敛阵。带计策或全军合击，攻下府库。"],
]);

export const HN = line("hn", [
  ["淮津", "normal", 30, [["hn_watch",2,320],["hn_bow",1,245,-2],["hn_watch",3,215,-2]], "秋水已退，从津口登陆。先夺上路船弓，再清岸上守军。"],
  ["芦湾", "normal", 30, [["hn_reed",3,280],["hn_bow",5,250,-1],["hn_watch",2,300,-1]], "芦苇中伏着长矟。让步兵走下路，骑兵压制中路船弓。"],
  ["风帆渡", "normal", 31, [["hn_drum",1,205],["hn_rider",2,325,-1],["hn_watch",3,270,-1]], "鼓手暴露在上路。鼓响会加快敌将施放战法，派一队先冲散他们。"],
  ["凌波桥", "elite", 31, [["hn_rider",3,315],["hn_drum",6,215,-2],["hn_bow",1,275,-1]], "桥尾有鼓手助阵。以长矟挡下路骑兵，截断战鼓。", {gear:"horse_blue"}],
  ["西堤", "normal", 32, [["hn_bow",1,260],["hn_bow",3,260],["hn_watch",2,355,-2]], "堤上弓队分守两头，骑兵适合沿堤快攻。"],
  ["旗门", "normal", 32, [["hn_watch",1,290],["hn_reed",2,300,-1],["hn_rider",3,290,-1]], "中路长矟，下路骑兵。避开克制，守住两翼。"],
  ["伏潮寨", "elite", 33, [["hn_drum",5,265],["hn_watch",2,345,-2],["hn_bow",1,285,-1],["hn_watch",3,210,-3]], "鼓队躲在中军后面。用合击波及后排，别让鼓点连成一片。"],
  ["乔音", "leader", 33, [["qiaoyin",4,310],["hn_bow",1,300,-1],["hn_rider",2,310,-1]], "乔音在北岸指挥。压住上路，击败她后即可招来擂鼓。", {recruit:"qiaoyin"}],
  ["回澜口", "normal", 34, [["hn_reed",1,310],["hn_watch",2,365,-1],["hn_bow",3,310]], "江流回转，守军改列长矟在上，船弓在下。"],
  ["盐船", "elite", 34, [["hn_guard",2,360],["hn_bow",4,265,-2],["hn_bow",6,265,-2]], "纪澜趁夜袭击，能清空士气。让耐打的步将牵制他。", {gear:"cloak_blue"}],
  ["南岸营", "normal", 35, [["hn_rider",1,305],["hn_watch",2,350,-2],["hn_drum",3,255,-1],["hn_watch",5,205,-3]], "南岸风急，鼓手落单。下路快攻能让上路淮骑失去援助。"],
  ["断缆滩", "normal", 35, [["hn_bow",5,330],["hn_reed",2,315,-1],["hn_watch",1,285,-2],["hn_bow",3,240,-2]], "敌船失去联络。先从两翼拔掉弓手，再收拢阵线。"],
  ["赤汊", "elite", 36, [["hn_rider",1,325,-1],["hn_rider",3,325,-1],["hn_drum",5,275,-2],["hn_watch",2,270,-3]], "双骑即将夹击。长兵防侧翼，中路直冲敌鼓。"],
  ["古堰", "normal", 36, [["hn_reed",2,325],["hn_watch",1,320,-1],["hn_bow",4,280,-2],["hn_watch",3,260,-2]], "堰上弓手有津卫掩护。让重弩从上路贯穿两队。"],
  ["水门", "elite", 37, [["hn_guard",2,390],["hn_drum",5,275,-1],["hn_bow",3,330,-1],["hn_watch",1,290,-2]], "纪澜身后鼓声未停。先拖住中军，从侧翼打乱阵脚。", {gear:"weapon_blue"}],
  ["故垒", "normal", 37, [["hn_watch",2,415],["hn_rider",3,365],["hn_bow",1,345,-1],["hn_reed",5,285,-2]], "旧垒下路尘起。把长兵放在下路拦骑，中队带合击。"],
  ["淝口", "elite", 38, [["hn_guard",2,340,-2],["hn_rider",3,295,-2],["hn_watch",1,285,-2],["hn_drum",4,230,-3]], "中路夜袭、下路撞阵。上路藏着战鼓，先打穿津卫，让鼓声停下。"],
  ["袁旌", "leader", 39, [["yuanjing",2,350],["hn_drum",5,220,-1],["hn_watch",1,255,-2],["hn_bow",3,240,-2]], "袁旌受鼓声催动可连续斩击。中路用矛克骑，或用夜袭削掉他的士气。", {recruit:"yuanjing"}],
  ["寿春大营", "legion", 40, [["hn_guard",2,350],["hn_watch",1,285,-2],["hn_rider",3,285,-1],["hn_bow",4,230,-2],["hn_drum",6,220,-2]], "寿春五队死守，末鼓藏在下路骑兵之后。先断鼓，再破中军，夺取潮生符。"],
]);
