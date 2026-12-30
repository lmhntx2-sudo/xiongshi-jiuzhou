// Only the host simulates battles or owns the save. Window and direct
// players use the same seat checks and the same compact battlefield view.
import { pairDirect } from "./march-peer.js?v=97f666ac0abd";
import { validMarchFrame } from "./march-save.js?v=97f666ac0abd";
const PROTOCOL="jiuzhou-party-1";
const match=/^#wing-([0-9a-f]{24})$/.exec(location.hash);
export const directGuest=location.hash==="#ally";
export const deputy=!!match||directGuest;
const origin=location.protocol==="file:"?"*":location.origin;
const validOrigin=evt=>location.protocol==="file:"?evt.origin==="null":evt.origin===location.origin;
function post(target,key,type,data){
  if(target&&!target.closed)target.postMessage({tag:PROTOCOL,key,type,data},origin);
}
export function compact(a) {
  return {...a,log:a.log.slice(0,16),teams:a.teams.map(t=>({...t,units:t.units.map(u=>
    ({id:u.id,pos:u.pos,hp:u.hp,maxHp:u.maxHp}))}))};
}
function sendPeer(p,type,data){
  if(p.link)p.link.send(type,data);else post(p.win,p.key,type,data);
}
export function makeParty(onJoin,onOrder,onQuit) {
  const peers=new Map();
  const drop=i=>{
    const p=peers.get(i);if(!p)return;
    peers.delete(i);sendPeer(p,"end");p.link?.close();
    if(p.live)onQuit(i);
  };
  function receive(i,p,type,data){
    if(peers.get(i)!==p||!p.live)return;
    if(type==="bye"){drop(i);return;}
    if(type!=="order"||typeof data?.cmd!=="string"||data.cmd.length>16||
       typeof data.target!=="string"||data.target.length>=32)return;
    const slice=Math.floor(performance.now()/1000);
    if(p.slice!==slice){p.slice=slice;p.used=0;}
    if(++p.used>16)return;
    p.rev="";
    const feedback=onOrder(i,data.cmd,data.target);
    sendPeer(p,"notice",feedback?.error||feedback?.text||"军令已传");
  }
  function attach(i,link){
    if(peers.has(i)){link.close();return false;}
    const p={link,live:true};
    peers.set(i,p);
    link.onMessage=(type,data)=>receive(i,p,type,data);
    link.onEnd=()=>{if(peers.get(i)===p)drop(i);};
    onJoin(i);return true;
  }
  window.addEventListener("message",e=>{
    if(!validOrigin(e)||e.data?.tag!==PROTOCOL)return;
    const {key,type,data}=e.data;
    for(const [i,p] of peers)if(p.win&&e.source===p.win&&key===p.key){
      if(type==="ready"){
        if(!p.live){p.live=true;onJoin(i);}
        return;
      }
      receive(i,p,type,data);
      return;
    }
  });
  function invite(i){
    if(peers.has(i)) {
      const old=peers.get(i);
      if(old.link)return "已有联机副将";
      if(!old.win.closed){old.win.focus();return "";}
      drop(i);
    }
    const key=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,"0")).join("");
    const dest=new URL(location.href);dest.hash="wing-"+key;
    const win=window.open(dest.href,"_blank","popup,width=1100,height=740");
    if(!win)return "浏览器拦截了副将窗口，请允许弹出窗口";
    peers.set(i,{win,key,live:false,created:Date.now()});
    return "正在连接第 "+(i+1)+" 路";
  }
  function sync(s,c,visible){
    if(!peers.size)return;
    const a=s?.operation;
    let session;
    for(const [i,p] of peers){
      if(!a||p.win?.closed||(!p.live&&Date.now()-p.created>12000)){drop(i);continue;}
      if(!p.live)continue;
      session ||=compact(a);
      const rev=[a.time,a.status,a.changes,c.speed,visible,c.paused,...c.members].join("/");
      if(p.link&&p.rev===rev&&p.orders===a.strategy?.orders&&p.synced>performance.now()-900)continue;
      p.rev=rev;p.synced=performance.now();p.orders=a.strategy?.orders;
      sendPeer(p,"tick",{army:session,seat:i,paused:!visible||c.paused,speed:c.speed,others:c.members});
    }
  }
  function end(){for(const i of [...peers.keys()])drop(i);}
  return {sync,invite,attach,end,drop,active:()=>peers.size>0};
}
export function joinParty(update,notice,exit) {
  if(directGuest)return joinDirect(update,notice,exit);
  let linked=false,done=false;
  const send=(type,data)=>post(window.opener,match[1],type,data);
  const lost=()=>{if(!done){done=true;exit();}};
  window.addEventListener("message",e=>{
    if(done||e.source!==window.opener||!validOrigin(e)||e.data?.tag!==PROTOCOL||e.data.key!==match[1])return;
    const {type,data}=e.data;
    if(type==="tick"){linked=true;update(data);}
    if(type==="notice")notice(data);
    if(type==="end")lost();
  });
  const start=Date.now();
  function check(){
    if(done)return;
    if(!window.opener||window.opener.closed||!linked&&Date.now()-start>11000)return lost();
    if(!linked)send("ready");
    setTimeout(check,linked?1100:450);
  }
  window.addEventListener("pagehide",()=>send("bye"));
  check();
  return {order:data=>send("order",data),close:()=>{send("bye");lost();window.close();}};
}
function joinDirect(update,notice,exit){
  let link=null,finished=false,map,seat;
  const leave=reason=>{
    if(finished)return;
    finished=true;link?.send("bye");link?.close();exit(reason);
  };
  pairDirect(null,channel=>{
    link=channel;
    link.onEnd=()=>leave("主帅已断开连接");
    link.onMessage=(type,data)=>{
      if(finished)return;
      if(type==="end")return leave("主帅已收回指挥");
      if(type==="notice"&&typeof data==="string"&&data.length<128)return notice(data);
      if(type!=="tick")return;
      try{
        if(!validMarchFrame(data)||map&&map!==data.army.id||seat!=null&&seat!==data.seat)return leave("战况异常，请重新加入");
      }catch{return leave("战况异常，请重新加入");}
      map=data.army.id;seat=data.seat;
      update(data);
    };
  },leave);
  window.addEventListener("pagehide",()=>link?.close(),{once:true});
  return {order:data=>link?.send("order",data),close:()=>leave("")};
}
