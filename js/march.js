import { simulate } from "./battle.js?v=97f666ac0abd";
import { firstSeals, formationAt, formationEffect, inCouncil, settleCouncil, reserveLimit, supportInReach, decisionKey } from "./march-tactics.js?v=97f666ac0abd";
import { moraleUser } from "./strategy.js?v=97f666ac0abd";
import { squad, makeNpc, encounterSeed, rememberReport, battleFace } from "./state.js?v=97f666ac0abd";
import { THEATRES, LAND, PACKS, SUPPLIES, marchDay, marchPrice, marchScore, marchLabel, marchRating, fieldHP, maxFieldHP } from "./march-maps.js?v=97f666ac0abd";

const bad=error=>({ok:false,error});
const good=(text="")=>({ok:true,text});
const alive=t=>t.filter(u=>u.hp>0);
const seats=[2,5,1,3,8];
function note(a,text,lane=-1,type="info") {
  a.changes++;
  a.log.unshift({at:a.time,lane,type,text});
  a.log.length=Math.min(a.log.length,32);
}

export function marchLock(s,m,training=false){
  if(!m)return "请选择战役";
  if(s.operation)return "请先结束当前战役";
  if(s.result||s.pending)return "请先完成当前事件";
  if(s.raid?.status==="active")return "三军正在远征，请先回营";
  if(s.river?.run?.status==="active")return "请先结束赤壁水战";
  if(!s.cleared[m.gate]&&!s.commandTrial)return "先攻克"+m.unlock;
  if(!training&&s.res.orders<marchPrice(s))return "军令不足，可选免费演练";
  const army=squad(s);
  if(army.error)return army.error;
  if(army.units.length<2)return "请至少派两名武将出阵";
  return "";
}

// Maps are detached expeditions. They inherit formation, gear, technology,
// current strength and awakenings from the main army exactly once.
function ally(m,i) {
  const k=m.ally;
  const people=[m.leaders[i],i%2?"hz_bow":"hz_pike",i%2?"hn_rider":"hz_wall","hn_drum"];
  return people.map((id,j)=>{
    const u=makeNpc(id,k,seats[j],Math.round((208+12*k)*(j===0?1.26:1)));
    u.uid="wing"+i+"-"+j;
    if(j)u.name=["",i%2?"联军弓手":"联军长枪",i%2?"联军轻骑":"联军重甲","联军鼓手"][j];
    u.outgoing=1.09;
    u.star=k*.54;
    u.takenMul=.94;
    return u;
  });
}
export function marchColumn(m,i,army=null){
    const main=!!army,home=m.roots[i],units=army||ally(m,i);
    const leader=main?(units.find(u=>u.role==="tactic")||units[0]):units[0];
    return {i,main,leader:leader.id,loc:home,units,task:null,goal:null,auto:!main,boost:"",until:0,
      bag:{swift:0,gallop:0,rally:1,mend:1},aidUsed:false,kills:0,losses:0,steps:0,blocked:0,stamp:0,last:null};
}
export function musterMarch(s,m,seat=0){
  const side=squad(s);
  if(side.error||!m||!m.roots[seat])return null;
  return m.roots.map((_,i)=>marchColumn(m,i,i===seat?side.units:null));
}
export function startMarch(s,id,training=false,seat=0,elite=false) {
  const m=THEATRES[id];
  if(!Object.hasOwn(THEATRES,id)||!Number.isInteger(seat)||!m.roots[seat])return bad("无效战区");
  const locked=marchLock(s,m,training);
  if(locked)return bad(locked);
  const teams=musterMarch(s,m,seat);
  const price=training?0:marchPrice(s);
  if(!training){
    s.res.orders-=price;
    s.marchLedger={day:marchDay(s),runs:price};
  }
  s.marchChoice=id;
  deployField(s,m,teams,training,price,seat,elite);
  return good();
}
export function deployField(s,m,teams,training,price,seat,elite){
  const a=s.operation={v:2,id:m.id,training,price,seat,elite,time:0,status:"active",teams,
    strategy:{initial:firstSeals(s,m,elite),spent:0,orders:0},
    nonce:s.battleNonce+1,taken:{},resistance:{},chests:0,reserves:reserveLimit(m,elite),
    log:[],changes:0,earned:[],stars:0,clashes:0,lastReport:null};
  note(a,m.name+" · "+m.goal);
  return a;
}

export function activePower(a,t) {return t.until>a.time?t.boost:"";}
export function remaining(a,n) {return n.enemy&&!a.taken[n.key];}
export function approach(a,from,to,team) {
  const m=THEATRES[a.id], n=m.nodes[to], p=m.nodes[from];
  if(!n||!p||!p.near.includes(to))return null;
  const combat=remaining(a,n);
  const flank=combat?(n.x-p.x < -40?20:(n.lane!==p.lane||p.key.startsWith("s"))?10:0):0;
  const boost=activePower(a,team);
  const base=combat?30:LAND[n.ground][1];
  const seconds=base/(boost===(combat?"swift":"gallop")?2:1);
  return {to,combat,flank,seconds,boost};
}
function occupied(a,i) {
  const used=new Set();
  for(const t of a.teams)if(t.i!==i&&fieldHP(t)){
    used.add(t.loc);if(t.task)used.add(t.task.to);
  }
  return used;
}

// Dijkstra on passable edges. A route is re-evaluated at each stop so
// a second column can enter a bridge as soon as the first vacates it.
function trails(a,t,start,avoid=true) {
  const nodes=THEATRES[a.id].nodes;
  const held=avoid?occupied(a,t.i):new Set();
  const best=new Map([[start,{cost:0,path:[]}]]),todo=new Set([start]);
  while(todo.size){
    let here;
    for(const key of todo)if(!here||best.get(key).cost<best.get(here).cost)here=key;
    todo.delete(here);
    const prior=best.get(here);
    for(const key of nodes[here].near){
      if(held.has(key))continue;
      const step=approach(a,here,key,t);
      // Never estimate a temporary speed boost beyond its expiration.
      const normal=step.combat?30:LAND[nodes[key].ground][1];
      const departing=t.task?.end??a.time;
      const cost=prior.cost+(departing+prior.cost<t.until?step.seconds:normal);
      if(best.has(key)&&cost>=best.get(key).cost)continue;
      best.set(key,{cost,path:[...prior.path,key]});todo.add(key);
    }
  }
  return best;
}
export function routeTo(a,i,key,avoid=true) {
  const t=a.teams[i];
  if(!t||!THEATRES[a.id].nodes[key])return null;
  const start=t.task?.to||t.loc;
  return trails(a,t,start,avoid).get(key)||null;
}
function bestRoute(a,t) {
  const m=THEATRES[a.id];
  const priorities=m.enemies.filter(n=>!a.taken[n.key]&&(a.id!=="wuchao"||n.kind==="grain"));
  const local=priorities.filter(n=>n.lane===t.i);
  if(a.v===2&&!local.length)return null;
  const map=trails(a,t,t.loc);
  const claiming=new Set(a.teams.filter(other=>other!==t).map(other=>other.goal||other.task?.to));
  let choice=null,score=Infinity;
  for(const n of priorities){
    const p=map.get(n.key);if(!p?.path.length)continue;
    // The human commander's unstarted route stays theirs until the first
    // order. Allies can reinforce a committed player or a defeated column.
    if(!t.main&&n.lane===a.seat&&!a.teams[a.seat].steps&&!a.teams[a.seat].task)continue;
    // An unassigned column holds its line. Crossing into another lane for
    // an objective is an explicit map order, including after a rout.
    if(a.v===2&&n.lane!==t.i)continue;
    // Keep an army assigned to its own objective before crossing to assist.
    const cost=p.cost+(n.lane!==t.i&&local.length?450:0)+(claiming.has(n.key)?240:0);
    if(cost<score){score=cost;choice={...p,key:n.key};}
  }
  return choice;
}
export function suggestedOrder(a,i) {
  const t=a.teams[i];if(!t||!fieldHP(t)||t.task)return null;
  const p=bestRoute(a,t);
  if(!p)return null;
  return approach(a,t.loc,p.path[0],t);
}

// Suggest a route for an abandoned objective without issuing an order.
// Obstacles and occupied roads are the same as for a manual map click.
export function reliefRoute(a){
  if(a?.v!==2||a.status!=="active"||a.teams.some(t=>t.task||t.rallyAt||t.awaitingReserve))return null;
  const targets=marchScore(a).remain;
  let best=null;
  for(const t of a.teams){
    if(!fieldHP(t))continue;
    const map=trails(a,t,t.loc);
    for(const n of targets){
      const p=map.get(n.key);
      if(p?.path.length&&(!best||p.cost<best.cost))best={i:t.i,key:n.key,cost:p.cost};
    }
  }
  return best;
}

export function useSupply(a,i,kind) {
  const t=a?.teams?.[i];
  if(!t||a.status!=="active"||!fieldHP(t)||!Object.hasOwn(t.bag,kind)||!t.bag[kind])return bad("没有可用令牌");
  const item=SUPPLIES[kind];
  if(kind==="mend"){
    if(fieldHP(t)>=maxFieldHP(t))return bad("兵力已满");
    for(const u of t.units)u.hp=Math.min(u.maxHp,u.hp+Math.ceil(.38*u.maxHp));
  }else{
    if(activePower(a,t)===kind)return bad("此令正在生效");
    t.boost=kind;t.until=a.time+item[3];
  }
  --t.bag[kind];
  note(a,(i+1)+"路 · "+item[0]+"　"+item[1],i,"buff");
  return good(item[0]+" · "+(t.task&&kind!=="mend"?"从下一步生效":item[1]));
}
function autoSupply(a,t,n){
  if(a.v===2&&t.main)return;
  if(t.bag.mend>0&&fieldHP(t)<maxFieldHP(t)*.62)useSupply(a,t.i,"mend");
  if(activePower(a,t))return;
  const kind=remaining(a,n)?(t.bag.swift>0&&!n.chief?"swift":"rally"):"gallop";
  if(t.bag[kind])useSupply(a,t.i,kind);
}
function dispatch(a,t){
  if(t.task||t.refitAt||!fieldHP(t)||a.status!=="active")return;
  if(t.goal===t.loc)t.goal=null;
  let plan=t.goal?routeTo(a,t.i,t.goal):t.auto?bestRoute(a,t):null;
  if(!plan?.path.length){
    if(t.auto||t.goal){
      t.blocked++;
      // Move aside at a dead end. Never teleport through another army.
      if(t.auto&&!t.goal&&t.blocked>=4&&a.teams.some(u=>u!==t&&u.blocked>0&&(a.v===1||u.goal))){
        const used=occupied(a,t.i);
        const exit=THEATRES[a.id].nodes[t.loc].near.find(n=>!used.has(n)&&!remaining(a,THEATRES[a.id].nodes[n]));
        if(exit)plan={path:[exit]};
      }
    }
    if(!plan?.path.length)return;
  }
  const target=plan.path[0], n=THEATRES[a.id].nodes[target];
  if(t.auto)autoSupply(a,t,n);
  const step=approach(a,t.loc,target,t);
  t.blocked=0;
  t.task={...step,from:t.loc,start:a.time,end:a.time+step.seconds};
  if(a.v===2&&step.combat&&formationAt(n)&&!a.resistance[n.key]){
    t.task.plan="pending";a.changes++;
    if(a.live&&!t.owner)settleCouncil(a,t,decisionKey(t)+"|counter");
  }
}
// A column can signal one supporting volley per expedition. It augments a
// specific allied clash without putting two armies on the same square.
export function allyAt(a,i,key){
  return a.teams.find(t=>t.i!==i&&t.task?.combat&&t.task.to===key);
}
export function attackFactor(task){
  return 1+task.flank/100+(task.boost==="rally" ? 0.25 : 0)+(task.aidBy!=null ? 0.20 : 0);
}
function support(a,t,to){
  const ally=allyAt(a,t.i,to);
  if(t.aidUsed)return bad("本路援旗已用");
  if(!ally)return bad("请选择正在交战的友军据点");
  if(!supportInReach(a,t,to))return bad("相隔超过四段路，请靠近后支援");
  if(ally.task.aidBy!=null)return bad("本次交战已有友军助战");
  t.aidUsed=true;
  ally.task.aidBy=t.i;
  const text=(t.i+1)+"路支援"+(ally.i+1)+"路 · 此战攻势 +20%";
  note(a,text,t.i,"support");
  return good(text);
}
export function orderTeam(a,i,command,to=""){
  if(!a||a.status!=="active"||!Number.isInteger(i)||!a.teams[i])return bad("战役未开始");
  const t=a.teams[i];
  if(command==="prepare"){
    const q=t.task;
    if(a.v!==2||q?.plan!=="pending"||q.prepared)return bad("本次交战已部署");
    const kind=["swift","rally"].find(k=>decisionKey(t)+"|"+k===to);
    if(!kind)return bad("军令与当前战况不符");
    const used=useSupply(a,i,kind);
    if(!used.ok)return used;
    q.prepared=true;q.boost=kind;q.seconds=kind==="swift"?15:30;q.end=q.start+q.seconds;
    return good(SUPPLIES[kind][0]+" · 本战生效");
  }
  if(command==="strategy"){
    const result=settleCouncil(a,t,to);
    if(result.ok)note(a,result.text,i,"support");
    return result;
  }
  if(command==="supply")return useSupply(a,i,to);
  if(!fieldHP(t))return bad(t.rallyAt?"部队正在重整":"该路已退出");
  if(command==="aid")return support(a,t,to);
  if(command==="auto"||command==="hold"){
    t.auto=command==="auto";t.goal=null;t.blocked=0;
    if(t.auto)dispatch(a,t);
    return good(t.auto?(a.v===2?"本路自动行军，遇阵请示":"已交给副将指挥"):t.task?"完成当前行动后待命":"已待命");
  }
  if(command!=="go"||!Object.hasOwn(THEATRES[a.id].nodes,to))return bad("无效军令");
  if(occupied(a,i).has(to))return bad("友军正在此处，请另选据点");
  if(to===(t.task?.to||t.loc))return bad(t.task?"已在途中":"已在此处");
  const path=routeTo(a,i,to);
  if(!path)return bad("友军挡路，请等其通过或换道");
  t.auto=false;t.goal=to;t.blocked=0;
  dispatch(a,t);
  return good();
}
export function deployOrders(a) {
  for(const t of a.teams)dispatch(a,t);
}

export function defenders(a,n) {
  const m=THEATRES[a.id], ids=PACKS[n.kind][2],salt=a.resistance[n.key];
  const [health,force]=m.threat[a.elite?1:0];
  const base=(90+m.level*11)*health;
  const ratio=n.chief?1.26:n.kind==="grain"?1.06:n.tower?0.95:0.93;
  return ids.map((id,j)=>{
    const hp=Math.round(base*ratio*(j===0?1.17:1));
    const u=makeNpc(id,m.level+(n.chief?2:0),seats[j],hp);
    u.uid="enemy-"+n.key+"-"+j;
    if(!j&&!n.chief&&n.kind!=="strategist")u.name=marchLabel(n);
    u.outgoing=(n.chief?1.4:1.22)*force;
    u.star=(a.elite?0.61:0.51)*m.level;
    if(salt)u.hp=salt[j];
    if(u.skill==="miji")u.traits.ironLimit=1;
    return u;
  });
}
function returnStrength(t,sim) {
  for(const u of t.units) {
    const after=sim.find(e=>e.uid===u.uid);
    if(!after)continue;
    u.hp=after.hp;
    u.morale=after.hp&&moraleUser(u)?Math.min(100,after.morale):0;
  }
}
function clash(s,a,t,n,task,record){
  const m=THEATRES[a.id],effect=formationEffect(a,n,task),attack=attackFactor(task)*effect.attack;
  const left=alive(t.units).map(u=>({...u,outgoing:u.outgoing*attack})), guard=defenders(a,n),right=alive(guard);
  for(const u of right){u.outgoing*=effect.force;u.takenMul*=effect.armor;}
  const seed=encounterSeed("march-"+a.id+"-"+n.key,a.nonce+a.clashes,left,right);
  const sim=simulate(left,right,seed);
  a.clashes++;
  const win=sim.winner==="attacker",draw=sim.winner==="draw";
  const title=m.prefix+" · "+(t.i+1)+"路攻"+marchLabel(n);
  const losses=fieldHP(t)-sim.A.reduce((sum,u)=>sum+u.hp,0);
  returnStrength(t,sim.A);
  if(win){
    a.taken[n.key]=true;t.kills++;delete a.resistance[n.key];
  }else{
    const remain=guard.map(v=>sim.B.find(e=>e.uid===v.uid)?.hp||0);
    a.resistance[n.key]=remain;
    t.losses++;
    if(!fieldHP(t)&&a.reserves>0){
      if(a.v===2&&(!a.live||t.owner))t.awaitingReserve=true;
      else{a.reserves--;t.rallyAt=a.time+36;}
    }
    if(!t.auto)t.goal=null;
  }
  const action=win?"攻克":draw?"相持于":"退守";
  const suffix=(task.flank?" · "+(task.flank===10?"侧击":"背袭"):"")+
    (task.aidBy!=null?" · "+(task.aidBy+1)+"路助战":"")+
    (task.plan?" · "+({raid:"奇袭",counter:"破阵",press:"强攻"})[task.plan]:"");
  note(a,(t.i+1)+"路"+action+marchLabel(n)+suffix+(t.rallyAt?" · 重整中":""),t.i,win?"win":"loss");
  t.last={at:a.time,label:marchLabel(n),to:n.key,win,losses,flank:task.flank,rounds:sim.rounds,aidBy:task.aidBy??null};
  if(record){
    s.battleNonce++;
    const snap={kind:"battle",stage:m.front,raid:true,march:true,win,draw,title,serial:s.battleNonce,rounds:sim.rounds,
      left:left.map(battleFace),right:right.map(battleFace),events:sim.log,lines:sim.log.map(e=>e.text),
      rewards:[],replay:true,raidNote:action+marchLabel(n)+suffix};
    a.lastReport=s.battleNonce;t.last.serial=s.battleNonce;
    a.log[0].serial=s.battleNonce;
    rememberReport(s,{abs:s.abs,title,win,draw,serial:s.battleNonce,lines:snap.lines.slice(-14),snapshot:snap});
  }
  return win;
}
function arrive(s,a,t,record){
  const task=t.task,n=THEATRES[a.id].nodes[task.to];
  t.task=null;
  t.steps++;
  if(task.combat&&!clash(s,a,t,n,task,record))return;
  t.loc=n.key;t.stamp=a.time;
  if(n.pickup&&!a.taken[n.key]){
    a.taken[n.key]=true;
    if(n.kind==="chest")a.chests++;else t.bag[n.kind]++;
    note(a,(t.i+1)+"路拾得"+marchLabel(n)+(n.kind==="chest"&&a.v===2?" · 兵符 +1":""),t.i,"buff");
  }
  if(t.goal===t.loc)t.goal=null;
}
function volley(a,m){
  const towers=m.enemies.filter(n=>n.tower&&!a.taken[n.key]).length;
  if(!towers)return;
  const rate=.046*towers;
  for(const t of a.teams)for(const u of alive(t.units))u.hp=Math.max(1,u.hp-Math.ceil(u.hp*rate));
  a.volleyAt=a.time;
  note(a,"烽火台齐射 · 各路折损约 "+Math.round(rate*100)+"% 现兵",-1,"warning");
}

export function marchLoot(m,stars,chests,first,elite=false){
  if(!stars)return {silver:0,tokens:0,merit:0,soul:0};
  const scale=m.bonus*(elite?1.5:1);
  return {silver:Math.round(scale*(1000+stars*450)+320*chests),tokens:[0,4,8,10][stars],
    merit:Math.round(scale*(80+40*stars))+chests*35,soul:(first?24:0)+3*chests+2*stars+(elite?8:0)};
}
export const RATING=["未克","破阵得胜","孙武再世","天降神兵"];
function finish(s,a,m,won) {
  if(a.status!=="active")return;
  a.status=won?"won":"lost";
  a.stars=won?marchRating(m,a.elite,a.time):0;
  for(const t of a.teams){t.task=null;t.goal=null;delete t.awaitingReserve;}
  if(won&&!a.training){
    const key=a.id+(a.elite?"-elite":"");
    const old=s.marchRecords?.[key];
    const loot=marchLoot(m,a.stars,a.chests,!old,a.elite);
    for(const key of Object.keys(loot))s.res[key]=(s.res[key]||0)+loot[key];
    a.earned=["银币 "+loot.silver,"疾符 "+loot.tokens,"军功 "+loot.merit,"将魄 "+loot.soul];
    s.marchRecords={...s.marchRecords,[key]:{stars:Math.max(a.stars,old?.stars||0),
      wins:(old?.wins||0)+1,time:Math.min(old?.time||Infinity,a.time)}};
  }
  note(a,won?m.title+" · "+RATING[a.stars]:a.time>=m.limit?"军期已过":"各路兵力耗尽",-1,won?"win":"loss");
}
export function marchSeconds(s,seconds,record=true,stopOnIdle=false) {
  const a=s.operation;
  if(!a||a.status!=="active"||inCouncil(a)||!Number.isFinite(seconds)||seconds<=0)return;
  const m=THEATRES[a.id];
  const until=Math.min(m.limit,a.time+Math.floor(seconds));
  deployOrders(a);
  while(a.status==="active"&&a.time<until&&!inCouncil(a)){
    a.time++;
    if(a.live)for(const t of a.teams)if(t.refitAt&&t.refitAt<=a.time){
      for(const u of t.units)u.hp=Math.min(u.maxHp,u.hp+Math.ceil(u.maxHp*.52));
      t.refitAt=0;
      note(a,(t.i+1)+"路征补完毕 · 各将恢复 52% 兵力",t.i,"buff");
    }
    for(const t of a.teams)if(t.rallyAt&&t.rallyAt<=a.time){
      const held=occupied(a,t.i);
      const spot=[t.loc,m.roots[t.i],...m.roots].find(k=>!held.has(k));
      if(!spot)continue;
      t.loc=spot;
      for(const u of t.units){u.hp=Math.ceil(u.maxHp*(t.rapid ? .85 : .65));u.morale=0;}
      delete t.rapid;delete t.rallyAt;
      note(a,(t.i+1)+"路重整完毕",t.i,"buff");
    }
    for(const t of a.teams)if(t.task&&t.task.end<=a.time)arrive(s,a,t,record);
    if(m.pulse&&a.time%m.pulse===0)volley(a,m);
    if(!marchScore(a).remain.length)finish(s,a,m,true);
    else if(a.time>=m.limit||a.teams.every(t=>!fieldHP(t)&&!t.rallyAt&&!t.awaitingReserve))finish(s,a,m,false);
    else deployOrders(a);
    if(stopOnIdle&&!a.teams.some(t=>t.task||t.rallyAt))break;
  }
}
export function leaveMarch(s) {
  if(!s.operation)return bad("没有进行中的战役");
  delete s.operation;return good("部队已回营");
}
