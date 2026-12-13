// DOM interface: HUD, spot/bait chips, catch log, shop and cards.
// The canvas paints the lake; this file paints everything you can click.

import { SPOTS, BAITS, GEAR, phaseName, formatClock } from './config.js';
import { rarityColor } from './fish-art.js';

const el = (id) => document.getElementById(id);

export function createUi(handlers) {
  const spotsBox = el('spots');
  const baitsBox = el('baits');

  for (const spot of SPOTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'spot-chip';
    btn.dataset.spot = spot.id;
    btn.style.borderLeftColor = spot.accent;
    btn.textContent = spot.key + ' · ' + spot.name;
    btn.title = spot.blurb;
    btn.addEventListener('click', () => handlers.onSpot(spot.id));
    spotsBox.appendChild(btn);
  }
  for (const bait of BAITS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bait-chip';
    btn.dataset.bait = bait.id;
    btn.addEventListener('click', () => handlers.onBait(bait.id));
    baitsBox.appendChild(btn);
  }

  el('btn-shop').addEventListener('click', () => handlers.onToggleShop());
  el('btn-log').addEventListener('click', () => handlers.onToggleLog());
  el('btn-help').addEventListener('click', () => handlers.onToggleHelp());
  el('btn-sound').addEventListener('click', () => handlers.onToggleSound());
  el('btn-close-shop').addEventListener('click', () => handlers.onToggleShop());
  el('btn-close-help').addEventListener('click', () => handlers.onToggleHelp());
  el('btn-keep').addEventListener('click', () => handlers.onKeepCatch());
  el('btn-next-day').addEventListener('click', () => handlers.onNextDay());

  let toastTimer = 0;

  function toast(text) {
    const box = el('toast');
    box.textContent = text;
    box.classList.remove('hidden');
    el('sr-status').textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add('hidden'), 2600);
  }

  function renderHud(state) {
    el('hud-clock').textContent =
      'Day ' + state.day + ' · ' + formatClock(state.hour) + ' · ' + phaseName(state.hour);
    el('hud-caught').textContent = 'Caught ' + state.caughtToday + ' today';
    el('hud-coins').textContent = 'Coins ' + state.coins;
    el('hud-worth').textContent = 'Day worth ' + state.dayWorth + 'c';
    el('btn-sound').innerHTML = (state.muted ? 'Muted ' : 'Sound ') + '<kbd>M</kbd>';
    for (const chip of spotsBox.children) {
      chip.classList.toggle('active', chip.dataset.spot === state.spotId);
    }
    for (const chip of baitsBox.children) {
      const bait = BAITS.find((b) => b.id === chip.dataset.bait);
      const count = state.baits[bait.id] || 0;
      chip.innerHTML = bait.name + ' <span class="count">×' + count + '</span>';
      chip.classList.toggle('active', bait.id === state.baitId);
      chip.disabled = count <= 0 && bait.id !== state.baitId;
    }
    el('gear-line').textContent =
      GEAR.rod.levels[state.gear.rod] + ' · ' +
      GEAR.line.levels[state.gear.line] + ' · ' +
      GEAR.reel.levels[state.gear.reel];
  }

  function renderMeter(state) {
    const fill = el('meter-fill');
    const sweet = el('meter-sweet');
    const label = el('meter-label');
    el('prompt').textContent = state.prompt;
    el('fight-line').textContent = state.fightLine || '';
    if (state.phase === 'charging' || state.phase === 'aim') {
      fill.style.width = state.power + '%';
      sweet.style.left = state.sweet[0] + '%';
      sweet.style.width = (state.sweet[1] - state.sweet[0]) + '%';
      sweet.style.display = 'block';
      label.textContent = state.phase === 'charging' ? 'CAST POWER' : '';
    } else if (state.phase === 'fight' || state.phase === 'bite') {
      fill.style.width = Math.round(state.tension) + '%';
      sweet.style.left = '35%';
      sweet.style.width = '45%';
      sweet.style.display = 'block';
      label.textContent = 'LINE TENSION';
    } else {
      fill.style.width = '0%';
      sweet.style.display = 'none';
      label.textContent = '';
    }
  }

  function renderLog(state) {
    const box = el('log-entries');
    box.innerHTML = '';
    if (!state.log.length) {
      box.innerHTML = '<div class="log-empty">Nothing yet. The lake is waiting.</div>';
    }
    for (const entry of state.log.slice(-7).reverse()) {
      const row = document.createElement('div');
      row.className = 'log-row';
      row.innerHTML =
        '<div><span class="fish-name" style="color:' + rarityColor(entry.rarity) + '">' +
        entry.name + '</span><div class="fish-meta">' +
        entry.kg.toFixed(2) + ' kg · ' + entry.cm + ' cm · ' + entry.when + '</div></div>' +
        '<div class="fish-value">' + entry.value + 'c' + (entry.sold ? ' ✓' : '') + '</div>';
      box.appendChild(row);
    }
    const unsold = state.log.filter((e) => !e.sold).reduce((sum, e) => sum + e.value, 0);
    el('log-total').innerHTML =
      'In the bucket: ' + unsold + 'c<br>Day worth so far: ' + state.dayWorth + 'c' +
      (state.bestDay ? '<br>Best day: ' + state.bestDay + 'c' : '');
  }

  function shopRow(name, note, priceText, buttonText, disabled, onClick) {
    const row = document.createElement('div');
    row.className = 'shop-row';
    row.innerHTML =
      '<div class="grow"><div class="item-name">' + name + '</div>' +
      '<div class="item-note">' + note + '</div></div>' +
      '<div class="price">' + priceText + '</div>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = buttonText;
    btn.disabled = disabled;
    btn.addEventListener('click', onClick);
    row.appendChild(btn);
    return row;
  }

  function renderShop(state) {
    const body = el('shop-body');
    body.innerHTML = '';
    const unsold = state.log.filter((e) => !e.sold);
    const unsoldValue = unsold.reduce((sum, e) => sum + e.value, 0);

    const sellHead = document.createElement('div');
    sellHead.className = 'shop-section';
    sellHead.textContent = 'Sell · you hold ' + state.coins + ' coins';
    body.appendChild(sellHead);
    body.appendChild(shopRow(
      'Bucket of fish ×' + unsold.length,
      unsold.length ? 'Today\'s catch, still flapping.' : 'Empty. Go catch something first.',
      unsoldValue + 'c', 'Sell all', unsold.length === 0,
      () => handlers.onSellAll(),
    ));

    const baitHead = document.createElement('div');
    baitHead.className = 'shop-section';
    baitHead.textContent = 'Bait (pack of 5)';
    body.appendChild(baitHead);
    for (const bait of BAITS) {
      const price = bait.price * 5;
      body.appendChild(shopRow(
        bait.name + ' ×' + (state.baits[bait.id] || 0),
        bait.note, price + 'c', 'Buy 5',
        state.coins < price,
        () => handlers.onBuyBait(bait.id),
      ));
    }

    const gearHead = document.createElement('div');
    gearHead.className = 'shop-section';
    gearHead.textContent = 'Gear upgrades';
    body.appendChild(gearHead);
    for (const kind of ['rod', 'line', 'reel']) {
      const gear = GEAR[kind];
      const level = state.gear[kind];
      const maxed = level >= gear.levels.length - 1;
      const price = maxed ? 0 : gear.costs[level + 1];
      body.appendChild(shopRow(
        gear.name + ': ' + gear.levels[level],
        maxed ? 'Top of the line. Nothing better on the shelf.'
          : 'Next: ' + gear.levels[level + 1] + ' — ' + gear.note,
        maxed ? 'MAX' : price + 'c',
        maxed ? 'Maxed' : 'Upgrade',
        maxed || state.coins < price,
        () => handlers.onUpgrade(kind),
      ));
    }
  }

  function showCatch(entry, caughtToday) {
    el('catch-rarity').textContent = entry.rarity + ' catch';
    el('catch-rarity').style.color = rarityColor(entry.rarity);
    el('catch-name').textContent = entry.name;
    el('catch-stats').innerHTML =
      '<b>' + entry.kg.toFixed(2) + ' kg</b> · ' + entry.cm + ' cm<br>' +
      'Worth <b>' + entry.value + ' coins</b> at the shop';
    el('catch-count').textContent = 'That makes ' + caughtToday + ' caught today.';
    el('catch-card').classList.remove('hidden');
  }

  function hideCatch() {
    el('catch-card').classList.add('hidden');
  }

  function showDayEnd(state) {
    el('day-end-title').textContent = 'Day ' + state.day + ' done';
    const best = state.log.reduce((a, e) => (!a || e.value > a.value ? e : a), null);
    el('day-end-stats').innerHTML =
      'Caught <b>' + state.caughtToday + ' fish</b><br>' +
      (best ? 'Best: <b>' + best.name + '</b> (' + best.kg.toFixed(2) + ' kg, ' + best.value + 'c)<br>' : '') +
      'Day worth <b>' + state.dayWorth + 'c</b>' +
      (state.dayWorth >= state.bestDay && state.dayWorth > 0 ? ' — a new best day!' : '') +
      '<br>Coins in pocket: <b>' + state.coins + '</b>';
    el('day-end').classList.remove('hidden');
  }

  function setPanel(id, visible) {
    el(id).classList.toggle('hidden', !visible);
  }

  return { toast, renderHud, renderMeter, renderLog, renderShop, showCatch, hideCatch, showDayEnd, setPanel };
}
