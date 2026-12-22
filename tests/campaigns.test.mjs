import test from 'node:test';
import assert from 'node:assert/strict';
import { NODES, NODE, FACTION_REWARDS } from '../js/data.js';
import * as game from '../js/state.js';
import { render, applyPlayback } from '../js/ui.js';
import { marchToNations, play, prepareFront } from './fixtures/campaign.mjs';

const fronts = { gs: 'gongsun', xs: 'xiaoshi' };
const unlocks = { gs18: 'gongsunzan', xs8: 'jiaxu', xs17: 'caiyan', xs18: 'huatuo' };
const restore = s => game.revive(JSON.parse(JSON.stringify(s)));
const onMap = (faction, node) => ({
  mode: 'play', screen: 'campaign', faction, trial: true, preview: true,
  modal: node ? { name: 'node', id: node } : null,
});

test('each new front has 19 linked battles, distinct positions and a nation gate', () => {
  const s = marchToNations();
  for (const [prefix, faction] of Object.entries(fronts)) {
    const nodes = NODES.filter(n => n.faction === faction);
    assert.equal(nodes.length, 19);
    assert.equal(nodes.at(-1).kind, 'legion');
    assert.match(game.campaignFight(s, prefix + 1).error, /选定/);
    nodes.forEach((node, i) => {
      assert.equal(node.id, prefix + (i + 1));
      assert.deepEqual(node.req, i ? [nodes[i-1].id] : []);
      assert.equal(new Set(node.enemies.map(e => e.pos)).size, node.enemies.length);
    });
  }
  for (const [nation, home] of Object.entries({wei:'beiping', shu:'jianning', wu:'wu'})) {
    const branch = restore(s);
    assert.ok(game.chooseNation(branch, nation).ok);
    assert.equal(branch.region, home);
    for (const prefix of Object.keys(fronts)) {
      assert.equal(game.campaignBlock(branch, prefix + 1), '');
      assert.match(game.campaignFight(branch, prefix + 2).error, /前路未清/);
      assert.ok(!game.claimFaction(branch, fronts[prefix]).ok);
    }
  }
});

for (const [nation, order] of [['wei', ['gs', 'xs']], ['shu', ['xs', 'gs']], ['wu', ['gs', 'xs']]]) {
  test(nation + ' can finish both campaigns and claim each reward once through normal play', () => {
    let s = prepareFront(nation, 12, true);
    assert.equal(Object.keys(s.formation.slots).length, 3);
    for (const prefix of order) {
      const faction = fronts[prefix];
      for (let i = 1; i <= 19; i++) {
        const id = prefix + i;
        if (i === 10) s = restore(s);
        const html = render(s, onMap(faction, id));
        assert.ok(html.includes('data-act="fight" data-arg="' + id + '"'));
        assert.ok(!html.includes('4 到 6'));
        play(s).act('campaignFight', id);
        const r = s.result;
        assert.ok(r.win, id);
        assert.equal(r.offer, unlocks[id] ?? null);
        const replay = applyPlayback(r, r.events.length);
        assert.ok(replay.right.every(u => u.hp === 0), id);
        assert.ok(replay.left.some(u => u.hp > 0), id);
        assert.ok(render(s, { mode: 'play', screen: 'battle', faction }).includes('胜利'));
        game.dismissResult(s);
        if (unlocks[id]) {
          assert.ok(s.offers[unlocks[id]]);
          assert.match(game.campaignFight(s, id).error, /已破/);
        }
      }
      assert.ok(game.factionDone(s, faction));
      play(s).act('claimFaction', faction);
      const gear = FACTION_REWARDS[faction].gear;
      assert.equal(s.items[s.bag.at(-1)].tpl, gear);
      assert.ok(!game.claimFaction(s, faction).ok);
      assert.equal(s.bag.filter(k => s.items[k].tpl === gear).length, 1);
    }
    assert.equal(s.stats.wins, 89);
    assert.equal(s.stats.battles, 89);
    assert.equal(game.currentQuest(s)?.id, "advanceSouth");
    for (const id of Object.values(unlocks)) {
      play(s).act('recruitGeneral', id);
      assert.ok(!game.recruitGeneral(s, id).ok);
    }
  });
}

test('trial pair can finish either route first, including a cheap retry', () => {
  const start = prepareFront();
  for (const order of [['gs','xs'], ['xs','gs']]) {
    const s = restore(start);
    const { act, wait } = play(s);
    for (const prefix of order) {
      for (let i = 1; i <= 19; ++i) {
        const id = prefix + i;
        let won = false;
        for (let j = 0; j < 4 && !won; j++) {
          if (game.campaignBlock(s, id).includes('冷却') || !(s.freeCampaign || s.res.orders)) wait(1440);
          const orders = s.res.orders + s.freeCampaign;
          act('campaignFight', id);
          const r = s.result;
          won = r.win;
          assert.ok(!r.draw, id);
          if (!r.win) assert.equal(s.res.orders + s.freeCampaign, orders);
          if (id === 'xs17') {
            assert.ok(r.events.some(e => e.actor === '蔡琰' && e.target === '韩馥'));
            assert.ok(r.events.some(e => e.actor === '韩馥' && e.amount > 0));
          }
          if (id === 'xs18') {
            const heals = r.events.filter(e => e.kind === 'heal');
            assert.ok(heals.length <= 2 && heals.every(e => e.amount > 0));
            assert.ok(r.events.some(e => e.actor === '华佗' && e.kind !== 'heal' && e.amount > 0));
          }
          game.dismissResult(s);
        }
        assert.ok(won, id);
      }
    }
    assert.equal(s.stats.wins, 89);
  }
});

test('old snapshots with the same enemy on both flanks replay independently', () => {
  const s = prepareFront();
  const { clear, act } = play(s);
  clear('gs', 1, 12);
  act('campaignFight', 'gs13');
  const r = s.reports[0].snapshot;
  assert.equal(new Set(r.right.map(u => u.uid)).size, 3);
  for (const u of r.right) delete u.uid;
  const first = r.events.findIndex(e => e.amount && e.targetId.includes('@'));
  const frame = applyPlayback(r, first + 1);
  assert.equal(frame.right.filter(u => u.hp < u.maxHp).length, 1);
  assert.ok(applyPlayback(r, r.events.length).right.every(u => !u.hp));
  assert.ok(r.right.every(u => u.hp === u.maxHp));
});

test('a failed first attempt cannot exhaust an elite for the day or grant loot', () => {
  const s = prepareFront();
  const { clear, wait } = play(s);
  clear('gs', 1, 3);
  // Force an understrength unit for the isolated retry regression.
  s.buildings.main = 16;
  s.generals.forEach(g => { g.troops = 1; });
  for (let i = 0; i < 4; ++i) {
    const bag = s.bag.length;
    assert.ok(game.campaignFight(s, 'gs4').ok);
    assert.ok(!s.result.win);
    assert.equal(s.bag.length, bag);
    assert.equal(s.eliteUses.gs4 || 0, 0);
    game.dismissResult(s);
    wait(4);
    s.generals.forEach(g => { g.troops = 1; });
  }
  s.generals.forEach(g => { g.troops = game.maxTroops(s, g); });
  for (let i = 1; i <= 3; ++i) {
    play(s).fight('gs4');
    assert.equal(s.eliteUses.gs4, i);
    wait(4);
  }
  assert.match(game.campaignBlock(s, 'gs4'), /次数已尽/);
  assert.equal(s.bag.filter(uid => s.items[uid].tpl === 'weapon_blue').length, 1);
});

test('wounded armies above the casualty threshold cannot recover by attacking again', () => {
  const s = prepareFront();
  s.buildings.main = 16;
  for (const g of s.generals) g.troops = 155;
  play(s).act('campaignFight', 'xs1');
  const frame = applyPlayback(s.result, s.result.events.length);
  for (const g of s.generals) {
    const u = frame.left.find(u => u.id === g.id);
    assert.equal(g.troops, u.hp);
    assert.ok(g.troops <= 155);
  }
});
