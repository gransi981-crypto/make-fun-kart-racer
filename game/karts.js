// karts.js — the eight racers of Aurora Fjord GP: names, colours, driving
// temperaments, and the vector painter that draws a kart from behind at any
// size (grid slot, rival ahead, or the player's own machine).

export const RACER_DEFS = [
  { name: 'YOU',    body: '#ffcf3f', trim: '#274156', helmet: '#e2483d', skill: 1.0,  brave: 0.9 },
  { name: 'MIRA',   body: '#37c8f2', trim: '#155e8a', helmet: '#f4ead8', skill: 0.985, brave: 0.8 },
  { name: 'BJORN',  body: '#7ee06b', trim: '#2c7a3f', helmet: '#2c7a3f', skill: 0.975, brave: 0.65 },
  { name: 'SABLE',  body: '#b678f0', trim: '#5b2a86', helmet: '#ffd23f', skill: 0.99, brave: 0.95 },
  { name: 'OTTO',   body: '#ff8a3d', trim: '#8a3d12', helmet: '#155e8a', skill: 0.965, brave: 0.55 },
  { name: 'WREN',   body: '#ff6fa5', trim: '#96204e', helmet: '#37f2c8', skill: 0.98, brave: 0.85 },
  { name: 'KODA',   body: '#f4ead8', trim: '#39415e', helmet: '#ff8a3d', skill: 0.96, brave: 0.6 },
  { name: 'VESK',   body: '#3dd6b5', trim: '#0f5c4c', helmet: '#39415e', skill: 0.97, brave: 0.75 },
];

export function makeRacer(def, gridSlot) {
  return {
    def,
    name: def.name,
    isPlayer: gridSlot === 7,
    // Grid: two columns behind the line, player last so the whole field
    // is in frame when the lights go out.
    dist: -Math.floor(gridSlot / 2) * 950 - 600 - (gridSlot === 7 ? 750 : 0),
    offset: gridSlot % 2 === 0 ? -0.42 : 0.42,
    speed: 0,
    steerLean: 0,
    drift: 0,          // -1..1 while sliding, sign = direction
    driftCharge: 0,    // seconds of drift banked toward a boost
    boostTime: 0,
    spinTime: 0,
    shieldTime: 0,
    item: null,
    itemRoll: 0,       // roulette timer after picking up a box
    finishedAt: null,
    lap: 1,
    place: gridSlot + 1,
    wobble: gridSlot * 1.7,
    itemTimer: 4 + gridSlot * 2.3, // AI item cadence
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw one kart centred at (cx, groundY) with body width w. `lean` tilts
// the machine into a corner; `opts` carries boost flames, spin, shield.
export function drawKart(ctx, racer, cx, groundY, w, opts = {}) {
  const h = w * 0.78;
  const lean = opts.lean || 0;
  const spin = opts.spin || 0;
  ctx.save();
  ctx.translate(cx, groundY);
  if (spin) ctx.rotate(Math.sin(spin * 14) * 0.5);
  ctx.rotate(lean * 0.16);
  ctx.scale(1 - Math.abs(lean) * 0.06, 1);

  // Soft shadow anchoring the kart to the tarmac.
  ctx.fillStyle = 'rgba(4,8,20,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.56, h * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boost flames first, behind everything.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.17;
      const flick = 0.75 + 0.45 * Math.sin((opts.time || 0) * 42 + side * 2);
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, -h * 0.16 + h * 0.55 * flick);
      grad.addColorStop(0, 'rgba(140,240,255,0.95)');
      grad.addColorStop(0.45, 'rgba(55,180,255,0.8)');
      grad.addColorStop(1, 'rgba(120,80,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.075, -h * 0.17);
      ctx.lineTo(fx + w * 0.075, -h * 0.17);
      ctx.lineTo(fx, -h * 0.16 + h * 0.58 * flick);
      ctx.closePath();
      ctx.fill();
    }
  }

  const wheelW = w * 0.21, wheelH = h * 0.34;
  for (const side of [-1, 1]) {
    const wx = side * w * 0.40 - wheelW / 2;
    ctx.fillStyle = '#141824';
    roundRect(ctx, wx, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.fillStyle = '#2c3350';
    roundRect(ctx, wx + wheelW * 0.18, -wheelH * 0.92, wheelW * 0.64, wheelH * 0.8, wheelW * 0.24);
    ctx.fill();
    ctx.fillStyle = racer.def.trim;
    ctx.beginPath();
    ctx.arc(side * w * 0.40, -wheelH * 0.42, wheelW * 0.20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rear bodywork and engine deck.
  ctx.fillStyle = racer.def.body;
  roundRect(ctx, -w * 0.44, -h * 0.52, w * 0.88, h * 0.42, w * 0.13);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  roundRect(ctx, -w * 0.44, -h * 0.52, w * 0.88, h * 0.13, w * 0.10);
  ctx.fill();
  ctx.fillStyle = racer.def.trim;
  roundRect(ctx, -w * 0.30, -h * 0.40, w * 0.60, h * 0.17, w * 0.06);
  ctx.fill();
  // Twin exhausts and tail light bar.
  ctx.fillStyle = '#c9d4e8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * w * 0.17, -h * 0.16, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#39415e';
    ctx.beginPath();
    ctx.arc(side * w * 0.17, -h * 0.16, w * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9d4e8';
  }
  ctx.fillStyle = opts.braking ? '#ff4d4d' : '#c22e3a';
  roundRect(ctx, -w * 0.36, -h * 0.30, w * 0.72, h * 0.055, h * 0.03);
  ctx.fill();
  if (opts.braking) {
    ctx.fillStyle = 'rgba(255,77,77,0.35)';
    roundRect(ctx, -w * 0.40, -h * 0.335, w * 0.80, h * 0.12, h * 0.05);
    ctx.fill();
  }

  // Spoiler on two struts.
  ctx.fillStyle = '#232a44';
  ctx.fillRect(-w * 0.30, -h * 0.72, w * 0.07, h * 0.24);
  ctx.fillRect(w * 0.23, -h * 0.72, w * 0.07, h * 0.24);
  ctx.fillStyle = racer.def.trim;
  roundRect(ctx, -w * 0.50, -h * 0.80, w * 1.0, h * 0.11, w * 0.05);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `900 ${Math.max(7, w * 0.085)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (w > 54) ctx.fillText(racer.name, 0, -h * 0.742);

  // Driver: suit shoulders, helmet, visor stripe, scarf in the slipstream.
  ctx.fillStyle = racer.def.trim;
  roundRect(ctx, -w * 0.24, -h * 0.66, w * 0.48, h * 0.30, w * 0.16);
  ctx.fill();
  const scarfWave = Math.sin((opts.time || 0) * 9 + racer.wobble) * w * 0.05;
  ctx.strokeStyle = racer.def.body;
  ctx.lineWidth = Math.max(2, w * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.10, -h * 0.78);
  ctx.quadraticCurveTo(w * 0.34, -h * 0.72 + scarfWave, w * 0.46, -h * 0.58 + scarfWave * 1.6);
  ctx.stroke();
  ctx.fillStyle = racer.def.helmet;
  ctx.beginPath();
  ctx.arc(0, -h * 0.82, w * 0.205, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.beginPath();
  ctx.ellipse(-w * 0.07, -h * 0.92, w * 0.085, w * 0.05, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10182e';
  roundRect(ctx, -w * 0.205, -h * 0.875, w * 0.41, h * 0.085, w * 0.04);
  ctx.fill();
  ctx.fillStyle = racer.def.body;
  ctx.fillRect(-w * 0.035, -h * 1.025, w * 0.07, h * 0.16);

  // Shield bubble: a soap-film dome with a bright rim.
  if (opts.shield) {
    const r = w * 0.72;
    const grad = ctx.createRadialGradient(-r * 0.3, -h * 0.95, r * 0.1, 0, -h * 0.55, r);
    grad.addColorStop(0, 'rgba(160,255,230,0.10)');
    grad.addColorStop(0.8, 'rgba(80,220,255,0.16)');
    grad.addColorStop(1, 'rgba(120,255,220,0.45)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -h * 0.55, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,255,230,0.75)';
    ctx.lineWidth = Math.max(1.5, w * 0.016);
    ctx.stroke();
  }
  ctx.restore();
}

// Name plate floating over a nearby rival, with their race position.
export function drawNamePlate(ctx, racer, cx, y, scale) {
  const label = `${racer.place}  ${racer.name}`;
  ctx.save();
  ctx.font = `800 ${Math.max(10, 15 * scale)}px "Trebuchet MS", sans-serif`;
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(7,11,29,0.72)';
  roundRect(ctx, cx - tw / 2, y - 11 * scale, tw, 22 * scale, 8 * scale);
  ctx.fill();
  ctx.fillStyle = racer.def.body;
  ctx.beginPath();
  ctx.arc(cx - tw / 2 + 11 * scale, y, 4.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf6ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx + 5 * scale, y + 1);
  ctx.restore();
}
