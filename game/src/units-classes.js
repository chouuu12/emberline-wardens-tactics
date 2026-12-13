// Every unit class in Emberline Wardens: four heroes with distinct
// silhouettes and one combo ability each, plus the raider kinds they face.
export const UNIT_CLASSES = {
  warden: {
    side: 'hero', label: 'Warden', name: 'Bryn', hp: 30, move: 4,
    damage: 9, rangeMin: 1, rangeMax: 1, hit: 92, initiative: 6,
    color: '#4da3ff', dark: '#1d4e89', glyph: 'W',
    weapon: 'sword & shield',
    ability: 'Aegis Shield', abilityHint: 'Shield self or an adjacent ally for 9',
  },
  archer: {
    side: 'hero', label: 'Archer', name: 'Tila', hp: 20, move: 4,
    damage: 8, rangeMin: 2, rangeMax: 4, hit: 88, initiative: 9,
    color: '#7ee081', dark: '#2c6e35', glyph: 'A',
    weapon: 'longbow, range 2-4',
    ability: 'Ember Mark', abilityHint: 'Mark an enemy: it takes +50% damage',
  },
  pyro: {
    side: 'hero', label: 'Pyromancer', name: 'Odo', hp: 19, move: 3,
    damage: 10, rangeMin: 2, rangeMax: 3, hit: 85, initiative: 5,
    color: '#ffb347', dark: '#9a5410', glyph: 'P',
    weapon: 'ember staff, range 2-3',
    ability: 'Ember Nova', abilityHint: 'Blast a 3x3 area: 6 to every enemy in it',
  },
  scout: {
    side: 'hero', label: 'Scout', name: 'Rin', hp: 22, move: 6,
    damage: 7, rangeMin: 1, rangeMax: 1, hit: 95, initiative: 11,
    color: '#c792ff', dark: '#5b3391', glyph: 'S',
    weapon: 'twin daggers, fast feet',
    ability: 'Shove', abilityHint: 'Push an adjacent enemy; hazards hurt (+7)',
  },
  brute: {
    side: 'enemy', label: 'Brute', name: 'Brute', hp: 26, move: 3,
    damage: 9, rangeMin: 1, rangeMax: 1, hit: 85, initiative: 4,
    color: '#ff6b5e', dark: '#8c2b21', glyph: 'B', weapon: 'maul',
  },
  stinger: {
    side: 'enemy', label: 'Stinger', name: 'Stinger', hp: 18, move: 5,
    damage: 7, rangeMin: 1, rangeMax: 1, hit: 90, initiative: 8,
    color: '#ff9d76', dark: '#96431f', glyph: 'T', weapon: 'spear',
  },
  hexer: {
    side: 'enemy', label: 'Hexer', name: 'Hexer', hp: 16, move: 3,
    damage: 8, rangeMin: 2, rangeMax: 3, hit: 84, initiative: 7,
    color: '#f27bb5', dark: '#7e2c55', glyph: 'H', weapon: 'hex staff, range 2-3',
  },
  hound: {
    side: 'enemy', label: 'Ash Hound', name: 'Ash Hound', hp: 14, move: 6,
    damage: 6, rangeMin: 1, rangeMax: 1, hit: 90, initiative: 10,
    color: '#e8c15a', dark: '#7d5f14', glyph: 'D', weapon: 'fangs, very fast',
  },
  boss: {
    side: 'enemy', label: 'Brakka the Ashen', name: 'Brakka', hp: 44, move: 3,
    damage: 12, rangeMin: 1, rangeMax: 1, hit: 88, initiative: 6,
    color: '#ff4757', dark: '#6e1220', glyph: 'K', weapon: 'gate-breaker maul',
  },
};

let nextUnitId = 1;

export function makeUnit(kind, x, y, carriedHp) {
  const base = UNIT_CLASSES[kind];
  const unit = {
    id: nextUnitId++, kind, x, y,
    side: base.side, label: base.label, name: base.name,
    maxHp: base.hp, hp: carriedHp ? Math.min(base.hp, carriedHp) : base.hp,
    movePoints: base.move, damage: base.damage,
    rangeMin: base.rangeMin, rangeMax: base.rangeMax, hit: base.hit,
    initiative: base.initiative, color: base.color, dark: base.dark,
    glyph: base.glyph, weapon: base.weapon,
    ability: base.ability || null, abilityHint: base.abilityHint || '',
    shield: 0, marked: false, moved: false, acted: false, dead: false,
    drawX: x, drawY: y, flash: 0, lungeX: 0, lungeY: 0,
  };
  return unit;
}

export function livingUnits(units, side) {
  return units.filter((u) => !u.dead && (!side || u.side === side));
}

export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

export function describeUnit(unit) {
  const bits = [`${unit.name} the ${unit.label}`, `HP ${unit.hp}/${unit.maxHp}`];
  if (unit.shield > 0) bits.push(`shield ${unit.shield}`);
  if (unit.marked) bits.push('MARKED +50%');
  bits.push(unit.weapon);
  return bits.join(' · ');
}
