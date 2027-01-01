import { DEFENSE, ORDERS, defended, portAvailable, portOpen } from "./jiangling.js";
import { initialPort } from "./jiangling-ui.js";
import { DUELS, summitReady, reinforcements, seals } from "./crown.js";
import { following, summitState } from "./crown-ui.js";
import { acceptWorks, holdJiangling, rebirthPreview, lessonQuote, teachOfficer } from "./state.js";
import { equipBest, keepPlan, usePlan, trainLine } from "./muster.js";
import { FACTIONS, NODES, ITEM, NATIONS, REGIONS, GENERAL } from "./data.js";
import { CD_CLEAR_PER_GOLD, REAL_MS_PER_GAME_MIN } from "./formulas.js";
import { protectArt, keepRecoveredArt, quickArt, prepareTitle, prepareField } from "./artwork.js";
import { setSound, soundOn } from "./battle-sound.js";
import { startBattle } from "./motion.js";
import { drill, tryOfficer } from "./drill.js";
import { browseOfficers, stepOfficer } from "./officers.js";
import { signature } from "./signatures.js";
import { openTavern, markCampaign, WARDROBE, tavernDayChanged } from "./tavern.js";
import { newInn, innAction } from "./inn-ui.js";
import { playArrival } from "./arrival.js";
import { saveSlots } from "./save-slots.js";
import { BACKUP_LIMIT, slotName, saveText, readBackup, restoreSave, lineupNotice, backupSummary, exportFile } from "./save-backup.js";
import { wearHonor } from "./achievements.js";
import { commandState, commandChoice } from "./command.js";
import { openLeague } from "./alliance-controller.js";
import { commandSample } from "./legion.js";
import { riverReady, setSail, riverOrder, riverRest } from "./river.js";
import { RIVER_SITES, RIVER_MODES } from "./river-chart.js";
import { marchControls, marchAction, guestOrder, stepMarch, changeClock, saveMarchClock } from "./march-control.js";
import { inCouncil } from "./march-tactics.js";
import { deputy, directGuest, makeParty, joinParty } from "./march-party.js";
import { pairDirect } from "./march-peer.js";
import { orderTeam } from "./march.js";
import { marchPrice } from "./march-maps.js";
import { render, renderModal, applyPlayback, patch, readField, fitMapPan, rememberMapPan } from "./ui.js";
import {
  abandonMine, adoptPositions, arm, attackLord, boostMagic, buy, buyMall, campaignFight, cancelJob, chooseNation,
  challengeBanner, claimDaily, claimFaction, claimMain, claimSalary, claimSecretary, clearCooldown, conquerFarm, conquerMine, corpsWar, createGame,
  cultivate, delegate, hunt, inspireCorps, nationWar, postChat, setTruce, upgradeBadge,
  describeEnhance, describeForm, describeTech, describeTrade, dismissResult, dropFarm, enchantItem, enhanceItem, enqueueBuild, enqueueForm, enqueueTech,
  equip, foundCorps, harvestCorps, investCity, levy, openTrainer, pickForm, place, raiseCorps,
  raiseCorpsTech, rebirth, refillTroops, releaseVassal, relocate, resolveLevy, revive,
  recruitGeneral, rush, sell, sendCaravan, startWeave, stopTrain, subdueVassal, takePlot, tick, recoverCamp, tradeFood,
  train, supplyArmy, campaignGate, factionDone, currentQuest, unequip, upgradeSecretary, volunteers,
} from "./state.js";

// The self-contained review build supplies one post-列侯 save. Both new
// campaigns share that army. A fresh game and the live save are independent.
const sample = document.getElementById("campaign-sample")?.textContent;
const KEY = sample ? "xiongshi-jiuzhou-coop-preview-v1" : "xiongshi-jiuzhou-v2";
const TRIAL_KEY = KEY + "-south-v1";
const RIVER_KEY = KEY + "-redcliffs-v1";
const PORT_KEY = KEY + "-jiangling-v1";
const CROWN_KEY = KEY + "-crown-v1";
const crownSample=document.getElementById("crown-sample")?.textContent;
const portSample=document.getElementById("port-sample")?.textContent;
const riverSample = document.getElementById("river-sample")?.textContent;
const instance=sample?Number(/^#league([23])$/.exec(location.hash)?.[1]||1):1;
const COMMAND_KEY = KEY + "-muster-v1"+(instance===1?"":"-seat"+instance);
let league=null;
const EARLIER_KEY = KEY + "-campaign";
const app = document.querySelector("#app");
protectArt(app);
let resetNotice = "";
const slots = saveSlots(()=>window.localStorage);

// Only a local slot can accrue time away. Embedded checkpoints and imported
// JSON never receive offline credit merely for carrying an old timestamp.
const pendingCamp=new WeakMap();
function loadSlot(key) {
  try {
    const raw = slots.read(key);
    if (raw===null) return null;
    const data=JSON.parse(raw);
    const stamp={at:data?.lastReal,bank:data?.bank};
    const saved=restoreSave(data,{preview:!!sample});
    pendingCamp.set(saved,stamp);
    return saved;
  } catch {
    slots.protect(key);
    resetNotice="无法读取存档。已保护原档，新进度仅本次有效，请及时导出。";
    return null;
  }
}

let state = deputy?null:loadSlot(KEY);

const WATCH_KEY="jiuzhou-watch-v1";
function watchPreferences() {
  try {
    const opts=JSON.parse(localStorage.getItem(WATCH_KEY)||"{}");
    return {speed:[1,2,3].includes(opts.speed)?opts.speed:1,names:opts.names===true};
  } catch{return {speed:1,names:false};}
}
// Only the title needs the progress of these independent saves. Re-read
// the chosen slot when entering it, including changes from another window.
function lateProgress(){
  return {
    portCount:portSample&&!deputy?loadSlot(PORT_KEY)?.jiangling?.stars?.length||0:0,
    crownCount:crownSample&&!deputy?loadSlot(CROWN_KEY)?.crown?.marks?.length||0:0
  };
}
const view = {
  ...watchPreferences(),...lateProgress(),
  mode: "title",
  screen: "city",
  modal: null,
  gid: null,
  tab: "train",
  faction: "huangjin",
  pick: "zhaolin",
  placeGid: null,
  item: null,
  play: null,
  toast: "",
  toastAct: "",
  confirm: null,
  highlightArm: false,
  lordName: "长风",
  preview: Boolean(sample),
  trialSave: sample&&!deputy ? loadSlot(TRIAL_KEY) : null,
  riverSave: riverSample&&!deputy ? loadSlot(RIVER_KEY) : null,
  riverPreview: Boolean(riverSample),
  portPreview:Boolean(portSample),crownPreview:Boolean(crownSample),
  earlierSave: sample&&!deputy ? loadSlot(EARLIER_KEY) : null,
  resetNotice,
};

let seenAbs = state?.abs ?? 0;

function activeSlot() {
  return view.crownTrial ? CROWN_KEY : view.portTrial ? PORT_KEY : view.riverTrial ? RIVER_KEY : view.commandTrial ? COMMAND_KEY : view.earlier ? EARLIER_KEY : view.trial ? TRIAL_KEY : KEY;
}

function persist() {
  if (!state || deputy) return;
  saveMarchClock(state,view.cmd?.field);
  const key = activeSlot();
  const raw = saveText(state,view);
  checkpoint = state.abs;
  const status=slots.write(key,raw);
  if (status==="changed") resumeElsewhere();
  if (status==="memory"){
    view.resetNotice = "进度仅本次有效，请在关闭前导出存档或重试保存。";
    if(!view.temporary)say(view.resetNotice);
    view.temporary=true;
  }
  return status;
}

function resumeElsewhere() {
  view.album=null;
  view.resetNotice="另一窗口已更新存档，请从最新进度继续。";
  title();
}

function preferredFront(s) {
  const cleared = id => factionDone(s,id);
  const prior = FACTIONS.find(f=>f.id === s.lastFront);
  if (prior && !cleared(prior.id) && !campaignGate(s,prior.id)) return prior.id;
  if (!cleared("huangjin")) return "huangjin";
  if (!cleared("dongzhuo") || !s.nation) return "dongzhuo";
  return FACTIONS.find(f=>f.needNation && !cleared(f.id) && !campaignGate(s,f.id))?.id || prior?.id || "gongsun";
}

function closeSheet() {
  if(view.modal?.fromPort&&portAvailable(state)){
    if(view.port?.crown){
      const c=view.port.crown;
      view.port.crown=summitState(state,c.i,c.guest);
    }
    view.screen="port";view.modal=view.returnNode=null;return;
  }
  if (view.returnNode && view.screen === "campaign") open("node",view.returnNode);
  else view.modal = null;
  view.returnNode = null;
  view.highlightArm = false;
}

function enter(save, front, earlier = false, atCity = false, muster = false, riverTrial = false, portTrial = false, crownTrial = false) {
  view.crownTrial=crownTrial;
  view.portTrial=portTrial;
  view.port=null;
  view.riverTrial=riverTrial;
  view.river=null;
  view.commandTrial=muster;
  view.cmd=null;
  state = save;
  const away=pendingCamp.get(save);
  pendingCamp.delete(save);
  const summary=away&&recoverCamp(save,away.at,Date.now(),away.bank);
  openTavern(state);
  view.inn=null;
  view.earlier = earlier;
  view.trial = Boolean(front);
  view.resetNotice = "";
  view.temporary=false;
  view.mode = "play";
  view.creating = false;
  view.screen = front && !atCity ? "campaign" : "city";
  view.quietCity = false;
  view.overview = false;
  view.faction = front || preferredFront(state);
  view.worldTab = "atlas";
  view.returnNode = null;
  view.gid = state.mainGeneral;
  view.tab = "train";
  view.tools = view.hideAdvisor = view.highlightArm = false;
  view.modal = view.play = view.confirm = view.item = view.placeGid = null;
  if (state.pending) open("levy");
  else if(muster){ view.screen="command";view.cmd=commandState(state,location.hash==="#raid"?"raid":"march"); }
  state.lastReal = Date.now();
  seenAbs = state.abs;
  const status=persist();
  if(view.mode!=="play")return status;
  const notice=status==="memory"?view.resetNotice:lineupNotice(save);
  say(notice||summary?.text||"",summary&&!notice?"open-news":"");
  draw();
  return status;
}

function title() {
  league?.stop();league=null;
  party?.end();
  view.commandTrial=view.riverTrial=view.portTrial=view.crownTrial=false;
  view.port=null;
  view.river=null;
  if(["#crown","#jiangling","#river","#command","#march","#raid","#league","#league1","#tavern"].includes(location.hash))
    history.replaceState(null,"",location.pathname+location.search);
  view.cmd=null;
  view.screen="city";
  view.inn=null;
  if (view.practice) {
    view.practice = view.beforeExercise = null;
    view.screen = "city";
    if (location.hash === "#battle") history.replaceState(null,"",location.pathname+location.search);
  }
  state = loadSlot(KEY);
  view.mode = "title";
  view.trial = view.earlier = view.creating = view.turned = false;
  view.modal = view.play = view.confirm = null;
  view.trialSave = sample ? loadSlot(TRIAL_KEY) : null;
  view.riverSave = riverSample ? loadSlot(RIVER_KEY) : null;
  view.earlierSave = sample ? loadSlot(EARLIER_KEY) : null;
  Object.assign(view,lateProgress());
  if(slots.temporary(KEY)&&!state)view.resetNotice=resetNotice;
  say("");
  draw();
}

const resolveArt = quickArt(document.getElementById("campaign-symbols"),document.getElementById("campaign-faces"));
const template = document.createElement("template");
let screenKey = "", panelKey = "", director = null;
const tickingPanels = new Set(["fields","field","calendar","node","build","buildings","barracks","drill","tech","market","enhance","corps","shop","quest"]);
let checkpoint = 0;

function panEdges(map) {
  const reach = map.scrollWidth-map.clientWidth;
  app.dataset.edge = reach<2 ? "both" : map.scrollLeft<=1 ? "left" : map.scrollLeft>=reach-1 ? "right" : "neither";
}

function fitCanvas() {
  const board = app.querySelector(".board");
  if (!board) return;
  if(view.inn){app.dataset.layout="inn";board.style.transform="none";return;}
  if(board.classList.contains("wc")){app.dataset.layout="war";board.style.transform="none";return;}
  const w=app.clientWidth, h=app.clientHeight;
  const narrow=w<=h && w<=920;
  const layout = !narrow ? "wide" : ((view.mode!=="play" && !view.practice) || view.album) ? "cover" : view.turned ? "turned" : "pocket";
  app.dataset.layout=layout;
  const turn=document.getElementById("turn");
  if (turn) turn.textContent=layout==="turned"?"恢复竖屏":"旋转画面";
  if (layout==="pocket" || layout==="cover") {
    app.style.setProperty("--fit",String(w/1000));
    let field = w*.6;
    const isCity = view.screen === "city";
    if (layout === "pocket" && (isCity || view.screen === "campaign")) {
      const artHeight = isCity ? 488 : 425;
      const full = w/1000;
      const zoom = view.overview ? full : Math.max(full, Math.min(1, Math.max(.60, Math.min(w*1.04, h*.405)/artHeight)));
      field = Math.floor(artHeight * zoom) + (isCity ? 60 : 44) + 64;
      app.style.setProperty("--zoom",String(zoom));
      app.style.setProperty("--pan-width",`${1000*zoom}px`);
      const map = board.querySelector(".iso-fit");
      const current = map.querySelector(".campbtn.current") || map.querySelector(".campbtn");
      const center = current ? parseInt(current.style.left,10) : 500;
      fitMapPan(map, center * zoom - w/2);
      panEdges(map);
    } else if (layout === "pocket" && (view.screen === "world" || view.screen === "farm")) {
      field = Math.max(324, Math.min(w*1.35,h*.63));
    } else if (layout === "pocket" && view.screen === "battle") {
      field = Math.max(245, Math.min(w*.91, h*.46, 530));
    }
    app.style.setProperty("--field",`${field}px`);
    board.style.transform="none";
    director?.layout?.();
    return;
  }
  if (layout==="turned") {
    const s=Math.min((h-48)/1000,w/600);
    board.style.transform=`translate(-50%,-50%) rotate(90deg) scale(${s})`;
    director?.layout?.();
    return;
  }
  const s = Math.min(w / 1000, h / 600);
  board.style.transform = `translate(-50%, -50%) scale(${s})`;
  director?.layout?.();
}

// Compare an inert template to the mounted panel. Keep scroll, focus,
// editing and in-flight taps on unchanged nodes.
function updateNode(current, next) {
  if (current.nodeType !== next.nodeType || current.nodeName !== next.nodeName) {
    current.replaceWith(next);
    return;
  }
  if (current.nodeType !== 1) {
    if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
    return;
  }
  if (current.isEqualNode(next)) return;
  if (current.tagName === "IMG") {
    if (keepRecoveredArt(current,next)) return;
    // Browsers can keep the last decoded face when src mutates. For a new
    // officer start with their own miniature, never the previous portrait.
    if (next.hasAttribute("data-crest") && current.getAttribute("src") !== next.getAttribute("src")) {
      current.replaceWith(next);
      return;
    }
  }
  if (current.dataset.act !== next.dataset.act || current.dataset.arg !== next.dataset.arg ||
      current.getAttribute("name") !== next.getAttribute("name")) {
    current.replaceWith(next);
    return;
  }
  for (const attr of [...current.attributes]) {
    if (attr.name === "style" && current.classList.contains("board")) continue;
    if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name);
  }
  for (const attr of next.attributes) {
    if (current.getAttribute(attr.name) !== attr.value) current.setAttribute(attr.name,attr.value);
  }
  if (current.matches("input,textarea")) return;
  const incoming = [...next.childNodes];
  let child = current.firstChild;
  for (const node of incoming) {
    if (!child) { current.append(node); continue; }
    const after = child.nextSibling;
    updateNode(child,node);
    child = after;
  }
  while (child) {
    const after = child.nextSibling;
    child.remove();
    child = after;
  }
}

// Rehearsals suspend the current screen without serialising a guest officer.
// A stage exercise takes its defenders from the open campaign, never its rewards.
function rehearsal(id="",showLook) {
  if (!view.practice) {
    view.beforeExercise={
      inn:view.inn,mode:view.mode,screen:view.screen,creating:view.creating,modal:view.modal,
      play:view.play,turned:view.turned,album:view.album&&{...view.album},
    };
  }
  const book=view.beforeExercise.album;
  const scene=id ? tryOfficer(id,book?.training?"":book?.node) : drill();
  if(!scene)return;
  const inn=view.beforeExercise.inn;
  if(inn){
    scene.backToInn=true;
    scene.lookAvailable=!!WARDROBE[id];
    const want=showLook ?? (inn.tab==="silk"?!inn.base:inn.tab==="moon"||inn.tab==="tasks"||state.tavern.equipped.includes(id));
    scene.looks=scene.lookAvailable&&want?[id]:[];
    view.inn=null;
  }else if(view.beforeExercise.mode==="play")scene.looks=state?.tavern?.equipped||[];
  director?.dispose();
  director=null;
  // Remount when switching from one live battlefield to another. Unit DOM,
  // the replay clock, floating numbers and painted layers belong to one fight.
  screenKey="";
  view.practice=scene;
  view.mode="practice";
  view.creating=false;
  view.album=view.modal=null;
  view.screen="battle";
  view.play={i:0,paused:false,speed:view.speed||1,names:!!view.names,done:false};
  draw();
}
function chooseAgain() {
  const previous=view.beforeExercise;
  if(!previous)return;
  Object.assign(view,previous);
  view.practice=view.beforeExercise=null;
  if(!view.inn&&!view.album)view.album={arena:true,group:"choice",page:0,search:"",current:"pw_wei_60"};
  if(view.mode==="play") {
    if(slots.changed(activeSlot()))return resumeElsewhere();
    // Visiting the rehearsal cannot run down training or issue a campaign order.
    if(state)state.lastReal=Date.now();
  }
  draw();
}
function openAlbum(arena=false,node="",current="") {
  view.album={group:"choice",page:0,search:"",arena,node,current};
  draw();
}
function changeChampion(delta) {
  const before=view.beforeExercise;
  if(!before?.album || !view.practice?.champion)return;
  before.album=stepOfficer(before.album,view.practice.champion,delta);
  rehearsal(before.album.current);
}

function playbackAction(name) {
  if (name === "sound") {
    setSound(!soundOn());
    director?.sync();
  } else if (name === "skip") finishBattle();
  else if(name==="step" && view.play.paused) {
    view.play.stepStart=view.play.i;
    view.play.paused=false;
    director?.sync();
  } else if (name === "names" || name === "pause" || name === "speed") {
    if (name === "pause") {
      view.play.paused = !view.play.paused;
      delete view.play.stepStart;
    } else {
      if(name==="names")view.names=view.play.names=!view.play.names;
      else view.speed=view.play.speed=(view.play.speed%3)+1;
      try{localStorage.setItem(WATCH_KEY,JSON.stringify({speed:view.speed,names:view.names}));}catch{}
    }
    director?.sync();
  }
}

function finishBattle() {
  const replay = (view.practice || state)?.result;
  if (!view.play || !replay) return;
  director?.dispose();
  director = null;
  view.play.i = replay.events.length;
  view.play.done = true;
  draw();
}

function beginBattle() {
  markCampaign(state);
  view.back = view.screen;
  view.modal = null;
  view.returnNode = null;
  view.screen = "battle";
  view.play = { i:0, paused:false, speed:view.speed || 1, names:!!view.names, done:false };
}

let stopArrival;
function draw() {
  if(view.screen==="command"&&view.cmd?.tab==="march"&&!view.cmd.field)view.cmd.field=marchControls(state);
  if(party?.active()){
    const c=view.cmd?.field;
    if(c&&state?.operation)party.sync(state,c,onMap());
    else party.end();
  }
  const key = [view.mode,view.inn?.tab,view.inn?.serial,view.inn?.dialog,view.creating,!!view.album,view.screen,view.screen==="command"?view.cmd?.tab:"",view.faction,view.worldTab,view.play?.done].join("/");
  const panel = [view.modal?.name,view.modal?.id,view.tab,view.archive,!!view.modal?.plans,!!view.modal?.choosing,view.modal?.crewPage].join("/");
  const scene = view.practice || state;
  const online=league&&view.screen!=="battle";
  const markup = resolveArt(online?league.html():render(scene,view));
  const drawKey=online?league.key():key;
  if (drawKey !== screenKey || !app.firstElementChild) {
    stopArrival?.();
    stopArrival=null;
    director?.dispose();
    director = null;
    app.innerHTML = markup;
    screenKey = drawKey;
    fitCanvas();
    if(view.inn?.show){
      const scene=app.querySelector(".ji-scene");
      stopArrival=playArrival(scene,view.inn.show,()=>{
        if(scene.isConnected)act("inn-next");
      });
    }
  } else {
    template.innerHTML = markup;
    updateNode(app.firstElementChild,template.content.firstElementChild);
  }
  if (panelKey !== panel) {
    if (view.modal?.name === "node") prepareField(state,view.modal.id,resolveArt);
    const box = app.querySelector(".board > .veil .body");
    if (box) box.scrollTop = 0;
    panelKey = panel;
  }
  if (view.screen === "battle" && view.play && scene?.result && !director) {
    const record = view.play.done ? { ...applyPlayback(scene.result,view.play.i), events:[] } : scene.result;
    director = startBattle(app.querySelector(".battlefield"), record, view.play, finishBattle, app.querySelector(".pocket"));
  }
}

function refreshPanel() {
  if (!tickingPanels.has(view.modal?.name) || view.confirm) return;
  const openSheet = app.querySelector(".board > .veil");
  if (openSheet) {
    template.innerHTML = resolveArt(renderModal(state,view));
    if (template.content.firstElementChild) updateNode(openSheet,template.content.firstElementChild);
  }
}

let toastTimer;
function say(text, act = "") {
  clearTimeout(toastTimer);
  view.toast = text || "";
  view.toastAct = text && act ? act : "";
  if (view.toast) toastTimer = setTimeout(()=>{
    view.toast = view.toastAct = "";
    app.querySelector(".board > .toast")?.remove();
  }, act ? 5500 : 2700);
}

function confirmation(name,arg,arg2) {
  if(name==="save-retry"&&view.temporary){
    return {title:"保存本次临时进度？",detail:"将用本次进度更新当前存档。无法解析的原档会先另存一份。若其他窗口已更新存档，本次不会覆盖。"};
  }
  if (name==="nation") {
    const country = NATIONS.find(n=>n.id===arg);
    if (country) return {title:`投效${country.name}国`,detail:"选定国家后不能更改，迁城时将放弃旧城的矿与客田。"};
  }
  if(name==="lesson"){
    const lesson=lessonQuote(state,arg);
    if(lesson)return {title:lesson.title,detail:lesson.detail};
  }
  if(name==="rebirth"){
    const a=rebirthPreview(state,arg);
    if(a?.ready)return {title:"确认武将转生",detail:"武将等级回到 1 级，经验归零，当前训练结束。获得 "+a.star+" 将星，保留装备并提升带兵量。"};
  }
  if (name==="move") {
    const i = REGIONS.findIndex(r=>r.id===arg);
    if (i>=0) return {title:`迁往${REGIONS[i].name}`,detail:`需 ${800*(i+1)} 银。迁城将放弃旧城的矿与客田。${arg==="jiangling"?"府城超过 30 级后无法迁回旧城。":""}`};
  }
  if (name==="sell" && state.items[arg]) {
    const item = state.items[arg];
    const tpl = ITEM[item.tpl];
    const price = Math.floor(tpl.price*.45*(1+item.enhance*.05));
    return {title:`出售${tpl.name}`,detail:`可得 ${price} 银。售出后无法取回这件装备。`};
  }
  if (name==="train" && arg2==="long") return {title:"长时间训练",detail:"花费 5 金，训练 24 分钟。中止不会退还金币。"};
  if (name==="do-force" && !state.pending) return {title:"强征",detail:"花费 2 金，民忠降低 5 点。"};
  return null;
}

function open(name, id) {
  view.modal = { name, id: id || null };
}

function goToTask() {
  const q = currentQuest(state)?.id;
  view.modal = view.returnNode = null;
  if (!q || state.quest.ready) return open("quest");
  if (q === "hq" || q === "levy3" || (q === "drill" && state.buildings.main < 3)) {
    return state.pending ? open("levy") : open("build","main");
  }
  if (q === "buy") { view.shopId = "weapon_white"; return open("shop"); }
  if (["eq","tr","drill"].includes(q) || (q==="recruit" && state.offers?.zhangliang)) {
    view.gid = state.mainGeneral;
    view.tab = q==="eq" ? "equip" : q==="recruit" ? "recruit" : "train";
    return open("drill");
  }
  if ((q==="jingxiang" && factionDone(state,"huangjin")) || (q==="nation" && factionDone(state,"dongzhuo"))) {
    view.screen = "world";
    view.worldTab = q==="nation" ? "war" : "region";
    return;
  }
  const routes = ["gongsun","oneFront","bothFronts"].includes(q) ? ["gongsun","xiaoshi"]
    : ["advanceSouth","capturePass","takeCapital","uniteSouth"].includes(q) ? ["hanzhong","huainan"]
    : q==="nation" ? ["dongzhuo"] : ["huangjin"];
  const available = routes.filter(id=>!factionDone(state,id));
  view.faction = available.includes(view.faction) ? view.faction : available[0] || routes[0];
  view.screen = "campaign";
}

function onMap(){
  return view.mode==="play"&&view.screen==="command"&&view.cmd?.tab==="march"&&!!view.cmd.field;
}
let wingClient;
function joinWing(i){
  const c=view.cmd?.field;
  if(!c||!state?.operation?.teams[i])return;
  c.members=[...new Set([...c.members,i])];
  if(c.focus===i){c.focus=c.seat;c.pick=null;}
  if(c.waiting)changeClock(c);
  say("第 "+(i+1)+" 路副将已就位");
  draw();
}
function receiveWing(i,cmd,target){
  if(!onMap()||slots.changed(activeSlot()))return {error:"主帅未在战场"};
  const out=guestOrder(state,view.cmd.field,i,cmd,target);
  if(out.save)persist();
  draw();
  return out;
}
function quitWing(i){
  const c=view.cmd?.field;
  if(!c)return;
  c.members=c.members.filter(n=>n!==i);
  const a=state?.operation;
  if(a?.status==="active"&&a.teams[i]){
    orderTeam(a,i,"auto");
    // A paused table has no advancing frame to refresh the host controls.
    // Schedule outside the ongoing party sync to avoid nested renders.
    queueMicrotask(()=>{
      if(state?.operation!==a||view.cmd?.field!==c||!onMap())return;
      if(!slots.changed(activeSlot()))persist();
      say("第 "+(i+1)+" 路已交由副将托管");draw();
    });
  }
}
const party=deputy?null:makeParty(joinWing,receiveWing,quitWing);
function changeSeat(fragment){
  location.hash=fragment;location.reload();
}
function inviteDirect(i){
  const c=view.cmd.field,a=state.operation;
  if(!a||a.status!=="active"||c.dialog!=="join"||!a.teams[i]||i===a.seat||c.members.includes(i))return;
  const paused=c.paused;
  changeClock(c,true);draw();
  pairDirect(i,link=>{
    if(!onMap()||state.operation!==a||view.cmd.field!==c||slots.changed(activeSlot())){link.close();return;}
    c.dialog="";c.waiting=false;c.regroup=false;
    if(!party.attach(i,link))say("该路已有副将");
    else say("联机成功，主帅点击继续行军");
    persist();draw();
  },reason=>{
    if(!onMap()||state.operation!==a||view.cmd.field!==c)return;
    changeClock(c,paused);if(reason)say(reason);draw();
  });
}
function openWing(){
  app.innerHTML='<div class="mx-away">正在连接主帅…</div>';
  wingClient=joinParty(({army,seat,paused,speed,others})=>{
    state={operation:army};
    if(!view.cmd){
      view.mode="play";view.screen="command";view.cmd={tab:"march",field:marchControls(state)};
      Object.assign(view.cmd.field,{guest:seat,focus:seat});
    }
    Object.assign(view.cmd.field,{paused,speed,members:others});
    draw();
  },message=>{say(message);draw();},reason=>{
    view.mode="title";view.cmd=null;
    app.innerHTML='<div class="mx-away">联军已解散　<button data-act="mx-disconnect">关闭窗口</button></div>';
    if(directGuest){
      if(!reason){changeSeat("march");return;}
      const panel=app.querySelector(".mx-away");
      panel.firstChild.textContent=reason+"　";
      panel.querySelector("button").textContent="回营";
    }
  });
}
function handleMarch(name,arg,arg2){
  if(directGuest&&name==="mx-disconnect"&&!view.cmd){changeSeat("march");return;}
  if(deputy&&name==="mx-disconnect"){wingClient.close();return;}
  if(!onMap())return;
  if(!deputy&&slots.changed(activeSlot()))return resumeElsewhere();
  if(!deputy&&name==="mx-enter-link"&&!state.operation){persist();changeSeat("ally");return;}
  if(!deputy&&name==="mx-connect"){inviteDirect(+arg);return;}
  const c=view.cmd.field;
  const out=marchAction(state,c,name,arg,arg2);
  if(out.exit)party?.end();
  if(out.invite!=null)out.text=party?.invite(out.invite);
  if(out.drop!=null)party?.drop(out.drop);
  if(out.order){c.pick=null;wingClient.order(out.order);}
  if(out.error||out.text)say(out.error||out.text);
  if(out.save)persist();
  if(out.replay!=null){
    state.result={...state.reports[out.replay].snapshot,replay:true,sourceIndex:out.replay,fromMap:true};
    beginBattle();
  }
  draw();
  if(name==="mx-zoom"||name==="mx-army"||name==="mx-map"){
    const box=app.querySelector(".mx-pan");
    const who=app.querySelector(".mx-column.selected");
    if(box&&who){
      box.scrollLeft=Math.max(0,who.offsetLeft-box.clientWidth/2);
      box.scrollTop=Math.max(0,who.offsetTop-box.clientHeight/2);
    }
  }
  if(c.dialog)app.querySelector(".mx-dialog")?.focus({preventScroll:true});
}
function enterLeague(){
  if(!state||deputy||view.mode!=="play"||state.result||state.pending||view.practice)return;
  if(state.operation?.status==="active"||state.raid?.status==="active"){
    say("请先结束当前战役或军团副本");draw();return;
  }
  const slot=activeSlot();
  const current=()=>{
    if(slots.changed(slot)){resumeElsewhere();return false;}
    return activeSlot()===slot;
  };
  if(!current())return;
  const resumeTab=view.cmd?.tab||"march";
  view.screen="command";view.modal=view.returnNode=null;
  view.cmd=commandState(state,resumeTab);
  say("");
  league=openLeague(state,slot,{
    instance,preview:!!sample,draw,persist,current,
    replay(snap){state.result={...snap,replay:true,leagueReplay:true};beginBattle();},
    close(where){
      league.stop();league=null;
      view.cmd=commandState(state,where==="array"?"array":resumeTab);
      if(location.hash==="#league")history.replaceState(null,"",location.pathname+location.search+"#command");
      state.lastReal=Date.now();persist();draw();
    }
  });
  if(view.commandTrial&&instance===1&&!location.hash.startsWith("#league"))history.replaceState(null,"",location.pathname+location.search+"#league");
  draw();league.pulse();
}
function showPort(startHere=false){
  if(!portOpen(state)||state.result||state.pending)return;
  view.modal=view.cmd=view.river=view.returnNode=view.play=null;
  view.turned=false;
  if(!portAvailable(state)){
    view.screen="world";view.worldTab="atlas";
    open("province","jiangling");
  }else{
    view.screen="port";view.port=initialPort(state);
    if(!startHere&&summitReady(state))view.port.crown=summitState(state);
  }
  draw();
}
function handlePort(name,arg){
  if(slots.changed(activeSlot()))return resumeElsewhere();
  if(name==="port-open")return showPort();
  if(view.screen!=="port"||!portAvailable(state))return;
  const c=view.port;
  c.message="";
  let out;
  const stage=c.crown;
  if(stage?.picker&&!["port-help","port-picker"].includes(name))return;
  if(name==="port-city"){view.screen="city";view.hideAdvisor=false;}
  else if(name==="port-crown"&&summitReady(state))c.crown=summitState(state);
  else if(name==="port-return")view.port=initialPort(state);
  else if(name==="port-select"&&stage&&DUELS[+arg])c.crown=summitState(state,+arg,stage.guest);
  else if(name==="port-picker"&&stage)stage.picker=!stage.picker;
  else if(name==="port-help"&&stage&&(!arg||reinforcements(state,DUELS[stage.i]).includes(arg))){
    stage.guest=arg;stage.picker=false;stage.message="";
  }else if(name==="port-final"&&stage&&seals(state).length===DUELS.length)stage.final=true;
  else if(name==="port-seal"&&stage&&stage.final)out=wearHonor(state,"united");
  else if(name==="port-challenge"&&stage&&+arg===stage.i)out=challengeBanner(state,stage.i,stage.guest);
  else if(name==="port-office"){
    view.screen="city";view.tab="equip";
    view.modal={name:"drill",fromPort:true};
  }else if(name==="port-wave"&&DEFENSE[+arg]&&Number(arg)<=defended(state))view.port=initialPort(state,Number(arg));
  else if(name==="port-lane"&&/^[012]$/.test(arg))c.lane=Number(arg);
  else if(name==="port-order"&&ORDERS.some(o=>o.id===arg))c.order=arg;
  else if(name==="port-supply")out=supplyArmy(state);
  else if(name==="port-works")out=acceptWorks(state);
  else if(name==="port-fight"&&Number(arg)===c.i)out=holdJiangling(state,c.i,c.lane,c.order);
  if(out){
    c.message=out.text||out.error||"";
    if(stage)stage.message=c.message;
    if(out.ok){
      if(state.result)beginBattle();
      persist();if(view.mode!=="play")return;
    }
  }
  draw();
  if(c.crown?.picker)app.querySelector(".sm-picker [aria-pressed=true]")?.focus();
  else if(name==="port-help"||name==="port-picker")app.querySelector("[data-act=port-picker]")?.focus({preventScroll:true});
  else if(name==="port-crown"||name==="port-return"||name==="port-final")app.querySelector(".board")?.scrollTo(0,0);
}
function showRiver() {
  if(!state||state.pending||state.result||!riverReady(state))return;
  const mode=state.river?.run?.mode||"story";
  view.river={mode,point:"",note:"",panel:""};
  view.cmd=view.modal=view.returnNode=view.play=null;
  view.screen="river";
  view.turned=false;
  if(view.riverTrial && location.hash!=="#river")history.replaceState(null,"",location.pathname+location.search+"#river");
  draw();
}
function handleRiver(name,arg,arg2) {
  if(slots.changed(activeSlot()))return resumeElsewhere();
  if(name==="river-open")return showRiver();
  if(view.screen!=="river")return;
  const c=view.river;
  if(c.panel&&!["river-panel","river-retire","river-replay"].includes(name))return;
  c.note="";
  let r;
  if(name==="river-city"){
    view.screen="city";view.river=null;view.hideAdvisor=false;
    if(location.hash==="#river")history.replaceState(null,"",location.pathname+location.search);
  }else if(name==="river-mode"&&Object.hasOwn(RIVER_MODES,arg))c.mode=arg;
  else if(name==="river-point"&&Object.hasOwn(RIVER_SITES,arg))c.point=arg;
  else if(name==="river-panel")c.panel=arg;
  else if(name==="river-sail")r=setSail(state,c.mode);
  else if(name==="river-rest")r=riverRest(state,arg);
  else if(name==="river-order")r=riverOrder(state,arg,arg2);
  else if(name==="river-retire"&&c.panel==="retire"){
    delete state.river.run;
    c.panel="";
    r={ok:true};
  }else if(name==="river-replay"){
    const record=state.reports[Number(arg)]?.snapshot;
    if(!record||record.stage!=="chibi")return;
    state.result={...record,sourceIndex:Number(arg),replay:true};
    beginBattle();
  }
  if(r?.ok){
    if(name!=="river-rest")c.point="";
    if(state.result)beginBattle();
    persist();
  }
  if(r?.error)c.note=r.error;
  draw();
  if(c.panel&&view.screen==="river")app.querySelector(".rb-close")?.focus({preventScroll:true});
}

function changePlan(name,arg){
  const command=view.screen==="command"&&view.cmd?.tab==="array";
  const panel=command?view.cmd:view.modal;
  if(!command&&panel?.name!=="drill")return;
  const close=()=>{
    if(command)panel.confirm="";
    else panel.plans=false;
    panel.replacing=-1;
  };
  const slot=Number(arg);
  if(name==="plans-open"){
    if(command)panel.confirm="plans";
    else panel.plans=true;
    panel.replacing=-1;
  }else if(name==="plans-close")close();
  else if(name==="plans-replace")panel.replacing=slot;
  else if(name==="plans-cancel")panel.replacing=-1;
  else if(name==="plans-store"||name==="plans-use"){
    if(slots.changed(activeSlot()))return resumeElsewhere();
    const load=name==="plans-use";
    const out=load?usePlan(state,slot):keepPlan(state,slot,panel.replacing===slot);
    if(out.ok){
      panel.replacing=-1;
      if(load){
        const first=Object.values(state.formation.slots)[0];
        if(command)Object.assign(panel,{targeting:false,selected:first,query:"",slot:null,focus:null});
        else {view.gid=first;view.highlightArm=false;Object.assign(panel,{crewQuery:"",crewFilter:"field",crewPage:0});}
        close();
      }
      persist();
      if(view.mode!=="play")return;
    }
    say(out.error||out.text);
  }
  draw();
  if(name==="plans-open")app.querySelector(".wc-veil [role=dialog]")?.focus({preventScroll:true});
}
function prepareLoad(raw) {
  if(view.modal?.name!=="secretary"||view.archive!=="save"||view.confirm)return;
  let saved;
  try{
    saved=readBackup(raw,view);
    render(saved,{ ...view,screen:"city",modal:null,gid:saved.mainGeneral });
  }catch(e){
    say(saved?"存档读取失败，原进度未变":e.message);draw();return;
  }
  view.confirm={name:"backup-apply",arg:saved,title:"载入到"+slotName(view)+"？",
    detail:"新存档　"+backupSummary(saved)+"。将覆盖本局「"+backupSummary(state)+"」。其他存档保持不变。"};
  draw();
}

app.addEventListener("change",async event=>{
  const input=event.target;
  if(input?.name!=="savefile"||!input.files?.length)return;
  const file=input.files[0],inSlot=activeSlot(),panel=view.modal;
  input.value="";
  if(file.size>BACKUP_LIMIT){say("存档过大，请选择 5 MB 以内的存档");draw();return;}
  try{
    const text=await file.text();
    if(view.modal===panel&&activeSlot()===inSlot)prepareLoad(text);
  }catch{if(view.modal===panel){say("无法读取文件，原进度未变");draw();}}
});

function act(name, arg, arg2, arg3) {
  let res = null;
  if(league&&view.screen!=="battle"){
    if(name.startsWith("lg-")||name.startsWith("mx-"))league.act(name.slice(3),arg,arg2);
    return;
  }
  if(name==="league-open")return enterLeague();
  if(name.startsWith("mx-"))return handleMarch(name,arg,arg2);
  if(deputy)return;
  if(!deputy&&party.active()&&["title","war-city","war-inn","war-campaign"].includes(name)){
    party.end();persist();
    if(view.mode!=="play")return;
  }
  if(onMap()&&state.operation?.status==="active"&&
    (["war-city","war-inn","title"].includes(name)||(name==="war-tab"&&arg!=="march"))){
    changeClock(view.cmd.field,true);view.cmd.field.dialog="";persist();
    if(!onMap())return;
  }
  if(name==="rewatch"&&view.screen==="battle"&&view.play?.done&&state?.result&&!view.practice){
    // Resume the same recording in place. Keep the source and return screen.
    view.play={i:0,paused:false,speed:view.speed,names:view.names,done:false};
    draw();
    return;
  }
  if (view.practice) {
    if(name==="choose-hero")chooseAgain();
    else if(name==="hero-prev")changeChampion(-1);
    else if(name==="hero-next")changeChampion(1);
    else if(name==="drill")rehearsal(view.practice.champion,view.practice.looks?.includes(view.practice.champion));
    else if(name==="swap-look" && view.practice.backToInn && view.practice.lookAvailable)
      rehearsal(view.practice.champion,!view.practice.looks.includes(view.practice.champion));
    else if(name==="title"&&!view.beforeExercise?.album)title();
    else if (!view.play.done) playbackAction(name);
    return;
  }
  if(view.inn){
    if(!name.startsWith("inn-"))return;
    if(slots.changed(activeSlot()))return resumeElsewhere();
    const transition=innAction(state,view.inn,name,arg,Date.now(),matchMedia("(prefers-reduced-motion: reduce)").matches);
    // Browsing and replaying the collection is read-only. Avoid writing a
    // large endgame army to the save slot on each page turn.
    if(!["inn-page","inn-wish","inn-rank","inn-highlight","inn-entrance","inn-replay","inn-next","inn-again","inn-skip"].includes(name)){
      state.lastReal=Date.now();
      persist();
    }
    if(!view.inn)return;
    if(transition==="fight"){rehearsal(arg);return;}
    if(transition){
      if((transition==="formation"||transition==="training") && view.inn.result && state.generals.some(g=>g.id===view.inn.highlight))view.gid=view.inn.highlight;
      view.inn=null;
      if(location.hash==="#tavern")history.replaceState(null,"",location.pathname+location.search);
      if(transition==="training"){
        view.tab="train";view.screen="city";open("drill");
        view.modal.crewQuery=GENERAL[view.gid].name;
        draw();return;
      }
      if(transition==="formation"){
        act("open-form");
        const list=app.querySelector(".ji-roster"),pick=list?.querySelector('[aria-pressed="true"]');
        if(pick)list.scrollTop=pick.offsetTop-list.clientHeight/2+pick.offsetHeight/2;
        return;
      }
      if(transition==="campaign"){act("screen","campaign");return;}
    }
    draw();
    if(view.inn?.dialog && !app.querySelector(".ji-sheet")?.contains(document.activeElement))app.querySelector(".ji-sheet")?.focus({preventScroll:true});
    if(["inn-page","inn-rank"].includes(name))app.querySelector(".ji-catalog-body")?.scrollTo(0,0);
    return;
  }
  if(name==="inn" && !view.album && (view.mode==="play" || sample) && view.screen!=="battle" && !view.modal){
    if(view.mode==="title"){
      const south=view.trialSave||revive(JSON.parse(sample));
      enter(south,preferredFront(south),false,true);
    }
    if(view.mode!=="play" || !state || view.modal)return;
    view.inn=newInn(state,view.preview);
    say("");persist();draw();return;
  }
  if(name==="try-leader" && view.mode==="play" && !view.album && view.screen!=="battle" && signature(arg) && state.generals.some(g=>g.id===arg)){
    view.album=stepOfficer({arena:true,group:"all",page:0,search:""},arg,0);
    rehearsal(arg);
    return;
  }
  if (name==="arena" && !view.album && view.screen!=="battle") {
    const node=view.mode==="play"&&view.modal?.name==="node"&&arg===view.modal.id ? arg:"";
    openAlbum(true,node);
    return;
  }
  if (sample && name==="drill" && view.mode==="title") {
    rehearsal();
    return;
  }
  if (name==="officers") {
    openAlbum();
    return;
  }
  if (view.album) {
    const book = view.album;
    if(name==="try-hero"){
      if(arg!==browseOfficers(book).selected?.id)return;
      book.current=arg;
      rehearsal(arg);
      return;
    }
    if (name === "book-exit") {
      view.album=null;
      if(location.hash==="#heroes"||location.hash.startsWith("#skill/")||location.hash==="#battle")
        history.replaceState(null,"",location.pathname+location.search);
    }
    else if (name === "book-pick") {
      view.pick = arg;
      view.creating = true;
      view.album = null;
    } else if (name === "book-visit") {
      const owned = state.generals.some(g=>g.id===arg);
      if (owned) view.gid = arg;
      view.tab = owned ? "train" : "recruit";
      view.album = null;
      open("drill");
    } else if(name==="book-training" && book.node)book.training=!book.training;
    else if (name === "book-select") book.current = arg;
    else if (name === "book-group") view.album = {...book,group:arg,page:0,search:"",current:null};
    else if (name === "book-page") {
      book.page += Number(arg);
      book.current = null;
    } else return;
    draw();
    const field=app.querySelector("[name=officer-search]");
    if (field && !view.album?.search) field.value = "";
    return;
  }
  if (name === "pick") { view.pick = arg; draw(); return; }
  if (name === "new-lord") { view.creating = true; draw(); return; }
  if (name === "title") { if (view.mode === "play") persist(); title(); return; }
  if(name==="crown-preview"&&crownSample&&view.mode==="title"){
    const save=loadSlot(CROWN_KEY)||revive(JSON.parse(crownSample));
    enter(save,preferredFront(save),false,true,false,false,false,true);
    if(view.mode==="play"){
      if(location.hash!=="#crown")history.replaceState(null,"",location.pathname+location.search+"#crown");
      showPort();
    }
    return;
  }
  if(name==="port-preview"&&portSample&&view.mode==="title"){
    const save=loadSlot(PORT_KEY)||revive(JSON.parse(portSample));
    enter(save,preferredFront(save),false,true,false,false,true);
    if(view.mode==="play"){
      if(location.hash!=="#jiangling")history.replaceState(null,"",location.pathname+location.search+"#jiangling");
      showPort(true);
    }
    return;
  }
  if(name==="river-preview"&&riverSample&&view.mode==="title"){
    const save=view.riverSave||revive(JSON.parse(riverSample));
    enter(save,preferredFront(save),false,true,false,true);
    if(view.mode==="play")showRiver();
    return;
  }
  if(name==="league-preview"&&sample&&view.mode==="title"){
    act("muster");enterLeague();return;
  }
  if (name === "muster" && sample && view.mode==="title") {
    const previous=loadSlot(COMMAND_KEY);
    const demo=previous||commandSample(revive(JSON.parse(sample)));
    if(!previous&&instance>1){
      demo.lord=instance===2?"云帆":"飞羽";
      commandChoice(demo,commandState(demo,"array"),"war-template",String(instance-1));
    }
    enter(demo,preferredFront(demo),false,true,true);
    return;
  }
  if (name === "trial-city" && sample) {
    const south = view.trialSave || revive(JSON.parse(sample));
    enter(south,preferredFront(south),false,true);
    return;
  }
  if (name === "trial" && sample && ["hanzhong", "huainan"].includes(arg)) {
    enter(view.trialSave || revive(JSON.parse(sample)), arg);
    return;
  }
  if (name === "earlier" && sample && view.earlierSave) {
    enter(view.earlierSave, preferredFront(view.earlierSave), true);
    return;
  }
  if (name === "begin") {
    if (state && !window.confirm("新开局将覆盖原有的开局存档。确定继续？")) return;
    const lord = readField(app, "lord").trim() || "无名";
    enter(createGame({ name: lord, generalId: view.pick || "zhaolin" }));
    return;
  }
  if (name === "continue" && state) { enter(state); return; }
  if (!state || view.mode !== "play") return;

  if (name === "pan") {
    const map=app.querySelector(".iso-fit");
    map?.scrollBy({left:Math.sign(Number(arg))*map.clientWidth*.71,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    return;
  }
  if (name === "zoom-map") {
    view.overview = !view.overview;
    draw();
    fitCanvas();
    return;
  }
  if (name === "confirm-no") {
    view.confirm = null;
    draw();
    return;
  }
  if (name === "confirm-yes" && view.confirm) {
    const pending = view.confirm;
    view.confirm = null;
    view.skipConfirm = true;
    try { act(pending.name, pending.arg, pending.arg2, pending.arg3); }
    finally { view.skipConfirm = false; }
    return;
  }

  if (view.confirm) return;
  if (view.screen === "battle" && view.play && !view.play.done) {
    playbackAction(name);
    return;
  }
  say("");
  if (view.modal?.name === "node" && ["open","open-form","build"].includes(name)) view.returnNode = view.modal.id;
  if (!view.skipConfirm) {
    const prompt = confirmation(name,arg,arg2);
    if (prompt) {
      view.confirm = { ...prompt,name,arg,arg2,arg3 };
      draw();
      return;
    }
  }
  if(name.startsWith("port-")&&view.screen!=="battle"&&!state.pending)return handlePort(name,arg);
  if(name.startsWith("river-")&&view.screen!=="battle"&&!state.pending)return handleRiver(name,arg,arg2);
  if (name==="command" && view.screen!=="battle" && !state.pending) {
    if(arg==="raid" && arg2 && !state.raid)state.raidChoice=arg2;
    view.cmd=commandState(state,arg||"raid",arg2);
    view.screen="command";
    view.modal=view.returnNode=null;
    view.turned=false;
    draw();return;
  }
  if (name==="analyse" && !state.pending){
    const index=Number(arg||0);
    if(!state.reports[index]?.snapshot)return;
    if(view.screen==="battle"){dismissResult(state);view.play=null;}
    view.modal=view.returnNode=null;
    view.screen="command";
    const inProgress=view.cmd?.field;
    view.cmd=commandState(state,"reports");view.cmd.report=index;
    if(inProgress&&state.operation)view.cmd.field=inProgress;
    draw();return;
  }
  if(name.startsWith("plans-"))return changePlan(name,arg);
  if(view.screen==="command" && name.startsWith("war-")){
    if(slots.changed(activeSlot()))return resumeElsewhere();
    if(name==="war-campaign"){
      const node=NODES.find(n=>n.id===arg);
      if(!node)return;
      view.screen="campaign";view.faction=node.faction;view.cmd=null;view.modal=null;
      view.overview=false;view.turned=false;
      draw();return;
    }
    if(name==="war-city"||name==="war-inn"){
      view.screen="city";view.cmd=null;view.modal=null;
      if(name==="war-inn")view.inn=newInn(state,view.preview);
      draw();return;
    }
    const c=view.cmd;
    if(c.confirm&&!["war-confirm","war-leave","war-wake"].includes(name))return;
    res=commandChoice(state,c,name,arg,arg2);
    if(res.error||res.text)say(res.error||res.text);
    if(res.ok&&state.result)beginBattle();
    if(res.ok&&!["war-tab","war-open-report","war-turn","war-select","war-team","war-peek","war-confirm","war-watch"].includes(name))persist();
    if(view.mode!=="play")return;
    draw();
    if(name==="war-confirm"&&c.confirm)app.querySelector(".wc-veil [role=dialog]")?.focus({preventScroll:true});
    if(name==="war-open-report")app.querySelector(".wc-scroll-play")?.scrollIntoView({block:"nearest"});
    if(name==="war-turn")app.querySelector(".wc-rounds .active")?.scrollIntoView({block:"nearest",inline:"nearest"});
    if(name==="war-peek" && c.forecast)app.querySelector(".wc-sequence")?.scrollIntoView({block:"nearest"});
    return;
  }
  if (name === "close") closeSheet();
  else if (name === "tactics" || name === "plan-reset") {
    view.returnNode = view.modal.id;
    view.modal = {name:"tactics", id:view.modal.id, slots:{...state.formation.slots}, selected:null};
  }
  else if (name === "tactic-seat" && view.modal?.name === "tactics") {
    const draft = view.modal;
    if (draft.selected && draft.selected !== draft.slots[arg]) {
      const copy = {...state,formation:{...state.formation,slots:draft.slots}};
      const moved = place(copy,draft.selected,Number(arg));
      if (moved.ok) {
        draft.slots = copy.formation.slots;
        draft.preview = draft.selected;
        draft.selected = null;
      } else say(moved.error);
    } else {
      draft.selected = draft.selected === draft.slots[arg] ? null : draft.slots[arg] || null;
      draft.preview = draft.selected;
    }
  }
  else if (name === "plan-use" && view.modal?.name === "tactics") {
    res = adoptPositions(state,view.modal.slots);
    if (res.ok) { closeSheet(); res.text="阵型已采用"; }
  }
  else if (name === "open") {
    if (arg === "secretary") view.archive = "reports";
    if (arg === "drill" && view.tab === "form" && !state.formation.armed) view.highlightArm = true;
    open(arg);
  }
  else if (name === "archive") view.archive = arg;
  else if (name === "quest-go") goToTask();
  else if (name === "open-drill") { view.tab = "train"; open("drill"); }
  else if (name === "field-officer") { view.tab = "equip"; view.gid = arg; open("drill"); }
  else if (name === "open-tech") open("tech");
  else if (name === "open-quest") open("quest");
  else if (name === "open-news") open("news");
  else if (name === "open-form") {
    view.tab = "form";
    view.highlightArm = true;
    view.toast = "";
    view.toastAct = "";
    open("drill");
  }
  else if (name === "secretary-claim") res = claimSecretary(state);
  else if (name === "secretary-up") res = upgradeSecretary(state);
  else if (name === "clear-cd") {
    const left = state.cd[arg] || 0;
    if (view.skipConfirm || !left) res = clearCooldown(state,arg);
    else {
      const price = Math.ceil(left / CD_CLEAR_PER_GOLD);
      view.confirm = {name,arg,title:"消除冷却",detail:"最多花费 " + price + " 金，按确认时剩余的冷却时间结算。当前有 " + state.res.gold + " 金。"};
    }
  }
  else if (name === "supply") res = supplyArmy(state);
  else if (name === "recruit") res = recruitGeneral(state, arg);
  else if (name === "levy-open") state.pending ? open("levy") : open("build","main");
  else if (name === "screen") {
    view.screen = arg;
    view.returnNode = null;
    view.modal = null;
    view.tools = false;
    if (arg2) view.worldTab = arg2;
    if (arg !== "battle") view.play = null;
  }
  else if (name === "tools") view.tools = !view.tools;
  else if (name === "city-labels") view.quietCity = !view.quietCity;
  else if (name === "skip-advisor") view.hideAdvisor = true;
  else if (name === "stage-x") {
    if (view.modal) view.modal = null;
    else view.hideAdvisor = true;
  }
  else if (name === "help") open("help", arg);
  else if (name === "faction") { view.faction = arg; view.modal = view.returnNode = null; }
  else if (name === "rest" && sample && view.trial && !state.result) {
    if (!view.skipConfirm) {
      view.confirm = { name, title: "休整一日", detail: "试玩专用。游戏内推进一天，军令、训练和资源按正常规则结算。" };
    } else {
      tick(state, state.lastReal + 1440 * REAL_MS_PER_GAME_MIN);
      state.lastReal = Date.now();
      seenAbs = state.abs;
      say("休整完毕，现有军令 " + state.res.orders);
    }
  }
  else if (name === "node") open("node", arg);
  else if (name === "build") open(arg === "drill" ? "drill" : "build", arg);
  else if(name.startsWith("crew-")&&view.modal?.name==="drill"){
    const v=view.modal;
    if(name==="crew-filter"){v.crewFilter=arg;v.crewPage=0;}
    else if(name==="crew-page")v.crewPage=Math.max(0,Number(arg)||0);
    else if(name==="crew-open")Object.assign(v,{choosing:true,crewPage:0,crewQuery:"",crewFilter:"all"});
    else if(name==="crew-close")v.choosing=false;
    else if(name==="crew-clear"){
      Object.assign(v,{crewQuery:"",crewPage:0,crewFilter:"all"});
      const field=app.querySelector("[name=crew-search]");
      if(field)field.value="";
    }
    else if(name==="crew-choose"||name==="crew-kit"){
      view.gid=arg;v.choosing=false;
      if(name==="crew-kit")view.tab="equip";
    }
  }
  else if(name==="tab"){
    view.tab=arg;
    if(view.modal?.name==="drill"){
      Object.assign(view.modal,{crewPage:0,crewQuery:"",crewFilter:"all"});
      const field=app.querySelector("[name=crew-search]");
      if(field)field.value="";
    }
  }
  else if (name === "shop-pick") view.shopId = arg;
  else if (name === "gid") view.gid = arg;
  else if (name === "upgrade") res = enqueueBuild(state, arg);
  else if (name === "cancel") res = cancelJob(state, arg);
  else if (name === "research") {
    if (!view.skipConfirm) {
      const preview = describeTech(state, arg);
      if (!preview.ok) res = preview;
      else { view.confirm = { ...preview, name, arg, arg2, arg3 }; draw(); return; }
    } else res = enqueueTech(state, arg);
  } else if (name === "research-form") {
    if (!view.skipConfirm) {
      const formPreview = describeForm(state, arg);
      if (!formPreview.ok) res = formPreview;
      else { view.confirm = { ...formPreview, name, arg, arg2, arg3 }; draw(); return; }
    } else res = enqueueForm(state, arg);
  }
  else if ((name === "do-levy" || name === "do-force") && state.pending) open("levy");
  else if (name === "do-levy") {
    res = levy(state, "normal");
    if (res?.event) open("levy");
  } else if (name === "do-force") {
    res = levy(state, "force");
    if (res?.event) open("levy");
  } else if (name === "levy-choice") {
    res = resolveLevy(state, Number(arg));
    if (res?.ok) view.modal = null;
  } else if (name === "salary") res = claimSalary(state);
  else if(name==="train-field")res=trainLine(state);
  else if(name==="equip-best")res=equipBest(state,arg);
  else if (name === "train") res = train(state, arg, arg2);
  else if (name === "stop-train") res = stopTrain(state, arg);
  else if (name==="lesson" && view.skipConfirm) res=teachOfficer(state,arg,arg2);
  else if (name === "rush") res = rush(state, arg);
  else if (name === "trainer") res = openTrainer(state, arg, arg2 || "soul");
  else if (name === "cult") res = cultivate(state, arg, arg2, arg3);
  else if (name === "rebirth") res = rebirth(state, arg);
  else if (name === "equip") res = equip(state, arg, arg2);
  else if (name === "form") res = pickForm(state, arg);
  else if (name === "bench") res = place(state,arg,0);
  else if (name === "slot") res = place(state,view.gid || state.mainGeneral,Number(arg));
  else if (name === "arm") {
    res = arm(state);
    if (res?.ok) {
      view.highlightArm = false;
      if (view.returnNode) closeSheet();
    }
  }
  else if (name === "buy") res = buy(state, arg);
  else if (name === "sell") res = sell(state, arg);
  else if (name === "select-item") view.item = arg;
  else if (name === "enhance") {
    if (!view.skipConfirm) {
      const preview = describeEnhance(state, arg);
      if (!preview.ok) res = preview;
      else { view.confirm = { ...preview, name, arg, arg2, arg3 }; draw(); return; }
    } else res = enhanceItem(state, arg);
  }
  else if (name === "magic") res = boostMagic(state);
  else if (name === "enchant") res = enchantItem(state, arg, Number(arg2));
  else if (name === "delegate") res = delegate(state, arg, Number(arg2 || 1));
  else if (name === "trade") {
    const qty = Number(view.skipConfirm ? arg2 : readField(app, "qty") || 0);
    const dir = arg === "sell" ? "sell" : "buy";
    if (!view.skipConfirm) {
      const preview = describeTrade(state, dir, qty, arg === "black");
      if (!preview.ok) res = preview;
      else { view.confirm = { ...preview, name, arg, arg2:qty, arg3:state.abs }; draw(); return; }
    } else res = tradeFood(state, dir, qty, arg === "black",arg3);
  } else if (name === "refill") res = refillTroops(state, arg);
  else if (name === "volunteer") res = volunteers(state);
  else if (name === "caravan") res = sendCaravan(state, arg);
  else if (name === "weave") res = startWeave(state);
  else if (name === "move") {
    res = relocate(state, arg);
    if (res.ok) {
      view.modal=null;view.worldTab="atlas";say("迁移成功");
      if(arg==="jiangling"){
        view.screen="port";view.port=initialPort(state);
        view.port.message="已入驻江陵。点击上、中、下路，再选本阵军令。";
      }
    }
  }
  else if (name === "world-tab") { view.modal = null; view.worldTab = arg; }
  else if (name === "province" || name === "field") open(name,arg);
  else if (name === "invest") res = investCity(state);
  else if (name === "truce") res = setTruce(state);
  else if (name === "attack-lord") res = attackLord(state, arg);
  else if (name === "nation") { res = chooseNation(state, arg); if (res.ok) view.faction = preferredFront(state); }
  else if (name === "nation-war") res = nationWar(state, arg);
  else if (name === "hunt") res = hunt(state, arg, arg2);
  else if (name === "mall") res = buyMall(state, arg);
  else if (name === "say") res = postChat(state, readField(app, "chat"));
  else if (name === "inspire") res = inspireCorps(state, arg);
  else if (name === "corps-war") res = corpsWar(state);
  else if (name === "badge") res = upgradeBadge(state);
  else if (name === "mine") res = conquerMine(state, arg);
  else if (name === "drop-mine") res = abandonMine(state, arg);
  else if (name === "subdue") res = subdueVassal(state, arg);
  else if (name === "release") res = releaseVassal(state, arg);
  else if (name === "take-plot") res = takePlot(state, arg);
  else if (name === "drop-plot") res = dropFarm(state, arg);
  else if (name === "npc-farm") res = conquerFarm(state, arg);
  else if (name === "claim-main") {
    res = claimMain(state);
    if (res.ok) res.text = "已交付 · " + res.got.join("，");
  }
  else if (name === "claim-daily") res = claimDaily(state, arg);
  else if (name === "daily-go") {
    view.modal=view.returnNode=null;
    if(arg==="levy")open(state.pending?"levy":"build","main");
    else if(arg==="train"||arg==="cultivate"){
      view.gid=state.mainGeneral;view.tab=arg==="cultivate"?"grow":"train";open("drill");
    }else if(arg==="campaign"){
      view.screen="campaign";view.faction=preferredFront(state);
    }else if(arg==="trade"||arg==="enhance")open(arg==="trade"?"market":"enhance");
    else if(arg==="farm")view.screen="farm";
    else if(arg==="mine"||arg==="attack"){view.screen="world";view.worldTab="region";}
  }
  else if (name === "wear-honor")res=wearHonor(state,arg);
  else if (name === "claim-faction") {
    res = claimFaction(state, arg);
    if (res.ok) { view.modal = null; res.text = res.got.join("，"); }
  }
  else if (name === "found-corps") res = foundCorps(state);
  else if (name === "corps-up") res = raiseCorps(state);
  else if (name === "corps-tech") res = raiseCorpsTech(state, arg);
  else if (name === "harvest") res = harvestCorps(state);
  else if (name === "open-general") { view.gid = arg; open("drill"); }
  else if (name === "fight") {
    res = campaignFight(state, arg);
    if (res.ok) beginBattle();
  } else if (name === "replay") {
    const snap = state.reports[Number(arg)]?.snapshot;
    if (!snap?.events?.length) say("这份战报没有可回放的过程");
    else {
      state.result = { ...snap, replay:true };
      beginBattle();
    }
  } else if (name === "leave-battle" || name === "next-battle") {
    const last = state.result;
    dismissResult(state);
    view.play = null;
    view.screen = view.back || "city";
    if(view.screen==="command"){
      if(!view.cmd)view.cmd=commandState(state);
      if(last?.leagueReplay){league?.pulse();}
      else if(last?.fromMap){view.cmd.tab="march";}
      else if(last?.replay){view.cmd.tab="reports";view.cmd.report=last.sourceIndex||0;}
    }
    else if(view.screen==="port"&&view.port){
      if(last.stage==="summit"&&view.port.crown){
        if(!last.win||last.first)view.port.crown=following(state,last.win,view.port.crown);
        else view.port.crown.message="已记录最佳战绩。";
      }else if(last.win&&last.portStage===defended(state)-1&&defended(state)<DEFENSE.length)view.port=initialPort(state);
      if(!last.win)view.port.message="可先补兵或整军，再调整布防。";
    }
    else if (view.screen==="river" && view.river) view.river.panel=last?.replay?"log":"";
    else if (last?.replay) open("secretary");
    else if (name === "next-battle" && last?.nodeId) {
      const next = last.win ? NODES.find(n => n.req.includes(last.nodeId) && n.faction === view.faction) : null;
      if (!last.win || next) open("node", next?.id || last.nodeId);
      else open("chapter");
    }
  } else if(name==="save-retry"&&view.skipConfirm&&view.temporary&&
            view.modal?.name==="secretary"&&view.archive==="save"){
    persist();
    const status=slots.retry(activeSlot());
    if(status==="saved"){
      view.temporary=false;
      view.resetNotice="";
      say("已保存到当前浏览器。");
    }else{
      say(status==="changed"?"浏览器原档已变化，未覆盖。请先导出本次进度。":
        status==="occupied"?"已有其他原档备份，未覆盖。请导出本次进度。":
        "保存未成功，请导出本次进度。");
    }
    draw();return;
  } else if (name === "backup-download") {
    try{exportFile(state,view);say("请在浏览器下载列表中查看存档");}
    catch{say("下载未成功，请用下方的文字备份");}
    draw();return;
  } else if (name === "backup-choose") {
    app.querySelector('[name=savefile]')?.click();return;
  } else if (name === "export") {
    say("存档已选中，请复制保存");
    draw();
    const area = app.querySelector("[name=savejson]");
    if (area) { area.value=saveText(state,view);area.focus();area.select(); }
    return;
  } else if (name === "import") {
    prepareLoad(readField(app, "savejson"));return;
  } else if (name === "backup-apply" && view.skipConfirm && typeof arg==="object") {
    if(slots.changed(activeSlot()))return resumeElsewhere();
    const status=enter(arg,view.trial?preferredFront(arg):null,view.earlier,true,view.commandTrial,view.riverTrial,view.portTrial,view.crownTrial);
    if(view.mode!=="play")return;
    if(status==="saved")say(lineupNotice(state)||"已载入 · "+backupSummary(state));
  } else if (name === "reset") {
    if (!window.confirm(slots.temporary(activeSlot())?"仅清除本次临时进度并返回标题？浏览器原档保留。":"确认清除当前存档并返回标题？")) return;
    const key = activeSlot();
    if(!slots.clear(key)){
      if(slots.changed(key))resumeElsewhere();
      else {say("无法清除存档，原进度未变。");draw();}
      return;
    }
    title();
    return;
  } else if (name === "unequip") res = unequip(state, arg, arg2);

  if (res?.error) say(res.error, res.error.includes("设为默认") ? "open-form" : "");
  else if (res?.text) say(res.text);
  if (res?.ok && state.result && view.screen !== "battle") beginBattle();
  if (res?.ok || (name === "rest" && view.skipConfirm)) persist();
  if (name === "say" && res?.ok) {
    const chat = app.querySelector("[name=chat]");
    if (chat) chat.value = "";
  }
  draw();
}

app.addEventListener("scroll",event=>{
  if (event.target.classList?.contains("iso-fit") && app.dataset.layout === "pocket") {
    rememberMapPan(event.target);
    panEdges(event.target);
  }
}, {capture:true,passive:true});

// Touch uses the device's native two-axis pan. A mouse can drag a magnified
// map from any point, including a camp, without accidentally ordering it.
let mapDrag=null;
app.addEventListener("pointerdown",event=>{
  const box=event.target.closest(".mx-pan.magnify");
  if(!box||event.pointerType!=="mouse"||event.button!==0)return;
  mapDrag={box,id:event.pointerId,x:event.clientX,y:event.clientY,left:box.scrollLeft,top:box.scrollTop,dragging:false};
});
window.addEventListener("pointermove",event=>{
  const d=mapDrag;
  if(!d||event.pointerId!==d.id)return;
  if(!event.buttons||!d.box.isConnected){mapDrag=null;return;}
  const x=event.clientX-d.x,y=event.clientY-d.y;
  if(!d.dragging&&Math.hypot(x,y)>5){
    d.dragging=true;d.box.setPointerCapture(d.id);
  }
  if(d.dragging){d.box.scrollLeft=d.left-x;d.box.scrollTop=d.top-y;}
});
function endMapDrag(event){
  if(mapDrag?.id===event.pointerId)mapDrag=null;
}
window.addEventListener("pointerup",endMapDrag);
window.addEventListener("pointercancel",endMapDrag);
app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button || button.disabled || !app.contains(button)) return;
  act(button.dataset.act, button.dataset.arg || "", button.dataset.arg2 || "", button.dataset.arg3 || "");
});

function searchTavern(field){
  if(field?.name==="crew-search"&&view.modal?.name==="drill"){
    Object.assign(view.modal,{crewQuery:field.value.slice(0,16),crewPage:0});
    refreshPanel();
    return;
  }
  if(field?.name==="war-query"&&view.screen==="command"&&view.cmd){
    view.cmd.query=field.value.slice(0,12);draw();app.querySelector(".wc-people")?.scrollTo(0,0);return;
  }
  if(field?.name!=="inn-search"||!view.inn||!["choice","pool"].includes(view.inn.dialog))return;
  Object.assign(view.inn,{query:field.value.slice(0,16),page:0});
  draw();
  app.querySelector(".ji-catalog-body")?.scrollTo(0,0);
}
app.addEventListener("input", (event) => {
  if(!event.isComposing)searchTavern(event.target);
  if (event.target?.name === "lord") view.lordName = event.target.value;
  if (event.target.name === "officer-search" && view.album && !event.isComposing) {
    Object.assign(view.album, {search:event.target.value, current:null, page:0});
    draw();
  }
});

app.addEventListener("compositionend", event=>{
  searchTavern(event.target);
  if (event.target.name === "officer-search" && view.album) {
    Object.assign(view.album, {search:event.target.value, current:null, page:0});
    draw();
  }
});

function frame() {
  if (deputy||view.mode !== "play" || !state) return;
  if(league){
    if(view.screen!=="battle")league.pulse(document.hidden);
    return;
  }
  if(document.hidden&&!party.active())return;
  if(onMap()&&state.operation){
    const c=view.cmd.field,a=state.operation;
    const before=a.changes,at=a.time;
    if(stepMarch(state,c,performance.now())){
      if(before!==a.changes||Math.floor(at/8)!==Math.floor(a.time/8)||c.waiting)persist();
      if(onMap())draw();
    }else if(party.active())party.sync(state,c,true);
  }
  if (view.inn){
    const t=state.tavern;
    if(tavernDayChanged(t)){
      openTavern(state);
      if(!view.inn.show&&view.inn.dialog!=="result")view.inn.dialog="";
      view.inn.notice="新的一日 · 免费招募和日课已刷新";
      persist();draw();
    }
    return;
  }
  // Passive recovery and the 05:00 price reset need not produce a notification.
  // Keep the displayed cost and disabled state in sync without redrawing every tick.
  const inCamp=onMap()&&!state.operation;
  const priorOrders=state.res.orders,priorPrice=inCamp?marchPrice(state):0;
  const { notes } = tick(state, Date.now());
  if (state.abs === seenAbs) return;
  seenAbs = state.abs;
  if (notes.length || seenAbs - checkpoint >= 12) persist();
  if (view.mode !== "play" || view.screen === "battle" || view.album) return;
  if(view.screen==="port"){
    if(notes.length||state.res.orders!==priorOrders||state.abs%60===0)draw();
    return;
  }
  if(view.screen==="river")return;
  if(view.screen==="command"){
    if(notes.length||state.res.orders!==priorOrders||(inCamp&&marchPrice(state)!==priorPrice))draw();
    return;
  }
  if (notes.length || (view.screen === "world" && !view.modal && view.worldTab !== "chat" && seenAbs%10===0)) draw();
  else {
    patch(app,state);
    refreshPanel();
  }
}

function flush() {
  if (view.mode === "play" && state) persist();
}

window.addEventListener("keydown",event=>{
  if(view.screen!=="battle"||!view.play||view.play.done||event.isComposing||event.defaultPrevented||
     event.altKey||event.ctrlKey||event.metaKey||event.target.closest?.("input,textarea,select,[contenteditable=true]"))return;
  const action=event.key==="ArrowRight"&&view.play.paused?"step":
    event.key===" "&&!event.target.closest?.("button,a")?"pause":"";
  if(!action)return;
  event.preventDefault();
  if(!event.repeat)playbackAction(action);
});
app.addEventListener("keydown", (event)=>{
  if(league&&view.screen!=="battle"){
    if(event.key==="Enter"&&!event.isComposing&&event.target.matches("input")){
      const action={"lg-name":"register","lg-guild":"found","lg-signal":"signal","lg-dispatch":"notice"}[event.target.name];
      if(action)league.act(action);
    }
    return;
  }
  if (event.key !== "Escape" || event.isComposing) return;
  if (onMap()&&view.cmd.field.dialog)act("mx-close");
  else if (onMap()&&state.operation?.status==="active"&&!inCouncil(state.operation))act("mx-clock");
  else if (view.inn) act("inn-back");
  else if (view.screen==="port"&&view.port?.crown?.picker)act("port-picker","");
  else if (view.screen==="river"&&view.river?.panel)act("river-panel","");
  else if (view.album) act("book-exit");
  else if (view.practice && view.play?.done) act("choose-hero");
  else if (view.confirm) act("confirm-no");
  else if (view.modal?.plans||view.cmd?.confirm==="plans")act("plans-close");
  else if (view.modal?.choosing)act("crew-close");
  else if (view.screen==="command" && view.cmd?.confirm)act("war-confirm","");
  else if (view.modal) act("close");
  else if (view.play && !view.play.done) act("pause");
});

document.getElementById("turn")?.addEventListener("click",()=>{
  view.turned = !view.turned;
  fitCanvas();
});
// Opening another preview link in the same tab changes only its fragment.
// Stay inside the loaded game and save this slot before switching chapters.
const previewGates=new Map([["#river","river-preview"],["#jiangling","port-preview"],
  ["#crown","crown-preview"],["#league","league-preview"]]);
if(sample&&!deputy&&instance===1)window.addEventListener("hashchange",event=>{
  if(location.href!==event.newURL)return;
  const action=previewGates.get(location.hash);
  if(!action&&(location.hash||!previewGates.has(new URL(event.oldURL).hash)))return;
  flush();
  view.album=null;
  title();
  if(action)act(action);
});
const showcaseId=location.hash.startsWith("#skill/") ? location.hash.slice(7) : "";
if(deputy)openWing();
else if(sample&&previewGates.has(location.hash))act(previewGates.get(location.hash));
else if(sample&&/^#league[123]$/.test(location.hash)){act("muster");enterLeague();}
else if(sample && ["#command","#raid","#march"].includes(location.hash))act("muster");
else if(sample && location.hash==="#tavern")act("inn");
else if(sample && location.hash==="#battle")rehearsal();
else if(location.hash==="#heroes")openAlbum(true);
else if(signature(showcaseId)){
  view.album=stepOfficer({arena:true,group:"all",page:0,search:""},showcaseId,0);
  rehearsal(showcaseId);
}else draw();
const warmStart = ()=>{ if (view.mode==="title") prepareTitle(resolveArt); };
if (window.requestIdleCallback) window.requestIdleCallback(warmStart,{timeout:1200});
else setTimeout(warmStart,100);
window.addEventListener("resize",fitCanvas);
window.addEventListener("pagehide",()=>{party?.end();flush();});
window.addEventListener("storage",event=>{
  if (deputy||view.practice) return;
  if (view.mode==="play") {
    if ((!event.key || event.key===activeSlot()) && slots.changed(activeSlot())) resumeElsewhere();
    return;
  }
  if (!view.album && !view.creating && (!event.key || [KEY,TRIAL_KEY,EARLIER_KEY,RIVER_KEY,PORT_KEY,CROWN_KEY].includes(event.key))) title();
});
document.addEventListener("visibilitychange", () => {
  if(!deputy&&onMap()&&!party.active())view.cmd.field.last=0;
  if(document.hidden)flush();
  else{
    if(state&&view.mode==="play"&&!deputy&&!league&&!party.active()&&!view.inn){
      if(slots.changed(activeSlot()))return resumeElsewhere();
      const summary=recoverCamp(state,state.lastReal,Date.now(),state.bank);
      if(summary){
        persist();
        if(view.mode==="play"&&!view.album&&!view.modal&&["city","campaign","world","farm"].includes(view.screen)){
          say(summary.text,"open-news");draw();
        }
      }
    }
    frame();
  }
});
if (typeof ResizeObserver !== "undefined") new ResizeObserver(fitCanvas).observe(app);
setInterval(frame,250);
