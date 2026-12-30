import { GENERAL, FORMATION } from "./data.js?v=97f666ac0abd";
import { seatsFor } from "./strategy.js?v=97f666ac0abd";

export const RAIDS=[
  {id:"ly30",name:"破牢关",front:"dongzhuo",gate:"ly5",waves:["ly7","ly12","ly30"],level:9,ally:9,power:1,health:1.30,star:1,terrain:"valley",goal:"先遣队试探城防，主军留力破中军。"},
  {id:"gs19",name:"白马渡",front:"gongsun",gate:"ly30",waves:["gs12","gs18","gs19"],level:13,ally:14,power:1.12,health:1.4,star:3,terrain:"snow",goal:"枪兵克骑，护住中路，别让骑兵冲散后排。"},
  {id:"xs19",name:"盟津口",front:"xiaoshi",gate:"ly30",waves:["xs11","xs17","xs19"],level:14,ally:13,power:1.21,health:1.53,star:3.85,terrain:"valley",goal:"蔡琰居后鼓舞，试用纵深攻击拆开这条线。"},
  {id:"hz19",name:"南郑栈道",front:"hanzhong",gate:"gs19",waves:["hz8","hz17","hz19"],level:20,ally:25,power:1.39,health:1.43,star:9,terrain:"pass",goal:"山道弩阵可穿后排，分开站位能保全支援。"},
  {id:"hn19",name:"寿春水寨",front:"huainan",gate:"xs19",waves:["hn8","hn17","hn19"],level:23,ally:26,power:1.62,health:1.64,star:10.45,terrain:"river",goal:"敌鼓压制士气，尽早打通下路，切断鼓援。"},
];
export const SQUAD_NAMES=["本阵","长枪营","游骑营"];
export const WAVE_NAMES=["前哨","中军","大营"];
export const countHP=units=>units.reduce((sum,a)=>sum+Math.max(0,a.hp),0);
const ENTRY={
  hz19:{power:1.06,health:1.0,star:5,level:18},
  hn19:{power:1.15,health:1.12,star:6.25,level:19},
};
const AWARDS={ly30:1000,gs19:3500,xs19:5000,hz19:25000,hn19:30000};
export function raidTier(id,elite=false){
  const r=RAIDS.find(r=>r.id===id);
  if(!r)return null;
  const toggle=Object.hasOwn(ENTRY,id), hard=toggle&&elite;
  return {...r,...(toggle&&!hard?ENTRY[id]:{}),toggle,elite:hard,
    recommended:hard?5:toggle?4:id==="ly30"?2:3,
    key:hard?id+"-elite":id,prestige:hard?60000:AWARDS[id]};
}

// A paused expedition owns its deployed units. Validate that snapshot before
// replacing a working save. The city formation can change independently.
export function validExpedition(s) {
  const record=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
  const number=v=>Number.isFinite(v)&&v>=0;
  const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(s.raidRecord!=null) {
    if(!record(s.raidRecord))return false;
    const keys=new Set(RAIDS.flatMap(r=>[r.id,raidTier(r.id,true).key]));
    if(!Object.entries(s.raidRecord).every(([k,v])=>keys.has(k)&&record(v)&&integer(v.wins,Number.MAX_SAFE_INTEGER)&&integer(v.stars,3)))return false;
  }
  const a=s.raid;
  if(a==null)return true;
  const r=raidTier(a.route,a.elite===true);
  if(!r||a.version!==1||r.elite!==a.elite||!Object.hasOwn(FORMATION,a.formation)||
    !integer(a.cap,5)||a.cap<2||!integer(a.wave,3)||!integer(a.turns,7)||!integer(a.rations,1)||
    !["won","active","lost"].includes(a.status)||(a.status==="won")!==(a.wave===3)||
    (a.status==="active" ? a.turns>=7 : !integer(a.stars,3))||
    !Array.isArray(a.results)||a.results.length!==a.turns||!number(a.pool)||!a.pool||
    !Array.isArray(a.earned)||!a.earned.every(x=>typeof x==="string")||
    ![a.teams,a.streak,a.rests].every(t=>Array.isArray(t)&&t.length===3)||
    !a.streak.every(n=>integer(n,3))||!a.rests.every(n=>typeof n==="boolean")||
    !a.results.every(e=>record(e)&&integer(e.i,2)&&integer(e.wave,2)&&number(e.serial)&&number(e.ours)&&number(e.theirs)))return false;
  const owned=new Set(s.generals.map(g=>g.id)),seen=new Set();
  function team(t,max,home=false,bench=false){
    if(!Array.isArray(t)||(!bench&&!t.length)||t.length>max)return false;
    const cells=new Set();
    for(const u of t) {
      if(!record(u)||!Object.hasOwn(GENERAL,u.id)||typeof u.uid!=="string"||seen.has(u.uid)||
          (home&&(!owned.has(u.id)||u.uid!==u.id))||!number(u.hp)||!number(u.maxHp)||u.hp>u.maxHp||!u.maxHp||
          !number(u.morale)||u.morale>250||![u.gear,u.tech,u.form,u.traits,u.troop].every(record)||
          ![u.level,u.intel,u.courage,u.lead].every(number))return false;
      if(bench?u.pos!==0:!integer(u.pos,9)||!u.pos||cells.has(u.pos)||(home&&!seatsFor(a.formation).includes(u.pos)))return false;
      cells.add(u.pos);seen.add(u.uid);
    }
    return true;
  }
  return team(a.teams[0],a.cap,true)&&team(a.teams[1],3)&&team(a.teams[2],3)&&
    team(a.bench,2,true,true)&&team(a.enemy,9)&&
    (a.status!=="active" || (a.enemy.some(u=>u.hp>0) && (a.bench.length>0 || a.teams.some((t,i)=>!a.rests[i]&&t.some(u=>u.hp>0)))));
}
