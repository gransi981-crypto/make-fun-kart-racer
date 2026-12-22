// hud.js — everything drawn over the race: lap and position counters,
// item slot, speedometer, drift meter, minimap, standings tower, centre
// banners, plus the title, pause and results screens.

import { VIEW } from './render.js';
import { ITEMS, drawItemIcon } from './items.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(7,11,29,0.66)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#eaf6ff', align = 'left', weight = 900) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10]);
}

export function formatTime(sec) {
  if (sec === null || sec === undefined) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHud(ctx, state) {
  const { width: W, height: H } = VIEW;
  const player = state.player;

  // Lap counter and race clock, top left — readable at thumbnail size.
  panel(ctx, 16, 14, 196, 74);
  text(ctx, 'LAP', 34, 38, 17, '#9fc6e8');
  text(ctx, `${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 92, 40, 40, '#ffffff');
  text(ctx, formatTime(state.raceTime), 34, 70, 19, '#37f2c8', 'left', 800);
  if (state.bestLap) text(ctx, `BEST ${formatTime(state.bestLap)}`, 118, 70, 14, '#9fc6e8', 'left', 700);

  // Position, top right, huge.
  panel(ctx, W - 212, 14, 196, 74);
  text(ctx, 'POS', W - 194, 38, 17, '#9fc6e8');
  text(ctx, ordinal(player.place), W - 142, 42, 44, player.place === 1 ? '#ffd23f' : '#ffffff');
  text(ctx, '/ 8', W - 50, 50, 20, '#9fc6e8');

  drawStandings(ctx, state);
  drawMinimap(ctx, state);

  // Speedometer bottom left.
  const kmh = Math.round(Math.abs(player.speed) / 12000 * 148);
  panel(ctx, 16, H - 88, 178, 72);
  text(ctx, String(kmh), 36, H - 54, 44, '#ffffff');
  text(ctx, 'km/h', 118, H - 40, 16, '#9fc6e8', 'left', 800);
  // Drift charge bar under the speed.
  const charge = Math.min(1, player.driftCharge / 1.1);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(34, H - 30, 142, 8, 4); ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = charge >= 1 ? '#b678f0' : charge > 0.45 ? '#37c8f2' : '#37f2c8';
    ctx.beginPath(); ctx.roundRect(34, H - 30, 142 * charge, 8, 4); ctx.fill();
  }
  text(ctx, 'DRIFT', 34, H - 80, 11, '#9fc6e8', 'left', 800);

  // Item slot bottom right: roulette while rolling, icon + name when ready.
  const slotX = W - 118, slotY = H - 118, slot = 92;
  panel(ctx, slotX, slotY, slot, slot, 16);
  if (player.itemRoll > 0) {
    const names = Object.keys(ITEMS);
    const shown = names[Math.floor(state.time * 14) % names.length];
    drawItemIcon(ctx, shown, slotX + slot / 2, slotY + slot / 2 - 6, 52);
    text(ctx, '···', slotX + slot / 2, slotY + slot - 16, 18, '#9fc6e8', 'center');
  } else if (player.item) {
    drawItemIcon(ctx, player.item, slotX + slot / 2, slotY + slot / 2 - 8, 56);
    text(ctx, ITEMS[player.item].label, slotX + slot / 2, slotY + slot - 15, 12.5, '#ffffff', 'center', 800);
    if (player.item === 'triple' && player.tripleLeft) {
      text(ctx, `x${player.tripleLeft}`, slotX + slot - 14, slotY + 16, 18, '#ffd23f', 'center');
    }
  } else {
    text(ctx, '?', slotX + slot / 2, slotY + slot / 2 - 8, 44, 'rgba(159,198,232,0.55)', 'center');
    text(ctx, 'ITEM', slotX + slot / 2, slotY + slot - 15, 12.5, '#9fc6e8', 'center', 800);
  }
  text(ctx, 'SPACE', slotX + slot / 2, slotY - 14, 12, '#9fc6e8', 'center', 800);

  // Centre banner: countdown, final lap, item calls, wrong-way warnings.
  if (state.banner && state.banner.until > state.time) {
    const b = state.banner;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (b.until - state.time) / 0.35);
    text(ctx, b.text, W / 2, 104, b.size || 54, b.color || '#ffffff', 'center');
    if (b.sub) text(ctx, b.sub, W / 2, 104 + (b.size || 54) * 0.72, 21, '#cfe8ff', 'center', 800);
    ctx.restore();
  }
}

function drawStandings(ctx, state) {
  const sorted = [...state.racers].sort((a, b) => a.place - b.place);
  panel(ctx, 16, 100, 158, 8 * 21 + 14, 10);
  sorted.forEach((r, i) => {
    const y = 121 + i * 21;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.beginPath(); ctx.roundRect(22, y - 10, 146, 20, 6); ctx.fill();
    }
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(38, y, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${r.place}`, 54, y, 14, '#9fc6e8', 'left', 800);
    text(ctx, r.name, 74, y, 14.5, r.isPlayer ? '#ffd23f' : '#eaf6ff', 'left', 800);
    if (r.item) drawItemIcon(ctx, r.item, 158, y, 17);
  });
}

function drawMinimap(ctx, state) {
  const { width: W } = VIEW;
  const boxW = 150, boxH = 168, x0 = W - boxW - 16, y0 = 100;
  panel(ctx, x0, y0, boxW, boxH, 10);
  text(ctx, 'AURORA FJORD', x0 + boxW / 2, y0 + 16, 12, '#9fc6e8', 'center', 800);
  const o = state.outline;
  const scale = Math.min((boxW - 26) / (o.maxX - o.minX), (boxH - 48) / (o.maxY - o.minY));
  const cx = x0 + boxW / 2 - ((o.minX + o.maxX) / 2) * scale;
  const cy = y0 + boxH / 2 + 10 - ((o.minY + o.maxY) / 2) * scale;
  ctx.strokeStyle = 'rgba(140,220,255,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  o.pts.forEach((p, i) => {
    const px = cx + p.x * scale, py = cy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Start tick.
  const s0 = o.pts[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx + s0.x * scale - 4, cy + s0.y * scale - 2, 8, 4);
  const total = state.track.length;
  for (const r of state.racers) {
    const frac = ((r.dist % total) + total) % total / total;
    const p = o.pts[Math.floor(frac * o.pts.length) % o.pts.length];
    ctx.fillStyle = r.def.body;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(7,11,29,0.8)';
    ctx.lineWidth = r.isPlayer ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.arc(cx + p.x * scale, cy + p.y * scale, r.isPlayer ? 6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawTitle(ctx, state) {
  const { width: W, height: H } = VIEW;
  ctx.fillStyle = 'rgba(5,8,22,0.42)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'AURORA FJORD', W / 2, 92, 76, '#ffffff', 'center');
  text(ctx, 'G R A N D   P R I X', W / 2, 148, 34, '#37f2c8', 'center', 800);
  text(ctx, 'Eight karts. Three laps. One finish line under the northern lights.',
    W / 2, 190, 20, '#cfe8ff', 'center', 700);

  const buttons = titleButtons(state);
  for (const b of buttons) {
    const hover = state.mouse.x >= b.x && state.mouse.x <= b.x + b.w
      && state.mouse.y >= b.y && state.mouse.y <= b.y + b.h;
    ctx.fillStyle = b.primary
      ? (hover ? '#37f2c8' : '#1fae8c')
      : (hover ? 'rgba(140,220,255,0.30)' : 'rgba(7,11,29,0.66)');
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,220,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.primary ? 26 : 18,
      b.primary ? '#06251d' : '#eaf6ff', 'center', 900);
  }
  text(ctx, 'WASD / arrows drive · SHIFT drift (release for boost) · SPACE item · click also fires the item',
    W / 2, H - 34, 16, '#9fc6e8', 'center', 700);
  text(ctx, 'Grab the glowing ? boxes — leaders draw shields and peels, the back of the pack draws rockets.',
    W / 2, H - 58, 16, '#9fc6e8', 'center', 700);
}

export function titleButtons(state) {
  const { width: W } = VIEW;
  return [
    { id: 'start', label: 'START RACE', x: W / 2 - 150, y: 228, w: 300, h: 56, primary: true },
    { id: 'laps', label: `LAPS: ${state.totalLaps}`, x: W / 2 - 252, y: 302, w: 160, h: 44 },
    { id: 'diff', label: `RIVALS: ${state.difficulty}`, x: W / 2 - 80, y: 302, w: 160, h: 44 },
    { id: 'sound', label: `SOUND: ${state.soundOn ? 'ON' : 'OFF'}`, x: W / 2 + 92, y: 302, w: 160, h: 44 },
  ];
}

export function drawResults(ctx, state) {
  const { width: W, height: H } = VIEW;
  ctx.fillStyle = 'rgba(5,8,22,0.45)';
  ctx.fillRect(0, 0, W, H);
  const place = state.player.place;
  const headline = place === 1 ? '1st — YOU WIN THE FJORD!'
    : place <= 3 ? `${ordinal(place)} — ON THE PODIUM`
    : `${ordinal(place)} PLACE`;
  text(ctx, headline, W / 2, 66, 52, place === 1 ? '#ffd23f' : '#ffffff', 'center');
  text(ctx, `Race time ${formatTime(state.raceTime)} · best lap ${formatTime(state.bestLap)}`,
    W / 2, 104, 19, '#cfe8ff', 'center', 800);

  const sorted = [...state.racers].sort((a, b) => a.place - b.place);
  const x0 = W / 2 - 240, y0 = 132, rowH = 33;
  panel(ctx, x0, y0, 480, rowH * 8 + 18, 14);
  sorted.forEach((r, i) => {
    const y = y0 + 26 + i * rowH;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.beginPath(); ctx.roundRect(x0 + 10, y - 14, 460, 28, 8); ctx.fill();
    }
    text(ctx, ordinal(r.place), x0 + 44, y, 20, i === 0 ? '#ffd23f' : '#9fc6e8', 'center');
    ctx.fillStyle = r.def.body;
    ctx.beginPath(); ctx.arc(x0 + 92, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, r.name, x0 + 116, y, 20, r.isPlayer ? '#ffd23f' : '#eaf6ff', 'left', 800);
    const gap = r.finishedAt !== null && sorted[0].finishedAt !== null
      ? (r.finishedAt - sorted[0].finishedAt)
      : null;
    text(ctx, i === 0 ? formatTime(r.finishedAt) : gap !== null ? `+${gap.toFixed(1)}s` : 'racing…',
      x0 + 452, y, 18, '#cfe8ff', 'right', 700);
  });
  text(ctx, 'Press ENTER or click to race again', W / 2, H - 30, 18, '#37f2c8', 'center', 800);
}

export function drawPaused(ctx) {
  const { width: W, height: H } = VIEW;
  ctx.fillStyle = 'rgba(5,8,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 24, 54, '#ffffff', 'center');
  text(ctx, 'P or ESC to resume · R resets your kart to the track', W / 2, H / 2 + 24, 18, '#cfe8ff', 'center', 700);
}
