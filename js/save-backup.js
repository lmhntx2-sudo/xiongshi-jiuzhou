// Plain campaign data, compatible with the previous copy / paste format.
// Browser preferences, player connection details and other saves stay local.
import { revive, dismissResult } from "./state.js?v=97f666ac0abd";
import { validTavern } from "./tavern.js?v=97f666ac0abd";
import { riverReady } from "./river.js?v=97f666ac0abd";
import { portOpen } from "./jiangling.js?v=97f666ac0abd";
import { summitReady, seals } from "./crown.js?v=97f666ac0abd";
import { NODES } from "./data.js?v=97f666ac0abd";

export const BACKUP_LIMIT=5*1024*1024;
export const slotName=v=>v.crownTrial?"问鼎独立试玩":v.portTrial?"江陵独立试玩":v.riverTrial?"赤壁独立试玩":v.commandTrial?"军团试炼":v.earlier?"辽东列侯旧档":v.trial?"汉中淮南试玩":v.preview?"平原开局试玩":"正式开局";

export function saveText(s){
  return JSON.stringify({...s,result:null});
}

export function backupSummary(s){
  const n=NODES.filter(node=>s.cleared[node.id]).length;
  const end=s.jiangling?.stars?.length;
  return s.lord+" · 府城 "+s.buildings.main+" 级 · "+s.generals.length+" 将 · "+n+" 关"+
    (seals(s).length?" · 问鼎 "+seals(s).length+" 将":end?" · 江陵 "+end+" 阵":portOpen(s)?" · 赤壁已胜":"");
}

export function readBackup(text,view={}){
  if(typeof text!=="string"||!text.trim())throw Error("请选择存档文件或粘贴存档全文");
  if(text.length>BACKUP_LIMIT)throw Error("存档过大，请选择 5 MB 以内的存档");
  let s;
  try{
    const raw=JSON.parse(text.trim());
    if(raw.tavern!=null&&!validTavern(raw.tavern))throw Error();
    if(raw.daily?.tasks!=null&&(!Array.isArray(raw.daily.tasks)||raw.daily.tasks.some(t=>!t||typeof t.id!=="string"||
       !Number.isSafeInteger(t.stars)||t.stars<1||t.stars>5||!Number.isSafeInteger(t.need)||t.need<=0)))throw Error();
    s=revive(raw);
    dismissResult(s);
  }catch{
    throw Error("存档不完整或版本不兼容，原进度未变");
  }
  if(view.crownTrial&&!summitReady(s))throw Error("问鼎试玩需要守住江陵并接管 60 级府城。");
  if(view.portTrial&&!portOpen(s))throw Error("江陵试玩需要赤壁通关存档。可从平原开局载入旧档。");
  if(view.riverTrial&&!riverReady(s))throw Error("赤壁试玩需要平定汉中与淮南。可从平原开局载入旧档。");
  return s;
}

export function exportFile(s){
  const file=new Blob([saveText(s)],{type:"application/json"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download="Jiuzhou-Lv"+s.buildings.main+"-"+new Date().toISOString().replace(/[^0-9]/g,"").slice(0,14)+".json";
  link.hidden=true;document.body.append(link);
  try{link.click();}
  finally{link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);}
}
