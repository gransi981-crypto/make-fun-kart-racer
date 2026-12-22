// items.js — the five pickups of Aurora Fjord GP, the position-weighted
// roulette that deals them, and the little vector icons the HUD and the
// track use so an item reads before it hits you.

export const ITEMS = {
  boost:  { label: 'AURORA BOOST', color: '#37c8f2', blurb: 'A burst of northern-light speed' },
  peel:   { label: 'BANANA PEEL',  color: '#ffd23f', blurb: 'Drop it on the racing line' },
  shield: { label: 'FROST SHIELD', color: '#7ef2d4', blurb: 'One hit bounces off' },
  rocket: { label: 'SEEKER ROCKET', color: '#ff6f59', blurb: 'Homes in on the kart ahead' },
  triple: { label: 'TRIPLE BOOST', color: '#b678f0', blurb: 'Three boosts, stored' },
};

// Comeback economy: leaders draw defence, the back of the pack draws fire.
const TABLES = [
  // place 1..2
  [['peel', 40], ['shield', 35], ['boost', 25]],
  // place 3..5
  [['boost', 34], ['peel', 22], ['shield', 18], ['rocket', 26]],
  // place 6..8
  [['rocket', 34], ['triple', 26], ['boost', 28], ['shield', 12]],
];

export function rollItem(place, rnd = Math.random) {
  const table = place <= 2 ? TABLES[0] : place <= 5 ? TABLES[1] : TABLES[2];
  let total = 0;
  for (const [, w] of table) total += w;
  let pick = rnd() * total;
  for (const [item, w] of table) {
    pick -= w;
    if (pick <= 0) return item;
  }
  return table[0][0];
}

// Icon painter shared by the HUD slot, the roulette and dropped peels.
export function drawItemIcon(ctx, item, cx, cy, size) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  if (item === 'boost' || item === 'triple') {
    const n = item === 'triple' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const ox = (i - (n - 1) / 2) * s * 0.42;
      const grad = ctx.createLinearGradient(0, s * 0.45, 0, -s * 0.5);
      grad.addColorStop(0, '#7a5cff');
      grad.addColorStop(0.55, '#37c8f2');
      grad.addColorStop(1, '#7ef2d4');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox, -s * 0.52);
      ctx.quadraticCurveTo(ox + s * 0.30, -s * 0.05, ox + s * 0.16, s * 0.42);
      ctx.quadraticCurveTo(ox, s * 0.28, ox - s * 0.16, s * 0.42);
      ctx.quadraticCurveTo(ox - s * 0.30, -s * 0.05, ox, -s * 0.52);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(ox, s * 0.05, s * 0.075, s * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'peel') {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = s * 0.20;
    ctx.lineCap = 'round';
    for (const a of [-0.9, -0.3, 0.3, 0.9]) {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.05);
      ctx.quadraticCurveTo(Math.sin(a) * s * 0.42, s * 0.10, Math.sin(a) * s * 0.52, s * 0.44);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8a6d1f';
    ctx.lineWidth = s * 0.11;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.05);
    ctx.lineTo(s * 0.06, -s * 0.34);
    ctx.stroke();
  } else if (item === 'shield') {
    const grad = ctx.createRadialGradient(-s * 0.18, -s * 0.2, s * 0.05, 0, 0, s * 0.55);
    grad.addColorStop(0, 'rgba(190,255,240,0.35)');
    grad.addColorStop(0.8, 'rgba(80,220,255,0.25)');
    grad.addColorStop(1, 'rgba(126,242,212,0.75)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7ef2d4';
    ctx.lineWidth = s * 0.07;
    ctx.stroke();
    ctx.fillStyle = '#eafffa';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.30);
    ctx.lineTo(s * 0.20, -s * 0.16);
    ctx.lineTo(s * 0.16, s * 0.18);
    ctx.quadraticCurveTo(0, s * 0.34, -s * 0.16, s * 0.18);
    ctx.lineTo(-s * 0.20, -s * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'rocket') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.26, -s * 0.18, s * 0.20, s * 0.28);
    ctx.lineTo(-s * 0.20, s * 0.28);
    ctx.quadraticCurveTo(-s * 0.26, -s * 0.18, 0, -s * 0.55);
    ctx.fill();
    ctx.fillStyle = '#ff6f59';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.17, -s * 0.30, s * 0.20, -s * 0.12);
    ctx.lineTo(-s * 0.20, -s * 0.12);
    ctx.quadraticCurveTo(-s * 0.17, -s * 0.30, 0, -s * 0.55);
    ctx.fill();
    ctx.fillStyle = '#37c8f2';
    ctx.beginPath();
    ctx.arc(0, s * 0.02, s * 0.105, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6f59';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.18, s * 0.08);
      ctx.lineTo(side * s * 0.42, s * 0.42);
      ctx.lineTo(side * s * 0.16, s * 0.40);
      ctx.closePath();
      ctx.fill();
    }
    const flame = ctx.createLinearGradient(0, s * 0.28, 0, s * 0.62);
    flame.addColorStop(0, '#ffd23f');
    flame.addColorStop(1, 'rgba(255,111,89,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-s * 0.13, s * 0.28);
    ctx.lineTo(s * 0.13, s * 0.28);
    ctx.lineTo(0, s * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// The floating pickup box itself: a glowing cube with a question mark,
// bobbing and slowly turning so a row of them sparkles down the straight.
export function drawItemBox(ctx, cx, cy, size, time, phase) {
  const bob = Math.sin(time * 3.2 + phase) * size * 0.10;
  const squash = 0.82 + 0.18 * Math.cos(time * 2.4 + phase);
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(squash, 1);
  ctx.shadowColor = 'rgba(55,242,200,0.9)';
  ctx.shadowBlur = size * 0.45;
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#7ef2d4');
  grad.addColorStop(0.5, '#37c8f2');
  grad.addColorStop(1, '#7a5cff');
  ctx.fillStyle = grad;
  const r = size * 0.20;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, r);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.5, size * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${size * 0.72}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}
