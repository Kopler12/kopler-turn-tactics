// Combat maths: the honest damage preview and the roll that resolves it.
// The preview shows exactly the numbers the roll uses — damage, hit chance,
// crit, counterattack and every terrain reason behind them.
import { terrainAt, manhattan } from "./board.js";

export function hitChance(mission, attacker, defender) {
  const defenderGround = terrainAt(mission, defender.x, defender.y);
  const attackerGround = terrainAt(mission, attacker.x, attacker.y);
  const hillBonus = attackerGround.name === "High Hill" ? 15 : 0;
  const raw = attacker.accuracy + hillBonus - defenderGround.cover;
  return Math.max(5, Math.min(100, raw));
}

export function strikeDamage(mission, attacker, defender) {
  const defenderGround = terrainAt(mission, defender.x, defender.y);
  let power = attacker.power;
  if (attacker.classKey === "lancer" && attacker.movedTiles >= 3) power += 4; // Charge
  return Math.max(1, power - defender.armour - defenderGround.defence);
}

export function canCounter(defender, attacker) {
  const d = manhattan(defender, attacker);
  return defender.hp > 0 && d >= defender.rangeMin && d <= defender.rangeMax;
}

// Everything the preview panel prints, computed before anyone commits.
export function damagePreview(mission, attacker, defender) {
  const dmg = strikeDamage(mission, attacker, defender);
  const hit = hitChance(mission, attacker, defender);
  const defenderGround = terrainAt(mission, defender.x, defender.y);
  const attackerGround = terrainAt(mission, attacker.x, attacker.y);
  const reasons = [];
  if (defenderGround.cover) reasons.push(defenderGround.name + " cover −" + defenderGround.cover + " hit");
  if (attackerGround.name === "High Hill") reasons.push("High ground +15 hit");
  if (defenderGround.defence) reasons.push(defenderGround.name + " −" + defenderGround.defence + " damage");
  if (attacker.classKey === "lancer" && attacker.movedTiles >= 3) reasons.push("Charge +4 damage");
  const counter = canCounter(defender, attacker)
    ? { dmg: strikeDamage(mission, defender, attacker), hit: hitChance(mission, defender, attacker) }
    : null;
  return {
    dmg, hit, crit: attacker.crit, lethal: dmg >= defender.hp,
    splash: attacker.classKey === "mage" || attacker.classKey === "hexer",
    reasons, counter,
  };
}

// Resolve one strike. Returns an event list the main loop turns into
// floating numbers, log lines and sound: hit / miss / crit / splash / fell.
export function resolveStrike(mission, units, attacker, defender, rng = Math.random) {
  const events = [];
  const preview = damagePreview(mission, attacker, defender);
  const roll = Math.floor(rng() * 100);
  if (roll >= preview.hit) {
    const ground = terrainAt(mission, defender.x, defender.y);
    events.push({
      kind: "miss", unit: defender,
      text: "MISS",
      why: ground.cover ? ground.name + " cover saved " + defender.name : defender.name + " dodged",
    });
    return events;
  }
  const crit = Math.floor(rng() * 100) < preview.crit;
  const dealt = crit ? Math.round(preview.dmg * 1.5) : preview.dmg;
  defender.hp = Math.max(0, defender.hp - dealt);
  defender.flash = 1; defender.shake = 1;
  events.push({ kind: crit ? "crit" : "hit", unit: defender, text: (crit ? "CRIT −" : "−") + dealt, amount: dealt });
  if (preview.splash) {
    for (const other of units) {
      if (other.hp <= 0 || other.side !== defender.side || other === defender) continue;
      if (manhattan(other, defender) !== 1) continue;
      const splash = Math.max(1, Math.floor(dealt / 2) - other.armour);
      other.hp = Math.max(0, other.hp - splash);
      other.flash = 1;
      events.push({ kind: "splash", unit: other, text: "SPLASH −" + splash, amount: splash });
      if (other.hp <= 0) events.push({ kind: "fell", unit: other, text: "FALLEN" });
    }
  }
  if (defender.hp <= 0) events.push({ kind: "fell", unit: defender, text: "FALLEN" });
  return events;
}

// A full exchange: the strike, then the counterattack if it is earned.
export function resolveExchange(mission, units, attacker, defender, rng = Math.random) {
  const events = resolveStrike(mission, units, attacker, defender, rng);
  const struck = events.some((e) => e.kind === "hit" || e.kind === "crit");
  if (defender.hp > 0 && canCounter(defender, attacker)) {
    const counterEvents = resolveStrike(mission, units, defender, attacker, rng);
    for (const e of counterEvents) e.counter = true;
    events.push(...counterEvents);
  } else if (defender.hp > 0 && struck) {
    events.push({ kind: "note", unit: defender, text: "NO COUNTER — out of range" });
  }
  return events;
}

export function healPreview(cleric, ally) {
  return { amount: Math.min(cleric.heal, ally.maxHp - ally.hp), full: ally.hp >= ally.maxHp };
}
