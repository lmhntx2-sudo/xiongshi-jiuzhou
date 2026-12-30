import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GENERAL, GENERALS, portraitSrc } from "../js/data.js";
import { createGame, revive, enlistCompanion, recruitGeneral, arm, place, dismissResult } from "../js/state.js";
import { prepareSouth, play } from "./fixtures/campaign.mjs";
import { newInn, innAction, renderInn, catalog } from "../js/inn-ui.js";
import { GRADES, grade, gradeCount, entranceQueue } from "../js/tavern.js";
import { entranceMarkup, paintArrival } from "../js/arrival.js";
import { signature } from "../js/signatures.js";
import { tryOfficer } from "../js/drill.js";
import { render } from "../js/ui.js";
import { costume, leaderCel } from "../js/commanders.js";
import { announce } from "../js/battle-ink.js";
import { flourish } from "../js/flourish.js";
import { FINERY, PASS_STYLE, TAVERN_POOL, inviteQuote, invite, openTavern, wishList, daysLeft, activatePass, dailyPass, advanceDay, markCampaign, markTask, claimTask, buyStyle, equipStyle, dressedCard, validTavern, styleFace, tavernDayChanged } from "../js/tavern.js";

const before=Date.parse("2026-12-23T15:59:59Z"),after=before+1000,day=86400000;
function fresh(now=before) {
  const s=createGame({name:"明月",generalId:"zhaolin"});
  openTavern(s,now);return s;
}
test("The local inn admits every named officer, while the normal recruitment gates stay in place",()=>{
  const s=fresh(),{res}=structuredClone(s);
  const base=createGame({name:"常山",generalId:"zhaolin"});
  assert.equal(TAVERN_POOL.length,152);
  assert.deepEqual(new Set(TAVERN_POOL),new Set(GENERALS.filter(g=>!g.detachment).map(g=>g.id)));
  assert.deepEqual(GRADES.map(gradeCount),[12,30,110]);
  assert.equal(TAVERN_POOL.filter(id=>GENERAL[id].foe).length,37);
  for(const id of ["pw_shu_82","zhangjiao",TAVERN_POOL.find(id=>GENERAL[id].foe)]){
    assert.equal(enlistCompanion(base,id).ok,false);
    assert.equal(recruitGeneral(base,id).ok,false);
    assert.equal(recruitGeneral(s,id).ok,false);
  }
  for(const id of TAVERN_POOL) {
    const g=GENERAL[id];
    assert.ok(g.name&&signature(id)&&existsSync(portraitSrc(id)),id);
    if(id!==s.mainGeneral)assert.ok(enlistCompanion(s,id).ok,id);
    assert.equal(enlistCompanion(s,id).ok,false);
  }
  for(const g of GENERALS.filter(g=>g.detachment))assert.equal(enlistCompanion(s,g.id).ok,false);
  assert.equal(s.generals.length,152);
  assert.deepEqual(s.res,res);
  assert.deepEqual(wishList(s),TAVERN_POOL);
  assert.ok(place(s,"qiantao",5).ok);
  assert.ok(arm(s).ok);assert.equal(s.formation.slots[5],"qiantao");
  const restored=revive(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.generals.map(x=>x.id),s.generals.map(x=>x.id));
  assert.equal(restored.formation.slots[5],"qiantao");
  const all=invite(restored,10,"pw_shu_82",before,()=>0);
  assert.equal(all.rebate,200);
  assert.equal(restored.generals.length,152);
});
test("First ten includes one free draw, reserves the selected general and credits every repeat",()=>{
  const s=fresh(),t=s.tavern;
  assert.deepEqual(inviteQuote(t,10),{due:10,cost:9,choice:true,ok:true});
  const copy=JSON.stringify(s);
  for (const args of [[10,""],[1,"qiantao"],[10,"zhaolin"],[10,"hz_path"],[10,"__proto__"],[0,""],[-1,""],[11,""]])
    assert.equal(invite(s,...args,before),null);
  assert.equal(invite(s,10,"qiantao",before,()=>1),null);
  assert.equal(JSON.stringify(s),copy);
  const buy=invite(s,10,"qiantao",before,()=>0);
  assert.equal(buy.cards[9].id,"qiantao");
  assert.ok(buy.cards[9].chosen&&!buy.cards[9].repeat);
  assert.equal(buy.rebate,180);assert.equal(t.ingots,1460);
  assert.equal(t.total,10);assert.equal(t.tickets,10);
  assert.equal(s.generals.filter(g=>g.id==="qiantao").length,1);
  assert.ok(Object.values(s.formation.slots).includes("qiantao"));
  assert.equal(t.history[0].n,10);
  assert.ok(validTavern(t));
  assert.equal(invite(s,10,"lili",before,()=>0).cards.length,10);
  assert.equal(t.tickets,0);assert.equal(invite(s,1,"",before),null);
});
test("All 152 draw intervals lead to a playable, saveable officer and respect the published boundaries",()=>{
  let start=0;
  for (const rank of GRADES) {
    const ids=TAVERN_POOL.filter(id=>grade(id)===rank);
    assert.equal(invite(fresh(),1,"",before,()=>start/100).cards[0].id,ids[0]);
    for (const [i,id] of ids.entries()) {
      const u=(start+rank.rate*(i+.5)/ids.length)/100;
      const s=fresh(),pick=invite(s,1,"",before,()=>u).cards[0];
      assert.equal(pick.id,id);
      assert.equal(pick.repeat,id===s.mainGeneral);
      assert.ok(place(s,id,5).ok&&arm(s).ok,id);
      const reload=revive(JSON.parse(JSON.stringify(s)));
      assert.equal(reload.formation.slots[5],id);
      assert.equal(reload.tavern.history[0].id,id);
      const report=tryOfficer(id).result;
      assert.equal(report.left[0].id,id);
      assert.ok(report.events.length>0,id);
      if(!pick.repeat){
        const wish=invite(fresh(),10,id,before,()=>u).cards;
        assert.equal(wish.filter(card=>card.id===id).length,1);
        assert.equal(wish.at(-1).id,id);
      }
    }
    start+=rank.rate;
  }
  assert.equal(start,100);
  const s=fresh(), snapshot=JSON.stringify(s);
  for(const bad of [NaN,-.01,1,Infinity,undefined])assert.equal(invite(s,1,"",before,()=>bad),null);
  assert.equal(JSON.stringify(s),snapshot);
});
test("Catalog pages, ranks, Traditional Chinese and courtesy names all resolve to the draw pool",()=>{
  const s=fresh(Date.now()),v=newInn(s);
  const go=(a,b)=>innAction(s,v,"inn-"+a,b);
  go("panel","pool");
  const ids=[];
  assert.equal(catalog(v).pages,13);
  for(let i=0;i<13;i++){
    const page=catalog(v);
    assert.equal(page.page,i);
    ids.push(...page.ids);
    assert.equal((renderInn(s,v).match(/class="ji-btn ji-choice"/g)||[]).length,page.ids.length);
    go("page","next");
  }
  assert.deepEqual(ids,TAVERN_POOL);
  assert.equal(catalog(v).page,12);
  for(const rank of GRADES){
    go("rank",rank.key);
    assert.equal(catalog(v).count,gradeCount(rank));
    assert.equal(catalog(v).page,0);
  }
  go("rank","all");
  for(const [query,id] of [["趙雲","zhaolin"],["典韋","pw_wei_60"],["孔明","pw_shu_88"]]){
    v.query=query;assert.ok(catalog(v).ids.includes(id),query);
  }
  v.query='"><b>X</b>';
  assert.equal(catalog(v).count,0);assert.doesNotMatch(renderInn(s,v),/<b>X<\/b>/);
  go("back");go("invite","10");v.query="孔明";go("confirm");
  assert.equal(s.tavern.total,0);
  go("wish","pw_shu_88");go("confirm");
  assert.equal(v.show.cards[0].id,"pw_shu_88");
});
test("One entrance per rare officer, with free previews, replay, skip, and reduced motion",()=>{
  const r=TAVERN_POOL.find(id=>grade(id).key==="r");
  const order=entranceQueue([{id:r},{id:"jiaxu"},{id:"qiantao"},{id:"jiaxu"},{id:"suncheng",chosen:true}]);
  assert.deepEqual(order.map(c=>c.id),["suncheng","qiantao","jiaxu"]);
  for(const reduced of [false,true]){
    const s=fresh(Date.now()),v=newInn(s), initial=JSON.stringify(s);
    const go=(a,b)=>innAction(s,v,"inn-"+a,b,Date.now(),reduced);
    go("entrance");assert.ok(v.show.preview);go("again");go("back");
    assert.equal(JSON.stringify(s),initial);
    go("invite","10");go("wish","qiantao");go("confirm");
    const earned=JSON.stringify(s);
    if(!reduced){
      assert.equal(v.dialog,"arrival");assert.match(renderInn(s,v),/ji-scene/);
      go("confirm");go("invite","1");
      for(const card of entranceQueue(v.result.cards)){
        assert.equal(v.show.cards[v.show.index].id,card.id);go("next");
      }
    }
    assert.equal(v.dialog,"result");go("replay","10");assert.equal(v.show.cards[0].id,"qiantao");
    go("skip");assert.equal(v.dialog,"result");go("back");go("panel","history");
    go("replay","10");go("again");go("skip");assert.equal(v.dialog,"history");
    assert.equal(JSON.stringify(s),earned);
  }
});
test("All 42 rare sequences use packaged art, support missing images and keep transforms balanced",()=>{
  let depth=0;
  const valid=(...args)=>{for(const x of args)if(typeof x==="number"&&!Number.isFinite(x))assert.fail("non-finite coordinate");};
  const gradient=(...args)=>{valid(...args);return {addColorStop:valid};};
  const c=new Proxy({globalAlpha:1,save(){depth++;},restore(){assert.ok(depth-->0);},
    createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>key in obj?obj[key]:valid});
  let count=0;
  for(const id of TAVERN_POOL.filter(id=>grade(id).key!=="r")){
    const html=entranceMarkup({cards:[{id}],index:0,preview:true}), art={};
    assert.ok(html.includes(GENERAL[id].name));
    for(const [,name,file] of html.matchAll(/data-layer="([^"]+)" alt="" src="([^"]+)"/g)){
      assert.ok(existsSync(file),file);
      art[name]={width:1024,height:768,complete:true};
    }
    assert.ok(art.gate&&art.sky&&art.face&&art.letters&&art.crest);
    assert.equal(!!art.hero,grade(id).key==="ssr");
    for(const t of [0,.17,.29,.41,.56,.84,1]){
      paintArrival(c,art,id,t,1000,550);assert.equal(depth,0);
      paintArrival(c,{},id,t,360,740);assert.equal(depth,0);
    }
    count++;
  }
  assert.equal(count,42);
});
test("Singles and batches share one counter, even on the ninth or tenth draw across midnight",()=>{
  for(let start=0;start<10;start++){
    const s=fresh(),t=s.tavern;
    for(let i=0;i<start;i++)assert.ok(invite(s,1,"",before,()=>0));
    const {cards}=invite(s,10,"qiantao",before,()=>.11);
    assert.equal(cards[9-start].n,10);
    assert.equal(cards[9-start].id,"qiantao");
    assert.ok(!cards[9-start].repeat);
    assert.equal(cards.filter(c=>c.chosen).length,1);
    assert.equal(t.tickets,10-start);
    assert.ok(!t.free && tavernDayChanged(t,after));
    openTavern(s,after);
    assert.equal(t.today.length,0);assert.ok(t.free);
    if(start===9){
      assert.equal(invite(s,1,"",after),null);assert.equal(t.total,19);
      const c=invite(s,1,wishList(s)[0],after);
      assert.equal(c.cost,0);assert.equal(c.cards[0].n,20);assert.ok(c.cards[0].chosen);
    }
  }
});
test("Thirty daily rewards stop at expiry and one permanent costume survives renewal",()=>{
  const s=fresh(),t=s.tavern;
  assert.equal(dailyPass(s,before),false);
  assert.ok(activatePass(s,before));assert.equal(activatePass(s,before),false);
  assert.equal(daysLeft(t),30);assert.equal(t.ingots,1580);
  assert.deepEqual(t.closet,[PASS_STYLE.id]);
  assert.ok(equipStyle(s,PASS_STYLE.id,false,before));
  for(let i=0;i<30;i++){
    assert.ok(dailyPass(s,before+i*day));
    assert.equal(dailyPass(s,before+i*day),false);assert.equal(daysLeft(t),30-i);
  }
  assert.equal(dailyPass(s,before+30*day),false);
  assert.equal(daysLeft(t),0);assert.equal(t.ingots,3380);assert.equal(t.tickets,49);
  assert.ok(activatePass(s,before+30*day));
  assert.deepEqual(t.equipped,[]);assert.deepEqual(t.closet,[PASS_STYLE.id]);
});
test("Day simulation never advances a campaign or allows duplicate missions or a clock rollback",()=>{
  const s=fresh(),t=s.tavern,old=s.abs;
  assert.equal(claimTask(s,"win",before),false);assert.equal(markTask(s,"unknown",before),false);
  for(const id of ["visit","duel","win"]){
    assert.ok(markTask(s,id,before));assert.ok(claimTask(s,id,before));
    assert.equal(claimTask(s,id,before),false);
  }
  assert.equal(t.tickets,23);advanceDay(s,before);
  assert.equal(s.abs,old);assert.deepEqual(t.claimed,[]);assert.deepEqual(t.today,[]);
  assert.ok(invite(s,1,"",before));openTavern(s,before-day);
  assert.equal(t.free,false);assert.deepEqual(t.today,["visit"]);
});
test("Unlocking all six styles is affordable, reversible, persistent and cosmetic only",()=>{
  const s=fresh(),t=s.tavern;
  const troops=structuredClone(s.generals);
  for(const f of FINERY){
    const orig=signature(f.id),base=structuredClone(orig);
    if(!f.cost){assert.equal(buyStyle(s,f.id,before),false);assert.ok(activatePass(s,before));}
    else {
      assert.equal(equipStyle(s,f.id,true,before),false);
      assert.ok(buyStyle(s,f.id,before));assert.equal(buyStyle(s,f.id,before),false);
    }
    assert.ok(t.equipped.includes(f.id));
    assert.equal(dressedCard(f.id,true).title,f.effect);
    assert.equal(dressedCard(f.id,false),orig);
    assert.deepEqual(orig,base);
    assert.ok(equipStyle(s,f.id,false,before));assert.ok(equipStyle(s,f.id,true,before));
    assert.ok(existsSync(styleFace(f.id)));
  }
  assert.equal(t.ingots,360);assert.equal(t.equipped.length,6);
  assert.deepEqual(s.generals,troops);
  const saved=revive(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(openTavern(saved,before),t);
  assert.equal(buyStyle(s,"constructor",before),false);
  const broke=fresh();broke.tavern.ingots=179;
  assert.equal(buyStyle(broke,"zhaolin",before),false);assert.equal(broke.tavern.ingots,179);
});
test("Real first-clear rewards come once, while equipped and original armies fight the exact same battle",()=>{
  const original=prepareSouth(),cosmetic=structuredClone(original);
  openTavern(cosmetic,before);buyStyle(cosmetic,"zhaolin",before);
  for(const s of [original,cosmetic]){
    const {act}=play(s);
    act("place","zhangliang",3);act("arm");act("campaignFight","hz1");
  }
  assert.ok(cosmetic.result.win);
  assert.deepEqual(cosmetic.result.events,original.result.events);
  assert.deepEqual(cosmetic.res,original.res);
  markCampaign(cosmetic,before);markCampaign(cosmetic,before);
  assert.equal(cosmetic.tavern.tickets,21);
  assert.deepEqual(cosmetic.tavern.today,["win"]);
  assert.equal(cosmetic.result.rewards.filter(x=>x==="招募令 2").length,1);
  markCampaign(original,before);assert.equal(original.tavern,undefined);
  const s=cosmetic;
  const replay={...s.result,replay:true,innPaid:false};
  s.result=replay;markCampaign(s,after);assert.equal(s.tavern.tickets,21);
  dismissResult(s);play(s).act("campaignFight","hz1");markCampaign(s,after);assert.equal(s.tavern.tickets,21);
  const fake=fresh();fake.result={kind:"battle",nodeId:"hz1",win:false};markCampaign(fake,before);assert.equal(fake.tavern.tickets,19);
});
test("Confirmation can be cancelled and duplicate cards can be highlighted individually",()=>{
  const s=fresh(Date.now()),v=newInn(s,true);
  const go=(a,b)=>innAction(s,v,"inn-"+a,b);
  go("invite","10");assert.equal(v.dialog,"choice");go("back");assert.equal(s.tavern.tickets,19);
  go("invite","10");go("wish","qiantao");go("confirm");go("confirm");
  assert.equal(v.result.cards.length,10);assert.equal(s.tavern.tickets,10);
  assert.equal(v.highlight,"qiantao");assert.equal(v.highlightNumber,10);
  assert.equal(v.show.cards[0].id,"qiantao");go("skip");
  go("highlight","1");assert.equal(v.highlightNumber,1);
  assert.equal(renderInn(s,v).match(/ji-loot"[^>]*aria-pressed="true"/g).length,1);
  go("back");go("tab","silk");go("skin","qiantao");go("buy");go("back");
  assert.equal(s.tavern.closet.length,0);
  go("buy");go("pay");assert.deepEqual(s.tavern.equipped,["qiantao"]);
  for(const tab of ["inn","silk","tasks","moon"]){
    go("tab",tab);
    const page=renderInn(s,v);
    assert.doesNotMatch(page,/https?:|undefined|NaN/);
    assert.match(page,/试玩 · 不扣款/);
    for(const m of page.matchAll(/src="([^"]+)"/g))assert.ok(existsSync(m[1]),m[1]);
  }
});
test("The public tavern offers the same generals, daily play and cosmetics without preview refills or advancing the clock",()=>{
  const s=fresh(Date.now()),v=newInn(s,false);
  const go=(action,arg="")=>innAction(s,v,"inn-"+action,arg);
  const clean=()=>assert.doesNotMatch(renderInn(s,v),/模拟次日|HK\$|免费补给|试玩|inn-refill|inn-advance/);
  for(const tab of ["inn","silk","tasks","moon"]){go("tab",tab);clean();}
  const before=structuredClone(s.tavern);
  go("panel","wallet");clean();go("refill");go("back");go("panel","next");go("advance");
  assert.equal(v.dialog,"");assert.deepEqual(s.tavern,before);
  go("tab","moon");go("panel","pass");clean();go("activate");go("daily");go("daily");
  assert.equal(s.tavern.ingots,before.ingots+360);assert.equal(s.tavern.tickets,before.tickets+1);
  assert.equal(s.tavern.day,before.day);assert.equal(s.tavern.offset,0);
  const testRoom=newInn(s,true);
  innAction(s,testRoom,"inn-panel","wallet");innAction(s,testRoom,"inn-refill");
  assert.equal(s.tavern.tickets,before.tickets+11);
});

test("A bad demo save resets only its wallet and history, without injecting a fake officer",()=>{
  for(const fragment of [{ingots:-1},{tickets:"5"},{history:[{id:"__proto__"}]},{equipped:["zhaolin"]},{claimed:["bad"]},{closet:["x"]}]){
    const s=fresh(),beforeArmy=structuredClone(s.generals);
    Object.assign(s.tavern,fragment);assert.equal(validTavern(s.tavern),false);
    assert.ok(validTavern(openTavern(s,before)));assert.deepEqual(s.generals,beforeArmy);
  }
});
test("Six separate battlefield outfits, registered poses and finite strokes, even on slow connections",()=>{
  let depth=0,maxWeight=0,painted=0;
  const check=(...args)=>{for(const v of args)if(typeof v==="number")assert.ok(Number.isFinite(v)&&Math.abs(v)<5000,"coordinate "+v)};
  const gradient=(...v)=>{check(...v);return {addColorStop:check}};
  const c=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},createRadialGradient:gradient,
    createLinearGradient:gradient,drawImage(...args){check(...args);painted++;}},
    {get:(obj,key)=>key in obj?obj[key]:check,set:(obj,key,v)=>{if(key==="lineWidth")maxWeight=Math.max(maxWeight,v);obj[key]=v;return true;}});
  const sheet={width:960,height:640,complete:true};
  for(const skin of FINERY){
    const scene=tryOfficer(skin.id);
    scene.looks=[skin.id];scene.backToInn=true;scene.lookAvailable=true;
    const html=render(scene,{mode:"practice",practice:scene,screen:"battle",play:{i:0,speed:1}});
    assert.match(html,/data-look="silk"/);assert.match(html,/ceremony\.webp/);assert.match(html,/portents\.webp/);
    assert.ok(html.includes(styleFace(skin.id)));
    assert.match(html,/看原版/);
    const card=dressedCard(skin.id,true);
    const model=costume(card,GENERAL[skin.id]);assert.equal(model[1],skin.row);
    const src={side:0,x:230,y:294,size:1,pos:5,hit:0,rush:.5};
    const action={card,src,targets:[{u:{x:616,y:270},e:{kind:"skill"}},{u:{x:700,y:420},e:{kind:"miss"}}],
      portrait:1010,panel:685,lead:1695,who:{name:card.name,side:0,skill:card.skill,face:sheet,spell:card.school}};
    for(const art of [{},{portents:sheet}]){
      for(let i=0;i<=60;i++){
        const phase=i/60;
        const parts=[];
        leaderCel(parts,{...src,phase},model,sheet,false,phase*1300,art);
        assert.equal(Math.floor(parts[0].frame/4),skin.row);
        flourish(c,art,action,phase,.95);assert.equal(depth,0);
        announce(c,art,action,1695*phase,1000,600);assert.equal(depth,0);
      }
      flourish(c,art,{...action,targets:[]},.5,1);
    }
  }
  assert.ok(maxWeight<50,"Oversized stroke "+maxWeight);
  assert.ok(painted>350);
  for (const file of ["ceremony","portents"]) assert.ok(readFileSync("assets/art/motion/"+file+".webp").length>15000);
});
