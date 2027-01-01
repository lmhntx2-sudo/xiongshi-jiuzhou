import { newRealm, transact } from "./alliance.js";

// Each browser slot keeps a separate random pass outside exported saves.
// Public player IDs, chat, replays and room links never contain a pass.
function random(){
  return Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,"0")).join("");
}
// Preview seats share their own realm even when served on the same origin.
const worlds=new Map();
function worldDB(preview){
  const name=preview?"jiuzhou-preview-world-1":"jiuzhou-private-world-1";
  if(worlds.has(name))return worlds.get(name);
  const ready=new Promise((resolve,reject)=>{
    const r=indexedDB.open(name,1);
    r.onupgradeneeded=()=>r.result.createObjectStore("state");
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>{reject(Error("无法打开本机战区，请允许浏览器保存数据"));};
  });
  worlds.set(name,ready);
  ready.catch(()=>worlds.delete(name));
  return ready;
}
function local(db,token,cmd){
  // readwrite locks coordinate all player tabs. Persist before notifying
  // either player, including the final army step and all personal awards.
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("state","readwrite"),table=tx.objectStore("state");
    let out;
    const read=table.get("realm");
    read.onsuccess=()=>{
      try{
        const w=read.result||newRealm(random().slice(0,16));
        out=transact(w,token,cmd,Date.now());
        if(out.changed)table.put(w,"realm");
      }catch(e){tx.abort();reject(e);}
    };
    tx.oncomplete=()=>resolve(out);
    tx.onabort=()=>reject(Error("保存失败，请检查磁盘空间后重试"));
  });
}
export function connectAlliance(slot,save,persist,preview=false){
  const hosted=!!document.getElementById("jiuzhou-host");
  // The profile label is portable, the bearer pass is not. Starting a fresh
  // campaign in the same slot must never grant its predecessor's winnings.
  if(!/^[a-f0-9]{24}$/.test(save.allianceProfile||"")){
    save.allianceProfile=random().slice(0,24);
    persist();
  }
  const id="league1-"+slot+"-"+save.allianceProfile;
  let pass=localStorage.getItem(id);
  if(!pass||!/^[a-f0-9]{48}$/.test(pass)){pass=random();localStorage.setItem(id,pass);}
  async function send(cmd){
    if(!hosted)return local(await worldDB(preview),pass,cmd);
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      const res=await fetch("/alliance",{method:"POST",credentials:"omit",redirect:"error",signal:controller.signal,
        headers:{"Content-Type":"application/json","X-Jiuzhou":"1"},body:JSON.stringify({token:pass,cmd})});
      if(!res.ok)throw Error("无法连接战区，请检查主机");
      return await res.json();
    }finally{clearTimeout(timer);}
  }
  return {hosted,send};
}
// Monotonic per-commander receipts. Resolve a grant together with the local
// save write so duplicated polling, a replay or rejoining cannot pay twice.
export function collectGrants(s,data){
  if(!data?.me||!data.world)return null;
  const key=data.world+"-"+data.me.id;
  const valid=x=>x&&typeof x==="object"&&!Array.isArray(x);
  const ledger=valid(s.allianceLedger)?s.allianceLedger:{};
  const prior=valid(ledger[key])?ledger[key]:{},earned={};
  for(const name of ["silver","food","merit","tokens","soul"]){
    const total=data.me.bank[name]||0,old=prior[name]||0;
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(old)||old<0||total<=old)continue;
    earned[name]=total-old;s.res[name]=(s.res[name]||0)+earned[name];prior[name]=total;
  }
  if(!Object.keys(earned).length)return null;
  ledger[key]=prior;s.allianceLedger=ledger;return earned;
}
