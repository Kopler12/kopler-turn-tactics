// Mouse and keyboard: clicks become tile/button intents, keys drive a
// dashed cursor so the whole game is playable without touching the mouse.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y } from "./board.js";
import { buttonRects } from "./render.js";

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
export function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD_X) / TILE);
  const y = Math.floor((point.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}
export function buttonAtPoint(state, point) {
  return buttonRects(state).find((b) =>
    point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) || null;
}

export function attachInput(canvas, state, handlers) {
  canvas.addEventListener("mousemove", (event) => {
    const point = canvasPoint(canvas, event);
    state.hover = tileAtPoint(point);
    const btn = buttonAtPoint(state, point);
    state.hoverButton = btn ? btn.id : null;
    if (state.hover) handlers.onHoverTile(state.hover);
  });
  canvas.addEventListener("click", (event) => {
    const point = canvasPoint(canvas, event);
    const btn = buttonAtPoint(state, point);
    if (btn) { handlers.onButton(btn.id); return; }
    const tile = tileAtPoint(point);
    if (tile) handlers.onTile(tile);
  });
  canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    const cursor = state.cursor || { x: 1, y: 4 };
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(key)) event.preventDefault();
    if (key === "arrowup" || key === "w") state.cursor = { x: cursor.x, y: Math.max(0, cursor.y - 1) };
    else if (key === "arrowdown" || key === "s") state.cursor = { x: cursor.x, y: Math.min(ROWS - 1, cursor.y + 1) };
    else if (key === "arrowleft" || key === "a") state.cursor = { x: Math.max(0, cursor.x - 1), y: cursor.y };
    else if (key === "arrowright" || key === "d") state.cursor = { x: Math.min(COLS - 1, cursor.x + 1), y: cursor.y };
    else if (key === "enter") handlers.onTile({ ...cursor });
    else if (key === "tab") handlers.onCycleHero();
    else if (key === "e") handlers.onButton("endTurn");
    else if (key === " ") handlers.onButton("wait");
    else if (key === "r") handlers.onButton("restart");
    else if (key === "m") handlers.onToggleMute();
    else if (key === "escape") handlers.onCancel();
    if (state.cursor) { state.hover = state.cursor; handlers.onHoverTile(state.cursor); }
  });
}
