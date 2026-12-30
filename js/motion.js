import { cue, hush, soundOn } from "./battle-sound.js?v=97f666ac0abd";
import { usable, companyCels, drawArmy, paintStrike, wind, wake } from "./battle-paint.js?v=97f666ac0abd";
import { GENERAL } from "./data.js?v=97f666ac0abd";
import { costume } from "./commanders.js?v=97f666ac0abd";
import { dressedCard } from "./tavern.js?v=97f666ac0abd";
import { flourish } from "./flourish.js?v=97f666ac0abd";
import { paintSalvo } from "./river-paint.js?v=97f666ac0abd";
import { signatureForTurn, replayLines } from "./signatures.js?v=97f666ac0abd";
import { announce } from "./battle-ink.js?v=97f666ac0abd";
import { paintTechnique } from "./battle-techniques.js?v=97f666ac0abd";

// One visible wind-up per turn. A volley lands together, but follow-up hits,
// counters and old reports without turn numbers keep their own timing.
export function beatsFor(events) {
  const beats = [];
  for (const event of events) {
    const last = beats.at(-1);
    if (event.turn != null && last && last[0].turn === event.turn &&
        last[0].actorId === event.actorId &&
        (event.kind === "info" || !last.some(e => e.kind !== "info" && e.targetId === event.targetId))) {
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
  const label = $(".move-name");
  const log = $(".battlelog");
  const chip = $(".roundchip");
  const gauges = new Map(Array.from(pocket?.querySelectorAll("[data-hpfor]") || [],el=>[el.dataset.hpfor,el]));
  const phoneLog = pocket?.querySelector("[data-battle-lines]");
  const phonePause = pocket?.querySelector("[data-act=pause]");
  const phoneSpeed = pocket?.querySelector("[data-act=speed]");
  const progress = $(".battle-progress i");
  const totals = [$(".vsplate.ally i"), $(".vsplate.foe i")];
  const beats = beatsFor(result.events);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sprites = new Map(Array.from(root.querySelectorAll("[data-unit]"), el => [el.dataset.unit, el]));
  const art = Object.fromEntries(Array.from(root.querySelectorAll("[data-paint]"), el=>[el.dataset.paint,el]));
  const stage = $(".iso-fit");
  const shade = $(".battle-light");
  const lines = replayLines(result.events);
  const layers = [".ink-ranks",".ink-effects",".ink-cut"].map(k=>$(k)?.getContext?.("2d"));
  const [rank,fx,cut] = layers;
  const units = new Map();
  const remaining = [0,0], total = [0,0];
  for (const [side,army] of [result.left,result.right].entries()) {
    for (const u of army) {
      const id = u.uid || (side ? `${u.id}@${u.pos}` : u.id);
      const el = sprites.get(id);
      if (!el) continue;
      remaining[side] += u.hp;
      total[side] += u.maxHp;
      const card=dressedCard(u.id,!side && el.dataset.look==="silk");
      units.set(id, {
        card,costume:costume(card,GENERAL[u.id]||u),
        ...u,el,side,id:u.id,klass:u.klass || el.dataset.class,face:el.querySelector(".skill-face"),
        squad:el.querySelector(".squad"), tally:el.querySelector(".unit-tally span"),
        bar:el.querySelector(".unit-tally i"),spirit:el.querySelector(".spirit"),
        depth:[.91,1,1.065][Number(el.dataset.rank)] || 1,
      });
    }
  }

  let request=0, previous=null, elapsed=0, cursor=0, clock=0;
  let finished=false, hit=false, action=null, labelUntil=0, wait=0;
  let s=1,w=0,h=0;
  const floating=[];
  const scale=value=>`scaleX(${value})`;
  const limit=n=>Math.min(1,Math.max(0,n));
  const smooth=x=>x*x*(3-2*x);
  const span=(v,a,b)=>limit((v-a)/(b-a));
  const linked=(one,two)=>one?.turn!=null && one.turn===two?.turn && !!one.skill &&
    one.actorId===two.actorId && !!one.targetId && one.targetId===two.targetId &&
    (one.skill===two.skill || (!two.skill && GENERAL[units.get(one.actorId)?.id]?.skill==="tiechong"));
  function layout() {
    const width=effects.clientWidth || 1000;
    const height=effects.clientHeight || 600;
    if(w===width && h===height)return;
    w=width;h=height;
    s=Math.min(1.12,Math.max(.36,Math.min(w/761,h/564)));
    const density=Math.min(2,window.devicePixelRatio||1,1650/w);
    for (const c of layers) {
      if(!c) continue;
      c.canvas.width=Math.round(w*density);
      c.canvas.height=Math.round(h*density);
      c.setTransform(c.canvas.width/w,0,0,c.canvas.height/h,0,0);
      c.imageSmoothingQuality="medium";
    }
    for (const u of units.values()) {
      u.x=Number(u.el.dataset.x)*w/1000;
      u.y=Number(u.el.dataset.y)*h/600;
    }
    paint();
  }

  function prepare(beat) {
    const e=beat[0],src=units.get(e.actorId);
    const follow=linked(beats[cursor-1]?.[0],e);
    const chain=linked(e,beats[cursor+1]?.[0]);
    const card=follow&&src?.card || (signatureForTurn(src?.card,e,src?.shown)?src.card:null);
    const firstUse=!!card && !follow && !src.shown;
    const partial=card && e.kind==="info" && !!e.targetId && card.help;
    const targets=beat.filter(ev=>ev.kind!=="info"||partial&&ev===e)
      .map(ev=>({u:units.get(ev.targetId || ev.actorId),e:ev})).filter(t=>t.u);
    const dst=targets[0]?.u;
    const heal=e.kind==="heal" || e.kind==="buff" || !!partial;
    const indirect=!heal && ((e.turn!==0 && src?.klass==="scheme") || e.kind==="scheme");
    const fire=indirect && (card?GENERAL[card.id].skill==="huoji":!!e.skill || src?.id==="jiaxu");
    const ranged=e.turn===0 || indirect || heal || ["archer","mechanic","scheme","medic","support"].includes(src?.klass);
    const spell=e.turn===0?"军令":card?.school || (indirect?"施法":e.kind==="heal"?"医术":e.kind==="buff"?"军令":"战法");
    const key=e.skill || card?.skill || (indirect?(fire?"火矢":"雷击"):"");
    const name=e.turn===0?"水师":src?.name || e.actor;
    const isDian=card?.model==="dian"&&!card.skin;
    const full=card?firstUse:!!e.skill && !follow && !heal;
    const portrait=e.turn!==0 && src && !reduced && cut && full ? isDian?1060:card?1010:820 : 0;
    const panel=portrait && card ? isDian&&usable(art.comic)?545:685 : 0;
    const lead=portrait+panel;
    const dist=(src && dst)?Math.hypot(src.x-dst.x,src.y-dst.y)/s:0;
    const length=(!src || reduced)?500:e.turn===0?1440:follow?(isDian?582:674):
      card&&!isDian?(firstUse?card.ms:Math.round(card.ms*(heal?.62:.74))):
      e.kind==="info"?390:e.kind==="counter"?518:heal?672:ranged?(indirect?800:653):
      Math.min(1030,(e.skill?720:511)+dist*(src.klass==="cavalry" ? .39:.56));
    const duration=lead+length;
    const when=lead+length*(!src||reduced ? .46:.5);
    chip.textContent=e.turn===0?"水师先攻":`第 ${e.round||1} 回合`;
    if(src && key && !follow && label) {
      label.textContent=`${name}  ·  ${e.skill||card?spell:"普攻"}  ·  ${card?.title || key}`;
      label.className="move-name on"+(src.side?" enemy":"")+(indirect?" sorcery":"");
      labelUntil=clock+duration+Math.max(180,800*play.speed-length);
    }
    if(src){
      src.el.classList.add("leading");
      if(card)src.shown=true;
      src.order=follow?(src.order||0)+1:0;
    }
    const chorus=card?.school==="战鼓" ? (e.charge||[]).map(([id])=>units.get(id)).filter(u=>u?.side===src.side) : [];
    if(full)cue("banner",.22,indirect?1.23:.95);
    return {src,dst,targets,main:e,heal,indirect,fire,ranged,chain,follow,card,chorus,order:src?.order||0,
      duration,length,lead,when,portrait,panel,who:{name,skill:key,spell,face:src?.face,side:src?.side}};
  }

  function word(unit,cls,text) {
    const el=document.createElement("span");
    el.className=`hit-value ${cls}`;
    el.textContent=text;
    effects.append(el);
    floating.push({unit,el,start:clock,life:Math.min(1100,710+140*(play.speed-1)),tag:cls==="status"});
  }
  function impact(beat) {
    const first=beat[0];
    if(first.kind!=="info"){
      const route=action.card?.route, finish=action.card?.finish;
      const effect=first.turn===0?(action.fire?"fire":"surf"):first.kind==="miss"?"draw":route==="drums"?"warDrum":
        route==="music"||finish==="bells"?"strings":action.heal?"chime":
        action.fire?"fire":finish==="tide"||route==="tide"?"surf":
        finish==="thunder"||action.indirect?"thunder":finish==="quake"?"march":"steel";
      cue(effect,first.skill||action.card ? .32:.17,action.follow ? .78:action.ranged?1.13:1);
      if(first.skill && !action.heal)cue("march",.22,.78);
    }
    for (const e of beat) {
      if (Array.isArray(e.charge)) for (const pair of e.charge) {
        if (!Array.isArray(pair)) continue;
        const meter=units.get(pair[0])?.spirit;
        if(!meter)continue;
        const value=Math.round(limit((Number(pair[1])||0)/100)*100);
        meter.style.setProperty("--qi",String(value/100));
        meter.classList.toggle("primed",value>=100);
        meter.title=`士气 ${Math.round(Number(pair[1])||0)}/100`;
        meter.setAttribute("aria-label",meter.title);
      }
      const dst=units.get(e.targetId || e.actorId);
      if(!dst)continue;
      if(e.kind==="info") {
        if(e.text?.includes("混乱"))word(dst,"status",e.targetId?"混乱":"失机");
        else if(action.heal && e.targetId) word(dst,"gain",e.text?.match(/士气 \+\d+/)?.[0] || "鼓舞未成");
        else if(e.skill && !e.targetId) word(dst,"status","无目标");
        continue;
      }
      const before=dst.hp;
      dst.hp=afterHit(before,dst.maxHp,e);
      const diff=dst.hp-before;
      if (diff) {
        const fraction=before/dst.maxHp;
        dst.priorCount=(dst.klass==="scheme"?1:dst.klass==="cavalry" || dst.id==="pw_wei_60"?4:6)-(fraction<.22?3:fraction<.5?2:fraction<.72?1:0);
        remaining[dst.side]+=diff;
        dst.tally.textContent=dst.hp;
        dst.bar.style.transform=scale(dst.hp/dst.maxHp);
        const gauge=gauges.get(e.targetId);
        if(gauge) {
          gauge.querySelector("em").textContent=dst.hp;
          gauge.querySelector("i b").style.transform=scale(dst.hp/dst.maxHp);
        }
        totals[dst.side].style.transform=scale(remaining[dst.side]/total[dst.side]);
        dst.el.classList.toggle("depleted",dst.hp<dst.maxHp*.48);
        if(!dst.hp)dst.el.classList.add("down");
      }
      const good=e.kind==="heal" || e.kind==="buff";
      if (!good) {
        dst.struck=clock;
        dst.miss=e.kind==="miss";
        dst.block=e.kind==="block";
      }
      const tag=({miss:"闪避", block:"格挡",buff:"鼓舞",crit:"暴击 ",counter:"反击 "})[e.kind]||"";
      const text=(e.kind==="buff"?(action.card?.school==="固守"?"铁壁":e.skill||tag):tag)+(diff?(diff>0?"+":"")+diff:"");
      if(text)word(dst,good?"gain":e.kind,text);
    }
    play.i+=beat.length;
    progress.style.transform=scale(play.i/result.events.length);
    log.textContent=lines.slice(Math.max(0,play.i-2),play.i).join("\n");
    if(phoneLog)phoneLog.textContent=chip.textContent+"\n"+log.textContent;
  }

  function travel(u,a,p) {
    const dir=u.side?-1:1;
    let dx=0,dy=0,rush=0;
    if(a.dst && !a.heal){
      const vx=a.dst.x-u.x,vy=a.dst.y-u.y;
      const r=Math.max(1,Math.hypot(vx,vy));
      const blade=(u.klass==="cavalry" || u.klass==="spear")?87:75;
      const distance=a.ranged?9*s:Math.max(0,r-blade*s);
      const into=smooth(span(p,.095,.477)), back=smooth(span(p,.61,.985));
      const at=a.follow?1:into;
      const weight=a.chain?at:at*(1-back);
      const brace=Math.sin(Math.PI*span(p,0,.194));
      rush=a.ranged?0:(into>0&&into<1 && !a.follow?Math.sin(Math.PI*into):0)
        +(!a.chain?Math.sin(Math.PI*back)*.76:0);
      dx=vx/r*distance*weight-dir*s*brace*(a.follow?4:8);
      dy=vy/r*distance*weight+s*(brace*1.9-rush*(u.klass==="cavalry"?6:3.7));
      if(a.card && !a.ranged && !a.follow){
        const arc=s*Math.sin(Math.PI*into);
        const path=a.card.route;
        if(path==="vault"||path==="plunge"||path==="dive")dy-=arc*(path==="vault"?90:path==="plunge"?61:48);
        else if(path==="swerve"||path==="wheel")dy+=arc*44*Math.cos(Math.PI*into);
        else if(path==="ambush"||path==="flank"||path==="pincer")dy+=arc*37;
        else if(path==="rush"||path==="stampede")dx+=dir*arc*13;
      }
    }
    return {dx,dy,rush};
  }

  function paint() {
    const a=action;
    const phase=a?(elapsed-a.lead)/a.length:1;
    const parts=[];
    let camera=0,shake=0;
    for(const c of layers) c?.clearRect(0,0,w,h);
    if(!reduced && rank)wind(rank,w,h,clock);
    for(const u of units.values()) {
      const age=clock-(u.struck ?? -2000);
      const dying=!u.hp;
      const fade=span(age,35,290);
      if(dying && fade>=1)continue;
      const acting=a?.src===u && (a.main.kind!=="info" || !!a.card) && phase>=0;
      const knock=span(age,0,284);
      const shock=Math.sin(Math.PI*Math.pow(knock,.63));
      const move=acting&&!reduced?travel(u,a,phase):{dx:0,dy:0,rush:0};
      const dx=move.dx+(reduced?0:(u.side?1:-1)*s*(u.miss?36:u.block?6:17)*shock);
      const dy=move.dy-(reduced?0:shock*s*(u.miss?12:4));
      const pose={...u,x:u.x+dx,y:u.y+dy,size:s*u.depth,
        phase:acting?phase:null,fade,hit:u.miss?0:shock,
        rush:move.rush,retreat:acting && phase>.66 && !a.chain && move.rush>.16,
        follow:acting && a.follow,hold:acting && a.chain,dying};
      if (acting && !a.ranged && !reduced && rank && move.rush>0 && phase<.55) {
        wake(rank,pose.x,pose.y,s,u.side?-1:1,phase);
      }
      const painted=rank && !reduced && companyCels(parts,pose,art,clock);
      if(!!painted!==!!u.painted) {
        u.el.classList.toggle("painted",!!painted);
        u.painted=!!painted;
      }
      if(!painted && !reduced) u.el.classList.toggle("extended",!!acting && phase>.22 && phase<.65);
      if(!reduced) {
        if(dx || dy || u.moving) u.squad.style.transform=dx||dy?`translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0)`:"";
        u.moving=!!(dx||dy);
      }
    }
    if(parts.length) drawArmy(rank,parts);
    if(a?.src && !reduced) {
      if(elapsed<a.lead && cut) {
        announce(cut,art,a,elapsed,w,h);
      } else if((a.main.kind!=="info" || a.card) && fx) {
        if(a.main.turn===0)paintSalvo(fx,a,phase,s,w,h);
        else if(a.card?.skin)flourish(fx,art,a,phase,s);
        else if(a.card && a.card.model!=="dian")paintTechnique(fx,art,a,phase,s);
        else paintStrike(fx,a,phase,s);
        if(a.main.skill||a.card) {
          const inFrame=a.follow?1:smooth(span(phase,.01,.45));
          camera=a.chain?inFrame:inFrame*(1-smooth(span(phase,.57,.992)));
          const d=elapsed-a.when;
          if(!a.heal && d>=0 && d<183 && a.targets.some(t=>t.e.amount>0))shake=Math.sin(d*.13)*(1-d/183)**2;
        }
      }
    }
    if(!reduced && stage) {
      // Zoom the stage wrapper. Its children (army, trails, bars and damage)
      // stay registered as the camera tracks the centre of the affected ranks.
      if(camera>0){
        const marks=a.targets.length?a.targets:[{u:a.src}];
        const n=marks.length;
        const cx=marks.reduce((v,m)=>v+m.u.x,0)/n;
        const cy=marks.reduce((v,m)=>v+m.u.y,0)/n-54*s;
        const gain=(n>2?.119:n===2?.176:.229)*camera;
        const tx=(w*.50-(cx*.7+a.src.x*.3))*gain;
        const ty=(h*.56-cy)*gain;
        stage.style.scale=String(1+gain);
        stage.style.translate=`${tx+4.2*s*shake}px ${ty+2.8*s*shake}px`;
        if(shade)shade.style.opacity=String(camera*(a.indirect?.64:.49));
      }else if(stage.style.scale){
        stage.style.scale=stage.style.translate="";
        if(shade)shade.style.opacity="";
      }
    }
    for(let i=floating.length-1;i>=0;i--) {
      const {el,unit,start,life,tag}=floating[i];
      const p=limit((clock-start)/life);
      if (p>=1) {
        el.remove();floating.splice(i,1);continue;
      }
      const offset=unit.side && unit.pos>3?18:0;
      const floor=labelUntil>clock?(h<490?66:89):52;
      const base=unit.y-(tag?112:70)*s;
      const stack=offset*s+(tag?-24*s:0);
      const rise=reduced?0:s*40*(1-(1-p)**2);
      const bump=reduced?1:1+.21*Math.sin(Math.PI*span(p,0,.31));
      const left=Math.max(39,Math.min(w-39,unit.x));
      el.style.cssText=`left:${left}px;top:${Math.max(floor,base-rise)+stack}px;opacity:${1-span(p,.62,1)};transform:scale(${bump})`;
    }
    if(label && labelUntil && clock>=labelUntil) {
      label.classList.remove("on");
      labelUntil=0;
    }
  }

  function frame(now) {
    request=0;
    if(finished || play.paused || document.hidden)return;
    const dt=previous==null?0:Math.min(90,Math.max(0,now-previous));
    previous=now;
    // On a cold connection give the opening art a small, bounded head start.
    // The existing unit illustrations remain available if a sheet fails.
    if(!cursor && !action && !reduced && wait<1400 &&
      (Object.values(art).some(i=>!i.complete)||units.get(beats[0]?.[0]?.actorId)?.face?.complete===false)) {
      wait+=dt;
      request=requestAnimationFrame(frame);
      return;
    }
    const beat=beats[cursor];
    if(beat && !action)action=prepare(beat);
    // A skill's first painted frame remains readable during fast playback.
    const speed=action?.lead && elapsed<action.lead?Math.min(2,play.speed):play.speed;
    elapsed+=dt*speed;
    clock+=dt*speed;
    if (beat) {
      if(!action.drawn && action.src && !action.heal && action.main.kind!=="info" &&
         elapsed>=action.when-Math.min(190,action.length*.27)) {
        action.drawn=true;
        const key=action.main.turn===0 || action.card && action.ranged && !action.indirect ? "bow":"draw";
        cue(key,action.main.skill||action.card ? .28:.16,Math.min(1.85,play.speed));
      }
      if(!hit && elapsed>=action.when) { impact(beat);hit=true; }
      paint();
      if(elapsed>=action.duration) {
        const u=action.src;
        if(u) {
          u.el.classList.remove("leading","extended");
          if(!action.chain)u.squad.style.transform="";
        }
        elapsed-=action.duration;
        hit=false;cursor++;action=null;
        const next=beats[cursor]?.[0];
        if(next && play.stepStart!=null && play.i>play.stepStart &&
            (next.turn==null || next.turn!==beat[0].turn || next.round!==beat[0].round)){
          delete play.stepStart;
          play.paused=true;
          sync();
          return;
        }
      }
    } else if(elapsed>=414 || !beats.length) {
      dispose();onDone();return;
    } else paint();
    request=requestAnimationFrame(frame);
  }

  function sync() {
    const stopped = play.paused || document.hidden;
    $(".speeds [data-act=pause]").textContent = play.paused ? "继续" : "暂停";
    $(".speeds [data-act=speed]").textContent = `${play.speed}×`;
    if (phonePause) phonePause.textContent = play.paused ? "继续" : "暂停";
    if (phoneSpeed) phoneSpeed.textContent = `${play.speed}×`;
    root.classList?.toggle("frozen",stopped);
    root.classList?.toggle("can-step",!!play.paused);
    pocket?.classList?.toggle("can-step",!!play.paused);
    root.classList?.toggle("labels",!!play.names);
    for (const button of [root.querySelector("[data-act=names]"),pocket?.querySelector("[data-act=names]")]) {
      if (!button) continue;
      button.textContent=play.names?"收起":"军情";
      button.setAttribute?.("aria-pressed",String(!!play.names));
    }
    for(const button of [root.querySelector("[data-act=sound]"),pocket?.querySelector("[data-act=sound]")]){
      if(!button)continue;
      button.textContent=soundOn()?"有声":"静音";
      button.setAttribute?.("aria-pressed",String(soundOn()));
    }
    if (stopped) {
      hush();
      if (request) cancelAnimationFrame(request);
      request = 0;
      previous = null;
    } else if (!finished && !request) request = requestAnimationFrame(frame);
  }
  function dispose() {
    if(finished)return;
    hush();
    finished = true;
    if (request) cancelAnimationFrame(request);
    for (const item of floating) item.el.remove();
    floating.length=0;
    document.removeEventListener("visibilitychange",sync);
    root.removeEventListener?.("load",settle,true);
  }
  function settle() {
    if(!finished && root.isConnected && (play.done || !action&&cursor===0))paint();
  }
  layout();
  root.addEventListener?.("load",settle,true);
  if(play.done) {
    return {layout,dispose};
  }
  document.addEventListener("visibilitychange",sync);
  sync();
  return { sync, dispose, layout };
}
