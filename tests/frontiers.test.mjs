import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BUILDINGS, CHAPTERS, FACTIONS, FACTION_REWARDS, GENERAL, ITEM, NODES, SKILLS } from '../js/data.js';
import * as game from '../js/state.js';
import { grainPrice, refillFood } from '../js/formulas.js';
import { applyPlayback, render, renderModal } from '../js/ui.js';
import { afterHit, beatsFor, startBattle } from '../js/motion.js';
import { play, prepareFront, prepareSouth } from './fixtures/campaign.mjs';
import { readSector } from '../js/fieldcraft.js';

const routes = ['hanzhong','huainan'];
// Read the visible scout hint. Keep the same three recruits and use only
// the existing legal seats of the initial formation, never a stat override.
function redeploy(s,node) {
  const field=readSector(node.id,game.squad(s).units);
  const draft=field?.type==="breach"?{1:"zhangjiao",2:"zhaolin",5:"zhangliang"}
    :field?.type==="flanks"?{1:"zhangjiao",3:"zhangliang",5:"zhaolin"}
    :{1:"zhangjiao",2:"zhaolin",3:"zhangliang"};
  assert.ok(game.adoptPositions(s,draft).ok);
  if(field)assert.ok(readSector(node.id,game.squad(s).units).struck,node.id);
}
const restore = s=>game.revive(JSON.parse(JSON.stringify(s)));
function preview(nation, reverse) {
  const s = prepareSouth(nation,15,reverse);
  play(s).act('place','zhangliang',3);
  play(s).act('arm');
  return s;
}

test("Market and barracks show construction in place, then live controls", () => {
  const s = prepareFront("wei",15,true);
  const panel = (name,id) => renderModal(s,{modal:{name,id}});
  assert.doesNotMatch(panel("build","market"),/进入米市/);
  assert.doesNotMatch(panel("build","barracks"),/data-arg="barracks">补兵/);
  for (const id of ["market","barracks"]) {
    assert.match(panel(id),new RegExp('data-act="upgrade" data-arg="'+id+'"'));
    play(s).act("enqueueBuild",id);
    assert.doesNotMatch(panel(id),/data-act="upgrade"/);
  }
  assert.match(panel("market"),/data-act="trade"/);
  assert.match(panel("barracks"),/data-act="volunteer"/);
  for (const g of s.generals) if(g.troops < game.maxTroops(s,g)) play(s).act("refillTroops",g.id);
  const before = structuredClone(s);
  assert.equal(game.volunteers(s).ok,false);
  assert.deepEqual(s,before);
  assert.match(panel("barracks"),/disabled>全军满员/);
  assert.doesNotMatch(panel("barracks"),/data-act="refill"/);
  const g=s.generals[0];
  g.troops-=39;
  assert.equal(game.volunteers(s).used,39);
  assert.equal(g.troops,game.maxTroops(s,g));
  assert.equal(s.daily.volunteer,before.daily.volunteer+1);
});

test("A level 16 party can pay for real losses all the way to both capitals", () => {
  let s=prepareSouth("wei",16);
  play(s).act("place","zhangliang",3);
  play(s).act("arm");
  let grain=0, volunteers=0;
  for (const name of routes) {
    for (const node of CHAPTERS[name]) {
      for (let attempts=0; !s.cleared[node.id]; ++attempts) {
        assert.ok(attempts<6,node.id);
        redeploy(s,node);
        play(s).act("campaignFight",node.id);
        game.dismissResult(s);
        const v=game.volunteers(s);
        if (v.ok) volunteers+=v.used;
        if (s.generals.some(g=>g.troops<game.maxTroops(s,g))) {
          grain+=play(s).act("supplyArmy").cost;
        }
        assert.ok(s.res.food>=0);
        assert.ok(s.generals.every(g=>g.troops===game.maxTroops(s,g)));
      }
    }
    play(s).act("claimFaction",name);
    s=restore(s);
  }
  assert.ok(grain>0 && volunteers>0);
  assert.equal(s.stats.wins,127);
});

test("Portrait commands mirror existing stages and replay state without changing a save",()=>{
  const s=preview("shu",false);
  const view={mode:"play",preview:true,trial:true,screen:"campaign",faction:"hanzhong"};
  const title = render(s,{...view,mode:"title",trialSave:s,earlierSave:s});
  assert.match(title,/data-act="earlier"/);
  assert.equal((title.match(/data-act="trial"/g)||[]).length,2);
  const map=render(s,view).split('aria-label="指挥"')[1];
  assert.match(map,/data-act="node" data-arg="hz1"/);
  assert.equal((map.match(/data-act="field-officer"/g)||[]).length,3);
  play(s).act("campaignFight","hz1");
  const before=structuredClone(s);
  const battle={...view,screen:"battle",play:{i:0,paused:false,speed:2,done:false}};
  const active=render(s,battle).split('aria-label="指挥"')[1];
  assert.match(active,/data-battle-lines/);
  assert.equal((active.match(/data-hpfor=/g)||[]).length,3);
  battle.play.i=s.result.events.length;
  battle.play.done=true;
  const finished=render(s,battle).split('aria-label="指挥"')[1];
  assert.match(finished,/data-act="next-battle"/);
  assert.deepEqual(s,before);
  s.result.replay=true;
  const replay=render(s,battle);
  assert.doesNotMatch(replay,/data-act="next-battle"/);
  assert.match(replay,/返回战报/);
});

test("Visibility, speed changes and skipping never settle playback twice", () => {
  const nodes = new Map(), frames = new Map(), listeners = new Set();
  let counter = 0, done = 0;
  const root = {
    querySelector(sel) {
      if (!nodes.has(sel)) nodes.set(sel,{style:{}});
      return nodes.get(sel);
    },
    querySelectorAll() { return []; },
  };
  const doc = {
    hidden:false,
    addEventListener(k,fn) { if(k==="visibilitychange") listeners.add(fn); },
    removeEventListener(k,fn) { if(k==="visibilitychange") listeners.delete(fn); },
  };
  const env = {
    window:{matchMedia:()=>({matches:false})},document:doc,
    requestAnimationFrame(f) { frames.set(++counter,f); return counter; },
    cancelAnimationFrame(id) { frames.delete(id); },
  };
  const backups = Object.fromEntries(Object.keys(env).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const play = {i:0,paused:false,speed:1};
  const result = {left:[],right:[],events:[
    {round:1,turn:1,actorId:"a",targetId:"b",text:"one"},
    {round:1,turn:1,actorId:"a",targetId:"c",text:"two"},
    {round:1,turn:2,actorId:"b",targetId:"a",text:"three"},
  ]};
  function step(now) {
    assert.equal(frames.size,1);
    const [id,fn] = frames.entries().next().value;
    frames.delete(id);
    fn(now);
  }
  try {
    Object.assign(globalThis,env);
    const film = startBattle(root,result,play,()=>done++);
    step(0); step(80);
    assert.equal(play.i,0);
    play.paused=true;
    film.sync();
    assert.equal(frames.size,0);
    doc.hidden=true;
    play.paused=false;
    film.sync();
    assert.equal(frames.size,0);
    doc.hidden=false;
    for (const f of listeners) f();
    step(100000);
    assert.equal(play.i,0);
    play.speed=3;
    film.sync();
    step(100060);
    assert.equal(play.i,2);
    assert.equal(nodes.get(".battlelog").textContent,"one\ntwo");
    assert.equal(nodes.get(".speeds [data-act=speed]").textContent,"3×");
    for(let t=100120;t<102000 && frames.size;t+=60) step(t);
    assert.equal(play.i,3);
    assert.equal(done,1);
    assert.equal(listeners.size,0);
    assert.equal(frames.size,0);
    film.dispose();
    const skip=startBattle(root,result,{...play,i:0},()=>done++);
    step(0);
    skip.dispose();
    skip.sync();
    assert.equal(frames.size,0);
    assert.equal(listeners.size,0);
    assert.equal(done,1);
  } finally {
    for (const [k,old] of Object.entries(backups)) {
      if (old) Object.defineProperty(globalThis,k,old);
      else delete globalThis[k];
    }
  }
});

test('Both new campaigns require both existing victories, in either order', () => {
  assert.equal(NODES.length,127);
  assert.equal(new Set(NODES.map(n=>n.id)).size,NODES.length);
  for (const first of ['gs','xs']) {
    const s = prepareFront('wei',12,true);
    play(s).clear(first,1,19);
    for (const k of routes) {
      assert.match(game.campaignGate(s,k),first==='gs'?/列侯/:/辽东/);
      const before = structuredClone(s);
      assert.equal(game.campaignFight(s,CHAPTERS[k][0].id).ok,false);
      assert.deepEqual(s,before);
    }
    play(s).clear(first==='gs'?'xs':'gs',1,19);
    for (const k of routes) {
      assert.equal(game.campaignGate(s,k),'');
      assert.equal(game.campaignBlock(s,CHAPTERS[k][0].id),'');
      assert.ok(game.campaignBlock(s,CHAPTERS[k][1].id));
      assert.equal(game.claimFaction(s,k).ok,false);
    }
  }
});

test('Routes have independent prerequisites, complete enemy and gear data, and intentional recruitment milestones',()=>{
  for (const key of routes) {
    const list = CHAPTERS[key];
    assert.equal(list.length,19);
    assert.equal(list.at(-1).kind,'legion');
    assert.deepEqual(list.filter(n=>n.reward.recruit).map(n=>n.id.slice(2)),['8','18']);
    assert.ok(ITEM[FACTION_REWARDS[key].gear]);
    for (const [i,node] of list.entries()) {
      assert.equal(node.faction,key);
      assert.ok(node.intel?.length>5,node.id);
      if(i>0) assert.deepEqual(node.req,[list[i-1].id]);
      assert.equal(new Set(node.enemies.map(e=>e.pos)).size,node.enemies.length,node.id);
      for (const e of node.enemies) {
        const def = GENERAL[e.who];
        assert.ok(def && e.hp>0 && e.pos>=1 && e.pos<=9,node.id);
        assert.ok(SKILLS[def.skill],def.id + ' must have a valid skill');
        assert.ok([def.lead,def.courage,def.intel].every(Number.isFinite),def.id);
        assert.ok(['infantry','spear','archer','mechanic','support','scheme','cavalry','shield','medic'].includes(def.klass),def.id);
      }
    }
  }
});

for (const nation of ['wei','shu','wu']) for (const reverse of [false,true]) {
  const order = reverse ? [...routes].reverse() : routes;
  test(`${nation}: 127 first wins via ${order.join(' → ')}, including real save round trips`,()=>{
    let s = preview(nation,reverse);
    assert.equal(s.stats.wins,89);
    assert.equal(game.currentQuest(s)?.id,'advanceSouth');
    delete s.lastFront; // The released version predates this optional field.
    s=restore(s);
    assert.equal(s.stats.wins,89);
    let retries = 0;
    for (const key of order) {
      for (const [i,node] of CHAPTERS[key].entries()) {
        for (let attempt=1;attempt<=6;attempt++) {
          const wins = s.stats.wins;
          redeploy(s,node);
          play(s).act('campaignFight',node.id);
          if (s.result.win) break;
          assert.equal(s.stats.wins,wins);
          assert.equal(s.cleared[node.id],undefined);
          assert.equal(s.eliteUses[node.id],undefined);
          assert.deepEqual(s.result.rewards,[]);
          assert.equal(s.result.offer,null);
          assert.ok(attempt < 6, node.id+' blocked after six actual attempts');
          retries++;
          game.dismissResult(s);
          s=restore(s);
        }
        const result = s.result;
        assert.equal(result.win,true,node.id);
        assert.equal(result.repeat,false,node.id);
        assert.equal(result.nodeId,node.id);
        assert.equal(s.reports[0].snapshot.nodeId,node.id);
        assert.ok(result.events.every(e=>e.actorId && e.turn && Number.isFinite(e.amount)));
        assert.deepEqual(beatsFor(result.events).flat(),result.events);
        const before = structuredClone(result);
        const last = applyPlayback(result,result.events.length);
        assert.ok(last.right.every(u=>u.hp===0),'log hp of '+node.id);
        assert.ok(last.left.some(u=>u.hp>0));
        assert.deepEqual(result,before);
        game.dismissResult(s);
        if (i===7 || i===17) {
          assert.ok(s.offers[node.reward.recruit]);
          s=restore(s);
          assert.equal(s.lastFront,key);
          assert.equal(s.cleared[node.id],1);
          assert.equal(game.campaignFight(s,node.id).ok,false,'leader cannot award twice');
        }
      }
      assert.equal(game.factionDone(s,key),true);
      const gear = FACTION_REWARDS[key].gear;
      const count = ()=>Object.values(s.items).filter(it=>it.tpl===gear).length;
      assert.equal(count(),0);
      assert.ok(game.claimFaction(s,key).ok);
      s=restore(s);
      assert.equal(game.claimFaction(s,key).ok,false);
      assert.equal(count(),1);
    }
    assert.equal(game.currentQuest(s),null);
    assert.deepEqual([s.stats.battles,s.stats.wins,Object.keys(s.cleared).length],[127+retries,127,127]);
    for (const id of ['yangjin','zhangcen','qiaoyin','yuanjing']) {
      play(s).act('recruitGeneral',id);
      assert.equal(game.recruitGeneral(s,id).ok,false);
      assert.equal(s.generals.filter(g=>g.id===id).length,1);
    }
    assert.equal(restore(s).generals.length,7);
    assert.equal(s.reports.filter(r=>r.snapshot).length,5);
  });
}

test('Volley impacts stay together, repeat strikes, counters and legacy reports keep their own turns',()=>{
  const shot={turn:1,actorId:'a',targetId:'b',amount:5};
  const log=[shot,{...shot,targetId:'c'},shot,{...shot,actorId:'b',targetId:'a'}, {...shot,turn:2}, {}, {}];
  const beats=beatsFor(log);
  assert.deepEqual(beats.map(b=>b.length),[2,1,1,1,1,1]);
  assert.deepEqual(beats.flat(),log);
  assert.equal(afterHit(3,20,shot),0);
  assert.equal(afterHit(18,20,{...shot,kind:'heal'}),20);
  assert.equal(afterHit(18,20,{...shot,kind:'block'}),18);
});

test('08:30 refresh restores one free challenge and clears elite limits exactly once',()=>{
  const s=game.createGame();
  s.eliteUses.py3=1;
  play(s).wait(29);
  assert.equal(s.freeCampaign,0);
  assert.equal(s.eliteUses.py3,1);
  play(s).wait(1);
  assert.equal(s.freeCampaign,1);
  assert.deepEqual(s.eliteUses,{});
  assert.ok(s.daily.freeGiven['08:30']);
  const copy=restore(s);
  play(copy).wait(1);
  assert.equal(copy.freeCampaign,1);
  play(copy).wait(240);
  assert.equal(copy.freeCampaign,2);
});

test('Formation moves preserve both units and reject illegal seats. Resupply is atomic and ignores reserves',()=>{
  const s = prepareSouth('wei',16,false,true);
  const [from,to] = Object.keys(s.formation.slots);
  const units = s.formation.slots;
  assert.ok(game.place(s,units[from],+to).ok);
  assert.equal(s.formation.slots[from],units[to]);
  assert.equal(s.formation.slots[to],units[from]);
  assert.equal(s.formation.armed,false);
  const current = structuredClone(s.formation);
  assert.equal(game.place(s,units[from],10).ok,false);
  assert.deepEqual(s.formation,current);
  assert.ok(game.place(s,'zhangbao',0).ok);
  assert.ok(game.arm(s).ok);
  const active = Object.values(s.formation.slots);
  for (const g of s.generals) g.troops=game.maxTroops(s,g)-27;
  const cost = active.length*refillFood(27,16);
  s.res.food = cost-1;
  const before = structuredClone(s.generals);
  assert.equal(game.supplyArmy(s).ok,false);
  assert.deepEqual(s.generals,before);
  assert.equal(s.res.food,cost-1);
  s.res.food = cost;
  assert.equal(game.supplyArmy(s).cost,cost);
  assert.equal(s.res.food,0);
  for(const g of s.generals) assert.equal(g.troops,game.maxTroops(s,g)-(active.includes(g.id)?0:27));
  assert.equal(game.supplyArmy(s).ok,false);
});

test('A confirmed market trade keeps the quoted amount and refuses expired or future prices',()=>{
  const s=preview('wei',false);
  play(s).act('enqueueBuild','market');
  const at=s.abs, price=grainPrice(at);
  play(s).wait(13);
  const {silver,food}=s.res;
  const order=game.tradeFood(s,'buy',137,false,at);
  assert.ok(order.ok,order.error);
  assert.equal(s.res.silver,silver-Math.ceil(137*price));
  assert.equal(s.res.food,food+137);
  play(s).wait(9);
  const prior=structuredClone(s.res);
  assert.equal(game.tradeFood(s,'buy',1,false,at).ok,false);
  assert.equal(game.tradeFood(s,'buy',1,false,s.abs+1).ok,false);
  assert.deepEqual(s.res,prior);
});

test('Save validation rejects broken inventories, duplicate slots, invalid kingdoms and partial records',()=>{
  const s=preview('shu',true);
  for (const mutate of [
    v=>delete v.daily, v=>delete v.frac.orders, v=>v.nation='unknown', v=>v.region='nowhere',
    v=>v.generals[0].equip.weapon='i52100', v=>v.formation.slots[9]=s.mainGeneral,
    v=>v.reports[0].snapshot.events=null, v=>v.items[Object.keys(v.items)[0]].tpl='unknown',
    v=>v.pending={kind:'levy',event:'unknown'}, v=>v.quest.index=-1
  ]) {
    const v=structuredClone(s);
    mutate(v);
    assert.throws(()=>game.revive(v),{code:'reset'});
  }
  assert.ok(restore(s));
});

function verifyMarkup(html) {
  assert.doesNotMatch(html,/(?:undefined|NaN|\[object Object\])/);
  for (const [,file] of html.matchAll(/(?:src="|url\(["']?)(assets\/[\w./-]+\.(?:webp|jpg|svg))/g)) {
    assert.ok(existsSync(new URL('../'+file, import.meta.url)),file);
  }
}

test('Every map, every stage, all building and management screens render with fresh and late saves',()=>{
  for (const s of [game.createGame(),preview('wei',false)]) {
    const v={mode:'play',screen:'city',faction:'huangjin',tab:'train',gid:s.mainGeneral,trial:true};
    verifyMarkup(render(s,v));
    verifyMarkup(render(s,{...v,mode:'title',preview:true,trialSave:s}));
    verifyMarkup(render(s,{...v,mode:'title',creating:true}));
    verifyMarkup(render(s,{...v,screen:'farm'}));
    for(const worldTab of ['war','rank','hunt','mall','chat','region']) verifyMarkup(render(s,{...v,screen:'world',worldTab}));
    for(const f of FACTIONS) {
      const route={...v,screen:'campaign',faction:f.id};
      verifyMarkup(render(s,route));
      verifyMarkup(renderModal(s,{...route,modal:{name:'chapter'}}));
      for(const n of CHAPTERS[f.id]) verifyMarkup(renderModal(s,{...route,modal:{name:'node',id:n.id}}));
    }
    for(const {id} of BUILDINGS) verifyMarkup(renderModal(s,{...v,modal:{name:'build',id}}));
    for(const tab of ['train','equip','recruit','form','tech','grow']) verifyMarkup(renderModal(s,{...v,tab,modal:{name:'drill'}}));
    for(const archive of ['reports','save','codex']) verifyMarkup(renderModal(s,{...v,archive,modal:{name:'secretary'}}));
    for(const name of ['more','shop','buildings','tech','quest','enhance','roster','market','barracks','corps','calendar','aide','news','office','levy']) {
      verifyMarkup(renderModal(s,{...v,modal:{name}}));
    }
  }
  assert.doesNotMatch(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/campaign-sample/);
});
