import { GENERAL, SKILLS } from "./data.js?v=97f666ac0abd";

// Each direction is authored against a stable officer ID. The two verbs
// describe the attack's path and the shape it leaves on impact. Shared
// mechanics stay in battle.js so old saves, odds and charge costs still agree.
const directions = `
zhaolin 赵云 银龙七探 银枪所向，护主突围！ lance seven frost ice zhao
qiantao 吕布 画戟裂天 谁敢接我这一戟！ halberd vault rift crimson lu
suncheng 孙策 江东狮吼 江东儿郎，随我破阵！ lion roar quake sun sunce
lili 许褚 虎痴镇关 有我在，休近主公！ tiger bulwark rampart copper xu
zhouyue 张辽 逍遥夜袭 八百壮士，踏破敌营！ wolf ambush moon indigo
wuna 王异 燕回双锋 折身回刃，断其归路！ hawk pincer razors jade lady
zhengbing 孙夫人 弦月惊鸿 暗弦已满，放！ crane volley feathers rose ladybow
wangxin 孟获 万象踏阵 群山为我开道！ elephant stampede quake copper xu
zhangliang 张梁 黄巾合围 四面黄旗，合围！ dao flank banners earth
zhangbao 张宝 地公引雷 雷动九野，疾！ snake plunge thunder violet
zhangjiao 张角 苍天雷狱 雷行九霄，风起四野！ dragon tempest thunder gold
xurong 徐荣 烽台重矢 架弩，听我号令！ bolt battery splinters copper
huaxiong 华雄 虎牢铁闸 虎牢关前，寸土不让！ axe bulwark roots crimson
liru 李儒 鸩羽蚀心 毒入骨髓，悔之晚矣。 cobra coil wisps violet
dongzhuo 董卓 西凉震弩 弩发如山，夺他帅旗！ bolt pierce rift crimson
caiyan 蔡琰 胡笳清音 听此一曲，莫忘故园。 crane music petals lilac dancer
jiaxu 贾诩 毒焰焚心 退路已断，点火。 cobra coil inferno violet jia
gongsunzan 公孙瓒 白马横槊 白马义从，长驱直入！ whitehorse rush blades silver
huatuo 华佗 青囊回春 金针落处，生机自还。 crane needles lotus jade doctor
liubiao 刘表 荆襄战鼓 荆襄将士，整阵！ drum drums banners sun
yanbaihu 严白虎 白虎摄魂 山中猛虎，借你威风！ tiger drain claw silver
jiafan 贾范 寒星碎营 星落营头，一击即走！ sword dive frost ice
lunzi 公孙度 海东猎风 踏浪而来，乘风而去！ eagle swerve tide sea
yangang 严纲 游锋掠影 侧翼已开，快！ dao reap feathers indigo
yangzuo 杨祚 霜锋破雾 枪出雾中，防不胜防！ lance pierce frost silver
gongsunkang 公孙康 辽骑卷雪 铁骑卷雪，踏平关隘！ whitehorse cyclone frost ice
gongsungong 公孙恭 玄甲固城 关城尚在，寸步不退！ turtle bulwark dome indigo
caobao 曹豹 飞豹惊林 趁其未备，扑上去！ tiger dive claw gold
chenyuanlong 陈登 湖海藏锋 潮头一转，便是胜机。 koi tide edict sea
ehuan 高定 藤枪绕山 绕过山背，攻他侧翼！ snake coil bamboo jade
kongrong 孔融 北海飞觞 北海风起，文锋如剑！ sword scroll petals lilac
liudai 刘岱 旌锋斩棘 扬旗，破开此路！ dao cross banners gold
panfeng 韩馥 冀野振威 河北虎贲，振我军威！ drum roar roots copper
taoqian 陶谦 徐州护土 徐州百姓，皆在身后。 seal edict rampart amber
wangyun 王允 连环伏刃 两刃相向，连环已成。 sword pincer chains violet
wuanguo 麴义 先登破骑 先登营，斩马夺旗！ axe dive splinters crimson
hucheer 胡车儿 飞步越堑 沟壑再深，也拦不住！ redhorse vault quake amber
guanlu 管辂 星卜燎原 星火连珠，卦象已明。 qilin stars inferno indigo
guanhai 管亥 海啸山崩 这一声，叫他胆寒！ hammer roar tide sea
chengyuanzhi 张曼成 黄旌卷地 黄旗一卷，众军齐上！ eagle cyclone banners gold
dengmao 波才 草莽烈锋 草木藏兵，拔刀！ dao ambush bamboo jade
gaosheng 卜己 伏雷破帐 杀入帐中，震他三军！ mace ambush thunder copper
gongdu 龚都 密林藏矛 枝叶之下，枪尖已至！ lance flank bamboo jade
heyi 何仪 乱石飞击 飞石开路，随后掩杀！ hammer meteor splinters earth
liubi 刘辟 流骑飞渡 过浅滩，截住他们！ koi swerve blades sea
peiyuanshao 黄邵 飞黄踏尘 一骑当先，莫要落后！ redhorse rush dust gold
zhangliang_boss 马元义 密符星火 见符为号，诸营并起。 crow scroll inferno crimson
fanchou 樊稠 狼骑突关 狼群出谷，冲！ wolf stampede claw indigo
huzhen 胡轸 凉州横刀 风沙之中，刀刃最利！ dao reap dust earth
guosi 郭汜 逆沙回马 回马一击，截腰斩断！ redhorse wheel dust copper
lijue 李傕 飞熊压阵 飞熊列阵，压过去！ mace stampede rift crimson
lisu 李肃 赤缨暗刺 矛尖一点，胜负已分。 lance mirror razors scarlet
niufu 牛辅 磐石拒马 结盾如山，不许后退！ hammer bulwark spikes earth
yangfeng 杨奉 白波乘风 风过白波，马踏急流！ whitehorse tide frost silver
zhangji 张济 西风铁蹄 西风起，铁蹄落！ redhorse plunge dust amber
diaochan 董白 紫绶流光 绶带飞起，正是此时！ lotus swirl bells violet dancer
pw_wei_0 王双 流星飞锤 追得上我这飞锤么！ hammer wheel quake copper
pw_shu_1 张苞 羽林贯日 父辈雄风，今日再现！ snake rush rift crimson
pw_wu_2 朱然 火羽封江 火箭齐发，封了江面！ arrow volley inferno scarlet
pw_wei_3 荀攸 十二奇策 一步落定，十二计成。 fan maze inferno amber
pw_shu_4 法正 蜀道疑兵 虚实之间，已入我彀。 crow mirror chains indigo
pw_wu_5 大乔 春江照影 这江上春光，赠与君。 koi bloom petals rose dancer
pw_wei_6 郝昭 陈仓坚壁 城在人在，陈仓不失！ turtle fortress rampart earth
pw_shu_7 赵广 云枪折桂 银枪一转，便取此旗！ lance wheel razors ice
pw_wu_8 步练师 流萤夜弦 萤光一点，正中眉心！ arrow stars moon lilac ladybow
pw_wei_9 陈琳 檄文飞焰 一纸檄书，焚尽营垒！ seal scroll embers scarlet
pw_shu_10 孙乾 千里驰书 援书已至，再振士气！ hawk scroll banners amber envoy
pw_wu_11 张纮 丹书赤篆 丹书点将，火照江东！ seal edict inferno gold
pw_wei_12 夏侯霸 天狼破阵 铁骑如风，休想拦我！ wolf rush claw ice
pw_shu_13 费祎 甘霖济军 甘霖已至，稍歇再战。 lotus rain dew sea doctor
pw_wu_14 张悌 孤槊定江 一夫当关，亦当死战！ lance tide rift sea
pw_wei_15 杨修 一字破局 字里藏机，给我破！ seal maze edict violet
pw_shu_16 士仁 江渚横锋 沿岸横击，莫让他走！ koi reap tide sea
pw_wu_17 诸葛瑾 长风煽焰 乘此长风，火势必成。 fan cyclone inferno amber
pw_wei_18 曹洪 援主突围 我可无马，公不可失！ redhorse flank splinters crimson
pw_shu_19 糜芳 暮鼓惊寨 日暮鼓起，夜袭其营！ drum drums moon indigo
pw_wu_20 董袭 断缆双斩 缆绳已断，战船可入！ dao cross tide sea
pw_wei_21 华歆 冰河背水 背水一战，寸步不移。 icicle tide spikes ice
pw_shu_22 秦宓 炎天问星 天有其道，我引其火。 phoenix stars embers scarlet
pw_wu_23 步骘 穿云贯浪 云尽处，破浪直行！ hawk pierce tide sea
pw_wei_24 文鸯 单骑出围 敌虽千万，去来自如！ lance swerve thunder ice
pw_shu_25 马良 白眉点将 荆襄子弟，听我一令。 crane edict feathers silver envoy
pw_wu_26 小乔 花雨轻弦 曲未终时，花已满江。 lotus music bells rose dancer
pw_wei_27 陈群 九品列阵 九列既成，稳如泰山。 seal fortress dome gold
pw_shu_28 马谡 山隘迷阵 高处设伏，敌必自乱！ fan maze roots jade
pw_wu_29 李异 峡谷回声 连山俱应，敌胆皆寒！ lion roar splinters copper
pw_wei_30 李典 静水还锋 静待其隙，后发制人。 sword mirror tide sea
pw_shu_31 邓芝 松风直节 松风过处，枪势不折！ lance cyclone bamboo jade
pw_wu_32 凌操 轻舟夺旌 轻舟先到，夺旗！ eagle tide banners amber
pw_wei_33 乐进 先登怒锋 攀城越堑，先登者我！ axe plunge rift crimson
pw_shu_34 廖化 老骥奋蹄 老骥未老，前军随我！ whitehorse flank dust silver
pw_wu_35 潘璋 截江断路 水陆并进，断他退路！ dao pincer tide sea
pw_wei_36 曹植 七步燃诗 七步成诗，字字成焰。 crane scroll flames rose
pw_shu_37 蒋琬 碧泉归元 清泉涤尘，伤兵归队。 koi swirl lotus jade doctor
pw_wu_38 程普 铁脊横江 铁脊当先，莫退半步！ snake bulwark tide sea
pw_wei_39 程昱 十面疑云 四野皆兵，还往哪里逃！ crow eclipse chains indigo
pw_shu_40 王平 无当飞矛 无当飞军，一线穿山！ lance volley spikes jade
pw_wu_41 周泰 百创不退 伤痕再添一道又何妨！ tiger cross rift crimson xu
pw_wei_42 庞德 白马抬棺 棺已备好，此战无归！ whitehorse plunge splinters silver
pw_shu_43 关平 青锋偃月 青锋未老，月下夺旗！ glaive wheel moon jade
pw_wu_44 张昭 江东烽令 举烽为令，合力拒敌。 drum edict flames gold
pw_wei_45 曹彰 黄须连猎 两击取胜，何须三合！ tiger vault claw amber
pw_shu_46 陈到 白毦三锋 白毦精兵，三锋齐出！ lance mirror feathers silver
pw_wu_47 凌统 破晓掩袭 天未明，敌营已破！ hawk dive moon sea
pw_wei_48 曹仁 八门金锁 八门紧闭，金锁连营！ seal maze rampart gold
pw_shu_49 马岱 断喝伏刃 我敢斩你！ dao roar blades crimson
pw_wu_50 蒋钦 百帆竞渡 百帆并举，直捣中军！ lance broadside tide sea
pw_wei_51 司马师 寒瞳夺魄 目光所至，敌心已寒。 cobra eclipse frost violet sima
pw_shu_52 关兴 龙牙破军 一刀承志，破阵夺旗！ dragon plunge blades jade
pw_wu_53 鲁肃 合盟潮音 两军一心，共渡此江！ drum drums tide sea
pw_wei_54 于禁 肃军回戈 阵脚既定，还戈！ mace wheel chains indigo
pw_shu_55 徐庶 八门流火 生门一转，火入奇门。 fan gate inferno violet
pw_wu_56 韩当 连弩逐浪 一弩开路，二弩追魂！ bolt battery tide sea
pw_wei_57 司马昭 云幕藏锋 云幕揭时，方知我意。 crow eclipse feathers indigo sima
pw_shu_58 赵统 长风继志 云骑之志，由我来继！ whitehorse pierce blades ice
pw_wu_59 黄盖 苦肉火舟 船近敌阵，举火！ drum broadside ships scarlet
pw_wei_60 典韦 虎卫连斩 此门有我，谁敢再进！ axe twin blades gold dian
pw_shu_61 黄忠 百步穿杨 弦响之时，胜负已分！ arrow pierce splinters sun archer
pw_wu_62 陆逊 火烧连营 诸营相连，正合火攻。 phoenix flank inferno scarlet zhou
pw_wei_63 徐晃 开山大斧 此斧落下，山亦分开！ axe reap quake copper
pw_shu_64 庞统 凤雏连环 铁索一牵，诸阵皆乱。 phoenix link chains violet
pw_wu_65 朱桓 截岸飞锋 斜出一军，夹岸攻之！ eagle swerve razors amber
pw_wei_66 荀彧 王佐星盘 棋局未终，何谈退让？ qilin maze stars jade
pw_shu_67 魏延 子午狂袭 奇兵出谷，不胜不归！ wolf dive rift crimson
pw_wu_68 孙坚 猛虎出江 江东猛虎，谁与争锋！ tiger tide claw sun
pw_wei_69 张郃 巧变三绝 一变移阵，再变破军！ dao mirror blades indigo
pw_shu_70 马超 锦骑奔雷 西凉铁骑，疾如奔雷！ whitehorse stampede thunder ice zhao
pw_wu_71 徐盛 疑城列炬 城外有城，何人敢进！ turtle fortress flames amber
pw_wei_72 夏侯渊 千里疾袭 昼夜兼程，奇袭敌后！ eagle rush moon indigo
pw_shu_73 姜维 天水流星 天水星辰，照我北行！ lance stars thunder ice
pw_wu_74 甘宁 百骑劫营 铃声响处，敌营已破！ hawk ambush bells gold
pw_wei_75 曹真 虎豹双驱 虎豹并出，摧其前锋！ tiger pincer quake copper
pw_shu_76 张飞 长坂惊雷 燕人张飞在此！ snake roar thunder amber fei
pw_wu_77 太史慈 双戟贯虹 箭如长虹，穿旗而过！ arrow cross razors scarlet
pw_wei_78 郭嘉 遗计燎原 布下此计，胜负早定。 crow eclipse inferno violet jia
pw_shu_79 刘备 桃园同心 桃园旧誓，生死与共！ sword link petals rose envoy
pw_wu_80 孙翊 烈胆逆潮 急流又何惧，冲！ redhorse tide quake scarlet
pw_wei_81 司马懿 玄月覆阵 星沉月隐，正好收网。 turtle eclipse maze indigo sima
pw_shu_82 关羽 青龙偃月 青龙出水，一刀定局！ dragon reap moon jade guan
pw_wu_83 孙权 紫髯定鼎 江东基业，在此一战！ seal rush tide violet
pw_wei_84 夏侯惇 独目追日 一眼足以，看我破阵！ wolf wheel thunder crimson
pw_shu_85 张嶷 断后三枪 我在此断后，诸军先行！ lance pincer spikes gold
pw_wu_86 吕蒙 白衣渡江 白衣藏甲，渡江无声。 crane drain tide silver
pw_wei_87 曹操 魏武挥鞭 剑锋所指，万骑齐发！ sword stampede banners gold
pw_shu_88 诸葛亮 七星借火 东风已至，借星为火。 fan stars bagua jade kong
pw_wu_89 周瑜 赤壁东风 东风助我，火锁长江！ phoenix broadside inferno crimson zhou
yangjin 杨昂 连机穿云 三弦齐扣，贯穿前后！ bolt volley gears copper
hz_gate 张卫 阳平石关 一关在手，万夫莫开！ hammer fortress quake earth
zhangcen 张鲁 天师火符 符随令行，丹焰焚阵！ seal gate flames amber kong
qiaoyin 桥蕤 淮潮叠鼓 一鼓三叠，潮动淮南！ koi drums rings sea
hn_guard 纪灵 三尖夜破 三尖刀下，长夜无声！ halberd ambush razors violet
yuanjing 袁术 玺落双崩 玉玺在此，谁敢不从！ seal meteor edict gold
`.trim().split("\n");

export const SPIRITS = "dragon tiger phoenix turtle wolf crane eagle crow lion elephant whitehorse redhorse koi cobra qilin hawk".split(" ");
export const RELICS = "glaive lance halberd snake sword dao mace axe arrow icicle bolt hammer fan seal lotus drum".split(" ");
// Major ink, molten edge and deepest wash, chosen for the paper and field.
export const INKS = {
  jade:    ["#44e5ab","#ecffd1","#074e46"],
  silver:  ["#cdcfee","#ffffef","#373c5b"],
  indigo:  ["#859dff","#edffff","#1e2457"],
  amber:   ["#ffa849","#fff2b3","#732509"],
  violet:  ["#c183ff","#f9eeff","#431763"],
  gold:    ["#ffd45c","#fff9d2","#783b0b"],
  sun:     ["#ffba32","#ffffca","#9e3613"],
  crimson: ["#fd4942","#ffdcad","#72091a"],
  copper:  ["#ff925f","#fff6cb","#662316"],
  sea:     ["#3fccfa","#eeffff","#073861"],
  earth:   ["#dba061","#fff3ca","#492816"],
  rose:    ["#ff82ac","#fff7e8","#6f1633"],
  lilac:   ["#dca7ff","#fff3ff","#502662"],
  ice:     ["#93f2ff","#ffffff","#1c5388"],
  scarlet: ["#ff6729","#ffffba","#831303"],
};
const timings = {
  slow:"fortress bulwark broadside stars drums eclipse gate bloom rain meteor music maze",
  quick:"pierce rush swerve cross ambush mirror pincer flank dive volley",
};
const catalog = Object.create(null);
export const signatures = directions.map((line,index)=>{
  const [id,name,title,cry,emblem,route,finish,palette,model] = line.split(" ");
  const g=GENERAL[id];
  const item=RELICS.indexOf(emblem);
  const basic=g.skill==="none";
  const skill=basic?(g.role==="mechanic"?"穿透":"普攻"):SKILLS[g.skill].name;
  const school=g.role==="scheme"?"施法":g.role==="medic"?"医术":g.role==="mechanic"?"机弩":
    g.skill==="miji"?"固守":g.skill==="zhanggu"?"战鼓":g.role==="support"?"鼓舞":basic?"兵技":"战法";
  const help=g.skill==="miji" || g.role==="support" || g.role==="medic" || g.role==="drum";
  const ranged=help || ["scheme","archer","mechanic"].includes(g.klass);
  const fast=timings.quick.split(" ").includes(route);
  const slow=timings.slow.split(" ").includes(route);
  const card={
    id,index,name,title,cry,route,finish,emblem,palette,inks:INKS[palette],model,
    school,skill,basic,help,ranged,
    art:item<0?"spirits":"relics",tile:item<0?SPIRITS.indexOf(emblem):item,
    ms:slow?1380:fast?1080:1210,
    about:basic ? (g.role==="mechanic"?"弩矢贯穿前排，波及后方。":"首击显招，沿用普通攻击伤害。") : SKILLS[g.skill].brief
  };
  catalog[id]=card;
  return card;
});
export function signature(id) { return catalog[id] || null; }
// Some officers have no morale skill in the rules. Give their opening
// strike its own performance without inventing a damage or resource event.
export function signatureForTurn(card,e,seen) {
  // Naval opening volleys are fleet orders and have no hero signature.
  if (!card || e.turn===0) return false;
  if (e.skill) return true;
  if (card.basic) return !seen && ["normal","crit","miss","block"].includes(e.kind);
  // A resisted inspiration is logged as info and still gives the ally +15.
  return e.kind==="info" && !!e.targetId && GENERAL[card.id].skill==="zhenfen";
}

// A fight's event strings may also be used in saves with older skill names.
// Enrich only the displayed lines. Never write translated values to the log.
export function replayLines(events) {
  const used=new Set();
  return events.map(e=>{
    const card=signature(e.actorId?.split("@")[0]);
    const text=String(e.text||"");
    if(!signatureForTurn(card,e,used.has(e.actorId)))return text;
    used.add(e.actorId);
    if(e.skill && text.includes("「"+e.skill+"」"))return text.replace("「"+e.skill+"」","「"+card.title+"」");
    if(e.skill && text.includes(e.skill) && !["miss","block"].includes(e.kind))return text.replace(e.skill,"「"+card.title+"」");
    return "「"+card.title+"」"+text;
  });
}
