import { GENERAL, NODES } from "./data.js";
import { REAL_MS_PER_GAME_MIN } from "./formulas.js";
import { render, patch, readField } from "./ui.js";
import {
  abandonMine, arm, attackLord, boostMagic, buy, buyMall, campaignFight, cancelJob, chooseNation,
  claimDaily, claimFaction, claimMain, claimSalary, claimSecretary, clearCooldown, conquerFarm, conquerMine, corpsWar, createGame,
  cultivate, delegate, hunt, inspireCorps, nationWar, postChat, setTruce, upgradeBadge,
  describeEnhance, describeForm, describeTech, describeTrade, dismissResult, dropFarm, enchantItem, enhanceItem, enqueueBuild, enqueueForm, enqueueTech,
  equip, foundCorps, harvestCorps, investCity, levy, openTrainer, pickForm, place, raiseCorps,
  raiseCorpsTech, rebirth, refillTroops, releaseVassal, relocate, resolveLevy, revive,
  recruitGeneral, rush, sell, sendCaravan, startWeave, stopTrain, subdueVassal, takePlot, tick, tradeFood,
  train,   unequip, upgradeSecretary, volunteers,
} from "./state.js";

// The self-contained review build supplies one post-洛阳 save. Both new
// campaigns share that army. A fresh game and the live save are independent.
const sample = document.getElementById("campaign-sample")?.textContent;
const KEY = sample ? "xiongshi-jiuzhou-preview-v2" : "xiongshi-jiuzhou-v2";
const TRIAL_KEY = KEY + "-campaign";
const app = document.querySelector("#app");
let resetNotice = "";
const session = new Map();

function loadSlot(key) {
  try {
    const raw = session.get(key) || localStorage.getItem(key);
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
  resetNotice,
};

let seenAbs = state?.abs ?? 0;

function persist() {
  if (!state) return;
  const key = view.trial ? TRIAL_KEY : KEY;
  const raw = JSON.stringify(state);
  session.set(key, raw);
  try {
    localStorage.setItem(key, raw);
  } catch {
    view.resetNotice = "进度只在本次打开时保留。";
  }
}

function enter(save, front) {
  state = save;
  view.trial = Boolean(front);
  view.mode = "play";
  view.creating = false;
  view.screen = front ? "campaign" : "city";
  view.faction = front || "huangjin";
  view.gid = state.mainGeneral;
  view.tab = "train";
  view.tools = view.hideAdvisor = view.highlightArm = false;
  view.modal = view.play = view.confirm = view.item = view.placeGid = null;
  seenAbs = state.abs;
  say("");
  persist();
  draw();
}

function title() {
  state = loadSlot(KEY);
  view.mode = "title";
  view.trial = view.creating = false;
  view.modal = view.play = view.confirm = null;
  view.trialSave = sample ? loadSlot(TRIAL_KEY) : null;
  say("");
  draw();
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

function say(text, act = "") {
  view.toast = text || "";
  view.toastAct = text && act ? act : "";
}

function open(name, id) {
  view.modal = { name, id: id || null };
}

function act(name, arg, arg2, arg3, button) {
  let res = null;
  if (name === "pick") { view.pick = arg; draw(); return; }
  if (name === "new-lord") { view.creating = true; draw(); return; }
  if (name === "title") { if (view.mode === "play") persist(); title(); return; }
  if (name === "trial" && sample && ["gongsun", "xiaoshi"].includes(arg)) {
    enter(view.trialSave || revive(JSON.parse(sample)), arg);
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

  if (name === "confirm-no") {
    view.confirm = null;
    persist();
    draw();
    return;
  }
  if (name === "confirm-yes" && view.confirm) {
    const pending = view.confirm;
    view.confirm = null;
    view.skipConfirm = true;
    act(pending.name, pending.arg, pending.arg2, pending.arg3);
    view.skipConfirm = false;
    return;
  }

  if (name !== "bench") say("");
  if (name === "close") view.modal = null;
  else if (name === "open") open(arg);
  else if (name === "open-drill") open("drill");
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
  else if (name === "clear-cd") res = clearCooldown(state, arg);
  else if (name === "recruit") res = recruitGeneral(state, arg);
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
  else if (name === "rest" && sample && view.trial && !state.result) {
    if (!view.skipConfirm) {
      view.confirm = { name, title: "休整一日", detail: "试玩专用。游戏内推进一天，军令、训练和资源按正常规则结算。" };
    } else {
      tick(state, state.lastReal + 1440 * REAL_MS_PER_GAME_MIN);
      state.lastReal = Date.now();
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
      else { view.confirm = { ...preview, name, arg, arg2, arg3 }; persist(); draw(); return; }
    } else res = enqueueTech(state, arg);
  } else if (name === "research-form") {
    if (!view.skipConfirm) {
      const formPreview = describeForm(state, arg);
      if (!formPreview.ok) res = formPreview;
      else { view.confirm = { ...formPreview, name, arg, arg2, arg3 }; persist(); draw(); return; }
    } else res = enqueueForm(state, arg);
  }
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
  else if (name === "bench") {
    const placed = Object.values(state.formation.slots).includes(arg);
    if (placed) res = place(state, arg, 0);
    else { view.placeGid = arg; say(`下一次点格子，放入${GENERAL[arg]?.name || "这名将领"}`); }
  } else if (name === "slot") {
    if (!view.placeGid) say("先点一名将领");
    else res = place(state, view.placeGid, Number(arg));
  } else if (name === "arm") {
    res = arm(state);
    if (res?.ok) view.highlightArm = false;
  }
  else if (name === "buy") res = buy(state, arg);
  else if (name === "sell") res = sell(state, arg);
  else if (name === "select-item") view.item = arg;
  else if (name === "enhance") {
    if (!view.skipConfirm) {
      const preview = describeEnhance(state, arg);
      if (!preview.ok) res = preview;
      else { view.confirm = { ...preview, name, arg, arg2, arg3 }; persist(); draw(); return; }
    } else res = enhanceItem(state, arg);
  }
  else if (name === "magic") res = boostMagic(state);
  else if (name === "enchant") res = enchantItem(state, arg, Number(arg2));
  else if (name === "delegate") res = delegate(state, arg, Number(arg2 || 1));
  else if (name === "trade") {
    const qty = Number(readField(app, "qty") || 0);
    const dir = arg === "sell" ? "sell" : "buy";
    if (!view.skipConfirm) {
      const preview = describeTrade(state, dir, qty, arg === "black");
      if (!preview.ok) res = preview;
      else { view.confirm = { ...preview, name, arg, arg2, arg3 }; persist(); draw(); return; }
    } else res = tradeFood(state, dir, qty, arg === "black");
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
  } else if (name === "leave-battle" || name === "next-battle") {
    const last = state.result;
    dismissResult(state);
    view.play = null;
    view.screen = view.back || "city";
    if (name === "next-battle" && last?.nodeId && !last.replay) {
      const next = last.win ? NODES.find(n => n.req.includes(last.nodeId) && n.faction === view.faction) : null;
      if (!last.win || next) open("node", next?.id || last.nodeId);
      else open("chapter");
    }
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
    if (!window.confirm("确认清除当前存档并返回标题？")) return;
    const key = view.trial ? TRIAL_KEY : KEY;
    session.delete(key);
    try { localStorage.removeItem(key); } catch { /* memory-only browser */ }
    title();
    return;
  } else if (name === "unequip") res = unequip(state, arg, arg2);

  if (res?.error) say(res.error, res.error.includes("设为默认") ? "open-form" : "");
  else if (res?.text) say(res.text);
  else if (res?.ok && view.toast && name !== "bench") {
    view.toast = "";
    view.toastAct = "";
  }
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

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button || !app.contains(button)) return;
  act(button.dataset.act, button.dataset.arg || "", button.dataset.arg2 || "", button.dataset.arg3 || "", button);
});

app.addEventListener("input", (event) => {
  if (event.target?.name === "lord") view.lordName = event.target.value;
});

function frame() {
  if (view.mode !== "play" || !state) return;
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
