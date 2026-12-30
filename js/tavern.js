// A self-contained, local playtest economy. It never spends campaign gold,
// calls a checkout, or changes the combat or recruitment random stream.
import { GENERAL, GENERALS } from "./data.js?v=97f666ac0abd";
import { enlistCompanion } from "./state.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";

// Stable officer IDs. A grade controls presentation and the lottery only.
// Selecting or reserving a general never changes the odds of their grade.
const legends=new Set([
  "zhaolin","qiantao","pw_shu_82","pw_wei_60","pw_shu_88","pw_wu_89",
  "pw_wei_81","pw_wei_87","pw_wu_83","pw_shu_76","pw_shu_79","huatuo"
]);
const renowned=new Set([
  "suncheng","lili","zhouyue","wuna","zhengbing","wangxin","zhangjiao","dongzhuo","caiyan","jiaxu",
  "gongsunzan","yuanjing","pw_wei_84","pw_wei_78","pw_wei_72","pw_wei_69","pw_wei_66","pw_wei_63","pw_wei_48",
  "pw_shu_73","pw_shu_70","pw_shu_67","pw_shu_64","pw_shu_61","pw_wu_86","pw_wu_77","pw_wu_74",
  "pw_wu_68","pw_wu_62","pw_wu_53"
]);
export const GRADES=[
  {key:"ssr",name:"无双",rate:3},
  {key:"sr",name:"名将",rate:15},
  {key:"r",name:"良将",rate:82},
];
export function grade(id){
  return GRADES[legends.has(id)?0:renowned.has(id)?1:2];
}
const named=GENERALS.filter(g=>!g.detachment).map(g=>g.id);
const pools=GRADES.map(rank=>named.filter(id=>grade(id)===rank));
export const TAVERN_POOL=pools.flat();
export const gradeCount=rank=>pools[GRADES.indexOf(rank)].length;
function rollOfficer(u,reserved){
  if(!Number.isFinite(u)||u<0||u>=1)return null;
  let start=0;
  for(const [i,rank] of GRADES.entries()){
    const end=start+rank.rate;
    if(u<end/100){
      const list=reserved && grade(reserved)===rank?pools[i].filter(id=>id!==reserved):pools[i];
      const index=Math.floor((u*100-start)*list.length/rank.rate);
      return list[Math.min(list.length-1,Math.max(0,index))];
    }
    start=end;
  }
  return null;
}

// One entrance for each distinct rare draw. The chosen officer leads and
// repeated copies still appear separately on the final results screen.
export function entranceQueue(cards){
  const seen=new Set();
  return cards.filter(c=>{
    if(grade(c.id).key==="r"||seen.has(c.id))return false;
    seen.add(c.id);return true;
  }).sort((a,b)=>Number(!!b.chosen)-Number(!!a.chosen)||grade(a.id).rate-grade(b.id).rate);
}
export const FINERY = [
  {id:"zhaolin",   title:"霜龙照夜", weapon:"凝霜银枪", effect:"冰龙穿阵", cost:180, color:["#42caff","#edffff","#0c397b"], detail:"霜鳞绕枪，冰棱随七道枪影破阵。", row:0},
  {id:"qiantao",  title:"赤日焚城", weapon:"焚天画戟", effect:"蚀日陨火", cost:240, color:["#ff6234","#fff2ac","#971609"], detail:"黑日当空，火羽与画戟一同坠地。", row:1},
  {id:"pw_shu_88",title:"星垂五丈", weapon:"北斗玄扇", effect:"星河入阵", cost:280, color:["#a88bff","#f6f2ff","#452479"], detail:"星轨连成北斗，引流星落入阵眼。", row:3},
  {id:"pw_wu_89", title:"月映江潮", weapon:"碧海玉箫", effect:"潮生明月", cost:0, color:["#40efe4","#f1fffe","#055674"], detail:"玉箫引潮，月下白鹤掠过江面。", row:4},
  {id:"pw_shu_82",title:"金鳞武圣", weapon:"鎏金偃月", effect:"金轮断岳", cost:280, color:["#ffcb46","#fffee0","#9a5215"], detail:"金轮如满月，三重刀光劈开山河。", row:2},
  {id:"pw_wei_60",title:"白虎镇雷", weapon:"雷牙双戟", effect:"虎啸奔雷", cost:240, color:["#84ecff","#ffffff","#384782"], detail:"白虎踏雷，双戟挥出交错的电光。", row:5}
];
export const WARDROBE = Object.fromEntries(FINERY.map(s=>[s.id,s]));
export const PASS_STYLE = FINERY.find(s=>s.cost===0);
export const TAVERN_TASKS = [
  {id:"visit",title:"初会群英",description:"今日招募 1 次",pay:1},
  {id:"duel",title:"阵前试武",description:"在酒馆试战 1 次",pay:1},
  {id:"win",title:"旗开得胜",description:"今日赢得 1 场征战",pay:2}
];
export const PRICE = Object.freeze({refund:20,monthly:38,instant:300,daily:60,days:30});
export const styleFace = id=>"assets/art/tavern/"+id+".webp";
export function dressedCard(id,active) {
  const card=signature(id), skin=active && WARDROBE[id];
  return card && skin ? {...card,skin,inks:skin.color,art:"portents",tile:skin.row,title:skin.effect} : card;
}

const rawDay=now=>Math.floor((now+28800000)/86400000);
const validNum=x=>Number.isSafeInteger(x)&&x>=0&&x<1e9;
export function newTavern(now=Date.now()){
  return {version:1,ingots:1280,tickets:19,total:0,day:rawDay(now),offset:0,free:true,
    equipped:[],closet:[],today:[],claimed:[],passEnd:0,passClaimed:false,history:[]};
}
export function validTavern(t) {
  const subset=(a,p)=>Array.isArray(a)&&a.length<=p.length&&new Set(a).size===a.length&&a.every(k=>p.includes(k));
  const tasks=TAVERN_TASKS.map(x=>x.id);
  return !!t && t.version===1 &&
    [t.ingots,t.tickets,t.total,t.day,t.offset,t.passEnd].every(validNum)&&
    typeof t.free==="boolean"&&typeof t.passClaimed==="boolean"&&
    subset(t.closet,Object.keys(WARDROBE)) && subset(t.equipped,t.closet) &&
    subset(t.today,tasks) && subset(t.claimed,t.today) &&
    Array.isArray(t.history) && t.history.length<=60 && t.history.every(v=>v && validNum(v.n)&&
      TAVERN_POOL.includes(v.id)&&typeof v.chosen==="boolean"&&typeof v.repeat==="boolean");
}
export const tavernDayChanged=(t,now=Date.now())=>rawDay(now)+t.offset>t.day;
export function openTavern(state,now=Date.now()) {
  if (!validTavern(state.tavern)) state.tavern=newTavern(now);
  const t=state.tavern,day=rawDay(now)+t.offset;
  if(day>t.day) {
    t.day=day;t.free=true;t.today=[];t.claimed=[];t.passClaimed=false;
  }
  return t;
}
export function advanceDay(state,now=Date.now()) {
  const t=openTavern(state,now);
  t.offset=t.day+1-rawDay(now);
  return openTavern(state,now);
}
export function markTask(state,id,now=Date.now()) {
  const t=openTavern(state,now);
  if (!TAVERN_TASKS.some(x=>x.id===id)||t.today.includes(id))return false;
  t.today.push(id);
  return true;
}
export function claimTask(state,id,now=Date.now()){
  const t=openTavern(state,now),task=TAVERN_TASKS.find(x=>x.id===id);
  if(!task||!t.today.includes(id)||t.claimed.includes(id))return false;
  t.claimed.push(id);t.tickets+=task.pay;return true;
}
export function markCampaign(state,now=Date.now()) {
  const result=state.result;
  if(!state.tavern||!result||result.replay||result.kind!=="battle"||!result.win||result.innPaid)return;
  if(!result.nodeId&&!["chibi","jiangling","summit"].includes(result.stage))return;
  result.innPaid=true;
  markTask(state,"win",now);
  if(result.nodeId && !result.repeat && state.cleared?.[result.nodeId]===1) {
    state.tavern.tickets+=2;
    result.rewards.push("招募令 2");
  }
}
export const daysLeft=t=>Math.max(0,Math.min(PRICE.days,t.passEnd-t.day));
export function activatePass(state,now=Date.now()) {
  const t=openTavern(state,now);
  if(daysLeft(t))return false;
  t.passEnd=t.day+PRICE.days;t.passClaimed=false;t.ingots+=PRICE.instant;
  if(!t.closet.includes(PASS_STYLE.id)) {
    t.closet.push(PASS_STYLE.id);
    t.equipped.push(PASS_STYLE.id);
  }
  return true;
}
export function dailyPass(state,now=Date.now()){
  const t=openTavern(state,now);
  if(!daysLeft(t)||t.passClaimed)return false;
  t.passClaimed=true;t.tickets++;t.ingots+=PRICE.daily;return true;
}
export function buyStyle(state,id,now=Date.now()) {
  const t=openTavern(state,now), skin=Object.hasOwn(WARDROBE,id)?WARDROBE[id]:null;
  if(!skin?.cost||skin.cost>t.ingots||t.closet.includes(id))return false;
  t.ingots-=skin.cost;t.closet.push(id);t.equipped.push(id);
  return true;
}
export function equipStyle(state,id,on,now=Date.now()) {
  const t=openTavern(state,now);
  if(!t.closet.includes(id))return false;
  if(on&&!t.equipped.includes(id))t.equipped.push(id);
  if(!on)t.equipped=t.equipped.filter(k=>k!==id);
  return true;
}
export function inviteQuote(t,count) {
  const due=10-t.total%10;
  const cost=count-Number(t.free);
  return {due,cost,choice:due<=count,ok:[1,10].includes(count)&&cost<=t.tickets};
}
export function wishList(state) {
  const have=new Set(state.generals.map(g=>g.id));
  const open=TAVERN_POOL.filter(id=>!have.has(id));
  return open.length?open:TAVERN_POOL;
}
export function invite(state,count,wish="",now=Date.now(),random=Math.random) {
  const t=openTavern(state,now),q=inviteQuote(t,count);
  if(!q.ok || (q.choice ? !wishList(state).includes(wish) : !!wish))return null;
  // Roll the complete set before debiting anything. The chosen officer is
  // reserved until the guaranteed position, even if that is mid-batch.
  const planned=[];
  for(let i=1;i<=count;i++) {
    const chosen=i===q.due;
    const id=chosen?wish:rollOfficer(random(),i<q.due?wish:"");
    if(!TAVERN_POOL.includes(id)||!GENERAL[id])return null;
    planned.push({id,chosen});
  }
  const usedFree=t.free;
  t.tickets-=q.cost;t.free=false;
  const cards=[];
  for(const {id,chosen} of planned) {
    const repeat=state.generals.some(g=>g.id===id);
    if(repeat)t.ingots+=PRICE.refund;
    else enlistCompanion(state,id);
    cards.push({id,chosen,repeat,n:++t.total});
  }
  t.history=cards.slice().reverse().concat(t.history).slice(0,60);
  markTask(state,"visit",now);
  return {cards,cost:q.cost,usedFree,rebate:cards.filter(c=>c.repeat).length*PRICE.refund};
}
