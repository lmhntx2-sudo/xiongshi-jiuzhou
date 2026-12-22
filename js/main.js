import { FACTIONS, NODES, ITEM, NATIONS, REGIONS } from "./data.js?v=47f978d959d2";
import { CD_CLEAR_PER_GOLD, REAL_MS_PER_GAME_MIN } from "./formulas.js?v=47f978d959d2";
import { protectArt, keepRecoveredArt, quickArt, prepareTitle, prepareField } from "./artwork.js?v=47f978d959d2";
import { setSound, soundOn } from "./battle-sound.js?v=47f978d959d2";
import { startBattle } from "./motion.js?v=47f978d959d2";
import { drill, tryOfficer } from "./drill.js?v=47f978d959d2";
import { browseOfficers, stepOfficer } from "./officers.js?v=47f978d959d2";
import { signature } from "./signatures.js?v=47f978d959d2";
import { saveSlots } from "./save-slots.js?v=47f978d959d2";
import { render, renderModal, applyPlayback, patch, readField, fitMapPan, rememberMapPan } from "./ui.js?v=47f978d959d2";
import {
  abandonMine, adoptPositions, arm, attackLord, boostMagic, buy, buyMall, campaignFight, cancelJob, chooseNation,
  claimDaily, claimFaction, claimMain, claimSalary, claimSecretary, clearCooldown, conquerFarm, conquerMine, corpsWar, createGame,
  cultivate, delegate, hunt, inspireCorps, nationWar, postChat, setTruce, upgradeBadge,
  describeEnhance, describeForm, describeTech, describeTrade, dismissResult, dropFarm, enchantItem, enhanceItem, enqueueBuild, enqueueForm, enqueueTech,
  equip, foundCorps, harvestCorps, investCity, levy, openTrainer, pickForm, place, raiseCorps,
  raiseCorpsTech, rebirth, refillTroops, releaseVassal, relocate, resolveLevy, revive,
  recruitGeneral, rush, sell, sendCaravan, startWeave, stopTrain, subdueVassal, takePlot, tick, tradeFood,
  train, supplyArmy, campaignGate, factionDone, currentQuest, unequip, upgradeSecretary, volunteers,
} from "./state.js?v=47f978d959d2";

// The self-contained review build supplies one post-列侯 save. Both new
// campaigns share that army. A fresh game and the live save are independent.
const sample = document.getElementById("campaign-sample")?.textContent;
const KEY = sample ? "xiongshi-jiuzhou-preview-v2" : "xiongshi-jiuzhou-v2";
const TRIAL_KEY = KEY + "-south-v1";
const EARLIER_KEY = KEY + "-campaign";
const app = document.querySelector("#app");
protectArt(app);
let resetNotice = "";
const slots = saveSlots(()=>window.localStorage);

function loadSlot(key) {
  try {
    const raw = slots.read(key);
    if (!raw) return null;
    const saved = revive(JSON.parse(raw));
    // Battle costs and awards are already committed before the replay starts.
    // Returning through the title must not leave the next fight blocked.
    if (saved.result) dismissResult(saved);
    return saved;
  } catch (error) {
    resetNotice = error.code === "reset" || error instanceof SyntaxError
      ? "存档无法读取。可以重新开局。"
      : "浏览器限制了存档，进度只在本次打开时保留。";
    return null;
  }
}

let state = loadSlot(KEY);

const view = {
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
  trialSave: sample ? loadSlot(TRIAL_KEY) : null,
  earlierSave: sample ? loadSlot(EARLIER_KEY) : null,
  resetNotice,
};

let seenAbs = state?.abs ?? 0;

function activeSlot() {
  return view.earlier ? EARLIER_KEY : view.trial ? TRIAL_KEY : KEY;
}

function persist() {
  if (!state) return;
  const key = activeSlot();
  const raw = JSON.stringify({ ...state, result:null });
  checkpoint = state.abs;
  const status=slots.write(key,raw);
  if (status==="changed") resumeElsewhere();
  if (status==="memory") view.resetNotice = "进度只在本次打开时保留。";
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
  if (view.returnNode && view.screen === "campaign") open("node",view.returnNode);
  else view.modal = null;
  view.returnNode = null;
  view.highlightArm = false;
}

function enter(save, front, earlier = false, atCity = false) {
  state = save;
  view.resetNotice = resetNotice;
  view.earlier = earlier;
  view.trial = Boolean(front);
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
  state.lastReal = Date.now();
  seenAbs = state.abs;
  say("");
  persist();
  draw();
}

function title() {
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
  view.earlierSave = sample ? loadSlot(EARLIER_KEY) : null;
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
function rehearsal(id="") {
  if (!view.practice) {
    view.beforeExercise={
      mode:view.mode,screen:view.screen,creating:view.creating,modal:view.modal,
      play:view.play,turned:view.turned,album:view.album&&{...view.album},
    };
  }
  const book=view.beforeExercise.album;
  const scene=id ? tryOfficer(id,book?.training?"":book?.node) : drill();
  if(!scene)return;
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
  if(!view.album)view.album={arena:true,group:"choice",page:0,search:"",current:"pw_wei_60"};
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
  else if (name === "names" || name === "pause" || name === "speed") {
    if (name === "pause") view.play.paused = !view.play.paused;
    else if (name === "names") view.names = view.play.names = !view.play.names;
    else view.speed = view.play.speed = (view.play.speed % 3) + 1;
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
  view.back = view.screen;
  view.modal = null;
  view.returnNode = null;
  view.screen = "battle";
  view.play = { i:0, paused:false, speed:view.speed || 1, names:!!view.names, done:false };
}

function draw() {
  const key = [view.mode,view.creating,!!view.album,view.screen,view.faction,view.worldTab,view.play?.done].join("/");
  const panel = [view.modal?.name,view.modal?.id,view.tab,view.archive].join("/");
  const scene = view.practice || state;
  const markup = resolveArt(render(scene,view));
  if (key !== screenKey || !app.firstElementChild) {
    director?.dispose();
    director = null;
    app.innerHTML = markup;
    screenKey = key;
    fitCanvas();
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
  if (name==="nation") {
    const country = NATIONS.find(n=>n.id===arg);
    if (country) return {title:`投效${country.name}国`,detail:"选定国家后不能更改，迁城时将放弃旧城的矿与客田。"};
  }
  if (name==="move") {
    const i = REGIONS.findIndex(r=>r.id===arg);
    if (i>=0) return {title:`迁往${REGIONS[i].name}`,detail:`需 ${800*(i+1)} 银。迁城将放弃旧城的矿与客田。`};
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

function act(name, arg, arg2, arg3) {
  let res = null;
  if (view.practice) {
    if(name==="choose-hero")chooseAgain();
    else if(name==="hero-prev")changeChampion(-1);
    else if(name==="hero-next")changeChampion(1);
    else if(name==="drill")rehearsal(view.practice.champion);
    else if(name==="title"&&!view.beforeExercise?.album)title();
    else if (!view.play.done) playbackAction(name);
    return;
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
  else if (name === "tab") view.tab = arg;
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
  else if (name === "train") res = train(state, arg, arg2);
  else if (name === "stop-train") res = stopTrain(state, arg);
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
    if (res.ok) { view.modal = null; view.worldTab = "atlas"; say("迁移成功"); }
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
    if (last?.replay) open("secretary");
    else if (name === "next-battle" && last?.nodeId) {
      const next = last.win ? NODES.find(n => n.req.includes(last.nodeId) && n.faction === view.faction) : null;
      if (!last.win || next) open("node", next?.id || last.nodeId);
      else open("chapter");
    }
  } else if (name === "export") {
    const area = document.querySelector("[name=savejson]");
    if (area) { area.value = JSON.stringify({ ...state, result:null }); area.focus(); area.select(); }
    say("存档已选中，请复制保存");
    draw();
    return;
  } else if (name === "import") {
    try {
      const loaded = revive(JSON.parse(readField(app, "savejson")));
      dismissResult(loaded);
      render(loaded,{ ...view,screen:"city",modal:null,gid:loaded.mainGeneral });
      if (!window.confirm("导入会覆盖当前进度。确认载入这份存档？")) return;
      enter(loaded,view.trial ? preferredFront(loaded) : null,view.earlier);
      say("存档已导入");
    } catch {
      say("这份存档读不了");
    }
  } else if (name === "reset") {
    if (!window.confirm("确认清除当前存档并返回标题？")) return;
    const key = activeSlot();
    session.delete(key);
    try { localStorage.removeItem(key); } catch { /* memory-only browser */ }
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

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button || button.disabled || !app.contains(button)) return;
  act(button.dataset.act, button.dataset.arg || "", button.dataset.arg2 || "", button.dataset.arg3 || "");
});

app.addEventListener("input", (event) => {
  if (event.target?.name === "lord") view.lordName = event.target.value;
  if (event.target.name === "officer-search" && view.album && !event.isComposing) {
    Object.assign(view.album, {search:event.target.value, current:null, page:0});
    draw();
  }
});

app.addEventListener("compositionend", event=>{
  if (event.target.name === "officer-search" && view.album) {
    Object.assign(view.album, {search:event.target.value, current:null, page:0});
    draw();
  }
});

function frame() {
  if (view.mode !== "play" || !state || document.hidden) return;
  const { notes } = tick(state, Date.now());
  if (state.abs === seenAbs) return;
  seenAbs = state.abs;
  if (notes.length || seenAbs - checkpoint >= 12) persist();
  if (view.mode !== "play" || view.screen === "battle" || view.album) return;
  if (notes.length || (view.screen === "world" && !view.modal && view.worldTab !== "chat" && seenAbs%10===0)) draw();
  else {
    patch(app,state);
    refreshPanel();
  }
}

function flush() {
  if (view.mode === "play" && state) persist();
}

app.addEventListener("keydown", (event)=>{
  if (event.key !== "Escape" || event.isComposing) return;
  if (view.album) act("book-exit");
  else if (view.practice && view.play?.done) act("choose-hero");
  else if (view.confirm) act("confirm-no");
  else if (view.modal) act("close");
  else if (view.play && !view.play.done) act("pause");
});

document.getElementById("turn")?.addEventListener("click",()=>{
  view.turned = !view.turned;
  fitCanvas();
});
const showcaseId=location.hash.startsWith("#skill/") ? location.hash.slice(7) : "";
if(sample && location.hash==="#battle")rehearsal();
else if(location.hash==="#heroes")openAlbum(true);
else if(signature(showcaseId)){
  view.album=stepOfficer({arena:true,group:"all",page:0,search:""},showcaseId,0);
  rehearsal(showcaseId);
}else draw();
const warmStart = ()=>{ if (view.mode==="title") prepareTitle(resolveArt); };
if (window.requestIdleCallback) window.requestIdleCallback(warmStart,{timeout:1200});
else setTimeout(warmStart,100);
window.addEventListener("resize",fitCanvas);
window.addEventListener("pagehide",flush);
window.addEventListener("storage",event=>{
  if (view.practice) return;
  if (view.mode==="play") {
    if ((!event.key || event.key===activeSlot()) && slots.changed(activeSlot())) resumeElsewhere();
    return;
  }
  if (!view.album && !view.creating && (!event.key || [KEY,TRIAL_KEY,EARLIER_KEY].includes(event.key))) title();
});
document.addEventListener("visibilitychange", () => document.hidden ? flush() : frame());
if (typeof ResizeObserver !== "undefined") new ResizeObserver(fitCanvas).observe(app);
setInterval(frame,250);
