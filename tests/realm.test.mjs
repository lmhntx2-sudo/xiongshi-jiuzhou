import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BUILDINGS, CHAPTERS, FACTIONS, GENERALS, NPC_FARMS, PLOTS, REGIONS, portraitSrc } from '../js/data.js';
import { render, renderModal, fitMapPan, rememberMapPan } from '../js/ui.js';
import { stackKind } from '../js/sceneart.js';
import * as game from '../js/state.js';
import { prepareSouth } from './fixtures/campaign.mjs';

const pathFor = url=>new URL('../'+url,import.meta.url);
const view = screen=>({mode:'play',screen,trial:true});
const painted = html=>assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/);

test('All six maps give every camp its own clickable area, away from the header and footer',()=>{
  const state=game.createGame();
  const maps=new Set();
  let count=0;
  for (const {id} of FACTIONS) {
    const html=render(state,{...view('campaign'),faction:id});
    const match=html.match(/background-image:url\((assets\/art\/[^)]+)\)/);
    assert.ok(match && existsSync(pathFor(match[1])),id);
    maps.add(match[1]);
    const sites=[...html.matchAll(/class="campbtn ([^"]*)"\s+style="left:(\d+)px;top:(\d+)px;z-index:\d+"\s+data-act="node" data-arg="([^"]+)"/g)]
      .map(([,kind,x,y,node])=>({kind,x:+x,y:+y,node}));
    assert.deepEqual(sites.map(n=>n.node),CHAPTERS[id].map(n=>n.id));
    const dense=sites.length>21;
    for (const a of sites) {
      count++;
      const high=dense?52:/citadel|gate/.test(a.kind)?79:/camp|tower/.test(a.kind)?71:63;
      const foot=dense?28:32;
      assert.ok(a.y-high>=59 && a.y+foot<479 && a.x>=53 && a.x<=947,a.node);
      for (const b of sites) {
        if (a===b || a.y<b.y || Math.abs(a.x-b.x)>=(dense?83:89)) continue;
        assert.ok(a.y-high>=b.y+foot,b.node+' overlaps '+a.node);
      }
    }
  }
  assert.equal(count,127);
  assert.equal(maps.size,6);
});

test('City landmarks stay attached to unlocked buildings as the settlement grows',()=>{
  for (const level of [1,7,8,15,30]) {
    const state=game.createGame();
    state.buildings.main=level;
    const before=structuredClone(state);
    const html=render(state,view('city'));
    painted(html);
    assert.ok(html.includes('/realm/'+(level<8?'county':'capital')+'.webp'));
    const names=[...html.matchAll(/class="landmark (?!lane)[^"]*"[^>]*data-act="build" data-arg="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(names,BUILDINGS.filter(b=>!b.house&&(state.buildings[b.id]||b.unlock<=level)).map(b=>b.id));
    assert.match(html,/data-act="pan"/);
    assert.doesNotMatch(render(state,{...view('city'),overview:true}),/data-act="pan"/);
    assert.deepEqual(state,before);
  }
});

test('The world map quotes the same move as the game engine without spending while browsing',()=>{
  for(const state of [game.createGame(),prepareSouth('wei',15,false)]) {
    const before=structuredClone(state);
    const world=render(state,{...view('world'),worldTab:'atlas'});
    painted(world);
    for(const r of REGIONS) {
      assert.ok(world.includes('data-act="province" data-arg="'+r.id+'"'));
      const markup=renderModal(state,{modal:{name:'province',id:r.id}});
      painted(markup);
      const quote=game.relocationPreview(state,r.id);
      const copy=structuredClone(state);
      const result=game.relocate(copy,r.id);
      assert.equal(result.ok,quote.ok);
      if (quote.ok) {
        assert.match(markup,/银矿与客田/);
        assert.ok(markup.includes(quote.cost+' 银'));
        assert.equal(copy.res.silver,state.res.silver-quote.cost);
        assert.equal(copy.region,r.id);
      } else {
        assert.deepEqual(copy,state);
        assert.doesNotMatch(markup,/data-act="move"[^>]*" *>迁移/);
      }
    }
    assert.deepEqual(before,state);
  }
});

test('Field pins show the same plots before and after farming and reloading',()=>{
  const state=prepareSouth('wei',15,false);
  const farm=render(state,view('farm'));
  for (const p of [...PLOTS,...NPC_FARMS]) {
    assert.ok(farm.includes('data-act="field" data-arg="'+p.id+'"'));
    const markup=renderModal(state,{modal:{name:'field',id:p.id}});
    painted(markup);
    assert.ok(markup.includes(p.name));
  }
  const id='thin';
  if (!state.plots[id]) assert.equal(game.takePlot(state,id).ok,true);
  const saved=game.revive(JSON.parse(JSON.stringify(state)));
  const detail=renderModal(saved,{modal:{name:'field',id}});
  assert.match(detail,/耕种中/);
  assert.match(detail,/data-act="drop-plot"/);
  assert.equal(game.dropFarm(saved,id).ok,true);
  assert.match(renderModal(saved,{modal:{name:'field',id}}),/data-act="take-plot"/);
});

test('Every commander and both poses of every military class have a local image',()=>{
  const seen=new Set();
  for(const g of GENERALS) {
    const art=portraitSrc(g.art);
    assert.ok(existsSync(pathFor(art)),art);
    const kind=stackKind(g);
    if (seen.has(kind)) continue;
    seen.add(kind);
    for(const team of ['guard','advance','opponents','retort']) {
      const file='assets/art/realm/'+team+'-'+kind+'.webp';
      const data=readFileSync(pathFor(file));
      assert.equal(data.toString('ascii',8,12),'WEBP',file);
      assert.ok(data.length>1500,file);
    }
  }
  assert.equal(seen.size,8);
  assert.notEqual(stackKind({klass:'mechanic'}),stackKind({klass:'archer'}));
});

test('Intel places enemy groups in their real lanes for every chapter without starting fights',()=>{
  const state=prepareSouth('wei',15,false);
  const before=structuredClone(state);
  for (const node of Object.values(CHAPTERS).flat()) {
    const html=renderModal(state,{modal:{name:'node',id:node.id}});
    const cells=html.split('class="enemy-grid">')[1].split('</section>')[0].match(/<div[^>]*>.*?<\/div>/gs);
    assert.equal(cells.length,9);
    for(const [i,pos] of [1,4,7,2,5,8,3,6,9].entries()) {
      const foe=node.enemies.find(n=>n.pos===pos);
      if(foe) assert.ok(cells[i].includes('<b>'+foe.hp+'</b>'),node.id);
      else assert.match(cells[i],/unmanned/);
    }
  }
  assert.deepEqual(state,before);
});

test('A phone keeps the panned position through resize, overview and return, independent of other maps',()=>{
  const map = {clientWidth:390, scrollWidth:700, scrollLeft:0};
  fitMapPan(map,155);
  assert.equal(map.scrollLeft,155);
  map.scrollLeft=248;
  rememberMapPan(map);
  fitMapPan(map,155);
  assert.equal(map.scrollLeft,248);
  map.scrollWidth=390;
  map.scrollLeft=0;
  fitMapPan(map,0);
  rememberMapPan(map);
  map.scrollWidth=790;
  fitMapPan(map,200);
  assert.equal(map.scrollLeft,320);
  const campaign={...map};
  fitMapPan(campaign,-100);
  assert.equal(campaign.scrollLeft,0);
  campaign.scrollLeft=420;
  rememberMapPan(campaign);
  fitMapPan(campaign,0);
  assert.equal(campaign.scrollLeft,400);
});
