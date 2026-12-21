import assert from 'node:assert/strict';
import test from 'node:test';
import * as game from '../js/state.js';
import { marchToNations, play } from './fixtures/campaign.mjs';

test('赵衡 can cross 徐晏 at 府城 8 and reach all three nation choices', () => {
  const s = marchToNations();
  for (const [nation, home] of Object.entries({wei:'beiping', shu:'jianning', wu:'wu'})) {
    const branch = structuredClone(s);
    assert.ok(game.chooseNation(branch, nation).ok, nation);
    assert.equal(branch.nation, nation);
    assert.equal(branch.region, home);
  }
});
