// Ashen Banner Tactics — all drawing. One 1280x720 canvas: board on the left,
// turn-order queue, unit card, forecast, buttons and battle log on the right.

import { COLS, ROWS, CLASSES, HELP_LINES } from './config.js';
import { activeUnit, terrainAt, unitAt, forecast, rangeOf } from './world.js';

export const W = 1280;
export const H = 720;
export const TILE = 70;
export const BX = 30;
export const BY = 96;
export const PANEL_X = 830;

const tileX = (c) => BX + c * TILE;
const tileY = (r) => BY + r * TILE;

// Small deterministic hash so terrain decoration never flickers between frames.
function hash(c, r, salt = 0) {
  let n = (c * 374761393 + r * 668265263 + salt * 2246822519) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawTerrain(ctx, state, time) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = state.map.terrain[r][c];
      const x = tileX(c), y = tileY(r);
      const checker = (c + r) % 2 === 0;
      let base = checker ? '#7fae56' : '#74a34e';
      if (ch === 'r') base = '#2e6da8';
      if (ch === 'b') base = '#9a7a52';
      if (ch === 'F') base = '#8d8fa3';
      if (ch === 'e') base = '#4a3436';
      if (ch === 'h') base = checker ? '#93a95c' : '#879e54';
      if (ch === 'f') base = checker ? '#5d9147' : '#558542';
      ctx.fillStyle = base;
      ctx.fillRect(x, y, TILE, TILE);

      if (ch === '.' || ch === 'h' || ch === 'f') {
        ctx.strokeStyle = 'rgba(46,84,32,0.5)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) {
          const gx = x + 8 + hash(c, r, i) * (TILE - 16);
          const gy = y + 14 + hash(c, r, i + 9) * (TILE - 22);
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 2.5, gy - 6);
          ctx.moveTo(gx + 3, gy);
          ctx.lineTo(gx + 5, gy - 7);
          ctx.stroke();
        }
      }
      if (ch === 'f') {
        for (let i = 0; i < 3; i++) {
          const tx = x + 16 + hash(c, r, i + 20) * (TILE - 32);
          const ty = y + 30 + hash(c, r, i + 30) * 26;
          ctx.fillStyle = '#5a3d24';
          ctx.fillRect(tx - 2.5, ty, 5, 12);
          ctx.fillStyle = i % 2 ? '#2f6b35' : '#357a3c';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 30);
          ctx.lineTo(tx - 14, ty + 2);
          ctx.lineTo(tx + 14, ty + 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 30);
          ctx.lineTo(tx - 7, ty - 12);
          ctx.lineTo(tx + 2, ty - 12);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (ch === 'h') {
        ctx.fillStyle = '#a8a06a';
        ctx.beginPath();
        ctx.moveTo(x + 8, y + TILE - 10);
        ctx.lineTo(x + TILE / 2, y + 14);
        ctx.lineTo(x + TILE - 8, y + TILE - 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c9c08a';
        ctx.beginPath();
        ctx.moveTo(x + TILE / 2, y + 14);
        ctx.lineTo(x + TILE / 2 - 11, y + 32);
        ctx.lineTo(x + TILE / 2 + 11, y + 32);
        ctx.closePath();
        ctx.fill();
      }
      if (ch === 'r') {
        ctx.strokeStyle = 'rgba(190,230,255,0.65)';
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 3; i++) {
          const wy = y + 14 + i * 20;
          const off = Math.sin(time * 1.6 + c * 1.3 + i * 2.1) * 5;
          ctx.beginPath();
          ctx.moveTo(x + 8 + off, wy);
          ctx.quadraticCurveTo(x + TILE / 2 + off, wy - 6, x + TILE - 8 + off, wy);
          ctx.stroke();
        }
      }
      if (ch === 'b') {
        ctx.fillStyle = '#b08a5c';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 4, y + 6 + i * 16, TILE - 8, 11);
        ctx.fillStyle = '#7c5a36';
        ctx.fillRect(x + 2, y + 2, 6, TILE - 4);
        ctx.fillRect(x + TILE - 8, y + 2, 6, TILE - 4);
      }
      if (ch === 'F') {
        ctx.fillStyle = '#75788f';
        ctx.fillRect(x + 6, y + 16, TILE - 12, TILE - 22);
        ctx.fillStyle = '#9aa0b8';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 6 + i * 16, y + 6, 11, 14);
        ctx.fillStyle = '#3c3f52';
        rr(ctx, x + TILE / 2 - 8, y + TILE - 30, 16, 24, 7);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + 30, 4.5, 0, 6.283);
        ctx.fill();
      }
      if (ch === 'e') {
        ctx.strokeStyle = '#ff7a3c';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#ff7a3c';
        ctx.shadowBlur = 7 + Math.sin(time * 3 + c) * 3;
        ctx.beginPath();
        ctx.moveTo(x + 10, y + TILE - 12);
        ctx.lineTo(x + 26, y + 38);
        ctx.lineTo(x + 38, y + 46);
        ctx.lineTo(x + 54, y + 16);
        ctx.moveTo(x + 26, y + 38);
        ctx.lineTo(x + 14, y + 20);
        ctx.moveTo(x + 38, y + 46);
        ctx.lineTo(x + 58, y + 54);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.strokeStyle = 'rgba(20,32,18,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawHighlights(ctx, state, ui, time) {
  const pulse = 0.5 + Math.sin(time * 4) * 0.16;
  if (ui.reach) {
    for (const k of ui.reach.keys()) {
      const [c, r] = k.split(',').map(Number);
      ctx.fillStyle = `rgba(66,150,255,${pulse * 0.55})`;
      ctx.fillRect(tileX(c) + 3, tileY(r) + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = 'rgba(170,215,255,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tileX(c) + 3.5, tileY(r) + 3.5, TILE - 7, TILE - 7);
    }
  }
  if (ui.targets) {
    for (const u of ui.targets) {
      const x = tileX(u.col), y = tileY(u.row);
      ctx.strokeStyle = ui.abilityMode ? '#ffd166' : '#ff5147';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(x + TILE / 2, y + TILE / 2, TILE / 2 - 5 + Math.sin(time * 5) * 2, 0, 6.283);
      ctx.stroke();
      // Corner brackets make the target readable even at a glance.
      ctx.lineWidth = 4;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const cx = x + 4 + dx * (TILE - 8), cy = y + 4 + dy * (TILE - 8);
        ctx.beginPath();
        ctx.moveTo(cx + (dx ? -13 : 13), cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + (dy ? -13 : 13));
        ctx.stroke();
      }
    }
  }
  // Cursor
  const cx = tileX(state.cursor.col), cy = tileY(state.cursor.row);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const px = cx + 2 + dx * (TILE - 4), py = cy + 2 + dy * (TILE - 4);
    ctx.beginPath();
    ctx.moveTo(px + (dx ? -15 : 15), py);
    ctx.lineTo(px, py);
    ctx.lineTo(px, py + (dy ? -15 : 15));
    ctx.stroke();
  }
}

function drawUnit(ctx, state, unit, time, isActive) {
  const cls = CLASSES[unit.cls];
  const cx = BX + (unit.px + unit.lungeX) * TILE + TILE / 2;
  const bob = Math.sin(time * 2.4 + unit.bob) * 1.8;
  const cy = BY + (unit.py + unit.lungeY) * TILE + TILE / 2 + bob;
  const teamColor = unit.team === 'player' ? '#57b6ff' : '#ff5147';

  // Shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, 20, 6.5, 0, 0, 6.283);
  ctx.fill();
  ctx.strokeStyle = teamColor;
  ctx.lineWidth = isActive ? 4 : 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 23, 21, 7.5, 0, 0, 6.283);
  ctx.stroke();
  if (isActive) {
    ctx.strokeStyle = `rgba(255,209,102,${0.65 + Math.sin(time * 5) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 27 + Math.sin(time * 5) * 2, 0, 6.283);
    ctx.stroke();
    // Bouncing marker over the active unit
    const my = cy - 46 + Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 8, my);
    ctx.lineTo(cx + 8, my);
    ctx.lineTo(cx, my + 11);
    ctx.closePath();
    ctx.fill();
  }

  const flash = unit.flash > 0;
  const body = flash ? '#ffffff' : cls.color;
  // Cloak / body
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 23);
  ctx.quadraticCurveTo(cx - 13, cy - 6, cx - 7, cy - 12);
  ctx.lineTo(cx + 7, cy - 12);
  ctx.quadraticCurveTo(cx + 13, cy - 6, cx + 15, cy + 23);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? '#ffe9e9' : cls.accent;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy + 23);
  ctx.lineTo(cx, cy - 8);
  ctx.lineTo(cx + 6, cy + 23);
  ctx.closePath();
  ctx.fill();
  // Belt
  ctx.fillStyle = 'rgba(30,20,10,0.75)';
  ctx.fillRect(cx - 11, cy + 8, 22, 4);
  // Head
  ctx.fillStyle = flash ? '#fff' : '#f2c79b';
  ctx.beginPath();
  ctx.arc(cx, cy - 19, 9.5, 0, 6.283);
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#26221e';
  ctx.fillRect(cx - 4.5, cy - 20, 2.4, 2.8);
  ctx.fillRect(cx + 2.2, cy - 20, 2.4, 2.8);

  // Class headgear + weapon
  ctx.strokeStyle = flash ? '#fff' : '#d9dee8';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (unit.cls === 'knight' || unit.cls === 'warlord') {
    ctx.fillStyle = flash ? '#fff' : (unit.cls === 'warlord' ? '#4a2c2c' : '#aebdd2');
    ctx.beginPath();
    ctx.arc(cx, cy - 21, 10.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - 10.5, cy - 21, 21, 3.4);
    if (unit.cls === 'warlord') {
      ctx.strokeStyle = '#e8dcc8';
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 27); ctx.quadraticCurveTo(cx - 17, cy - 34, cx - 15, cy - 41);
      ctx.moveTo(cx + 9, cy - 27); ctx.quadraticCurveTo(cx + 17, cy - 34, cx + 15, cy - 41);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#3f7fbf';
      ctx.fillRect(cx - 2, cy - 36, 4, 9);
    }
    // Sword + shield
    ctx.strokeStyle = '#e8eef7';
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 4); ctx.lineTo(cx + 24, cy - 16); ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : cls.color;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 4); ctx.lineTo(cx - 9, cy - 7); ctx.lineTo(cx - 9, cy + 10);
    ctx.quadraticCurveTo(cx - 14.5, cy + 17, cx - 20, cy + 10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 1.8; ctx.stroke();
  } else if (unit.cls === 'archer') {
    ctx.fillStyle = flash ? '#fff' : '#2f6b35';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 16, cy - 2, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f3ead2'; ctx.lineWidth = 1.4;
    const bx = cx + 16 + Math.cos(1.25) * 15, by = cy - 2 + Math.sin(1.25) * 15;
    const tx = cx + 16 + Math.cos(-1.25) * 15, ty = cy - 2 + Math.sin(-1.25) * 15;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = flash ? '#fff' : cls.color;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 22); ctx.lineTo(cx + 3, cy - 44); ctx.lineTo(cx + 11, cy - 22);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 13, cy - 24, 26, 4);
    ctx.strokeStyle = '#7c5a36'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 15, cy + 18); ctx.lineTo(cx + 18, cy - 22); ctx.stroke();
    ctx.fillStyle = unit.cls === 'mage' ? '#ff9d3c' : '#ff6bb0';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(cx + 18, cy - 26, 5, 0, 6.283); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (unit.cls === 'cleric') {
    ctx.fillStyle = flash ? '#fff' : '#fff3cf';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e0a83c';
    ctx.fillRect(cx - 1.6, cy - 34, 3.2, 9);
    ctx.fillRect(cx - 4.5, cy - 31.5, 9, 3.2);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 10); ctx.lineTo(cx + 20, cy - 12); ctx.stroke();
    ctx.fillStyle = '#d9dee8';
    ctx.beginPath(); ctx.arc(cx + 21, cy - 15, 5.5, 0, 6.283); ctx.fill();
  } else if (unit.cls === 'scout' || unit.cls === 'stalker') {
    ctx.fillStyle = flash ? '#fff' : cls.color;
    ctx.beginPath(); ctx.arc(cx, cy - 19, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillRect(cx - 11, cy - 20, 22, 4);
    ctx.strokeStyle = '#e8eef7'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx + 12, cy + 6); ctx.lineTo(cx + 22, cy - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 12, cy + 6); ctx.lineTo(cx - 20, cy - 4); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = flash ? '#fff' : '#5c3a2e';
    ctx.fillRect(cx - 11, cy - 29, 22, 6);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 14); ctx.lineTo(cx + 21, cy - 18); ctx.stroke();
    ctx.fillStyle = '#c7cedb';
    ctx.beginPath();
    ctx.moveTo(cx + 21, cy - 24); ctx.quadraticCurveTo(cx + 34, cy - 14, cx + 22, cy - 4);
    ctx.closePath(); ctx.fill();
  }

  if (unit.guarding) {
    ctx.strokeStyle = 'rgba(140,220,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy - 2, 24, 0, 6.283); ctx.stroke();
  }

  // Class glyph badge
  ctx.fillStyle = 'rgba(16,20,28,0.88)';
  ctx.beginPath(); ctx.arc(cx - 19, cy - 26, 9, 0, 6.283); ctx.fill();
  ctx.strokeStyle = teamColor; ctx.lineWidth = 1.8; ctx.stroke();
  text(ctx, cls.glyph, cx - 19, cy - 25.5, 11, '#fff', 'center', 800);

  // HP bar + number
  const bw = 46, bx = cx - bw / 2, by = cy + 29;
  ctx.fillStyle = 'rgba(10,14,10,0.78)';
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 10, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57d95e' : frac > 0.25 ? '#ffb84d' : '#ff5147';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 7, 3); ctx.fill(); }
  text(ctx, `${unit.hp}`, cx, by + 3.6, 9.5, '#fff', 'center', 800);

  if (unit.acted && state.phase !== 'over') {
    ctx.fillStyle = 'rgba(10,16,24,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy - 2, 25, 0, 6.283); ctx.fill();
    text(ctx, '✓', cx + 17, cy - 24, 15, '#b9c6d6', 'center', 800);
  }
}

function drawPanel(ctx, state, ui, time) {
  const x = PANEL_X, w = W - PANEL_X - 24;
  ctx.fillStyle = 'rgba(18,24,36,0.92)';
  rr(ctx, x, 84, w, 584, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 1.6;
  rr(ctx, x, 84, w, 584, 14); ctx.stroke();

  // Turn order queue
  text(ctx, `TURN ORDER · ROUND ${state.round}`, x + 16, 106, 14, '#ffd166', 'left', 800);
  const active = activeUnit(state);
  let qx = x + 16, qy = 124;
  state.queue.forEach((id, i) => {
    const u = state.units.find((v) => v.id === id);
    if (!u) return;
    if (qx > x + w - 52) { qx = x + 16; qy += 44; }
    const isActive = active && u.id === active.id;
    ctx.fillStyle = !u.alive ? 'rgba(70,76,90,0.5)' : isActive ? '#ffd166' : u.team === 'player' ? '#24507e' : '#7e2a24';
    rr(ctx, qx, qy, 40, 36, 8); ctx.fill();
    if (isActive) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; rr(ctx, qx, qy, 40, 36, 8); ctx.stroke(); }
    text(ctx, CLASSES[u.cls].glyph, qx + 20, qy + 13, 15, isActive ? '#231a05' : '#fff', 'center', 800);
    text(ctx, u.alive ? `${u.hp}` : '✕', qx + 20, qy + 28, 10.5, isActive ? '#231a05' : '#dbe7f5', 'center', 700);
    if (u.acted && u.alive && !isActive) {
      ctx.fillStyle = 'rgba(10,14,20,0.55)';
      rr(ctx, qx, qy, 40, 36, 8); ctx.fill();
    }
    qx += 46;
  });
  let y = qy + 52;

  // Selected / active unit card
  const focus = ui.focus ?? active;
  if (focus) {
    const cls = CLASSES[focus.cls];
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    rr(ctx, x + 14, y, w - 28, 118, 10); ctx.fill();
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(x + 42, y + 34, 19, 0, 6.283); ctx.fill();
    text(ctx, cls.glyph, x + 42, y + 35, 19, '#fff', 'center', 800);
    text(ctx, `${focus.name} · ${cls.label}`, x + 70, y + 24, 18, '#fff', 'left', 800);
    text(ctx, focus.team === 'player' ? 'Ember Warden (you)' : 'Cinder Host (enemy)', x + 70, y + 45, 12.5,
      focus.team === 'player' ? '#8fd0ff' : '#ff9d8a', 'left', 700);
    const [lo, hi] = rangeOf(state, focus);
    const stats = [
      ['HP', `${focus.hp}/${focus.maxHp}`], ['ATK', focus.atk], ['DEF', focus.def],
      ['MOVE', focus.move], ['RANGE', lo === hi ? `${lo}` : `${lo}–${hi}`], ['SPD', focus.spd],
    ];
    stats.forEach(([label, value], i) => {
      const sx = x + 26 + (i % 3) * 128, sy = y + 72 + Math.floor(i / 3) * 24;
      text(ctx, label, sx, sy, 11, '#93a7c2', 'left', 800);
      text(ctx, `${value}`, sx + 52, sy, 15, '#fff', 'left', 800);
    });
    y += 128;
    // Ability line
    const ready = focus.cooldown === 0;
    text(ctx, `★ ${cls.ability.name} — ${cls.ability.desc}${ready ? '' : ` (ready in ${focus.cooldown})`}`,
      x + 16, y + 8, 13.5, ready ? '#ffd166' : '#8b98ad', 'left', 700);
    y += 26;
  }

  // Forecast / hint
  if (ui.forecast) {
    const f = ui.forecast;
    ctx.fillStyle = 'rgba(255,81,71,0.14)';
    rr(ctx, x + 14, y, w - 28, 52, 10); ctx.fill();
    text(ctx, `${f.attacker.name} → ${f.defender.name}`, x + 28, y + 16, 15, '#fff', 'left', 800);
    text(ctx, `Damage ${f.damage} · Hit ${f.hit}% · Crit ${f.crit}%${f.counter ? ` · Counter ${f.counter}` : ''}`,
      x + 28, y + 37, 13.5, '#ffd9d2', 'left', 700);
    y += 60;
  } else if (ui.hint) {
    text(ctx, ui.hint, x + 16, y + 14, 13.5, '#c8d6ea', 'left', 600);
    y += 32;
  }

  // Action buttons (rects recorded for mouse handling)
  ui.buttons = [];
  const btns = ui.buttonDefs ?? [];
  btns.forEach((b, i) => {
    const bw = (w - 40) / 2;
    const bx = x + 14 + (i % 2) * (bw + 12);
    const by = y + Math.floor(i / 2) * 48;
    ctx.fillStyle = b.disabled ? 'rgba(80,90,110,0.45)' : b.primary ? '#c98a2d' : '#2c4a73';
    rr(ctx, bx, by, bw, 40, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2;
    rr(ctx, bx, by, bw, 40, 9); ctx.stroke();
    text(ctx, b.label, bx + bw / 2, by + 20, 15, b.disabled ? '#93a0b5' : '#fff', 'center', 800);
    ui.buttons.push({ ...b, x: bx, y: by, w: bw, h: 40 });
  });
  if (btns.length) y += Math.ceil(btns.length / 2) * 48 + 8;

  // Battle log (latest lines)
  text(ctx, 'BATTLE LOG', x + 16, y + 6, 12, '#93a7c2', 'left', 800);
  const lines = state.log.slice(-6);
  lines.forEach((line, i) => {
    const shown = line.length > 52 ? `${line.slice(0, 51)}…` : line;
    text(ctx, shown, x + 16, y + 26 + i * 19, 12.5, i === lines.length - 1 ? '#eef4ff' : '#a9bcd6', 'left', 600);
  });
}

function drawOverlay(ctx, state, ui, time) {
  if (ui.showHelp) {
    ctx.fillStyle = 'rgba(8,12,20,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#16202f';
    rr(ctx, 290, 130, 700, 440, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    rr(ctx, 290, 130, 700, 440, 18); ctx.stroke();
    text(ctx, 'HOW TO PLAY', 640, 176, 30, '#ffd166', 'center', 800);
    HELP_LINES.forEach((line, i) => text(ctx, line, 640, 232 + i * 38, 17, '#e8f0fb', 'center', 600));
    text(ctx, 'Press H or click anywhere to close', 640, 530, 14, '#93a7c2', 'center', 600);
    return;
  }
  if (state.phase === 'title') {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(10,14,26,0.55)');
    grad.addColorStop(1, 'rgba(10,14,26,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Ember motes
    for (let i = 0; i < 46; i++) {
      const ex = (hash(i, 7) * W + time * (8 + hash(i, 8) * 16)) % W;
      const ey = H - ((hash(i, 9) * H + time * (14 + hash(i, 10) * 26)) % H);
      ctx.fillStyle = `rgba(255,${140 + Math.floor(hash(i, 11) * 80)},60,${0.35 + hash(i, 12) * 0.5})`;
      ctx.beginPath(); ctx.arc(ex, ey, 1.6 + hash(i, 13) * 2.6, 0, 6.283); ctx.fill();
    }
    text(ctx, 'ASHEN BANNER', 640, 196, 76, '#ffd166', 'center', 900);
    text(ctx, 'T A C T I C S', 640, 256, 34, '#fff', 'center', 800);
    text(ctx, 'Five Ember Wardens. Three battlefields. One banner of ash to topple.', 640, 312, 19, '#dbe7f5', 'center', 600);
    text(ctx, 'Move on the blue tiles · strike the red-ringed foe · mind the turn order', 640, 344, 16, '#a9bcd6', 'center', 600);
    const bw = 300, bx = 640 - bw / 2, by = 396;
    ctx.fillStyle = '#c98a2d';
    rr(ctx, bx, by, bw, 58, 12); ctx.fill();
    ctx.strokeStyle = '#ffe1a3'; ctx.lineWidth = 2;
    rr(ctx, bx, by, bw, 58, 12); ctx.stroke();
    text(ctx, '▶  BEGIN THE CAMPAIGN', 640, by + 29, 20, '#fff', 'center', 800);
    ui.buttons = [{ id: 'start', x: bx, y: by, w: bw, h: 58 }];
    text(ctx, 'Mouse or keyboard · H for help · M to mute', 640, 496, 15, '#93a7c2', 'center', 600);
    return;
  }
  if (state.phase === 'over') {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    const victory = state.result === 'victory';
    const campaignDone = victory && state.mapIndex >= 2;
    text(ctx, campaignDone ? 'THE BANNER FALLS' : victory ? 'VICTORY' : 'DEFEAT', 640, 240, 64,
      victory ? '#ffd166' : '#ff8a7a', 'center', 900);
    text(ctx, campaignDone
      ? 'Kaiz is beaten and the ash settles. The Wardens march home.'
      : victory ? `${state.map.name} is yours.` : 'The Wardens have fallen. The ash keeps the field.',
    640, 300, 19, '#e8f0fb', 'center', 600);
    text(ctx, `Rounds ${state.round} · Enemies defeated ${state.kills} · Wardens lost ${state.losses}`,
      640, 342, 17, '#a9bcd6', 'center', 700);
    const label = campaignDone ? 'PLAY AGAIN' : victory ? 'NEXT BATTLE ▶' : 'TRY AGAIN';
    const bw = 300, bx = 640 - bw / 2, by = 392;
    ctx.fillStyle = '#c98a2d';
    rr(ctx, bx, by, bw, 58, 12); ctx.fill();
    ctx.strokeStyle = '#ffe1a3'; ctx.lineWidth = 2;
    rr(ctx, bx, by, bw, 58, 12); ctx.stroke();
    text(ctx, label, 640, by + 29, 20, '#fff', 'center', 800);
    ui.buttons = [{ id: 'next', x: bx, y: by, w: bw, h: 58 }];
  }
}

export function draw(ctx, state, ui, time) {
  // Backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1b2740');
  grad.addColorStop(0.55, '#141d30');
  grad.addColorStop(1, '#0d1322');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Top bar
  text(ctx, 'ASHEN BANNER TACTICS', 30, 34, 25, '#ffd166', 'left', 900);
  text(ctx, `${state.map.name} — ${state.map.objective}`, 30, 64, 15.5, '#c8d6ea', 'left', 600);
  const foesLeft = state.units.filter((u) => u.alive && u.team === 'enemy').length;
  const alliesLeft = state.units.filter((u) => u.alive && u.team === 'player').length;
  text(ctx, `Wardens ${alliesLeft}/5   ·   Cinder Host ${foesLeft}   ·   Round ${state.round}`,
    PANEL_X, 34, 17, '#fff', 'left', 800);
  const active = activeUnit(state);
  if (active && state.phase !== 'title' && state.phase !== 'over') {
    text(ctx, active.team === 'player' ? `▶ ${active.name}'s turn` : `▶ ${active.name} (enemy) is moving…`,
      PANEL_X, 64, 15.5, active.team === 'player' ? '#8fd0ff' : '#ff9d8a', 'left', 700);
  }

  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  // Board frame
  ctx.fillStyle = '#0a0f1a';
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.lineWidth = 2;
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 12); ctx.stroke();
  drawTerrain(ctx, state, time);
  drawHighlights(ctx, state, ui, time);
  // Units sorted by row so lower ones overlap upper ones naturally.
  const sorted = state.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, state, u, time, active && u.id === active.id && state.phase !== 'title');
  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(BX + p.x * TILE, BY + p.y * TILE, p.size, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating combat text
  for (const f of state.floaters) {
    const fx = BX + (f.col + 0.5) * TILE;
    const fy = BY + f.row * TILE - 6 - f.t * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,12,18,0.85)';
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Terrain readout under the board
  const hoverUnit = unitAt(state, state.cursor.col, state.cursor.row);
  const terr = terrainAt(state, state.cursor.col, state.cursor.row);
  const terrBits = [terr.name];
  if (terr.def) terrBits.push(`+${terr.def} DEF`);
  if (terr.avoid) terrBits.push(`+${terr.avoid} avoid`);
  if (terr.heals) terrBits.push(`heals ${terr.heals}/turn`);
  if (terr.burns) terrBits.push(`burns ${terr.burns}/turn`);
  if (!terr.passable) terrBits.push('impassable');
  text(ctx, hoverUnit
    ? `${hoverUnit.name} · ${CLASSES[hoverUnit.cls].label} · HP ${hoverUnit.hp}/${hoverUnit.maxHp} — ${terrBits.join(' · ')}`
    : terrBits.join(' · '), 30, 692, 15, '#c8d6ea', 'left', 600);
  text(ctx, 'Click / Enter: confirm · Q ability · E wait · H help · M mute', 800, 692, 13.5, '#7e90ad', 'right', 600);

  drawPanel(ctx, state, ui, time);

  // Phase banner (round / enemy phase)
  if (state.banner && state.bannerT > 0) {
    const a = Math.min(1, state.bannerT / 0.35, (1.6 - state.bannerT) / 0.35 + 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = 'rgba(10,14,24,0.78)';
    ctx.fillRect(BX - 8, BY + ROWS * TILE / 2 - 44, COLS * TILE + 16, 88);
    text(ctx, state.banner, BX + COLS * TILE / 2, BY + ROWS * TILE / 2, 40, '#ffd166', 'center', 900);
    ctx.globalAlpha = 1;
  }

  drawOverlay(ctx, state, ui, time);
}
