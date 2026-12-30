import { THEATRES, fieldHP, marchLabel } from "./march-maps.js?v=97f666ac0abd";

// Only the first encounter with an intact strongpoint calls a council.
// The bonuses belong to this fight, never to the persistent army.
const formations={
  wall:{name:"拒马盾墙",counter:"拆障架桥",reason:"盾阵挡住正面攻势",delay:17,force:1.25,armor:.48},
  tower:{name:"高台连弩",counter:"盾车掩进",reason:"弩手居高，齐射波及各路",delay:15,force:1.85,armor:.72},
  grain:{name:"连营守仓",counter:"火攻断粮",reason:"仓兵结阵，有烽火台接应时更强",delay:18,force:1.45,armor:.60},
  cavalry:{name:"铁骑冲阵",counter:"列枪拒骑",reason:"重骑突击，正面交锋伤亡大",delay:22,force:1.72,armor:.67},
  fort:{name:"坚垒伏兵",counter:"引蛇出垒",reason:"伏兵据险，正面难以突破",delay:20,force:1.46,armor:.56}
};
export function formationAt(n){
  if(!n?.enemy)return null;
  if(n.tower)return formations.tower;
  if(n.ground==="bridge")return formations.wall;
  if(n.kind==="grain")return formations.grain;
  if(n.chief)return n.kind==="lu"||n.kind==="fan"?formations.cavalry:formations.fort;
  return null;
}
export function firstSeals(s,m,elite){
  // An earned three-star clear carries one extra command into the tougher map.
  return (m.id==="puyang"?1:2)+(elite&&s.marchRecords?.[m.id]?.stars===3?1:0);
}
export function seals(a){return a?.strategy?a.strategy.initial+a.chests-a.strategy.spent:0;}
export function reserveLimit(m,elite){
  return Math.max(1,Math.ceil(m.roots.length/2),elite?1:2);
}
// Count actual roads, including bridges. A column about to reach a node
// can also fire from that end of its current march.
export function supportInReach(a,t,key){
  if(a.v!==2)return true;
  const nodes=THEATRES[a.id].nodes;
  const seen=new Set([t.loc]);
  if(t.task)seen.add(t.task.to);
  for(let depth=0;depth<4;depth++){
    for(const loc of [...seen])for(const next of nodes[loc].near)seen.add(next);
    if(seen.has(key))return true;
  }
  return false;
}
export function councilDue(a,t){
  return a?.v===2&&a.status==="active"&&!!t&&(t.task?.plan==="pending"||!!t.awaitingReserve);
}
export function inCouncil(a){return a?.v===2&&!a.live&&a.status==="active"&&a.teams.some(t=>councilDue(a,t));}
export function decisionKey(t){
  return t.awaitingReserve?"r"+t.i+"."+t.losses:"b"+t.i+"."+t.task.to+"."+t.task.start;
}
export function councilOptions(a,t){
  if(!councilDue(a,t))return [];
  if(t.awaitingReserve)return [
    {id:"reform",title:"重整旗鼓",cost:0,seconds:36,detail:"调援兵一支，恢复 65% 兵力"},
    {id:"rapid",title:"驰援前线",cost:1,seconds:12,detail:"调援兵一支，恢复 85% 兵力"},
    {id:"retire",title:"撤下此路",cost:0,seconds:0,detail:"保留援兵，改派友军接手"}
  ];
  const q=t.task,n=THEATRES[a.id].nodes[q.to],f=formationAt(n),base=q.boost==="swift"?15:30;
  const broken=q.flank>0||q.aidBy!=null;
  return [
    {id:"press",title:broken?"乘势合击":"正面强攻",cost:0,seconds:base,
      detail:broken?"侧击或援旗已瓦解敌阵":"不破阵，承受敌军阵势加成"},
    {id:"counter",title:f.counter,cost:0,seconds:base+f.delay,detail:"破阵，并降低敌军攻势 20%"},
    {id:"raid",title:"奇袭破阵",cost:1,seconds:Math.max(8,base-10),detail:"破阵，我军攻势 +35%，敌军 −15%"}
  ];
}
export function settleCouncil(a,t,value){
  if(!councilDue(a,t))return {ok:false,error:"这道军令已经处理"};
  const o=councilOptions(a,t).find(x=>decisionKey(t)+"|"+x.id===value);
  if(!o)return {ok:false,error:"军情已变，请重新下令"};
  if(o.cost>seals(a))return {ok:false,error:"兵符不足，可先搜集军资箱"};
  if(t.awaitingReserve){
    if(o.id!=="retire"&&!a.reserves)return {ok:false,error:"援兵已用尽"};
    if(o.id==="retire"&&!a.teams.some(u=>u!==t&&(fieldHP(u)||u.rallyAt||u.awaitingReserve)))
      return {ok:false,error:"只有此路可战，请重整或撤军"};
    delete t.awaitingReserve;
    if(o.id!=="retire"){
      a.reserves--;
      t.rallyAt=a.time+o.seconds;
      if(o.id==="rapid")t.rapid=true;
      if(!a.reserves)for(const u of a.teams)delete u.awaitingReserve;
    }
  }else{
    const q=t.task;
    q.plan=o.id;q.seconds=o.seconds;q.end=q.start+o.seconds;
  }
  a.strategy.spent+=o.cost;a.strategy.orders++;
  const target=t.task?marchLabel(THEATRES[a.id].nodes[t.task.to])+" · ":"";
  return {ok:true,text:(t.i+1)+"路 · "+target+o.title+(o.cost?" · 兵符 −1":"")};
}
export function formationEffect(a,n,q){
  if(a.v!==2||!q.plan||q.plan==="pending")return {attack:1,force:1,armor:1};
  if(q.plan==="raid")return {attack:1.35,force:.85,armor:1};
  if(q.plan==="counter")return {attack:1,force:.8,armor:1};
  if(q.flank||q.aidBy!=null)return {attack:1,force:1,armor:1};
  const f=formationAt(n);
  const linked=n.kind==="grain"&&THEATRES[a.id].enemies.some(b=>b.tower&&!a.taken[b.key]);
  return {attack:1,force:f.force*(linked?1.3:1),armor:f.armor};
}
