// Enemy brain: every raider scores each square it can reach and each hero
// it could strike from there, then takes the cruellest sensible option.
// Kills first, then expected damage, then cover to stand in afterwards.
import { reachableTiles, canStrikeFrom, terrainAt, manhattan, unitAt } from "./board.js";
import { damagePreview } from "./combat.js";
import { living } from "./units.js";

export function planEnemyMove(mission, units, foe) {
  const heroes = living(units, "hero");
  if (!heroes.length) return { path: [{ x: foe.x, y: foe.y }], target: null };
  const reach = reachableTiles(mission, units, foe);
  let best = null;

  for (const node of reach.values()) {
    const ground = terrainAt(mission, node.x, node.y);
    const shelter = ground.cover * 0.12 + ground.defence * 2;
    const ghost = { ...foe, x: node.x, y: node.y, movedTiles: node.path.length - 1 };
    for (const hero of heroes) {
      if (!canStrikeFrom(foe, node, hero)) continue;
      const preview = damagePreview(mission, ghost, hero);
      const expected = preview.dmg * (preview.hit / 100);
      let score = expected * 3 + shelter;
      if (preview.lethal && preview.hit >= 55) score += 60;          // finish them
      if (hero.classKey === "cleric" || hero.classKey === "mage") score += 7; // hunt the back line
      if (hero.hp <= hero.maxHp * 0.4) score += 9;                    // smell blood
      if (preview.counter) score -= preview.counter.dmg * (preview.counter.hit / 100) * 1.4;
      if (foe.rangeMin >= 2) score += 3;                              // archers keep distance
      score -= node.cost * 0.15;
      if (!best || score > best.score) best = { score, path: node.path, target: hero, dest: node };
    }
  }
  if (best) return best;

  // Nobody in reach: march on the nearest hero, preferring covered ground,
  // and stop at the edge of the heroes' threat where possible.
  let march = null;
  for (const node of reach.values()) {
    if (unitAt(units, node.x, node.y) && !(node.x === foe.x && node.y === foe.y)) continue;
    const nearest = Math.min(...heroes.map((h) => manhattan(node, h)));
    const ground = terrainAt(mission, node.x, node.y);
    const score = -nearest * 4 + ground.cover * 0.1 + ground.defence;
    if (!march || score > march.score) march = { score, path: node.path, target: null, dest: node };
  }
  return march || { path: [{ x: foe.x, y: foe.y }], target: null };
}
