// Supply an isolated checkout of 637013dec9e2fa8b8b1e37055f9d7eb22a6c4437.
// All saves are generated in this process. No storage access or file writes.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {revive,claimFaction} from "../js/state.js";
import {readBackup,saveText} from "../js/save-backup.js";
import {riverReady,setSail} from "../js/river.js";
import {openTavern} from "../js/tavern.js";

if (!process.argv[2]) throw Error("Pass the path of the previous source checkout");
const old=path=>import(pathToFileURL(resolve(process.argv[2],path)).href);
const before=await old("js/state.js");
const {prepareSouth,play,marchToNations}=await old("tests/fixtures/campaign.mjs");
const {CHAPTERS}=await old("js/data.js");

function check(s,wins){
  const raw=JSON.stringify({...s,result:null}), orig=JSON.parse(raw);
  const active=Object.values(orig.formation.slots);
  const backup=readBackup(raw);
  for(const next of [revive(JSON.parse(raw)),backup]){
    assert.equal(next.stats.wins,wins);
    for(const key of ["lord","region","nation","cleared","claimedFaction","items","bag","generals",
      "buildings","chat","res","stats","reports"]){
      assert.deepEqual(next[key],orig[key],key+" changed at "+wins+" wins");
    }
    assert.ok(Object.values(next.formation.slots).every(id=>active.includes(id)));
    for(const [id,claimed] of Object.entries(s.claimedFaction)){
      if(claimed)assert.equal(claimFaction(next,id).ok,false);
    }
    openTavern(next);
    const again=readBackup(saveText(next));
    assert.deepEqual(again.tavern,next.tavern);
    assert.equal(riverReady(again),wins===127);
    assert.equal(setSail(again).ok,wins===127);
  }
  console.log(s.nation||"start",wins,"wins, active",active.length,"->",Object.keys(backup.formation.slots).length);
}

check(before.createGame(),0);
check(marchToNations(),51);
for(const nation of ["wei","shu","wu"]){
  const s=prepareSouth(nation,16,nation==="shu");
  check(s,89);
  const {act}=play(s);
  act("place","zhangliang",3);
  act("arm");
  const routes=nation==="shu"?["huainan","hanzhong"]:["hanzhong","huainan"];
  for(const [i,route] of routes.entries()){
    for(const node of CHAPTERS[route]){
      for(let tries=0;!s.cleared[node.id];++tries){
        assert.ok(tries<8,node.id);
        act("campaignFight",node.id);
        before.dismissResult(s);
        before.volunteers(s);
        if(s.generals.some(g=>g.troops<before.maxTroops(s,g)))act("supplyArmy");
      }
    }
    act("claimFaction",route);
    check(s,108+i*19);
  }
}
