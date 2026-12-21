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
  const translate = (x,y) => `translate3d(${x}px,${y}px,0)`;
  const scale = p => `scaleX(${p})`;

  function attack(beat) {
    const e = beat[0], src = units.get(e.actorId), dst = units.get(e.targetId);
    const friendly = ["heal","buff"].includes(e.kind);
    const ranged = ["mechanic","archer","scheme","medic","support"].includes(src?.klass) || e.kind === "scheme";
    duration = e.kind === "counter" ? 335 : e.skill ? 640 : 495;
    chip.textContent = `第 ${e.round || 1} 回合`;
    if (e.skill) {
      skill.textContent = e.skill;
      motion(skill,[{opacity:0},{opacity:1,offset:0.17},{opacity:1,offset:0.76},{opacity:0}],duration);
    }
    if (!src || reduced) return;
    const dx = dst ? dst.x - src.x : 0, dy = dst ? dst.y - src.y : 0;
    const dist = Math.max(1, Math.hypot(dx,dy));
    const stride = friendly ? 0 : ranged ? 12 : Math.max(0, dist - 82);
    const x = dx/dist*stride, y = dy/dist*stride;
    src.el.style.zIndex = "640";
    motion(src.squad,[
      {transform:translate(0,0), easing:"ease-out"},
      {transform:translate(src.side ? 8 : -8,2),offset:.14,easing:"cubic-bezier(.28,0,.28,1)"},
      {transform:translate(x,y-5),offset:.43,easing:"ease-out"},
      {transform:translate(x*.96,y*.96),offset:.54,easing:"cubic-bezier(.38,.04,.28,1)"},
      {transform:translate(0,0)}
    ],duration);
    for (const [cls,rest] of [["standing",1],["striking",0]]) {
      motion(src.squad.querySelector("."+cls), [
        {opacity:rest},{opacity:rest,offset:.13},{opacity:1-rest,offset:.26},
        {opacity:1-rest,offset:.58},{opacity:rest,offset:.77},{opacity:rest}
      ],duration);
    }
    if (ranged && !friendly) for (const shot of beat) {
      const target = units.get(shot.targetId);
      if (!target) continue;
      const vx = target.x-src.x, vy = target.y-src.y;
      const rotate = ` rotate(${Math.atan2(vy,vx)}rad)`;
      const arrow = effect("missile",src.x,src.y-32);
      motion(arrow, [
        {transform:translate(0,0)+rotate,opacity:0},
        {transform:translate(0,0)+rotate,opacity:1,offset:.28},
        {transform:translate(vx*.55,vy*.55-24)+rotate,opacity:1,offset:.69},
        {transform:translate(vx,vy)+rotate,opacity:.2}
      ],duration*.46,true);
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
        if (!dst.hp) dst.el.classList.add("down");
      }
      const good = e.kind === "heal" || e.kind === "buff";
      const label = ({ miss:"闪避", block:"格挡", buff:"鼓舞", crit:"暴击 ", counter:"反击 " })[e.kind] || "";
      const text = (e.kind === "buff" ? e.skill || label : label) + (diff ? (diff>0?"+":"") + diff : "");
      if (text) {
        const damage = effect("hit-value " + (good ? "gain" : e.kind),dst.x,dst.y-68,text);
        motion(damage,[
          {opacity:0,transform:translate(0,5)},
          {opacity:1,transform:translate(0,-4),offset:.13},
          {opacity:1,transform:translate(0,reduced?-4:-27),offset:.66},
          {opacity:0,transform:translate(0,reduced?-4:-38)}
        ],655,true);
      }
      if (reduced) continue;
      if (diff < 0 || e.kind === "miss") {
        const dx = (dst.side?1:-1)*(e.kind === "miss"?31:13);
        motion(dst.squad,[
          {transform:translate(0,0),easing:"ease-out"},
          {transform:translate(dx,-3),offset:.32,easing:"ease-in-out"},
          {transform:translate(0,0)}
        ],240);
      }
      if (e.kind === "miss") continue;
      const type = good ? "glow" : e.kind==="scheme" ? "thunder" :
        e.kind==="skill" ? "flame" : e.kind==="block" ? "clash" : "slash";
      const fx = effect(`strike-fx ${type}`,dst.x,dst.y-31);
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
        if (actor) actor.el.style.zIndex = String(actor.y);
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
  return { sync, dispose };
}
