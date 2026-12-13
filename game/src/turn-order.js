// Initiative: one queue for everybody. Heroes act in any order during the
// player phase; raiders then act strictly down this same queue.
import { livingUnits } from './units-classes.js';

export function initiativeQueue(units) {
  return livingUnits(units)
    .slice()
    .sort((a, b) => b.initiative - a.initiative || a.id - b.id);
}

export function resetPhaseFlags(units, side) {
  for (const unit of units) {
    if (unit.side !== side) continue;
    unit.moved = false;
    unit.acted = false;
  }
}

export function heroStillToAct(units) {
  return livingUnits(units, 'hero').filter((u) => !u.acted || !u.moved);
}

export function nextUnactedHero(units, afterId) {
  const heroes = initiativeQueue(units).filter((u) => u.side === 'hero' && !u.acted);
  if (!heroes.length) return null;
  const idx = heroes.findIndex((u) => u.id === afterId);
  return heroes[(idx + 1) % heroes.length] || heroes[0];
}
