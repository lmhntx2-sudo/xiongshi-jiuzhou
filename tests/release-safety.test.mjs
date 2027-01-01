import test from "node:test";
import assert from "node:assert/strict";
import {createGame} from "../js/state.js";
import {newInn,innAction} from "../js/inn-ui.js";
import {saveText,readBackup} from "../js/save-backup.js";
import {saveSlots} from "../js/save-slots.js";
import {prepareRiver,prepareJiangling,prepareSummit} from "./fixtures/campaign.mjs";

const key="xiongshi-jiuzhou-v2", preview="xiongshi-jiuzhou-coop-preview-v1";
let serial=0;
// Run the real controller against disposable storage and event targets.
// No browser profile, remote service, or timer participates.
async function run({raw=null,hash="",samples={},quota=false,deny=false},check){
  const data=new Map([[key,raw]]),events={},field={value:"",select(){},focus(){}};
  const localStorage={
    getItem:k=>{if(deny&&k===key)throw Error("denied");return data.get(k)??null;},
    setItem:(k,v)=>{if(quota)throw Error("full");data.set(k,v);},
    removeItem:k=>data.delete(k)
  };
  const app={addEventListener:(id,fn)=>events[id]=fn,contains:()=>true,
    querySelector:q=>q.includes("savejson")?field:null};
  const location=new URL("https://example.invalid/project/"+hash);
  const env={location,localStorage,history:{replaceState(){}},matchMedia:()=>({matches:true}),
    window:{localStorage,addEventListener:(id,fn)=>events[id]=fn,requestIdleCallback(){},confirm:()=>true},
    document:{getElementById:id=>samples[id]?{textContent:saveText(samples[id])}:null,
      querySelector:()=>app,addEventListener(){},createElement:()=>({})},
    setInterval:()=>0,setTimeout:()=>0,clearTimeout:()=>{}};
  const old=Object.keys(env).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
  try{
    Object.assign(globalThis,env);
    await import("../js/main.js?regression="+(++serial));
    const act=(act,arg="")=>events.click({target:{closest:()=>({dataset:{act,arg}})}});
    const archive=()=>{act("open","secretary");act("archive","save");};
    check({app,act,field,data,events,archive});
  }finally{
    for(const [k,d] of old)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
}
test("release ignores preview links and does not write from the title",async()=>{
  for(const hash of ["#river","#jiangling","#crown","#tavern","#league"]){
    const raw=saveText(createGame());
    await run({raw,hash},({app,data,events})=>{
      assert.ok(app.innerHTML.includes('data-act="continue"'));
      events.pagehide();assert.equal(data.get(key),raw);assert.equal(data.size,1);
    });
  }
});
test("three checkpoint links persist in their own preview slots",async()=>{
  const samples={"campaign-sample":createGame(),"river-sample":prepareRiver(),
    "port-sample":prepareJiangling(),"crown-sample":prepareSummit()};
  for(const [hash,suffix] of [["#river","redcliffs"],["#jiangling","jiangling"],["#crown","crown"]]){
    await run({raw:"untouched",hash,samples},({events,data})=>{
      events.pagehide();assert.equal(data.get(key),"untouched");assert.equal(data.size,2);
      assert.ok(data.get(preview+"-"+suffix+"-v1"));
    });
  }
});
test("text exported by the preview does not load into a release slot",async()=>{
  const s=createGame(),v=newInn(s,true);
  innAction(s,v,"inn-panel","wallet");innAction(s,v,"inn-refill");
  assert.equal(s.tavern.tickets,29);
  await run({samples:{"campaign-sample":s}},({act,archive,field})=>{
    act("trial-city");archive();act("export");
    assert.equal(readBackup(field.value,{preview:true}).tavern.tickets,29);
    assert.throws(()=>readBackup(field.value),/试玩/);
  });
});
test("older simulated days cannot enter release, ordinary v2 imports remain valid",()=>{
  const s=createGame(),v=newInn(s,true);
  assert.equal(readBackup(saveText(s)).version,2);
  innAction(s,v,"inn-panel","next");innAction(s,v,"inn-advance");
  assert.ok(s.tavern.offset>0);assert.throws(()=>readBackup(saveText(s)),/试玩/);
});
test("invalid local wallet cannot be silently replaced with starter resources",async()=>{
  const s=createGame();newInn(s);s.tavern.tickets=-1;s.tavern.ingots=321;
  const raw=saveText(s);
  await run({raw},({act,events,data})=>{
    act("continue");events.pagehide();assert.ok(data.get(key)===raw);
  });
});
test("new games leave unreadable originals and failed reads untouched",async()=>{
  for(const [raw,deny] of [["{broken",false],[saveText(createGame()),true]]){
    await run({raw,deny},({act,events,data})=>{
      act("begin");events.pagehide();assert.ok(data.get(key)===raw);
    });
  }
});
test("quota fallback reset cannot delete another tab's newer progress",()=>{
  const disk=new Map([[key,"old"]]);
  const slots=saveSlots(()=>({getItem:k=>disk.get(k),setItem(){throw Error("full");},removeItem:k=>disk.delete(k)}));
  slots.read(key);assert.equal(slots.write(key,"temporary"),"memory");
  disk.set(key,"newer");slots.clear(key);assert.equal(disk.get(key),"newer");
});
test("failed conflict reads do not permit blind writes",()=>{
  let raw="A",deny=false;
  const slots=saveSlots(()=>({getItem(){if(deny)throw Error();return raw;},setItem(k,v){raw=v;}}));
  slots.read(key);raw="B";deny=true;
  assert.equal(slots.write(key,"C"),"memory");assert.equal(raw,"B");
});
test("an import asks first, cancellation preserves progress and old timestamps give no bonus",async()=>{
  await run({},({act,archive,field,data,app})=>{
    act("begin");archive();const raw=data.get(key);
    const other=createGame({name:"迁移"});other.lastReal=Date.now()-86400000;other.res.orders=1;
    field.value=saveText(other);act("import");assert.ok(app.innerHTML.includes("将覆盖"));
    act("confirm-no");assert.equal(data.get(key),raw);
    act("import");act("confirm-yes");const imported=JSON.parse(data.get(key));
    assert.equal(imported.lord,"迁移");assert.equal(imported.res.orders,1);
  });
});
test("memory-only imports warn before closing the page",async()=>{
  await run({quota:true},({act,archive,field,app})=>{
    act("begin");archive();field.value=saveText(createGame());act("import");act("confirm-yes");
    assert.ok(app.innerHTML.includes("仅本次"));
  });
});
test("migration explains an active lineup reduction and keeps both gear and roster",async()=>{
  const s=prepareRiver();s.forms.yulin=1;delete s.formation.reserves;
  await run({raw:saveText(s)},({act,app,data})=>{
    act("continue");const next=JSON.parse(data.get(key));
    assert.equal(Object.keys(next.formation.slots).length,2);
    assert.deepEqual(next.generals,JSON.parse(JSON.stringify(s.generals)));
    assert.ok(app.innerHTML.includes("请检查布阵"));
  });
});
test("failed storage removal does not falsely report success",()=>{
  const slots=saveSlots(()=>({getItem:()=>"A",removeItem(){throw Error("denied");}}));
  slots.read(key);assert.equal(slots.clear(key),false);assert.equal(slots.read(key),"A");
});
test("a local camp accrues once on continue, with no replay on a second immediate load",async()=>{
  const s=createGame();s.res.orders=1;s.lastReal=Date.now()-2*86400000;
  const raw=saveText(s);
  let after;
  await run({raw},({data,act})=>{
    assert.equal(data.get(key),raw);act("continue");after=data.get(key);
    const first=JSON.parse(after);assert.ok(first.res.orders>1);assert.equal(first.abs,s.abs);
  });
  await run({raw:after},({data,act})=>{
    act("continue");const again=JSON.parse(data.get(key));
    assert.deepEqual(again.res,JSON.parse(after).res);
    assert.deepEqual(again.news,JSON.parse(after).news);
  });
});
test("invalid daily tasks leave the original bytes untouched",async()=>{
  const s=createGame();s.daily.tasks=[null];const raw=saveText(s);
  await run({raw},({data,act,events})=>{
    act("continue");events.pagehide();assert.ok(data.get(key)===raw);
  });
});
test("a stale tab cannot confirm an import over a newer session",async()=>{
  await run({},({act,archive,field,data,events})=>{
    act("begin");archive();field.value=saveText(createGame());act("import");
    const newer=saveText(createGame({name:"新档"}));data.set(key,newer);
    act("confirm-yes");events.pagehide();assert.equal(data.get(key),newer);
  });
});
test("preview file downloads and session saves are marked, with valid preview round trips",async()=>{
  let href;
  await run({samples:{"campaign-sample":createGame()}},({data,act,archive})=>{
    act("trial-city");archive();
    document.body={append:link=>{href=link.href;}};
    document.createElement=()=>({click(){},remove(){}});
    act("backup-download");
    assert.throws(()=>readBackup(data.get(preview+"-south-v1")),/试玩/);
  });
  const {resolveObjectURL}=await import("node:buffer");
  try{
    const body=await resolveObjectURL(href).text();
    assert.throws(()=>readBackup(body),/试玩/);
    assert.equal(readBackup(body,{preview:true}).version,2);
  }finally{URL.revokeObjectURL(href);}
});
test("a same-origin preview cannot open the production alliance database",async()=>{
  const names=[],db=new Map();
  const env={document:{getElementById:()=>null},localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},
    indexedDB:{open(name){
      names.push(name);
      // Stop after observing the requested name. Never create or read a realm.
      const req={};queueMicrotask(()=>req.onerror());return req;
    }}};
  const old=Object.keys(env).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
  try{
    Object.assign(globalThis,env);
    const {connectAlliance}=await import("../js/alliance-store.js?regression");
    for(const [slot,trial] of [[key,false],[preview,true]]){
      const client=connectAlliance(slot,createGame(),()=>{},trial);
      await assert.rejects(client.send({kind:"poll"}),/本机战区/);
    }
    assert.equal(names[0],"jiuzhou-private-world-1");
    assert.notEqual(names[0],names[1]);
  }finally{
    for(const [k,d] of old)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  }
});

test("a protected slot can be recovered by explicit confirmation, preserving the original",async()=>{
  await run({raw:"{broken"},({act,archive,field,data,app})=>{
    act("begin");archive();field.value=saveText(createGame({name:"恢复"}));
    act("import");act("confirm-yes");assert.equal(data.get(key),"{broken");
    archive();assert.ok(app.innerHTML.includes('data-act="save-retry"'));
    act("save-retry");act("confirm-no");assert.equal(data.get(key),"{broken");
    act("save-retry");act("confirm-yes");
    assert.equal(data.get(key+"-recovery"),"{broken");
    assert.equal(readBackup(data.get(key)).lord,"恢复");
    assert.ok(!app.innerHTML.includes('data-act="save-retry"'));
  });
});

test("retry refuses changed data or a conflicting recovery copy without losing temporary progress",()=>{
  for(const changed of [true,false]){
    const data=new Map([[key,"original"],[key+"-recovery","previous"]]);
    const slots=saveSlots(()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}));
    slots.read(key);slots.protect(key);slots.write(key,"temporary");
    if(changed)data.set(key,"another tab");
    assert.notEqual(slots.retry(key),"saved");
    assert.equal(data.get(key),changed?"another tab":"original");
    assert.equal(data.get(key+"-recovery"),"previous");
    assert.equal(slots.read(key),"temporary");
  }
});

test("a quota error can be retried without creating a duplicate backup or changing other slots",()=>{
  let full=true;
  const data=new Map([[key,"old"],[preview,"other"]]);
  const slots=saveSlots(()=>({getItem:k=>data.get(k)??null,setItem(k,v){
    if(full)throw Error("quota");data.set(k,v);
  }}));
  slots.read(key);assert.equal(slots.write(key,"new"),"memory");
  assert.equal(slots.retry(key),"memory");full=false;
  assert.equal(slots.retry(key),"saved");assert.equal(slots.temporary(key),false);
  assert.deepEqual([...data],[[key,"new"],[preview,"other"]]);
});

test("a temporary slot cannot replace an unread original after a read error",()=>{
  const data=new Map([[key,"original"]]);
  let blocked=true;
  const slots=saveSlots(()=>({getItem(k){if(blocked)throw Error("blocked");return data.get(k)??null;},
    setItem:(k,v)=>data.set(k,v)}));
  assert.throws(()=>slots.read(key));slots.protect(key);slots.write(key,"new");blocked=false;
  assert.equal(slots.retry(key),"changed");assert.equal(data.get(key),"original");
  assert.equal(slots.read(key),"new");
});
