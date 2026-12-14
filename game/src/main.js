// Ashen Banner Tactics — controller: input (mouse + keyboard), turn flow,
// enemy phase sequencing, animation timing and staged screenshot states.

import { COLS, ROWS, CLASSES } from './config.js';
import {
  newBattle, buildQueue, activeUnit, reachable, pathTo, targetsInRange,
  forecast, strike, healUnit, beginTurn, checkEnd, planEnemy, pushLog,
  unitAt, living, burst,
} from './world.js';
import { draw, W, H, TILE, BX, BY } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

let state = newBattle(0, seed);
let ui = freshUi();
let busy = false; // true while an animation / enemy action is playing
let movedFrom = null;
let abilityUsedThisTurn = false;
let dashing = false;

function freshUi() {
  return {
    reach: null, targets: null, focus: null, forecast: null, hint: '',
    buttonDefs: [], buttons: [], showHelp: false, abilityMode: false,
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function banner(text) {
  state.banner = text;
  state.bannerT = 1.6;
}

// ---------------------------------------------------------------- turn flow

function startCampaign() {
  state = newBattle(0, seed);
  ui = freshUi();
  beginBattle();
}

function beginBattle() {
  state.phase = 'move';
  banner(state.map.name.toUpperCase());
  sfx.turn();
  advanceToNextUnit(true);
}

function endBattle(result) {
  state.phase = 'over';
  state.result = result;
  ui = freshUi();
  if (result === 'victory') sfx.victory(); else sfx.defeat();
  setStatus(result === 'victory' ? 'Victory!' : 'Defeat.');
}

function advanceToNextUnit(first = false) {
  const end = checkEnd(state);
  if (end) { endBattle(end); return; }
  // Find the next living unit that has not acted this round.
  while (state.turnIndex < state.queue.length) {
    const u = activeUnit(state);
    if (u && u.alive && !u.acted) break;
    state.turnIndex++;
  }
  if (state.turnIndex >= state.queue.length) {
    state.round++;
    buildQueue(state);
    banner(`ROUND ${state.round}`);
    pushLog(state, `— Round ${state.round} —`);
    sfx.turn();
  }
  const unit = activeUnit(state);
  if (!unit) { advanceToNextUnit(); return; }
  movedFrom = null;
  abilityUsedThisTurn = false;
  dashing = false;
  beginTurn(state, unit);
  if (!unit.alive) { finishTurn(unit); return; }
  state.cursor = { col: unit.col, row: unit.row };
  ui.focus = unit;
  ui.forecast = null;
  ui.abilityMode = false;
  if (unit.team === 'player') {
    state.phase = 'move';
    ui.reach = reachable(state, unit);
    ui.targets = null;
    ui.hint = `${unit.name} (${CLASSES[unit.cls].label}) — click a blue tile to move.`;
    setStatus(`${unit.name}'s turn. Choose a tile to move to.`);
    refreshButtons();
  } else {
    state.phase = 'enemy';
    ui.reach = null;
    ui.targets = null;
    ui.hint = `${unit.name} is on the move…`;
    refreshButtons();
    if (!first || true) runEnemyTurn(unit);
  }
}

function finishTurn(unit) {
  unit.acted = true;
  state.turnIndex++;
  ui.reach = null;
  ui.targets = null;
  ui.forecast = null;
  const end = checkEnd(state);
  if (end) { endBattle(end); return; }
  advanceToNextUnit();
}

async function animateMove(unit, path) {
  if (path.length <= 1) { unit.px = unit.col; unit.py = unit.row; return; }
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.col + (to.col - from.col) * (s / steps);
      unit.py = from.row + (to.row - from.row) * (s / steps) - Math.sin((s / steps) * Math.PI) * 0.14;
      await sleep(16);
    }
  }
  unit.px = unit.col;
  unit.py = unit.row;
}

async function resolveAttack(attacker, defender, ability = false) {
  sfx.swing();
  await sleep(160);
  const report = strike(state, attacker, defender, ability);
  if (!report.hit) sfx.miss();
  else if (report.crit) sfx.crit();
  else sfx.hit();
  if (report.killed) sfx.fall();
  await sleep(430);
  // Counterattack if the defender survived and can reach back.
  const end = checkEnd(state);
  if (!end && defender.alive && attacker.alive) {
    const canCounter = targetsInRange(state, defender, attacker.team).includes(attacker);
    if (canCounter) {
      pushLog(state, `${defender.name} counterattacks!`);
      sfx.swing();
      await sleep(180);
      const counter = strike(state, defender, attacker, false);
      if (!counter.hit) sfx.miss();
      else if (counter.crit) sfx.crit();
      else sfx.hit();
      if (counter.killed) sfx.fall();
      await sleep(430);
    }
  }
}

async function runEnemyTurn(unit) {
  busy = true;
  await sleep(520);
  if (state.phase !== 'enemy') { busy = false; return; }
  const plan = planEnemy(state, unit);
  if (plan && (plan.col !== unit.col || plan.row !== unit.row)) {
    const reach = reachable(state, unit);
    const path = pathTo(reach, unit, plan.col, plan.row);
    unit.col = plan.col;
    unit.row = plan.row;
    await animateMove(unit, path);
  }
  const target = plan?.target && plan.target.alive ? plan.target : null;
  if (target) {
    const useAbility = unit.cooldown === 0 && unit.cls !== 'scout'
      && (unit.cls !== 'warlord' || unit.hp <= unit.maxHp / 2);
    if (useAbility) {
      unit.cooldown = CLASSES[unit.cls].ability.cooldown;
      pushLog(state, `${unit.name} uses ${CLASSES[unit.cls].ability.name}!`);
      sfx.ability();
      await sleep(260);
    }
    ui.focus = target;
    await resolveAttack(unit, target, useAbility);
  } else {
    pushLog(state, `${unit.name} advances.`);
    await sleep(220);
  }
  busy = false;
  finishTurn(unit);
}

// ---------------------------------------------------------------- player actions

async function playerMoveTo(col, row) {
  const unit = activeUnit(state);
  if (!unit || busy) return;
  const reach = ui.reach;
  if (!reach || !reach.has(`${col},${row}`)) return;
  busy = true;
  if (!dashing) movedFrom = { col: unit.col, row: unit.row };
  const path = pathTo(reach, unit, col, row);
  unit.col = col;
  unit.row = row;
  ui.reach = null;
  await animateMove(unit, path);
  busy = false;
  if (dashing) {
    dashing = false;
    finishTurn(unit);
    return;
  }
  enterActPhase(unit);
}

function enterActPhase(unit) {
  state.phase = 'act';
  ui.targets = targetsInRange(state, unit, 'enemy');
  ui.hint = ui.targets.length
    ? 'Click a red-ringed enemy to attack, or choose an action.'
    : 'No enemy in range. Use an ability or wait.';
  refreshButtons();
}

async function playerAttack(target, ability = false) {
  const unit = activeUnit(state);
  if (!unit || busy) return;
  busy = true;
  ui.targets = null;
  ui.forecast = null;
  if (ability) {
    unit.cooldown = CLASSES[unit.cls].ability.cooldown;
    pushLog(state, `${unit.name} uses ${CLASSES[unit.cls].ability.name}!`);
    sfx.ability();
    await sleep(240);
  }
  await resolveAttack(unit, target, ability);
  busy = false;
  finishTurn(unit);
}

async function playerAbility() {
  const unit = activeUnit(state);
  if (!unit || busy || unit.cooldown > 0 || abilityUsedThisTurn) return;
  const cls = CLASSES[unit.cls];
  if (unit.cls === 'knight') {
    unit.guarding = true;
    unit.cooldown = cls.ability.cooldown;
    pushLog(state, `${unit.name} raises Shield Wall (+5 DEF).`);
    sfx.ability();
    burst(state, unit.col, unit.row, '#8cd8ff', 16);
    await sleep(360);
    finishTurn(unit);
    return;
  }
  if (unit.cls === 'scout') {
    unit.cooldown = cls.ability.cooldown;
    abilityUsedThisTurn = true;
    dashing = true;
    state.phase = 'move';
    ui.reach = reachable(state, unit, 4);
    ui.targets = null;
    ui.hint = 'Dash! Click a blue tile to slip away, then the turn ends.';
    sfx.ability();
    refreshButtons();
    return;
  }
  if (unit.cls === 'cleric') {
    const allies = living(state, 'player').filter((u) =>
      Math.abs(u.col - unit.col) + Math.abs(u.row - unit.row) <= 2);
    state.phase = 'ability';
    ui.abilityMode = true;
    ui.targets = allies;
    ui.hint = 'Mend: click an ally to heal 12 HP.';
    refreshButtons();
    return;
  }
  // Archer / mage: an aimed ability attack.
  state.phase = 'ability';
  ui.abilityMode = true;
  ui.targets = targetsInRange(state, unit, 'enemy');
  ui.hint = ui.targets.length
    ? `${cls.ability.name}: click a gold-ringed enemy.`
    : 'No enemy in range for that ability.';
  refreshButtons();
}

async function playerHeal(target) {
  const unit = activeUnit(state);
  if (!unit || busy) return;
  busy = true;
  unit.cooldown = CLASSES[unit.cls].ability.cooldown;
  ui.targets = null;
  sfx.heal();
  healUnit(state, unit, target);
  await sleep(420);
  busy = false;
  finishTurn(unit);
}

function refreshButtons() {
  const unit = activeUnit(state);
  if (state.phase === 'title' || state.phase === 'over' || state.phase === 'enemy' || !unit) {
    ui.buttonDefs = [];
    return;
  }
  const cls = CLASSES[unit.cls];
  const canAttack = targetsInRange(state, unit, 'enemy').length > 0;
  ui.buttonDefs = [
    { id: 'attack', label: '⚔ Attack', disabled: !canAttack || state.phase === 'move' && false, primary: canAttack && state.phase !== 'move' },
    {
      id: 'ability',
      label: `★ ${cls.ability.name}${unit.cooldown > 0 ? ` (${unit.cooldown})` : ''}`,
      disabled: unit.cooldown > 0 || abilityUsedThisTurn,
    },
    { id: 'wait', label: '⏳ Wait (E)' },
    { id: 'undo', label: '↩ Undo move', disabled: !movedFrom || state.phase === 'move' },
  ];
  if (state.phase === 'move') {
    // Attacking without moving is allowed: it ends the move where you stand.
    ui.buttonDefs[0].disabled = !canAttack;
  }
}

// ---------------------------------------------------------------- input

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (W / rect.width);
  const y = (event.clientY - rect.top) * (H / rect.height);
  return { x, y, col: Math.floor((x - BX) / TILE), row: Math.floor((y - BY) / TILE) };
}

function updateHover(col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
  state.cursor = { col, row };
  const hovered = unitAt(state, col, row);
  const unit = activeUnit(state);
  if (hovered) ui.focus = hovered;
  else if (unit) ui.focus = unit;
  ui.forecast = null;
  if (unit && hovered && hovered.team !== unit.team
    && (state.phase === 'act' || state.phase === 'target' || state.phase === 'ability' || state.phase === 'move')) {
    const ability = state.phase === 'ability';
    const f = forecast(state, unit, hovered, ability);
    const counter = targetsInRange(state, hovered, unit.team).includes(unit)
      ? forecast(state, hovered, unit, false).damage : 0;
    ui.forecast = { attacker: unit, defender: hovered, ...f, counter };
  }
}

async function confirmTile(col, row) {
  if (ui.showHelp) { ui.showHelp = false; return; }
  if (busy) return;
  const unit = activeUnit(state);
  if (state.phase === 'move' && unit?.team === 'player') {
    if (ui.reach?.has(`${col},${row}`)) { sfx.select(); await playerMoveTo(col, row); }
    return;
  }
  if ((state.phase === 'act' || state.phase === 'target') && unit?.team === 'player') {
    const target = unitAt(state, col, row);
    if (target && ui.targets?.includes(target)) { await playerAttack(target, false); return; }
    if (target === unit) return;
    return;
  }
  if (state.phase === 'ability' && unit?.team === 'player') {
    const target = unitAt(state, col, row);
    if (target && ui.targets?.includes(target)) {
      if (unit.cls === 'cleric') await playerHeal(target);
      else await playerAttack(target, true);
    }
  }
}

async function pressButton(id) {
  if (busy) return;
  const unit = activeUnit(state);
  if (id === 'start') { sfx.select(); startCampaign(); return; }
  if (id === 'next') {
    sfx.select();
    if (state.result === 'victory' && state.mapIndex < 2) {
      state = newBattle(state.mapIndex + 1, seed + state.mapIndex + 1);
      ui = freshUi();
      beginBattle();
    } else {
      startCampaign();
    }
    return;
  }
  if (!unit || unit.team !== 'player') return;
  if (id === 'attack') {
    if (state.phase === 'move') { movedFrom = { col: unit.col, row: unit.row }; enterActPhase(unit); }
    state.phase = 'target';
    ui.targets = targetsInRange(state, unit, 'enemy');
    ui.hint = 'Choose a red-ringed enemy to attack.';
    sfx.select();
    refreshButtons();
  } else if (id === 'ability') {
    if (state.phase === 'move') { movedFrom = { col: unit.col, row: unit.row }; }
    await playerAbility();
  } else if (id === 'wait') {
    pushLog(state, `${unit.name} waits.`);
    finishTurn(unit);
  } else if (id === 'undo' && movedFrom) {
    unit.col = movedFrom.col;
    unit.row = movedFrom.row;
    unit.px = unit.col;
    unit.py = unit.row;
    movedFrom = null;
    state.phase = 'move';
    ui.reach = reachable(state, unit);
    ui.targets = null;
    ui.hint = `${unit.name} — click a blue tile to move.`;
    sfx.select();
    refreshButtons();
  }
}

canvas.addEventListener('mousemove', (event) => {
  const { col, row } = tileFromEvent(event);
  updateHover(col, row);
});

canvas.addEventListener('click', async (event) => {
  const { x, y, col, row } = tileFromEvent(event);
  const button = ui.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (button && !button.disabled) { await pressButton(button.id); return; }
  if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
    updateHover(col, row);
    await confirmTile(col, row);
  } else if (ui.showHelp) {
    ui.showHelp = false;
  }
});

window.addEventListener('keydown', async (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.showHelp = !ui.showHelp; return; }
  if (key === 'm') { setMuted(!isMuted()); pushLog(state, isMuted() ? 'Sound off.' : 'Sound on.'); return; }
  if (ui.showHelp) { ui.showHelp = false; return; }
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) { event.preventDefault(); startCampaign(); return; }
  if (state.phase === 'over' && (key === 'enter' || key === ' ')) { event.preventDefault(); await pressButton('next'); return; }
  const moves = {
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  };
  if (moves[key]) {
    event.preventDefault();
    const [dc, dr] = moves[key];
    const col = Math.max(0, Math.min(COLS - 1, state.cursor.col + dc));
    const row = Math.max(0, Math.min(ROWS - 1, state.cursor.row + dr));
    updateHover(col, row);
    return;
  }
  if (busy) return;
  if (key === 'enter' || key === ' ') {
    event.preventDefault();
    await confirmTile(state.cursor.col, state.cursor.row);
  } else if (key === 'q') {
    await pressButton('ability');
  } else if (key === 'e') {
    await pressButton('wait');
  } else if (key === 'escape') {
    const unit = activeUnit(state);
    if (unit?.team === 'player' && (state.phase === 'target' || state.phase === 'ability')) {
      ui.abilityMode = false;
      enterActPhase(unit);
    }
  } else if (key === 'tab') {
    event.preventDefault();
    if (ui.targets?.length) {
      const idx = ui.targets.findIndex((u) => u.col === state.cursor.col && u.row === state.cursor.row);
      const next = ui.targets[(idx + 1) % ui.targets.length];
      updateHover(next.col, next.row);
    }
  } else if (key === 'r' && state.phase !== 'title') {
    startCampaign();
  }
});

// ---------------------------------------------------------------- staged screenshots
// ?shot=start|select|battle|victory renders a deterministic mid-game state so
// screenshots/ always shows the real game (same idea as the kit starter).

function stageShot(name) {
  state = newBattle(0, seed);
  ui = freshUi();
  const byName = (n) => state.units.find((u) => u.name === n);
  if (name === 'start') {
    state.phase = 'title';
    return;
  }
  if (name === 'board') {
    // Opening position: Fenn the scout acts first, move tiles lit.
    const fenn = byName('Fenn');
    state.turnIndex = state.queue.indexOf(fenn.id);
    state.phase = 'move';
    ui.reach = reachable(state, fenn);
    ui.focus = fenn;
    ui.hint = 'Fenn (Scout) — click a blue tile to move.';
    state.cursor = { col: fenn.col, row: fenn.row };
    refreshButtons();
    return;
  }
  // A believable mid-battle: Wardens have crossed toward the bridge, blows traded.
  const place = (n, c, r, hp) => {
    const u = byName(n);
    u.col = c; u.row = r; u.px = c; u.py = r;
    if (hp !== undefined) u.hp = hp;
    return u;
  };
  place('Bram', 5, 3, 27);
  place('Wren', 3, 2, 24);
  place('Sable', 3, 5, 19);
  place('Odile', 4, 5, 25);
  place('Fenn', 6, 4, 21);
  place('Ghor', 7, 3, 24);
  place('Vex', 9, 2, 23);
  place('Mire', 8, 5, 17);
  place('Doss', 8, 4, 31);
  place('Rusk', 7, 1, 25);
  state.round = 3;
  state.kills = 1;
  const ilsa = byName('Ilsa');
  ilsa.alive = false; ilsa.hp = 0;
  pushLog(state, 'Fenn hits Mire for 8.');
  pushLog(state, 'Ghor hits Bram for 5.');
  pushLog(state, 'Sable hits Doss for 9 (critical!).');
  buildQueue(state);

  if (name === 'select') {
    // Wren the archer is active, move tiles lit, cursor on her hill.
    const wren = byName('Wren');
    state.turnIndex = state.queue.indexOf(wren.id);
    state.phase = 'move';
    ui.reach = reachable(state, wren);
    ui.focus = wren;
    ui.hint = 'Wren (Archer) — click a blue tile to move.';
    state.cursor = { col: 3, row: 2 };
    refreshButtons();
    return;
  }
  if (name === 'battle') {
    // Bram has moved up and is choosing a target: red rings + forecast shown.
    const bram = byName('Bram');
    place('Bram', 6, 3, 27);
    state.turnIndex = state.queue.indexOf(bram.id);
    state.phase = 'target';
    ui.targets = targetsInRange(state, bram, 'enemy');
    ui.focus = bram;
    ui.hint = 'Choose a red-ringed enemy to attack.';
    const ghor = byName('Ghor');
    state.cursor = { col: ghor.col, row: ghor.row };
    const f = forecast(state, bram, ghor, false);
    ui.forecast = {
      attacker: bram, defender: ghor, ...f,
      counter: forecast(state, ghor, bram, false).damage,
    };
    burst(state, 7, 3, '#ffd166', 10);
    state.floaters.push({ col: 7, row: 3, text: '-9', color: '#ff8a7a', t: 0.25 });
    refreshButtons();
    return;
  }
  if (name === 'victory') {
    for (const u of living(state, 'enemy')) { u.alive = false; u.hp = 0; }
    state.kills = 6;
    state.phase = 'over';
    state.result = 'victory';
    pushLog(state, 'The Cinder Host is broken. Ford of Cinders is yours.');
    return;
  }
  state.phase = 'title';
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// ---------------------------------------------------------------- main loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  state.shake *= Math.pow(0.001, dt);
  if (state.shake < 0.05) state.shake = 0;
  if (state.bannerT > 0) state.bannerT -= dt;
  for (const u of state.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3.2);
    u.lungeX *= Math.pow(0.0001, dt);
    u.lungeY *= Math.pow(0.0001, dt);
  }
  state.floaters = state.floaters.filter((f) => (f.t += dt) < 1.15);
  state.particles = state.particles.filter((p) => {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 3.4 * dt;
    return p.t < p.life;
  });
  draw(ctx, state, ui, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
setStatus('Ashen Banner Tactics. Press Enter or click Begin the Campaign.');
