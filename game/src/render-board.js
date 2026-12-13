// All drawing for Emberline Wardens: terrain, overlays that never hide the
// board, unit silhouettes, the turn-order strip, and the side panel with
// the damage preview. Logical size is fixed at 1280x720.
import { MAP_WIDTH, MAP_HEIGHT, terrainAt } from './campaign-maps.js';
import { terrainInfoAt, attackRangeTiles, reachableTiles } from './board-terrain.js';
import { initiativeQueue } from './turn-order.js';
import { previewAttack } from './combat-preview.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE_W = 80;
export const TILE_H = 66;
export const BOARD_X = 20;
export const BOARD_Y = 122;
export const PANEL_X = 836;

export const BUTTONS = [
  { id: 'ability', label: 'Ability  [Q]', x: PANEL_X + 16, y: 512, w: 196, h: 44 },
  { id: 'wait', label: 'Wait  [Space]', x: PANEL_X + 224, y: 512, w: 196, h: 44 },
  { id: 'end', label: 'END TURN  [E]', x: PANEL_X + 16, y: 566, w: 408, h: 50 },
];

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE_W + TILE_W / 2, py: BOARD_Y + y * TILE_H + TILE_H / 2 };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE_W);
  const y = Math.floor((py - BOARD_Y) / TILE_H);
  if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

const TILE_FILL = {
  '.': ['#3d4a35', '#37432f'], F: ['#2c4a2e', '#27452a'], H: ['#6b5a3e', '#635336'],
  R: ['#4a4440', '#423c38'], '~': ['#17456e', '#154066'], L: ['#7a2d12', '#712a10'],
  S: ['#5d4a1e', '#55441b'],
};

function drawTerrainTile(ctx, state, x, y, time) {
  const t = terrainAt(state.map, x, y);
  const px = BOARD_X + x * TILE_W, py = BOARD_Y + y * TILE_H;
  ctx.fillStyle = TILE_FILL[t][(x + y) % 2];
  ctx.fillRect(px, py, TILE_W, TILE_H);
  const cx = px + TILE_W / 2, cy = py + TILE_H / 2;
  if (t === 'F') {
    for (const [ox, oy, s] of [[-18, 8, 15], [14, 10, 18], [0, -12, 20]]) {
      ctx.fillStyle = '#1d3a22';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.62, cy + oy + s * 0.7);
      ctx.lineTo(cx + ox + s * 0.62, cy + oy + s * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f6b3a';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.4, cy + oy + s * 0.25);
      ctx.lineTo(cx + ox + s * 0.4, cy + oy + s * 0.25);
      ctx.closePath(); ctx.fill();
    }
  } else if (t === 'H') {
    ctx.strokeStyle = 'rgba(255,225,160,0.55)';
    ctx.lineWidth = 3;
    for (const [w, oy] of [[46, 14], [32, 2], [18, -10]]) {
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, cy + oy);
      ctx.lineTo(cx, cy + oy - 9);
      ctx.lineTo(cx + w / 2, cy + oy);
      ctx.stroke();
    }
    text(ctx, 'HIGH', px + 5, py + 9, 10, 'rgba(255,230,170,0.8)');
  } else if (t === 'R') {
    ctx.fillStyle = '#6d655c';
    ctx.fillRect(px + 10, py + 12, 26, 42);
    ctx.fillRect(px + 42, py + 22, 28, 32);
    ctx.fillStyle = '#857b6f';
    ctx.fillRect(px + 10, py + 12, 26, 8);
    ctx.fillRect(px + 42, py + 22, 28, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 10, py + 12, 26, 42);
    ctx.strokeRect(px + 42, py + 22, 28, 32);
  } else if (t === '~') {
    ctx.strokeStyle = 'rgba(160,220,255,0.75)'; ctx.lineWidth = 3;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 8 + i * 16;
        const wy = py + 16 + r * 18 + Math.sin(time * 2 + i + r) * 2.5;
        if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (t === 'L') {
    ctx.fillStyle = '#e85d1f';
    for (const [ox, oy, r] of [[-16, 6, 13], [14, -8, 16], [8, 16, 10]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffc53d';
    for (const [ox, oy, r] of [[-16, 6, 6], [14, -8, 8], [8, 16, 4]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t === 'S') {
    const pulse = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255,213,79,${pulse})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 7, cy - 5); ctx.lineTo(cx + 20, cy - 4);
    ctx.lineTo(cx + 10, cy + 4); ctx.lineTo(cx + 13, cy + 18); ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx - 13, cy + 18); ctx.lineTo(cx - 10, cy + 4); ctx.lineTo(cx - 20, cy - 4);
    ctx.lineTo(cx - 7, cy - 5); ctx.closePath(); ctx.fill();
    text(ctx, 'SHRINE', cx, py + TILE_H - 8, 11, '#ffe082', 'center', '800');
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE_W - 1, TILE_H - 1);
}

function drawOverlays(ctx, state) {
  const sel = state.selected;
  if (sel && !sel.dead && state.phase === 'player') {
    // Attack band first (thin red frame + wash), move tiles over it in blue.
    if (!sel.acted) {
      for (const t of attackRangeTiles(state.map, sel)) {
        const px = BOARD_X + t.x * TILE_W, py = BOARD_Y + t.y * TILE_H;
        ctx.fillStyle = 'rgba(255,70,60,0.16)';
        ctx.fillRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
        ctx.strokeStyle = 'rgba(255,90,80,0.5)'; ctx.lineWidth = 2;
        ctx.strokeRect(px + 3, py + 3, TILE_W - 6, TILE_H - 6);
      }
    }
    if (!sel.moved && !state.abilityMode) {
      for (const t of reachableTiles(state.map, state.units, sel)) {
        const px = BOARD_X + t.x * TILE_W, py = BOARD_Y + t.y * TILE_H;
        ctx.fillStyle = 'rgba(70,150,255,0.38)';
        ctx.fillRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
        ctx.fillStyle = 'rgba(190,225,255,0.95)';
        ctx.beginPath(); ctx.arc(px + TILE_W / 2, py + TILE_H / 2, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    const { px, py } = tileCenter(sel.x, sel.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    roundRect(ctx, px - TILE_W / 2 + 3, py - TILE_H / 2 + 3, TILE_W - 6, TILE_H - 6, 8);
    ctx.stroke();
  }
  if (state.abilityTiles) {
    for (const t of state.abilityTiles) {
      const px = BOARD_X + t.x * TILE_W, py = BOARD_Y + t.y * TILE_H;
      ctx.fillStyle = 'rgba(199,146,255,0.42)';
      ctx.fillRect(px + 2, py + 2, TILE_W - 4, TILE_H - 4);
      ctx.strokeStyle = '#e3c2ff'; ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 4, py + 4, TILE_W - 8, TILE_H - 8);
    }
  }
  if (state.cursor && state.phase === 'player') {
    const px = BOARD_X + state.cursor.x * TILE_W, py = BOARD_Y + state.cursor.y * TILE_H;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(px + 5, py + 5, TILE_W - 10, TILE_H - 10);
    ctx.setLineDash([]);
  }
  if (state.hoverUnit && state.hoverUnit.side === 'enemy') {
    const { px, py } = tileCenter(state.hoverUnit.x, state.hoverUnit.y);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(px, py, 27, 0, Math.PI * 2); ctx.stroke();
    for (const a of [0.78, 2.36, 3.93, 5.5]) {
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 22, py + Math.sin(a) * 22);
      ctx.lineTo(px + Math.cos(a) * 33, py + Math.sin(a) * 33);
      ctx.stroke();
    }
  }
}

// One silhouette per class, drawn with plain canvas shapes: shield wall,
// bow arc, flame hat, hood, horned brute, spear, hex orb, four-legged hound.
function drawUnitSilhouette(ctx, unit, cx, cy, time) {
  const bob = Math.sin(time * 2.4 + unit.id * 1.7) * 1.6;
  const y = cy + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  const body = unit.flash > 0 ? '#ffffff' : unit.color;
  const dark = unit.dark;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(10,8,6,0.85)';
  const torso = (w, h, top) => {
    ctx.fillStyle = body;
    roundRect(ctx, cx - w / 2, y + top, w, h, 8); ctx.fill(); ctx.stroke();
  };
  const head = (r, oy, skin = '#f2c79b') => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(cx, y + oy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  if (unit.kind === 'hound') {
    ctx.fillStyle = body;
    roundRect(ctx, cx - 24, y - 6, 44, 20, 9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 24, y - 12, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 16, y - 20); ctx.lineTo(cx + 20, y - 32); ctx.lineTo(cx + 26, y - 20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = 5;
    for (const lx of [-16, -6, 10, 18]) {
      ctx.beginPath(); ctx.moveTo(cx + lx, y + 12); ctx.lineTo(cx + lx, y + 24); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - 24, y - 4); ctx.lineTo(cx - 34, y - 16); ctx.stroke();
    ctx.fillStyle = '#201409';
    ctx.beginPath(); ctx.arc(cx + 28, y - 14, 2.6, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (unit.kind === 'boss' || unit.kind === 'brute') {
    const s = unit.kind === 'boss' ? 1.22 : 1.08;
    torso(38 * s, 34 * s, -8 * s);
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 19 * s, y + 2 * s, 38 * s, 9 * s);
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(cx, y + 6.5 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    head(12 * s, -20 * s, '#d9a06b');
    ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 6.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 9 * s, y - 29 * s);
      ctx.quadraticCurveTo(cx + dir * 27 * s, y - 38 * s, cx + dir * 25 * s, y - 16 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + 20 * s, y + 16); ctx.lineTo(cx + 30 * s, y - 16); ctx.stroke();
    ctx.fillStyle = '#5d5d66';
    roundRect(ctx, cx + 20 * s, y - 30 * s, 20 * s, 16 * s, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(10,8,6,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    return;
  }
  torso(30, 32, -6);
  head(11, -17);
  if (unit.kind === 'warden') {
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath();
    ctx.moveTo(cx - 26, y - 12); ctx.lineTo(cx - 8, y - 12); ctx.lineTo(cx - 8, y + 10);
    ctx.quadraticCurveTo(cx - 17, y + 24, cx - 26, y + 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(cx - 17, y + 1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx + 17, y + 14); ctx.lineTo(cx + 28, y - 18); ctx.stroke();
    ctx.fillStyle = '#9fb4c8';
    ctx.beginPath(); ctx.arc(cx, y - 22, 12, Math.PI, 0); ctx.fill(); ctx.stroke();
  } else if (unit.kind === 'archer') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(cx + 16, y, 21, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f5f0e0'; ctx.lineWidth = 1.8;
    const bx = cx + 16 + Math.cos(1.25) * 21, by = Math.sin(1.25) * 21;
    ctx.beginPath(); ctx.moveTo(bx, y - by); ctx.lineTo(bx, y + by); ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(cx, y - 20, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 6, y + 2); ctx.lineTo(bx, y); ctx.stroke();
  } else if (unit.kind === 'pyro') {
    ctx.fillStyle = '#e85d1f';
    ctx.beginPath();
    ctx.moveTo(cx - 15, y - 24);
    ctx.quadraticCurveTo(cx - 4, y - 48, cx + 4, y - 34);
    ctx.quadraticCurveTo(cx + 12, y - 46, cx + 15, y - 24);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc53d';
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 25);
    ctx.quadraticCurveTo(cx, y - 40, cx + 7, y - 25);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx + 20, y + 22); ctx.lineTo(cx + 20, y - 20); ctx.stroke();
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath(); ctx.arc(cx + 20, y - 26, 8 + Math.sin(time * 6) * 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath(); ctx.arc(cx + 20, y - 26, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'scout') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - 14, y - 8);
    ctx.quadraticCurveTo(cx, y - 38, cx + 14, y - 8);
    ctx.quadraticCurveTo(cx, y - 16, cx - 14, y - 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 16, y + 10);
      ctx.lineTo(cx + dir * 27, y - 4);
      ctx.stroke();
    }
  } else if (unit.kind === 'stinger') {
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx + 24, y + 24); ctx.lineTo(cx + 12, y - 30); ctx.stroke();
    ctx.fillStyle = '#e8eef5';
    ctx.beginPath();
    ctx.moveTo(cx + 12, y - 40); ctx.lineTo(cx + 7, y - 27); ctx.lineTo(cx + 17, y - 27);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 12, y - 30, 24, 7); ctx.strokeRect(cx - 12, y - 30, 24, 7);
  } else if (unit.kind === 'hexer') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - 16, y - 22); ctx.lineTo(cx + 16, y - 22); ctx.lineTo(cx, y - 46);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4a2c3a'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx + 21, y + 22); ctx.lineTo(cx + 21, y - 18); ctx.stroke();
    ctx.fillStyle = '#f27bb5';
    ctx.beginPath(); ctx.arc(cx + 21, y - 25, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd7ea';
    ctx.beginPath(); ctx.arc(cx + 18, y - 28, 2.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawUnit(ctx, state, unit, time) {
  const cx = BOARD_X + (unit.drawX + 0.5) * TILE_W + unit.lungeX;
  const cy = BOARD_Y + (unit.drawY + 0.5) * TILE_H + unit.lungeY;
  const spent = unit.side === 'hero' && unit.acted && state.phase === 'player';
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  drawUnitSilhouette(ctx, unit, cx, cy, time);
  ctx.restore();
  // Name plate + HP bar under every unit, readable at contact-sheet size.
  const w = 58, bx = cx - w / 2, by = cy + 25;
  ctx.fillStyle = 'rgba(8,6,4,0.82)';
  roundRect(ctx, bx - 2, by - 3, w + 4, 17, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(bx, by, w, 6);
  ctx.fillStyle = unit.side === 'hero' ? '#57d977' : '#ff5e4d';
  ctx.fillRect(bx, by, w * frac, 6);
  if (unit.shield > 0) {
    ctx.fillStyle = '#7cc7ff';
    ctx.fillRect(bx, by - 4, Math.min(w, unit.shield * 4), 3.5);
  }
  text(ctx, `${unit.name} ${unit.hp}`, cx, by + 11.5, 10.5, '#ffffff', 'center', '800');
  if (unit.marked) {
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath(); ctx.arc(cx - 26, cy - 26, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '◎', cx - 26, cy - 25, 13, '#ffffff', 'center', '900');
  }
  if (unit.shield > 0) text(ctx, `🛡${unit.shield}`, cx + 27, cy - 27, 12, '#bfe4ff', 'center', '800');
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#1d150e';
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = '#ff8c2e';
  ctx.fillRect(0, 58, VIEW_W, 3);
  text(ctx, '🔥 EMBERLINE WARDENS', 20, 29, 27, '#ffd9a0', 'left', '900');
  text(ctx, state.map.name, 430, 20, 17, '#ffffff', 'left', '800');
  text(ctx, `Objective: ${state.map.objective}`, 430, 43, 14.5, '#cbbfa8');
  const phaseLabel = state.phase === 'player' ? 'YOUR TURN' : state.phase === 'enemy' ? 'ENEMY TURN' : '';
  if (phaseLabel) {
    ctx.fillStyle = state.phase === 'player' ? '#2c6e35' : '#8c2b21';
    roundRect(ctx, 998, 10, 132, 38, 9); ctx.fill();
    text(ctx, phaseLabel, 1064, 30, 16, '#ffffff', 'center', '900');
  }
  text(ctx, `Round ${state.round}`, 1262, 30, 19, '#ffd9a0', 'right', '900');
}

function drawTurnOrderStrip(ctx, state) {
  ctx.fillStyle = '#241a10';
  ctx.fillRect(0, 61, VIEW_W, 55);
  text(ctx, 'TURN ORDER', 20, 89, 14, '#ffb26b', 'left', '900');
  text(ctx, '(initiative)', 20, 106, 11, '#a68f6d');
  const queue = initiativeQueue(state.units);
  let x = 118;
  for (const unit of queue) {
    const active = state.activeEnemyId === unit.id
      || (state.phase === 'player' && state.selected && state.selected.id === unit.id);
    ctx.fillStyle = unit.side === 'hero' ? '#1d3a55' : '#55201a';
    roundRect(ctx, x, 67, 96, 43, 8); ctx.fill();
    ctx.strokeStyle = active ? '#ffffff' : unit.color;
    ctx.lineWidth = active ? 3.5 : 2;
    roundRect(ctx, x, 67, 96, 43, 8); ctx.stroke();
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x + 17, 88, 12, 0, Math.PI * 2); ctx.fill();
    text(ctx, unit.glyph, x + 17, 89, 14, '#14100d', 'center', '900');
    text(ctx, unit.name === 'Ash Hound' ? 'Hound' : unit.name, x + 34, 80, 13.5, '#ffffff', 'left', '800');
    const status = unit.acted ? '✓ done' : unit.moved ? 'moved' : `init ${unit.initiative}`;
    text(ctx, status, x + 34, 98, 11.5, unit.acted ? '#8fe3a0' : '#cbbfa8');
    x += 103;
  }
}

function drawSidePanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = '#201710';
  roundRect(ctx, x, 122, 424, 528, 12); ctx.fill();
  ctx.strokeStyle = '#57432a'; ctx.lineWidth = 2;
  roundRect(ctx, x, 122, 424, 528, 12); ctx.stroke();
  const sel = state.selected;
  if (sel) {
    ctx.fillStyle = sel.color;
    ctx.beginPath(); ctx.arc(x + 42, 158, 24, 0, Math.PI * 2); ctx.fill();
    text(ctx, sel.glyph, x + 42, 159, 24, '#14100d', 'center', '900');
    text(ctx, `${sel.name} — ${sel.label}`, x + 78, 146, 23, '#ffffff', 'left', '900');
    text(ctx, `${sel.weapon} · DMG ${sel.damage} · move ${sel.movePoints}`, x + 78, 172, 14.5, '#cbbfa8');
    // HP + action pips
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x + 16, 192, 250, 15);
    ctx.fillStyle = '#57d977';
    ctx.fillRect(x + 16, 192, 250 * Math.max(0, sel.hp / sel.maxHp), 15);
    text(ctx, `HP ${sel.hp}/${sel.maxHp}${sel.shield ? `  +shield ${sel.shield}` : ''}`, x + 276, 200, 15, '#ffffff', 'left', '800');
    const pip = (label, done, px) => {
      ctx.fillStyle = done ? '#57432a' : '#2c6e35';
      roundRect(ctx, px, 216, 128, 28, 7); ctx.fill();
      text(ctx, `${done ? '✓' : '●'} ${label}`, px + 64, 231, 14, '#ffffff', 'center', '800');
    };
    pip(sel.moved ? 'Moved' : 'Move ready', sel.moved, x + 16);
    pip(sel.acted ? 'Acted' : 'Action ready', sel.acted, x + 156);
    text(ctx, `⚡ ${sel.ability}`, x + 300, 231, 15, '#e3c2ff', 'left', '800');
  }
  // Preview / info box
  ctx.fillStyle = '#171008';
  roundRect(ctx, x + 16, 256, 392, 150, 10); ctx.fill();
  ctx.strokeStyle = '#57432a'; ctx.lineWidth = 1.5;
  roundRect(ctx, x + 16, 256, 392, 150, 10); ctx.stroke();
  drawPreviewBox(ctx, state, x + 32, 256);
  // Battle log
  text(ctx, 'BATTLE LOG', x + 16, 428, 13, '#ffb26b', 'left', '900');
  state.log.slice(-4).forEach((line, i) => {
    text(ctx, line, x + 16, 446 + i * 18, 13, i === 3 ? '#ffffff' : '#b8a888');
  });
  for (const btn of BUTTONS) {
    const isAbility = btn.id === 'ability';
    const armed = isAbility && state.abilityMode;
    ctx.fillStyle = btn.id === 'end' ? '#b3541e' : armed ? '#5b3391' : '#3a2c1c';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.fill();
    ctx.strokeStyle = armed ? '#e3c2ff' : '#8a6a45'; ctx.lineWidth = 2;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 10); ctx.stroke();
    const label = isAbility && sel ? `⚡ ${sel.ability} [Q]` : btn.label;
    text(ctx, label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, btn.id === 'end' ? 21 : 16,
      '#ffffff', 'center', '900');
  }
}

function drawPreviewBox(ctx, state, x, top) {
  const sel = state.selected;
  const target = state.hoverUnit;
  if (state.abilityMode && sel) {
    text(ctx, `⚡ ${sel.ability}`, x, top + 26, 20, '#e3c2ff', 'left', '900');
    text(ctx, sel.abilityHint, x, top + 56, 15, '#ffffff');
    text(ctx, 'Click a purple tile to use it. Q / right-click cancels.', x, top + 84, 14, '#cbbfa8');
    if (state.abilityNote) text(ctx, state.abilityNote, x, top + 114, 15, '#ffd54f', 'left', '800');
    return;
  }
  if (sel && target && target.side === 'enemy' && state.phase === 'player') {
    const p = previewAttack(state.map, sel, target);
    text(ctx, `${sel.name} → ${target.name} the ${target.label}`, x, top + 24, 19, '#ffffff', 'left', '900');
    if (!p.inRange) {
      text(ctx, `Out of range (distance ${p.distance}, range ${sel.rangeMin}-${sel.rangeMax})`,
        x, top + 58, 16, '#ff9d76', 'left', '800');
      text(ctx, 'Move closer — blue tiles — then attack.', x, top + 86, 14.5, '#cbbfa8');
    } else if (p.blockedBy) {
      text(ctx, 'Shot blocked by the ruin', x, top + 58, 17, '#ff9d76', 'left', '800');
      text(ctx, 'Ruins block ranged attacks. Reposition for a clear line.', x, top + 86, 14.5, '#cbbfa8');
    } else {
      text(ctx, `DMG ${p.damage}`, x, top + 60, 30, '#ffd54f', 'left', '900');
      text(ctx, `HIT ${p.hit}%`, x + 124, top + 60, 29, p.hit >= 80 ? '#8fe3a0' : '#ffb26b', 'left', '900');
      text(ctx, `CRIT ${p.crit}%`, x + 262, top + 60, 20, '#f27bb5', 'left', '900');
      text(ctx, `target HP ${target.hp}/${target.maxHp}${target.shield ? ` +${target.shield} shield` : ''}${p.kill ? '  — LETHAL!' : ''}`,
        x, top + 92, 15, p.kill ? '#ff8a75' : '#ffffff', 'left', '800');
      const notes = p.notes.length ? p.notes.join(' · ') : 'no terrain modifiers';
      text(ctx, notes, x, top + 116, 13.5, '#cbbfa8');
      text(ctx, sel.acted ? 'Already acted this turn.' : 'Click the enemy to attack.',
        x, top + 138, 13.5, '#8fe3a0', 'left', '800');
    }
    return;
  }
  if (target) {
    text(ctx, `${target.name} — ${target.label}`, x, top + 26, 19, '#ffffff', 'left', '900');
    text(ctx, `HP ${target.hp}/${target.maxHp} · DMG ${target.damage} · move ${target.movePoints} · ${target.weapon}`,
      x, top + 56, 14.5, '#cbbfa8');
  }
  const tile = state.cursor || (sel ? { x: sel.x, y: sel.y } : null);
  if (tile) {
    const info = terrainInfoAt(state.map, tile.x, tile.y);
    text(ctx, `Tile: ${info.name} — ${info.blurb}`, x, top + 92, 14.5, '#ffd9a0', 'left', '700');
  }
  text(ctx, 'Blue = move · Red frame = attack range', x, top + 118, 14, '#9fd0ff', 'left', '700');
  text(ctx, 'Combos: Mark → hit harder · Shove into lava',
    x, top + 140, 13.5, '#e3c2ff', 'left', '700');
}

function drawBottomHint(ctx, state) {
  ctx.fillStyle = '#1d150e';
  ctx.fillRect(0, 656, VIEW_W, 64);
  const shrine = state.shrineHold > 0 ? ` · Shrine held ${state.shrineHold}/3 rounds` : '';
  text(ctx, `${state.banner || state.map.intro}${shrine}`, 20, 676, 16.5, '#ffe2b8', 'left', '700');
  text(ctx, 'Click hero → blue tile moves · click enemy attacks · Q ability · Tab next hero · Arrows+Enter keyboard · E end turn · R restart · M sound',
    20, 701, 14, '#a68f6d');
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const alpha = Math.max(0, 1 - f.age / 1.6);
    ctx.globalAlpha = alpha;
    const px = Math.max(210, Math.min(620, f.px));
    ctx.strokeStyle = 'rgba(10,6,3,0.9)';
    ctx.lineWidth = 5;
    ctx.font = `900 ${f.big ? 25 : 19}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeText(f.label, px, f.py - f.age * 42);
    text(ctx, f.label, px, f.py - f.age * 42, f.big ? 25 : 19, f.color, 'center', '900');
    ctx.globalAlpha = 1;
  }
}

function drawEndOverlay(ctx, state) {
  if (state.phase !== 'won' && state.phase !== 'lost' && state.phase !== 'mapwon') return;
  ctx.fillStyle = 'rgba(10,6,3,0.44)';
  ctx.fillRect(BOARD_X, BOARD_Y, MAP_WIDTH * TILE_W, MAP_HEIGHT * TILE_H);
  const cx = BOARD_X + (MAP_WIDTH * TILE_W) / 2;
  const title = state.phase === 'won' ? '🏆 VICTORY — THE EMBERLINE HOLDS'
    : state.phase === 'mapwon' ? '✓ MAP CLEARED' : '💀 THE WARDENS FALL';
  text(ctx, title, cx, 330, 40, state.phase === 'lost' ? '#ff8a75' : '#ffd54f', 'center', '900');
  const sub = state.phase === 'won'
    ? `Brakka is beaten in ${state.round} rounds. Every hero still standing: ${state.units.filter((u) => u.side === 'hero' && !u.dead).length}/4.`
    : state.phase === 'mapwon'
      ? 'The road opens. Heroes recover 8 HP — next map loading…'
      : 'The raiders take the crossing. Press R to try the campaign again.';
  text(ctx, sub, cx, 376, 18, '#ffffff', 'center', '700');
  if (state.phase !== 'mapwon')
    text(ctx, 'Press R or click END TURN to play again', cx, 416, 16, '#cbbfa8', 'center', '700');
}

// The shrine ring and label redraw over whoever stands on it, so the hold
// point stays visible exactly when a hero is holding it.
function drawShrineMarker(ctx, state, time) {
  for (let y = 0; y < MAP_HEIGHT; y++)
    for (let x = 0; x < MAP_WIDTH; x++) {
      if (terrainAt(state.map, x, y) !== 'S') continue;
      const { px, py } = tileCenter(x, y);
      ctx.strokeStyle = `rgba(255,213,79,${0.75 + 0.25 * Math.sin(time * 3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,3,0.85)';
      roundRect(ctx, px - 34, py + 24, 68, 17, 4); ctx.fill();
      text(ctx, '★ SHRINE', px, py + 33, 12, '#ffd54f', 'center', '900');
    }
}

export function drawGame(ctx, state, time) {
  ctx.fillStyle = '#14100d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, state);
  drawTurnOrderStrip(ctx, state);
  for (let y = 0; y < MAP_HEIGHT; y++)
    for (let x = 0; x < MAP_WIDTH; x++)
      drawTerrainTile(ctx, state, x, y, time);
  drawOverlays(ctx, state);
  const sorted = state.units.filter((u) => !u.dead).sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) drawUnit(ctx, state, unit, time);
  drawShrineMarker(ctx, state, time);
  drawFloaters(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomHint(ctx, state);
  drawEndOverlay(ctx, state);
}
