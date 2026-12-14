// Ashen Banner Tactics — battle state and rules. Pure logic, no drawing:
// movement (Dijkstra over terrain costs), combat maths, abilities and enemy AI.

import { COLS, ROWS, TERRAIN, CLASSES, ROSTER, MAPS } from './config.js';

let nextId = 1;

export function makeUnit(name, cls, team, col, row, scale = 0) {
  const base = CLASSES[cls];
  // Campaign growth: Wardens level up between maps; the Host grows slower.
  const bonusHp = team === 'enemy' ? scale * 2 : scale * 4;
  return {
    id: nextId++, name, cls, team, col, row,
    maxHp: base.hp + bonusHp, hp: base.hp + bonusHp,
    atk: base.atk + (team === 'player' ? scale : 0),
    def: base.def, move: base.move, range: [...base.range], spd: base.spd,
    cooldown: 0, guarding: false, acted: false, alive: true,
    // Render-only fields (animated position, flashes) live here for convenience.
    px: col, py: row, flash: 0, lungeX: 0, lungeY: 0, bob: Math.random() * 6.28,
  };
}

export function newBattle(mapIndex, seed = 1) {
  const map = MAPS[mapIndex];
  const units = [];
  ROSTER.forEach((r, i) => {
    const [c, row] = map.player[i];
    units.push(makeUnit(r.name, r.cls, 'player', c, row, mapIndex));
  });
  for (const e of map.enemy) units.push(makeUnit(e.name, e.cls, 'enemy', e.at[0], e.at[1], mapIndex));
  const state = {
    mapIndex, map, units, round: 1, queue: [], turnIndex: 0,
    phase: 'title', // title | move | act | target | ability | enemy | over
    selected: null, cursor: { col: map.player[0][0], row: map.player[0][1] },
    log: [], result: null, kills: 0, losses: 0, rngState: seed >>> 0 || 1,
    shake: 0, floaters: [], particles: [], banner: null, bannerT: 0,
  };
  buildQueue(state);
  pushLog(state, `${map.name} — ${map.objective}.`);
  return state;
}

// Deterministic RNG (mulberry32) so staged screenshots and replays agree.
export function rand(state) {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export const inBounds = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
export const terrainAt = (state, c, r) => TERRAIN[state.map.terrain[r][c]] ?? TERRAIN['.'];
export const unitAt = (state, c, r) => state.units.find((u) => u.alive && u.col === c && u.row === r) ?? null;
export const dist = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
export const living = (state, team) => state.units.filter((u) => u.alive && u.team === team);

// Initiative: speed descending, player wins ties, then roster order.
export function buildQueue(state) {
  state.queue = state.units
    .filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1))
    .map((u) => u.id);
  state.turnIndex = 0;
  for (const u of state.units) u.acted = false;
}

export const activeUnit = (state) => state.units.find((u) => u.id === state.queue[state.turnIndex]) ?? null;

// Dijkstra from the unit's tile: returns Map "c,r" -> {cost, prev} for every
// tile it can stop on (allies may be passed through, enemies block, and no
// unit may end its move on an occupied tile).
export function reachable(state, unit, budget = unit.move) {
  const key = (c, r) => `${c},${r}`;
  const best = new Map([[key(unit.col, unit.row), { cost: 0, prev: null }]]);
  const frontier = [{ c: unit.col, r: unit.row, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.c, cur.r)).cost) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = cur.c + dc, r = cur.r + dr;
      if (!inBounds(c, r)) continue;
      const terr = terrainAt(state, c, r);
      if (!terr.passable) continue;
      const occ = unitAt(state, c, r);
      if (occ && occ.team !== unit.team) continue;
      const cost = cur.cost + terr.cost;
      if (cost > budget) continue;
      const k = key(c, r);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { cost, prev: key(cur.c, cur.r) });
        frontier.push({ c, r, cost });
      }
    }
  }
  const stops = new Map();
  for (const [k, v] of best) {
    const [c, r] = k.split(',').map(Number);
    const occ = unitAt(state, c, r);
    if (!occ || occ === unit) stops.set(k, v);
  }
  return stops;
}

export function pathTo(reach, unit, col, row) {
  const path = [];
  let k = `${col},${row}`;
  if (!reach.has(k)) return path;
  while (k) {
    const [c, r] = k.split(',').map(Number);
    path.unshift({ col: c, row: r });
    k = reach.get(k).prev;
  }
  return path;
}

// Effective attack range: archers on a hill reach one tile further.
export function rangeOf(state, unit) {
  const [lo, hi] = unit.range;
  const bonus = unit.cls === 'archer' && terrainAt(state, unit.col, unit.row).highGround ? 1 : 0;
  return [lo, hi + bonus];
}

export const inRange = (state, unit, target) => {
  const [lo, hi] = rangeOf(state, unit);
  const d = dist(unit, target);
  return d >= lo && d <= hi;
};

export function targetsInRange(state, unit, team) {
  return state.units.filter((u) => u.alive && u.team === team && inRange(state, unit, u));
}

// Tiles a unit could attack after moving (for the red threat preview).
export function threatTiles(state, unit) {
  const reach = reachable(state, unit);
  const [lo, hi] = unit.range;
  const tiles = new Set();
  for (const k of reach.keys()) {
    const [c, r] = k.split(',').map(Number);
    for (let dc = -hi; dc <= hi; dc++) {
      for (let dr = -hi; dr <= hi; dr++) {
        const d = Math.abs(dc) + Math.abs(dr);
        if (d < lo || d > hi) continue;
        if (inBounds(c + dc, r + dr)) tiles.add(`${c + dc},${r + dr}`);
      }
    }
  }
  return tiles;
}

// Combat forecast: damage, hit chance and crit chance for attacker -> defender.
export function forecast(state, attacker, defender, ability = false) {
  const terr = terrainAt(state, defender.col, defender.row);
  let def = defender.def + terr.def + (defender.guarding ? 5 : 0);
  let atk = attacker.atk;
  if (terrainAt(state, attacker.col, attacker.row).highGround && attacker.range[1] > 1) atk += 1;
  if (ability && attacker.cls === 'archer') { def = 0; atk += 2; }
  if (ability && attacker.cls === 'hexer') def = Math.ceil(def / 2);
  if (ability && attacker.cls === 'brute') atk += 4;
  if (ability && attacker.cls === 'stalker' && state.map.terrain[attacker.row][attacker.col] === 'f') atk += 3;
  if (ability && attacker.cls === 'warlord' && attacker.hp <= attacker.maxHp / 2) atk += 4;
  const damage = Math.max(1, atk - def);
  const hit = Math.max(55, Math.min(100, 92 - terr.avoid + (attacker.spd - defender.spd) * 2));
  const crit = Math.max(0, Math.min(30, 5 + (attacker.spd - defender.spd) * 3));
  return { damage, hit, crit };
}

function addFloater(state, unit, text, color) {
  state.floaters.push({ col: unit.col, row: unit.row, text, color, t: 0 });
}

export function burst(state, col, row, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = 0.6 + Math.random() * 2.2;
    state.particles.push({
      x: col + 0.5, y: row + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
      t: 0, life: 0.45 + Math.random() * 0.4, color, size: 2 + Math.random() * 3,
    });
  }
}

// Resolve one strike. Returns a small report the caller animates/logs.
export function strike(state, attacker, defender, ability = false) {
  const f = forecast(state, attacker, defender, ability);
  const roll = rand(state) * 100;
  attacker.lungeX = Math.sign(defender.col - attacker.col) * 0.35;
  attacker.lungeY = Math.sign(defender.row - attacker.row) * 0.35;
  if (roll > f.hit) {
    addFloater(state, defender, 'MISS', '#cfd8e3');
    pushLog(state, `${attacker.name} swings at ${defender.name} — missed!`);
    return { hit: false, damage: 0, killed: false };
  }
  const crit = rand(state) * 100 < f.crit;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp -= damage;
  defender.flash = 1;
  state.shake = Math.max(state.shake, crit ? 7 : 3);
  addFloater(state, defender, crit ? `${damage} CRIT` : `-${damage}`, crit ? '#ffd166' : '#ff8a7a');
  burst(state, defender.col, defender.row, crit ? '#ffd166' : '#ff9d8a', crit ? 22 : 12);
  pushLog(state, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (critical!)' : ''}.`);
  let killed = false;
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    killed = true;
    burst(state, defender.col, defender.row, '#ffffff', 26);
    pushLog(state, `${defender.name} has fallen.`);
    if (defender.team === 'enemy') state.kills++; else state.losses++;
  }
  // Ember Nova splash: neighbours of the target take 5.
  if (ability && attacker.cls === 'mage') {
    for (const u of state.units) {
      if (!u.alive || u === defender || u.team === attacker.team) continue;
      if (Math.abs(u.col - defender.col) + Math.abs(u.row - defender.row) === 1) {
        u.hp = Math.max(0, u.hp - 5);
        u.flash = 1;
        addFloater(state, u, '-5 splash', '#ffb36b');
        if (u.hp === 0) { u.alive = false; pushLog(state, `${u.name} is caught in the nova and falls.`); state.kills++; }
      }
    }
  }
  return { hit: true, damage, killed, crit };
}

export function healUnit(state, healer, target) {
  const amount = Math.min(12, target.maxHp - target.hp);
  target.hp += amount;
  addFloater(state, target, `+${amount}`, '#8dff9a');
  burst(state, target.col, target.row, '#8dff9a', 12);
  pushLog(state, `${healer.name} mends ${target.name} for ${amount} HP.`);
  return amount;
}

// Start-of-turn upkeep: guard expires, cooldown ticks, fort heals, ember burns.
export function beginTurn(state, unit) {
  unit.guarding = false;
  if (unit.cooldown > 0) unit.cooldown--;
  const terr = terrainAt(state, unit.col, unit.row);
  if (terr.heals && unit.hp < unit.maxHp) {
    const amount = Math.min(terr.heals, unit.maxHp - unit.hp);
    unit.hp += amount;
    addFloater(state, unit, `+${amount} fort`, '#8dff9a');
  }
  if (terr.burns) {
    unit.hp -= terr.burns;
    unit.flash = 1;
    addFloater(state, unit, `-${terr.burns} ember`, '#ffb36b');
    pushLog(state, `${unit.name} is scorched by the ember crack (-${terr.burns}).`);
    if (unit.hp <= 0) {
      unit.hp = 0; unit.alive = false;
      pushLog(state, `${unit.name} has fallen.`);
      if (unit.team === 'enemy') state.kills++; else state.losses++;
    }
  }
}

export function checkEnd(state) {
  if (living(state, 'enemy').length === 0) return 'victory';
  if (living(state, 'player').length === 0) return 'defeat';
  return null;
}

// ---- Enemy AI -------------------------------------------------------------
// Score every (destination, target) pair: prefer kills, then damage dealt,
// then safety (terrain defence, distance from player blades), then closing in.
export function planEnemy(state, unit) {
  const reach = reachable(state, unit);
  let best = null;
  for (const k of reach.keys()) {
    const [c, r] = k.split(',').map(Number);
    const ghost = { ...unit, col: c, row: r };
    const terr = terrainAt(state, c, r);
    let score = terr.def * 2.2 - (terr.burns ? 9 : 0);
    const foes = living(state, 'player');
    const nearest = Math.min(...foes.map((f) => Math.abs(f.col - c) + Math.abs(f.row - r)));
    score -= nearest * 1.6;
    // Danger: standing where several Wardens can hit back is costly.
    for (const f of foes) {
      const d = Math.abs(f.col - c) + Math.abs(f.row - r);
      if (d <= f.move + f.range[1]) score -= 1.1;
    }
    let target = null;
    let targetScore = -Infinity;
    for (const foe of foes) {
      if (!inRange(state, ghost, foe)) continue;
      const useAbility = unit.cooldown === 0 && (unit.cls !== 'warlord' || unit.hp <= unit.maxHp / 2);
      const f = forecast(state, ghost, foe, useAbility);
      let s = f.damage * (f.hit / 100) + (f.damage >= foe.hp ? 40 : 0) + (foe.maxHp - foe.hp) * 0.15;
      if (foe.cls === 'cleric' || foe.cls === 'mage') s += 3;
      if (s > targetScore) { targetScore = s; target = foe; }
    }
    if (target) score += 30 + targetScore;
    if (!best || score > best.score) best = { col: c, row: r, target, score };
  }
  return best;
}
