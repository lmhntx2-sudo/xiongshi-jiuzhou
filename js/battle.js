import { mulberry32 } from "./rng.js";
import { ACT_ORDER, SKILLS, colOf, rowOf } from "./data.js";
import { BATTLE_ROUNDS, COMBAT, MORALE_CAST, MORALE_GAIN, clamp, counterOf } from "./formulas.js";

function clone(u) {
  return {
    ...u,
    traits: { ...u.traits },
    form: { ...u.form },
    hp: u.hp,
    maxHp: u.maxHp,
    morale: u.morale || 0,
    iron: 0,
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
  return u.role === "tactic" || u.role === "scheme";
}

function addMorale(u, n) {
  if (!moraleUnit(u) || u.role === "mechanic") return;
  u.morale += n;
}

function dodgeChance(u) {
  return clamp((u.traits.dodge || 0) + (u.form.dodge || 0), 0, 0.45);
}
function blockChance(u) {
  return clamp((u.traits.block || 0) + (u.form.block || 0), 0, 0.5);
}
function critChance(u) {
  return clamp((u.traits.crit || 0) + (u.form.crit || 0), 0, 0.55);
}

function atkPower(u) {
  return u.flatAtk + u.lead * COMBAT.leadAtk + u.level * COMBAT.levelAtk;
}
function defPower(u) {
  return u.flatDef + u.lead * COMBAT.leadDef + u.level * COMBAT.levelDef;
}
function tacPower(u) {
  return u.flatTAtk + u.courage * COMBAT.courageAtk + u.level * COMBAT.levelTactic;
}
function tacDef(u) {
  return u.flatTDef + u.courage * COMBAT.courageDef + u.level * COMBAT.levelTacticDef;
}
function schPower(u) {
  return u.flatSAtk + u.intel * COMBAT.intelAtk + u.level * COMBAT.levelScheme;
}
function schDef(u) {
  return u.flatSDef + u.intel * COMBAT.intelDef + u.level;
}

function swing(rng) {
  return 0.97 + rng() * 0.06;
}

export function dryNormal(att, def) {
  let raw = atkPower(att) - defPower(def);
  raw *= 1 + (att.form.normal || 0);
  raw *= counterOf(att.klass, def.klass);
  raw *= 1 + (att.reborn || 0) * 0.08;
  raw *= att.outgoing || 1;
  return Math.max(1, Math.round(raw));
}

function applyDefense(dmg, def, kind) {
  let n = dmg * (1 - (def.form.defense || 0));
  n *= def.takenMul ?? 1;
  if (def.iron > 0 && kind !== "scheme") n = 1;
  return Math.max(1, Math.round(n));
}

function hurt(def, amount) {
  const dealt = Math.min(def.hp, amount);
  def.hp -= dealt;
  return dealt;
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

function hitNormal(att, def, rng, log, { fromSkill = false, penetrate = true } = {}) {
  const crit = rng() < critChance(att);
  if (!crit && rng() < dodgeChance(def)) {
    log.push(line({ kind: "miss", src: att, dst: def, text: `${att.name} 的攻击被 ${def.name} 闪避` }));
    return;
  }
  if (!crit && rng() < blockChance(def)) {
    log.push(line({ kind: "block", src: att, dst: def, text: `${att.name} 的攻击被 ${def.name} 抵挡` }));
    return;
  }
  let raw = dryNormal(att, def) * (crit ? 1.5 : 1) * swing(rng);
  if (att.role === "mechanic") raw *= 1.35;
  if (fromSkill) raw *= 0.85;
  const dmg = applyDefense(raw, def, "normal");
  hurt(def, dmg);
  const tag = crit ? "暴击，" : "";
  log.push(line({
    kind: crit ? "crit" : "normal",
    src: att,
    dst: def,
    amount: dmg,
    text: `${att.name} 攻击 ${def.name}，${tag}损兵 ${dmg}`,
  }));
  addMorale(att, MORALE_GAIN);
  addMorale(def, MORALE_GAIN);
  if (def.hp > 0 && (def.form.counter || 0) > 0 && rng() < def.form.counter) {
    const back = applyDefense(dryNormal(def, att) * 0.45, att, "normal");
    hurt(att, back);
    log.push(line({ kind: "counter", src: def, dst: att, amount: back, text: `${def.name} 反击 ${att.name}，损兵 ${back}` }));
  }
  return { dmg, crit };
}

function penetrate(att, def, enemies, ratio, log) {
  const rear = behind(def, enemies);
  if (!rear) return;
  const dmg = applyDefense(dryNormal(att, rear) * ratio, rear, "normal");
  hurt(rear, dmg);
  log.push(line({ kind: "normal", src: att, dst: rear, amount: dmg, text: `${att.name} 的箭矢穿透，${rear.name} 损兵 ${dmg}` }));
}

function tacticAmount(att, def, mul, rng) {
  let raw = (tacPower(att) * mul - tacDef(def)) * (1 + (att.form.tactic || 0));
  raw *= 1 + (att.reborn || 0) * 0.08;
  raw *= att.outgoing || 1;
  raw *= swing(rng);
  return Math.max(1, raw);
}

function schemeAmount(att, def, mul, rng) {
  let raw = (schPower(att) * mul - schDef(def)) * (1 + (att.form.scheme || 0));
  raw *= 1 + (att.reborn || 0) * 0.08;
  raw *= att.outgoing || 1;
  raw *= swing(rng);
  return Math.max(1, raw);
}

function strike(att, def, raw, kind, log, skillName, morale = true) {
  const dmg = applyDefense(raw, def, kind);
  hurt(def, dmg);
  log.push(line({
    kind: kind === "scheme" ? "scheme" : "skill",
    src: att,
    dst: def,
    amount: dmg,
    skill: skillName,
    text: `${att.name} 发动「${skillName}」→ ${def.name} 损 ${dmg}`,
  }));
  if (morale) {
    addMorale(att, MORALE_GAIN);
    addMorale(def, MORALE_GAIN);
  }
  return dmg;
}

function cast(att, allies, enemies, rng, log) {
  const name = SKILLS[att.skill]?.name || att.skill;
  const foe = living(enemies);
  if (!foe.length && att.role !== "medic" && att.role !== "support" && att.role !== "drum") return;
  const primary = () => targetOf(att, enemies);

  if (att.skill === "qinzei") {
    const t = primary();
    if (t) strike(att, t, tacticAmount(att, t, COMBAT.qinzei, rng), "tactic", log, name);
  } else if (att.skill === "tiechong") {
    const t = primary();
    if (t) {
      strike(att, t, tacticAmount(att, t, 0.75, rng), "tactic", log, name);
      if (t.hp > 0) hitNormal(att, t, rng, log, { fromSkill: true });
    }
  } else if (att.skill === "houjiao") {
    const victims = foe.filter((e) => e.morale > 0);
    if (!victims.length) {
      log.push(line({ actor: att.name, text: `${att.name} 发动「${name}」，场上无人可吼` }));
    }
    for (const t of victims) {
      strike(att, t, tacticAmount(att, t, 0.55, rng), "tactic", log, name);
      t.morale = Math.max(0, t.morale - 30);
    }
  } else if (att.skill === "miji") {
    att.iron = 2;
    log.push(line({ kind: "buff", actor: att.name, skill: name, text: `${att.name} 发动「${name}」，短时铁壁` }));
  } else if (att.skill === "xingye") {
    const t = primary();
    if (t) {
      strike(att, t, tacticAmount(att, t, 0.95, rng), "tactic", log, name);
      t.morale = 0;
    }
  } else if (att.skill === "shengdong") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => rowOf(e.pos) === rowOf(t.pos))) {
      strike(att, e, tacticAmount(att, e, 0.82, rng), "tactic", log, name);
    }
  } else if (att.skill === "quanmian") {
    for (const e of foe) strike(att, e, tacticAmount(att, e, 0.55, rng), "tactic", log, name);
  } else if (att.skill === "shimian") {
    for (const e of foe) {
      strike(att, e, tacticAmount(att, e, 0.5, rng), "tactic", log, name);
      const chance = clamp(0.35 + (att.intel - e.intel) / 200, 0.15, 0.75);
      if (e.hp > 0 && rng() < chance) {
        e.confuse += 1;
        log.push(line({ actor: att.name, target: e.name, text: `${e.name} 陷入混乱` }));
      }
    }
  } else if (att.skill === "changqu") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => colOf(e.pos) === colOf(t.pos))) {
      strike(att, e, tacticAmount(att, e, 0.9, rng), "tactic", log, name);
    }
  } else if (att.skill === "fanke") {
    const t = primary();
    if (!t) return;
    const stolen = Math.min(40, t.morale);
    t.morale -= stolen;
    att.morale += stolen;
    strike(att, t, tacticAmount(att, t, 0.8, rng), "tactic", log, name, false);
  } else if (att.skill === "beishui") {
    const t = primary();
    if (t) strike(att, t, tacticAmount(att, t, 1.1, rng), "tactic", log, name);
    att.backwater = true;
  } else if (att.skill === "huoji") {
    const t = primary();
    if (!t) return;
    for (const e of foe.filter((e) => rowOf(e.pos) === rowOf(t.pos))) {
      const chance = clamp(0.55 + (att.intel - e.intel) / 150, 0.25, 0.92);
      if (rng() > chance) {
        log.push(line({ kind: "miss", actor: att.name, target: e.name, skill: name, text: `${att.name} 的火计被 ${e.name} 看破` }));
        continue;
      }
      strike(att, e, schemeAmount(att, e, 0.9, rng), "scheme", log, name);
    }
  } else if (att.skill === "zhenfen") {
    const ally = living(allies)
      .filter((a) => a !== att && moraleUnit(a))
      .sort((a, b) => b.courage - a.courage)[0];
    if (!ally) {
      log.push(line({ actor: att.name, text: `${att.name} 起舞，阵中无人可振奋` }));
      return;
    }
    const chance = clamp(0.55 + att.intel / 400, 0.4, 0.9);
    if (rng() < chance) {
      ally.morale = Math.max(ally.morale, MORALE_CAST);
      log.push(line({ kind: "buff", actor: att.name, target: ally.name, skill: name, text: `${att.name} 振奋 ${ally.name}` }));
    } else {
      ally.morale += 15;
      log.push(line({ actor: att.name, target: ally.name, text: `${att.name} 振奋失败，${ally.name} 士气 +15` }));
    }
  } else if (att.skill === "zhanggu") {
    for (const a of living(allies)) if (moraleUnit(a)) a.morale += 34;
    for (const e of foe) e.morale = Math.max(0, e.morale - 5);
    log.push(line({ kind: "buff", actor: att.name, skill: name, text: `${att.name} 击鼓，友军士气 +34，敌军士气 -5` }));
  } else if (att.skill === "yiliao") {
    const ally = living(allies).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (!ally) return;
    const heal = Math.floor(40 + att.level * 6 + att.flatSAtk * 0.8 + att.intel * 0.4);
    const room = ally.maxHp - ally.hp;
    const got = Math.min(room, heal);
    ally.hp += got;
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
  if (att.role === "mechanic" && t.hp < before) penetrate(att, t, enemies, 0.35, log);
}

function act(unit, allies, enemies, rng, log) {
  if (unit.hp <= 0) return;
  if (unit.confuse > 0) {
    unit.confuse -= 1;
    log.push(line({ actor: unit.name, text: `${unit.name} 陷入混乱，错失出手` }));
    return;
  }
  const support = unit.role === "support" || unit.role === "drum" || unit.role === "medic";
  const ready = unit.morale >= MORALE_CAST || unit.backwater;
  if (support || (ready && unit.skill && unit.skill !== "none")) {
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
  let rounds = 0;
  const wiped = () => living(A).length === 0 || living(B).length === 0;

  for (let round = 1; round <= BATTLE_ROUNDS && !wiped(); round++) {
    rounds = round;
    stampRound = round;
    for (const pos of ACT_ORDER) {
      if (wiped()) break;
      const a = A.find((u) => u.pos === pos);
      const d = B.find((u) => u.pos === pos);
      if (a) act(a, A, B, rng, log);
      if (wiped()) break;
      if (d) act(d, B, A, rng, log);
    }
    for (const u of [...A, ...B]) if (u.iron > 0) u.iron -= 1;
  }

  const ha = living(A).reduce((s, u) => s + u.hp, 0);
  const hb = living(B).reduce((s, u) => s + u.hp, 0);
  let winner = "draw";
  if (ha > 0 && hb <= 0) winner = "attacker";
  else if (hb > 0 && ha <= 0) winner = "defender";
  else if (ha > hb) winner = "attacker";
  else if (hb > ha) winner = "defender";
  return { winner, log, A, B, rounds };
}
