import assert from "node:assert/strict";
import test from "node:test";
import { GENERALS } from "../js/data.js";
import { statCap } from "../js/formulas.js";
import {
  accelerateJob, campaignFight, claimAchievement, claimDaily, claimOnline, claimSign, createGame, cultivate, dismissResult, enqueueBuild, levy, revive,
} from "../js/state.js";

test("sign-in pays once per day and keeps the opening purse until claimed", () => {
  const game = createGame();
  assert.equal(game.res.silver, 3200);
  const first = claimSign(game);
  assert.equal(first.ok, true);
  assert.equal(game.res.silver, 3400);
  assert.equal(game.sign.streak, 1);
  const again = claimSign(game);
  assert.equal(again.ok, false);
  assert.equal(game.res.silver, 3400);
});

test("online reward waits for presence and does not count twice", () => {
  const game = createGame();
  assert.equal(claimOnline(game, "m1").ok, false);
  game.online.sec = 60;
  const got = claimOnline(game, "m1");
  assert.equal(got.ok, true);
  assert.equal(game.res.food, 800);
  assert.equal(claimOnline(game, "m1").ok, false);
  assert.equal(game.res.food, 800);
});

test("starter dailies can be claimed after the matching action", () => {
  const game = createGame();
  assert.ok(game.daily.tasks.some((t) => t.id === "s-levy"));
  levy(game, "normal");
  const claim = claimDaily(game, "s-levy");
  assert.equal(claim.ok, true);
  assert.equal(game.res.merit, 148);
  assert.equal(claimDaily(game, "s-levy").ok, false);
});

test("gold acceleration finishes a queued building", () => {
  const game = createGame();
  game.buildings.main = 4;
  const queued = enqueueBuild(game, "drill");
  assert.equal(queued.ok, true);
  const before = game.res.gold;
  const speed = accelerateJob(game, game.queue[0] ? game.queue[0].id : queued.job.id);
  assert.equal(speed.ok, true);
  assert.equal(game.queue.length, 0);
  assert.equal(game.buildings.drill, 2);
  assert.ok(game.res.gold < before);
  assert.ok(game.res.gold >= 0);
});

test("an older save migrates without touching the lord or the purse", () => {
  const game = createGame();
  game.version = 1;
  delete game.sign;
  delete game.online;
  delete game.achievements;
  delete game.settings;
  game.daily.tasks = null;
  const back = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(back.version, 2);
  assert.equal(back.lord, game.lord);
  assert.equal(back.res.gold, 40);
  assert.equal(back.res.silver, 3200);
  assert.equal(back.generals[0].id, "zhaolin");
  assert.ok(back.sign);
  assert.ok(back.daily.tasks.length >= 1);
});

test("a deed pays once after the condition is met", () => {
  const game = createGame();
  assert.equal(claimAchievement(game, "firstblood").ok, false);
  game.stats.wins = 1;
  assert.equal(claimAchievement(game, "firstblood").ok, true);
  assert.equal(game.res.merit, 150);
  assert.equal(claimAchievement(game, "firstblood").ok, false);
});

test("every starter can be cultivated and can finish that daily", () => {
  for (const hero of GENERALS.filter((g) => g.starter)) {
    const game = createGame({ generalId: hero.id, name: "测君" });
    const gen = game.generals[0];
    const stat = ["lead", "courage", "intel"].find((key) => gen[key] < statCap(gen.level, "steady", hero[key]));
    assert.ok(stat, hero.id);
    const before = gen[stat];
    const trained = cultivate(game, hero.id, stat, "steady");
    assert.equal(trained.ok, true, trained.error);
    assert.ok(gen[stat] > before);
    assert.equal(claimDaily(game, "s-cultivate").ok, true);
  }
});

test("reloading a save keeps the purse and does not start a new game", () => {
  const game = createGame({ name: "测君" });
  game.res.silver = 2222;
  const back = revive(JSON.parse(JSON.stringify(game)));
  assert.equal(back.res.silver, 2222);
  assert.equal(back.lord, "测君");
  assert.equal(back.generals[0].id, game.generals[0].id);
});

test("battle rewards wait until the result is dismissed", () => {
  const game = createGame();
  const merit = game.res.merit;
  const fought = campaignFight(game, "hj1");
  assert.equal(fought.ok, true);
  assert.equal(game.res.merit, merit);
  dismissResult(game);
  assert.ok(game.res.merit > merit);
});
