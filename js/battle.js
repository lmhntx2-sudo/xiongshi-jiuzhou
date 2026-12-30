import { mulberry32 } from "./rng.js?v=97f666ac0abd";
import { ACT_ORDER, SKILLS, colOf, rowOf } from "./data.js?v=97f666ac0abd";
import { BATTLE_ROUNDS, MORALE_CAST, MORALE_GAIN, communityDamage, clamp } from "./formulas.js?v=97f666ac0abd";
import { MECHANIC_NORMAL, MECHANIC_PIERCE, SKILL } from "./tuning.js?v=97f666ac0abd";
import { moraleUser, dancePool, school } from "./strategy.js?v=97f666ac0abd";
import { counterOf } from "./formulas.js?v=97f666ac0abd";

function clone(u) {
  return {
    ...u,
    traits: { ...(u.traits || {}) },
    form: { ...(u.form || {}) },
    tech: { ...(u.tech || {}) },
    gear: { ...(u.gear || {}) },
    troop: { ...(u.troop || {}) },
    hp: u.hp,
    maxHp: u.maxHp,
    morale: u.morale || 0,
    iron: 0,
    ironsLeft: u.traits?.ironLimit ?? (u.skill==="miji"?3:Infinity),
    confuse: 0,
    backwater: false,
  };
}

function living(list) {
  return list.filter((u) => u.hp > 0);
}

function frontest(list) {
  return list.slice().sort((a, b) => colOf(a.pos) - colOf(b.pos) || a.pos - b.pos)[0];
}

export function targetOf(actor, enemies) {
  const row = rowOf(actor.pos);
  const order = [row, row - 1, row + 1, row - 2, row + 2].filter((r) => r >= 0 && r <= 2);
  const alive = living(enemies);
  for (const r of order) {
    const list = alive.filter((e) => rowOf(e.pos) === r);
    if (list.length) return frontest(list);
  }
  return alive.length ? frontest(alive) : null;
}

function behind(att, target, enemies) {
  const col=colOf(target.pos);
  return living(enemies).filter(e=>rowOf(e.pos)===rowOf(target.pos) &&
    (att.artLevel===2 ? colOf(e.pos)>col : colOf(e.pos)===col+1)).sort((a,b)=>a.pos-b.pos)[0] || null;
}

function addMorale(u, n) {
  if (!moraleUser(u)) return;
  // A deflected blow cannot immediately finance another iron wall.
  if(n>0 && u.iron>0)return;
  u.morale = clamp(u.morale+n,0,250);
}

function dodgeChance(u) {
  return clamp((u.traits?.dodge || 0) + (u.form?.dodge || 0), 0, 0.45);
}
function blockChance(u) {
  return clamp((u.traits?.block || 0) + (u.form?.block || 0), 0, 0.5);
}
function critChance(u) {
  return clamp((u.traits?.crit || 0) + (u.form?.crit || 0), 0, 0.55);
}

function swing(rng) {
  return 0.95 + rng() * 0.1;
}

function deal(att, def, kind, skillMul, rng, crit) {
  return communityDamage({
    kind,
    att,
    def,
    skillMul:skillMul*(att.artLevel && kind==="normal" && ["line","mechanic"].includes(school(att))?1.12:1),
    crit,
    swing: swing(rng),
    skipRemnant: att.skill === "kuangnu",
  });
}

let stampRound = 1;

function line(partial) {
  const src = partial.src;
  const dst = partial.dst;
  const row = {
    kind: "info",
    amount: 0,
    skill: "",
    actor: "",
    actorId: "",
    target: "",
    targetId: "",
    text: "",
    ...partial,
  };
  row.actor = partial.actor || src?.name || "";
  row.actorId = partial.actorId || src?.uid || "";
  row.target = partial.target || dst?.name || "";
  row.targetId = partial.targetId || dst?.uid || "";
  row.round = partial.round || stampRound;
  if (src && dst && row.amount>0 && row.kind!=="heal") {
    const mul=counterOf(src.klass,dst.klass);
    if(mul!==1) row.matchup=mul;
    if(dst.hp===0) row.fell=true;
    if(dst.guarded){ row.guarded=dst.guarded; dst.guarded=0; }
    if(dst.iron>0&&row.kind!=="scheme") row.iron=true;
  }
  delete row.src;
  delete row.dst;
  return row;
}

function hurt(def, amount) {
  if(def.guardHits>0 && amount>1) {
    const reduced=Math.max(1,Math.round(amount*.55));
    def.guarded=amount-reduced;
    def.guardHits--;
    amount=reduced;
  }
  const dealt = Math.min(def.hp, amount);
  def.hp -= dealt;
  return dealt;
}

export function dryNormal(att, def) {
  return communityDamage({ kind: "normal", att, def, skillMul: 1, swing: 1 });
}

function hitNormal(att, def, rng, log, { fromSkill = false } = {}) {
  const crit = rng() < critChance(att);
  if (!crit && rng() < dodgeChance(def)) {
    log.push(line({ kind: "miss", src: att, dst: def, text: `${att.name} 的攻击被 ${def.name} 闪避` }));
    return null;
  }
  if (!crit && rng() < blockChance(def)) {
    log.push(line({ kind: "block", src: att, dst: def, text: `${att.name} 的攻击被 ${def.name} 抵挡` }));
    return null;
  }
  let mul = fromSkill ? 0.85 : 1;
  if (att.role === "mechanic" || att.klass === "mechanic") mul *= MECHANIC_NORMAL;
  const dmg = hurt(def, deal(att, def, "normal", mul, rng, crit));
  log.push(line({
    kind: crit ? "crit" : "normal",
    src: att,
    dst: def,
    amount: dmg,
    text: `${att.name} 攻击 ${def.name}，${crit ? "暴击，" : ""}损兵 ${dmg}`,
  }));
  addMorale(att, MORALE_GAIN);
  addMorale(def, MORALE_GAIN);
  if(att.artLevel===2 && school(att)==="line") addMorale(def,-18);
  if (def.hp > 0 && (def.form?.counter || 0) > 0 && rng() < def.form.counter) {
    const back = hurt(att, deal(def, att, "normal", 0.45, rng, false));
    log.push(line({ kind: "counter", src: def, dst: att, amount: back, text: `${def.name} 反击 ${att.name}，损兵 ${back}` }));
  }
  return { dmg, crit };
}

function penetrate(att, def, enemies, log, rng) {
  const rear = behind(att, def, enemies);
  if (!rear) return;
  const dmg = hurt(rear, deal(att, rear, "normal", MECHANIC_PIERCE*(att.artLevel===2?1.25:1), rng, false));
  log.push(line({ kind: "normal", src: att, dst: rear, amount: dmg, text: `${att.name} 的箭矢穿透，${rear.name} 损兵 ${dmg}` }));
}

function strike(att, def, kind, mul, rng, log, skillName, { morale = false, crit = false } = {}) {
  const dmg = hurt(def, deal(att, def, kind, mul, rng, crit && kind !== "scheme"));
  log.push(line({
    kind: kind === "scheme" ? "scheme" : "skill",
    src: att,
    dst: def,
    amount: dmg,
    skill: skillName,
    text: `${att.name} 发动「${skillName}」→ ${def.name} 损 ${dmg}`,
  }));
  if (morale && kind !== "scheme") addMorale(def, MORALE_GAIN);
  return dmg;
}

function tacticCrit(att, rng) {
  return rng() < critChance(att);
}

function cast(att, allies, enemies, rng, log) {
  const spec = SKILL[att.skill] || { coef: 1, pattern: "single" };
  const name = SKILLS[att.skill]?.name || att.skill;
  const foe = living(enemies);
  if (!foe.length && !["buff", "drum", "heal", "iron"].includes(spec.pattern)) return;
  const primary = () => targetOf(att, enemies);
  const crit = tacticCrit(att, rng);
  let carry=0;

  const one = (t, mul = spec.coef, kind = "tactic", extra = {}) => {
    if (!t || t.hp <= 0) return;
    if (kind === "tactic" && !crit && rng() < dodgeChance(t)) {
      log.push(line({ kind: "miss", src: att, dst: t, skill: name, text: `${att.name} 的战法被 ${t.name} 闪避` }));
      return;
    }
    strike(att, t, kind, mul, rng, log, name, { morale: true, crit });
    return true;
  };

  if (spec.pattern === "single" || spec.pattern === "zero" || spec.pattern === "full" || spec.pattern === "rage") {
    const t = primary();
    let mul = spec.coef;
    if (spec.pattern === "full") mul = (att.hp >= att.maxHp ? spec.coef : 0.4);
    if (spec.pattern === "rage") {
      const ratio = att.hp / Math.max(1, att.maxHp);
      mul = 2.05 - ratio;
    }
    const hit=one(t, mul);
    if (hit && spec.pattern === "zero") t.morale = 0;
  } else if (spec.pattern === "charge") {
    const t = primary();
    one(t, spec.coef);
    if (t && t.hp > 0) hitNormal(att, t, rng, log, { fromSkill: true });
  } else if (spec.pattern === "twice" || spec.pattern === "thrice") {
    const n = spec.pattern === "thrice" ? 3 : 2;
    const t = primary();
    for (let i = 0; i < n; i++) one(t, spec.coef);
  } else if (spec.pattern === "roar") {
    const victims = foe.filter((e) => e.morale > 0);
    if (!victims.length) log.push(line({ src: att, skill: name, text: `${att.name} 发动「${name}」，场上无人可吼` }));
    for (const t of victims) {
      if(one(t, spec.coef)) addMorale(t,-64);
    }
  } else if (spec.pattern === "iron") {
    att.iron = 2;
    if (Number.isFinite(att.ironsLeft)) att.ironsLeft -= 1;
    log.push(line({ kind: "buff", src: att, skill: name, text: `${att.name} 发动「${name}」，短时铁壁` }));
  } else if (spec.pattern === "row") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => rowOf(e.pos) === rowOf(t.pos))) one(e, spec.coef);
  } else if (spec.pattern === "all" || spec.pattern === "confuse") {
    for (const e of foe) {
      const hit=one(e, spec.coef);
      if (hit && spec.pattern === "confuse" && e.hp > 0) {
        const chance = clamp(0.35 + (att.intel - e.intel) / 200, 0.15, 0.75);
        if (rng() < chance) {
          e.confuse += 1;
          log.push(line({ src: att, dst: e, text: `${e.name} 陷入混乱` }));
        }
      }
    }
  } else if (spec.pattern === "col") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => colOf(e.pos) === colOf(t.pos))) one(e, spec.coef);
  } else if (spec.pattern === "steal") {
    const t = primary();
    if (!t) return;
    const stolen = Math.min(40, t.morale);
    if(one(t, spec.coef)) {
      addMorale(t,-stolen-34);
      carry=stolen;
    }
  } else if (spec.pattern === "water") {
    const t = primary();
    one(t, spec.coef);
    att.backwater = true;
  } else if (spec.pattern === "scheme-row") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => rowOf(e.pos) === rowOf(t.pos))) {
      const chance = clamp(0.55 + (att.intel - e.intel) / 150 + (att.artLevel ? .10 : 0), 0.25, 0.95);
      if (rng() > chance) {
        log.push(line({ kind: "miss", src: att, dst: e, skill: name, text: `${att.name} 的${name}被 ${e.name} 看破` }));
        continue;
      }
      strike(att, e, "scheme", spec.coef, rng, log, name, { morale: false, crit: false });
      if(att.artLevel===2) addMorale(e,-18);
    }
  } else if (spec.pattern === "buff") {
    const pool=dancePool(allies), later=pool.filter(u=>u.pos>att.pos);
    const choices=att.artLevel===2 && later.length ? later : pool;
    const ally=choices.length>1 ? choices[Math.floor(rng()*choices.length)] : choices[0];
    if (!ally) return;
    const chance = clamp(0.55 + att.intel / 400 + (att.artLevel ? .10 : 0), 0.4, 0.95);
    if (rng() < chance) {
      ally.morale = Math.max(ally.morale, MORALE_CAST);
      log.push(line({ kind: "buff", src: att, dst: ally, skill: name, text: `${att.name} ${name} ${ally.name}` }));
    } else {
      const extra=Math.min(15,99-ally.morale);
      ally.morale+=extra;
      log.push(line({ src: att, dst: ally, text: `${att.name} ${name}失败，${ally.name} 士气 +${extra}` }));
    }
  } else if (spec.pattern === "drum") {
    const gain=att.artLevel ? 38 : 34, loss=att.artLevel===2 ? 10 : 5;
    for (const a of living(allies)) if (moraleUser(a)) addMorale(a,gain);
    for (const e of foe) if (moraleUser(e)) addMorale(e,-loss);
    log.push(line({ kind: "buff", src: att, skill: name, text: att.name+" 击鼓，友军战法士气 +"+gain+"，敌军 −"+loss }));
  } else if (spec.pattern === "heal") {
    const wounded = living(allies).filter(a=>a.hp<a.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp || a.pos-b.pos);
    const heal = Math.floor((40 + att.level*6+(att.gear?.book||0)*.8+(att.star||0)*4)*(att.artLevel?1.25:1));
    if(wounded.length && att.healsLeft!=null) att.healsLeft--;
    for(const [i,ally] of wounded.slice(0,att.artLevel===2?2:1).entries()){
      const got=Math.min(ally.maxHp-ally.hp,i?Math.floor(heal/2):heal);
      ally.hp+=got;
      log.push(line({kind:"heal",src:att,dst:ally,amount:got,skill:name,text:att.name+" 治疗 "+ally.name+"，恢复 "+got}));
    }
  }

  if (!att.backwater && att.role !== "support" && att.role !== "drum" && att.role !== "medic") {
    att.morale = carry + (att.artLevel===2 && school(att)==="tactic" ? 16 : 0);
  }
}

function normalAttack(att, enemies, rng, log) {
  const t = targetOf(att, enemies);
  if (!t) return;
  const before = t.hp;
  hitNormal(att, t, rng, log, {});
  if ((att.role === "mechanic" || att.klass === "mechanic") && t.hp < before) penetrate(att, t, enemies, log, rng);
}

function act(unit, allies, enemies, rng, log) {
  if (unit.hp <= 0) return;
  if (unit.confuse > 0) {
    unit.confuse -= 1;
    log.push(line({ src: unit, text: `${unit.name} 陷入混乱，错失出手` }));
    return;
  }
  const job=school(unit);
  const support=["support","drum","medic"].includes(job);
  const canTreat=unit.healsLeft!==0 && allies.some(a=>a!==unit && a.hp>0) && allies.some(a=>a.hp>0&&a.hp<a.maxHp);
  const canDrum=living(allies).some(moraleUser) || living(enemies).some(moraleUser) && living(allies).some(a=>a!==unit);
  if ((job==="support" && !dancePool(allies).length) || (job==="drum" && !canDrum) || (job==="medic" && !canTreat)) {
    normalAttack(unit,enemies,rng,log);
    return;
  }
  const ready = (unit.morale>=MORALE_CAST || unit.backwater) && moraleUser(unit) && !unit.iron;
  if (support || ready || job==="scheme") {
    cast(unit, allies, enemies, rng, log);
    return;
  }
  normalAttack(unit, enemies, rng, log);
}

export function initiative(units) {
  return ACT_ORDER.map(pos=>units.find(u=>u.pos===pos && u.hp>0)).filter(Boolean);
}
export function simulate(attackers, defenders, seed, roundLimit=BATTLE_ROUNDS) {
  const rng = mulberry32(seed >>> 0);
  const A = attackers.map(clone);
  const B = defenders.map(clone);
  const log = [];
  // Keep one identifier per turn for simultaneous multi-target impacts.
  const fighters = [...A,...B].filter(moraleUser);
  const charges = new Map(fighters.map(u=>[u,u.morale]));
  let turn = 0;
  function perform(actor, allies, foes) {
    const start = log.length;
    const from=actor.morale;
    act(actor, allies, foes, rng, log);
    turn += 1;
    for (let i=start;i<log.length;i++) log[i].turn=turn;
    if(log[start] && (charges.has(actor)||from)) log[start].opening=from;
    // Save only changes, after the complete turn (including drains, drums
    // and the caster's reset). Replays never have to infer charge from damage.
    const changes=[];
    for (const u of fighters) {
      const charge=u.backwater ? Math.max(MORALE_CAST,u.morale) : u.morale;
      if (charges.get(u) === charge) continue;
      charges.set(u,charge);
      changes.push([u.uid,charge]);
    }
    if (changes.length && log.length>start) log.at(-1).charge=changes;
  }
  let rounds = 0;
  const wiped = () => living(A).length === 0 || living(B).length === 0;

  for (let round = 1; round <= Math.min(roundLimit,BATTLE_ROUNDS) && !wiped(); round++) {
    rounds = round;
    stampRound = round;
    // The two independent queues alternate. An empty square or a casualty
    // never consumes a side's turn, even when the next enemy was just defeated.
    const left=initiative(A),right=initiative(B);
    for(let i=0,j=0;(i<left.length||j<right.length)&&!wiped();){
      while(left[i]?.hp<=0) i++;
      if(left[i]) perform(left[i++],A,B);
      if(wiped()) break;
      while(right[j]?.hp<=0) j++;
      if(right[j]) perform(right[j++],B,A);
    }
    for (const u of [...A, ...B]) if (u.iron > 0) u.iron -= 1;
  }

  const ha = living(A).length;
  const hb = living(B).length;
  let winner = "draw";
  if (ha > 0 && hb === 0) winner = "attacker";
  else if (hb > 0 && ha === 0) winner = "defender";
  return { winner, log, A, B, rounds };
}
