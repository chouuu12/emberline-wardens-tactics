// Terrain rules and board geometry: what each tile does, where a unit can
// walk (Dijkstra over movement costs), and whether a shot is blocked.
import { MAP_WIDTH, MAP_HEIGHT, terrainAt } from './campaign-maps.js';
import { unitAt } from './units-classes.js';

export const TERRAIN_INFO = {
  '.': { name: 'Plain', cost: 1, blurb: 'open ground' },
  F: { name: 'Forest', cost: 2, cover: 25, blurb: 'cover: attackers -25% hit' },
  H: { name: 'High ground', cost: 2, blurb: '+1 range, +2 damage, +10% hit from here' },
  R: { name: 'Ruin', cost: Infinity, blurb: 'impassable, blocks ranged shots' },
  '~': { name: 'River', cost: Infinity, hazard: true, blurb: 'impassable; being shoved in hurts' },
  L: { name: 'Lava', cost: Infinity, hazard: true, blurb: 'impassable; being shoved in burns' },
  S: { name: 'Shrine', cost: 1, blurb: 'hold this tile to win the map' },
};

export function terrainInfoAt(map, x, y) {
  return TERRAIN_INFO[terrainAt(map, x, y)] || TERRAIN_INFO['.'];
}

export function isWalkable(map, x, y) {
  return Number.isFinite(terrainInfoAt(map, x, y).cost);
}

export function isHazard(map, x, y) {
  return Boolean(terrainInfoAt(map, x, y).hazard);
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// All tiles `unit` can reach this turn, with the cheapest cost to each and
// the path, so movement can animate step by step along real ground.
export function reachableTiles(map, units, unit) {
  const key = (x, y) => y * MAP_WIDTH + x;
  const best = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  best.set(key(unit.x, unit.y), queue[0]);
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_WIDTH || ny >= MAP_HEIGHT) continue;
      const step = terrainInfoAt(map, nx, ny).cost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + step;
      if (cost > unit.movePoints) continue;
      const seen = best.get(key(nx, ny));
      if (seen && seen.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  best.delete(key(unit.x, unit.y));
  return [...best.values()];
}

// Ruins block ranged shots. Walk the line between tile centres and report
// the first ruin tile it crosses (endpoints never block their own shot).
export function lineOfSightBlocked(map, ax, ay, bx, by) {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    if (terrainAt(map, x, y) === 'R') return { x, y };
  }
  return null;
}

export function effectiveRangeMax(map, unit) {
  const onHill = terrainAt(map, unit.x, unit.y) === 'H';
  return unit.rangeMax + (onHill && unit.rangeMax > 1 ? 1 : 0);
}

// Every tile inside the unit's attack range band (for the red overlay),
// ignoring line of sight so the band itself stays readable.
export function attackRangeTiles(map, unit) {
  const tiles = [];
  const max = effectiveRangeMax(map, unit);
  for (let y = 0; y < MAP_HEIGHT; y++)
    for (let x = 0; x < MAP_WIDTH; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= unit.rangeMin && d <= max) tiles.push({ x, y });
    }
  return tiles;
}

export function canAttackFrom(map, attacker, ax, ay, defender) {
  const d = manhattan(ax, ay, defender.x, defender.y);
  const onHill = terrainAt(map, ax, ay) === 'H';
  const max = attacker.rangeMax + (onHill && attacker.rangeMax > 1 ? 1 : 0);
  if (d < attacker.rangeMin || d > max) return false;
  if (d > 1 && lineOfSightBlocked(map, ax, ay, defender.x, defender.y)) return false;
  return true;
}
