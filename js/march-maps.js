// Campaign coordinates are on a 1000 x 560 plane. Horizontal trails and
// cross trails are explicit so the paths line up with the painted bridges.
export const LAND = {plain:["平地",10],wood:["树林",16],ridge:["山道",16],town:["城内",18],bridge:["桥面",10]};
export const SUPPLIES = {
  gallop:["疾驰","行军耗时减半","疾",75],
  swift:["速战","交战耗时减半","速",95],
  rally:["鼓舞","攻势提升 25%","鼓",85],
  mend:["补给","各将补回 38% 兵力","补",0],
  chest:["军资箱","通关多得军资","宝",0]
};
export const PACKS = {
  foot:["刀盾卫","infantry",["dong_bing","hz_path"]],
  horse:["西凉骑","cavalry",["hn_rider","huangjin_qi"]],
  pike:["长枪阵","spearman",["hz_pike","hz_wall"]],
  bow:["强弓营","archer",["hn_bow","hz_bow"]],
  engine:["连弩营","mechanic",["hz_bolt","hz_wall","dong_bing"]],
  guard:["城门卫","infantry",["dongjun","hz_wall","hn_bow"]],
  sentry:["烽火台","archer",["hz_bow","hn_bow","hz_pike"]],
  grain:["粮仓","infantry",["hz_wall","hn_drum","hn_rider"]],
  gauntlet:["陷阵营","spearman",["hz_pike","fanchou","hn_bow"]],
  strategist:["伏兵","scheme",["guanlu","dong_bing","hn_bow"]],
  fan:["樊稠","cavalry",["fanchou","hz_pike","hn_bow"]],
  xu:["徐荣","mechanic",["xurong","hz_wall","hz_bow"]],
  hua:["华雄","infantry",["huaxiong","hz_bow","hn_rider"]],
  zhang:["张郃","spearman",["pw_wei_69","hz_pike","hn_drum"]],
  lu:["吕布","cavalry",["qiantao","hn_drum","hz_pike","hn_bow"]]
};
function field(meta,lines,links,spurs=[]) {
  const nodes={},roots=[],edges=[],lanes=[];
  function node(key,lane,point){
    const [x,y,kind="",ground="plain"]=point;
    return nodes[key]={key,lane,x,y,kind,ground,near:[],enemy:!!PACKS[kind],pickup:!!SUPPLIES[kind],
      chief:["lu","zhang","xu","fan","hua"].includes(kind),tower:kind==="sentry"};
  }
  function connect(u,v,flank=false){
    if(!nodes[u]||!nodes[v])throw Error(meta.id+" broken road "+u+" "+v);
    edges.push([u,v,flank]);
    nodes[u].near.push(v);nodes[v].near.push(u);
  }
  lines.forEach((row,i)=>{
    const path=row.map((p,j)=>node((i+1)+"."+j,i,p).key);
    for(let k=1;k<path.length;k++)connect(path[k-1],path[k]);
    roots.push(path[0]);lanes.push(path);
  });
  for (const [a,b] of links)connect(a,b,true);
  spurs.forEach(([a,b,...p],i)=>{
    const key="s"+i;
    node(key,nodes[a].lane,p);
    connect(a,key,true);connect(key,b,true);
  });
  const enemies=Object.values(nodes).filter(n=>n.enemy);
  return {...meta,nodes,edges,roots,lanes,enemies,crates:Object.values(nodes).filter(n=>n.kind==="chest").length};
}
const puyang=field({
  id:"puyang",name:"濮阳夺城",prefix:"濮阳",motto:"双桥合围",goal:"渡过双桥，攻克吕布所守十营",intro:"北军可取补给，南军直面吕布。占住桥头再夹击城门。",
  title:"夺取濮阳",gate:"ly30",front:"dongzhuo",unlock:"董卓大营",recommended:16,level:14,ally:19,
  limit:360,marks:[180,253],eliteMarks:[175,250],pulse:0,bonus:1,labels:["北桥","南桥"],focus:"2.9",threat:[[1,1],[1.48,1.8]],
  leaders:["pw_wei_60","pw_wei_84"]
},[
  [[64,153],[164,139,"foot"],[260,142,"mend"],[351,139,"bow","wood"],[440,140],[519,140,"pike","bridge"],[604,139,"swift"],[696,139,"engine"],[785,151,"xu","town"]],
  [[63,377],[163,349,"horse"],[254,363,"swift"],[350,373,"foot"],[445,368],[524,369,"bow","bridge"],[613,372,"rally"],[704,365,"guard"],[787,358],[865,289,"lu","town"]]
],[["1.8","2.9"]],[
  ["1.1","2.1",148,253,"gallop"],
  ["1.3","2.3",333,255,"chest","wood"],
  ["1.6","2.6",612,257,"chest","wood"],
  ["1.7","2.8",734,255,"mend"]
]);
const wuchao=field({
  id:"wuchao",name:"乌巢劫粮",prefix:"乌巢",motto:"夜袭三仓",goal:"夺下三座粮仓，截断袁军粮道",intro:"三仓尽破即可得胜。烽火台会向全军放箭，先取高台可保兵力。",
  title:"粮道已断",gate:"gs19",front:"huainan",unlock:"辽东军团",recommended:19,level:17,ally:21,
  limit:340,marks:[200,255],eliteMarks:[265,305],pulse:68,bonus:1.23,labels:["北仓","中仓","南仓"],focus:"2.9",threat:[[1.15,1.21],[1.50,1.77]],
  leaders:["pw_wei_87","pw_wei_63","pw_wei_72"]
},[
  [[52,123],[140,125,"horse"],[221,124,"gallop"],[316,127,"bow"],[403,120,"pike","wood"],[497,129,"mend"],[608,124,"engine"],[711,121,"rally"],[813,125,"guard"],[905,110,"grain","town"]],
  [[56,260],[145,249,"foot"],[230,254,"swift"],[332,255,"sentry"],[432,259,"chest"],[525,251,"zhang"],[619,260],[711,268,"horse"],[801,260,"mend"],[898,253,"grain","town"]],
  [[53,406],[149,405,"bow"],[252,409,"rally"],[349,410,"pike"],[439,402,"swift"],[527,395,"foot"],[616,403,"sentry"],[708,416,"gallop"],[795,405,"strategist"],[902,402,"grain","town"]]
],[["1.1","2.1"],["1.3","2.3"],["1.6","2.6"],["1.8","2.8"],["2.2","3.2"],["2.5","3.5"],["2.8","3.8"]],[
  ["1.4","2.5",479,192,"chest","wood"],
  ["2.3","3.4",380,336,"mend","wood"],
  ["2.7","3.6",667,338,"chest"]
]);
const hulao=field({
  id:"hulao",name:"虎牢关",prefix:"虎牢",motto:"六路破关",goal:"六路并进，击破全部三十二营",intro:"两座烽火台压制全军，第三路强攻吕布。先破劲弩再从侧翼会师。",
  title:"虎牢关告破",gate:"xs19",front:"hanzhong",unlock:"列侯军团",recommended:22,level:20,ally:23,
  limit:385,marks:[300,345],eliteMarks:[300,345],pulse:82,bonus:1.7,labels:["北岭","北麓","中军","中道","南麓","南岭"],focus:"3.9",threat:[[1.11,1.17],[1.21,1.30]],
  leaders:["pw_shu_61","pw_wei_60","pw_shu_82","pw_shu_76","pw_shu_70","pw_wei_63"]
},[
  [[67,104],[154,96,"swift"],[238,84,"pike","ridge"],[336,92,"bow","wood"],[427,99,"chest"],[516,98,"horse"],[600,88,"gallop"],[685,94,"sentry"],[779,96,"guard","ridge"]],
  [[60,179],[155,169,"foot"],[244,164,"mend"],[342,171,"horse"],[432,176,"pike"],[526,163,"gallop"],[616,161,"engine"],[701,163,"mend"],[793,162,"fan","town"]],
  [[64,253],[157,242,"horse"],[258,243,"rally"],[348,247,"foot"],[443,245,"bow"],[530,236,"swift"],[617,237,"engine"],[701,237,"mend"],[785,239,"guard","town"],[871,276,"lu","town"]],
  [[54,327],[144,321,"swift"],[235,318,"foot"],[333,317,"pike"],[420,314,"chest"],[508,308,"gauntlet"],[600,310,"mend"],[693,312,"bow"],[785,313,"xu","town"]],
  [[63,401],[150,398,"bow"],[230,384,"mend"],[324,391,"horse"],[420,386,"sentry"],[510,379,"rally"],[601,382,"engine"],[697,382,"foot"],[792,379,"hua","town"]],
  [[76,471],[156,466,"foot"],[247,454,"gallop"],[347,463,"pike","wood"],[442,459,"strategist"],[531,448,"chest"],[615,452,"horse"],[710,454,"swift"],[803,454,"guard","ridge"]]
],[
  ["1.2","2.2"],["1.5","2.5"],["1.7","2.7"],["2.1","3.1"],["2.4","3.4"],["2.6","3.6"],["2.8","3.8"],
  ["3.2","4.2"],["3.5","4.5"],["3.7","4.7"],["3.9","4.8"],["4.1","5.1"],["4.4","5.4"],["4.6","5.6"],["4.8","5.8"],
  ["5.2","6.2"],["5.4","6.4"],["5.7","6.7"],["5.8","6.8"]
]);
export const THEATRES={puyang,wuchao,hulao};
export const THEATRE_LIST=Object.values(THEATRES);
export const marchThresholds=(m,elite)=>elite?m.eliteMarks:m.marks;
export function marchRating(m,elite,time){
  const [gold,silver]=marchThresholds(m,elite);
  return time<=gold?3:time<=silver?2:1;
}
export function objective(m,n) {return m.id==="wuchao"?n.kind==="grain":n.enemy;}
export function marchDay(s) {return Math.floor((s.abs-300)/1440);}
export function marchPrice(s) {return 1+(s.marchLedger?.day===marchDay(s)?s.marchLedger.runs:0);}
export const maxFieldHP=t=>t.units.reduce((n,u)=>n+u.maxHp,0);
export const fieldHP=t=>t.units.reduce((n,u)=>n+u.hp,0);
export function marchLabel(n) {return PACKS[n.kind]?.[0]||SUPPLIES[n.kind]?.[0]||LAND[n.ground][0];}
export function openObjective(a,n){return objective(THEATRES[a.id],n)&&!a.taken[n.key];}
export function marchScore(a){
  const targets=THEATRES[a.id].enemies.filter(n=>objective(THEATRES[a.id],n));
  const remain=targets.filter(n=>!a.taken[n.key]);
  return {total:targets.length,count:targets.length-remain.length,remain};
}
