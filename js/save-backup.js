// Plain campaign data, compatible with the previous copy / paste format.
// Browser preferences, player connection details and other saves stay local.
import { revive, dismissResult } from "./state.js";
import { validTavern } from "./tavern.js";
import { riverReady } from "./river.js";
import { portOpen } from "./jiangling.js";
import { summitReady, seals } from "./crown.js";
import { NODES } from "./data.js";

export const BACKUP_LIMIT=5*1024*1024;
export const slotName=v=>v.crownTrial?"问鼎独立试玩":v.portTrial?"江陵独立试玩":v.riverTrial?"赤壁独立试玩":v.commandTrial?"军团试炼":v.earlier?"辽东列侯旧档":v.trial?"汉中淮南试玩":v.preview?"平原开局试玩":"正式开局";

function previewSlot(v){
  return !!(v.preview||v.trial||v.earlier||v.commandTrial||v.riverTrial||v.portTrial||v.crownTrial);
}

// Preserve unmarked v2 player saves. A preview can import a player save,
// but exporting it again must never strip the preview origin.
export function saveText(s,view={}){
  return JSON.stringify({...s,result:null,...(previewSlot(view)?{previewOnly:true}:{})});
}

export function backupSummary(s){
  const n=NODES.filter(node=>s.cleared[node.id]).length;
  const end=s.jiangling?.stars?.length;
  return s.lord+" · 府城 "+s.buildings.main+" 级 · "+s.generals.length+" 将 · "+n+" 关"+
    (seals(s).length?" · 问鼎 "+seals(s).length+" 将":end?" · 江陵 "+end+" 阵":portOpen(s)?" · 赤壁已胜":"");
}

const changedLineups=new WeakSet();
export function lineupNotice(s){
  return changedLineups.has(s)?"阵型规则已更新，部分武将已离开出阵位，仍在名册中。请检查布阵。":"";
}

export function readBackup(text,view={}){
  if(typeof text!=="string"||!text.trim())throw Error("请选择存档文件或粘贴存档全文");
  if(text.length>BACKUP_LIMIT)throw Error("存档过大，请选择 5 MB 以内的存档");
  let raw;
  try{raw=JSON.parse(text.trim());}
  catch{throw Error("存档不完整或版本不兼容，原进度未变");}
  const s=restoreSave(raw,view);
  if(view.crownTrial&&!summitReady(s))throw Error("问鼎试玩需要守住江陵并接管 60 级府城。");
  if(view.portTrial&&!portOpen(s))throw Error("江陵试玩需要赤壁通关存档。可从平原开局载入旧档。");
  if(view.riverTrial&&!riverReady(s))throw Error("赤壁试玩需要平定汉中与淮南。可从平原开局载入旧档。");
  return s;
}

// Local reads use the same validation without imposing the file size cap.
export function restoreSave(raw,view={}){
  if(!previewSlot(view)&&(raw?.previewOnly||raw?.tavern?.offset>0))
    throw Error("试玩存档仅可在试玩版载入，正式进度未变");
  try{
    if(raw.tavern!=null&&!validTavern(raw.tavern))throw Error();
    if(raw.daily?.tasks!=null&&(!Array.isArray(raw.daily.tasks)||raw.daily.tasks.some(t=>!t||typeof t.id!=="string"||
       !Number.isSafeInteger(t.stars)||t.stars<1||t.stars>5||!Number.isSafeInteger(t.need)||t.need<=0)))throw Error();
    const size=Object.keys(raw.formation.slots).length;
    const s=revive(raw);
    if(Object.keys(s.formation.slots).length<size)changedLineups.add(s);
    if(s.result)dismissResult(s);
    return s;
  }catch{
    throw Error("存档不完整或版本不兼容，原进度未变");
  }
}

export function exportFile(s,view={}){
  const file=new Blob([saveText(s,view)],{type:"application/json"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download="Jiuzhou-Lv"+s.buildings.main+"-"+new Date().toISOString().replace(/[^0-9]/g,"").slice(0,14)+".json";
  link.hidden=true;document.body.append(link);
  try{link.click();}
  finally{link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
}
