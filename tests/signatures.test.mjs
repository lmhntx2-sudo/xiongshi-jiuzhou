import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { GENERALS, GENERAL, NODES, CHAPTERS } from "../js/data.js";
import { signatures, signature, signatureForTurn, replayLines } from "../js/signatures.js";
import { drill, tryOfficer } from "../js/drill.js";
import { defendersFor } from "../js/state.js";
import { beatsFor, afterHit } from "../js/motion.js";
import { render, applyPlayback } from "../js/ui.js";
import { browseOfficers, stepOfficer } from "../js/officers.js";
import { costume, strideFor, leaderCel } from "../js/commanders.js";
import { paintTechnique } from "../js/battle-techniques.js";
import { announce } from "../js/battle-ink.js";

const named = GENERALS.filter(g=>!g.detachment);
test("The public title offers free trials and continuation without a preview checkpoint",()=>{
  for (const state of [null,{lord:"太守"}]) {
    const title=render(state,{mode:"title",preview:false});
    assert.match(title,/data-act="arena">战法演武/);
    assert.match(title,/data-act="begin">开局/);
    assert.equal(title.includes('data-act="continue"'),!!state);
    assert.doesNotMatch(title,/data-act="trial|试玩|休整一日/);
  }
  const album=render(null,{mode:"title",album:{arena:true,group:"all",page:0}});
  assert.match(album,/152 人/);
  assert.match(album,/data-act="try-hero"/);
  assert.doesNotMatch(album,/data-act="book-pick"/);
});

test("Every named officer has a unique line, technique and path/impact pair",()=>{
  assert.equal(signatures.length,152);
  assert.deepEqual(new Set(signatures.map(c=>c.id)),new Set(named.map(g=>g.id)));
  for (const key of [c=>c.title,c=>c.cry,c=>c.route+"/"+c.finish]) {
    assert.equal(new Set(signatures.map(key)).size,signatures.length);
  }
  for(const g of named) {
    const c=signature(g.id);
    assert.equal(c.name,g.name);
    assert.equal([...c.title].length,4,c.name);
    assert.ok(c.about && c.tile>=0 && c.tile<16 && c.inks.length===3,c.name);
    assert.ok(c.inks.every(h=>/^#[0-9a-f]{6}$/i.test(h)));
  }
  assert.equal(signatures.filter(c=>c.basic).length,18);
  assert.equal(tryOfficer("__proto__"),null);
  assert.ok(GENERALS.filter(g=>g.detachment).every(g=>!signature(g.id)));
});

test("All 152 free drills cast on their opening turn using the real combat result",()=>{
  const sheets=new Set();
  for(const c of signatures){
    const scene=tryOfficer(c.id),r=scene.result,copy=structuredClone(scene);
    const first=beatsFor(r.events)[0];
    assert.equal(first[0].actorId,c.id);
    assert.ok(signatureForTurn(c,first[0],false),c.name);
    assert.ok(first.some(e=>!["miss","block","info"].includes(e.kind)),c.name);
    assert.equal(!!first[0].skill,!c.basic);
    assert.equal(replayLines(r.events)[0].includes(c.title),true,c.name);
    const html=render(scene,{mode:"practice",practice:scene,screen:"battle",play:{speed:1,i:0,done:false}});
    for (const key of html.matchAll(/data-paint="([\w-]+)"/g))sheets.add(key[1]);
    assert.match(html,/data-act="hero-next"/);
    assert.match(html,/data-act="choose-hero"/);
    assert.doesNotMatch(html,/data-act="(?:attack|claim|next-battle|recruit|arm)"/);
    if(c.model!=="dian"){
      assert.ok(html.includes('data-paint="inscriptions'+Math.floor(c.index/40)+'"'));
      assert.ok(html.includes('data-paint="'+c.art+'"'));
    }
    assert.equal(r.replay,true);
    assert.equal(r.rewards,undefined);
    const hp=new Map([...r.left,...r.right].map(u=>[u.uid,{...u}]));
    for(const e of r.events)if(e.targetId){
      const u=hp.get(e.targetId);
      u.hp=afterHit(u.hp,u.maxHp,e);
    }
    const end=applyPlayback(r,r.events.length);
    for (const u of [...end.left,...end.right])assert.equal(u.hp,hp.get(u.uid).hp);
    assert.deepEqual(scene,copy);
  }
  for(const id of sheets)assert.ok(existsSync(new URL("../assets/art/motion/"+id+".webp",import.meta.url)),id);
  for(const k of ["sprint","gallop","omens","warrior","comic","riders","scholars","inscriptions3"])assert.ok(sheets.has(k));
  assert.equal(drill().result.events[1].amount,110);
});

test("A map trial keeps its own guest force and the actual defenders even for a mirror match",()=>{
  const mirror=NODES.find(n=>n.enemies.some(e=>signature(e.who)));
  const id=mirror.enemies.find(e=>signature(e.who)).who;
  for(const node of [mirror,CHAPTERS.huainan[18],CHAPTERS.hanzhong[18]]){
    const original=structuredClone(node),scene=tryOfficer(id,node.id);
    const {right,left,events}=scene.result;
    assert.equal(scene.stageId,node.id);
    assert.deepEqual(right,defendersFor(node));
    assert.equal(new Set([...right,...left].map(u=>u.uid)).size,right.length+left.length);
    assert.equal(events[0].actorId,id);
    assert.deepEqual(node,original);
  }
  const roar=tryOfficer("suncheng",CHAPTERS.hanzhong[0].id).result.events[0];
  assert.equal(roar.kind,"info");
  assert.equal(roar.targetId,"");
  assert.equal(roar.amount,0);
  const album={group:"choice",arena:true,search:"孙策",node:CHAPTERS.hanzhong[0].id};
  assert.match(render(null,{mode:"title",album}),/首轮无士气/);
  assert.doesNotMatch(render(null,{mode:"title",album:{...album,training:true}}),/首轮无士气/);
});

test("Switching, searching and replaying never lose the chosen chapter or officer",()=>{
  const base={arena:true,group:"all",node:CHAPTERS.huainan[4].id,page:0,search:""};
  let album=base,hero=named[0].id;
  const visited=new Set();
  for(let i=0;i<named.length;i++){
    visited.add(hero);
    album=stepOfficer(album,hero,1);
    assert.equal(album.node,base.node);
    hero=album.current;
    assert.equal(browseOfficers(album).selected.id,hero);
  }
  assert.equal(visited.size,152);
  assert.equal(hero,named[0].id);
  assert.equal(stepOfficer(album,hero,-1).current,named.at(-1).id);
  for(const [search,name] of [["典韋","典韦"],["銀龍七探","赵云"],["七星借火","诸葛亮"],["赤壁東風","周瑜"]]){
    assert.equal(browseOfficers({search}).selected?.name,name,search);
  }
  assert.equal(browseOfficers({search:"没有此人"}).count,0);
  const previous=stepOfficer({...base,search:"司馬懿"},"pw_wei_81",-1);
  assert.equal(previous.search,"");
  assert.equal(previous.node,base.node);
  assert.deepEqual(tryOfficer("pw_wei_81",base.node),tryOfficer("pw_wei_81",base.node));
});

test("Charge strips are mounted by costume and reverse only on the return",()=>{
  const sheets={sprint:{width:704,complete:true},gallop:{width:704,complete:true}};
  const seen=new Set();
  for(const card of signatures){
    const model=costume(card,GENERAL[card.id]),steps=strideFor(model);
    const g=GENERAL[card.id];
    if(g.klass==="archer")assert.equal(model?.[3],"bow",g.name);
    if(g.klass==="cavalry")assert.equal(steps?.[0],"gallop",g.name);
    if(!steps)continue;
    const [key,row]=steps;
    seen.add(key+row);
    for(const side of [0,1]){
      const parts=[],at={x:1,y:2,side,size:1,pos:4,hit:0,rush:.87,phase:.21};
      leaderCel(parts,at,model,{},false,200,sheets);
      leaderCel(parts,{...at,phase:.78,retreat:true},model,{},false,650,sheets);
      assert.equal(parts[0].sheet,sheets[key]);
      assert.equal(parts[1].dir,-parts[0].dir);
      assert.ok(parts.every(part=>Math.floor(part.frame/4)===row && part.r>0));
    }
  }
  // Six cavalry costumes and five foot captains are used in this roster.
  assert.deepEqual([...seen].sort(),["gallop0","gallop1","gallop2","gallop3","gallop4","gallop5",
    "sprint0","sprint1","sprint2","sprint3","sprint4"]);
});

function pencil() {
  let depth=0;
  const check=(...v)=>{if(v.some(n=>typeof n==="number"&&!Number.isFinite(n)))assert.fail("Non-finite canvas coordinate")};
  const gradient=(...v)=>{check(...v);return {addColorStop:check}};
  const state={globalAlpha:1,save(){depth++},restore(){depth--},createRadialGradient:gradient,createLinearGradient:gradient,ok(){assert.equal(depth,0)}};
  return new Proxy(state,{get:(obj,k)=>k in obj?obj[k]:check});
}
test("Rendered effects are finite and balanced when sheets load or fail, including misses and self-casts",()=>{
  const image={width:920,height:920,complete:true};
  const ctx=pencil();
  for (const card of signatures) {
    const src={side:card.index%2,x:206,y:352},dst={x:623,y:227};
    const a={card,src,targets:[{u:card.help?src:dst,e:{kind:"skill"}},{u:dst,e:{kind:"miss"}}],
      order:0,follow:false,portrait:1010,panel:685,lead:1695,who:{name:card.name,side:src.side,skill:card.skill,face:image,spell:card.school}};
    for(const assets of [{},{omens:image,relics:image,spirits:image}]){
      for(const t of [289,1331])announce(ctx,assets,a,t,1000,600);
      for(const p of [.23,.45,.50,.68,.99])paintTechnique(ctx,assets,a,p,.91);
      paintTechnique(ctx,assets,{...a,targets:[]},.35,.5);
      paintTechnique(ctx,assets,{...a,follow:true,order:1},.39,1);
      ctx.ok();
    }
  }
});
