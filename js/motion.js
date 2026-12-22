// One visible wind-up per turn. A volley lands together, but follow-up hits,
// counters and old reports without turn numbers keep their own timing.
export function beatsFor(events) {
  const beats = [];
  for (const event of events) {
    const last = beats.at(-1);
    if (event.turn != null && last && last[0].turn === event.turn &&
        last[0].actorId === event.actorId && !last.some(e => e.targetId === event.targetId)) {
      last.push(event);
    } else beats.push([event]);
  }
  return beats;
}

export function afterHit(hp, max, e) {
  if (!e.amount || !e.targetId || ["miss","block","buff","info"].includes(e.kind)) return hp;
  return e.kind === "heal" ? Math.min(max, hp + e.amount) : Math.max(0,hp - e.amount);
}

// Replays only project the immutable battle record onto the view. Game state
// was settled once, at the time of the order. Nothing here grants rewards.
export function startBattle(root, result, play, onDone, pocket) {
  const $ = selector => root.querySelector(selector);
  const effects = $(".effects");
  const skill = $(".skillfloat");
  const log = $(".battlelog");
  const chip = $(".roundchip");
  const gauges = new Map(Array.from(pocket?.querySelectorAll("[data-hpfor]") || [],el=>[el.dataset.hpfor,el]));
  const phoneLog = pocket?.querySelector("[data-battle-lines]");
  const phonePause = pocket?.querySelector("[data-act=pause]");
  const phoneSpeed = pocket?.querySelector("[data-act=speed]");
  const progress = $(".battle-progress i");
  const totals = [$(".vsplate.ally i"), $(".vsplate.foe i")];
  const beats = beatsFor(result.events);
  const live = new Set();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sprites = new Map(Array.from(root.querySelectorAll("[data-unit]"), el => [el.dataset.unit, el]));
  const units = new Map();
  const remaining = [0,0], total = [0,0];
  for (const [side,army] of [result.left,result.right].entries()) {
    for (const u of army) {
      const id = u.uid || (side ? `${u.id}@${u.pos}` : u.id);
      const el = sprites.get(id);
      if (!el) continue;
      remaining[side] += u.hp;
      total[side] += u.maxHp;
      units.set(id, {
        ...u, el, side, x:+el.dataset.x, y:+el.dataset.y,
        squad:el.querySelector(".squad"), tally:el.querySelector(".unit-tally span"),
        bar:el.querySelector(".unit-tally i"),
      });
    }
  }

  let request = 0, previous = null, elapsed = 0, duration = 0, cursor = 0;
  let finished = false, hit = false;
  const motion = (el, frames, time, disposable = false) => {
    if (!el || typeof el.animate !== "function") {
      if (disposable) el?.remove();
      return;
    }
    const anim = el.animate(frames,{ duration:time, easing:"linear" });
    anim.playbackRate = play.speed;
    live.add(anim);
    anim.onfinish = anim.oncancel = () => {
      live.delete(anim);
      if (disposable) el.remove();
    };
  };
  const effect = (cn, x, y, text = "") => {
    const el = document.createElement("span");
    el.className = cn;
    el.style.cssText = `left:${x}px;top:${y}px`;
    el.textContent = text;
    effects.append(el);
    return el;
  };
  // Read the untransformed stage only on mount and resize. Landscape uses a
  // 1000 × 600 stage, while a phone has its own aspect ratio and formation.
  let size = 1, fieldWidth = 0, fieldHeight = 0;
  function layout() {
    const width = effects.clientWidth || 1000;
    const height = effects.clientHeight || 600;
    // An old movement path is no longer valid after rotating the field.
    // Retire only those visual effects. The immutable replay clock continues.
    if (width===fieldWidth && height===fieldHeight) return;
    fieldWidth=width;
    fieldHeight=height;
    if (live.size) {
      for (const a of live) a.cancel();
      live.clear();
    }
    size = Math.min(1,Math.max(.47,width/735));
    for (const u of units.values()) {
      u.x = Number(u.el.dataset.x) * width / 1000;
      u.y = Number(u.el.dataset.y) * height / 600;
    }
  }
  layout();
  const translate = (x,y) => `translate3d(${x}px,${y}px,0)`;
  const scale = p => `scaleX(${p})`;

  function volley(src,target,offset,magic=false) {
    const bolt = src.klass==="mechanic";
    const dx = target.x-src.x;
    const ax = Math.sign(dx)*29*size;
    const startY = src.y-(40+offset*.55)*size;
    const vx = dx-ax, vy = target.y-startY-(32-offset)*size;
    const arc = Math.min((bolt?13:magic?77:51)*size,Math.abs(vx)*.145)+(offset+4)*size*.41;
    const release = .22 + offset*.005;
    const arrow=effect(magic?"missile ember":bolt?"missile bolt":"missile",src.x+ax,startY);
    const path=[{opacity:0,offset:0,transform:translate(0,0)}];
    // Orient each shaft along the tangent to its ballistic arc.
    for (let i=0;i<=9;++i) {
      const p=i/9;
      path.push({
        transform:translate(vx*p,vy*p-4*arc*p*(1-p))+
          ` rotate(${Math.atan2(vy-4*arc*(1-2*p),vx)}rad)`,
        opacity:i===9?0:1,offset:release+(1-release)*p
      });
    }
    motion(arrow,path,duration*.46,true);
  }

  function embark(src,x,y,ranged) {
    const dir=src.side?-1:1;
    const cavalry=src.klass==="cavalry";
    const step=(cavalry?6:3.5)*size;
    const reach=Math.min(1,Math.hypot(x,y)/(120*size));
    const displacement=(p,lift=0)=>translate(x*p,y*p-lift*step*reach);
    // Load the leading foot, accelerate to contact and hold for the hit.
    const path=[
      {transform:translate(0,0),easing:"ease-out"},
      {transform:translate(-dir*7*size,1.8*size),offset:.105,easing:"cubic-bezier(.48,0,.72,.6)"},
      {transform:displacement(.26,.58),offset:.235},
      {transform:displacement(.48),offset:.30},
      {transform:displacement(.79,1.08),offset:.375,easing:"ease-out"},
      {transform:displacement(1),offset:.458},
      {transform:displacement(.985),offset:.56,easing:"ease-in"},
      {transform:displacement(.72,.78),offset:.69},
      {transform:displacement(.48),offset:.765},
      {transform:displacement(.14,.75),offset:.87,easing:"ease-out"},
      {transform:displacement(0),offset:1}
    ];
    motion(src.squad,path,duration);
    // Each rank plants its feet in sequence. No scaling or stretching soldiers.
    for (const line of src.squad.querySelectorAll(".rank-file")) {
      const rear=line.classList.contains("rear");
      const lag=rear ? .056 : 0;
      const pull=(rear?-1:1)*dir*size;
      motion(line,[
        {transform:translate(0,0)},
        {transform:translate(-4*dir*size,0),offset:.11+lag},
        {transform:translate(pull*10,-step*.55),offset:.295+lag},
        {transform:translate(pull*6,1*size),offset:.421+lag},
        {transform:translate(0,0),offset:.63+lag},
        {transform:translate(-pull*6,-step*.5),offset:.77+lag},
        {transform:translate(0,0)}
      ],duration);
      const draw=(ranged ? .14 : .27)+lag;
      for(const [cls,rest] of [["standing",1],["striking",0]]) {
        motion(line.querySelector("."+cls), [
          {opacity:rest},{opacity:rest,offset:draw},{opacity:1-rest,offset:draw+.035},
          {opacity:1-rest,offset:.58+lag},{opacity:rest,offset:.635+lag},{opacity:rest}
        ],duration);
      }
    }
  }

  function ring(dst,kind,hasLoss) {
    const block=kind==="block", spark=kind==="crit" || kind==="skill" || kind==="scheme";
    if (!hasLoss && !block) return;
    const hot=kind==="scheme";
    const x=dst.x+(dst.side?-19:19)*size, y=dst.y-36*size;
    const count=play.speed===3?3:spark?12:6;
    for(let i=0;i<count;i++){
      const theta=(i*.618+.32)*2*Math.PI;
      const v=(i%4+4)*(spark?11:7)*size;
      const dx=Math.cos(theta)*v;
      const dy=(Math.sin(theta)-.55)*v;
      const particle=effect("cinder"+(block?" steel":hot?" fire":""),x,y);
      const point=t=>translate(dx*t,dy*t+(hot?-16:37)*size*t*t)+` rotate(${Math.atan2(dy+50*size*t,dx)}rad)`;
      motion(particle,[
        {transform:point(0),opacity:1},
        {transform:point(.33),opacity:.95,offset:.3},
        {transform:point(.67),opacity:.77,offset:.63},
        {transform:point(1),opacity:0}
      ],hot?510:spark?355:266,true);
    }
  }

  function chargeDust(src,x,y) {
    const direction=src.side?1:-1;
    for (const f of [.1,.4,.72]) {
      const plume=effect("dust",src.x+x*f,src.y+y*f-6*size);
      motion(plume,[
        {opacity:0,transform:"scale(.4)"},
        {opacity:0,offset:.12+f*.24,transform:"scale(.5)"},
        {opacity:.86,offset:.36+f*.22,transform:translate(direction*8*size,-3*size)},
        {opacity:0,transform:translate(direction*38*size,-13*size)+" scale(1.5)"}
      ],duration*.95,true);
    }
  }

  function attack(beat) {
    const e = beat[0], src = units.get(e.actorId), dst = units.get(e.targetId);
    const friendly = ["heal","buff"].includes(e.kind);
    const ranged = ["mechanic","archer","scheme","medic","support"].includes(src?.klass) || e.kind === "scheme";
    const dx = dst && src ? dst.x - src.x : 0, dy = dst && src ? dst.y - src.y : 0;
    const length = Math.hypot(dx,dy)/size;
    const travel = Math.min(320,length*(src?.klass==="cavalry" ? .37 : .54));
    duration = !src || reduced ? 500 : e.kind==="counter" ? 405 :
      (e.skill ? 626 : 489) + (friendly ? 45 : ranged ? 90 : travel);
    chip.textContent = `第 ${e.round || 1} 回合`;
    if (e.skill) {
      const face=src?.el.querySelector(".skill-face");
      if (face) {
        const portrait=skill.querySelector("img");
        portrait.dataset.crest=face.dataset.crest;
        portrait.src=face.src;
        portrait.className=face.className;
        skill.querySelector("b").textContent=e.skill;
        skill.classList.toggle("red",!!src.side);
      }
      const shift=reduced?0:(src?.side?42:-42);
      motion(skill,[
        {translate:`${shift}px 0px`,opacity:0},
        {translate:"0px 0px",opacity:1,offset:.17},
        {translate:"0px 0px",opacity:1,offset:.83},
        {translate:`${-shift/2}px 0px`,opacity:0}
      ],duration);
    }

    if (!src || reduced) return;
    const dist = Math.max(1, Math.hypot(dx,dy));
    const stride = friendly ? 0 : ranged ? 9*size : Math.max(0, dist - (src.klass==="spear"?90:76)*size);
    const x = dx/dist*stride, y = dy/dist*stride;
    if (stride>55 && !ranged) chargeDust(src,x,y);
    src.el.style.zIndex = "640";
    embark(src,x,y,ranged);
    if (ranged && !friendly) for (const shot of beat) {
      const target = units.get(shot.targetId);
      if (!target) continue;
      if (src.klass==="scheme") volley(src,target,0,true);
      else if (src.klass==="archer") {
        for (const offset of (beat.length===1 && play.speed<3 ? [-13,-6,0,6,13] : [-5,3])) volley(src,target,offset);
      } else volley(src,target,0);
    }
  }

  function impact(beat) {
    for (const e of beat) {
      const dst = units.get(e.targetId || e.actorId);
      if (!dst) continue;
      const before = dst.hp;
      dst.hp = afterHit(before,dst.maxHp,e);
      const diff = dst.hp - before;
      if (diff) {
        remaining[dst.side] += diff;
        dst.tally.textContent = dst.hp;
        dst.bar.style.transform = scale(dst.hp/dst.maxHp);
        const gauge = gauges.get(e.targetId);
        if (gauge) {
          gauge.querySelector("em").textContent = dst.hp;
          gauge.querySelector("i b").style.transform = scale(dst.hp/dst.maxHp);
        }
        totals[dst.side].style.transform = scale(remaining[dst.side]/total[dst.side]);
        dst.el.classList.toggle("depleted", dst.hp < dst.maxHp*.48);
        if (!dst.hp) dst.el.classList.add("down");
      }
      const good = e.kind === "heal" || e.kind === "buff";
      const label = ({ miss:"闪避", block:"格挡", buff:"鼓舞", crit:"暴击 ", counter:"反击 " })[e.kind] || "";
      const text = (e.kind === "buff" ? e.skill || label : label) + (diff ? (diff>0?"+":"") + diff : "");
      if (text) {
        const damage = effect("hit-value " + (good ? "gain" : e.kind),dst.x,dst.y-68*size,text);
        motion(damage,[
          {opacity:0,transform:translate(0,5)},
          {opacity:1,transform:translate(0,-4),offset:.13},
          {opacity:1,transform:translate(0,reduced?-4:-27),offset:.66},
          {opacity:0,transform:translate(0,reduced?-4:-38)}
        ],655,true);
      }
      if (reduced) continue;
      if (diff < 0 || e.kind === "miss") {
        const dx = (dst.side?1:-1)*(e.kind === "miss"?31:13)*size;
        motion(dst.squad,[
          {transform:translate(0,0),easing:"ease-out"},
          {transform:translate(dx,-3),offset:.32,easing:"ease-in-out"},
          {transform:translate(0,0)}
        ],240);
      }
      if (e.kind === "miss") continue;
      ring(dst,e.kind,diff < 0);
      const type = good ? "glow" : e.kind==="scheme" ? "thunder" :
        e.kind==="skill" ? "flame" : e.kind==="block" ? "clash" : "slash";
      const fx = effect(`strike-fx ${type}`,dst.x,dst.y-31*size);
      motion(fx,[{opacity:0,transform:"scale(.4)"},{opacity:.95,transform:"scale(.95)",offset:.27},
        {opacity:0,transform:"scale(1.23)"}],good?420:270,true);
    }
    play.i += beat.length;
    progress.style.transform = scale(play.i/result.events.length);
    const lines = result.events.slice(Math.max(0,play.i-2),play.i);
    log.textContent = lines.map(e=>e.text).join("\n");
    if (phoneLog) phoneLog.textContent = chip.textContent+"\n"+log.textContent;
  }

  function frame(now) {
    request = 0;
    if (finished || play.paused || document.hidden) return;
    if (previous !== null) elapsed += Math.min(90, Math.max(0,now-previous))*play.speed;
    previous = now;
    const beat = beats[cursor];
    if (beat) {
      if (!duration) attack(beat);
      if (!hit && elapsed >= duration*.46) { impact(beat); hit = true; }
      if (elapsed >= duration) {
        const actor = units.get(beat[0].actorId);
        if (actor) actor.el.style.zIndex = actor.el.dataset.y;
        elapsed -= duration;
        duration = 0;
        hit = false;
        cursor++;
      }
    } else if (elapsed >= 350 || !beats.length) {
      dispose();
      onDone();
      return;
    }
    request = requestAnimationFrame(frame);
  }
  function sync() {
    const stopped = play.paused || document.hidden;
    $(".speeds [data-act=pause]").textContent = play.paused ? "继续" : "暂停";
    $(".speeds [data-act=speed]").textContent = `${play.speed}×`;
    if (phonePause) phonePause.textContent = play.paused ? "继续" : "暂停";
    if (phoneSpeed) phoneSpeed.textContent = `${play.speed}×`;
    root.classList?.toggle("frozen",stopped);
    root.classList?.toggle("labels",!!play.names);
    for (const button of [root.querySelector("[data-act=names]"),pocket?.querySelector("[data-act=names]")]) {
      if (!button) continue;
      button.textContent=play.names?"收起":"军情";
      button.setAttribute?.("aria-pressed",String(!!play.names));
    }
    for (const a of live) {
      if (a.playState === "finished") continue;
      if (a.playbackRate !== play.speed) a.playbackRate = play.speed;
      if (stopped) a.pause();
      else if (a.playState === "paused") a.play();
    }
    if (stopped) {
      if (request) cancelAnimationFrame(request);
      request = 0;
      previous = null;
    } else if (!finished && !request) request = requestAnimationFrame(frame);
  }
  function dispose() {
    finished = true;
    if (request) cancelAnimationFrame(request);
    for (const a of live) a.cancel();
    live.clear();
    document.removeEventListener("visibilitychange",sync);
  }
  document.addEventListener("visibilitychange",sync);
  sync();
  return { sync, dispose, layout };
}
