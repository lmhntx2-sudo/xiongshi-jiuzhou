// Direct invitation only. There is no signaling service, STUN or TURN server.
// Codes belong to this one open dialog. Never add them to a save, URL or log.
const format="JZ2";
export function pairCode(description){
  return format+(description.type==="offer"?"A":"B")+"-"+btoa(description.sdp);
}
export function parsePairCode(text,expected){
  const prefix=format+(expected==="offer"?"A":"B")+"-";
  const code=text.replace(/\s/g,"");
  if(!code.startsWith(prefix)||code.length>16384)throw Error("格式不符");
  const sdp=atob(code.slice(prefix.length));
  const lines=sdp.split(/\r?\n/);
  const streams=lines.filter(x=>x.startsWith("m="));
  if(lines[0]!=="v=0"||streams.length!==1||!/^m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel$/.test(streams[0])||
    !lines.some(x=>x.startsWith("a=fingerprint:"))||!lines.some(x=>x.startsWith("a=candidate:"))||
    lines.some(x=>x.startsWith("a=candidate:")&&!/ typ host(?: |$)/.test(x)))throw Error("无效联机码");
  return {type:expected,sdp};
}
async function gather(pc){
  if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);resolve();};
    const timer=setTimeout(done,4500);
    function check(){if(pc.iceGatheringState==="complete")done();}
    pc.addEventListener("icegatheringstatechange",check);check();
  });
  const local=pc.localDescription;
  if(!local?.sdp.includes("a=candidate:"))throw Error("无法建立局域网地址");
  return pairCode(local);
}
function channelLink(pc,channel,host){
  let ended=false;
  function end(){
    if(ended)return;
    ended=true;channel.close();pc.close();link.onEnd?.();
  }
  const link={
    send(type,data){
      if(ended||channel.readyState!=="open")return;
      if(type==="tick"&&channel.bufferedAmount>96000)return;
      try{channel.send(JSON.stringify({type,data}));}catch{end();}
    },
    close:end
  };
  channel.onmessage=e=>{
    if(ended||typeof e.data!=="string"||e.data.length>(host?480:48000))return;
    let payload;
    try{payload=JSON.parse(e.data);}catch{return;}
    if(payload&&typeof payload.type==="string")link.onMessage?.(payload.type,payload.data);
  };
  channel.onclose=end;channel.onerror=end;
  pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState))end();};
  return link;
}
export function pairDirect(seat,onConnect,onCancel){
  const host=seat!=null;
  if(!globalThis.RTCPeerConnection){onCancel("此浏览器不支持直连，请改用同机分屏");return;}
  const pane=document.createElement("dialog");
  pane.className="mx-direct";pane.setAttribute("aria-labelledby","mx-direct-label");
  pane.innerHTML=`<header><b id="mx-direct-label">${host?"邀请第"+(seat+1)+"路副将":"加入联军"}</b>
    <button type="button" data-pair="cancel">${host?"取消":"回营"}</button></header>
    <p>两台设备打开同一版游戏，连接同一局域网。仅与信任的队友交换联机码，其中包含本次连接的网络信息。</p>
    <section class="mx-direct-out" ${host?"":"hidden"}>
      <label for="mx-send-code">${host?"一　把邀请码给队友，对方在战役页点「加入」":"二　把回执交给主帅，然后留在这里等待"}</label>
      <textarea id="mx-send-code" readonly spellcheck="false" rows="2"></textarea>
      <button type="button" data-pair="copy" disabled>${host?"复制邀请码":"复制回执"}</button>
    </section>
    <section class="mx-direct-in">
      <label for="mx-receive-code">${host?"二　粘贴队友的回执，完成连接":"一　粘贴主帅的邀请码"}</label>
      <textarea id="mx-receive-code" maxlength="16384" rows="2" autocomplete="off" spellcheck="false" placeholder="${host?"粘贴回执":"粘贴邀请码"}"></textarea>
      <button type="button" data-pair="accept" ${host?"disabled":""}>${host?"确认连接":"生成回执"}</button>
    </section>
    <footer role="status">${host?"正在生成本次邀请码…":"副将只控制分配的路线。存档和奖励归主帅。"}</footer>`;
  document.body.append(pane);
  const query=k=>pane.querySelector(k),status=query("footer"),out=query("#mx-send-code"),input=query("#mx-receive-code");
  const accept=query('[data-pair="accept"]'),copy=query('[data-pair="copy"]');
  let pc,done=false,busy=false,waiting;
  const expiry=setTimeout(()=>cancel("联机码已失效，请重新邀请"),180000);
  function finish(){
    done=true;clearTimeout(expiry);clearTimeout(waiting);
    window.removeEventListener("pagehide",cancel);
    out.value="";input.value="";pane.close();pane.remove();
  }
  function cancel(reason){
    if(done)return;
    finish();pc?.close();onCancel(typeof reason==="string"?reason:"");
  }
  function listen(ch){
    if(done||ch.label!=="jiuzhou-battle"){ch.close();return;}
    ch.onopen=()=>{
      if(done)return;
      const link=channelLink(pc,ch,host);finish();onConnect(link);
    };
    ch.onerror=()=>cancel("连接失败，请重新邀请");
  }
  function display(code){
    if(done)return;
    out.value=code;query(".mx-direct-out").hidden=false;copy.disabled=false;
    status.textContent=host?"三分钟内完成配对。等待时战役停表。":"已生成回执，请保持页面打开。";
  }
  async function connect(){
    if(done||busy)return;
    let remote;
    try{remote=parsePairCode(input.value,host?"answer":"offer");}
    catch{status.textContent=host?"请粘贴本次邀请对应的完整回执。":"请粘贴完整邀请码，不能使用回执。";return;}
    busy=true;accept.disabled=true;status.textContent="正在配对…";
    try{
      await pc.setRemoteDescription(remote);
      if(done)return;
      if(!host){
        await pc.setLocalDescription(await pc.createAnswer());
        display(await gather(pc));query(".mx-direct-in").hidden=true;
      }else if(!done){
        status.textContent="正在连接副将…";
        waiting=setTimeout(()=>cancel("没有连通，请检查两端网络或使用分屏"),20000);
      }
    }catch{cancel("配对未完成，请重新邀请");}
  }
  pane.addEventListener("cancel",e=>{e.preventDefault();cancel();});
  query('[data-pair="cancel"]').onclick=()=>cancel();
  accept.onclick=connect;
  copy.onclick=async()=>{
    out.focus();out.select();
    try{await navigator.clipboard.writeText(out.value);status.textContent="已复制，请私下交给队友。";}
    catch{status.textContent="已选中，请用系统的复制功能。";}
  };
  pane.showModal();
  window.addEventListener("pagehide",cancel,{once:true});
  try{
    pc=new RTCPeerConnection({iceServers:[],iceCandidatePoolSize:0});
    pc.onconnectionstatechange=()=>{if(pc.connectionState==="failed")cancel("无法直连，建议尝试同机分屏");};
    if(host){
      listen(pc.createDataChannel("jiuzhou-battle"));
      pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>gather(pc)).then(value=>{
        if(done)return;
        display(value);accept.disabled=false;
      }).catch(()=>cancel("无法生成邀请码，请检查网络或改用分屏"));
    }else{pc.ondatachannel=e=>listen(e.channel);input.focus();}
  }catch{cancel("无法开启直连，请改用同机分屏");}
}
