// Scene painter: sky, water, dock, angler, rod and line.
// The palette follows the in-game clock, so dawn and dusk look different.

import { VIEW } from './config.js';
import { drawFish } from './fish-art.js';

const W = VIEW.width;
const H = VIEW.height;
const WL = VIEW.waterline;

const SKY_KEYS = [
  { h: 5.5, top: '#3a4a7a', mid: '#c97a6a', low: '#f2b183', waterTop: '#5a7a96', waterBot: '#22384c', sun: '#ffb37a' },
  { h: 7.5, top: '#6ab4e8', mid: '#a8d4f0', low: '#fdeec9', waterTop: '#4e96b8', waterBot: '#1e4a66', sun: '#fff2b0' },
  { h: 12, top: '#3a8fd8', mid: '#8ac8ee', low: '#dff2f8', waterTop: '#2e86b0', waterBot: '#16425e', sun: '#fff8d0' },
  { h: 16.5, top: '#4a92d0', mid: '#9cc4e2', low: '#f8e3b0', waterTop: '#3a84a4', waterBot: '#1a4258', sun: '#ffe9a0' },
  { h: 18.6, top: '#5a5a9e', mid: '#d97e5a', low: '#ffb36a', waterTop: '#7a6a8e', waterBot: '#26324e', sun: '#ff9a4e' },
  { h: 20, top: '#2c2c5e', mid: '#7a4a7e', low: '#d97a6a', waterTop: '#3e4470', waterBot: '#141e38', sun: '#ff8a5e' },
  { h: 22.5, top: '#0c142e', mid: '#1c2a52', low: '#2e3e66', waterTop: '#1c3050', waterBot: '#081426', sun: '#e8ecff' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

export function paletteAt(hour) {
  const keys = SKY_KEYS;
  if (hour <= keys[0].h) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    if (hour <= keys[i].h) {
      const a = keys[i - 1];
      const b = keys[i];
      const t = (hour - a.h) / (b.h - a.h);
      const out = { h: hour };
      for (const k of ['top', 'mid', 'low', 'waterTop', 'waterBot', 'sun']) out[k] = mixHex(a[k], b[k], t);
      return out;
    }
  }
  return keys[keys.length - 1];
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function drawSky(ctx, pal, hour, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, WL);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WL + 2);

  // Sun travels an arc; after dusk the moon takes over.
  const dayT = Math.min(1, Math.max(0, (hour - 5.8) / 14.4));
  const sunX = 180 + dayT * 920;
  const sunY = WL - 30 - Math.sin(dayT * Math.PI) * 270;
  if (hour < 20.2) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255,214,140,0.85)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  }
  if (hour > 19.4) {
    const moonA = Math.min(1, (hour - 19.4) / 1.2);
    ctx.save();
    ctx.globalAlpha = moonA;
    ctx.fillStyle = '#eef1ff';
    ctx.beginPath(); ctx.arc(1085, 92, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.arc(1072, 84, 23, 0, Math.PI * 2); ctx.fill();
    const rand = seededRand(4242);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const x = rand() * W;
      const y = rand() * (WL - 90);
      ctx.globalAlpha = moonA * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i)));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  // Drifting clouds.
  ctx.save();
  ctx.fillStyle = hour > 19 ? 'rgba(40,36,72,0.5)' : 'rgba(255,255,255,0.58)';
  const clouds = [[210, 84, 1], [560, 58, 0.75], [880, 110, 1.15], [1140, 66, 0.65]];
  for (let i = 0; i < clouds.length; i++) {
    const [cx, cy, s] = clouds[i];
    const x = ((cx + t * (4 + i * 1.6)) % (W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(x, cy, 74 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 44 * s, cy + 7 * s, 46 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 48 * s, cy + 6 * s, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Far shore: layered hills and a pine treeline.
  ctx.fillStyle = hour > 19 ? '#232c52' : '#6a8aa8';
  ctx.beginPath();
  ctx.moveTo(0, WL);
  ctx.quadraticCurveTo(240, WL - 128, 520, WL - 62);
  ctx.quadraticCurveTo(820, WL - 150, 1080, WL - 78);
  ctx.quadraticCurveTo(1200, WL - 52, W, WL - 66);
  ctx.lineTo(W, WL);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hour > 19 ? '#161e3e' : '#3e6a54';
  ctx.beginPath();
  ctx.moveTo(0, WL);
  const rand = seededRand(991);
  for (let x = 0; x <= W; x += 26) {
    const peak = WL - 34 - rand() * 46 - Math.sin(x * 0.004) * 16;
    ctx.lineTo(x + 13, peak);
    ctx.lineTo(x + 26, WL - 18 - rand() * 12);
  }
  ctx.lineTo(W, WL);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, pal, hour, t) {
  const grad = ctx.createLinearGradient(0, WL, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(1, pal.waterBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WL, W, H - WL);

  // Sun glitter path.
  if (hour < 20.2) {
    const dayT = Math.min(1, Math.max(0, (hour - 5.8) / 14.4));
    const sunX = 180 + dayT * 920;
    ctx.save();
    ctx.globalAlpha = 0.5;
    const rand = seededRand(777);
    for (let i = 0; i < 70; i++) {
      const y = WL + 8 + rand() * 210;
      const spread = 26 + (y - WL) * 0.55;
      const x = sunX + (rand() - 0.5) * spread * 2 + Math.sin(t * 2 + i * 1.7) * 7;
      const w = 12 + rand() * 34 * (0.4 + (y - WL) / 220);
      ctx.fillStyle = i % 3 ? 'rgba(255,214,140,0.55)' : 'rgba(255,255,255,0.6)';
      ctx.fillRect(x - w / 2, y, w, 2.4);
    }
    ctx.restore();
  }

  // Moving wave strokes, denser near the surface.
  ctx.save();
  ctx.lineWidth = 2;
  for (let row = 0; row < 15; row++) {
    const y = WL + 12 + row * 21 + Math.sin(t * 1.1 + row) * 2;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.16 - row * 0.008) + ')';
    ctx.beginPath();
    for (let x = -20; x < W + 20; x += 14) {
      const yy = y + Math.sin(x * 0.018 + t * (1.2 + row * 0.06) + row * 2.1) * 2.6;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Bright waterline.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, WL - 1, W, 2);
}

function drawSpotProps(ctx, spotId, t, hour) {
  const dark = hour > 19.5;
  if (spotId === 'reeds') {
    const rand = seededRand(31337);
    for (let i = 0; i < 46; i++) {
      const x = 470 + rand() * 790;
      const baseY = WL + 16 + rand() * 120;
      const hgt = 52 + rand() * 78;
      const sway = Math.sin(t * 1.3 + i * 1.3) * 5;
      ctx.strokeStyle = dark ? '#2c4a3a' : '#4e7d46';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + sway * 0.4, baseY - hgt * 0.6, x + sway, baseY - hgt);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = dark ? '#4a3826' : '#7a5a34';
        ctx.beginPath();
        ctx.ellipse(x + sway, baseY - hgt - 8, 4.5, 13, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (spotId === 'lilies') {
    const rand = seededRand(5150);
    for (let i = 0; i < 30; i++) {
      const x = 500 + rand() * 740;
      const y = WL + 26 + rand() * 200;
      const r = 13 + rand() * 17;
      const bob = Math.sin(t * 1.4 + i * 2) * 2;
      ctx.fillStyle = dark ? '#2c5a44' : '#3f8a5c';
      ctx.beginPath();
      ctx.moveTo(x, y + bob);
      ctx.ellipse(x, y + bob, r, r * 0.42, 0, 0.45, Math.PI * 2 - 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (i % 6 === 0) {
        ctx.fillStyle = '#f2a8c0';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * 6, y + bob + Math.sin(a) * 4 - 3, 6, 3.6, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f8d86a';
        ctx.beginPath(); ctx.arc(x, y + bob - 3, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (spotId === 'pilings') {
    const posts = [560, 700, 858, 1024, 1170];
    for (let i = 0; i < posts.length; i++) {
      const x = posts[i];
      const top = WL - 58 - (i % 3) * 22;
      ctx.fillStyle = dark ? '#3a2e24' : '#6a5138';
      ctx.fillRect(x - 13, top, 26, WL + 150 - top);
      ctx.fillStyle = dark ? '#4a3a2c' : '#82664a';
      ctx.fillRect(x - 15, top - 7, 30, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 5, top + 8); ctx.lineTo(x - 5, WL + 120); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 6, top + 8); ctx.lineTo(x + 6, WL + 90); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(x, WL + 96, 30 + Math.sin(t * 2 + i) * 5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Deep channel marker buoys.
    for (const bx of [620, 920, 1180]) {
      const bob = Math.sin(t * 1.8 + bx) * 4;
      ctx.fillStyle = '#c94a3a';
      ctx.beginPath();
      ctx.moveTo(bx - 17, WL + 44 + bob);
      ctx.lineTo(bx + 17, WL + 44 + bob);
      ctx.lineTo(bx + 9, WL + 14 + bob);
      ctx.lineTo(bx - 9, WL + 14 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4f0e4';
      ctx.fillRect(bx - 13, WL + 30 + bob, 26, 7);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bx, WL + 50 + bob, 34 + Math.sin(t * 2.2 + bx) * 6, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawDock(ctx, hour) {
  const dark = hour > 19.5;
  const deckY = 468;
  // Posts.
  ctx.fillStyle = dark ? '#33291f' : '#5d4630';
  for (const x of [36, 150, 264, 378]) ctx.fillRect(x, deckY, 20, 190);
  // Deck planks with perspective.
  ctx.fillStyle = dark ? '#4a3a2a' : '#8a6a48';
  ctx.beginPath();
  ctx.moveTo(-10, deckY);
  ctx.lineTo(452, deckY - 14);
  ctx.lineTo(470, deckY + 26);
  ctx.lineTo(-10, deckY + 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,14,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 52;
    ctx.beginPath();
    ctx.moveTo(x, deckY + 2 - i * 1.4);
    ctx.lineTo(x + 14, deckY + 38 - i * 1.4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(-10, deckY - 2, 464, 5);

  // Tackle box, bucket and a lantern that glows after dusk.
  ctx.fillStyle = '#3f7d6a';
  ctx.fillRect(66, deckY - 34, 62, 34);
  ctx.fillStyle = '#2f5f50';
  ctx.fillRect(66, deckY - 40, 62, 9);
  ctx.strokeStyle = '#24473c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(97, deckY - 40, 13, Math.PI, 0); ctx.stroke();

  ctx.fillStyle = '#b8c0c6';
  ctx.beginPath();
  ctx.moveTo(352, deckY - 12);
  ctx.lineTo(398, deckY - 12);
  ctx.lineTo(390, deckY + 22);
  ctx.lineTo(360, deckY + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7ab8d8';
  ctx.beginPath(); ctx.ellipse(375, deckY - 11, 22, 5, 0, 0, Math.PI * 2); ctx.fill();

  if (dark || hour > 18.2) {
    const glow = ctx.createRadialGradient(300, deckY - 66, 4, 300, deckY - 66, 110);
    glow.addColorStop(0, 'rgba(255,196,96,0.8)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(180, deckY - 186, 240, 240);
  }
  ctx.strokeStyle = '#3a3a42';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(300, deckY - 4); ctx.lineTo(300, deckY - 92); ctx.stroke();
  ctx.fillStyle = hour > 18.2 ? '#ffd88a' : '#d8d4c2';
  ctx.fillRect(288, deckY - 88, 24, 30);
  ctx.strokeStyle = '#3a3a42';
  ctx.lineWidth = 3;
  ctx.strokeRect(288, deckY - 88, 24, 30);
}

// Returns the rod tip position so the line can be drawn to the bobber.
function drawAngler(ctx, state, t) {
  const lean = state.lean || 0;
  const bend = state.rodBend || 0;
  const hipX = 238 + lean * 14;
  const hipY = 402;
  const shoulderX = 246 + lean * 22;
  const shoulderY = 332;
  const deckY = 462;

  // Legs and boots.
  ctx.strokeStyle = '#3e4a5e';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX - 4, hipY); ctx.lineTo(224, deckY - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 8, hipY); ctx.lineTo(272, deckY - 8); ctx.stroke();
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(206, deckY - 12, 34, 11);
  ctx.fillRect(258, deckY - 12, 34, 11);

  // Jacket torso.
  ctx.strokeStyle = '#c96a3a';
  ctx.lineWidth = 34;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(shoulderX, shoulderY); ctx.stroke();
  ctx.strokeStyle = '#a8542c';
  ctx.lineWidth = 34;
  ctx.beginPath(); ctx.moveTo(hipX, hipY + 4); ctx.lineTo(hipX + 4, hipY - 16); ctx.stroke();

  // Head, cap and a cheerful face in profile.
  const headX = shoulderX + 8;
  const headY = shoulderY - 34;
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(headX, headY, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e5a4e';
  ctx.beginPath(); ctx.arc(headX - 2, headY - 6, 22, Math.PI * 0.95, Math.PI * 2.02); ctx.fill();
  ctx.fillRect(headX + 8, headY - 13, 30, 7);
  ctx.fillStyle = '#26221e';
  ctx.beginPath(); ctx.arc(headX + 11, headY + 1, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(headX + 10, headY + 8, 7, 0.15, Math.PI * 0.75); ctx.stroke();

  // Rod: butt at the hands, tip pulled toward the fish by `bend`.
  const handX = shoulderX + 44;
  const handY = shoulderY + 34;
  const restTipX = 512;
  const restTipY = 196;
  const tipX = restTipX - bend * 130 + lean * 36;
  const tipY = restTipY + bend * 92;
  const midX = (handX + tipX) / 2 + 26;
  const midY = (handY + tipY) / 2 - 30 + bend * 46;

  ctx.strokeStyle = '#4a3626';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(handX - 34, handY + 20); ctx.lineTo(handX + 12, handY - 4); ctx.stroke();
  ctx.strokeStyle = '#7a4a2e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,230,210,0.85)';
  ctx.lineWidth = 1.6;
  for (const f of [0.34, 0.55, 0.75, 0.9]) {
    const gx = (1 - f) * (1 - f) * handX + 2 * (1 - f) * f * midX + f * f * tipX;
    const gy = (1 - f) * (1 - f) * handY + 2 * (1 - f) * f * midY + f * f * tipY;
    ctx.beginPath(); ctx.arc(gx, gy + 5, 4.4 - f * 1.6, 0, Math.PI * 2); ctx.stroke();
  }

  // Reel.
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.arc(handX + 16, handY + 15, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6068';
  ctx.beginPath(); ctx.arc(handX + 16, handY + 15, 5.5, 0, Math.PI * 2); ctx.fill();
  const crank = t * (state.reeling ? 14 : 0.6);
  ctx.strokeStyle = '#3e444c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(handX + 16, handY + 15);
  ctx.lineTo(handX + 16 + Math.cos(crank) * 17, handY + 15 + Math.sin(crank) * 17);
  ctx.stroke();

  // Arms reaching to the rod.
  ctx.strokeStyle = '#c96a3a';
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(shoulderX + 6, shoulderY + 10); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 2, shoulderY + 16); ctx.lineTo(handX - 16, handY + 14); ctx.stroke();
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(handX, handY, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(handX - 16, handY + 14, 8, 0, Math.PI * 2); ctx.fill();

  return { x: tipX, y: tipY };
}

function drawLineAndBobber(ctx, tip, state, t) {
  const target = state.lineTarget;
  if (!target) return;
  const tension = state.tension ?? 18;
  const sag = Math.max(4, 90 - tension * 0.95);
  const midX = (tip.x + target.x) / 2;
  const midY = Math.max(tip.y, target.y) + sag * 0.55;
  ctx.strokeStyle = tension > 86 ? 'rgba(255,120,100,0.95)' : 'rgba(245,248,250,0.88)';
  ctx.lineWidth = tension > 86 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();

  if (state.showBobber) {
    const dip = state.bobberDip || 0;
    const bobY = target.y + Math.sin(t * 2.4) * 2.4 + dip;
    ctx.save();
    ctx.translate(target.x, bobY);
    ctx.rotate(Math.sin(t * 2.1) * 0.14 + dip * 0.012);
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.arc(0, 2, 10, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#d84a3a';
    ctx.beginPath(); ctx.arc(0, 2, 10, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.8, -17, 3.6, 11);
    ctx.fillStyle = '#f8d86a';
    ctx.beginPath(); ctx.arc(0, -18, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y + 9, 20 + Math.sin(t * 2.6) * 5 + dip * 1.4, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRipplesAndParticles(ctx, state) {
  for (const r of state.ripples || []) {
    ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 0.55 * (1 - r.age / r.life)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8 + r.age * 46, 3 + r.age * 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of state.particles || []) {
    ctx.fillStyle = 'rgba(235,248,255,' + Math.max(0, 0.9 * (1 - p.age / p.life)) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAimTarget(ctx, state, t) {
  if ((state.phase !== 'aim' && state.phase !== 'charging') || !state.aim) return;
  const { x, y } = state.aim;
  const pulse = 1 + Math.sin(t * 4) * 0.08;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,232,150,0.95)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.ellipse(x, y, 54 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(x, y, 20, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe896';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// state: the whole game state from main.js. t: seconds, for animation.
export function drawScene(ctx, state, t) {
  const pal = paletteAt(state.hour);
  drawSky(ctx, pal, state.hour, t);
  drawWater(ctx, pal, state.hour, t);
  drawSpotProps(ctx, state.spotId, t, state.hour);

  // Fish shadows cruising under the surface.
  for (const s of state.shadows || []) {
    ctx.save();
    ctx.translate(s.x, s.y);
    drawFish(ctx, s.species, s.len, { silhouette: true, flip: s.dir < 0, wag: t * 6 + s.phase });
    ctx.restore();
  }

  drawAimTarget(ctx, state, t);
  drawRipplesAndParticles(ctx, state);
  drawDock(ctx, state.hour);
  const tip = drawAngler(ctx, state, t);

  // The hooked fish, leaping or thrashing at the surface.
  if (state.hooked) {
    const h = state.hooked;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    drawFish(ctx, h.species, h.len, {
      flip: h.dir < 0, wag: t * 16, seed: h.seed, mouthOpen: true,
    });
    ctx.restore();
    // Hook glint at the mouth.
    ctx.fillStyle = '#e8ecf0';
    ctx.beginPath(); ctx.arc(h.mouthX, h.mouthY, 3.6, 0, Math.PI * 2); ctx.fill();
  }

  drawLineAndBobber(ctx, tip, state, t);

  // Bite alert.
  if (state.phase === 'bite' && state.lineTarget) {
    const bx = state.lineTarget.x;
    const by = state.lineTarget.y - 74 + Math.sin(t * 14) * 5;
    ctx.save();
    ctx.fillStyle = '#d84a3a';
    ctx.beginPath(); ctx.arc(bx, by, 25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', bx, by + 2);
    ctx.restore();
  }

  // Soft vignette to keep the eye on the water.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,12,24,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
