import assert from 'node:assert/strict';
import * as game from '../../js/state.js';
import {setSail,riverRest,riverOrder} from '../../js/river.js';
import { CHAPTERS } from '../../js/data.js';
import { readSector } from '../../js/fieldcraft.js';
import { REAL_MS_PER_GAME_MIN } from '../../js/formulas.js';

// Exercise normal player actions. Only the clock is advanced, through tick().
export function play(s) {
  const wait = minutes => game.tick(s, s.lastReal + minutes * REAL_MS_PER_GAME_MIN);
  const take = () => {
    for (let i = 0; s.quest.ready && i < 24; ++i) assert.ok(game.claimMain(s).ok);
  };
  function collect() {
    const r = game.levy(s);
    if (s.pending) assert.ok(game.resolveLevy(s, 0).ok);
    take();
    return r;
  }
  // Wait only through the game clock. All resources, experience and equipment
  // come from ordinary actions. No edits to state, saves, rolls or battle stats.
  function act(operation, ...args) {
    for (let attempt = 0; attempt < 480; ++attempt) {
      const result = game[operation](s, ...args);
      if (result.ok) {
        take();
        return result;
      }
      const message = result.error;
      if (/粮食不足|需要粮食/.test(message)) wait(120);
      else if (/冷却|军令不足/.test(message)) wait(60);
      else if (/银|资源不足/.test(message)) {
        if (!collect().ok) wait(120);
      } else assert.fail([operation, ...args, message].join(' '));
    }
    assert.fail('No progress on ' + operation + ' ' + args);
  }
  function build(key, level) {
    while (s.buildings[key] < level) act('enqueueBuild', key);
  }
  function equip(id) {
    for (const slot of ['weapon', 'armor', 'horse', 'seal']) {
      act('buy', slot + '_white');
      act('equip', id, s.bag.at(-1));
    }
  }
  function train(id, level) {
    const general = s.generals.find(g => g.id === id);
    for (let i = 0; i < 300 && general.level < level; ++i) {
      if (!game.rush(s, id).ok) {
        if (!general.train) act('train', id, 'short');
        wait(20);
      }
    }
    assert.equal(general.level, level, id);
  }
  function fight(id) {
    act('campaignFight', id);
    assert.ok(s.result.win, id + ' failed ' + s.reports[0].lines.join(' / '));
    game.dismissResult(s);
  }
  function clear(map, first, last) {
    for (let i = first; i <= last; ++i) fight(map + i);
  }

  return { act, fight, train, build, equip, clear, wait, take, collect };
}

export function reachLuoyang() {
  const s = game.createGame({name: '连战', generalId: 'zhaolin'});
  const {act, fight, train, build, equip, clear, collect} = play(s);
  const first = 'zhaolin', second = 'zhangliang';
  build('main', 2);
  act('train', first, 'short');
  fight('py1');
  equip(first);
  for (let i = 0; i < 3; ++i) collect();
  build('main', 5);
  build('drill', 3);
  train(first, 5);
  clear('py', 2, 9);
  act('recruitGeneral', second);
  build('main', 8);
  train(first, 8);
  train(second, 8);
  clear('py', 10, 21);
  clear('ly', 1, 4);
  assert.equal(s.buildings.main, 8);
  assert.equal(s.region, 'pingyuan');
  assert.equal(s.formation.slots[2], first);
  assert.equal(s.formation.slots[5], second);
  fight('ly5');
  return s;
}

export function marchToNations() {
  const s=reachLuoyang();
  const {act,build,equip,train,clear}=play(s);
  const first='zhaolin', second='zhangliang';
  act('relocate', 'luoyang');
  build('main', 12);
  build('drill', 8);
  equip(second);
  train(first, 12);
  train(second, 12);
  clear('ly', 6, 30);
  assert.ok(game.factionDone(s, 'dongzhuo'));
  assert.equal(s.stats.battles, 51);
  assert.equal(s.stats.wins, 51);
  return s;
}

export function prepareFront(nation = 'wei', level = 12, third = false) {
  const s = marchToNations();
  const { act, equip, build, train, wait } = play(s);
  act('chooseNation', nation);
  for (const [map, id] of [['huangjin', 'zhangliang'], ['dongzhuo', 'zhaolin']]) {
    act('claimFaction', map);
    act('equip', id, s.bag.at(-1));
  }
  if (third) {
    build('strategy',2);
    act('enqueueForm','yulin');
    act('recruitGeneral', 'zhangjiao');
    equip('zhangjiao');
  }
  build('main', level);
  for (const general of s.generals) train(general.id, level);
  // Rest for one in-game day. Launch with a full order reserve, no active cooldowns.
  wait(1440);
  return s;
}
 
// A real checkpoint for the naval chapter. Win the southern campaigns with
// the three starting officers, paying the same casualties as a regular save.
export function prepareSummit(nation="wei"){
  const s=prepareJiangling(nation);
  for(const [i,lane] of [1,0,2,2,0,1,0,2,1,2,0,1].entries()){
    game.supplyArmy(s);
    assert.ok(game.holdJiangling(s,i,lane,"brace").first);
    game.dismissResult(s);
    assert.ok(game.acceptWorks(s).ok);
  }
  game.supplyArmy(s);
  assert.equal(s.buildings.main,60);
  return s;
}
export function prepareJiangling(nation="wei"){
  const s=prepareRiver(nation);
  assert.ok(setSail(s,"story").ok);
  for(const [site,plan] of [["watch","guard"],["stores","charge"],["bend","arrows"],["locks","guard"],["haven","wind"],["drums","fire"],["vanguard","fire"],["flag","charge"]]){
    if(site==="flag")assert.ok(riverRest(s,"heal").ok);
    assert.ok(riverOrder(s,site,plan).ok);
    if(s.result){
      assert.equal(s.result.win,true,site);
      game.dismissResult(s);
    }
  }
  assert.ok(s.river.best.story);
  assert.ok(game.relocate(s,"jiangling").ok);
  return s;
}

export function prepareRiver(nation="wei",level=16,reverse=false) {
  const s=prepareSouth(nation,level,reverse);
  const {act,wait}=play(s);
  act("place","zhangliang",3);
  act("arm");
  for (const route of (reverse?["huainan","hanzhong"]:["hanzhong","huainan"])) {
    for(const node of CHAPTERS[route]){
      const sector=readSector(node.id,game.squad(s).units);
      const draft=sector?.type==="breach"?{1:"zhangjiao",2:"zhaolin",5:"zhangliang"}:
        sector?.type==="flanks"?{1:"zhangjiao",3:"zhangliang",5:"zhaolin"}:
        {1:"zhangjiao",2:"zhaolin",3:"zhangliang"};
      act("adoptPositions",draft);
      for(let n=0;!s.cleared[node.id];n++){
        assert.ok(n<8,"Unable to reach the river at "+node.id);
        act("campaignFight",node.id);
        game.dismissResult(s);
        game.volunteers(s);
        if(s.generals.some(g=>g.troops<game.maxTroops(s,g)))act("supplyArmy");
      }
    }
    act("claimFaction",route);
  }
  act("adoptPositions",{1:"zhangjiao",2:"zhaolin",3:"zhangliang"});
  wait(1440);
  assert.equal(s.stats.wins,127);
  return s;
}

// Play through the public game, including the original two routes. No free
// generals, fabricated clears, bonus currency or changes to the save version.
export function prepareSouth(nation = 'wei', level = 15, reverse = false, fourth = false) {
  const s = prepareFront(nation, 12, true);
  const {act, clear, build, equip, train, wait} = play(s);
  const prior = [['gs','gongsun','zhaolin'], ['xs','xiaoshi','zhangliang']];
  for (const [prefix, id, who] of reverse ? prior.reverse() : prior) {
    clear(prefix, 1, 19);
    act('claimFaction', id);
    act('equip', who, s.bag.at(-1));
  }
  if (fourth) {
    build('strategy',5);
    while(s.forms.yulin<5) act('enqueueForm','yulin');
    act('recruitGeneral','zhangbao');
    equip('zhangbao');
  }
  build('main',level);
  if (level >= 15) build('barracks',1);
  for (const g of s.generals) {
    train(g.id,level);
    if (g.troops < game.maxTroops(s,g)) act('refillTroops',g.id);
  }
  wait(1440);
  return s;
}
