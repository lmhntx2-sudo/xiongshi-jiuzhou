// Run isolated encounters with a fixed army and many independent battle rolls.
// Verify actual save progression separately via the complete campaign tests.
import { CHAPTERS, STARTERS } from '../js/data.js';
import { prepareSouth } from '../tests/fixtures/campaign.mjs';
import * as game from '../js/state.js';
import { strict as assert } from 'node:assert';

const runs = Number(process.argv[2] || 64);
const heroes = process.argv.includes('--starters') ? STARTERS : [STARTERS[0]];
const profiles = process.argv.includes('--starters') ? [[15,3,true],[18,3,true],[16,4,false]]
  : [[12,3,false],[14,3,false],[15,3,false],[15,3,true],[16,3,true],[18,3,true],[20,3,true],[14,4,false],[16,4,true]];
for(const [level,size,spread] of profiles) {
  const s = prepareSouth('wei',level,false,size===4);
  if(spread) {
    assert.ok(game.place(s,'zhangliang',3).ok);
    assert.ok(game.arm(s).ok);
  }
  const out = [];
  for(const faction of ['hanzhong','huainan']) {
    const list = CHAPTERS[faction];
    const rates = [], totals = [];
    let worst = { wins:runs, who:'all', stage:'all' };
    const heroWins = Object.fromEntries(heroes.map(h=>[h.name,0]));
    for(const node of list) {
      let win=0, draw=0, rounds=0, losses=0;
      for(const h of heroes) {
        // Isolate starter stats, formation, and RNG without changing loadout.
        const initial = win;
        const party = s.generals.map(g=>g.id==='zhaolin'?{...g,id:h.id,lead:h.lead,courage:h.courage,intel:h.intel}:g);
        for(let seed=0;seed<runs;seed++) {
          const t = {...s, res:{...s.res}, cleared:{...s.cleared}, cd:{...s.cd}, mainGeneral:h.id,
            formation:{...s.formation, slots:{...s.formation.slots,2:h.id}},generals:party.map(g=>({...g})),
            stats:{...s.stats}, quest:{...s.quest}, daily:{...s.daily,progress:{}}, reports:[], news:[],
            items:{...s.items}, bag:s.bag.slice(), offers:{}, eliteUses:{}, battleNonce:seed};
          const r=game.campaignFight(t,node.id);
          assert.ok(r.ok,r.error);
          win += +t.result.win;
          heroWins[h.name] += +t.result.win;
          draw += +t.result.draw;
          rounds+=t.result.rounds;
          losses+=t.result.events.reduce((a,e)=>a+(/@/.test(e.actorId)&&e.targetId&&!e.targetId.includes('@')?e.amount:0),0);
        }
        if (win-initial < worst.wins) worst = {wins:win-initial,who:h.name,stage:node.id};
      }
      s.cleared[node.id]=1;
      const n=runs*heroes.length;
      rates.push(Math.round(win*100/n));
      totals.push({n,win,draw,rounds,losses});
    }
    const sum = key=>totals.reduce((a,x)=>a+x[key],0);
    if (level >= 18 || (size >= 4 && level >= 16)) {
      assert.ok(worst.wins > 0, 'Unwinnable veteran matchup '+JSON.stringify(worst));
      assert.ok(sum('draw') < sum('n') * .005, 'Too many draws at veteran level');
    }
    out.push([faction, sum('win')+'/'+sum('n'), 'worst='+worst.who+'/'+worst.stage+' '+worst.wins+'/'+runs, (100*sum('win')/sum('n')).toFixed(1)+'%', 'draws='+sum('draw'), 'rounds='+(sum('rounds')/sum('n')).toFixed(1), 'loss='+Math.round(sum('losses')/sum('n')),rates.join(' '),heroes.length>1?Object.entries(heroWins).map(([n,v])=>n+' '+(100*v/(list.length*runs)).toFixed(1)).join(' '):''].join(' '));
  }
  console.log(level+'×'+size+(spread?' spread':' default'), out.join('\n                 '));
}
