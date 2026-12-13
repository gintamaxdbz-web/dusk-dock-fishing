// Dusk Dock Fishing — game state, input and the cast / bite / fight loop.
// Aim, charge, read the bobber, hook on the plunge, then work the tension.

import { VIEW, SPOTS, BAITS, SPECIES, GEAR, DAY, formatClock, depthLabel } from './config.js';
import { drawScene } from './scene.js';
import { createUi } from './ui.js';
import { sfx, setMuted, startAmbient } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
let seed = Number(params.get('seed') || 20261213) >>> 0;

function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function randRange(a, b) { return a + rand() * (b - a); }
function pick(list) { return list[Math.floor(rand() * list.length)]; }

const state = {
  phase: 'aim',
  day: 1,
  hour: DAY.startHour + 0.4,
  spotId: 'reeds',
  baitId: 'worm',
  baits: { worm: 12, cricket: 4, lure: 2, glow: 1 },
  gear: { rod: 0, line: 0, reel: 0 },
  coins: 40,
  log: [],
  caughtToday: 0,
  soldToday: 0,
  dayWorth: 0,
  bestDay: 0,
  aim: { x: 880, y: 522 },
  power: 0,
  powerDir: 1,
  sweet: [46, 64],
  prompt: '',
  fightLine: '',
  tension: 18,
  rodBend: 0.08,
  lean: 0,
  reeling: false,
  showBobber: false,
  bobberDip: 0,
  lineTarget: null,
  hooked: null,
  shadows: [],
  particles: [],
  ripples: [],
  muted: false,
  shopOpen: false,
  logOpen: false,
  helpOpen: false,
  paused: false,
};

let castAnim = null;
let wait = null;
let fight = null;
let actionHeld = false;
let keys = {};
let lastReelClick = 0;

// ---------- persistence (skipped for screenshot poses) ----------
const SAVE_KEY = 'dusk-dock-fishing-save-v1';
function save() {
  if (shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: state.coins, gear: state.gear, baits: state.baits,
      bestDay: state.bestDay, day: state.day,
    }));
  } catch (err) { /* storage unavailable: play session-only */ }
}
function load() {
  if (shotMode) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.coins === 'number') state.coins = data.coins;
    if (data.gear) state.gear = { ...state.gear, ...data.gear };
    if (data.baits) state.baits = { ...state.baits, ...data.baits };
    if (typeof data.bestDay === 'number') state.bestDay = data.bestDay;
    if (typeof data.day === 'number') state.day = data.day;
  } catch (err) { /* corrupted save: start fresh */ }
}

// ---------- helpers ----------
const spot = () => SPOTS.find((s) => s.id === state.spotId);
const bait = () => BAITS.find((b) => b.id === state.baitId);
const aimDepth = () => Math.min(1, Math.max(0, (state.aim.y - 420) / 260));

function recomputeWorth() {
  const unsold = state.log.filter((e) => !e.sold).reduce((sum, e) => sum + e.value, 0);
  state.dayWorth = state.soldToday + unsold;
}

function refreshSweetSpot() {
  const ideal = 26 + ((state.aim.x - 500) / 740) * 60;
  const half = 8 + state.gear.rod * 3.2;
  state.sweet = [Math.max(0, ideal - half), Math.min(100, ideal + half)];
  return ideal;
}

function setPrompt(text) {
  state.prompt = text;
}

function splash(x, y, count, power) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + randRange(-8, 8), y,
      vx: randRange(-70, 70) * power, vy: randRange(-190, -60) * power,
      r: randRange(1.6, 4.2), age: 0, life: randRange(0.45, 0.9),
    });
  }
  state.ripples.push({ x, y: y + 4, age: 0, life: 1.15 });
}

function makeShadows() {
  state.shadows = [];
  for (let i = 0; i < 6; i++) {
    state.shadows.push({
      species: pick(SPECIES),
      x: randRange(520, 1230),
      y: randRange(VIEW.waterline + 46, 650),
      len: randRange(56, 118),
      dir: rand() < 0.5 ? -1 : 1,
      speed: randRange(9, 26),
      phase: randRange(0, 9),
    });
  }
}

// Species odds bend toward the spot, bait, hour and depth you chose.
function pickSpecies(depth, accuracy) {
  const hour = state.hour;
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = sp.weight;
    if (sp.spots.includes(state.spotId)) w *= 2.6; else w *= 0.45;
    if (sp.baits.includes(state.baitId)) w *= 2.1; else w *= 0.55;
    const inHours = hour >= sp.hours[0] && hour <= sp.hours[1];
    w *= inHours ? 2.2 : 0.32;
    w *= 1.5 - Math.min(1.1, Math.abs(sp.depth - depth) * 1.5);
    if (sp.rarity === 'Legendary') w *= 0.35 + accuracy * 1.5;
    if (sp.rarity === 'Rare') w *= 0.6 + accuracy * 0.8;
    total += w;
    return w;
  });
  let roll = rand() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function rollCatch(species) {
  const t = Math.pow(rand(), 1.6);
  const kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
  const cm = Math.round(12 + Math.cbrt(kg) * 23 + randRange(-2, 3));
  const bonus = { Common: 0, Uncommon: 4, Rare: 14, Legendary: 45 }[species.rarity] || 0;
  const value = Math.max(2, Math.round(kg * species.coinsPerKg + bonus));
  return {
    speciesId: species.id, name: species.name, rarity: species.rarity,
    kg, cm, value, sold: false, when: formatClock(state.hour),
    seed: Math.floor(randRange(1, 9999)),
  };
}

// ---------- flow ----------
function toAim(message) {
  state.phase = 'aim';
  state.hooked = null;
  state.showBobber = false;
  state.lineTarget = null;
  state.tension = 18;
  state.rodBend = 0.08;
  state.power = 0;
  state.fightLine = '';
  castAnim = null;
  wait = null;
  fight = null;
  refreshSweetSpot();
  if (state.hour >= DAY.endHour) {
    endDay();
    return;
  }
  setPrompt(message || ('Aim at ' + spot().name + ' — hold SPACE or mouse to charge your cast.'));
  ui.renderHud(state);
  ui.renderMeter(state);
}

function ensureBait() {
  if ((state.baits[state.baitId] || 0) > 0) return true;
  const fallback = BAITS.find((b) => (state.baits[b.id] || 0) > 0);
  if (fallback) {
    state.baitId = fallback.id;
    ui.toast('Out of that bait — switched to ' + fallback.name + '.');
    return true;
  }
  if (state.coins >= 10) {
    ui.toast('No bait left! Press B for the tackle shop.');
    openShop(true);
    return false;
  }
  state.baits.worm += 5;
  state.baitId = 'worm';
  ui.toast('The shopkeeper spots you 5 worms. Kind soul.');
  return true;
}

function releaseCast() {
  if (!ensureBait()) { state.phase = 'aim'; state.power = 0; return; }
  const ideal = refreshSweetSpot();
  const error = state.power - ideal;
  const accuracy = Math.max(0, 1 - Math.abs(error) / 40);
  const landX = Math.min(1240, Math.max(500, state.aim.x + error * 4.4 + randRange(-9, 9)));
  const landY = Math.min(672, Math.max(424, state.aim.y + error * 0.65));
  state.baits[state.baitId] -= 1;
  state.hour += DAY.minutesPerCast / 60;
  state.phase = 'casting';
  state.showBobber = true;
  castAnim = {
    t: 0, dur: 0.78,
    fromX: 500, fromY: 205, toX: landX, toY: landY,
    accuracy, depth: aimDepth(),
  };
  state.rodBend = 0.55;
  sfx.cast();
  setPrompt(accuracy > 0.86 ? 'Beautiful cast — right on the mark!'
    : accuracy > 0.55 ? 'Good cast.' : 'Off the mark… the fish will be warier.');
  ui.renderHud(state);
  save();
}

function landCast() {
  const { toX, toY, accuracy, depth } = castAnim;
  castAnim = null;
  state.phase = 'waiting';
  state.lineTarget = { x: toX, y: toY };
  state.tension = 14;
  state.rodBend = 0.14;
  splash(toX, toY, 22, 0.8);
  sfx.splash();
  const appeal = bait().appeal * spot().biteSpeed * (0.65 + accuracy * 0.7);
  const biteIn = randRange(2.6, 6.2) / appeal;
  wait = {
    t: 0, biteIn, depth, accuracy,
    nibbles: [biteIn * randRange(0.35, 0.5), biteIn * randRange(0.62, 0.8)],
    nibbleFired: [false, false],
    species: pickSpecies(depth, accuracy),
  };
  // One shadow breaks away and circles the bobber.
  const shadow = state.shadows[0];
  shadow.species = wait.species;
  shadow.len = 74 + wait.species.strength * 46;
  setPrompt('Wait for it… small dips are nibbles. Strike only on the plunge!');
  ui.renderMeter(state);
}

function startBite() {
  state.phase = 'bite';
  wait.biteWindow = 0.95;
  state.bobberDip = 27;
  splash(state.lineTarget.x, state.lineTarget.y, 30, 1);
  sfx.bite();
  setPrompt('NOW! Press SPACE or click to set the hook!');
  ui.renderMeter(state);
}

function missBite() {
  sfx.slip();
  ui.toast('It spat the hook and took the bait.');
  toAim('Too slow. Aim again — hold to charge your cast.');
}

function hookFish() {
  const species = wait.species;
  const entry = rollCatch(species);
  state.phase = 'fight';
  state.showBobber = false;
  fight = {
    species, entry,
    distance: 100,
    stamina: 100,
    surgeTimer: randRange(1.6, 2.6),
    surgeDir: rand() < 0.5 ? -1 : 1,
    surging: 0,
    warned: false,
    snapTimer: 0,
    slipTimer: 0,
    startX: state.lineTarget.x,
    y: state.lineTarget.y,
    leap: 0,
  };
  state.tension = 46;
  state.rodBend = 0.55;
  sfx.hook();
  splash(state.lineTarget.x, state.lineTarget.y, 42, 1.25);
  setPrompt('Hooked a ' + species.name + '! Hold to reel, release when it surges.');
  ui.toast('Hooked: ' + species.name + ' (' + species.rarity + ')');
  ui.renderMeter(state);
}

function loseFish(reason) {
  if (reason === 'snap') { sfx.snap(); ui.toast('The line snapped! Ease off in the red.'); }
  else { sfx.slip(); ui.toast('Slack line — the hook slipped free.'); }
  splash(state.hooked ? state.hooked.x : 800, VIEW.waterline + 60, 26, 1);
  toAim('It got away. Aim again — hold to charge your cast.');
}

function landFish() {
  const entry = fight.entry;
  state.log.push(entry);
  state.caughtToday += 1;
  recomputeWorth();
  const species = fight.species;
  state.phase = 'caught';
  state.hooked = {
    species, len: Math.min(238, 104 + entry.kg * 30),
    x: 742, y: 356, angle: -0.42, dir: 1, seed: entry.seed,
    mouthX: 742 + Math.min(238, 104 + entry.kg * 30) * 0.44, mouthY: 330,
  };
  state.lineTarget = { x: state.hooked.mouthX, y: state.hooked.mouthY };
  state.tension = 52;
  state.rodBend = 0.62;
  state.fightLine = '';
  splash(742, VIEW.waterline + 26, 48, 1.4);
  sfx.catchJingle(entry.rarity === 'Rare' || entry.rarity === 'Legendary');
  setPrompt('Landed! That is ' + state.caughtToday + ' caught today.');
  ui.showCatch(entry, state.caughtToday);
  ui.renderHud(state);
  ui.renderLog(state);
  ui.renderMeter(state);
  fight = null;
  save();
}

function endDay() {
  state.phase = 'dayend';
  state.bestDay = Math.max(state.bestDay, state.dayWorth);
  ui.showDayEnd(state);
  ui.setPanel('day-end', true);
  save();
}

function nextDay() {
  ui.setPanel('day-end', false);
  state.day += 1;
  state.hour = DAY.startHour + 0.4;
  state.log = state.log.filter((e) => !e.sold);
  state.caughtToday = 0;
  state.soldToday = 0;
  recomputeWorth();
  makeShadows();
  toAim('A new dawn at ' + spot().name + '. Hold to charge your cast.');
  ui.renderLog(state);
  save();
}

// ---------- shop / panels ----------
function openShop(force) {
  state.shopOpen = force !== undefined ? force : !state.shopOpen;
  ui.setPanel('shop', state.shopOpen);
  ui.setPanel('meter-box', !state.shopOpen);
  if (state.shopOpen) ui.renderShop(state);
}
function openLog(force) {
  state.logOpen = force !== undefined ? force : !state.logOpen;
  ui.setPanel('log-panel', state.logOpen);
  if (state.logOpen) ui.renderLog(state);
}
function openHelp(force) {
  state.helpOpen = force !== undefined ? force : !state.helpOpen;
  ui.setPanel('help', state.helpOpen);
}

const ui = createUi({
  onSpot(id) {
    if (state.phase !== 'aim') { ui.toast('Finish this cast first.'); return; }
    state.spotId = id;
    makeShadows();
    toAim(spot().name + ': ' + spot().blurb + ' Hold to charge.');
  },
  onBait(id) {
    if ((state.baits[id] || 0) <= 0) { ui.toast('None left — the shop sells packs of 5.'); return; }
    state.baitId = id;
    ui.renderHud(state);
  },
  onToggleShop() { openShop(); },
  onToggleLog() { openLog(); },
  onToggleHelp() { openHelp(); },
  onToggleSound() {
    state.muted = !state.muted;
    setMuted(state.muted);
    if (!state.muted) startAmbient();
    ui.renderHud(state);
  },
  onKeepCatch() {
    ui.hideCatch();
    toAim();
  },
  onNextDay() { nextDay(); },
  onSellAll() {
    const unsold = state.log.filter((e) => !e.sold);
    const value = unsold.reduce((sum, e) => sum + e.value, 0);
    if (!unsold.length) return;
    unsold.forEach((e) => { e.sold = true; });
    state.coins += value;
    state.soldToday += value;
    recomputeWorth();
    sfx.coin();
    ui.toast('Sold ' + unsold.length + ' fish for ' + value + ' coins.');
    ui.renderShop(state);
    ui.renderHud(state);
    ui.renderLog(state);
    save();
  },
  onBuyBait(id) {
    const item = BAITS.find((b) => b.id === id);
    const price = item.price * 5;
    if (state.coins < price) { sfx.denied(); return; }
    state.coins -= price;
    state.baits[id] = (state.baits[id] || 0) + 5;
    sfx.buy();
    ui.renderShop(state);
    ui.renderHud(state);
    save();
  },
  onUpgrade(kind) {
    const gear = GEAR[kind];
    const level = state.gear[kind];
    if (level >= gear.levels.length - 1) return;
    const price = gear.costs[level + 1];
    if (state.coins < price) { sfx.denied(); return; }
    state.coins -= price;
    state.gear[kind] += 1;
    sfx.buy();
    ui.toast(gear.name + ' upgraded: ' + gear.levels[state.gear[kind]]);
    refreshSweetSpot();
    ui.renderShop(state);
    ui.renderHud(state);
    save();
  },
});

// ---------- input ----------
function actionPress() {
  startAmbient();
  if (state.shopOpen || state.helpOpen || state.phase === 'dayend') return;
  if (state.phase === 'aim') {
    state.phase = 'charging';
    state.power = 0;
    state.powerDir = 1;
    refreshSweetSpot();
    setPrompt('Release inside the green to land on your mark…');
  } else if (state.phase === 'waiting') {
    // Striking at a nibble usually scares the fish off for a while.
    const nibbling = wait && wait.nibbles.some((n, i) => Math.abs(wait.t - n) < 0.45);
    if (nibbling && rand() < 0.55) {
      wait.biteIn += randRange(2, 3.4);
      wait.nibbles = wait.nibbles.map((n) => n + 2.4);
      ui.toast('Too eager — you scared it off. Wait for the plunge!');
      sfx.slip();
    } else {
      state.bobberDip = 8;
      sfx.nibble();
    }
  } else if (state.phase === 'bite') {
    hookFish();
  }
  ui.renderMeter(state);
}

function actionRelease() {
  if (state.phase === 'charging') releaseCast();
  ui.renderMeter(state);
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  if (state.phase === 'aim' || state.phase === 'charging') {
    state.aim.x = Math.min(1240, Math.max(500, pos.x));
    state.aim.y = Math.min(672, Math.max(424, pos.y));
    refreshSweetSpot();
    if (state.phase === 'aim') {
      setPrompt('Aim: ' + depthLabel(aimDepth()) + ' water at ' + spot().name +
        ' · ' + bait().name + ' — hold SPACE or mouse to charge.');
    }
  }
});
canvas.addEventListener('mousedown', (event) => {
  event.preventDefault();
  actionHeld = true;
  actionPress();
});
window.addEventListener('mouseup', () => {
  if (actionHeld) actionRelease();
  actionHeld = false;
});
canvas.addEventListener('touchstart', (event) => {
  event.preventDefault();
  const touch = event.touches[0];
  const pos = canvasPos(touch);
  state.aim.x = Math.min(1240, Math.max(500, pos.x));
  state.aim.y = Math.min(672, Math.max(424, pos.y));
  actionHeld = true;
  actionPress();
}, { passive: false });
canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  if (actionHeld) actionRelease();
  actionHeld = false;
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  keys[key] = true;
  if (key === ' ') {
    event.preventDefault();
    if (!actionHeld) { actionHeld = true; actionPress(); }
  } else if (key === 'b') openShop();
  else if (key === 'l') openLog();
  else if (key === 'h') openHelp();
  else if (key === 'm') ui && document.getElementById('btn-sound').click();
  else if (key === 'q' || key === 'e') {
    const idx = BAITS.findIndex((b) => b.id === state.baitId);
    const step = key === 'e' ? 1 : -1;
    for (let i = 1; i <= BAITS.length; i++) {
      const next = BAITS[(idx + step * i + BAITS.length * 2) % BAITS.length];
      if ((state.baits[next.id] || 0) > 0) { state.baitId = next.id; break; }
    }
    ui.renderHud(state);
  } else if (['1', '2', '3', '4'].includes(key)) {
    const target = SPOTS[Number(key) - 1];
    if (target && state.phase === 'aim') {
      state.spotId = target.id;
      makeShadows();
      toAim(spot().name + ': ' + spot().blurb + ' Hold to charge.');
    }
  } else if (key === 'enter') {
    if (state.phase === 'caught') { ui.hideCatch(); toAim(); }
    else if (state.phase === 'dayend') nextDay();
  }
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys[key] = false;
  if (key === ' ') {
    actionHeld = false;
    actionRelease();
  }
});

// ---------- per-frame updates ----------
function updateParticles(dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 620 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  for (const r of state.ripples) r.age += dt;
  state.ripples = state.ripples.filter((r) => r.age < r.life);
}

function updateShadows(dt, t) {
  state.shadows.forEach((s, i) => {
    if (state.phase === 'waiting' && i === 0 && state.lineTarget) {
      const tx = state.lineTarget.x + Math.sin(t * 0.9) * 46;
      const ty = state.lineTarget.y + 34 + Math.cos(t * 1.3) * 12;
      s.dir = tx >= s.x ? 1 : -1;
      s.x += (tx - s.x) * Math.min(1, dt * 1.4);
      s.y += (ty - s.y) * Math.min(1, dt * 1.4);
      return;
    }
    s.x += s.dir * s.speed * dt;
    s.y += Math.sin(t * 0.8 + s.phase) * 6 * dt;
    if (s.x > 1260) s.dir = -1;
    if (s.x < 480) s.dir = 1;
    s.y = Math.min(664, Math.max(VIEW.waterline + 34, s.y));
  });
}

function updateWaiting(dt) {
  wait.t += dt;
  state.bobberDip *= Math.pow(0.02, dt);
  wait.nibbles.forEach((nibbleAt, i) => {
    if (!wait.nibbleFired[i] && wait.t >= nibbleAt) {
      wait.nibbleFired[i] = true;
      state.bobberDip = 9;
      splash(state.lineTarget.x, state.lineTarget.y, 5, 0.35);
      sfx.nibble();
      setPrompt('A nibble… hold your nerve. Wait for the plunge!');
    }
  });
  if (wait.t >= wait.biteIn) startBite();
}

function updateFight(dt, t) {
  const sp = fight.species;
  const reeling = actionHeld;
  state.reeling = reeling;

  // Lean toward the surge with A / D.
  const leanInput = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  state.lean += (leanInput - state.lean) * Math.min(1, dt * 7);

  fight.surgeTimer -= dt;
  if (fight.surging > 0) {
    fight.surging -= dt;
    if (fight.surging <= 0) {
      fight.surgeTimer = randRange(1.7, 3.1) * (0.7 + fight.stamina / 160);
      fight.warned = false;
    }
  } else if (fight.surgeTimer <= 0.75 && !fight.warned) {
    fight.warned = true;
    fight.surgeDir = rand() < 0.5 ? -1 : 1;
    sfx.surge();
  } else if (fight.surgeTimer <= 0) {
    fight.surging = randRange(0.9, 1.4);
    splash(state.hooked ? state.hooked.x : fight.startX, VIEW.waterline + 40, 18, 1);
  }
  const surging = fight.surging > 0;
  const leanHelps = surging && Math.sign(state.lean) === fight.surgeDir && Math.abs(state.lean) > 0.4;

  if (reeling) {
    const gain = (11.5 + state.gear.reel * 3) * (1.22 - sp.strength * 0.4) *
      (fight.stamina < 30 ? 1.5 : 1);
    fight.distance -= gain * dt;
    let tensionGain = 10 + sp.strength * 11 + (surging ? 24 : 0);
    if (leanHelps) tensionGain *= 0.5;
    state.tension += tensionGain * dt;
    fight.stamina -= (state.tension >= 30 && state.tension <= 86 ? 8.5 : 3) *
      (1 + state.gear.reel * 0.22) * dt;
    if (t - lastReelClick > 0.09) { sfx.reelClick(); lastReelClick = t; }
  } else {
    state.tension -= 42 * dt;
    fight.distance += (surging ? 4.6 : 1.1) * sp.strength * dt;
    fight.stamina = Math.min(100, fight.stamina + 1.2 * dt);
  }
  fight.distance = Math.min(112, fight.distance);
  fight.stamina = Math.max(0, fight.stamina);
  state.tension = Math.min(100, Math.max(0, state.tension));
  state.rodBend = 0.18 + (state.tension / 100) * 0.8;

  // Danger: red tension snaps, slack during a surge slips.
  const snapLimit = 0.75 + state.gear.line * 0.45;
  if (state.tension > 92) {
    fight.snapTimer += dt;
    if (fight.snapTimer > snapLimit) { loseFish('snap'); return; }
  } else fight.snapTimer = Math.max(0, fight.snapTimer - dt * 2);
  if (state.tension < 10 && surging) {
    fight.slipTimer += dt;
    if (fight.slipTimer > 1.15) { loseFish('slip'); return; }
  } else fight.slipTimer = Math.max(0, fight.slipTimer - dt * 2);

  // Fish position: thrashes at the surface, leaps when it surges.
  const progress = 1 - fight.distance / 100;
  const fx = fight.startX + (520 - fight.startX) * progress +
    Math.sin(t * 2.6) * 26 + (surging ? fight.surgeDir * 34 : 0);
  fight.leap = surging ? Math.min(1, fight.leap + dt * 3.2) : Math.max(0, fight.leap - dt * 2.4);
  const fy = VIEW.waterline + 52 - Math.sin(fight.leap * Math.PI) * 118 +
    Math.sin(t * 7) * 5;
  const len = Math.min(238, 104 + fight.entry.kg * 30);
  state.hooked = {
    species: sp, len, x: fx, y: fy,
    angle: Math.sin(t * 5.2) * 0.34 - fight.leap * 0.5,
    dir: fight.surgeDir, seed: fight.entry.seed,
    mouthX: fx + fight.surgeDir * len * 0.44, mouthY: fy - 8,
  };
  state.lineTarget = { x: state.hooked.mouthX, y: state.hooked.mouthY };

  const staminaBar = '█'.repeat(Math.round(fight.stamina / 10)).padEnd(10, '░');
  state.fightLine =
    sp.name + ' · stamina ' + staminaBar + ' · ' +
    (surging ? (fight.surgeDir < 0 ? '◀ SURGING LEFT — lean A!' : 'SURGING RIGHT ▶ — lean D!')
      : fight.warned ? 'It is gathering itself…' : 'Reel it in — keep tension in the green.');
  setPrompt(state.tension > 86 ? 'DANGER: ease off or the line snaps!'
    : state.tension < 16 ? 'Too slack — reel to keep the hook set!'
    : 'Hold to reel · release to let it run · A/D to lean.');
  ui.renderMeter(state);

  if (fight.distance <= 2) landFish();
}

function update(dt, t) {
  updateParticles(dt);
  updateShadows(dt, t);
  if (state.shopOpen || state.helpOpen) return;

  if (state.phase === 'charging') {
    state.power += state.powerDir * 92 * dt;
    if (state.power >= 100) { state.power = 100; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
    state.rodBend = 0.1 + (state.power / 100) * 0.4;
    ui.renderMeter(state);
  } else if (state.phase === 'casting' && castAnim) {
    castAnim.t += dt;
    const f = Math.min(1, castAnim.t / castAnim.dur);
    const x = castAnim.fromX + (castAnim.toX - castAnim.fromX) * f;
    const y = castAnim.fromY + (castAnim.toY - castAnim.fromY) * f -
      Math.sin(f * Math.PI) * 150;
    state.lineTarget = { x, y };
    state.rodBend = 0.55 * (1 - f) + 0.14;
    if (f >= 1) landCast();
  } else if (state.phase === 'waiting' && wait) {
    updateWaiting(dt);
  } else if (state.phase === 'bite' && wait) {
    wait.biteWindow -= dt;
    state.bobberDip = 27 + Math.sin(t * 26) * 4;
    if (wait.biteWindow <= 0) missBite();
  } else if (state.phase === 'fight' && fight) {
    updateFight(dt, t);
  } else if (state.phase === 'caught' && state.hooked) {
    state.hooked.y = 356 + Math.sin(t * 3.2) * 7;
    state.hooked.angle = -0.42 + Math.sin(t * 4.4) * 0.09;
    state.lineTarget = { x: state.hooked.mouthX, y: state.hooked.y - 26 };
  }
}

// ---------- screenshot poses (real renders of this same code) ----------
function seedLog(entries) {
  state.log = entries;
  state.caughtToday = entries.length;
  recomputeWorth();
}

function applyShotPose(mode) {
  makeShadows();
  if (mode === 'cover') {
    state.hour = 18.55;
    state.spotId = 'lilies';
    state.baitId = 'glow';
    state.coins = 86;
    state.gear = { rod: 1, line: 1, reel: 1 };
    seedLog([
      { name: 'Bluegill', rarity: 'Common', kg: 0.32, cm: 21, value: 8, sold: false, when: '16:48', seed: 11 },
      { name: 'Largemouth Bass', rarity: 'Uncommon', kg: 1.84, cm: 44, value: 92, sold: false, when: '17:26', seed: 23 },
      { name: 'Rainbow Trout', rarity: 'Uncommon', kg: 0.96, cm: 38, value: 46, sold: false, when: '18:04', seed: 37 },
    ]);
    const koi = SPECIES.find((s) => s.id === 'koi');
    state.phase = 'fight';
    state.tension = 68;
    state.rodBend = 0.78;
    state.lean = 0.55;
    state.reeling = true;
    state.hooked = {
      species: koi, len: 246, x: 806, y: 402, angle: -0.48, dir: 1, seed: 99,
      mouthX: 914, mouthY: 352,
    };
    state.lineTarget = { x: 914, y: 352 };
    setPrompt('Hold to reel — release when it surges!');
    state.fightLine = 'Golden Koi · stamina ██████░░░░ · SURGING RIGHT ▶ — lean D!';
    splash(806, VIEW.waterline + 44, 46, 1.35);
    openLog(true);
  } else if (mode === 'aim') {
    state.hour = 6.45;
    state.spotId = 'reeds';
    state.baitId = 'cricket';
    state.coins = 40;
    state.aim = { x: 918, y: 540 };
    state.phase = 'charging';
    state.power = 57;
    refreshSweetSpot();
    setPrompt('Release inside the green to land on your mark…');
    state.fightLine = 'Dawn at the Reed Shallows — crickets for the surface feeders.';
  } else if (mode === 'catch') {
    state.hour = 17.3;
    state.spotId = 'pilings';
    state.baitId = 'lure';
    state.coins = 64;
    state.gear = { rod: 1, line: 0, reel: 1 };
    seedLog([
      { name: 'Yellow Perch', rarity: 'Common', kg: 0.41, cm: 26, value: 12, sold: true, when: '15:12', seed: 5 },
      { name: 'Bluegill', rarity: 'Common', kg: 0.28, cm: 20, value: 7, sold: true, when: '15:50', seed: 8 },
      { name: 'Northern Pike', rarity: 'Rare', kg: 2.64, cm: 71, value: 162, sold: false, when: '16:31', seed: 17 },
      { name: 'Largemouth Bass', rarity: 'Uncommon', kg: 2.18, cm: 48, value: 109, sold: false, when: '17:18', seed: 41 },
    ]);
    state.soldToday = 19;
    recomputeWorth();
    const bass = SPECIES.find((s) => s.id === 'bass');
    state.phase = 'caught';
    state.tension = 54;
    state.rodBend = 0.64;
    state.hooked = {
      species: bass, len: 196, x: 664, y: 348, angle: -0.44, dir: 1, seed: 41,
      mouthX: 750, mouthY: 312,
    };
    state.lineTarget = { x: 750, y: 312 };
    setPrompt('Landed! That is 4 caught today.');
    splash(664, VIEW.waterline + 30, 44, 1.3);
    ui.showCatch(state.log[state.log.length - 1], state.caughtToday);
  } else if (mode === 'shop') {
    state.hour = 19.65;
    state.spotId = 'channel';
    state.baitId = 'glow';
    state.coins = 214;
    state.gear = { rod: 1, line: 1, reel: 0 };
    state.bestDay = 286;
    seedLog([
      { name: 'Channel Catfish', rarity: 'Rare', kg: 3.42, cm: 66, value: 151, sold: false, when: '19:02', seed: 61 },
      { name: 'Moon Eel', rarity: 'Legendary', kg: 1.37, cm: 58, value: 237, sold: false, when: '19:39', seed: 73 },
    ]);
    setPrompt('The bucket is heavy. Sell, restock, upgrade.');
    openLog(true);
    openShop(true);
  }
  ui.renderHud(state);
  ui.renderLog(state);
  ui.renderMeter(state);
}

// ---------- boot ----------
load();
makeShadows();
refreshSweetSpot();
if (shotMode) {
  applyShotPose(shotMode);
  drawScene(ctx, state, 12.34);
} else {
  toAim('Dawn at the dock. Aim with the mouse, hold SPACE or mouse to charge.');
  ui.renderHud(state);
  ui.renderLog(state);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now / 1000);
    drawScene(ctx, state, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
