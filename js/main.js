import { render, patch, readField } from "./ui.js";
import {
  abandonMine, accelerateJob, arm, attackLord, boostMagic, buy, buyMall, campaignFight, cancelJob, chooseNation,
  claimAchievement, claimDaily, claimFaction, claimMain, claimOnline, claimSalary, claimSign, conquerFarm, conquerMine, corpsWar, createGame,
  cultivate, delegate, hunt, inspireCorps, nationWar, postChat, setTruce, upgradeBadge,
  dismissResult, dropFarm, enchantItem, enhanceItem, enqueueBuild, enqueueForm, enqueueTech,
  equip, foundCorps, harvestCorps, investCity, levy, pickForm, place, raiseCorps,
  raiseCorpsTech, rebirth, refillTroops, releaseVassal, relocate, resolveLevy, revive,
  rush, sell, sendCaravan, startWeave, stopTrain, subdueVassal, takePlot, tick, tradeFood,
  train, unequip, volunteers,
} from "./state.js";
import { brush, setMuted } from "./sound.js";

const KEY = "xiongshi-jiuzhou-v1";
const app = document.querySelector("#app");

let state = null;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) state = revive(JSON.parse(raw));
} catch {
  state = null;
}

const view = {
  mode: state ? "play" : "title",
  screen: "city",
  modal: null,
  tab: "train",
  faction: "huangjin",
  pick: "zhaolin",
  placeGid: null,
  item: null,
  play: null,
  toast: "",
  lordName: state?.lord || "测君",
  gid: state?.mainGeneral || null,
};
if (state?.result && !state.result.granted) {
  view.screen = "battle";
  view.play = { i: state.result.events?.length || 0, done: true, paused: true, speed: 1, acc: 0 };
}

let seenAbs = state?.abs ?? 0;

function persist() {
  if (state) localStorage.setItem(KEY, JSON.stringify(state));
}

function fitCanvas() {
  const board = document.querySelector(".board");
  if (!board) return;
  const s = Math.min(window.innerWidth / 1000, window.innerHeight / 600);
  board.style.transform = `translate(-50%, -50%) scale(${s})`;
}

function draw() {
  const box = document.querySelector(".sheet .body");
  const scroll = box?.scrollTop || 0;
  const active = document.activeElement;
  const typing = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
  const name = typing ? active.name : "";
  const caret = typing ? active.selectionStart : 0;
  app.innerHTML = render(state, view);
  fitCanvas();
  const next = document.querySelector(".sheet .body");
  if (next) next.scrollTop = scroll;
  if (name) {
    const field = document.querySelector(`[name="${name}"]`);
    if (field) {
      field.focus();
      try { field.setSelectionRange(caret, caret); } catch { /* number inputs */ }
    }
  }
}

let toastTimer = 0;
function say(text) {
  view.toast = text || "";
  window.clearTimeout(toastTimer);
  if (!text) return;
  toastTimer = window.setTimeout(() => {
    view.toast = "";
    draw();
  }, 2800);
}

function open(name, id) {
  view.modal = { name, id: id || null };
}

function act(name, arg, arg2, arg3, button) {
  let res = null;
  if (name === "pick") { view.pick = arg; view.toast = ""; draw(); return; }
  if (name === "begin") {
    if (state && !view.armNew) {
      view.armNew = true;
      say("再点一次才会覆盖当前存档");
      draw();
      return;
    }
    const lord = readField(app, "lord") || view.lordName || "测君";
    state = createGame({ name: lord, generalId: view.pick || "zhaolin" });
    view.armNew = false;
    view.mode = "play";
    view.screen = "city";
    view.modal = null;
    view.gid = state.mainGeneral;
    setMuted(!!state.settings?.mute);
    persist();
    draw();
    return;
  }
  if (name === "continue") {
    if (!state) return;
    view.mode = "play";
    view.gid = state.mainGeneral;
    setMuted(!!state.settings?.mute);
    draw();
    return;
  }
  if (!state || view.mode !== "play") return;
  view.fx = "";
  view.flash = "";

  if (name === "close") view.modal = null;
  else if (name === "mute") {
    state.settings = state.settings || { mute: false };
    state.settings.mute = !state.settings.mute;
    setMuted(state.settings.mute);
  } else if (name === "open-welfare") open("welfare");
  else if (name === "open") open(arg);
  else if (name === "open-drill") open("drill");
  else if (name === "open-tech") open("tech");
  else if (name === "open-quest") open("quest");
  else if (name === "levy-open") open("build", "main");
  else if (name === "screen") {
    view.screen = arg;
    view.modal = null;
    view.tools = false;
    if (arg2) view.worldTab = arg2;
    if (arg !== "battle") view.play = null;
  }
  else if (name === "tools") view.tools = !view.tools;
  else if (name === "skip-advisor") view.hideAdvisor = true;
  else if (name === "stage-x") {
    if (view.modal) view.modal = null;
    else view.hideAdvisor = true;
  }
  else if (name === "help") open("help", arg);
  else if (name === "faction") view.faction = arg;
  else if (name === "node") open("node", arg);
  else if (name === "build") open(arg === "drill" ? "drill" : "build", arg);
  else if (name === "tab") view.tab = arg;
  else if (name === "shop-pick") view.shopId = arg;
  else if (name === "gid") view.gid = arg;
  else if (name === "upgrade") res = enqueueBuild(state, arg);
  else if (name === "cancel") res = cancelJob(state, arg);
  else if (name === "accel") res = accelerateJob(state, arg);
  else if (name === "sign") {
    res = claimSign(state);
    if (res?.ok) res.text = `签到完成：${(res.got || []).join("，") || "已记下"}`;
  }
  else if (name === "claim-online") res = claimOnline(state, arg);
  else if (name === "claim-deed") res = claimAchievement(state, arg);
  else if (name === "research") res = enqueueTech(state, arg);
  else if (name === "research-form") res = enqueueForm(state, arg);
  else if (name === "do-levy") {
    res = levy(state, "normal");
    if (res?.event) open("levy");
    else if (res?.ok) view.fx = "levy";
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
  else if (name === "cult") res = cultivate(state, arg, arg2, arg3);
  else if (name === "rebirth") res = rebirth(state, arg);
  else if (name === "equip") res = equip(state, arg, arg2);
  else if (name === "form") res = pickForm(state, arg);
  else if (name === "bench") {
    const placed = Object.values(state.formation.slots).includes(arg);
    if (placed) res = place(state, arg, 0);
    else { view.placeGid = arg; say(`下一次点格子，放入${arg}`); }
  } else if (name === "slot") {
    if (!view.placeGid) say("先点一名将领");
    else res = place(state, view.placeGid, Number(arg));
  } else if (name === "arm") res = arm(state);
  else if (name === "buy") res = buy(state, arg);
  else if (name === "sell") res = sell(state, arg);
  else if (name === "select-item") view.item = arg;
  else if (name === "enhance") {
    res = enhanceItem(state, arg);
    if (res?.ok) view.flash = res.success ? "成" : "败";
  }
  else if (name === "magic") res = boostMagic(state);
  else if (name === "enchant") res = enchantItem(state, arg, Number(arg2));
  else if (name === "delegate") res = delegate(state, arg, Number(arg2 || 1));
  else if (name === "trade") {
    const qty = Number(readField(app, "qty") || 0);
    const dir = arg === "sell" ? "sell" : "buy";
    res = tradeFood(state, dir, qty, arg === "black");
  } else if (name === "refill") res = refillTroops(state, arg);
  else if (name === "volunteer") res = volunteers(state);
  else if (name === "caravan") res = sendCaravan(state, arg);
  else if (name === "weave") res = startWeave(state);
  else if (name === "move") res = relocate(state, arg);
  else if (name === "world-tab") view.worldTab = arg;
  else if (name === "invest") res = investCity(state);
  else if (name === "truce") res = setTruce(state);
  else if (name === "attack-lord") res = attackLord(state, arg);
  else if (name === "nation") res = chooseNation(state, arg);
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
  else if (name === "claim-main") res = claimMain(state);
  else if (name === "claim-daily") res = claimDaily(state, arg);
  else if (name === "claim-faction") res = claimFaction(state, arg);
  else if (name === "found-corps") res = foundCorps(state);
  else if (name === "corps-up") res = raiseCorps(state);
  else if (name === "corps-tech") res = raiseCorpsTech(state, arg);
  else if (name === "harvest") res = harvestCorps(state);
  else if (name === "open-general") { view.gid = arg; open("drill"); }
  else if (name === "fight") {
    res = campaignFight(state, arg);
    if (res?.ok) {
      view.back = view.screen;
      view.modal = null;
      view.screen = "battle";
      view.play = { i: 0, acc: 0, paused: false, speed: 1, done: false };
    }
  } else if (name === "pause") {
    if (view.play) view.play.paused = !view.play.paused;
  } else if (name === "speed") {
    if (view.play) view.play.speed = view.play.speed === 1 ? 2 : view.play.speed === 2 ? 3 : 1;
  } else if (name === "skip") {
    if (view.play && state.result) {
      view.play.i = state.result.events.length;
      view.play.done = true;
    }
  } else if (name === "replay") {
    const snap = state.reports[Number(arg)]?.snapshot;
    if (!snap?.events?.length) say("这份战报没有可回放的过程");
    else {
      state.result = JSON.parse(JSON.stringify(snap));
      view.back = "city";
      view.screen = "battle";
      view.modal = null;
      view.play = { i: 0, acc: 0, paused: false, speed: 1, done: false };
    }
  } else if (name === "leave-battle") {
    dismissResult(state);
    view.play = null;
    view.screen = view.back || "city";
  } else if (name === "export") {
    const area = document.querySelector("[name=savejson]");
    if (area) area.value = JSON.stringify(state);
    say("存档已填入文本框");
    return;
  } else if (name === "import") {
    try {
      state = revive(JSON.parse(readField(app, "savejson")));
      persist();
      say("存档已导入");
    } catch {
      say("这份存档读不了");
    }
  } else if (name === "reset") {
    localStorage.removeItem(KEY);
    state = null;
    view.mode = "title";
    view.modal = null;
  } else if (name === "unequip") res = unequip(state, arg, arg2);

  if (res?.error) say(res.error);
  else if (res?.text) say(res.text);
  else if (res?.ok && view.toast && name !== "bench") view.toast = "";
  if (name === "mine" || name === "subdue" || name === "npc-farm" || name === "attack-lord" || name === "nation-war" || name === "corps-war") {
    if (res?.ok && state.result) {
      view.back = view.screen;
      view.screen = "battle";
      view.play = { i: 0, acc: 0, paused: false, speed: 1, done: false };
      view.modal = null;
    }
  }
  persist();
  draw();
}

let pointerHeld = false;
app.addEventListener("pointerdown", () => { pointerHeld = true; });
app.addEventListener("pointerup", () => { pointerHeld = false; });
app.addEventListener("pointercancel", () => { pointerHeld = false; });

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button || !app.contains(button)) return;
  brush();
  act(button.dataset.act, button.dataset.arg || "", button.dataset.arg2 || "", button.dataset.arg3 || "", button);
});

app.addEventListener("input", (event) => {
  if (event.target?.name === "lord") view.lordName = event.target.value;
});

function frame() {
  if (view.mode !== "play" || !state || pointerHeld) return;
  const { notes } = tick(state, Date.now());
  let structural = notes.length > 0;
  if (view.screen === "battle" && view.play && !view.play.paused && !view.play.done && state.result) {
    view.play.acc += 250 * (view.play.speed || 1);
    if (view.play.acc >= 680) {
      view.play.acc = 0;
      view.play.i += 1;
      if (view.play.i >= state.result.events.length) view.play.done = true;
      structural = true;
    }
  }
  const clockMoved = state.abs !== seenAbs;
  seenAbs = state.abs;
  if (structural || (clockMoved && view.modal)) {
    persist();
    draw();
  } else if (clockMoved) {
    persist();
    patch(app, state);
  }
}

draw();
window.addEventListener("resize", fitCanvas);
setInterval(frame, 250);
