import { mulberry32 } from "./rng.js?v=47f978d959d2";
import { ACT_ORDER, SKILLS, colOf, rowOf } from "./data.js?v=47f978d959d2";
import { BATTLE_ROUNDS, MORALE_CAST, MORALE_GAIN, communityDamage, clamp } from "./formulas.js?v=47f978d959d2";
import { MECHANIC_NORMAL, MECHANIC_PIERCE, SKILL } from "./tuning.js?v=47f978d959d2";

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
    ironsLeft: u.traits?.ironLimit ?? Infinity,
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

function behind(target, enemies) {
  const col = colOf(target.pos);
  return living(enemies).find((e) => rowOf(e.pos) === rowOf(target.pos) && colOf(e.pos) === col + 1) || null;
}

function moraleUnit(u) {
  return u.role === "tactic" || u.role === "scheme" || u.role === "drum";
}

function addMorale(u, n) {
  if (!moraleUnit(u) || u.role === "mechanic") return;
  if (u.ironsLeft === 0) return;
  u.morale += n;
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
    skillMul,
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
  delete row.src;
  delete row.dst;
  return row;
}

function hurt(def, amount) {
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
  if (def.hp > 0 && (def.form?.counter || 0) > 0 && rng() < def.form.counter) {
    const back = hurt(att, deal(def, att, "normal", 0.45, rng, false));
    log.push(line({ kind: "counter", src: def, dst: att, amount: back, text: `${def.name} 反击 ${att.name}，损兵 ${back}` }));
  }
  return { dmg, crit };
}

function penetrate(att, def, enemies, log, rng) {
  const rear = behind(def, enemies);
  if (!rear) return;
  const dmg = hurt(rear, deal(att, rear, "normal", MECHANIC_PIERCE, rng, false));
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

  const one = (t, mul = spec.coef, kind = "tactic", extra = {}) => {
    if (!t || t.hp <= 0) return;
    if (kind === "tactic" && !crit && rng() < dodgeChance(t)) {
      log.push(line({ kind: "miss", src: att, dst: t, skill: name, text: `${att.name} 的战法被 ${t.name} 闪避` }));
      return;
    }
    strike(att, t, kind, mul, rng, log, name, { morale: true, crit });
  };

  if (spec.pattern === "single" || spec.pattern === "zero" || spec.pattern === "full" || spec.pattern === "rage") {
    const t = primary();
    let mul = spec.coef;
    if (spec.pattern === "full") mul = (att.hp >= att.maxHp ? spec.coef : 0.4);
    if (spec.pattern === "rage") {
      const ratio = att.hp / Math.max(1, att.maxHp);
      mul = 2.05 - ratio;
    }
    one(t, mul);
    if (t && spec.pattern === "zero") t.morale = 0;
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
      one(t, spec.coef);
      t.morale = Math.max(0, t.morale - 30);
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
      one(e, spec.coef);
      if (spec.pattern === "confuse" && e.hp > 0) {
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
    t.morale -= stolen;
    att.morale += stolen;
    one(t, spec.coef);
  } else if (spec.pattern === "water") {
    const t = primary();
    one(t, spec.coef);
    att.backwater = true;
  } else if (spec.pattern === "scheme-row") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => rowOf(e.pos) === rowOf(t.pos))) {
      const chance = clamp(0.55 + (att.intel - e.intel) / 150, 0.25, 0.92);
      if (rng() > chance) {
        log.push(line({ kind: "miss", src: att, dst: e, skill: name, text: `${att.name} 的${name}被 ${e.name} 看破` }));
        continue;
      }
      strike(att, e, "scheme", spec.coef, rng, log, name, { morale: false, crit: false });
    }
  } else if (spec.pattern === "buff") {
    const ally = living(allies).filter((a) => a !== att && moraleUnit(a)).sort((a, b) => b.courage - a.courage)[0];
    if (!ally) {
      log.push(line({ src: att, text: `${att.name} 起舞，阵中无人可${name}` }));
      return;
    }
    const chance = clamp(0.55 + att.intel / 400, 0.4, 0.9);
    if (rng() < chance) {
      ally.morale = Math.max(ally.morale, MORALE_CAST);
      log.push(line({ kind: "buff", src: att, dst: ally, skill: name, text: `${att.name} ${name} ${ally.name}` }));
    } else {
      ally.morale += 15;
      log.push(line({ src: att, dst: ally, text: `${att.name} ${name}失败，${ally.name} 士气 +15` }));
    }
  } else if (spec.pattern === "drum") {
    for (const a of living(allies)) if (moraleUnit(a)) a.morale += 34;
    for (const e of foe) if (moraleUnit(e)) e.morale = Math.max(0, e.morale - 5);
    log.push(line({ kind: "buff", src: att, skill: name, text: `${att.name} 击鼓，友军战法部队士气 +34，敌军 -5` }));
  } else if (spec.pattern === "heal") {
    const ally = living(allies).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (!ally) return;
    const heal = Math.floor(40 + att.level * 6 + (att.gear?.book || 0) * 0.8 + (att.star || 0) * 4);
    const got = Math.min(ally.maxHp - ally.hp, heal);
    ally.hp += got;
    if (got > 0 && att.healsLeft != null) att.healsLeft -= 1;
    log.push(line({ kind: "heal", src: att, dst: ally, amount: got, skill: name, text: `${att.name} 治疗 ${ally.name}，恢复 ${got}` }));
  }

  if (!att.backwater && att.role !== "support" && att.role !== "drum" && att.role !== "medic") {
    att.morale = 0;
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
  const support = unit.role === "support" || unit.role === "drum" || unit.role === "medic";
  // With no surviving beneficiary a support unit must still be able to
  // finish the duel. Healers can only spend medicine on injured allies.
  const canTreat = unit.role === "medic" && unit.healsLeft !== 0 && allies.some(a => a.hp > 0 && a.hp < a.maxHp);
  const hasAlly = allies.some(a => a !== unit && a.hp > 0 && (unit.role !== "support" || moraleUnit(a)));
  if (support && (!hasAlly || (unit.role === "medic" && !canTreat))) {
    normalAttack(unit, enemies, rng, log);
    return;
  }
  const ready = (unit.morale >= MORALE_CAST || unit.backwater) && unit.ironsLeft !== 0;
  if (support || (ready && unit.skill && unit.skill !== "none" && SKILL[unit.skill])) {
    cast(unit, allies, enemies, rng, log);
    return;
  }
  normalAttack(unit, enemies, rng, log);
}

export function simulate(attackers, defenders, seed) {
  const rng = mulberry32(seed >>> 0);
  const A = attackers.map(clone);
  const B = defenders.map(clone);
  const log = [];
  // Keep one identifier per turn for simultaneous multi-target impacts.
  const fighters = [...A,...B].filter(u=>moraleUnit(u) && u.skill && u.skill !== "none" && u.role !== "drum");
  const charges = new Map(fighters.map(u=>[u,Math.min(u.morale,MORALE_CAST)]));
  let turn = 0;
  function perform(actor, allies, foes) {
    const start = log.length;
    act(actor, allies, foes, rng, log);
    turn += 1;
    for (let i = start; i < log.length; i++) log[i].turn = turn;
    // Save only changes, after the complete turn (including drains, drums
    // and the caster's reset). Replays never have to infer charge from damage.
    const changes=[];
    for (const u of fighters) {
      const charge=u.backwater ? MORALE_CAST : Math.min(u.morale,MORALE_CAST);
      if (charges.get(u) === charge) continue;
      charges.set(u,charge);
      changes.push([u.uid,charge]);
    }
    if (changes.length && log.length>start) log.at(-1).charge=changes;
  }
  let rounds = 0;
  const wiped = () => living(A).length === 0 || living(B).length === 0;

  for (let round = 1; round <= BATTLE_ROUNDS && !wiped(); round++) {
    rounds = round;
    stampRound = round;
    for (const pos of ACT_ORDER) {
      if (wiped()) break;
      const a = A.find((u) => u.pos === pos);
      const d = B.find((u) => u.pos === pos);
      if (a) perform(a, A, B);
      if (wiped()) break;
      if (d) perform(d, B, A);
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
