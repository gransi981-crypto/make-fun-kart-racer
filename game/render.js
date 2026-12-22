// render.js — paints Aurora Fjord GP: twilight sky with moving aurora
// ribbons, parallax fjord mountains, the projected segment road with its
// glowing edges, roadside scenery, item boxes, boost pads and particles.

import { SEG_LEN, ROAD_HALF } from './track.js';
import { drawKart, drawNamePlate } from './karts.js';
import { drawItemBox, drawItemIcon } from './items.js';

export const VIEW = {
  width: 1280,
  height: 480,
  cameraHeight: 1180,
  cameraDepth: 0.84,
  drawDistance: 150,
  fogDensity: 5,
};
export const PLAYER_Z = VIEW.cameraHeight * VIEW.cameraDepth;

const STARS = [];
{
  let s = 987654321;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 150; i++) {
    STARS.push({ x: rnd(), y: rnd() * 0.42, r: 0.6 + rnd() * 1.5, tw: rnd() * 6.28 });
  }
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function drawSky(ctx, time, skyShift, hillShift) {
  const { width: W, height: H } = VIEW;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, '#060a24');
  grad.addColorStop(0.45, '#12204e');
  grad.addColorStop(0.78, '#2b3a6e');
  grad.addColorStop(1, '#7a4a72');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (const star of STARS) {
    const x = ((star.x * W - skyShift * 14) % W + W) % W;
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(time * 2 + star.tw);
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath();
    ctx.arc(x, star.y * H, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon with a halo, top right.
  const mx = W * 0.86 - skyShift * 20, my = H * 0.13;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, 'rgba(240,248,255,0.5)');
  halo.addColorStop(1, 'rgba(240,248,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 90, my - 90, 180, 180);
  ctx.fillStyle = '#f2f6ff';
  ctx.beginPath();
  ctx.arc(mx, my, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,196,226,0.55)';
  ctx.beginPath(); ctx.arc(mx - 7, my - 4, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 6, my + 8, 3.2, 0, Math.PI * 2); ctx.fill();

  // Aurora ribbons: three translucent sine curtains drifting overhead.
  const ribbons = [
    { base: 0.10, amp: 26, thick: 74, hue: '64,255,190', phase: 0 },
    { base: 0.17, amp: 34, thick: 58, hue: '55,200,242', phase: 2.1 },
    { base: 0.06, amp: 18, thick: 44, hue: '182,120,240', phase: 4.2 },
  ];
  for (const rib of ribbons) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = H * rib.base
        + Math.sin(x * 0.004 + time * 0.35 + rib.phase) * rib.amp
        + Math.sin(x * 0.011 - time * 0.22 + rib.phase) * rib.amp * 0.4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 16) {
      const y = H * rib.base + rib.thick
        + Math.sin(x * 0.004 + time * 0.35 + rib.phase) * rib.amp
        + Math.sin(x * 0.011 - time * 0.22 + rib.phase) * rib.amp * 0.4;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H * rib.base - 30, 0, H * rib.base + rib.thick + 30);
    g.addColorStop(0, `rgba(${rib.hue},0)`);
    g.addColorStop(0.35, `rgba(${rib.hue},0.30)`);
    g.addColorStop(0.75, `rgba(${rib.hue},0.13)`);
    g.addColorStop(1, `rgba(${rib.hue},0)`);
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Two parallax ridges of snow-capped fjord mountains.
  drawRidge(ctx, hillShift * 30, H * 0.60, 92, '#1b2a52', '#dfeaf8', 0.9);
  drawRidge(ctx, hillShift * 70, H * 0.64, 64, '#131f40', '#b9cdea', 2.7);
}

function drawRidge(ctx, shift, baseY, peak, color, snow, seed) {
  const { width: W } = VIEW;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  const pts = [];
  for (let x = 0; x <= W; x += 32) {
    const wx = x + shift;
    const y = baseY - peak * (0.35
      + 0.4 * Math.abs(Math.sin(wx * 0.004 + seed))
      + 0.25 * Math.abs(Math.sin(wx * 0.011 + seed * 2)));
    pts.push([x, y]);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = snow;
  for (const [x, y] of pts) {
    if (y < baseY - peak * 0.72) {
      ctx.beginPath();
      ctx.moveTo(x - 13, y + 15);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 13, y + 15);
      ctx.lineTo(x + 4, y + 9);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 5, y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// --- roadside sprite painters: each takes a ground-anchored box ----------

function paintPine(ctx, cx, groundY, w) {
  const h = w * 2.1;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(cx - w * 0.05, groundY - h * 0.16, w * 0.10, h * 0.16);
  const tiers = [[0.52, 0.10], [0.42, 0.38], [0.30, 0.64]];
  for (const [halfW, base] of tiers) {
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.moveTo(cx - w * halfW, groundY - h * base);
    ctx.lineTo(cx + w * halfW, groundY - h * base);
    ctx.lineTo(cx, groundY - h * (base + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(230,244,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx - w * halfW * 0.45, groundY - h * (base + 0.20));
    ctx.lineTo(cx + w * halfW * 0.45, groundY - h * (base + 0.20));
    ctx.lineTo(cx, groundY - h * (base + 0.42));
    ctx.closePath();
    ctx.fill();
  }
}

function paintLantern(ctx, cx, groundY, w, time, phase) {
  const h = w * 2.6;
  ctx.fillStyle = '#232a44';
  ctx.fillRect(cx - w * 0.045, groundY - h, w * 0.09, h);
  const flick = 0.85 + 0.15 * Math.sin(time * 7 + phase);
  const glow = ctx.createRadialGradient(cx, groundY - h, 2, cx, groundY - h, w * 0.85);
  glow.addColorStop(0, `rgba(255,196,86,${0.55 * flick})`);
  glow.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - w * 0.85, groundY - h - w * 0.85, w * 1.7, w * 1.7);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(cx, groundY - h, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#39415e';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.26, groundY - h - w * 0.10);
  ctx.lineTo(cx + w * 0.26, groundY - h - w * 0.10);
  ctx.lineTo(cx, groundY - h - w * 0.34);
  ctx.closePath();
  ctx.fill();
}

function paintRock(ctx, cx, groundY, w) {
  ctx.fillStyle = '#4b5878';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, groundY);
  ctx.lineTo(cx - w * 0.34, groundY - w * 0.52);
  ctx.lineTo(cx + w * 0.05, groundY - w * 0.78);
  ctx.lineTo(cx + w * 0.46, groundY - w * 0.40);
  ctx.lineTo(cx + w * 0.5, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(230,244,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.20, groundY - w * 0.62);
  ctx.lineTo(cx + w * 0.05, groundY - w * 0.78);
  ctx.lineTo(cx + w * 0.30, groundY - w * 0.52);
  ctx.lineTo(cx + w * 0.02, groundY - w * 0.56);
  ctx.closePath();
  ctx.fill();
}

function paintCabin(ctx, cx, groundY, w) {
  const h = w * 0.72;
  ctx.fillStyle = '#6b4630';
  ctx.fillRect(cx - w * 0.5, groundY - h * 0.62, w, h * 0.62);
  ctx.fillStyle = '#54382a';
  for (let i = 1; i < 4; i++) ctx.fillRect(cx - w * 0.5, groundY - h * 0.62 + i * h * 0.155, w, 2);
  ctx.fillStyle = '#3d2c3a';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.62, groundY - h * 0.58);
  ctx.lineTo(cx + w * 0.62, groundY - h * 0.58);
  ctx.lineTo(cx, groundY - h * 1.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(240,248,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.30, groundY - h * 0.86);
  ctx.lineTo(cx + w * 0.30, groundY - h * 0.86);
  ctx.lineTo(cx, groundY - h * 1.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffca6a';
  ctx.fillRect(cx - w * 0.30, groundY - h * 0.48, w * 0.20, h * 0.26);
  ctx.fillRect(cx + w * 0.12, groundY - h * 0.48, w * 0.20, h * 0.26);
}

function paintSnowman(ctx, cx, groundY, w) {
  ctx.fillStyle = '#eef6ff';
  ctx.beginPath(); ctx.arc(cx, groundY - w * 0.30, w * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, groundY - w * 0.78, w * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.moveTo(cx, groundY - w * 0.80);
  ctx.lineTo(cx + w * 0.34, groundY - w * 0.74);
  ctx.lineTo(cx, groundY - w * 0.70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e2483d';
  ctx.lineWidth = Math.max(2, w * 0.09);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.22, groundY - w * 0.60);
  ctx.lineTo(cx + w * 0.22, groundY - w * 0.60);
  ctx.stroke();
}

function paintLighthouse(ctx, cx, groundY, w, time) {
  const h = w * 2.3;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e2483d' : '#f4ead8';
    const y0 = groundY - (h * i) / 5;
    const y1 = groundY - (h * (i + 1)) / 5;
    const w0 = w * (0.30 - i * 0.028), w1 = w * (0.30 - (i + 1) * 0.028);
    polygon(ctx, cx - w0, y0, cx + w0, y0, cx + w1, y1, cx - w1, y1, ctx.fillStyle);
  }
  ctx.fillStyle = '#232a44';
  ctx.fillRect(cx - w * 0.20, groundY - h - w * 0.22, w * 0.40, w * 0.22);
  const beam = 0.5 + 0.5 * Math.sin(time * 0.9);
  const grad = ctx.createLinearGradient(cx, groundY - h, cx + w * 3.4, groundY - h);
  grad.addColorStop(0, `rgba(255,236,170,${0.35 + beam * 0.3})`);
  grad.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, groundY - h - w * 0.16);
  ctx.lineTo(cx + w * 3.4, groundY - h - w * 0.75);
  ctx.lineTo(cx + w * 3.4, groundY - h + w * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(cx, groundY - h - w * 0.11, w * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function paintGantry(ctx, cx, groundY, roadW, label) {
  const postH = roadW * 0.62;
  ctx.fillStyle = '#232a44';
  ctx.fillRect(cx - roadW - 14, groundY - postH, 16, postH);
  ctx.fillRect(cx + roadW - 2, groundY - postH, 16, postH);
  const bannerH = Math.max(26, roadW * 0.20);
  const grad = ctx.createLinearGradient(cx - roadW, 0, cx + roadW, 0);
  grad.addColorStop(0, '#155e8a');
  grad.addColorStop(0.5, '#0f5c4c');
  grad.addColorStop(1, '#5b2a86');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cx - roadW - 18, groundY - postH - bannerH, roadW * 2 + 36, bannerH, 10);
  ctx.fill();
  ctx.strokeStyle = '#37f2c8';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Chequered ribbon under the banner.
  const sq = bannerH * 0.34;
  for (let x = cx - roadW - 18; x < cx + roadW + 18; x += sq) {
    const i = Math.floor((x - (cx - roadW)) / sq);
    ctx.fillStyle = i % 2 ? '#10182e' : '#f4ead8';
    ctx.fillRect(x, groundY - postH, sq, sq * 0.8);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${bannerH * 0.58}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, groundY - postH - bannerH / 2 + 1);
  // Start lights hanging from the banner.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(cx - roadW * 0.5 + i * roadW * 0.5, groundY - postH + sq * 0.8 + 8, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

const PAINTERS = {
  pine: (ctx, x, y, w) => paintPine(ctx, x, y, w),
  lantern: (ctx, x, y, w, t, p) => paintLantern(ctx, x, y, w, t, p),
  rock: (ctx, x, y, w) => paintRock(ctx, x, y, w),
  cabin: (ctx, x, y, w) => paintCabin(ctx, x, y, w),
  snowman: (ctx, x, y, w) => paintSnowman(ctx, x, y, w),
  lighthouse: (ctx, x, y, w, t) => paintLighthouse(ctx, x, y, w, t),
};

// Project a world point into screen space relative to the camera.
function project(p, cameraX, cameraY, cameraZ) {
  const dz = p.z - cameraZ;
  const scale = VIEW.cameraDepth / Math.max(1, dz);
  return {
    scale,
    x: VIEW.width / 2 + scale * (p.x - cameraX) * VIEW.width / 2,
    y: VIEW.height / 2 - scale * (p.y - cameraY) * VIEW.height / 2,
    w: scale * ROAD_HALF * VIEW.width / 2,
  };
}

// The whole world pass. `state` carries track, racers, hazards, rockets,
// particles and the camera (player distance + lateral offset).
export function drawWorld(ctx, state) {
  const { track, time } = state;
  const segments = track.segments;
  // Wrap the camera into the lap so grid slots behind the line (negative
  // distance) and lap 3 both project against the right segments.
  const position = ((state.cameraDist % track.length) + track.length) % track.length;
  const base = track.segmentAt(position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segmentAt(position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;
  const maxY = VIEW.height;

  drawSky(ctx, time, state.skyShift, state.hillShift);

  let x = 0;
  let dx = -(base.curve * basePct);
  const drawn = [];
  for (let n = 0; n < VIEW.drawDistance; n++) {
    const seg = segments[(base.index + n) % segments.length];
    const looped = seg.index < base.index;
    const fog = Math.pow(n / VIEW.drawDistance, 2) * 0.72;
    const camZ = position - (looped ? track.length : 0);
    const p1 = project(
      { x: seg.p1.x - x, y: seg.p1.y, z: seg.p1.z },
      state.cameraOffset * ROAD_HALF, playerY + VIEW.cameraHeight, camZ);
    const p2 = project(
      { x: seg.p2.x - x - dx, y: seg.p2.y, z: seg.p2.z },
      state.cameraOffset * ROAD_HALF, playerY + VIEW.cameraHeight, camZ);
    x += dx;
    dx += seg.curve;
    seg.clip = maxY;
    if (p2.y >= p1.y || p2.y >= maxY) { seg.rendered = null; continue; }
    seg.rendered = { p1, p2, fog };
    drawn.push(seg);
  }

  // Paint far to near so karts and scenery layer correctly.
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    const { p1, p2, fog } = seg.rendered;
    const c = seg.color;
    // Snowy verge, rumble edges, tarmac, glowing guide lines, centre dashes.
    ctx.fillStyle = c.verge;
    ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
    const r1 = p1.w * 1.14, r2 = p2.w * 1.14;
    polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y, c.edge);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      seg.startLine ? '#e8ecf4' : c.road);
    if (seg.startLine) {
      const cols = 10;
      for (let k = 0; k < cols; k++) {
        if (k % 2) continue;
        const a1 = p1.x - p1.w + (2 * p1.w * k) / cols;
        const a2 = p1.x - p1.w + (2 * p1.w * (k + 1)) / cols;
        const b1 = p2.x - p2.w + (2 * p2.w * k) / cols;
        const b2 = p2.x - p2.w + (2 * p2.w * (k + 1)) / cols;
        polygon(ctx, a1, p1.y, a2, p1.y, b2, p2.y, b1, p2.y, '#10182e');
      }
    } else {
      const g1 = p1.w * 0.035, g2 = p2.w * 0.035;
      polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + g1, p1.y, p2.x - p2.w + g2, p2.y, p2.x - p2.w, p2.y, c.glow);
      polygon(ctx, p1.x + p1.w - g1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w - g2, p2.y, c.glow);
      if (Math.floor(seg.index / 3) % 2 === 0) {
        const l1 = p1.w * 0.018, l2 = p2.w * 0.018;
        polygon(ctx, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, 'rgba(244,234,216,0.75)');
      }
    }
    if (seg.pad) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 8 + seg.index);
      ctx.fillStyle = `rgba(55,200,242,${0.55 * pulse})`;
      const w1 = p1.w * 0.42, w2 = p2.w * 0.42;
      polygon(ctx, p1.x - w1, p1.y, p1.x, p1.y - (p1.y - p2.y) * 0.9, p2.x, p2.y, p1.x + w1, p1.y, ctx.fillStyle);
      polygon(ctx, p2.x - w2, p2.y, p2.x, p2.y - (p1.y - p2.y) * 0.4, p2.x + w2, p2.y, p2.x, p2.y, ctx.fillStyle);
    }
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(43,58,110,${fog})`;
      ctx.fillRect(0, p2.y, VIEW.width, p1.y - p2.y);
    }
    drawSegmentContents(ctx, state, seg);
  }
}

function drawSegmentContents(ctx, state, seg) {
  const { p1, fog } = seg.rendered;
  const time = state.time;
  const spriteScale = p1.scale * VIEW.width / 2;

  for (const spr of seg.sprites) {
    if (spr.kind === 'gantry' || spr.kind === 'arch') {
      if (p1.w > 30) {
        paintGantry(ctx, p1.x, p1.y, p1.w,
          spr.kind === 'gantry' ? 'AURORA FJORD GP' : 'FJORD TUNNEL  ·  LAP GATE');
      }
      continue;
    }
    const WORLD_W = { pine: 780, lantern: 340, rock: 620, cabin: 1650, snowman: 460, lighthouse: 1500 };
    const destW = spriteScale * (WORLD_W[spr.kind] || 900) * spr.scale;
    if (destW < 3) continue;
    const destX = p1.x + spriteScale * spr.offset * ROAD_HALF;
    PAINTERS[spr.kind](ctx, destX, p1.y, destW, time, seg.index);
  }

  // Item-box row floating over the tarmac.
  if (seg.boxes) {
    for (let i = 0; i < seg.boxes.length; i++) {
      const off = seg.boxes[i];
      if (off === null) continue;
      const size = spriteScale * 430;
      if (size < 4) continue;
      const bx = p1.x + spriteScale * off * ROAD_HALF;
      const by = p1.y - size * 0.85;
      drawItemBox(ctx, bx, by, size, time, seg.index + i * 1.3);
    }
  }

  // Dropped peels waiting on the racing line.
  for (const hz of state.hazards) {
    if (hz.segment !== seg.index) continue;
    const size = spriteScale * 340;
    if (size < 3) continue;
    const hx = p1.x + spriteScale * hz.offset * ROAD_HALF;
    drawItemIcon(ctx, 'peel', hx, p1.y - size * 0.22, size);
  }

  // Rockets in flight.
  for (const rk of state.rockets) {
    if (rk.segment !== seg.index) continue;
    const size = spriteScale * 520;
    if (size < 4) continue;
    const rx = p1.x + spriteScale * rk.offset * ROAD_HALF;
    ctx.save();
    ctx.translate(rx, p1.y - size * 0.55);
    ctx.rotate(Math.PI / 2 + 0.5);
    ctx.translate(-rx, -(p1.y - size * 0.55));
    drawItemIcon(ctx, 'rocket', rx, p1.y - size * 0.55, size);
    ctx.restore();
  }

  // Rival karts standing on this segment.
  for (const racer of state.racers) {
    if (racer.isPlayer || racer.segment !== seg.index) continue;
    const kartW = spriteScale * 470;
    if (kartW < 5) continue;
    const kx = p1.x + spriteScale * racer.offset * ROAD_HALF;
    drawKart(ctx, racer, kx, p1.y, kartW, {
      lean: racer.steerLean,
      boost: racer.boostTime > 0,
      shield: racer.shieldTime > 0,
      spin: racer.spinTime > 0 ? time : 0,
      time,
    });
    if (kartW > 62 && kartW < 340) {
      drawNamePlate(ctx, racer, kx, p1.y - kartW * 0.98, Math.min(1.15, kartW / 190));
    }
  }
  if (fog > 0.05) {
    ctx.fillStyle = `rgba(43,58,110,${fog * 0.55})`;
    ctx.fillRect(0, seg.rendered.p2.y, VIEW.width, p1.y - seg.rendered.p2.y + 2);
  }
}

// Particles live in screen space: drift smoke, boost sparks, confetti.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * (p.alpha ?? 0.8);
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.grow ? 2 - a : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
