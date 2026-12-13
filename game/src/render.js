// All drawing: terrain, unit silhouettes, range overlays that never hide
// the board, the side panel (turn order, unit card, damage preview) and
// the banners. Pure canvas, no images — every sprite is shapes.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, terrainChar, terrainAt, strikeRing } from "./board.js";
import { damagePreview, healPreview } from "./combat.js";
import { living, turnOrderList, rangeText } from "./units.js";

export const PANEL_X = 776;
export const PANEL_W = 488;

export function buttonRects(state) {
  const y = 622;
  const rects = [
    { id: "endTurn", x: PANEL_X + 12, y, w: 150, h: 44, label: "END TURN  (E)" },
    { id: "wait", x: PANEL_X + 172, y, w: 140, h: 44, label: "WAIT  (Space)" },
    { id: "restart", x: PANEL_X + 322, y, w: 154, h: 44, label: "RESTART  (R)" },
  ];
  if (state.mode === "preview") {
    rects.push({ id: "confirm", x: PANEL_X + 12, y: 566, w: 220, h: 46, label: "⚔  CONFIRM ATTACK" });
    rects.push({ id: "cancel", x: PANEL_X + 242, y: 566, w: 234, h: 46, label: "✕  CHOOSE ANOTHER" });
  }
  if (state.phase === "missionClear" || state.phase === "won" || state.phase === "lost") {
    rects.push({ id: "advance", x: 440, y: 470, w: 400, h: 58, label: state.phase === "lost" ? "↻  TRY THE MISSION AGAIN" : state.phase === "won" ? "↻  PLAY THE CAMPAIGN AGAIN" : "▶  NEXT MISSION" });
  }
  return rects;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panelBox(ctx, x, y, w, h, fill = "rgba(24,28,48,0.92)") {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = "#4a5280"; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = "#f3e5c3", align = "left", weight = "bold", font = "Georgia, serif") {
  ctx.font = weight + " " + size + "px " + font;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}
const tilePx = (x) => BOARD_X + x * TILE;
const tilePy = (y) => BOARD_Y + y * TILE;

// Deterministic per-tile jitter so meadows and trees look hand-scattered.
function jitter(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0; n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, state, x, y) {
  const ch = terrainChar(state.mission, x, y);
  const px = tilePx(x), py = tilePy(y);
  const checker = (x + y) % 2 === 0;
  const bases = {
    ".": checker ? "#7fae56" : "#76a34f", F: checker ? "#5d8a46" : "#558040",
    H: checker ? "#b8a06a" : "#ad9661", W: checker ? "#3d7ab8" : "#3772ad",
    R: checker ? "#8d8d99" : "#82828f", B: "#a67c4f", V: checker ? "#c2a878" : "#b89f6e",
    T: checker ? "#9a958c" : "#8f8a82",
  };
  ctx.fillStyle = bases[ch] || bases["."];
  ctx.fillRect(px, py, TILE, TILE);
  if (ch === "." || ch === "F") { // grass flecks
    ctx.strokeStyle = "rgba(46,90,32,0.5)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + jitter(x, y, i) * 46, gy = py + 10 + jitter(x, y, i + 9) * 44;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
  }
  if (ch === "F") { // three pines
    for (const [ox, oy, s] of [[18, 22, 1], [42, 16, 0.8], [32, 40, 1.1]]) {
      ctx.fillStyle = "#5e4028"; ctx.fillRect(px + ox - 2, py + oy + 8 * s, 4, 8 * s);
      for (let tier = 0; tier < 3; tier++) {
        const w = (15 - tier * 4) * s, ty = py + oy + 10 * s - tier * 9 * s;
        ctx.fillStyle = ["#2e5e33", "#35703c", "#3f8447"][tier];
        ctx.beginPath(); ctx.moveTo(px + ox - w, ty); ctx.lineTo(px + ox + w, ty);
        ctx.lineTo(px + ox, ty - 14 * s); ctx.closePath(); ctx.fill();
      }
    }
  } else if (ch === "H") {
    ctx.fillStyle = "#c9b183";
    ctx.beginPath(); ctx.moveTo(px + 6, py + 52); ctx.lineTo(px + 31, py + 12);
    ctx.lineTo(px + 56, py + 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4ead2";
    ctx.beginPath(); ctx.moveTo(px + 23, py + 25); ctx.lineTo(px + 31, py + 12);
    ctx.lineTo(px + 39, py + 25); ctx.lineTo(px + 31, py + 30); ctx.closePath(); ctx.fill();
    text(ctx, "▲", px + 50, py + 12, 12, "#fff3cf", "center");
  } else if (ch === "W") {
    ctx.strokeStyle = "rgba(210,238,255,0.75)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 17 + jitter(x, y, i) * 5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 12, wob = Math.sin(state.time / 500 + x + s) * 2;
        if (s === 0) ctx.moveTo(wx, wy + wob); else ctx.lineTo(wx, wy + wob);
      }
      ctx.stroke();
    }
  } else if (ch === "R") {
    for (const [ox, oy, s] of [[20, 44, 1], [42, 38, 0.75]]) {
      ctx.fillStyle = "#6e6e7a";
      ctx.beginPath(); ctx.moveTo(px + ox - 16 * s, py + oy); ctx.lineTo(px + ox - 4 * s, py + oy - 26 * s);
      ctx.lineTo(px + ox + 8 * s, py + oy - 18 * s); ctx.lineTo(px + ox + 16 * s, py + oy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a9a9b5";
      ctx.beginPath(); ctx.moveTo(px + ox - 4 * s, py + oy - 26 * s); ctx.lineTo(px + ox + 8 * s, py + oy - 18 * s);
      ctx.lineTo(px + ox + 2 * s, py + oy - 6 * s); ctx.closePath(); ctx.fill();
    }
  } else if (ch === "B") {
    ctx.fillStyle = "#3d7ab8"; ctx.fillRect(px, py, TILE, 7); ctx.fillRect(px, py + TILE - 7, TILE, 7);
    ctx.strokeStyle = "#7a5836"; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 4, py + 12 + i * 13); ctx.lineTo(px + TILE - 4, py + 12 + i * 13); ctx.stroke(); }
    ctx.fillStyle = "#5e4028"; ctx.fillRect(px + 2, py + 6, 5, TILE - 12); ctx.fillRect(px + TILE - 7, py + 6, 5, TILE - 12);
  } else if (ch === "V") {
    ctx.fillStyle = "#efe3c8"; ctx.fillRect(px + 14, py + 28, 34, 24);
    ctx.fillStyle = "#b03a3a";
    ctx.beginPath(); ctx.moveTo(px + 10, py + 30); ctx.lineTo(px + 31, py + 12); ctx.lineTo(px + 52, py + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5e4028"; ctx.fillRect(px + 27, py + 38, 9, 14);
    ctx.fillStyle = "#ffd75e"; ctx.fillRect(px + 18, py + 36, 6, 6); ctx.fillRect(px + 39, py + 36, 6, 6);
    text(ctx, "✚", px + 52, py + 12, 13, "#2e7d32", "center");
  } else if (ch === "T") {
    ctx.fillStyle = "#7d786f"; ctx.fillRect(px + 8, py + 16, 46, 38);
    ctx.fillStyle = "#948f85";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 8, 9, 12);
    ctx.fillStyle = "#4a463f"; ctx.fillRect(px + 26, py + 34, 11, 20);
    ctx.fillStyle = "#b03a3a";
    ctx.beginPath(); ctx.moveTo(px + 31, py + 8); ctx.lineTo(px + 31, py - 2); ctx.lineTo(px + 44, py + 3); ctx.lineTo(px + 31, py + 8); ctx.fill();
  }
  ctx.strokeStyle = "rgba(20,30,18,0.28)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// One silhouette per class: plume, hood+bow, tall hat+orb, halo, lance,
// horns+axe, daggers, short bow, cinder hat, crowned warlord.
function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const s = scale, c = unit.colour, trim = unit.trim;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(0, 20, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  // cloak / body
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.moveTo(-11, 20); ctx.quadraticCurveTo(-13, -2, -7, -8);
  ctx.lineTo(7, -8); ctx.quadraticCurveTo(13, -2, 11, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim; ctx.fillRect(-11, 14, 22, 4);
  // head
  ctx.fillStyle = unit.skin;
  ctx.beginPath(); ctx.arc(0, -14, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#26222a";
  ctx.beginPath(); ctx.arc(-2.6, -14.5, 1.1, 0, Math.PI * 2); ctx.arc(2.6, -14.5, 1.1, 0, Math.PI * 2); ctx.fill();
  const k = unit.classKey;
  ctx.lineWidth = 2.4; ctx.lineCap = "round";
  if (k === "knight" || k === "warlord") {
    ctx.fillStyle = k === "knight" ? "#c8d2e0" : "#4a4a55";
    ctx.beginPath(); ctx.arc(0, -16, 8.5, Math.PI, 0); ctx.fill(); ctx.fillRect(-8.5, -16, 17, 3);
    ctx.strokeStyle = k === "knight" ? "#3f6fd8" : "#ff7a4d"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(9, -30, 13, -22); ctx.stroke();
    if (k === "warlord") { // crown spikes
      ctx.fillStyle = "#ffd75e";
      for (const ox of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(ox - 3, -23); ctx.lineTo(ox, -31); ctx.lineTo(ox + 3, -23); ctx.fill(); }
    }
    // shield + sword
    ctx.fillStyle = trim; ctx.strokeStyle = "#26222a"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-19, -4); ctx.lineTo(-9, -4); ctx.lineTo(-9, 8);
    ctx.quadraticCurveTo(-14, 16, -19, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e8eef8"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(21, -14); ctx.stroke();
    ctx.strokeStyle = "#8a6a2e"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(14, 8); ctx.stroke();
  } else if (k === "lancer") {
    ctx.fillStyle = "#2ea3a0";
    ctx.beginPath(); ctx.arc(0, -16, 8.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = "#e8fff8"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-2, -24); ctx.quadraticCurveTo(-12, -28, -15, -18); ctx.stroke();
    ctx.strokeStyle = "#8a6a2e"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(18, -26); ctx.stroke();
    ctx.fillStyle = "#e8eef8";
    ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(18, -34); ctx.lineTo(22, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2ea3a0";
    ctx.beginPath(); ctx.moveTo(18, -22); ctx.lineTo(28, -18); ctx.lineTo(18, -14); ctx.closePath(); ctx.fill();
  } else if (k === "archer" || k === "bowman") {
    ctx.fillStyle = k === "archer" ? "#3a7d3a" : "#6e4a26";
    ctx.beginPath(); ctx.arc(0, -15, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(6, -6); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7a5836"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, -2, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.2;
    const bx = 13 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = "#e8eef8"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
  } else if (k === "mage" || k === "hexer") {
    ctx.fillStyle = k === "mage" ? "#6a3fb0" : "#3f1f4e";
    ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(12, -18); ctx.lineTo(4, -20);
    ctx.quadraticCurveTo(8, -38, -4, -42); ctx.quadraticCurveTo(-2, -30, -6, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-12, -20, 24, 3.4);
    ctx.strokeStyle = "#7a5836"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(16, -16); ctx.stroke();
    const glow = ctx.createRadialGradient(16, -20, 1, 16, -20, 10);
    glow.addColorStop(0, "#fff3cf"); glow.addColorStop(0.4, "#ffb347"); glow.addColorStop(1, "rgba(255,122,77,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(16, -20, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9a3d"; ctx.beginPath(); ctx.arc(16, -20, 4, 0, Math.PI * 2); ctx.fill();
  } else if (k === "cleric") {
    ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -26, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffd75e"; ctx.fillRect(-2, 0, 4, 12); ctx.fillRect(-6, 3, 12, 4);
    ctx.strokeStyle = "#c8a24d"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(15, -14); ctx.stroke();
    ctx.fillStyle = "#ffd75e"; ctx.fillRect(13.4, -24, 3.2, 11); ctx.fillRect(9.5, -20.5, 11, 3.2);
  } else if (k === "brute") {
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-7, -20); ctx.quadraticCurveTo(-16, -26, -17, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -20); ctx.quadraticCurveTo(16, -26, 17, -16); ctx.stroke();
    ctx.fillStyle = "#3a3a44"; ctx.fillRect(-8, -21, 16, 4);
    ctx.strokeStyle = "#7a5836"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(13, 14); ctx.lineTo(19, -12); ctx.stroke();
    ctx.fillStyle = "#c8d2e0";
    ctx.beginPath(); ctx.moveTo(19, -20); ctx.quadraticCurveTo(30, -14, 28, -2);
    ctx.quadraticCurveTo(22, -6, 19, -4); ctx.closePath(); ctx.fill();
  } else if (k === "skirmisher") {
    ctx.fillStyle = "#2e2e3a";
    ctx.beginPath(); ctx.arc(0, -15, 9.5, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(6, -6); ctx.lineTo(-6, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8eef8"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(20, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-19, -6); ctx.stroke();
    ctx.fillStyle = "#c25e2e"; ctx.fillRect(-8, -10, 16, 3.4); // scarf
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit) {
  const cx = tilePx(unit.px) + TILE / 2 + (unit.shake > 0 ? Math.sin(state.time / 28) * 3 * unit.shake : 0);
  const cy = tilePy(unit.py) + TILE / 2 + 3 + Math.sin(state.time / 420 + unit.id * 1.7) * 1.4;
  const isHero = unit.side === "hero";
  // team ring
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 19, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = isHero ? "rgba(63,140,255,0.85)" : "rgba(230,60,60,0.85)"; ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke();
  const dim = isHero && unit.acted && state.phase === "player";
  ctx.globalAlpha = dim ? 0.66 : 1; // acted heroes grey back but stay readable
  drawUnitFigure(ctx, unit, cx, cy, 0.92);
  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.55; ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(cx, cy - 4, 20, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
  // HP bar + number
  const bw = 46, bx = cx - bw / 2, by = tilePy(unit.py) + 3;
  ctx.fillStyle = "rgba(10,10,18,0.78)"; roundRect(ctx, bx - 1, by - 1, bw + 2, 11, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.55 ? "#57d95e" : frac > 0.28 ? "#ffc93d" : "#ff5347";
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 9, 4); ctx.fill(); }
  text(ctx, unit.hp + "/" + unit.maxHp, cx, by + 4.5, 9.5, "#ffffff", "center", "bold", "Verdana, sans-serif");
  if (dim) text(ctx, "✓", cx + 20, cy - 22, 16, "#cfd8ff", "center");
}

function drawOverlays(ctx, state) {
  const sel = state.selected;
  if (sel && state.phase === "player" && sel.hp > 0) {
    if (state.mode === "move" && state.reach) {
      for (const node of state.reach.values()) {
        if (node.x === sel.x && node.y === sel.y) continue;
        ctx.fillStyle = "rgba(80,170,255,0.34)";
        ctx.fillRect(tilePx(node.x) + 2, tilePy(node.y) + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "rgba(190,228,255,0.9)"; ctx.lineWidth = 1.6;
        ctx.strokeRect(tilePx(node.x) + 2.5, tilePy(node.y) + 2.5, TILE - 5, TILE - 5);
      }
      // path preview to hovered tile
      const hoverNode = state.hover && state.reach.get(state.hover.x + "," + state.hover.y);
      if (hoverNode && hoverNode.path.length > 1) {
        ctx.fillStyle = "#ffffff";
        for (const step of hoverNode.path.slice(1)) {
          ctx.beginPath(); ctx.arc(tilePx(step.x) + TILE / 2, tilePy(step.y) + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
        }
        text(ctx, "MOVE " + hoverNode.cost + "/" + sel.move, tilePx(state.hover.x) + TILE / 2, tilePy(state.hover.y) - 8, 13, "#ffffff", "center");
      }
    }
    if (state.mode === "target" || state.mode === "preview") {
      for (const t of strikeRing(sel, sel.x, sel.y)) {
        ctx.fillStyle = "rgba(255,70,60,0.16)";
        ctx.fillRect(tilePx(t.x) + 2, tilePy(t.y) + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "rgba(255,120,100,0.55)"; ctx.lineWidth = 1.2;
        ctx.strokeRect(tilePx(t.x) + 2.5, tilePy(t.y) + 2.5, TILE - 5, TILE - 5);
      }
      for (const target of state.targets) {
        const cx = tilePx(target.x) + TILE / 2, cy = tilePy(target.y) + TILE / 2;
        const pulse = 24 + Math.sin(state.time / 180) * 3;
        ctx.strokeStyle = target === state.target ? "#ffd75e" : "#ff5347"; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.stroke();
        text(ctx, target.side === "hero" ? "✚" : "⚔", cx + 22, cy - 24, 17, target === state.target ? "#ffd75e" : "#ff8a7a", "center");
      }
    }
    // selected marker
    const sx = tilePx(sel.x), sy = tilePy(sel.y);
    ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 3.4;
    const c = 13;
    for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(sx + ox + dx * c, sy + oy); ctx.lineTo(sx + ox, sy + oy);
      ctx.lineTo(sx + ox, sy + oy + dy * c); ctx.stroke();
    }
  }
  if (state.phase === "enemy" && state.activeFoe && state.activeFoe.hp > 0) {
    const f = state.activeFoe;
    ctx.strokeStyle = "#ff5347"; ctx.lineWidth = 3.4;
    ctx.strokeRect(tilePx(f.x) + 2, tilePy(f.y) + 2, TILE - 4, TILE - 4);
    for (const t of strikeRing(f, f.x, f.y)) {
      ctx.fillStyle = "rgba(255,70,60,0.13)";
      ctx.fillRect(tilePx(t.x) + 2, tilePy(t.y) + 2, TILE - 4, TILE - 4);
    }
  }
  if (state.cursor && state.phase === "player") {
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(tilePx(state.cursor.x) + 4, tilePy(state.cursor.y) + 4, TILE - 8, TILE - 8);
    ctx.setLineDash([]);
  }
}

function drawTopBar(ctx, state) {
  panelBox(ctx, 12, 10, 1256, 58, "rgba(20,24,44,0.96)");
  text(ctx, "⚜ BANNER OF THE EMBER VALE", 28, 30, 25, "#ffd75e");
  text(ctx, state.mission.title + "   ·   " + state.mission.objective, 28, 54, 14.5, "#cfd8ff", "left", "normal");
  const heroes = living(state.units, "hero").length, foes = living(state.units, "foe").length;
  text(ctx, "ROUND " + state.round, 900, 30, 22, "#ffffff", "center");
  const phaseLabel = state.phase === "player" ? "▶ YOUR TURN" : state.phase === "enemy" ? "☠ ENEMY TURN" : "";
  text(ctx, phaseLabel, 900, 54, 15, state.phase === "player" ? "#7ee787" : "#ff8a7a", "center");
  text(ctx, "Heroes " + heroes + "  ·  Raiders " + foes, 1140, 30, 18, "#f3e5c3", "center");
  text(ctx, "Mission " + (state.missionIndex + 1) + " of 3", 1140, 54, 14, "#9aa6d8", "center", "normal");
}

function drawTurnOrder(ctx, state) {
  panelBox(ctx, PANEL_X, 78, PANEL_W, 118);
  text(ctx, "TURN ORDER", PANEL_X + 14, 94, 15, "#ffd75e");
  text(ctx, "your squad acts in any order → then raiders by speed", PANEL_X + 128, 94, 12.5, "#9aa6d8", "left", "normal");
  const list = turnOrderList(state.units);
  list.forEach((unit, i) => {
    const col = i % 7, row = Math.floor(i / 7);
    const x = PANEL_X + 12 + col * 67, y = 106 + row * 44;
    const isHero = unit.side === "hero";
    const active = unit === state.selected || unit === state.activeFoe;
    roundRect(ctx, x, y, 62, 40, 8);
    ctx.fillStyle = active ? (isHero ? "#2e4a8a" : "#7a2430") : "rgba(255,255,255,0.06)"; ctx.fill();
    ctx.strokeStyle = active ? "#ffd75e" : isHero ? "#3f6fd8" : "#b03a3a"; ctx.lineWidth = active ? 2.4 : 1.4; ctx.stroke();
    ctx.globalAlpha = isHero && unit.acted ? 0.45 : 1;
    drawUnitFigure(ctx, unit, x + 16, y + 22, 0.52);
    ctx.globalAlpha = 1;
    text(ctx, unit.name.split(" ")[0].slice(0, 7), x + 40, y + 13, 10.5, "#ffffff", "center", "bold", "Verdana, sans-serif");
    text(ctx, "♥" + unit.hp, x + 40, y + 28, 10.5, unit.hp <= unit.maxHp * 0.3 ? "#ff8a7a" : "#b8f0bc", "center", "bold", "Verdana, sans-serif");
    if (isHero && unit.acted) text(ctx, "✓", x + 55, y + 9, 13, "#7ee787", "center");
  });
}

function drawUnitCard(ctx, state) {
  const unit = state.inspect || state.selected || state.activeFoe;
  panelBox(ctx, PANEL_X, 204, PANEL_W, 148);
  if (!unit) {
    text(ctx, "Select a blue hero to move and attack.", PANEL_X + 16, 232, 17, "#f3e5c3");
    text(ctx, "Blue tiles = movement · red ring = weapon range.", PANEL_X + 16, 258, 14.5, "#cfd8ff", "left", "normal");
    text(ctx, "Woods and forts give cover. Hills boost hit chance.", PANEL_X + 16, 282, 14.5, "#cfd8ff", "left", "normal");
    text(ctx, "Tab: next hero · Arrows + Enter: keyboard play · E: end turn", PANEL_X + 16, 312, 13.5, "#9aa6d8", "left", "normal");
    return;
  }
  const isHero = unit.side === "hero";
  roundRect(ctx, PANEL_X + 12, 216, 76, 92, 10);
  ctx.fillStyle = isHero ? "rgba(63,111,216,0.25)" : "rgba(176,58,58,0.25)"; ctx.fill();
  ctx.strokeStyle = isHero ? "#3f6fd8" : "#b03a3a"; ctx.stroke();
  drawUnitFigure(ctx, unit, PANEL_X + 50, 266, 1.25);
  text(ctx, unit.name, PANEL_X + 102, 228, 21, "#ffffff");
  text(ctx, unit.label + " · " + unit.weapon, PANEL_X + 102, 250, 14.5, "#ffd75e", "left", "normal");
  const ground = terrainAt(state.mission, unit.x, unit.y);
  const stats = [
    ["HP", unit.hp + "/" + unit.maxHp], ["MOVE", unit.move], ["RANGE", rangeText(unit)],
    ["POWER", unit.power], ["ARMOUR", unit.armour], ["HIT", unit.accuracy + "%"],
  ];
  stats.forEach(([label, value], i) => {
    const x = PANEL_X + 102 + (i % 3) * 122, y = 276 + Math.floor(i / 3) * 30;
    text(ctx, label, x, y, 11.5, "#9aa6d8", "left", "bold", "Verdana, sans-serif");
    text(ctx, String(value), x + 58, y, 16, "#ffffff", "left", "bold", "Verdana, sans-serif");
  });
  text(ctx, "On " + ground.name + " — " + ground.blurb, PANEL_X + 16, 326, 13.5, "#b8f0bc", "left", "normal");
  text(ctx, "✦ " + unit.trait, PANEL_X + 16, 344, 13.5, "#cfd8ff", "left", "normal");
}

function drawPreviewOrHelp(ctx, state) {
  panelBox(ctx, PANEL_X, 360, PANEL_W, 196, state.mode === "preview" ? "rgba(64,32,24,0.95)" : "rgba(24,28,48,0.92)");
  const sel = state.selected, target = state.target;
  if (state.mode === "preview" && sel && target) {
    if (target.side === "hero") { // cleric heal preview
      const heal = healPreview(sel, target);
      text(ctx, "✚ HEAL PREVIEW", PANEL_X + 16, 382, 19, "#7ee787");
      drawUnitFigure(ctx, sel, PANEL_X + 52, 440, 1.05);
      text(ctx, sel.name, PANEL_X + 52, 486, 14, "#fff", "center");
      text(ctx, "➜", PANEL_X + 244, 436, 30, "#7ee787", "center");
      drawUnitFigure(ctx, target, PANEL_X + 436, 440, 1.05);
      text(ctx, target.name, PANEL_X + 436, 486, 14, "#fff", "center");
      text(ctx, "+" + heal.amount + " HP", PANEL_X + 244, 472, 26, "#7ee787", "center");
      text(ctx, target.hp + " → " + (target.hp + heal.amount) + " / " + target.maxHp, PANEL_X + 244, 500, 15, "#cfd8ff", "center", "normal");
      return;
    }
    const p = damagePreview(state.mission, sel, target);
    text(ctx, "⚔ DAMAGE PREVIEW — click target again or CONFIRM", PANEL_X + 16, 380, 17.5, "#ffb347");
    drawUnitFigure(ctx, sel, PANEL_X + 50, 438, 1.05);
    text(ctx, sel.name, PANEL_X + 50, 482, 13.5, "#fff", "center");
    text(ctx, "♥" + sel.hp, PANEL_X + 50, 500, 13, "#b8f0bc", "center", "bold", "Verdana, sans-serif");
    drawUnitFigure(ctx, target, PANEL_X + 430, 438, 1.05);
    text(ctx, target.name.split(" ")[0].replace(",", ""), PANEL_X + 430, 482, 14, "#fff", "center");
    text(ctx, "♥" + target.hp + "/" + target.maxHp, PANEL_X + 438, 500, 13, "#ff8a7a", "center", "bold", "Verdana, sans-serif");
    text(ctx, "➜", PANEL_X + 244, 424, 28, "#ffb347", "center");
    text(ctx, p.dmg + " DMG", PANEL_X + 244, 456, 30, p.lethal ? "#ff5347" : "#ffffff", "center");
    text(ctx, p.hit + "% HIT · " + p.crit + "% CRIT" + (p.splash ? " · SPLASH" : ""), PANEL_X + 244, 484, 15.5, "#ffd75e", "center", "bold", "Verdana, sans-serif");
    if (p.lethal) text(ctx, "☠ LETHAL — this kills!", PANEL_X + 244, 506, 15, "#ff5347", "center");
    else if (p.counter) text(ctx, "Counter: " + p.counter.dmg + " dmg at " + p.counter.hit + "%", PANEL_X + 244, 506, 14.5, "#ff8a7a", "center", "normal");
    else text(ctx, "No counterattack — safe strike", PANEL_X + 244, 506, 14.5, "#7ee787", "center", "normal");
    if (p.reasons.length) text(ctx, p.reasons.join("  ·  "), PANEL_X + 244, 532, 13, "#cfd8ff", "center", "normal");
    return;
  }
  // contextual help / legend
  const sel2 = state.selected;
  let heading = "HOW TO PLAY", lines;
  if (state.phase === "enemy") {
    heading = "☠ ENEMY TURN";
    lines = ["Raiders hunt your weakest and your back line.", "Cover and distance are how heroes survive this.", "", "Watch the floating numbers: MISS means terrain saved you."];
  } else if (sel2 && state.mode === "move") {
    heading = sel2.name.toUpperCase() + " — CHOOSE A SQUARE";
    lines = ["Blue tiles are reachable (woods & hills cost 2).", "Hover shows the path and its cost.", "End beside a foe, or in bow range, to strike.", "Esc cancels · Space waits here."];
  } else if (sel2 && state.mode === "target") {
    heading = sel2.name.toUpperCase() + " — CHOOSE A TARGET";
    lines = ["Red-ringed foes are inside " + sel2.weapon + " range " + rangeText(sel2) + ".",
      "Click one to see the exact damage preview first.",
      sel2.heal ? "Or click a wounded ally to heal instead." : "Nothing is rolled until you confirm.",
      "WAIT ends this hero's turn."];
  } else {
    lines = ["1 · Click a blue hero — blue tiles show movement.",
      "2 · Click a square, then a red-ringed foe.",
      "3 · Read the damage preview, then confirm.",
      "4 · END TURN when every hero has acted (✓).",
      "Terrain: 🌲 woods +25 evasion · ▲ hill +15 hit",
      "🏠 village heals · 🏰 fort +30 evasion · river blocks."];
  }
  text(ctx, heading, PANEL_X + 16, 384, 17, "#ffd75e");
  lines.forEach((line, i) => text(ctx, line, PANEL_X + 16, 414 + i * 24, 15, "#e8e2d0", "left", "normal"));
}

function drawButtons(ctx, state) {
  for (const btn of buttonRects(state)) {
    const disabled =
      (btn.id === "endTurn" && state.phase !== "player") ||
      (btn.id === "wait" && !(state.phase === "player" && state.selected));
    const hot = btn.id === "confirm" || btn.id === "advance";
    const hovered = state.hoverButton === btn.id && !disabled;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fillStyle = disabled ? "rgba(70,74,96,0.55)" : hot ? (hovered ? "#c94f2e" : "#a83e22") : hovered ? "#3a4a8a" : "#2b3560";
    ctx.fill();
    ctx.strokeStyle = disabled ? "#555a75" : hot ? "#ffb347" : "#7a86c8"; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, btn.id === "advance" ? 21 : 16.5,
      disabled ? "#8a90ad" : "#ffffff", "center");
  }
  if (state.phase === "player" && !state.mode.includes("preview")) {
    const ready = living(state.units, "hero").filter((u) => !u.acted).length;
    text(ctx, ready ? ready + " hero" + (ready > 1 ? "es" : "") + " still to act" : "All heroes acted — END TURN ▶",
      PANEL_X + PANEL_W / 2, 600, 14.5, ready ? "#9aa6d8" : "#7ee787", "center", "normal");
  }
}

function drawLog(ctx, state) {
  panelBox(ctx, 12, 644, 752, 66, "rgba(18,20,36,0.94)");
  const lines = state.log.slice(-2);
  lines.forEach((line, i) => text(ctx, line, 26, 664 + i * 26, 15.5, i === lines.length - 1 ? "#f3e5c3" : "#9aa6d8", "left", "normal"));
  if (state.muted) text(ctx, "🔇 muted (M)", 752, 664, 12, "#6a74a0", "right", "normal", "Verdana, sans-serif");
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const age = (state.time - f.born) / f.life;
    if (age >= 1) continue;
    const x = tilePx(f.x) + TILE / 2, y = tilePy(f.y) - 6 - age * 44;
    ctx.globalAlpha = age < 0.75 ? 1 : 1 - (age - 0.75) / 0.25;
    ctx.font = "bold " + f.size + "px Verdana, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,10,18,0.9)";
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.colour; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
  for (const p of state.particles) {
    const age = (state.time - p.born) / p.life;
    if (age >= 1) continue;
    ctx.globalAlpha = 1 - age; ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age * 60, p.y + p.vy * age * 60 + age * age * 30, p.r * (1 - age * 0.5), 0, Math.PI * 2);
    ctx.fill(); ctx.globalAlpha = 1;
  }
}

function drawBannerAndEnd(ctx, state) {
  if (state.banner && state.time < state.bannerUntil) {
    const remain = (state.bannerUntil - state.time) / 1000;
    ctx.globalAlpha = Math.min(1, remain * 2);
    ctx.fillStyle = "rgba(10,12,24,0.5)"; ctx.fillRect(0, 292, 1280, 94);
    text(ctx, state.banner, 640, 328, 44, state.bannerColour || "#ffd75e", "center");
    if (state.bannerSub) text(ctx, state.bannerSub, 640, 364, 18, "#e8e2d0", "center", "normal");
    ctx.globalAlpha = 1;
  }
  if (["missionClear", "won", "lost"].includes(state.phase)) {
    ctx.fillStyle = "rgba(8,10,20,0.62)"; ctx.fillRect(0, 0, 1280, 720);
    panelBox(ctx, 340, 150, 600, 400, "rgba(24,28,52,0.97)");
    const won = state.phase !== "lost";
    text(ctx, state.phase === "won" ? "⚜ THE VALE IS FREE ⚜" : state.phase === "missionClear" ? "★ MISSION CLEAR ★" : "☠ THE BANNER FALLS",
      640, 216, 40, won ? "#ffd75e" : "#ff8a7a", "center");
    const heroesAlive = living(state.units, "hero");
    const lines = state.phase === "lost"
      ? ["Every hero has fallen on " + state.mission.title.split("—")[1].trim() + ".",
         "Use the woods, hold the bridge, focus one foe at a time."]
      : [state.mission.title + " — complete in " + state.round + " rounds.",
         heroesAlive.length + " of 5 heroes still standing: " + heroesAlive.map((u) => u.name).join(", ") + ".",
         state.phase === "won" ? "Kaizhar's raiders scatter. The Ember Vale keeps its banner." : "The raiders fall back — but the next fight is harder."];
    lines.forEach((line, i) => text(ctx, line, 640, 272 + i * 32, 17.5, "#e8e2d0", "center", "normal"));
    heroesAlive.forEach((unit, i) => {
      const x = 640 + (i - (heroesAlive.length - 1) / 2) * 92;
      drawUnitFigure(ctx, unit, x, 392, 1.35);
      text(ctx, unit.name, x, 432, 14, "#fff", "center");
      text(ctx, "♥" + unit.hp + "/" + unit.maxHp, x, 450, 12.5, "#b8f0bc", "center", "bold", "Verdana, sans-serif");
    });
  }
}

export function drawGame(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, "#1a1f3a"); grad.addColorStop(1, "#141830");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
  // board frame + tiles
  roundRect(ctx, BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10, 10);
  ctx.fillStyle = "#2a2118"; ctx.fill();
  ctx.strokeStyle = "#8a6a2e"; ctx.lineWidth = 2.4; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);
  drawOverlays(ctx, state);
  const sorted = [...living(state.units)].sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, state, unit);
  drawFloaters(ctx, state);
  drawTurnOrder(ctx, state);
  drawUnitCard(ctx, state);
  drawPreviewOrHelp(ctx, state);
  drawLog(ctx, state);
  drawBannerAndEnd(ctx, state);
  drawButtons(ctx, state); // last, so the end-screen button sits on its panel
}
