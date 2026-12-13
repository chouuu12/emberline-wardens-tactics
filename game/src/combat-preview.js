// Combat maths with a paper trail: every modifier is named, so the preview
// panel can explain a number and a miss can explain itself.
import { terrainAt } from './campaign-maps.js';
import { lineOfSightBlocked, manhattan, effectiveRangeMax } from './board-terrain.js';

export const CRIT_CHANCE = 12;

// The full forecast for attacker -> defender, exactly as the panel shows it.
export function previewAttack(map, attacker, defender) {
  const notes = [];
  let damage = attacker.damage;
  let hit = attacker.hit;
  if (terrainAt(map, attacker.x, attacker.y) === 'H') {
    damage += 2; hit += 10;
    notes.push('high ground: +2 dmg, +10% hit');
  }
  if (terrainAt(map, defender.x, defender.y) === 'F') {
    hit -= 25;
    notes.push('forest cover: -25% hit');
  }
  if (defender.marked) {
    damage = Math.round(damage * 1.5);
    notes.push('ember mark: +50% damage');
  }
  if (defender.shield > 0) notes.push(`aegis shield absorbs ${defender.shield}`);
  const distance = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const blockedBy = distance > 1
    ? lineOfSightBlocked(map, attacker.x, attacker.y, defender.x, defender.y)
    : null;
  const inRange = distance >= attacker.rangeMin && distance <= effectiveRangeMax(map, attacker);
  return {
    damage, hit: Math.max(5, Math.min(100, hit)), crit: CRIT_CHANCE,
    critDamage: Math.round(damage * 1.5), notes, distance, blockedBy, inRange,
    legal: inRange && !blockedBy,
    kill: damage >= defender.hp + defender.shield,
  };
}

// Roll one attack. `rng` is injected so screenshots stay deterministic.
export function resolveAttack(map, attacker, defender, rng) {
  const forecast = previewAttack(map, attacker, defender);
  const roll = Math.floor(rng() * 100);
  if (roll >= forecast.hit) {
    const inForest = terrainAt(map, defender.x, defender.y) === 'F';
    return {
      ...forecast, outcome: 'miss', dealt: 0,
      reason: inForest ? 'Missed — forest cover' : 'Missed — dodged',
    };
  }
  const crit = Math.floor(rng() * 100) < forecast.crit;
  const raw = crit ? forecast.critDamage : forecast.damage;
  const absorbed = Math.min(defender.shield, raw);
  defender.shield -= absorbed;
  const dealt = raw - absorbed;
  defender.hp -= dealt;
  defender.flash = 1;
  if (defender.hp <= 0) { defender.hp = 0; defender.dead = true; }
  return {
    ...forecast, outcome: crit ? 'crit' : 'hit', dealt, absorbed,
    reason: crit ? `CRIT ${dealt}` : `Hit ${dealt}`,
  };
}

export function applyFlatDamage(unit, amount, label) {
  const absorbed = Math.min(unit.shield, amount);
  unit.shield -= absorbed;
  const dealt = amount - absorbed;
  unit.hp -= dealt;
  unit.flash = 1;
  if (unit.hp <= 0) { unit.hp = 0; unit.dead = true; }
  return { dealt, absorbed, label };
}
