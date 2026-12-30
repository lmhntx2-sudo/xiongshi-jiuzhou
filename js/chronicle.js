import { GENERAL } from "./data.js?v=97f666ac0abd";
import { moraleUser } from "./strategy.js?v=97f666ac0abd";

// The review is derived from immutable event snapshots. Never roll combat on
// this path. Old reports lack some fields, so use their original hit records.
export function turnGroups(events) {
  const turns=[];
  for(const e of events||[]){
    const old=turns.at(-1);
    if(old && e.turn!=null && old[0].turn===e.turn && old[0].round===e.round) old.push(e);
    else turns.push([e]);
  }
  return turns;
}
export function eventName(e,u) {
  if(!e)return "";
  if(e.kind==="counter") return "反击";
  if(e.kind==="heal") return "救治";
  if(e.kind==="info" && e.text?.includes("错失"))return "失机";
  if(e.skill) return e.skill;
  if(u?.skill==="zhenfen"&&e.kind==="info")return "鼓舞";
  return ({normal:"普攻",crit:"暴击",block:"格挡",miss:"闪避",buff:"振奋"})[e.kind]||"行动";
}
export function openingRows(left,right,log) {
  const army=new Map([...left,...right].map(u=>[u.uid,u]));
  const ours=new Set(left.map(u=>u.uid));
  const balance=new Map([...army].map(([id,u])=>[id,u.morale||0]));
  return turnGroups(log.filter(e=>e.round===1)).map(group=>{
    const e=group[0], u=army.get(e.actorId);
    const ids=[...new Set(group.filter(hit=>hit.actorId===e.actorId&&hit.targetId).map(hit=>hit.targetId))];
    const counts=new Map();
    for(const id of ids){
      const name=army.get(id)?.name||e.target;
      counts.set(name,(counts.get(name)||0)+1);
    }
    const targets=[...counts].map(([name,n])=>n>1?name+" ×"+n:name);
    const adv=group.find(hit=>hit.matchup)?.matchup;
    const charge=group.flatMap(t=>t.charge||[]).map(([id,to])=>{
      const from=balance.get(id)||0;
      balance.set(id,to);
      return {id,from,to,name:army.get(id)?.name||""};
    });
    return {actor:e.turn===0?"水师":u?.name||e.actor,id:e.actorId,home:ours.has(e.actorId),pos:u?.pos,move:eventName(e,u),
      to:targets.join("、"),targets:ids,
      boost:e.opening,adv,charge,failed:e.kind==="info"&&u?.skill==="zhenfen"};
  });
}

export function review(snap) {
  const units=new Map(), side=[[],[]];
  for(const [i,line] of [snap.left,snap.right].entries())for(const u of line){
    const uid=u.uid || (i?u.id+"@"+u.pos:u.id);
    const obj={...u,uid,side:i,start:u.hp,spirit:u.morale||0,damage:0,healing:0,received:0,kills:0,casts:0,stops:0};
    units.set(uid,obj);side[i].push(obj);
  }
  // Opening salvos belong to the fleet. Their losses persist in the HP
  // timeline without awarding a personal cast, damage or kills to its anchor.
  const fleet={uid:"fleet",name:"水师",side:0,spirit:0,damage:0,kills:0,casts:0};
  const order=turnGroups(snap.events), turns=[];
  let worst=null,damagePeak=0,pivot=null,firstFall=null,block=null,disrupted=null,highest=0;
  for(const [index,events] of order.entries()) {
    const head=events[0], actor=head.turn===0?fleet:units.get(head.actorId), rows=[];
    if(!actor)continue;
    const benefits=[];
    let hpLoss=0,kills=0;
    const spirit=head.opening??actor.spirit;
    if(head.skill)actor.casts++;
    for(const e of events){
      const src=e.turn===0?fleet:units.get(e.actorId),dst=units.get(e.targetId);
      const flags=[];
      const amount=Math.max(0,Number(e.amount)||0);
      if(dst&&src&&amount>0){
        if(e.kind==="heal"){
          src.healing+=amount;
          dst.hp=Math.min(dst.maxHp,dst.hp+amount);
        }else{
          const loss=Math.min(dst.hp,amount);
          dst.hp-=loss;
          dst.received+=loss;
          src.damage+=loss;
          if(src===actor)hpLoss+=loss;
          if(dst.hp===0&&loss>0) {
            src.kills++;
            if(src===actor)kills++;
            flags.push("击溃");
            if(!firstFall)firstFall={src,dst,round:e.round,index};
          }
          if(e.matchup!==undefined) {
            flags.push("兵种 ×"+e.matchup);
            if(!dst.side&&e.matchup>1 && loss>damagePeak) {
              damagePeak=loss;worst={src,dst,mul:e.matchup,loss};
            }
          }
          if(e.guarded) flags.push("磐石减伤 "+e.guarded);
          if(e.iron) flags.push("铁壁");
        }
      }
      if(src && dst && ["miss","block"].includes(e.kind)) {
        dst.stops++;
        if(src.side===0 && e.skill && !block)block={src,dst,e};
      }
      for(const [id,value] of e.charge||[]) {
        const u=units.get(id);if(!u||!Number.isFinite(value))continue;
        benefits.push({uid:id,name:u.name,from:u.spirit,to:value,side:u.side});
        if(u.spirit>=100&&value<100&&u!==actor&&src?.side!==u.side){
          disrupted={src,u,from:u.spirit,to:value,round:e.round};
        }
        u.spirit=value;
      }
      rows.push({e,src,dst,flags});
    }
    const score=hpLoss+kills*250;
    if(score>highest){highest=score;pivot={round:head.round,actor,hpLoss,kills,index,move:eventName(head,actor)};}
    turns.push({index,round:head.round||1,actor,rows,benefits,spirit,move:eventName(head,actor),hpLoss,kills,
      gauge:side.map(team=>team.map(u=>({id:u.id,uid:u.uid,name:u.name,hp:u.hp,spirit:u.spirit,start:u.start,pos:u.pos})))});
  }
  const notes=[];
  if(fleet.damage)notes.push("水师开战前削敌 "+fleet.damage+" 兵，军令战果单独计算。");
  if(disrupted)notes.push("第 "+disrupted.round+" 回合，"+disrupted.src.name+" 将"+disrupted.u.name+"的士气从 "+disrupted.from+" 压到 "+disrupted.to+"，跌破战法门槛。");
  if(firstFall)notes.push("第 "+firstFall.round+" 回合，"+(firstFall.src.side?"敌方":"我方")+firstFall.src.name+" 率先击溃"+firstFall.dst.name+"，"+["上","中","下"][(firstFall.dst.pos-1)%3]+"路出现空位。");
  if(worst)notes.push(worst.src.name+" 对"+worst.dst.name+"有兵种优势，单次造成 "+worst.loss+" 伤害（×"+worst.mul+"）。试着换一名将领挡住这一路。");
  if(block)notes.push(block.src.name+" 的「"+block.e.skill+"」被"+block.dst.name+(block.e.text?.includes("看破")?"看破":"避开")+"。");
  const lost=side[0].find(u=>!u.hp&&!u.casts&&moraleUser(GENERAL[u.id]||u));
  if(lost)notes.push(lost.name+" 倒下前没有发动战法。可调到后排，或让鼓手先出手。");
  if(!notes.length)notes.push("双方仍有部队在场。试试减少辅助位，换上能打穿前排的武将。");
  const totals=side.map(team=>({hp:team.reduce((n,u)=>n+u.hp,0),start:team.reduce((n,u)=>n+u.start,0)}));
  return {turns,side,totals,pivot,notes,fleet};
}
