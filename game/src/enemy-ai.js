// Raider brains. Each raider scores every tile it can reach by the best
// attack that tile offers (kills first, then damage, then soft targets),
// prefers cover and high ground, and otherwise closes on the nearest hero.
import { reachableTiles, canAttackFrom, manhattan } from './board-terrain.js';
import { terrainAt } from './campaign-maps.js';
import { livingUnits } from './units-classes.js';
import { previewAttack } from './combat-preview.js';

function tileBonus(map, x, y) {
  const t = terrainAt(map, x, y);
  if (t === 'F') return 3;   // cover keeps raiders alive
  if (t === 'H') return 2.5; // high ground hits harder
  return 0;
}

export function planEnemyTurn(map, units, enemy) {
  const heroes = livingUnits(units, 'hero');
  if (!heroes.length) return { path: [], target: null };
  const spots = [{ x: enemy.x, y: enemy.y, path: [] }, ...reachableTiles(map, units, enemy)];
  let best = null;
  for (const spot of spots) {
    for (const hero of heroes) {
      if (!canAttackFrom(map, enemy, spot.x, spot.y, hero)) continue;
      const ghost = { ...enemy, x: spot.x, y: spot.y };
      const forecast = previewAttack(map, ghost, hero);
      const expected = (forecast.damage * forecast.hit) / 100;
      const score = expected
        + (forecast.kill ? 40 : 0)
        + (hero.maxHp - hero.hp) * 0.25
        + tileBonus(map, spot.x, spot.y)
        - spot.path.length * 0.05;
      if (!best || score > best.score) best = { score, path: spot.path, target: hero, x: spot.x, y: spot.y };
    }
  }
  if (best) return best;
  // No attack on offer: advance toward the hero it can get closest to,
  // favouring cover on the way so the approach is not a suicide walk.
  let advance = null;
  for (const spot of spots) {
    const nearest = Math.min(...heroes.map((h) => manhattan(spot.x, spot.y, h.x, h.y)));
    const score = -nearest * 4 + tileBonus(map, spot.x, spot.y);
    if (!advance || score > advance.score) advance = { score, path: spot.path, target: null, x: spot.x, y: spot.y };
  }
  return advance;
}
