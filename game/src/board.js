// Board geometry, terrain rules, the three campaign maps and pathfinding.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 62;
export const BOARD_X = 16;
export const BOARD_Y = 78;

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, cover: 0, defence: 0, passable: true, blurb: "Open ground." },
  F: { name: "Emberwood", cost: 2, cover: 25, defence: 1, passable: true, blurb: "Trees: +25 evasion, +1 defence, slow to enter." },
  H: { name: "High Hill", cost: 2, cover: 10, defence: 1, passable: true, blurb: "High ground: +15 hit, +1 defence, slow to climb." },
  W: { name: "River", cost: 99, cover: 0, defence: 0, passable: false, blurb: "Deep water. Nobody crosses here." },
  R: { name: "Crags", cost: 99, cover: 0, defence: 0, passable: false, blurb: "Sheer rock. Blocks movement." },
  B: { name: "Bridge", cost: 1, cover: 0, defence: 0, passable: true, blurb: "A narrow crossing — hold it or lose it." },
  V: { name: "Village", cost: 1, cover: 20, defence: 2, passable: true, blurb: "Village: +20 evasion, +2 defence, heals 4 HP per round." },
  T: { name: "Old Fort", cost: 1, cover: 30, defence: 3, passable: true, blurb: "Fort walls: +30 evasion, +3 defence." },
};

export const MISSIONS = [
  {
    title: "Mission 1 — The Ford at Dusk",
    objective: "Defeat every raider. Hold the bridge, use the woods.",
    rows: [
      "....FF....H.",
      ".FF....WW...",
      "...H...WW.F.",
      "..F....BB...",
      "....V..WW..F",
      ".H.....WW...",
      "...FF..WW.H.",
      "..F....WW...",
      "....H..FF...",
    ],
    heroes: [
      ["knight", "Bram", 1, 4], ["lancer", "Sella", 1, 3], ["archer", "Wren", 0, 5],
      ["mage", "Odile", 0, 3], ["cleric", "Pell", 0, 4],
    ],
    foes: [
      ["brute", "Ghor", 9, 3], ["skirmisher", "Vex", 10, 5], ["bowman", "Tarn", 11, 2],
      ["brute", "Mudjaw", 10, 6], ["hexer", "Sister Ash", 11, 4], ["skirmisher", "Pike", 9, 6],
    ],
    foeLevel: 0,
  },
  {
    title: "Mission 2 — Ashes over Millbrook",
    objective: "The village heals whoever holds it. Drive the hexers out.",
    rows: [
      ".FF...RR..F.",
      "...H..RR....",
      "..F...V..H..",
      "....FF......",
      ".H....TT..F.",
      "....F.TT....",
      "..V....F..H.",
      ".F...H....F.",
      "....FF......",
    ],
    heroes: [
      ["knight", "Bram", 1, 4], ["lancer", "Sella", 2, 6], ["archer", "Wren", 0, 3],
      ["mage", "Odile", 1, 2], ["cleric", "Pell", 0, 5],
    ],
    foes: [
      ["brute", "Ghor the Younger", 9, 4], ["hexer", "Mother Cinder", 10, 2],
      ["bowman", "Tarn", 11, 5], ["skirmisher", "Vex", 8, 6], ["brute", "Mudjaw", 9, 7],
      ["hexer", "Sister Ash", 11, 3], ["skirmisher", "Pike", 10, 6], ["bowman", "Rook", 11, 7],
    ],
    foeLevel: 1,
  },
  {
    title: "Mission 3 — The Ember Warlord",
    objective: "Break the warlord's guard on the fort hill. End the raid.",
    rows: [
      "..F..WW...F.",
      ".H...WW..H..",
      "....FWW.....",
      ".FF..BB..TT.",
      ".....WW..TT.",
      "..V..WW..F..",
      ".F...WW.....",
      "...H.WW..H..",
      "..FF.WW...F.",
    ],
    heroes: [
      ["knight", "Bram", 1, 4], ["lancer", "Sella", 2, 3], ["archer", "Wren", 0, 6],
      ["mage", "Odile", 0, 2], ["cleric", "Pell", 1, 5],
    ],
    foes: [
      ["warlord", "Kaizhar, Ember Warlord", 10, 4], ["brute", "Ghor the Younger", 9, 3],
      ["brute", "Mudjaw", 9, 5], ["hexer", "Mother Cinder", 11, 2], ["bowman", "Rook", 11, 6],
      ["skirmisher", "Vex", 8, 4], ["hexer", "Sister Ash", 11, 5], ["bowman", "Tarn", 10, 7],
      ["skirmisher", "Pike", 8, 6],
    ],
    foeLevel: 2,
  },
];

export function terrainAt(mission, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN.R;
  return TERRAIN[mission.rows[y][x]] || TERRAIN["."];
}
export function terrainChar(mission, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return "R";
  return mission.rows[y][x];
}
export function tileKey(x, y) { return x + "," + y; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Enemy-occupied tiles block; allies may be passed
// through but never stopped on. Returns a Map key -> {x, y, cost, path}.
export function reachableTiles(mission, units, unit) {
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  const best = new Map([[tileKey(unit.x, unit.y), start]]);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(tileKey(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ground = terrainAt(mission, nx, ny);
      if (!ground.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + ground.cost;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      if (best.has(key) && best.get(key).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key, node);
      queue.push(node);
    }
  }
  for (const [key, node] of [...best]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Tiles a unit could strike from a given square (its weapon ring).
export function strikeRing(unit, fromX, fromY) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= unit.rangeMin && d <= unit.rangeMax) tiles.push({ x, y });
  }
  return tiles;
}
export function canStrikeFrom(unit, from, target) {
  const d = manhattan(from, target);
  return d >= unit.rangeMin && d <= unit.rangeMax;
}
