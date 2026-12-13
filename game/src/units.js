// Unit classes: silhouettes, weapons, stats and the roster builder.
// Every class trades movement, reach, power and accuracy differently, so
// positioning (woods, hills, the bridge) is the real weapon.
export const CLASSES = {
  knight: {
    label: "Knight", weapon: "Oathblade", hp: 34, move: 4, rangeMin: 1, rangeMax: 1,
    power: 13, armour: 4, accuracy: 92, crit: 10, speed: 5,
    colour: "#3f6fd8", trim: "#ffd75e", skin: "#f0c297",
    trait: "Armoured anchor. Takes 4 less from every hit.",
  },
  lancer: {
    label: "Lancer", weapon: "Vale Lance", hp: 28, move: 6, rangeMin: 1, rangeMax: 1,
    power: 12, armour: 2, accuracy: 90, crit: 18, speed: 9,
    colour: "#2ea3a0", trim: "#e8fff8", skin: "#c98a5e",
    trait: "Fastest hero. +4 damage if she moved 3+ tiles (Charge).",
  },
  archer: {
    label: "Archer", weapon: "Yew Longbow", hp: 23, move: 5, rangeMin: 2, rangeMax: 3,
    power: 11, armour: 1, accuracy: 94, crit: 15, speed: 8,
    colour: "#4d9e4d", trim: "#ffe9a8", skin: "#f0c297",
    trait: "Strikes from 2–3 tiles. Cannot answer up close.",
  },
  mage: {
    label: "Pyromancer", weapon: "Ember Tome", hp: 21, move: 4, rangeMin: 1, rangeMax: 2,
    power: 15, armour: 0, accuracy: 86, crit: 10, speed: 6,
    colour: "#8a4fd8", trim: "#ffb347", skin: "#e8b08a",
    trait: "Splash: foes beside her target take half damage.",
  },
  cleric: {
    label: "Cleric", weapon: "Dawn Staff", hp: 25, move: 5, rangeMin: 1, rangeMax: 2,
    power: 8, armour: 2, accuracy: 90, crit: 5, speed: 7, heal: 14,
    colour: "#e8e3d5", trim: "#ffd75e", skin: "#8a5a3b",
    trait: "Heal an ally for 14 HP instead of attacking.",
  },
  brute: {
    label: "Raider Brute", weapon: "Notched Axe", hp: 32, move: 4, rangeMin: 1, rangeMax: 1,
    power: 13, armour: 2, accuracy: 84, crit: 12, speed: 4,
    colour: "#b03a3a", trim: "#5e1f1f", skin: "#a8b06a",
    trait: "Slow, huge, hits like a falling gate.",
  },
  skirmisher: {
    label: "Skirmisher", weapon: "Twin Daggers", hp: 24, move: 6, rangeMin: 1, rangeMax: 1,
    power: 10, armour: 1, accuracy: 92, crit: 20, speed: 10,
    colour: "#c25e2e", trim: "#2e2e3a", skin: "#d99a68",
    trait: "Darts through woods to stab your back line.",
  },
  bowman: {
    label: "Raider Bowman", weapon: "Short Bow", hp: 22, move: 5, rangeMin: 2, rangeMax: 3,
    power: 10, armour: 0, accuracy: 90, crit: 10, speed: 7,
    colour: "#8a5a2e", trim: "#3a2a1a", skin: "#c98a5e",
    trait: "Punishes heroes standing in the open.",
  },
  hexer: {
    label: "Ash Hexer", weapon: "Cinder Hex", hp: 20, move: 4, rangeMin: 1, rangeMax: 2,
    power: 14, armour: 0, accuracy: 85, crit: 10, speed: 6,
    colour: "#5e2e6e", trim: "#ff7a4d", skin: "#d8c8b8",
    trait: "Splash hexes. Kill her before she clusters you.",
  },
  warlord: {
    label: "Ember Warlord", weapon: "Kingsbane", hp: 46, move: 5, rangeMin: 1, rangeMax: 2,
    power: 17, armour: 4, accuracy: 90, crit: 15, speed: 8,
    colour: "#7a1f2e", trim: "#ffd75e", skin: "#b87a52",
    trait: "Armoured, far-reaching, and furious. Focus him down.",
  },
};

let nextId = 1;
export function makeUnit(side, classKey, name, x, y, bonusLevel = 0) {
  const base = CLASSES[classKey];
  const hp = base.hp + bonusLevel * 3;
  return {
    id: nextId++, side, classKey, name, x, y,
    label: base.label, weapon: base.weapon, trait: base.trait,
    maxHp: hp, hp, move: base.move,
    rangeMin: base.rangeMin, rangeMax: base.rangeMax,
    power: base.power + bonusLevel, armour: base.armour,
    accuracy: base.accuracy, crit: base.crit, speed: base.speed,
    heal: base.heal || 0, colour: base.colour, trim: base.trim, skin: base.skin,
    acted: false, movedTiles: 0, px: x, py: y, flash: 0, shake: 0,
  };
}

export function buildRoster(mission) {
  nextId = 1;
  const heroes = mission.heroes.map(([cls, name, x, y]) => makeUnit("hero", cls, name, x, y));
  const foes = mission.foes.map(([cls, name, x, y]) => makeUnit("foe", cls, name, x, y, mission.foeLevel));
  return [...heroes, ...foes];
}

export function living(units, side) {
  return units.filter((u) => u.hp > 0 && (!side || u.side === side));
}
// The panel's turn order: heroes act in any order, then foes by speed.
export function turnOrderList(units) {
  const heroes = living(units, "hero").sort((a, b) => b.speed - a.speed);
  const foes = living(units, "foe").sort((a, b) => b.speed - a.speed);
  return [...heroes, ...foes];
}
export function rangeText(unit) {
  return unit.rangeMin === unit.rangeMax ? String(unit.rangeMax) : unit.rangeMin + "–" + unit.rangeMax;
}
