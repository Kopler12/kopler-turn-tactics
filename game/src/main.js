// Banner of the Ember Vale — game state, turn flow and the enemy phase.
// Player phase: pick a hero, see movement, move, preview, confirm.
// Enemy phase: raiders act one at a time so every hit is readable.
import { MISSIONS, reachableTiles, canStrikeFrom, unitAt, terrainAt, TILE, BOARD_X, BOARD_Y } from "./board.js";
import { buildRoster, living } from "./units.js";
import { resolveExchange, healPreview } from "./combat.js";
import { planEnemyMove } from "./ai.js";
import { drawGame } from "./render.js";
import { attachInput } from "./input.js";
import { sfx, weaponSound, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const state = {
  missionIndex: 0, mission: MISSIONS[0], units: [], round: 1,
  phase: "player", mode: "idle", selected: null, target: null, targets: [],
  reach: null, hover: null, cursor: { x: 1, y: 4 }, hoverButton: null,
  inspect: null, activeFoe: null, log: [], floaters: [], particles: [],
  banner: null, bannerSub: null, bannerUntil: 0, bannerColour: "#ffd75e",
  time: 0, muted: false, busy: false,
};

function logLine(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); }
function showBanner(title, sub, colour = "#ffd75e", ms = 1500) {
  state.banner = title; state.bannerSub = sub; state.bannerColour = colour;
  state.bannerUntil = state.time + ms;
}
function floater(unit, textValue, colour, size = 21, life = 1500) {
  state.floaters.push({ x: unit.x, y: unit.y, text: textValue, colour, size, born: state.time, life });
}
function burst(unit, colour, count = 14) {
  const cx = BOARD_X + unit.x * TILE + TILE / 2, cy = BOARD_Y + unit.y * TILE + TILE / 2;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 0.4 + Math.random() * 1.1;
    state.particles.push({
      x: cx, y: cy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.5,
      r: 2 + Math.random() * 3, colour, born: state.time, life: 550 + Math.random() * 350,
    });
  }
}

function startMission(index) {
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.units = buildRoster(state.mission);
  state.round = 1; state.phase = "player"; state.mode = "idle";
  state.selected = null; state.target = null; state.targets = [];
  state.activeFoe = null; state.inspect = null; state.busy = false;
  state.floaters = []; state.particles = [];
  state.log = [state.mission.title + " — " + state.mission.objective,
    "Your turn: click a blue hero. Blue tiles = movement, red ring = weapon range."];
  showBanner(state.mission.title.split("—")[1].trim().toUpperCase(), state.mission.objective, "#ffd75e", 1900);
}

function targetsFor(unit) {
  const foes = living(state.units, "foe").filter((f) => canStrikeFrom(unit, unit, f));
  if (unit.heal) {
    const allies = living(state.units, "hero").filter((a) => a !== unit && a.hp < a.maxHp && canStrikeFrom(unit, unit, a));
    return [...foes, ...allies];
  }
  return foes;
}

function selectHero(unit) {
  state.selected = unit; state.inspect = unit; state.target = null;
  state.mode = "move";
  state.reach = reachableTiles(state.mission, state.units, unit);
  state.cursor = { x: unit.x, y: unit.y };
  sfx.select();
  logLine(unit.name + " (" + unit.label + ") — move up to " + unit.move + ", " + unit.weapon +
    " range " + (unit.rangeMin === unit.rangeMax ? unit.rangeMax : unit.rangeMin + "–" + unit.rangeMax) + ".");
}

function clearSelection() {
  state.selected = null; state.target = null; state.targets = [];
  state.reach = null; state.mode = "idle";
}

function finishHero(unit) {
  unit.acted = true;
  clearSelection();
  if (!living(state.units, "hero").some((u) => !u.acted)) {
    logLine("Every hero has acted — press END TURN (E) when ready.");
  }
}

function applyEvents(attacker, events) {
  for (const event of events) {
    if (event.kind === "miss") {
      floater(event.unit, "MISS", "#cfd8ff", 22);
      logLine((event.counter ? "Counter: " : "") + attacker.name + " misses " + event.unit.name + " — " + event.why + ".");
      sfx.miss();
    } else if (event.kind === "crit") {
      floater(event.unit, event.text, "#ffd75e", 27);
      burst(event.unit, "#ffd75e", 18); sfx.crit();
      logLine("CRITICAL! " + attacker.name + " hits " + event.unit.name + " for " + event.amount + ".");
    } else if (event.kind === "hit" || event.kind === "splash") {
      floater(event.unit, event.text, event.kind === "splash" ? "#ffb347" : "#ff8a7a", 23);
      burst(event.unit, event.kind === "splash" ? "#ff9a3d" : "#ff5347", 12);
      if (event.kind === "hit") logLine(attacker.name + " hits " + event.unit.name + " for " + event.amount + ".");
      else logLine("Splash burns " + event.unit.name + " for " + event.amount + ".");
    } else if (event.kind === "fell") {
      floater(event.unit, "FALLEN", "#ffffff", 20, 1900);
      burst(event.unit, "#ffffff", 20); sfx.fell();
      logLine(event.unit.name + " has fallen!");
    } else if (event.kind === "note") {
      floater(event.unit, event.text, "#9aa6d8", 13, 1300);
    }
  }
}

function checkBattleEnd() {
  if (!living(state.units, "foe").length) {
    state.phase = state.missionIndex >= MISSIONS.length - 1 ? "won" : "missionClear";
    clearSelection(); state.activeFoe = null;
    sfx.victory();
    logLine(state.phase === "won" ? "The Ember Warlord falls — the Vale is free!" : "Mission clear!");
    return true;
  }
  if (!living(state.units, "hero").length) {
    state.phase = "lost"; clearSelection(); state.activeFoe = null;
    sfx.defeat();
    logLine("Every hero has fallen.");
    return true;
  }
  return false;
}

function confirmAttack() {
  const attacker = state.selected, target = state.target;
  if (!attacker || !target || state.busy) return;
  if (target.side === "hero") { // cleric heal
    const heal = healPreview(attacker, target);
    target.hp += heal.amount;
    floater(target, "+" + heal.amount + " HP", "#7ee787", 24);
    burst(target, "#7ee787", 16); sfx.heal();
    logLine(attacker.name + " heals " + target.name + " for " + heal.amount + " HP.");
    finishHero(attacker);
    return;
  }
  weaponSound(attacker);
  burst(target, attacker.classKey === "mage" ? "#ff9a3d" : "#ffe9a8", 10);
  const events = resolveExchange(state.mission, state.units, attacker, target);
  // Counter events name the defender as their attacker in the log.
  applyEvents(attacker, events.filter((e) => !e.counter));
  applyEvents(target, events.filter((e) => e.counter));
  finishHero(attacker);
  checkBattleEnd();
}

function moveSelectedTo(tile) {
  const unit = state.selected;
  const node = state.reach && state.reach.get(tile.x + "," + tile.y);
  if (!unit || !node) return false;
  unit.movedTiles = node.path.length - 1;
  unit.x = tile.x; unit.y = tile.y;
  sfx.step();
  state.targets = targetsFor(unit);
  state.mode = "target"; state.reach = null; state.target = null;
  const ground = terrainAt(state.mission, tile.x, tile.y);
  if (state.targets.length) {
    logLine(unit.name + " moves to " + ground.name + " — choose a red-ringed target to preview damage.");
  } else {
    logLine(unit.name + " moves to " + ground.name + ". No target in range — WAIT (Space) to finish.");
  }
  return true;
}

function onTile(tile) {
  if (state.busy) return;
  if (state.phase !== "player") return;
  state.cursor = tile;
  const clicked = unitAt(state.units, tile.x, tile.y);
  if (clicked) state.inspect = clicked;
  const sel = state.selected;

  if (sel && (state.mode === "target" || state.mode === "preview") && clicked && state.targets.includes(clicked)) {
    if (state.mode === "preview" && state.target === clicked) { confirmAttack(); return; }
    state.target = clicked; state.mode = "preview"; state.inspect = clicked;
    sfx.select();
    return;
  }
  if (sel && state.mode === "move") {
    if (clicked === sel) { // clicked self: stay and aim
      state.targets = targetsFor(sel); state.mode = "target"; state.reach = null; sel.movedTiles = 0;
      logLine(sel.name + " holds position" + (state.targets.length ? " — choose a target." : ". WAIT to finish."));
      return;
    }
    if (clicked && clicked.side === "hero" && !clicked.acted) { selectHero(clicked); return; }
    if (moveSelectedTo(tile)) return;
    if (clicked) return;
    clearSelection();
    return;
  }
  if (sel && (state.mode === "target" || state.mode === "preview")) {
    if (clicked === sel) { finishHero(sel); logLine(sel.name + " waits."); return; }
    return; // must attack, heal or wait — movement is spent
  }
  if (clicked && clicked.side === "hero" && !clicked.acted) selectHero(clicked);
  else if (clicked && clicked.side === "hero" && clicked.acted) logLine(clicked.name + " has already acted this round (✓).");
}

function onButton(id) {
  if (id === "advance") {
    if (state.phase === "missionClear") startMission(state.missionIndex + 1);
    else if (state.phase === "won") startMission(0);
    else if (state.phase === "lost") startMission(state.missionIndex);
    sfx.turn();
    return;
  }
  if (id === "restart") { startMission(state.missionIndex); sfx.turn(); return; }
  if (state.busy || state.phase !== "player") return;
  if (id === "confirm") confirmAttack();
  else if (id === "cancel") { state.mode = "target"; state.target = null; }
  else if (id === "wait" && state.selected) {
    logLine(state.selected.name + " waits.");
    finishHero(state.selected);
  } else if (id === "endTurn") beginEnemyPhase();
}

function onCancel() {
  if (state.phase !== "player" || state.busy) return;
  if (state.mode === "preview") { state.mode = "target"; state.target = null; }
  else if (state.mode === "move") clearSelection();
}

function onCycleHero() {
  if (state.phase !== "player" || state.busy) return;
  if (state.selected && state.mode !== "move") return;
  const ready = living(state.units, "hero").filter((u) => !u.acted);
  if (!ready.length) return;
  const idx = ready.indexOf(state.selected);
  selectHero(ready[(idx + 1) % ready.length]);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function animatePath(unit, path) {
  for (const step of path.slice(1)) {
    unit.x = step.x; unit.y = step.y;
    sfx.step();
    await wait(150);
  }
  unit.movedTiles = path.length - 1;
}

async function beginEnemyPhase() {
  clearSelection();
  state.phase = "enemy"; state.busy = true;
  showBanner("ENEMY TURN", "The raiders move — cover is your friend.", "#ff8a7a", 1250);
  sfx.enemyTurn();
  logLine("— Enemy turn, round " + state.round + " —");
  await wait(shotMode ? 10 : 850);
  const foes = living(state.units, "foe").sort((a, b) => b.speed - a.speed);
  for (const foe of foes) {
    if (foe.hp <= 0 || !living(state.units, "hero").length) continue;
    state.activeFoe = foe; state.inspect = foe;
    const plan = planEnemyMove(state.mission, state.units, foe);
    await animatePath(foe, plan.path);
    await wait(shotMode ? 10 : 260);
    if (plan.target && plan.target.hp > 0 && canStrikeFrom(foe, foe, plan.target)) {
      weaponSound(foe);
      const events = resolveExchange(state.mission, state.units, foe, plan.target);
      applyEvents(foe, events.filter((e) => !e.counter));
      applyEvents(plan.target, events.filter((e) => e.counter));
      await wait(shotMode ? 10 : 720);
    }
    if (checkBattleEnd()) { state.busy = false; return; }
  }
  state.activeFoe = null;
  state.round++;
  for (const hero of living(state.units, "hero")) {
    hero.acted = false; hero.movedTiles = 0;
    if (terrainAt(state.mission, hero.x, hero.y).name === "Village" && hero.hp < hero.maxHp) {
      const healed = Math.min(4, hero.maxHp - hero.hp);
      hero.hp += healed;
      floater(hero, "+" + healed + " village", "#7ee787", 16);
    }
  }
  for (const foe of living(state.units, "foe")) foe.movedTiles = 0;
  state.phase = "player"; state.busy = false;
  showBanner("YOUR TURN", "Round " + state.round + " — every hero is ready again.", "#7ee787", 1100);
  sfx.turn();
  logLine("— Round " + state.round + ": your turn —");
}

// Screenshot staging (?shot=...): real game states, arranged mid-battle so
// each frame shows grid, overlays, turn order and the preview at once.
function stageShotScene(name) {
  const byName = (n) => state.units.find((u) => u.name.startsWith(n));
  if (name === "start") {
    selectHero(byName("Wren"));
    state.hover = { x: 4, y: 5 }; state.cursor = { x: 4, y: 5 };
    state.bannerUntil = 0;
  } else if (name === "battle") {
    startMission(1);
    const bram = byName("Bram"), sella = byName("Sella"), wren = byName("Wren");
    const odile = byName("Odile"), pell = byName("Pell");
    Object.assign(bram, { x: 5, y: 4, hp: 24, acted: true });
    Object.assign(sella, { x: 5, y: 6, hp: 19 });
    Object.assign(wren, { x: 3, y: 2, hp: 23, acted: true });
    Object.assign(odile, { x: 4, y: 4, hp: 16 });
    Object.assign(pell, { x: 3, y: 5, hp: 21 });
    const spots = { Ghor: [7, 4, 18], Mother: [8, 2, 20], Tarn: [9, 5, 14], Vex: [7, 6, 24], Mudjaw: [8, 7, 27], Sister: [9, 3, 11], Pike: [8, 5, 24], Rook: [10, 7, 22] };
    for (const [prefix, [x, y, hp]] of Object.entries(spots)) {
      const foe = byName(prefix); if (foe) Object.assign(foe, { x, y, hp });
    }
    for (const u of state.units) { u.px = u.x; u.py = u.y; }
    state.round = 3;
    selectHero(odile);
    moveSelectedTo({ x: 6, y: 3 }); // two tiles from Ghor on the fort: inside Ember Tome range
    const ghor = byName("Ghor");
    state.target = ghor; state.mode = "preview"; state.inspect = ghor;
    state.log = ["Wren hits Tarn for 8.  Bram holds the fort gate.",
      "Odile the Pyromancer lines up a splash on Ghor — preview before you commit."];
    floater(byName("Tarn"), "−8", "#ff8a7a", 23, 60000);
    floater(sella, "MISS", "#cfd8ff", 20, 60000);
    state.bannerUntil = 0;
  } else if (name === "enemy") {
    startMission(2);
    const place = (n, x, y, hp, acted = false) => { const u = byName(n); Object.assign(u, { x, y, hp, acted }); };
    place("Bram", 6, 4, 21, true); place("Sella", 5, 3, 17, true); place("Wren", 4, 6, 15, true);
    place("Odile", 4, 2, 21, true); place("Pell", 5, 5, 19, true);
    place("Kaizhar", 8, 4, 34); place("Ghor", 8, 3, 20); place("Mudjaw", 8, 5, 26);
    place("Mother", 10, 2, 20); place("Rook", 10, 6, 16); place("Vex", 7, 4, 13);
    place("Sister", 10, 5, 20); place("Tarn", 9, 7, 22); place("Pike", 7, 6, 24);
    for (const u of state.units) { u.px = u.x; u.py = u.y; }
    state.round = 4; state.phase = "enemy";
    state.activeFoe = byName("Kaizhar"); state.inspect = state.activeFoe;
    state.log = ["— Enemy turn, round 4 —", "Kaizhar, Ember Warlord, advances on Bram. Hold the bridge!"];
    floater(byName("Sella"), "−11", "#ff8a7a", 23, 60000);
    floater(byName("Wren"), "MISS", "#cfd8ff", 22, 60000);
    showBanner("ENEMY TURN", "The raiders move — cover is your friend.", "#ff8a7a", 60000);
  } else if (name === "victory") {
    startMission(2);
    for (const foe of living(state.units, "foe")) foe.hp = 0;
    const place = (n, x, y, hp) => { const u = byName(n); Object.assign(u, { x, y, hp }); };
    place("Bram", 8, 4, 18); place("Sella", 7, 3, 22); place("Wren", 6, 6, 15);
    place("Odile", 6, 2, 12); place("Pell", 7, 5, 20);
    for (const u of state.units) { u.px = u.x; u.py = u.y; }
    state.round = 7;
    state.log = ["Kaizhar has fallen!", "The Ember Warlord falls — the Vale is free!"];
    checkBattleEnd();
    state.bannerUntil = 0;
  }
}

attachInput(canvas, state, {
  onTile, onButton, onCancel, onCycleHero,
  onHoverTile(tile) {
    const unit = unitAt(state.units, tile.x, tile.y);
    if (unit && state.mode !== "preview") state.inspect = unit;
  },
  onToggleMute() {
    setMuted(!isMuted()); state.muted = isMuted();
    logLine(state.muted ? "Sound muted (M to unmute)." : "Sound on.");
  },
});

startMission(0);
if (shotMode) stageShotScene(shotMode);

let lastFrame = performance.now();
function frame(now) {
  state.time = now;
  const dt = Math.min(50, now - lastFrame); lastFrame = now;
  for (const unit of state.units) {
    const ease = 1 - Math.pow(0.0018, dt / 1000);
    unit.px += (unit.x - unit.px) * ease;
    unit.py += (unit.y - unit.py) * ease;
    unit.flash = Math.max(0, unit.flash - dt / 320);
    unit.shake = Math.max(0, unit.shake - dt / 380);
  }
  state.floaters = state.floaters.filter((f) => now - f.born < f.life);
  state.particles = state.particles.filter((p) => now - p.born < p.life);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
