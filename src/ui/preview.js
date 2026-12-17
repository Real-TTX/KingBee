import { PLAYER_COLORS, N, W } from '../game/constants.js';

// Draw at 404 × 308 for a standard map. The same cached artwork works for
// retina phones and the smaller lobby cards.
const T = 32;
const RIM = 10;

function oval(g, x, y, rx, ry, fill) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

function hive(g, color) {
  oval(g, 1, 10, 16, 6, '#77360e65');
  // Keep the entire skep in the player's colour so it reads even at 7px.
  for (let i = 0; i < 4; i++) {
    const r = 15 - i * i * 0.8;
    const y = 8 - i * 6;
    oval(g, 0, y + 1, r + 1, 7, '#321726aa');
    oval(g, 0, y, r, 6, color);
    oval(g, -3, y - 2, r * 0.6, 2, '#fff8d964');
  }
  g.beginPath();
  g.arc(0, 7, 5, Math.PI, 0);
  g.lineTo(5, 14);
  g.lineTo(-5, 14);
  g.fillStyle = '#361b17';
  g.fill();
}

function flower(g, dir) {
  oval(g, 1, 3, 14, 13, '#88390b55');
  g.rotate(dir * Math.PI / 2);
  g.fillStyle = '#37833c';
  g.beginPath();
  g.moveTo(0, -21);
  g.quadraticCurveTo(13, -13, 0, -3);
  g.quadraticCurveTo(-13, -13, 0, -21);
  g.fill();
  for (let i = 0; i < 6; i++) {
    oval(g, 0, -9, 6, 6, '#c63561');
    oval(g, 0, -9, 4.5, 4.5, '#ff91ad');
    g.rotate(Math.PI / 3);
  }
  oval(g, 0, 0, 7, 7, '#90331c');
  oval(g, 0, 0, 5, 5, '#ffce30');
}

function tray(g, board) {
  const w = board.w * T, h = board.h * T;
  const wood = g.createLinearGradient(0, -RIM, 0, h + RIM);
  wood.addColorStop(0, '#ffda72');
  wood.addColorStop(0.5, '#e99b37');
  wood.addColorStop(1, '#b85f1e');
  g.fillStyle = wood;
  g.fillRect(-RIM, -RIM, w + RIM * 2, h + RIM * 2);
  // Older WebKit can still draw the board with square inner corners.
  const edge = (pad) => {
    g.beginPath();
    if (g.roundRect) g.roundRect(-pad, -pad, w + 2 * pad, h + 2 * pad, 20 + pad);
    else g.rect(-pad, -pad, w + 2 * pad, h + 2 * pad);
  };
  edge(4);
  g.fillStyle = '#95501a';
  g.fill();
  g.save();
  edge(0);
  g.clip();
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      g.fillStyle = (x + y) % 2 ? '#ffe19a' : '#fff1c1';
      g.fillRect(x * T, y * T, T, T);
    }
  }
  const light = g.createRadialGradient(w / 2, h / 3, T, w / 2, h / 3, w * 0.68);
  light.addColorStop(0, '#fffcde22');
  light.addColorStop(1, '#af53113d');
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  g.restore();
}

function drawWalls(g, board) {
  // Board emits interior walls only on north and west tile edges.
  const walls = new Path2D();
  for (const { x, y, side } of board.wallSegments()) {
    if (side === N && y > 0) {
      walls.moveTo(x * T, y * T);
      walls.lineTo((x + 1) * T, y * T);
    } else if (side === W && x > 0) {
      walls.moveTo(x * T, y * T);
      walls.lineTo(x * T, (y + 1) * T);
    }
  }
  g.lineCap = 'round';
  for (const [offset, thickness, color] of [
    [4, 11, '#7b340b40'], // shadow
    [1, 9, '#834017'],    // wood
    [-1, 5, '#eeaa42'],   // top
  ]) {
    g.save();
    g.translate(0, offset);
    g.lineWidth = thickness;
    g.strokeStyle = color;
    g.stroke(walls);
    g.restore();
  }
}

/** Draw a small top-down preview of a board onto a 2D canvas. */
export function drawPreview(canvas, board, colors = PLAYER_COLORS) {
  canvas.width = board.w * T + RIM * 2;
  canvas.height = board.h * T + RIM * 2;
  const g = canvas.getContext('2d');
  g.save();
  g.translate(RIM, RIM);
  tray(g, board);
  drawWalls(g, board);
  for (const { x, y } of board.holes) {
    const cx = (x + 0.5) * T, cy = (y + 0.5) * T;
    oval(g, cx, cy + 2, 14, 13, '#fff9cf');
    oval(g, cx, cy, 14, 13, '#a35b22');
    oval(g, cx, cy - 1, 11, 10, '#301c1a');
  }
  for (const { x, y, dir } of board.spawners) {
    g.save();
    g.translate((x + 0.5) * T, (y + 0.5) * T);
    flower(g, dir);
    g.restore();
  }
  for (const { x, y, owner } of board.hives) {
    g.save();
    g.translate((x + 0.5) * T, (y + 0.5) * T);
    hive(g, colors[owner] || '#999');
    g.restore();
  }
  g.restore();
}
