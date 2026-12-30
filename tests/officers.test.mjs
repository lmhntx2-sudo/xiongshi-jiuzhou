import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { GENERALS, GENERAL, NODE, STARTERS, portraitSrc } from "../js/data.js";
import { prepareSouth } from "./fixtures/campaign.mjs";
import { targetOf } from "../js/battle.js";
import { createGame, revive, campaignFight, place, adoptPositions } from "../js/state.js";
import { render, renderModal } from "../js/ui.js";
import { browseOfficers } from "../js/officers.js";
import { saveSlots } from "../js/save-slots.js";
import { protectArt, keepRecoveredArt, prepareTitle, quickArt } from "../js/artwork.js";
test("A complete gallery has unique playable figures and no unnamed soldiers",()=>{
  const people = GENERALS.filter(g=>!g.detachment);
  assert.equal(people.length,152);
  for(const g of people) assert.ok(g.troop && g.troop!=="威望部",g.name);
  assert.equal(new Set(people.map(g=>g.name)).size,people.length);
  assert.deepEqual(STARTERS.map(g=>g.name), ["赵云","吕布","孙策","许褚","张辽","王异","孙夫人","孟获"]);
  const found = [];
  for (let page=0;page<browseOfficers({group:"all"}).pages;page++) {
    const album={page,group:"all"};
    const {cards}=browseOfficers(album);
    const html=render(null,{mode:"title",album});
    for (const g of cards) {
      assert.ok(html.includes(`src="${portraitSrc(g.id)}"`),g.name);
      found.push(g.id);
    }
    assert.doesNotMatch(html,/undefined|NaN/);
  }
  assert.deepEqual(found,people.map(g=>g.id));
  for(const [search,name] of [["趙雲","赵云"],["趙子龍","赵云"],["雲長","关羽"],["呂奉先","吕布"],["诸葛孔明","诸葛亮"],["諸葛亮","诸葛亮"],["呂布","吕布"],["张鲁","张鲁"],["袁术","袁术"]]){
    const book=browseOfficers({search});
    assert.equal(book.count,1);
    assert.equal(book.selected.name,name);
  }
  assert.equal(browseOfficers({search:"司馬仲達"}).selected.name,"司马懿");
  assert.equal(browseOfficers({search:"諸葛 孔明"}).selected.name,"诸葛亮");
  assert.deepEqual(browseOfficers({search:"公明"}).cards.map(d=>d.name).sort(),["徐晃","管辂"].sort());
  assert.equal(browseOfficers({search:"XXX"}).count,0);
  const ordinary=browseOfficers({group:"campaign"}).count;
  assert.equal(ordinary+STARTERS.length+["wei","shu","wu"].reduce((sum,group)=>sum+browseOfficers({group}).count,0),people.length);
});

test("Each named officer has their own WebP with the exact case used by the hosted game",()=>{
  const hashes=new Set();
  const disk=new Set(readdirSync(new URL("../assets/art/officers",import.meta.url)));
  for(const g of GENERALS){
    const file=portraitSrc(g.art);
    if(g.detachment){
      assert.match(file,/\/realm\/opponents-/);
      continue;
    }
    assert.ok(disk.has(`${g.id}.webp`),g.name+" "+file);
    const bytes = readFileSync(new URL("../"+file,import.meta.url));
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.ok(bytes.length>5000,g.name);
    const sum=createHash("sha256").update(bytes).digest("hex");
    assert.ok(!hashes.has(sum),"duplicate portrait for "+g.name);
    hashes.add(sum);
  }
  for (const invalid of ["__proto__","../../no-such-file","constructor",null]) {
    assert.equal(portraitSrc(invalid),"assets/art/realm/insignia-lion.webp");
  }
});

test("Previously saved armies, replay text and portraits survive the roster change",()=>{
  const s=createGame({name:"赵衡"});
  assert.ok(campaignFight(s,"py1").ok);
  delete s.officerEdition;
  const bench = structuredClone(s.generals);
  const record=s.reports[0];
  const battle=record.snapshot;
  battle.left[0].name="赵衡";
  battle.left[0].art="lord";
  battle.left[0].klass=undefined;
  battle.events[0].actor="赵衡";
  battle.events[0].text="赵衡 攻击 帜卒";
  battle.lines[0]=record.lines[0]=battle.events[0].text;
  s.chat.push({text:"赵衡"});
  s.news[0].text="选择主将 赵衡";
  const restored=revive(structuredClone(s));
  const snap=restored.reports[0].snapshot;
  assert.deepEqual(restored.generals,bench);
  assert.deepEqual(restored.cleared,s.cleared);
  assert.deepEqual(restored.res,s.res);
  assert.deepEqual(restored.formation,s.formation);
  assert.equal(restored.lord,"赵衡");
  assert.equal(restored.chat.at(-1).text,"赵衡");
  assert.equal(restored.news[0].text,"选择主将 赵云");
  assert.equal(snap.left[0].name,"赵云");
  assert.equal(snap.left[0].klass,"cavalry");
  assert.equal(snap.left[0].art,"zhaolin");
  assert.ok(snap.title.startsWith("赵衡 VS "));
  assert.equal(snap.events[0].actor,"赵云");
  assert.equal(snap.events[0].text,"赵云 攻击 帜卒");
  assert.equal(snap.lines[0],"赵云 攻击 帜卒");
  assert.equal(restored.reports[0].lines[0],"赵云 攻击 帜卒");
  const second = revive(structuredClone(restored));
  assert.deepEqual(second.reports,restored.reports);
});

test("Renaming a stage changes no rolls, events, loot or casualties",()=>{
  const s = createGame();
  const copy = structuredClone(s);
  const original = NODE.py1.name;
  try {
    assert.ok(campaignFight(s,"py1").ok);
    NODE.py1.name="斥候·壹";
    assert.ok(campaignFight(copy,"py1").ok);
    assert.deepEqual(copy.result.events,s.result.events);
    assert.deepEqual(copy.res,s.res);
    assert.deepEqual(copy.generals,s.generals);
  } finally { NODE.py1.name=original; }
});

test("A local image retries once, falls back without a network loop and resets for another officer",()=>{
  let capture;
  protectArt({addEventListener(type,fn,capturing){assert.ok(capturing);assert.equal(type,"error");capture=fn;}});
  const mock=src=>({
    src,tagName:"IMG",className:"portrait",classList:{contains:()=>false},closest:()=>null,
    getAttribute(n){return n==="src"?this.src:"赵";},setAttribute(n,v){this[n]=v;}
  });
  const key=portraitSrc(GENERAL.zhaolin.art), image=mock(key);
  capture({target:image});
  assert.equal(image.src,key+"?retry=1");
  assert.equal(keepRecoveredArt(image,mock(key)),true);
  capture({target:image});
  const fallback=image.src;
  assert.match(fallback,/^data:image\/svg\+xml/);
  assert.ok(decodeURIComponent(fallback).includes("赵"));
  capture({target:image});
  assert.equal(image.src,fallback);
  assert.equal(keepRecoveredArt(image,mock(key)),true);
  assert.equal(keepRecoveredArt(image,mock(portraitSrc("qiantao"))),false);
});

test("Scouting uses real battle lanes and only the confirmed layout changes the army",()=>{
  const s=prepareSouth("wei",15,false);
  const before=structuredClone(s);
  const slots = {...s.formation.slots};
  const first = Object.values(slots)[0];
  const node=NODE.hz8;
  const modal = {name:"tactics",id:node.id,slots,selected:first};
  const table=()=>renderModal(s,{modal});
  const card=table();
  assert.match(card,/阵前推演/);
  assert.equal((card.match(/data-act="tactic-seat"/g)||[]).length,9);
  assert.match(card,/class="plan-aim"/);
  const posOf=(gid)=>Number(Object.keys(modal.slots).find(pos=>modal.slots[pos]===gid));
  function checkAim() {
    const expected=targetOf({pos:posOf(first)},node.enemies);
    assert.ok(table().includes("→　"+GENERAL[expected.who].name+" · "+expected.hp+" 兵"));
  }
  checkAim();
  for(let pos=1;pos<=9;pos++){
    const draft={...s,formation:{...s.formation,slots:modal.slots}};
    const move=place(draft,first,pos);
    if(![1,2,3,5,8].includes(pos)) {
      assert.equal(move.ok,false);
      assert.deepEqual(draft.formation.slots,modal.slots);
      continue;
    }
    assert.ok(move.ok);
    modal.slots=draft.formation.slots;
    checkAim();
  }
  assert.deepEqual(s,before);
  for (const bad of [{},null,{0:first},{10:first}, {...modal.slots,9:"qiantao"}]) {
    assert.equal(adoptPositions(s,bad).ok,false);
    assert.deepEqual(s,before);
  }
  assert.equal(adoptPositions(s,modal.slots).ok,true);
  assert.deepEqual(s.formation.slots,modal.slots);
  assert.equal(s.formation.armed,true);
  assert.deepEqual(s.res,before.res);
  assert.deepEqual(s.generals,before.generals);
  assert.equal(s.battleNonce,before.battleNonce);
  assert.deepEqual(revive(structuredClone(s)).formation,s.formation);
});

test("Understrength troops cannot march with the attack of a full detachment",()=>{
  const s=createGame();s.buildings.main=16;
  const small=structuredClone(s);small.generals[0].troops=1;
  const attack=side=>{
    assert.ok(campaignFight(side,"py1").ok);
    return side.result.events.find(e=>e.actorId==="zhaolin")?.amount;
  };
  assert.ok(attack(s)>10);
  assert.ok(attack(small)<=3);
  assert.equal(small.result.win,false);
});

test("Officer banner reflects inflicted casualties on both results screens and on replay",()=>{
  const s=createGame();
  assert.ok(campaignFight(s,"py1").ok);
  const view={mode:"play",screen:"battle",play:{done:true,i:s.result.events.length}};
  const result=s.result;
  const before=structuredClone(result);
  const html=render(s,view);
  assert.equal((html.match(/class="battle-honor"/g)||[]).length,2);
  assert.ok(html.includes(`class="honor-face" src="${portraitSrc("zhaolin")}"`));
  assert.match(html,/伤敌 <b>150<\/b>/);
  assert.match(html,/击溃 <b>1<\/b> 队/);
  assert.deepEqual(result,before);
  const replay=structuredClone(s.reports[0].snapshot);
  replay.replay=true;
  assert.match(render({...s,result:replay},view),/伤敌 <b>150<\/b>/);
  replay.events=replay.events.filter(e=>e.actorId!=="zhaolin");
  assert.doesNotMatch(render({...s,result:replay},view),/class="battle-honor"/);
  assert.doesNotMatch(render(s,{...view,play:{done:false,i:0}}),/class="battle-honor"/);
});

test("Closing a stale second tab cannot roll back victories in a shared campaign slot",()=>{
  const store = new Map();
  const get=()=>({getItem:k=>store.get(k) ?? null, setItem:(k,v)=>store.set(k,v)});
  const first=saveSlots(get), next=saveSlots(get);
  assert.equal(first.read("south"),null);
  assert.equal(first.write("south","5/19"),"saved");
  assert.equal(next.read("south"),"5/19");
  assert.equal(next.write("south","6/19"),"saved");
  assert.equal(first.changed("south"),true);
  assert.equal(first.write("south","5/19"),"changed");
  assert.equal(store.get("south"),"6/19");
  assert.equal(first.write("other","new"),"saved");
  assert.equal(next.changed("south"),false);
  assert.equal(first.read("south"),"6/19");
  assert.equal(first.write("south","7/19"),"saved");
  const restricted=saveSlots(()=>{throw Error("Unavailable");});
  assert.equal(restricted.write("south","8/19"),"memory");
  assert.equal(restricted.read("south"),"8/19");
});

test("First paint prepares the camp insignia and popular faces in hosted and offline builds",()=>{
  const prev=globalThis.Image;
  const asked=new Set(),decoded=new Set();
  try {
    globalThis.Image=class {
      set src(url){this.url=url;asked.add(url);}
      decode(){decoded.add(this.url);return Promise.resolve();}
    };
    prepareTitle(markup=>markup.replace("assets/","embedded/"));
    for(const {id} of [...STARTERS,...browseOfficers({}).cards]){
      assert.ok(asked.has("embedded/art/officers/"+id+".webp"));
    }
    assert.ok(asked.has("embedded/art/realm/camps-citadel.webp"));
    assert.ok(asked.has("embedded/art/realm/insignia-city.webp"));
    for (const url of asked) assert.ok(readFileSync(new URL("../"+url.replace("embedded/","assets/"),import.meta.url)).length>0,url);
    assert.deepEqual(decoded,asked);
    assert.ok(asked.size<=44);
  } finally {
    if (prev===undefined) delete globalThis.Image;
    else globalThis.Image=prev;
  }
});

test("Hosted cards match every full portrait, keep the right face during delivery and survive file loss",()=>{
  const data = JSON.parse(readFileSync(new URL("../assets/art/officer-miniatures.json",import.meta.url),"utf8"));
  const people = GENERALS.filter(g=>!g.detachment);
  const minis = {}, unique = new Set();
  for (const g of people) {
    const file=portraitSrc(g.id), thumb=data[g.id+".webp"];
    assert.equal(thumb.source,createHash("sha256").update(readFileSync(new URL("../"+file,import.meta.url))).digest("hex"));
    assert.equal(Buffer.from(thumb.webp,"base64").toString("ascii",8,12),"WEBP");
    unique.add(thumb.webp);
    minis[file]=thumb.webp;
  }
  assert.equal(unique.size,people.length);
  assert.ok(JSON.stringify(minis).length<180000);
  // Use a non-default officer to exercise a real cache miss.
  const key=portraitSrc(people.at(-1).id);
  const resolve=quickArt({textContent:"{}"},{textContent:JSON.stringify({[key]:minis[key]})});
  const preload=`src="${key}"`;
  assert.equal(resolve(preload),preload);
  const html=resolve(render(null,{mode:"title",album:{group:"all",page:12}}));
  const url=html.match(/background-image:url\('(blob:[^']+)'\)/)?.[1];
  assert.ok(url);
  assert.ok(html.includes(`" ${preload} data-crest=`));
  const img={tagName:"IMG",className:"folio-face",classList:{contains:()=>false},closest:()=>null,src:key,
    getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}};
  let fail;
  protectArt({addEventListener(type,fn){fail=()=>fn({target:img})}});
  fail();
  assert.equal(img.src,key+"?retry=1");
  fail();
  assert.equal(img.src,url);
  assert.ok(keepRecoveredArt(img,{className:img.className,getAttribute:()=>key}));
  fail();
  assert.match(img.src,/^data:image\/svg\+xml/);
  URL.revokeObjectURL(url);
});
