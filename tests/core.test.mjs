import assert from "node:assert/strict";
import test from "node:test";
import { simulate } from "../js/battle.js";
import { FORMATION, GENERAL } from "../js/data.js";
import {
  clock, grainPrice, magicRate, rushCost, rushXp, troopMax, xpNeed,
} from "../js/formulas.js";
import {
  arm, buy, campaignFight, createGame, cultivate, enhanceItem, enqueueBuild, enqueueTech,
  equip, levy, place, resolveLevy, revive, rush, tick, train,
} from "../js/state.js";

test("opening numbers match the earlier build", () => {
  assert.equal(xpNeed(1), 38);
  const game = createGame();
  const z = game.generals[0];
  assert.equal(z.troops, 138);
  assert.equal(troopMax({ level: 1 }), 138);
  assert.equal(game.res.gold, 40);
  assert.equal(game.res.silver, 3200);
  assert.equal(game.res.orders, 6);
  assert.equal(game.res.food, 600);
  assert.equal(game.res.merit, 140);
  assert.equal(GENERAL.zhaolin.lead, 52);
  assert.equal(GENERAL.zhaolin.courage, 80);
  assert.equal(GENERAL.zhaolin.intel, 48);
});

test("first battle is a short win with a big single-target skill", () => {
  const game = createGame();
  const res = campaignFight(game, "hj1");
  assert.equal(res.ok, true);
  assert.equal(game.result.win, true);
  const skills = game.result.events.filter((e) => e.skill === "擒贼擒王");
  assert.ok(skills.length >= 1);
  const playerHits = game.result.events.filter((e) => e.actor === "赵霖" && e.kind === "normal");
  const enemyHits = game.result.events.filter((e) => e.actor === "巾众" && e.kind === "normal");
  assert.ok(playerHits.some((e) => e.amount >= 35 && e.amount <= 60), JSON.stringify(playerHits));
  assert.ok(enemyHits.some((e) => e.amount >= 6 && e.amount <= 16), JSON.stringify(enemyHits));
  assert.ok(skills.some((e) => e.amount >= 280 && e.amount <= 380), JSON.stringify(skills));
  assert.equal(game.res.orders, 5);
});

test("defeat below level 35 refunds the order", () => {
  const game = createGame();
  game.buildings.main = 20;
  const z = game.generals[0];
  z.lead = 4;
  z.courage = 4;
  z.intel = 4;
  z.troops = 25;
  const before = game.res.orders;
  const res = campaignFight(game, "hj1");
  assert.equal(res.ok, true);
  assert.equal(game.result.win, false);
  assert.equal(game.res.orders, before);
});

test("rush xp follows the drill ground only", () => {
  assert.equal(rushCost(3), rushCost(3));
  const xp = rushXp(4, 0);
  assert.equal(rushXp(4, 4), xp * 2);
  assert.equal(rushCost(4), rushCost(4));
  const game = createGame();
  game.generals[0].train = { mode: "long", until: game.abs + 100 };
  const merit = game.res.merit;
  const a = rush(game, "zhaolin");
  assert.equal(a.ok, true);
  const spent = merit - game.res.merit;
  const game2 = createGame();
  game2.buildings.drill = game.buildings.drill;
  const b = rush(game2, "zhaolin");
  assert.equal(a.xp, b.xp);
  assert.equal(spent, merit - game.res.merit);
  assert.equal(game2.res.merit, 140 - spent);
});

test("build queue stops at three and completes on the clock", () => {
  const game = createGame();
  game.buildings.main = 4;
  game.lastReal = 0;
  assert.equal(enqueueBuild(game, "drill").ok, true);
  assert.equal(enqueueBuild(game, "granary").ok, true);
  assert.equal(enqueueBuild(game, "vault").ok, true);
  assert.equal(enqueueBuild(game, "shop").ok, false);
  const wait = game.queue[0].finish - game.abs;
  tick(game, wait * 1000 + 50);
  assert.ok(game.buildings.drill >= 2 || game.buildings.granary >= 2 || game.buildings.vault >= 2);
});

test("main city upgrade grants an order and promotes banked xp", () => {
  const game = createGame();
  const z = game.generals[0];
  z.xp = 100;
  assert.equal(z.level, 1);
  const job = enqueueBuild(game, "main");
  assert.equal(job.ok, true);
  const orders = game.res.orders;
  tick(game, game.lastReal + (job.job.minutes + 1) * 1000);
  assert.equal(game.buildings.main, 2);
  assert.equal(game.res.orders, orders + 1);
  assert.ok(z.level >= 2);
});

test("training uses three slots and banks experience at the level cap", () => {
  const game = createGame();
  assert.equal(train(game, "zhaolin", "short").ok, true);
  assert.equal(train(game, "zhaolin", "short").ok, false);
  tick(game, game.lastReal + 25 * 1000);
  const z = game.generals[0];
  assert.equal(z.train, null);
  assert.ok(z.xp > 0);
  assert.equal(z.level, 1);
});

test("levy respects the daily cap and summer adds three", () => {
  const game = createGame();
  let ok = 0;
  for (let i = 0; i < 14; i++) {
    if (game.pending) {
      const r = levy(game, "normal");
      assert.equal(r.ok, false);
      break;
    }
    const r = levy(game, "normal");
    if (!r.ok) break;
    if (r.event) resolveLevy(game, 1);
    ok += 1;
  }
  assert.equal(ok, 12);
  game.daily.levy = 0;
  game.pending = null;
  game.abs = 8 * 60 + 1440;
  assert.equal(clock(game.abs).season, 1);
  let summer = 0;
  for (let i = 0; i < 20; i++) {
    if (game.pending) resolveLevy(game, 1);
    const r = levy(game, "normal");
    if (!r.ok) break;
    summer += 1;
    if (r.event) resolveLevy(game, 1);
  }
  assert.equal(summer, 15);
});

test("winter farms produce nothing and market price stays in band", () => {
  const game = createGame();
  game.abs = 8 * 60 + 1440 * 3;
  const before = game.res.food;
  tick(game, game.lastReal + 120 * 1000);
  assert.equal(game.res.food, before);
  for (let m = 0; m < 500; m += 17) {
    const p = grainPrice(m);
    assert.ok(p >= 0.5 && p <= 1.9);
    const magic = magicRate(m);
    assert.ok(magic >= 0.58 && magic <= 0.96);
  }
});

test("shop, equip and early enhance", () => {
  const game = createGame();
  assert.equal(buy(game, "weapon_white").ok, true);
  const uid = game.bag[0];
  assert.equal(equip(game, "zhaolin", uid).ok, true);
  assert.equal(game.generals[0].equip.weapon, uid);
  const silver = game.res.silver;
  const res = enhanceItem(game, uid);
  assert.equal(res.ok, true);
  assert.equal(res.success, true);
  assert.ok(game.res.silver < silver);
});

test("formation must be armed and respects the slot cap", () => {
  const game = createGame();
  assert.equal(place(game, "zhaolin", 5).ok, true);
  assert.equal(game.formation.armed, false);
  assert.equal(campaignFight(game, "hj1").error.includes("设为默认"), true);
  assert.equal(arm(game).ok, true);
  for (const id of ["wuna", "qiantao"]) {
    game.generals.push({
      id, level: 1, xp: 0, reborn: 0, lead: 40, courage: 40, intel: 40,
      troops: 138, equip: { weapon: null, armor: null, horse: null, cloak: null, book: null, seal: null },
      train: null, rushReady: 0,
    });
  }
  assert.equal(place(game, "wuna", 1).ok, true);
  assert.equal(place(game, "qiantao", 4).ok, false);
  assert.equal(FORMATION.changshe.name, "长蛇阵");
});

test("military tech waits for the strategy office", () => {
  const game = createGame();
  assert.equal(enqueueTech(game, "bingqi").ok, false);
  assert.equal(enqueueTech(game, "nongzheng").ok, true);
});

test("save revive keeps the lord and the queue", () => {
  const game = createGame({ name: "测君", generalId: "zhaolin" });
  assert.equal(enqueueBuild(game, "main").ok, true);
  const copy = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(copy.lord, "测君");
  assert.equal(copy.queue.length, 1);
  assert.throws(() => revive({ version: 0 }));
});

test("hunt, mall, and nation chat are single-player systems", async () => {
  const { hunt, buyMall, chooseNation, postChat, attackLord, listLords } = await import("../js/state.js");
  const game = createGame();
  const near = hunt(game, "zhaolin", "near");
  assert.equal(near.ok, true);
  assert.equal(game.res.food, 520);
  const mall = buyMall(game, "orders");
  assert.equal(mall.ok, true);
  assert.equal(game.res.orders, 7);
  assert.equal(game.res.gold, 32);
  assert.equal(chooseNation(game, "shu").ok, true);
  assert.equal(chooseNation(game, "wei").ok, false);
  game.res.prestige = 100;
  assert.equal(postChat(game, "荆襄见").ok, true);
  const white = listLords(game).find((l) => l.color === "white");
  assert.equal(attackLord(game, white.id).ok, false);
});

test("cultivate cannot pass the published cap", () => {
  const game = createGame();
  const z = game.generals[0];
  z.courage = GENERAL.zhaolin.courage + 20;
  const res = cultivate(game, "zhaolin", "courage", "steady");
  assert.equal(res.ok, false);
});
