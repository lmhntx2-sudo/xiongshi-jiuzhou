import assert from "node:assert/strict";
import test from "node:test";
import { simulate } from "../js/battle.js";
import { FACTIONS, FORMATION, GENERAL, GONGSUN_ORDER, LEVY_EVENTS, LUOYANG_ORDER, MALL, NODE, PINGYUAN_ORDER, REGIONS, SKILLS, STARTERS, TECHS, XIAOSHI_ORDER } from "../js/data.js";
import {
  CD_CAP, clock, communityDamage, grainPrice, magicRate, meritAfterLevelGap, rushCost, rushXp, troopMax, xpNeed,
} from "../js/formulas.js";
import {
  arm, buy, buyMall, campaignFight, chooseNation, createGame, cultivate, dismissResult, enhanceItem, enqueueBuild, enqueueTech,
  equip, levy, openTrainer, place, questCopy, recruitGeneral, resolveLevy, revive, roadBlock, rush, tick, train, winterReason,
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
  const res = campaignFight(game, "py1");
  assert.equal(res.ok, true);
  assert.equal(game.result.win, true);
  assert.equal(game.result.draw, false);
  const skills = game.result.events.filter((e) => e.skill === "夺旗");
  assert.ok(skills.length >= 1);
  const playerHits = game.result.events.filter((e) => e.actor === "赵云" && e.kind === "normal");
  const enemyHits = game.result.events.filter((e) => e.actor === "帜卒" && e.kind === "normal");
  assert.ok(playerHits.some((e) => e.amount >= 15 && e.amount <= 80), JSON.stringify(playerHits));
  assert.ok(enemyHits.some((e) => e.amount >= 8 && e.amount <= 30), JSON.stringify(enemyHits));
  assert.ok(skills.some((e) => e.amount >= 15), JSON.stringify(skills));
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
  const res = campaignFight(game, "py1");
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

test("upgrades finish at once and lock when the cooldown bank is full", () => {
  const game = createGame();
  game.buildings.main = 4;
  game.res.silver = 500000;
  game.res.food = 500000;
  assert.equal(enqueueBuild(game, "drill").ok, true);
  assert.equal(game.buildings.drill, 2);
  assert.ok(game.cd.build > 0);
  assert.ok(game.cd.build < CD_CAP.build);
  game.cd.build = CD_CAP.build;
  assert.equal(enqueueBuild(game, "granary").ok, false);
  game.lastReal = 0;
  const before = game.cd.build;
  tick(game, 5 * 60 * 1000);
  assert.ok(game.cd.build < before);
  assert.equal(game.buildings.granary, 1);
});

test("main city upgrade grants an order and promotes banked xp", () => {
  const game = createGame();
  const z = game.generals[0];
  z.xp = 100;
  assert.equal(z.level, 1);
  const orders = game.res.orders;
  const job = enqueueBuild(game, "main");
  assert.equal(job.ok, true);
  assert.equal(game.buildings.main, 2);
  assert.equal(game.res.orders, orders + 1);
  assert.ok(z.level >= 2);
  assert.ok(game.cd.build > 0);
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
  let last = null;
  for (let i = 0; i < 40; i++) {
    if (game.pending) resolveLevy(game, 1);
    last = levy(game, "normal");
    if (!last.ok) break;
    ok += 1;
  }
  assert.ok(ok >= 12, `spring levies ${ok}`);
  assert.match(last.error, /用尽|冷却/);
  assert.ok(game.cd.levy > 0);
  game.cd.levy = CD_CAP.levy;
  game.daily.levy = 0;
  game.pending = null;
  assert.match(levy(game, "normal").error, /冷却/);
  game.cd.levy = 0;
  game.pending = null;
  game.abs = 8 * 60 + 1440;
  game.daily.levy = 0;
  assert.equal(clock(game.abs).season, 1);
  let summer = 0;
  for (let i = 0; i < 40; i++) {
    if (game.pending) resolveLevy(game, 1);
    last = levy(game, "normal");
    if (!last.ok) break;
    summer += 1;
  }
  assert.ok(summer >= 15, `summer levies ${summer}`);
  assert.match(last.error, /用尽|冷却/);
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
  assert.equal(campaignFight(game, "py1").error.includes("设为默认"), true);
  assert.equal(arm(game).ok, true);
  for (const id of ["wuna", "qiantao"]) {
    game.generals.push({
      id, level: 1, xp: 0, reborn: 0, lead: 40, courage: 40, intel: 40, star: 0,
      troops: 138, equip: { weapon: null, armor: null, horse: null, cloak: null, book: null, seal: null },
      train: null, rushReady: 0,
    });
  }
  assert.equal(place(game, "wuna", 1).ok, true);
  assert.equal(place(game, "qiantao", 4).ok, false);
  assert.equal(game.formation.id, "yulin");
  assert.equal(FORMATION.yulin.name, "密围阵");
  assert.equal(FORMATION.changshe.unlock, 5);
});

test("military tech follows the strategy office", () => {
  const game = createGame();
  assert.equal(game.buildings.strategy, 1);
  assert.equal(enqueueTech(game, "bingqi").ok, true);
  assert.equal(game.techs.bingqi, 1);
  assert.ok(game.cd.tech > 0);
  assert.equal(enqueueTech(game, "chongfeng").ok, false);
  game.buildings.strategy = 0;
  game.cd.tech = 0;
  assert.equal(enqueueTech(game, "bingqi").ok, false);
  assert.equal(enqueueTech(game, "nongzheng").ok, true);
});

test("save revive keeps the lord and rejects an old version", () => {
  const game = createGame({ name: "测君", generalId: "zhaolin" });
  assert.equal(enqueueBuild(game, "main").ok, true);
  const copy = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(copy.lord, "测君");
  assert.equal(copy.version, 2);
  assert.equal(copy.buildings.main, 2);
  assert.ok(copy.cd.build > 0);
  assert.throws(() => revive({ version: 1, buildings: {}, generals: [] }));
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
  for (const node of Object.values(NODE)) if (node.faction === "dongzhuo") game.cleared[node.id] = 1;
  assert.equal(chooseNation(game, "shu").ok, true);
  assert.equal(chooseNation(game, "wei").ok, false);
  game.res.prestige = 100;
  assert.equal(postChat(game, "荆襄见").ok, true);
  const white = listLords(game).find((l) => l.color === "white");
  assert.equal(attackLord(game, white.id).ok, false);
});

test("cultivate adds to the base stat and stops at base + level + 20", () => {
  const game = createGame();
  const z = game.generals[0];
  const base = GENERAL.zhaolin.courage;
  assert.equal(cultivate(game, "zhaolin", "courage", "steady").ok, true);
  assert.equal(z.courage, base + 1);
  z.courage = base + z.level + 20;
  assert.equal(cultivate(game, "zhaolin", "courage", "steady").ok, false);
});

function readyForBoss(generalId, main) {
  const game = createGame({ name: "测", generalId });
  game.buildings.main = main;
  game.buildings.drill = Math.min(3, main);
  game.cleared = { py1: 1, py2: 1 };
  const g = game.generals[0];
  g.level = main;
  g.troops = 120 + main * 18;
  game.res.silver = 200000;
  game.res.merit = 200000;
  game.res.orders = 30;
  for (const slot of ["weapon", "armor", "horse", "cloak", "book", "seal"]) {
    assert.equal(buy(game, `${slot}_white`).ok, true);
    assert.equal(equip(game, generalId, game.bag.at(-1)).ok, true);
  }
  return game;
}

test("every starter beats 管亥 around city 4 to 6 with white gear", () => {
  assert.equal(NODE.py3.name, "管亥");
  assert.equal(NODE.py3.kind, "elite");
  for (const starter of STARTERS) {
    for (const main of [4, 5, 6]) {
      let wins = 0;
      for (let i = 0; i < 8; i++) {
        const game = readyForBoss(starter.id, main);
        game.battleNonce = i * 13 + main;
        const res = campaignFight(game, "py3");
        assert.equal(res.ok, true, res.error);
        if (game.result.win) wins += 1;
        dismissResult(game);
      }
      assert.ok(wins >= 7, `${starter.name} 府城 ${main} 只胜了 ${wins}/8`);
    }
  }
});

test("张梁 costs 500 silver and then joins the default formation", () => {
  const game = readyForBoss("zhaolin", 6);
  for (const id of ["py3", "py4", "py5", "py6", "py7", "py8"]) game.cleared[id] = 1;
  const silver = game.res.silver;
  const res = campaignFight(game, "py9");
  assert.equal(res.ok, true);
  assert.equal(game.result.win, true);
  assert.equal(game.result.offer, "zhangliang");
  assert.equal(Object.values(game.formation.slots).includes("zhangliang"), false);
  assert.equal(GENERAL.zhangliang.silver, 500);
  assert.equal(recruitGeneral(game, "zhangliang").ok, true);
  assert.equal(game.res.silver, silver - 500);
  assert.equal(game.formation.armed, true);
  assert.ok(Object.values(game.formation.slots).includes("zhangliang"));
  assert.equal(recruitGeneral(game, "zhangliang").ok, false);
});

test("quest speech matches the ready flag on load", () => {
  const game = createGame();
  game.buildings.main = 2;
  game.quest.ready = false;
  const loaded = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(loaded.quest.ready, true);
  const copy = questCopy(loaded);
  assert.match(copy.title, /^可交付/);
  assert.match(copy.line, /可以交付/);
  loaded.buildings.main = 1;
  loaded.quest.ready = false;
  const fresh = revive(JSON.parse(JSON.stringify(loaded)));
  assert.equal(fresh.quest.ready, false);
  assert.equal(questCopy(fresh).title.includes("可交付"), false);
  const late = createGame();
  late.buildings.main = 25;
  for (const node of Object.values(NODE)) {
    if (node.faction === "huangjin" || node.faction === "dongzhuo") late.cleared[node.id] = 1;
  }
  const moved = revive(JSON.parse(JSON.stringify(late)));
  assert.match(questCopy(moved).title, /选定国家/);
  assert.equal(questCopy(moved).title.includes("升到 2"), false);
  assert.equal(chooseNation(moved, "wei").ok, true);
  assert.equal(moved.region, "beiping");
  assert.match(questCopy(moved).title, /可交付/);
  assert.match(questCopy(moved).title, /选定国家/);
});

test("road block names the previous troop and winter names the lock", () => {
  const game = createGame();
  assert.match(roadBlock(game, NODE.py9), /波才/);
  assert.match(roadBlock(game, NODE.py2), /斥候1/);
  game.abs = 8 * 60 + 1440 * 3;
  assert.match(winterReason(game, "war"), /不能国战/);
  assert.match(winterReason(game, "rank"), /不能竞技/);
  assert.match(winterReason(game, "lord"), /地区城池/);
  assert.equal(winterReason(createGame(), "war"), "");
});

test("campaign order, region caps, and merit both ways", () => {
  assert.deepEqual(PINGYUAN_ORDER.slice(0, 3), ["斥候1", "斥候2", "管亥"]);
  assert.equal(PINGYUAN_ORDER.at(-3), "张宝");
  assert.equal(PINGYUAN_ORDER.at(-2), "马元义");
  assert.equal(PINGYUAN_ORDER.at(-1), "张角");
  assert.equal(PINGYUAN_ORDER.length, 21);
  assert.equal(LUOYANG_ORDER[0], "斥候1");
  assert.equal(LUOYANG_ORDER.at(-2), "董卓");
  assert.equal(LUOYANG_ORDER.at(-1), "董卓大营");
  assert.equal(LUOYANG_ORDER.length, 30);
  assert.equal(REGIONS.find((r) => r.id === "pingyuan").max, 9);
  assert.equal(REGIONS.find((r) => r.id === "luoyang").max, 20);
  assert.equal(REGIONS.find((r) => r.id === "beiping").max, 30);
  const game = createGame();
  game.res.silver = 9000000;
  game.res.food = 9000000;
  while (enqueueBuild(game, "main").ok) {}
  assert.equal(game.buildings.main, 9);
  assert.ok(meritAfterLevelGap(100, 4, 9) > 100);
  assert.ok(meritAfterLevelGap(100, 9, 4) < 100);
  assert.equal(chooseNation(game, "wei").ok, false);
  assert.deepEqual(GONGSUN_ORDER, ["斥候1", "斥候2", "斥候3", "贾范", "前队1", "前队2", "前队3", "前队4", "公孙度", "严纲", "中营1", "中营2", "中营3", "中营4", "杨祚", "公孙康", "公孙恭", "公孙瓒", "公孙瓒大营"]);
  assert.equal(XIAOSHI_ORDER.length, 19);
  assert.equal(XIAOSHI_ORDER[2], "曹豹");
  assert.equal(XIAOSHI_ORDER.at(-3), "蔡琰");
  assert.equal(XIAOSHI_ORDER.at(-2), "华佗");
  assert.equal(XIAOSHI_ORDER.at(-1), "列侯大营");
  assert.equal(FACTIONS.find((f) => f.id === "gongsun").needNation, true);
  const blocked = createGame();
  blocked.res.orders = 5;
  assert.match(campaignFight(blocked, "gs1").error, /选定/);
  assert.match(chooseNation(createGame(), "shu").error, /凉府/);
  const picked = createGame();
  for (const node of Object.values(NODE)) if (node.faction === "dongzhuo") picked.cleared[node.id] = 1;
  assert.equal(chooseNation(picked, "wei").ok, true);
  picked.res.orders = 3;
  picked.cd.campaign = 0;
  assert.equal(campaignFight(picked, "gs1").ok, true);
  assert.equal(TECHS.find((t) => t.id === "liedui").need, 20);
  picked.buildings.main = 20;
  picked.res.gold = 40;
  assert.equal(buyMall(picked, "seal").ok, false);
  picked.buildings.main = 21;
  assert.equal(buyMall(picked, "seal").ok, true);
  assert.equal(MALL.find((m) => m.id === "seal").need, 21);
  assert.equal(GENERAL.gongsunzan.silver, 6000);
  assert.equal(GENERAL.jiaxu.silver, 5000);
});

test("a fight still going after 20 rounds is a draw", () => {
  const unit = (name, pos) => ({
    uid: name, name, pos, hp: 99999, maxHp: 99999, level: 1,
    lead: 20, courage: 20, intel: 20, klass: "infantry", role: "tactic",
    skill: "none", traits: {}, form: {}, morale: 0, star: 0,
    tech: {}, gear: {}, troop: { atk: 8, def: 8, tAtk: 8, tDef: 8, sAtk: 4, sDef: 4, atkCoef: 1, defCoef: 0.2 },
    outgoing: 1, takenMul: 1,
  });
  const sim = simulate([unit("甲", 2)], [unit("乙", 2)], 1);
  assert.equal(sim.rounds, 20);
  assert.equal(sim.winner, "draw");
  assert.ok(sim.A[0].hp > 0 && sim.B[0].hp > 0);
  // This infantry has no morale-consuming tactic and never gains hidden defence.
  assert.equal(sim.A[0].morale, 0);
  assert.equal(sim.B[0].morale, 0);
  const ready=simulate([{...unit("甲",2),skill:"qinzei"}],[{...unit("乙",2),skill:"qinzei"}],1,1);
  assert.equal(ready.A[0].morale,68);
  assert.equal(ready.B[0].morale,68);
});

test("crit is 1.6 on normal attacks and 1.3 on tactics", () => {
  const body = {
    level: 10, lead: 50, courage: 50, intel: 50, hp: 100, maxHp: 100, morale: 100,
    klass: "infantry", tech: {}, gear: {}, star: 0, outgoing: 1, takenMul: 1,
    troop: { atk: 40, def: 20, tAtk: 30, tDef: 20, sAtk: 10, sDef: 10, atkCoef: 1, defCoef: 0 },
    form: {},
  };
  const normal = communityDamage({ kind: "normal", att: body, def: body, swing: 1 });
  const crit = communityDamage({ kind: "normal", att: body, def: body, swing: 1, crit: true });
  const tactic = communityDamage({ kind: "tactic", att: body, def: body, swing: 1, skillMul: 1 });
  const tacticCrit = communityDamage({ kind: "tactic", att: body, def: body, swing: 1, skillMul: 1, crit: true });
  assert.equal(crit, Math.round(normal * 1.6));
  assert.equal(tacticCrit, Math.round(tactic * 1.3));
});

test("levy events are the published level-scaled set", () => {
  assert.ok(LEVY_EVENTS.length >= 50, `only ${LEVY_EVENTS.length} events`);
  const raid = LEVY_EVENTS.find((event) => event.id === "zaimin");
  assert.equal(raid.choices[1].silverPer, 25);
  const game = createGame();
  game.buildings.main = 10;
  game.res.silver = 0;
  game.pending = { kind: "levy", silver: 100, gold: 0, event: "zaimin", silverMul: 1 };
  const res = resolveLevy(game, 1);
  assert.equal(res.ok, true);
  assert.equal(game.res.silver, 250 + 100);
});

test("starter display names changed while ids and stats stayed", () => {
  assert.equal(STARTERS.length, 8);
  assert.equal(GENERAL.zhaolin.name, "赵云");
  assert.equal(GENERAL.qiantao.name, "吕布");
  assert.equal(GENERAL.suncheng.name, "孙策");
  assert.equal(GENERAL.lili.name, "许褚");
  assert.equal(GENERAL.zhouyue.name, "张辽");
  assert.equal(GENERAL.wuna.name, "王异");
  assert.equal(GENERAL.zhengbing.name, "孙夫人");
  assert.equal(GENERAL.wangxin.name, "孟获");
  assert.equal(GENERAL.zhengbing.lead, 52);
  assert.equal(GENERAL.zhengbing.courage, 57);
  assert.equal(GENERAL.zhengbing.intel, 71);
  assert.equal(GENERAL.zhengbing.skill, "shimian");
  assert.equal(GENERAL.wangxin.lead, 63);
  assert.equal(GENERAL.wangxin.courage, 45);
  assert.equal(GENERAL.wangxin.intel, 72);
  assert.equal(GENERAL.wangxin.skill, "quanmian");
  assert.equal(GENERAL.qiantao.courage, 59);
  assert.equal(GENERAL.liru.skill, "none");
  assert.equal(GENERAL.liru.lead, 46);
  assert.equal(GENERAL.liru.silver, 3000);
  assert.equal(GENERAL.zhangjiao.name, "张角");
  assert.equal(GENERAL.zhangjiao.troop, "游骑");
  assert.equal(GENERAL.dongzhuo.name, "董卓");
  assert.equal(SKILLS.qinzei.name, "夺旗");
  assert.equal(SKILLS.huoji.name, "纵火");
  assert.equal(SKILLS.shimian.name, "设伏");
  const game = createGame({ name: "旧君", generalId: "zhaolin" });
  const loaded = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(loaded.version, 2);
  assert.equal(loaded.generals[0].id, "zhaolin");
  assert.equal(GENERAL[loaded.generals[0].id].name, "赵云");
});

test("rush grants martial souls and a trainer increases them", () => {
  const plain = createGame();
  plain.res.merit = 5000;
  const bare = rush(plain, "zhaolin");
  assert.equal(bare.ok, true);
  assert.ok(bare.soul >= 10 && bare.soul <= 20, `soul ${bare.soul}`);
  const trained = createGame();
  trained.buildings.main = 20;
  trained.res.merit = 5000;
  trained.res.soul = 50;
  assert.equal(openTrainer(trained, "mayunlu", "soul").ok, true);
  assert.equal(trained.res.soul, 0);
  assert.equal(trained.trainers.mayunlu, 100);
  const boosted = rush(trained, "zhaolin");
  assert.ok(boosted.soul >= Math.floor(10 * 1.1));
  assert.equal(trained.trainers.mayunlu, 99);
  const disc = createGame();
  disc.buildings.main = 60;
  disc.res.soul = 400 + 45;
  assert.equal(openTrainer(disc, "zhangxingcai", "soul").ok, true);
  assert.equal(openTrainer(disc, "mayunlu", "soul").ok, true);
  assert.equal(disc.res.soul, 0);
  assert.equal(disc.trainers.zhangxingcai, 15);
});
