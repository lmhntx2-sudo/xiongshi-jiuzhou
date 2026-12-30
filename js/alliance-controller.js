import { connectAlliance, collectGrants } from "./alliance-store.js?v=97f666ac0abd";
import { offerArmy } from "./alliance-field.js?v=97f666ac0abd";
import { leagueUI } from "./alliance-ui.js?v=97f666ac0abd";
import { THEATRES } from "./march-maps.js?v=97f666ac0abd";

export function openLeague(s,slot,handlers){
  const v={preview:handlers.preview,instance:handlers.instance,army:offerArmy(s),loading:true,hosted:false,
    tab:"hall",map:"puyang",seat:0,site:"hexi",speed:2,delay:5,zoom:false,picked:"",intel:false,problem:"",
    name:["","长风","云帆","飞羽"][handlers.instance]||"长风"};
  let transport,stopped=false,last=0,inFlight=null,clear;
  const draw=()=>{if(!stopped)handlers.draw();};
  const say=(text,err=false)=>{
    clearTimeout(clear);v.message=err?"":text;v.problem=err?text:"";
    if(text)clear=setTimeout(()=>{v.message="";if(!v.offline)v.problem="";draw();},err?4800:3000);
  };
  const read=k=>document.querySelector('[name="lg-'+k+'"]');
  const value=k=>read(k)?.value?.trim()||"";
  async function run(command){
    const poll=command.kind==="poll";
    if(stopped||(!poll&&v.sending))return;
    if(!poll)v.sending=true;
    if(inFlight){
      if(poll)return;
      await inFlight;
      if(stopped)return;
    }
    last=Date.now();
    const request=(async()=>{
      try{
        if(!transport){
          if(!handlers.current())return;
          transport=connectAlliance(slot,s,handlers.persist);v.hosted=transport.hosted;
        }
        const prev=v.data;
        const result=await transport.send({seq:(prev?.me.seq||0)+1,room:prev?.room?.id,...command});
        if(stopped)return;
        if(v.offline){say("战区已连接");v.offline=false;}
        const d=v.data=result.data;
        if(d){
          if(!handlers.current()){stopped=true;return;}
          if(collectGrants(s,d))handlers.persist();
          if(!prev||d.room?.id!==prev.room?.id||d.room?.state!==prev.room?.state){
            v.picked="";v.intel=false;v.zoom=false;
            if(d.room||prev?.room)v.tab="hall";
          }
        }
        if(!poll){
          say(result.error||result.message||"",!!result.error);
          if(!result.error){
            if(command.kind==="order")v.picked="";
            if(command.kind==="notice"||command.kind==="signal"){
              const input=read(command.kind==="signal"?"signal":"dispatch");
              if(input&&input.value.trim()===command.line)input.value="";
            }
            if(command.kind==="declare"||command.kind==="enlist")v.tab="wars";
            if(command.kind==="mission")v.tab="guild";
            if(result.replay)handlers.replay(result.replay);
          }
        }
      }catch(e){
        v.offline=true;
        say(v.hosted?"与主机断开，请确认主机运行中。正在尝试重连。":"无法接入本机战区，请检查浏览器存储权限。",true);
      }
    })();
    inFlight=request;
    await request;
    inFlight=null;
    if(stopped)return;
    v.loading=false;
    if(!poll)v.sending=false;
    draw();
  }
  function act(action,arg,arg2){
    if(stopped)return;
    const d=v.data,r=d?.room,cmd={kind:action};
    if(action==="back"||action==="array"){
      if(v.sending)return;
      if(r?.state==="active"&&!confirm("离开界面不会停表。确定暂离？"))return;
      handlers.close(action);return;
    }
    if(action==="other"&&v.preview&&["1","2","3"].includes(arg)){
      const url=new URL(location.href);url.hash="league"+arg;
      const win=window.open(url.href,"jiuzhou-seat-"+arg);
      if(!win){say("请允许弹出试战窗口",true);draw();}else win.focus();
      return;
    }
    if(action==="refresh"){run({kind:"poll"});return;}
    if(action==="page"||action==="goto"){
      v.tab=action==="goto"?"world":arg;
      if(action==="goto")v.site=arg;
      say("");draw();return;
    }
    if(action==="register"||action==="sync"){
      v.army=offerArmy(s);
      if(v.army.error){say(v.army.error,true);draw();return;}
      cmd.army=v.army;cmd.name=value("name");
      if(action==="register")v.name=cmd.name;
    }else if(!d)return;
    else if(action==="map"){v.map=arg;v.seat=0;draw();return;}
    else if(action==="seat"&&!r){v.seat=Number(arg);draw();return;}
    else if(action==="speed"){v.speed=Number(arg);draw();return;}
    else if(action==="delay"){v.delay=arg==="evening"?arg:Number(arg);draw();return;}
    else if(action==="site"){v.site=arg;draw();return;}
    else if(action==="zoom"||action==="intel"){
      v[action]=!v[action];draw();
      if(action==="zoom"&&v.zoom){
        const box=document.querySelector(".lg .mx-pan"),who=box?.querySelector(".mx-column.selected");
        if(who){
          box.scrollLeft=Math.max(0,who.offsetLeft-box.clientWidth/2);
          box.scrollTop=Math.max(0,who.offsetTop-box.clientHeight/2);
        }
      }
      return;
    }
    else if(action==="army"&&r?.field){
      const t=r.field.teams[Number(arg)];
      if(t){v.picked=t.loc;say(t.name+" · "+t.units.map(u=>u.hp).reduce((a,b)=>a+b,0)+" 兵");}
      draw();return;
    }else if(action==="pick"||action==="node"){
      if(!r?.field||!Object.hasOwn(THEATRES[r.map].nodes,arg))return;
      v.picked=arg;v.intel=true;draw();return;
    }else if(["move","refit","supply","recover","aid"].includes(action)){
      cmd.kind="order";cmd.order=action;cmd.to=arg;cmd.plan=action==="recover"?arg:arg2;
    }else if(action==="join"){cmd.room=arg;cmd.seat=Number(arg2);}
    else if(action==="create"){cmd.map=v.map;cmd.seat=v.seat;cmd.speed=v.speed;}
    else if(action==="seat")cmd.seat=Number(arg);
    else if(action==="ready")cmd.ready=arg==="1";
    else if(action==="found")cmd.name=value("guild");
    else if(action==="apply")cmd.guild=arg;
    else if(action==="enlist")cmd.id=arg;
    else if(action==="replay")cmd.key=arg;
    else if(action==="signal"||action==="notice")cmd.line=value(action==="signal"?"signal":"dispatch");
    else if(["approve","reject","promote","transfer","remove"].includes(action))cmd.who=arg;
    else if(["mission","guard","assault","declare"].includes(action)){
      cmd.site=v.site;cmd.delay=v.delay;
    }
    if(action==="leave"&&r?.state==="active"&&!confirm("撤军后本路交给援军，本次无法领赏。确定撤军？"))return;
    if(action==="transfer"&&!confirm("确定移交军团长职务？"))return;
    if(action==="leaveGuild"&&!confirm("确定退出军团？"))return;
    if(action==="disband"&&!confirm("解散后全部领地恢复中立，占有度和军令清空。确定解散军团？"))return;
    run(cmd);
  }
  return {
    act,html:()=>leagueUI(v),key:()=>["league",v.tab,v.data?.room?.state||"",!!v.data].join("-"),
    stop(){stopped=true;clearTimeout(clear);},
    pulse(hidden=false){
      const state=v.data?.room?.state;
      // Keep a waiting tab present while its commander readies a second seat.
      if(hidden&&state!=="lobby"&&state!=="active")return;
      const period=hidden?12000:v.offline?4500:state==="active"?280:1050;
      if(!inFlight&&!v.sending&&!stopped&&Date.now()-last>=period)run({kind:"poll"});
    }
  };
}
