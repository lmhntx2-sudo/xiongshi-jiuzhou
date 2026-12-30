import { THEATRES } from "./march-maps.js?v=97f666ac0abd";
import { acceptArmy, beginField, marchLive, liveOrder, fieldPrize } from "./alliance-field.js?v=97f666ac0abd";
import { REGIONS_LIVE, cleanName, advanceWorld, worldAction, noteWorld, logBattle, fund, guildWork } from "./alliance-world.js?v=97f666ac0abd";

export function newRealm(id){
  return {version:1,id,seq:0,people:{},keys:{},guilds:{},rooms:{},wars:[],news:[],history:[],
    towns:Object.fromEntries(REGIONS_LIVE.map(t=>[t.id,{id:t.id,owner:null,guard:null,progress:{},shield:0}]))};
}
const need=(ok,why)=>{if(!ok)throw Error(why);};
const day=at=>Math.floor((at+3*3600000)/86400000); // 05:00 Hong Kong
const keyOK=k=>typeof k==="string"&&/^[a-f0-9]{48}$/.test(k);
const isMap=id=>typeof id==="string"&&Object.hasOwn(THEATRES,id);
const members=room=>room.seats.filter(Boolean);
function reg(w,token,c,at){
  need(keyOK(token),"请重新打开游戏");
  need(Object.keys(w.people).length<96,"此战区已满");
  const name=cleanName(c.name),army=acceptArmy(c.army);
  need(!Object.values(w.people).some(x=>x.name===name),"该名号已有人使用，请另取名号");
  const id="p"+(++w.seq);
  w.keys[token]=id;
  return w.people[id]={id,name,army,seen:at,guild:null,joined:0,room:null,orders:12,
    mint:at,day:day(at),runs:0,contribution:0,nextAssault:0,nextGuard:0,clears:{},bank:{},stock:{},reports:[],seq:0};
}
function tickOrders(p,now){
  if(p.day!==day(now)){p.day=day(now);p.runs=0;}
  const n=Math.floor((now-p.mint)/300000);
  if(n>0){p.orders=Math.min(12,p.orders+n);p.mint+=n*300000;}
}
function cost(p){return Math.min(6,p.runs+1);}
function checkSeat(p,room,i){
  need(Number.isInteger(i)&&i>=0&&i<room.seats.length&&!room.seats[i],"请改选空位");
  need(p.army.access.includes(room.map),"尚未解锁这场战役");
  need(p.orders>=cost(p),"行军令不足，5 分钟恢复一枚");
}
function leave(w,p,room){
  const seat=room.seats.indexOf(p.id);
  need(seat>=0,"不在此队");
  if(room.state==="lobby"){
    room.seats[seat]=null;delete room.ready[p.id];
    if(p.id===room.host)room.host=members(room)[0];
  }else if(room.state==="active"){
    const t=room.battle.operation.teams[seat];
    t.auto=true;t.owner=null;t.main=false;t.name="援军";
    if(t.awaitingReserve){
      delete t.awaitingReserve;
      const a=room.battle.operation;
      if(a.reserves>0){a.reserves--;t.rallyAt=a.time+36;}
    }
  }
  p.room=null;
  if(!members(room).some(id=>w.people[id].room===room.id))delete w.rooms[room.id];
}
function advance(w,now){
  advanceWorld(w,now);
  for(const p of Object.values(w.people))tickOrders(p,now);
  for(const room of Object.values(w.rooms)){
    if(room.state==="lobby"&&now-room.created>1800000||room.end&&now-room.end>900000){
      for(const id of members(room))if(w.people[id].room===room.id)w.people[id].room=null;
      delete w.rooms[room.id];continue;
    }
    if(room.state!=="active")continue;
    const a=marchLive(room,now);
    for(const rep of room.battle.reports.slice().reverse()){
      if(rep.serial<=room.lastLog||!rep.snapshot)continue;
      for(const t of a.teams)if(t.owner&&t.last?.serial===rep.serial){
        logBattle(w,w.people[t.owner],rep.title,now,rep.snapshot);
      }
      room.lastLog=rep.serial;
    }
    if(a.status==="active")continue;
    room.state=a.status;room.end=room.started+Math.ceil(a.time*1000/room.speed);room.rewards={};
    for(const t of a.teams){
      if(!t.owner)continue;
      const p=w.people[t.owner],loot=fieldPrize(room,p);
      if(!loot)continue;
      room.rewards[p.id]=loot;fund(p,loot);
      const old=p.clears[room.map];
      p.clears[room.map]={wins:(old?.wins||0)+1,stars:Math.max(a.stars,old?.stars||0),time:Math.min(a.time,old?.time||Infinity)};
      guildWork(w,p,30,now);
    }
    if(a.status==="won")noteWorld(w,now,a.teams.filter(t=>t.owner&&t.steps).map(t=>t.name).join("、")+" 攻克"+THEATRES[a.id].name+" · "+a.stars+" 星");
  }
}
function act(w,p,c,at){
  const room=w.rooms[p.room],kind=c.kind;
  if(kind==="sync"){
    need(!room||room.state==="lobby","阵容已锁定，回营后再调整");
    p.army=acceptArmy(c.army);if(room)room.ready[p.id]=false;
    return "阵容已更新";
  }
  if(kind==="create"||kind==="join"){
    need(!room,"已有出征队伍");
    let lobby;
    if(kind==="create"){
      need(isMap(c.map)&&[1,2,4].includes(c.speed),"战役无效");
      lobby={id:"m"+(++w.seq),serial:w.seq,map:c.map,speed:c.speed,host:p.id,created:at,
        seats:THEATRES[c.map].roots.map(()=>null),ready:{},levels:{},state:"lobby",lastLog:0};
    }else{
      lobby=typeof c.room==="string"&&Object.hasOwn(w.rooms,c.room)?w.rooms[c.room]:null;
      need(lobby?.state==="lobby","队伍已出发或解散");
    }
    checkSeat(p,lobby,c.seat);lobby.seats[c.seat]=p.id;lobby.ready[p.id]=false;
    w.rooms[lobby.id]=lobby;p.room=lobby.id;return "已入列 · 选好路线后请准备";
  }
  if(kind==="ready"||kind==="seat"||kind==="start"){
    need(room?.state==="lobby"&&room.id===c.room,"队伍已变更");
    if(kind==="ready"){
      room.ready[p.id]=!!c.ready;
      return room.ready[p.id]?"整军完毕":"取消准备";
    }
    if(kind==="seat"){
      checkSeat(p,room,c.seat);room.seats[room.seats.indexOf(p.id)]=null;room.seats[c.seat]=p.id;
      room.ready[p.id]=false;return "路线已改";
    }
    need(room.host===p.id,"等待主帅下令");
    const team=members(room);
    for(const id of team){
      const u=w.people[id];
      need(room.ready[id]&&u.seen>=at-30000,"请等全员在线并准备");
      need(u.army.access.includes(room.map)&&u.orders>=cost(u),"有人尚未解锁或军令不足");
    }
    for(const id of team){
      const u=w.people[id];room.levels[id]=u.army.level;
      u.orders-=cost(u);u.runs++;
    }
    beginField(room,w.people,at);
    return "联军出发";
  }
  if(kind==="order"){
    need(room?.state==="active"&&room.id===c.room,"战役已结束");
    return liveOrder(room,p,c);
  }
  if(kind==="signal"){
    need(room&&room.id===c.room&&["lobby","active"].includes(room.state),"战役已结束");
    const line=typeof c.line==="string"?c.line.trim():"";
    need(line&&line.length<=48,"军情限 48 字以内");
    room.lines||=[];
    room.lines.unshift({name:p.name,line,at});room.lines.length=Math.min(6,room.lines.length);
    return "信号已发";
  }
  if(kind==="leave"){
    need(room&&room.id===c.room,"已经离队");leave(w,p,room);return "已回营";
  }
  if(kind==="remove"){
    need(room?.state==="lobby"&&room.host===p.id&&members(room).includes(c.who)&&c.who!==p.id,"仅主帅可移出队员");
    leave(w,w.people[c.who],room);return "已移出";
  }
  return worldAction(w,p,c,at);
}
function smallArmy(army){
  return {form:army.form,level:army.level,rank:army.rank,access:army.access,
    units:army.units.map(({id,pos,level,hp})=>({id,pos,level,hp}))};
}
function roomView(room,p){
  const {id,map,speed,host,seats,ready,created,state}=room;
  const result={id,map,speed,host,seats,ready,created,state,lines:p.room===id?room.lines||[]:[]};
  if(room.battle&&p.room===id){
    const a=room.battle.operation;
    result.reward=room.rewards?.[p.id]||null;
    result.field={...a,teams:a.teams.map(t=>({...t,units:t.units.map(({id,hp,maxHp,pos})=>({id,hp,maxHp,pos}))}))};
  }
  return result;
}
function publicView(w,p,at){
  const all=Object.values(w.people);
  const people=Object.fromEntries(all.map(u=>[u.id,{id:u.id,name:u.name,guild:u.guild,online:u.seen>=at-30000,
    contribution:u.contribution,army:smallArmy(u.army)}]));
  const guilds=Object.fromEntries(Object.values(w.guilds).map(g=>[g.id,{...g,
    pending:p.guild===g.id?g.pending:g.pending.filter(id=>id===p.id),messages:p.guild===g.id?g.messages:[]}]));
  const towns=Object.fromEntries(Object.values(w.towns).map(({units,...t})=>[t.id,{...t,defense:units?.map(u=>u.id)}]));
  const wars=w.wars.map(x=>({...x,red:x.red.map(u=>u.id),blue:x.blue.map(u=>u.id)}));
  const {id,orders,runs,mint,seq,stock,bank,clears,nextAssault,nextGuard}=p;
  return {world:w.id,at,people,guilds,towns,wars,history:w.history,news:w.news,
    me:{id,orders,runs,cost:cost(p),mint,seq,stock,bank,clears,nextAssault,nextGuard,
      reports:p.reports.map(({snap,...r})=>r)},
    room:p.room?roomView(w.rooms[p.room],p):null,
    lobbies:Object.values(w.rooms).filter(r=>r.state==="lobby").map(r=>roomView(r,p))};
}

// Called within one IndexedDB transaction or the private host's serialized
// request handler. A failed instruction cannot partially spend a resource.
export function transact(w,token,c,at){
  need(w.version===1&&keyOK(token)&&Number.isSafeInteger(at),"无效的联机凭证");
  const id=w.keys[token];
  if(!id&&c?.kind!=="register")return {data:null};
  const now=Math.max(at,w.last||0);
  const active=Object.values(w.rooms).some(r=>r.state==="active");
  // Only copy when running the clock or an actual order. A poll has no
  // client-controlled effects beyond presence and time.
  const due=active||now-(w.last||0)>=10000||w.wars[0]?.at<=now||
    Object.values(w.towns).some(t=>t.owner&&t.paid+60000<=now);
  if(due||c.kind!=="poll"){advance(w,now);w.last=now;}
  let p=w.people[id];
  let message="",error="",replay=null,changed=due||c.kind!=="poll";
  if(!p) {
    try{p=reg(w,token,c,now);}catch(e){return {data:null,error:e.message,changed:due};}
  }
  if(p.seen+8000<=now){p.seen=now;changed=true;}
  if(c.kind==="replay"){
    replay=p.reports.find(x=>x.key===c.key)?.snap;
    if(!replay)error="仅保留最近七场战报";
  }else if(c.kind!=="poll"&&c.kind!=="register"){
    if(c.seq!==p.seq+1)error="军令已变化，已同步最新战况";
    else{
      const draft=structuredClone(w);
      try{
        message=act(draft,draft.people[p.id],c,now);
        Object.assign(w,draft);p=w.people[p.id];p.seq++;
      }catch(e){error=e.message;}
    }
  }
  return {data:publicView(w,p,now),changed,message,error,replay};
}
