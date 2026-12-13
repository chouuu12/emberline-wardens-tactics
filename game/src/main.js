// Emberline Wardens — game state and turn flow. Rules live in the sibling
// modules; this file wires clicks to moves, attacks, abilities, the enemy
// phase, map wins, and the deterministic screenshot poses (?shot=...).
import { CAMPAIGN_MAPS, shrineTileOf, terrainAt } from './campaign-maps.js';
import { makeUnit, livingUnits, unitAt } from './units-classes.js';
import { reachableTiles, manhattan, isHazard } from './board-terrain.js';
import { previewAttack, resolveAttack, applyFlatDamage } from './combat-preview.js';
import { planEnemyTurn } from './enemy-ai.js';
import { resetPhaseFlags, nextUnactedHero } from './turn-order.js';
import { drawGame, tileCenter } from './render-board.js';
import { attachControls } from './input-controls.js';
import { playTone, toggleSound } from './sound-effects.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
let rngState = (Number(params.get('seed')) || 7) >>> 0;
function rng() {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  mapIndex: 0, map: CAMPAIGN_MAPS[0], units: [], round: 1,
  phase: 'player', selected: null, hoverUnit: null, cursor: null,
  abilityMode: false, abilityTiles: null, abilityNote: '',
  log: [], floaters: [], banner: '', shrineHold: 0, activeEnemyId: null,
  carriedHp: {},
};

function logLine(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
  statusEl.textContent = line;
}

function addFloater(unit, label, color, big = false) {
  const { px, py } = tileCenter(unit.x, unit.y);
  state.floaters.push({ px, py: py - 34, label, color, big, age: 0 });
}

function loadMap(index, keepHp) {
  state.mapIndex = index;
  state.map = CAMPAIGN_MAPS[index];
  state.round = 1;
  state.phase = 'player';
  state.shrineHold = 0;
  state.abilityMode = false;
  state.abilityTiles = null;
  state.floaters = [];
  state.banner = '';
  state.units = [
    ...state.map.heroes.map((h) => makeUnit(h.kind, h.x, h.y, keepHp ? state.carriedHp[h.kind] : null)),
    ...state.map.enemies.map((e) => makeUnit(e.kind, e.x, e.y)),
  ];
  state.selected = livingUnits(state.units, 'hero')[0];
  state.cursor = { x: state.selected.x, y: state.selected.y };
  state.hoverUnit = null;
  logLine(`${state.map.name}: ${state.map.objective}.`);
}

function selectHero(unit) {
  if (!unit || unit.dead) return;
  state.selected = unit;
  state.cursor = { x: unit.x, y: unit.y };
  state.abilityMode = false;
  state.abilityTiles = null;
  playTone('select');
}

function afterHeroActs() {
  checkMapEnd();
  if (state.phase !== 'player') return;
  const sel = state.selected;
  if (sel && sel.acted && sel.moved) {
    const next = nextUnactedHero(state.units, sel.id);
    if (next) selectHero(next);
  }
}

function moveSelectedTo(tile) {
  const sel = state.selected;
  const spot = reachableTiles(state.map, state.units, sel)
    .find((t) => t.x === tile.x && t.y === tile.y);
  if (!spot) return false;
  sel.x = tile.x; sel.y = tile.y;
  sel.moved = true;
  state.cursor = { ...tile };
  playTone('move');
  logLine(`${sel.name} moves to ${terrainAt(state.map, tile.x, tile.y) === 'F' ? 'the forest (cover)' : terrainAt(state.map, tile.x, tile.y) === 'H' ? 'high ground (+range)' : 'a new position'}.`);
  afterHeroActs();
  return true;
}

function attackWithSelected(target) {
  const sel = state.selected;
  if (sel.acted) { state.banner = `${sel.name} already acted — Tab for the next hero, or E to end turn.`; return; }
  const forecast = previewAttack(state.map, sel, target);
  if (!forecast.legal) {
    state.banner = forecast.blockedBy
      ? 'Shot blocked by the ruin — reposition for a clear line.'
      : `${target.name} is out of range (distance ${forecast.distance}). Move on blue tiles first.`;
    return;
  }
  sel.lungeX = Math.sign(target.x - sel.x) * 14;
  sel.lungeY = Math.sign(target.y - sel.y) * 10;
  const result = resolveAttack(state.map, sel, target, rng);
  sel.acted = true;
  if (result.outcome === 'miss') {
    addFloater(target, result.reason, '#cfe8ff', true);
    logLine(`${sel.name} attacks ${target.name}: ${result.reason} (needed ≤${result.hit}%).`);
    playTone('miss');
  } else {
    addFloater(target, result.reason + (target.dead ? ' — DOWN!' : ''), result.outcome === 'crit' ? '#f27bb5' : '#ffd54f', true);
    logLine(`${sel.name} ${result.outcome === 'crit' ? 'CRITS' : 'hits'} ${target.name} for ${result.dealt}${result.absorbed ? ` (${result.absorbed} absorbed by shield)` : ''}.${target.dead ? ` ${target.name} is down!` : ''}`);
    playTone(result.outcome === 'crit' ? 'crit' : 'hit');
  }
  state.banner = '';
  afterHeroActs();
}

// ---- Abilities: one combo tool per hero -----------------------------------
function abilityTargetTiles(sel) {
  const tiles = [];
  if (sel.kind === 'warden') {
    for (const ally of livingUnits(state.units, 'hero'))
      if (manhattan(sel.x, sel.y, ally.x, ally.y) <= 1) tiles.push({ x: ally.x, y: ally.y });
  } else if (sel.kind === 'archer') {
    for (const foe of livingUnits(state.units, 'enemy'))
      if (manhattan(sel.x, sel.y, foe.x, foe.y) <= 5) tiles.push({ x: foe.x, y: foe.y });
  } else if (sel.kind === 'scout') {
    for (const foe of livingUnits(state.units, 'enemy'))
      if (manhattan(sel.x, sel.y, foe.x, foe.y) === 1) tiles.push({ x: foe.x, y: foe.y });
  } else if (sel.kind === 'pyro') {
    const c = state.cursor;
    if (c && manhattan(sel.x, sel.y, c.x, c.y) >= 2 && manhattan(sel.x, sel.y, c.x, c.y) <= 3) {
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) tiles.push({ x: c.x + dx, y: c.y + dy });
    }
  }
  return tiles;
}

function toggleAbility() {
  const sel = state.selected;
  if (state.phase !== 'player' || !sel || sel.acted) return;
  state.abilityMode = !state.abilityMode;
  state.abilityTiles = state.abilityMode ? abilityTargetTiles(sel) : null;
  state.abilityNote = state.abilityMode && sel.kind === 'pyro'
    ? 'Hover a tile 2-3 away: the 3x3 blast follows your cursor.' : '';
  if (state.abilityMode) playTone('ability');
}

function useAbilityOn(tile) {
  const sel = state.selected;
  const target = unitAt(state.units, tile.x, tile.y);
  if (sel.kind === 'warden' && target && target.side === 'hero'
      && manhattan(sel.x, sel.y, target.x, target.y) <= 1) {
    target.shield += 9;
    addFloater(target, '🛡 +9 shield', '#7cc7ff', true);
    logLine(`${sel.name} shields ${target.name} (+9). The front line holds.`);
  } else if (sel.kind === 'archer' && target && target.side === 'enemy'
      && manhattan(sel.x, sel.y, target.x, target.y) <= 5) {
    target.marked = true;
    addFloater(target, '◎ MARKED +50%', '#ff8c2e', true);
    logLine(`${sel.name} marks ${target.name} — every hit on it now deals +50%.`);
  } else if (sel.kind === 'scout' && target && target.side === 'enemy'
      && manhattan(sel.x, sel.y, target.x, target.y) === 1) {
    const dx = Math.sign(target.x - sel.x), dy = Math.sign(target.y - sel.y);
    const nx = target.x + dx, ny = target.y + dy;
    const blocked = nx < 0 || ny < 0 || nx > 9 || ny > 7
      || isHazard(state.map, nx, ny) || terrainAt(state.map, nx, ny) === 'R'
      || unitAt(state.units, nx, ny);
    if (blocked) {
      const why = isHazard(state.map, nx, ny)
        ? (terrainAt(state.map, nx, ny) === 'L' ? 'into the lava' : 'into the river')
        : 'into the obstacle';
      const r = applyFlatDamage(target, 7, 'shove');
      addFloater(target, `Shoved ${why}! ${r.dealt}`, '#ffd54f', true);
      logLine(`${sel.name} shoves ${target.name} ${why} for ${r.dealt}.${target.dead ? ` ${target.name} is down!` : ''}`);
    } else {
      target.x = nx; target.y = ny;
      addFloater(target, 'Shoved!', '#e3c2ff', true);
      logLine(`${sel.name} shoves ${target.name} back a tile.`);
    }
  } else if (sel.kind === 'pyro'
      && manhattan(sel.x, sel.y, tile.x, tile.y) >= 2
      && manhattan(sel.x, sel.y, tile.x, tile.y) <= 3) {
    let hitCount = 0;
    for (const foe of livingUnits(state.units, 'enemy')) {
      if (Math.abs(foe.x - tile.x) <= 1 && Math.abs(foe.y - tile.y) <= 1) {
        const r = applyFlatDamage(foe, 6, 'nova');
        addFloater(foe, `Nova ${r.dealt}${foe.dead ? ' — DOWN!' : ''}`, '#ffb347', true);
        hitCount++;
      }
    }
    logLine(`${sel.name}'s Ember Nova blasts ${hitCount} raider${hitCount === 1 ? '' : 's'} for 6 each.`);
    if (!hitCount) { state.banner = 'Nova hit nobody — aim the 3x3 at a cluster.'; }
  } else {
    state.banner = 'That tile is not a valid ability target (purple tiles only).';
    return;
  }
  sel.acted = true;
  state.abilityMode = false;
  state.abilityTiles = null;
  playTone('ability');
  afterHeroActs();
}

// ---- Enemy phase, map endings, campaign flow ------------------------------
function checkMapEnd() {
  if (state.phase === 'won' || state.phase === 'lost') return true;
  if (!livingUnits(state.units, 'hero').length) {
    state.phase = 'lost';
    logLine('All four wardens are down. The crossing is lost.');
    playTone('hurt');
    return true;
  }
  if (!livingUnits(state.units, 'enemy').length) {
    if (state.mapIndex >= CAMPAIGN_MAPS.length - 1) {
      state.phase = 'won';
      logLine('Brakka the Ashen falls. The Emberline holds!');
      playTone('win');
    } else {
      state.phase = 'mapwon';
      for (const hero of livingUnits(state.units, 'hero'))
        state.carriedHp[hero.kind] = Math.min(hero.maxHp, hero.hp + 8);
      logLine(`${state.map.name} cleared! Heroes recover 8 HP.`);
      playTone('win');
      setTimeout(() => loadMap(state.mapIndex + 1, true), shotMode ? 60000 : 1900);
    }
    return true;
  }
  return false;
}

function endPlayerTurn() {
  if (state.phase === 'won' || state.phase === 'lost') { restartCampaign(); return; }
  if (state.phase !== 'player') return;
  state.phase = 'enemy';
  state.abilityMode = false;
  state.abilityTiles = null;
  state.banner = 'Enemy turn — raiders act down the turn order…';
  const queue = livingUnits(state.units, 'enemy')
    .sort((a, b) => b.initiative - a.initiative || a.id - b.id);
  let i = 0;
  const step = () => {
    if (checkMapEnd()) return;
    if (i >= queue.length) { finishEnemyPhase(); return; }
    const enemy = queue[i++];
    if (enemy.dead) { step(); return; }
    state.activeEnemyId = enemy.id;
    const plan = planEnemyTurn(state.map, state.units, enemy);
    if (plan.path.length) {
      const dest = plan.path[plan.path.length - 1];
      enemy.x = dest.x; enemy.y = dest.y;
      enemy.moved = true;
    }
    if (plan.target && !plan.target.dead) {
      enemy.lungeX = Math.sign(plan.target.x - enemy.x) * 14;
      enemy.lungeY = Math.sign(plan.target.y - enemy.y) * 10;
      const result = resolveAttack(state.map, enemy, plan.target, rng);
      enemy.acted = true;
      if (result.outcome === 'miss') {
        addFloater(plan.target, result.reason, '#cfe8ff', true);
        logLine(`${enemy.name} attacks ${plan.target.name}: ${result.reason}.`);
        playTone('miss');
      } else {
        addFloater(plan.target, `-${result.dealt}${plan.target.dead ? ' DOWN!' : ''}`, '#ff8a75', true);
        logLine(`${enemy.name} hits ${plan.target.name} for ${result.dealt}${result.absorbed ? ` (${result.absorbed} shielded)` : ''}.`);
        playTone('hurt');
      }
    } else {
      enemy.acted = true;
      logLine(`${enemy.name} advances.`);
    }
    if (checkMapEnd()) return;
    setTimeout(step, shotMode ? 60000 : 620);
  };
  setTimeout(step, shotMode ? 60000 : 450);
}

function finishEnemyPhase() {
  state.activeEnemyId = null;
  const shrine = shrineTileOf(state.map);
  if (shrine) {
    const holder = unitAt(state.units, shrine.x, shrine.y);
    if (holder && holder.side === 'hero') {
      state.shrineHold++;
      logLine(`${holder.name} holds the shrine (${state.shrineHold}/3 rounds).`);
      addFloater(holder, `Shrine ${state.shrineHold}/3`, '#ffd54f', true);
      if (state.shrineHold >= 3) {
        for (const foe of livingUnits(state.units, 'enemy')) foe.dead = true;
        if (checkMapEnd()) return;
      }
    } else {
      if (state.shrineHold > 0) logLine('The shrine is abandoned — the hold resets.');
      state.shrineHold = 0;
    }
  }
  state.round++;
  resetPhaseFlags(state.units, 'hero');
  resetPhaseFlags(state.units, 'enemy');
  // Ember marks persist until the marked raider falls — that is the combo.
  state.phase = 'player';
  state.banner = `Round ${state.round} — your turn.`;
  const first = nextUnactedHero(state.units, -1);
  if (first) selectHero(first);
}

function restartCampaign() {
  state.carriedHp = {};
  loadMap(0, false);
  logLine('A new campaign begins at Ashford Crossing.');
}

// ---- Input wiring ----------------------------------------------------------
function onTile(tile) {
  state.cursor = tile;
  if (state.phase !== 'player') return;
  const clicked = unitAt(state.units, tile.x, tile.y);
  if (state.abilityMode) { useAbilityOn(tile); return; }
  if (clicked && clicked.side === 'hero') { selectHero(clicked); return; }
  if (clicked && clicked.side === 'enemy') {
    state.hoverUnit = clicked;
    attackWithSelected(clicked);
    return;
  }
  if (state.selected && !state.selected.moved) moveSelectedTo(tile);
}

function onHover(tile) {
  if (!tile) return;
  state.cursor = tile;
  state.hoverUnit = unitAt(state.units, tile.x, tile.y);
  if (state.abilityMode && state.selected && state.selected.kind === 'pyro')
    state.abilityTiles = abilityTargetTiles(state.selected);
}

function onButton(id) {
  if (id === 'ability') toggleAbility();
  else if (id === 'wait' && state.phase === 'player' && state.selected) {
    state.selected.moved = true;
    state.selected.acted = true;
    logLine(`${state.selected.name} waits.`);
    afterHeroActs();
  } else if (id === 'end') endPlayerTurn();
}

function onKey(action) {
  const cursor = state.cursor || { x: 0, y: 0 };
  if (action === 'up') onHover({ x: cursor.x, y: Math.max(0, cursor.y - 1) });
  else if (action === 'down') onHover({ x: cursor.x, y: Math.min(7, cursor.y + 1) });
  else if (action === 'left') onHover({ x: Math.max(0, cursor.x - 1), y: cursor.y });
  else if (action === 'right') onHover({ x: Math.min(9, cursor.x + 1), y: cursor.y });
  else if (action === 'confirm' && state.cursor) onTile(state.cursor);
  else if (action === 'ability') toggleAbility();
  else if (action === 'cancel') { state.abilityMode = false; state.abilityTiles = null; }
  else if (action === 'end-turn') endPlayerTurn();
  else if (action === 'wait') onButton('wait');
  else if (action === 'restart') restartCampaign();
  else if (action === 'sound') logLine(toggleSound() ? 'Sound off.' : 'Sound on.');
  else if (action === 'next-hero') {
    const next = nextUnactedHero(state.units, state.selected ? state.selected.id : -1);
    if (next) selectHero(next);
  } else if (action.startsWith('hero-')) {
    const heroes = livingUnits(state.units, 'hero');
    const hero = heroes[Number(action.slice(5))];
    if (hero) selectHero(hero);
  }
}

attachControls(canvas, {
  onTile, onHover, onButton, onKey,
  onCancel: () => { state.abilityMode = false; state.abilityTiles = null; },
});

// ---- Deterministic screenshot poses (?shot=cover|preview|terrain|victory) --
function poseUnit(kind, x, y, patch = {}) {
  const unit = state.units.find((u) => u.kind === kind && !u.posed);
  Object.assign(unit, { x, y, drawX: x, drawY: y, posed: true }, patch);
  return unit;
}

function applyShotPose(mode) {
  if (mode === 'cover') {
    const warden = poseUnit('warden', 3, 4, { hp: 24, shield: 9 });
    const archer = poseUnit('archer', 2, 3);
    poseUnit('pyro', 2, 5);
    poseUnit('scout', 3, 6, { moved: true });
    const brute = poseUnit('brute', 6, 3, { hp: 18, marked: true });
    poseUnit('stinger', 7, 5);
    poseUnit('hexer', 8, 2, { hp: 12 });
    poseUnit('hound', 6, 6, { hp: 9 });
    poseUnit('stinger', 7, 1);
    state.selected = archer;
    state.hoverUnit = brute;
    state.cursor = { x: brute.x, y: brute.y };
    state.round = 2;
    state.log = [
      'Bryn shields herself (+9). The front line holds.',
      'Tila marks Brute — every hit on it deals +50%.',
      'Rin darts up the south bank.',
      'Tila lines up the marked Brute: DMG 12, HIT 88%.',
    ];
    void warden;
  } else if (mode === 'preview') {
    poseUnit('warden', 3, 4, { hp: 21, shield: 9 });
    poseUnit('archer', 2, 2, { acted: true, moved: true });
    const pyro = poseUnit('pyro', 3, 5);
    poseUnit('scout', 4, 6, { moved: true });
    const brute = poseUnit('brute', 6, 4, { hp: 17, marked: true });
    const stinger = poseUnit('stinger', 6, 5, { hp: 14 });
    poseUnit('hound', 6, 6, { hp: 11 });
    poseUnit('hexer', 8, 2);
    poseUnit('stinger', 7, 1, { hp: 18 });
    state.selected = pyro;
    state.hoverUnit = stinger;
    state.cursor = { x: 6, y: 5 };
    state.abilityMode = true;
    state.abilityTiles = abilityTargetTiles(pyro);
    state.abilityNote = '3 raiders in the 3x3 blast — 6 damage each!';
    state.round = 3;
    state.log = [
      'Tila marks Brute — every hit on it deals +50%.',
      'Bryn shields herself (+9).',
      'The raiders bunch up on the far bank…',
      'Odo readies Ember Nova over the cluster.',
    ];
    void brute;
  } else if (mode === 'terrain') {
    loadMap(1, false);
    const warden = poseUnit('warden', 5, 3, { hp: 23, shield: 9 });
    poseUnit('archer', 1, 4, { acted: true, moved: true });
    poseUnit('pyro', 2, 2);
    const scout = poseUnit('scout', 6, 3);
    const hound = poseUnit('hound', 6, 2, { hp: 10 });
    poseUnit('brute', 7, 3, { hp: 20, marked: true });
    const hexer = poseUnit('hexer', 8, 1);
    poseUnit('stinger', 7, 5);
    poseUnit('hound', 8, 5);
    poseUnit('stinger', 6, 6, { hp: 13 });
    state.selected = scout;
    state.hoverUnit = hound;
    state.cursor = { x: hound.x, y: hound.y };
    state.abilityMode = true;
    state.abilityTiles = abilityTargetTiles(scout);
    state.abilityNote = 'Shove it north — into the lava for +7!';
    state.shrineHold = 2;
    state.round = 4;
    const { px, py } = tileCenter(hexer.x, hexer.y);
    state.floaters = [{ px, py: py - 40, label: 'Missed — forest cover', color: '#cfe8ff', big: true, age: 0.25 }];
    state.log = [
      'Bryn holds the shrine (2/3 rounds) behind her shield.',
      'Tila shoots from high ground: +1 range, +2 damage.',
      'Hexer slips into the forest — the shot misses its cover.',
      'Rin eyes the lava pool behind the Ash Hound…',
    ];
    void warden;
  } else if (mode === 'victory') {
    loadMap(2, false);
    poseUnit('warden', 6, 3, { hp: 14, shield: 4 });
    poseUnit('archer', 4, 2, { hp: 16 });
    poseUnit('pyro', 4, 5, { hp: 11 });
    poseUnit('scout', 6, 4, { hp: 18 });
    const boss = poseUnit('boss', 8, 3, { hp: 0, dead: true });
    poseUnit('brute', 7, 5, { hp: 0, dead: true });
    poseUnit('hexer', 9, 1, { hp: 0, dead: true });
    poseUnit('hound', 6, 2, { hp: 0, dead: true });
    poseUnit('stinger', 7, 6, { hp: 0, dead: true });
    poseUnit('hound', 6, 5, { hp: 0, dead: true });
    state.selected = state.units.find((u) => u.kind === 'warden');
    state.cursor = null;
    state.phase = 'won';
    state.round = 6;
    state.log = [
      'Tila marks Brakka — every hit deals +50%.',
      'Odo\'s Ember Nova blasts 3 raiders for 6 each.',
      'Rin shoves the Ash Hound into the river for 7.',
      'Bryn lands the final blow. Brakka falls!',
    ];
    void boss;
  }
  for (const unit of state.units) { unit.drawX = unit.x; unit.drawY = unit.y; }
}

// ---- Boot + render loop -----------------------------------------------------
loadMap(0, false);
if (shotMode) applyShotPose(shotMode);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!shotMode) {
    for (const unit of state.units) {
      unit.drawX += (unit.x - unit.drawX) * Math.min(1, dt * 7);
      unit.drawY += (unit.y - unit.drawY) * Math.min(1, dt * 7);
      unit.lungeX *= Math.pow(0.001, dt);
      unit.lungeY *= Math.pow(0.001, dt);
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 5);
    }
    for (const f of state.floaters) f.age += dt;
    state.floaters = state.floaters.filter((f) => f.age < 1.6);
  }
  drawGame(ctx, state, shotMode ? 1.2 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
