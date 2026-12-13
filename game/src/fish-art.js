// Procedural fish drawing: one painter, eight species looks.
// A fish is drawn facing +x, centred on (0,0), `len` pixels long.

function bodyPath(ctx, len, fat) {
  const h = len * fat;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.bezierCurveTo(len * 0.28, -h, -len * 0.18, -h * 0.92, -len * 0.38, -h * 0.28);
  ctx.lineTo(-len * 0.38, h * 0.28);
  ctx.bezierCurveTo(-len * 0.18, h * 0.92, len * 0.28, h, len * 0.5, 0);
  ctx.closePath();
}

function tailPath(ctx, len, fat, wag) {
  const h = len * fat;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.52, -h * 0.5 + wag, -len * 0.62, -h * 1.05 + wag);
  ctx.quadraticCurveTo(-len * 0.5, wag * 0.4, -len * 0.62, h * 1.05 + wag);
  ctx.quadraticCurveTo(-len * 0.52, h * 0.5 + wag, -len * 0.36, 0);
  ctx.closePath();
}

function drawPattern(ctx, species, len, fat, seed) {
  const h = len * fat;
  ctx.save();
  bodyPath(ctx, len, fat);
  ctx.clip();
  if (species.pattern === 'bars') {
    ctx.fillStyle = species.mark;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) {
      const x = len * (0.22 - i * 0.14);
      ctx.beginPath();
      ctx.ellipse(x, 0, len * 0.045, h * 1.05, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'stripe') {
    ctx.strokeStyle = species.mark;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = h * 0.34;
    ctx.beginPath();
    ctx.moveTo(len * 0.48, h * 0.05);
    ctx.quadraticCurveTo(0, -h * 0.12, -len * 0.4, h * 0.02);
    ctx.stroke();
  } else if (species.pattern === 'speckle') {
    ctx.fillStyle = species.mark;
    ctx.globalAlpha = 0.75;
    let s = seed * 7919 + 13;
    const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const x = (rand() - 0.42) * len * 0.9;
      const y = (rand() - 0.5) * h * 1.5;
      ctx.beginPath();
      ctx.arc(x, y, len * (0.012 + rand() * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
    if (species.id === 'trout') {
      ctx.strokeStyle = '#d97e8a';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = h * 0.4;
      ctx.beginPath();
      ctx.moveTo(len * 0.45, h * 0.18);
      ctx.quadraticCurveTo(0, h * 0.02, -len * 0.38, h * 0.14);
      ctx.stroke();
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = species.mark;
    ctx.globalAlpha = 0.8;
    const spots = [[0.24, -0.3, 0.16], [-0.02, 0.28, 0.2], [-0.26, -0.22, 0.14], [0.08, -0.55, 0.11]];
    for (const [fx, fy, fr] of spots) {
      ctx.beginPath();
      ctx.ellipse(len * fx, h * fy, len * fr, h * fr * 1.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'eel') {
    ctx.strokeStyle = species.mark;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.max(2, h * 0.16);
    ctx.setLineDash([len * 0.05, len * 0.045]);
    ctx.beginPath();
    ctx.moveTo(len * 0.46, 0);
    ctx.quadraticCurveTo(0, -h * 0.25, -len * 0.42, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// opts: { flip, wag (tail phase), silhouette, seed, mouthOpen }
export function drawFish(ctx, species, len, opts = {}) {
  const fat = species.pattern === 'eel' ? 0.13 : species.id === 'bluegill' ? 0.34 : 0.24;
  const wag = Math.sin(opts.wag || 0) * len * 0.05;
  ctx.save();
  if (opts.flip) ctx.scale(-1, 1);
  ctx.rotate(Math.sin((opts.wag || 0) * 0.5) * 0.04);

  const bodyCol = opts.silhouette ? 'rgba(18,38,54,0.38)' : species.body;
  const bellyCol = opts.silhouette ? 'rgba(18,38,54,0.38)' : species.belly;
  const finCol = opts.silhouette ? 'rgba(18,38,54,0.34)' : species.fin;

  // Tail and dorsal fin behind the body.
  ctx.fillStyle = finCol;
  tailPath(ctx, len, fat, wag);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -len * fat * 0.82);
  ctx.quadraticCurveTo(-len * 0.05, -len * fat * 1.5, -len * 0.3, -len * fat * 0.72);
  ctx.quadraticCurveTo(-len * 0.05, -len * fat * 0.95, len * 0.16, -len * fat * 0.82);
  ctx.fill();

  // Body with a belly gradient.
  const grad = ctx.createLinearGradient(0, -len * fat, 0, len * fat);
  grad.addColorStop(0, bodyCol);
  grad.addColorStop(0.62, bodyCol);
  grad.addColorStop(1, bellyCol);
  ctx.fillStyle = grad;
  bodyPath(ctx, len, fat);
  ctx.fill();

  if (!opts.silhouette) drawPattern(ctx, species, len, fat, opts.seed || 7);

  // Pectoral fin.
  ctx.fillStyle = finCol;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.18, len * fat * 0.25);
  ctx.quadraticCurveTo(len * 0.02, len * fat * 1.05, -len * 0.1, len * fat * 0.95);
  ctx.quadraticCurveTo(len * 0.02, len * fat * 0.45, len * 0.18, len * fat * 0.25);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (!opts.silhouette) {
    // Gill curve, eye, mouth.
    ctx.strokeStyle = 'rgba(20,30,40,0.35)';
    ctx.lineWidth = Math.max(1.5, len * 0.014);
    ctx.beginPath();
    ctx.arc(len * 0.2, 0, len * fat * 0.78, -1.1, 1.1);
    ctx.stroke();
    const eyeX = len * 0.36;
    const eyeY = -len * fat * 0.32;
    ctx.fillStyle = '#fdfdf8';
    ctx.beginPath(); ctx.arc(eyeX, eyeY, len * 0.032, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16202a';
    ctx.beginPath(); ctx.arc(eyeX + len * 0.009, eyeY, len * 0.019, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(eyeX + len * 0.015, eyeY - len * 0.009, len * 0.007, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(20,30,40,0.55)';
    ctx.lineWidth = Math.max(1.5, len * 0.016);
    ctx.beginPath();
    if (opts.mouthOpen) {
      ctx.ellipse(len * 0.47, len * fat * 0.12, len * 0.035, len * fat * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7a3a3a';
      ctx.fill();
    } else {
      ctx.moveTo(len * 0.5, len * fat * 0.1);
      ctx.quadraticCurveTo(len * 0.42, len * fat * 0.22, len * 0.34, len * fat * 0.14);
      ctx.stroke();
    }

    if (species.id === 'catfish') {
      ctx.strokeStyle = 'rgba(230,235,238,0.85)';
      ctx.lineWidth = Math.max(1.2, len * 0.01);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.46, side * len * fat * 0.15);
        ctx.quadraticCurveTo(len * 0.62, side * len * fat * 0.5, len * 0.72, side * len * fat * 0.34);
        ctx.stroke();
      }
    }
    if (species.id === 'koi') {
      ctx.strokeStyle = 'rgba(251,232,188,0.9)';
      ctx.lineWidth = Math.max(1.2, len * 0.01);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.46, side * len * fat * 0.2);
        ctx.quadraticCurveTo(len * 0.56, side * len * fat * 0.55, len * 0.6, side * len * fat * 0.8);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function rarityColor(rarity) {
  return {
    Common: '#b8c4cc',
    Uncommon: '#7fd08a',
    Rare: '#6ab4e8',
    Legendary: '#f2c14e',
  }[rarity] || '#ffffff';
}
