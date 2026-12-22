// main.js — Aurora Fjord GP race control: input, kart physics with drift
// boosts, seven AI rivals with rubber-banding and item sense, collisions,
// lap/position bookkeeping, and the title → countdown → race → results flow.

import { buildTrack, trackOutline, SEG_LEN } from './track.js';
import { RACER_DEFS, makeRacer, drawKart } from './karts.js';
import { ITEMS, rollItem } from './items.js';
import { VIEW, PLAYER_Z, drawWorld, drawParticles } from './render.js';
import { drawHud, drawTitle, drawResults, drawPaused, titleButtons, ordinal } from './hud.js';
import { SoundBank } from './audio.js';

const MAX_SPEED = SEG_LEN * 60;          // 12,000 units/s ≈ 148 km/h shown
const ACCEL = MAX_SPEED / 4.2;
const BRAKE = MAX_SPEED * 0.9;
const DECEL = MAX_SPEED / 6;
const OFFROAD_LIMIT = MAX_SPEED * 0.34;
const CENTRIFUGAL = 0.30;
const DIFF_SCALE = { CHILL: 0.94, CLUB: 1.0, PRO: 1.045 };

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();

const state = {
  track: buildTrack(),
  outline: null,
  racers: [],
  player: null,
  hazards: [],        // dropped peels: {dist, offset, segment, owner}
  rockets: [],        // seekers in flight: {dist, offset, segment, owner, target}
  particles: [],
  phase: 'title',     // title | countdown | race | finished
  paused: false,
  frozen: false,      // screenshot staging: render without simulating
  time: 0,
  raceTime: 0,
  countdown: 0,
  totalLaps: 3,
  difficulty: 'CLUB',
  soundOn: true,
  banner: null,
  bestLap: null,
  lapStartedAt: 0,
  skyShift: 0,
  hillShift: 0,
  cameraDist: 0,
  cameraOffset: 0,
  mouse: { x: -99, y: -99 },
  shake: 0,
};
state.outline = trackOutline(state.track);

const keys = new Set();
let lastDriftSound = 0;

function banner(text, sub = '', size = 54, color = '#ffffff', hold = 1.6) {
  state.banner = { text, sub, size, color, until: state.time + hold };
}

function resetRace() {
  state.racers = RACER_DEFS.map((def, i) => makeRacer(def, i === 0 ? 7 : i - 1));
  state.player = state.racers[0];
  state.hazards = [];
  state.rockets = [];
  state.particles = [];
  state.raceTime = 0;
  state.bestLap = null;
  state.lapStartedAt = 0;
  state.skyShift = 0;
  state.hillShift = 0;
  // Fresh item rows every race.
  for (const seg of state.track.segments) {
    if (seg.boxes) seg.boxes = [-0.72, -0.36, 0, 0.36, 0.72];
  }
  syncSegments();
  updatePlaces();
}

function syncSegments() {
  const n = state.track.segments.length;
  for (const r of state.racers) {
    r.segment = ((Math.floor(r.dist / SEG_LEN) % n) + n) % n;
  }
  for (const hz of state.hazards) {
    hz.segment = ((Math.floor(hz.dist / SEG_LEN) % n) + n) % n;
  }
  for (const rk of state.rockets) {
    rk.segment = ((Math.floor(rk.dist / SEG_LEN) % n) + n) % n;
  }
}

function updatePlaces() {
  const sorted = [...state.racers].sort((a, b) => {
    const fa = a.finishedAt !== null, fb = b.finishedAt !== null;
    if (fa && fb) return a.finishedAt - b.finishedAt;
    if (fa) return -1;
    if (fb) return 1;
    return b.dist - a.dist;
  });
  sorted.forEach((r, i) => { r.place = i + 1; });
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.paused = false;
}

function spawnParticles(x, y, count, opts) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * (opts.spread || 30),
      y: y + (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * (opts.vx || 90),
      vy: -(Math.random() * (opts.vy || 70)) - 12,
      size: (opts.size || 7) * (0.6 + Math.random() * 0.8),
      color: opts.colors[i % opts.colors.length],
      life: opts.life || 0.8,
      maxLife: opts.life || 0.8,
      shape: opts.shape || 'circle',
      grow: opts.grow || false,
      alpha: opts.alpha ?? 0.8,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 9,
      gravity: opts.gravity || 0,
    });
  }
}

// --- items ---------------------------------------------------------------

function giveItem(racer) {
  racer.itemRoll = 0.85;
  if (racer.isPlayer) sound.pickup();
}

function finishRoll(racer) {
  racer.item = rollItem(racer.place);
  racer.tripleLeft = racer.item === 'triple' ? 3 : 0;
  if (racer.isPlayer) {
    sound.rouletteDone();
    banner(ITEMS[racer.item].label, ITEMS[racer.item].blurb, 34, ITEMS[racer.item].color, 1.3);
  }
}

function useItem(racer) {
  if (!racer.item || racer.itemRoll > 0 || racer.spinTime > 0) return;
  const item = racer.item;
  if (item === 'boost' || item === 'triple') {
    racer.boostTime = Math.max(racer.boostTime, 1.15);
    if (item === 'triple' && --racer.tripleLeft > 0) { /* keep the item */ }
    else racer.item = null;
    if (racer.isPlayer) sound.boost();
  } else if (item === 'peel') {
    state.hazards.push({
      dist: racer.dist - 500, offset: racer.offset, owner: racer, bornAt: state.time,
    });
    racer.item = null;
    if (racer.isPlayer) sound.peelDrop();
  } else if (item === 'shield') {
    racer.shieldTime = 9;
    racer.item = null;
    if (racer.isPlayer) sound.shieldUp();
  } else if (item === 'rocket') {
    const ahead = state.racers
      .filter((r) => r !== racer && r.dist > racer.dist && r.finishedAt === null)
      .sort((a, b) => a.dist - b.dist)[0];
    state.rockets.push({
      dist: racer.dist + 700, offset: racer.offset, owner: racer,
      target: ahead || null, bornAt: state.time,
    });
    racer.item = null;
    if (racer.isPlayer) sound.rocketLaunch();
  }
  syncSegments();
}

function hitRacer(racer, cause) {
  if (racer.finishedAt !== null) return;
  if (racer.shieldTime > 0) {
    racer.shieldTime = 0;
    if (racer.isPlayer) {
      sound.shieldPop();
      banner('SHIELD SAVED YOU!', '', 36, '#7ef2d4', 1.2);
    }
    return;
  }
  racer.spinTime = 1.25;
  racer.boostTime = 0;
  racer.drift = 0;
  racer.driftCharge = 0;
  if (racer.isPlayer) {
    sound.spinOut();
    state.shake = 0.35;
    banner(cause === 'peel' ? 'PEELED OUT!' : 'ROCKET HIT!', '', 40, '#ff8a3d', 1.2);
  }
}

// --- per-racer simulation ------------------------------------------------

function stepRacer(racer, dt, input) {
  const seg = state.track.segmentAt(racer.dist + PLAYER_Z);
  const speedPct = racer.speed / MAX_SPEED;
  const boosting = racer.boostTime > 0;
  const topSpeed = MAX_SPEED * (boosting ? 1.32 : 1) * (input.topScale || 1);

  if (racer.spinTime > 0) {
    racer.spinTime -= dt;
    racer.speed = Math.max(0, racer.speed - BRAKE * 0.55 * dt);
    racer.offset += Math.sin(state.time * 11 + racer.wobble) * dt * 0.7;
  } else if (state.phase === 'race' || state.phase === 'finished') {
    if (input.throttle) racer.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
    else racer.speed -= DECEL * dt;
    if (input.brake) racer.speed -= BRAKE * dt;
    racer.speed = Math.max(0, Math.min(topSpeed, racer.speed));

    // Steering bites harder with speed; drift trades grip for charge.
    const steerPower = 2.05 * Math.min(1, speedPct * 1.6 + 0.12);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && speedPct > 0.42;
    if (wantDrift && racer.drift === 0) racer.drift = Math.sign(input.steer);
    if (racer.drift !== 0) {
      if (!input.drift || speedPct < 0.3) {
        // Release: banked charge becomes boost, in two tiers.
        if (racer.driftCharge > 1.05) {
          racer.boostTime = Math.max(racer.boostTime, 1.25);
          if (racer.isPlayer) sound.driftBoost(2);
        } else if (racer.driftCharge > 0.45) {
          racer.boostTime = Math.max(racer.boostTime, 0.7);
          if (racer.isPlayer) sound.driftBoost(1);
        }
        racer.drift = 0;
        racer.driftCharge = 0;
      } else {
        racer.driftCharge += dt;
        racer.offset += racer.drift * steerPower * 0.62 * dt;
        if (racer.isPlayer && state.time - lastDriftSound > 0.22) {
          sound.screech();
          lastDriftSound = state.time;
        }
      }
    }
    if (racer.drift === 0) racer.offset += input.steer * steerPower * dt;
    racer.steerLean += ((racer.drift !== 0 ? racer.drift : input.steer) - racer.steerLean) * Math.min(1, dt * 9);
    // The curve throws every kart outward; counter-steer or drift it.
    racer.offset -= seg.curve * speedPct * dt * CENTRIFUGAL * (racer.drift !== 0 ? 0.35 : 1);
  }

  // Verge and snow slow you down; the fjord itself is out of bounds.
  if (Math.abs(racer.offset) > 1 && racer.speed > OFFROAD_LIMIT && !boosting) {
    racer.speed = Math.max(OFFROAD_LIMIT, racer.speed - DECEL * 2.6 * dt);
    if (racer.isPlayer) state.shake = Math.max(state.shake, 0.08);
  }
  racer.offset = Math.max(-2.1, Math.min(2.1, racer.offset));
  racer.boostTime = Math.max(0, racer.boostTime - dt);
  racer.shieldTime = Math.max(0, racer.shieldTime - dt);
  if (racer.itemRoll > 0) {
    racer.itemRoll -= dt;
    if (racer.itemRoll <= 0) finishRoll(racer);
  }
  racer.dist += racer.speed * dt;
}

function aiInput(racer, dt) {
  const lookAhead = state.track.segmentAt(racer.dist + PLAYER_Z + racer.speed * 0.55);
  const here = state.track.segmentAt(racer.dist + PLAYER_Z);
  // Racing line: hug the inside of the coming bend, wander a little.
  let target = -Math.sign(lookAhead.curve) * Math.min(0.62, Math.abs(lookAhead.curve) * 0.13)
    + Math.sin(state.time * 0.6 + racer.wobble) * 0.16;
  // Dodge peels and slower karts when there is room.
  for (const hz of state.hazards) {
    const gap = hz.dist - racer.dist;
    if (gap > 0 && gap < 2600 && Math.abs(hz.offset - racer.offset) < 0.4) {
      target = hz.offset + (racer.offset >= hz.offset ? 0.75 : -0.75);
    }
  }
  for (const other of state.racers) {
    if (other === racer) continue;
    const gap = other.dist - racer.dist;
    if (gap > 0 && gap < 1500 && Math.abs(other.offset - racer.offset) < 0.42) {
      target = other.offset + (racer.offset >= other.offset ? 0.7 : -0.7);
    }
  }
  const steer = Math.max(-1, Math.min(1, (target - racer.offset) * 2.4));
  const curveLoad = Math.abs(here.curve) * (racer.speed / MAX_SPEED);
  const brake = curveLoad > 4.6 * racer.def.brave + 1.6;
  const drift = Math.abs(here.curve) > 3.4 && racer.def.brave > 0.7
    && Math.sign(steer) === -Math.sign(here.curve);
  // Rubber band: the pack stays a pack, never a procession.
  const gapToPlayer = racer.dist - state.player.dist;
  const band = 1 - Math.max(-0.055, Math.min(0.07, gapToPlayer / 260000));
  const topScale = racer.def.skill * DIFF_SCALE[state.difficulty] * band;

  racer.itemTimer -= dt;
  if (racer.item && racer.itemTimer <= 0 && state.phase === 'race') {
    useItem(racer);
    racer.itemTimer = 5 + Math.random() * 7;
  }
  return { steer, throttle: !brake, brake, drift, topScale };
}

function playerInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: keys.has('ArrowUp') || keys.has('KeyW') || keys.has('MouseHold'),
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyL'),
    topScale: 1,
  };
}

function checkPickupsAndHazards() {
  for (const racer of state.racers) {
    const seg = state.track.segmentAt(racer.dist + PLAYER_Z * 0.4);
    if (seg.boxes && !racer.item && racer.itemRoll <= 0 && racer.spinTime <= 0) {
      for (let i = 0; i < seg.boxes.length; i++) {
        const off = seg.boxes[i];
        if (off !== null && Math.abs(off - racer.offset) < 0.30) {
          seg.boxes[i] = null;
          giveItem(racer);
          break;
        }
      }
    }
    if (seg.pad && racer.boostTime < 0.35 && Math.abs(racer.offset) < 0.45 && racer.speed > MAX_SPEED * 0.4) {
      racer.boostTime = 0.85;
      if (racer.isPlayer) sound.boost();
    }
  }
  // Peels: armed after a breath so the dropper does not eat their own.
  state.hazards = state.hazards.filter((hz) => {
    for (const racer of state.racers) {
      if (state.time - hz.bornAt < 0.8 && racer === hz.owner) continue;
      if (Math.abs(racer.dist - hz.dist) < 420 && Math.abs(racer.offset - hz.offset) < 0.30
        && racer.spinTime <= 0) {
        hitRacer(racer, 'peel');
        return false;
      }
    }
    return state.time - hz.bornAt < 45;
  });
  // Rockets chase their target's line and burst on contact.
  state.rockets = state.rockets.filter((rk) => {
    rk.dist += (MAX_SPEED * 1.45) * state.dt;
    if (rk.target && rk.target.finishedAt === null) {
      rk.offset += Math.max(-1, Math.min(1, (rk.target.offset - rk.offset) * 3)) * state.dt * 1.7;
      if (rk.dist >= rk.target.dist - 300) {
        hitRacer(rk.target, 'rocket');
        spawnParticles(VIEW.width / 2, VIEW.height * 0.45, 16, {
          colors: ['#ffd23f', '#ff8a3d', '#ff6f59'], size: 8, life: 0.6, spread: 120,
        });
        return false;
      }
    }
    return state.time - rk.bornAt < 6;
  });
}

function checkKartCollisions() {
  for (let i = 0; i < state.racers.length; i++) {
    for (let j = i + 1; j < state.racers.length; j++) {
      const a = state.racers[i], b = state.racers[j];
      const dz = Math.abs(a.dist - b.dist);
      const dx = Math.abs(a.offset - b.offset);
      if (dz < 620 && dx < 0.34) {
        const push = (0.34 - dx) * 0.5 * Math.sign(a.offset - b.offset || 1);
        a.offset += push;
        b.offset -= push;
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        faster.speed = Math.max(slower.speed * 0.96, faster.speed - MAX_SPEED * 0.10);
        if (a.isPlayer || b.isPlayer) {
          sound.thud();
          state.shake = Math.max(state.shake, 0.16);
        }
      }
    }
  }
}

function checkLapsAndFinish() {
  const totalDist = state.track.length * state.totalLaps;
  for (const racer of state.racers) {
    const lapNow = Math.floor(Math.max(0, racer.dist) / state.track.length) + 1;
    if (lapNow > racer.lap && racer.dist > 0) {
      racer.lap = lapNow;
      if (racer.isPlayer && state.phase === 'race') {
        const lapTime = state.raceTime - state.lapStartedAt;
        if (state.lapStartedAt > 0 && (!state.bestLap || lapTime < state.bestLap)) {
          state.bestLap = lapTime;
        }
        state.lapStartedAt = state.raceTime;
        if (lapNow === state.totalLaps) {
          banner('FINAL LAP!', 'Bring it home', 58, '#ffd23f', 1.8);
          sound.lapBell();
        } else if (lapNow < state.totalLaps) {
          banner(`LAP ${lapNow}`, '', 44, '#ffffff', 1.2);
          sound.lapBell();
        }
      }
    }
    if (racer.finishedAt === null && racer.dist >= totalDist) {
      racer.finishedAt = state.raceTime;
      if (racer.isPlayer && state.phase === 'race') {
        state.phase = 'finished';
        updatePlaces();
        if (state.player.place === 1) {
          sound.fanfare();
          spawnParticles(VIEW.width / 2, 120, 130, {
            colors: ['#ffd23f', '#37f2c8', '#ff6fa5', '#37c8f2', '#b678f0'],
            size: 10, life: 2.4, spread: 760, shape: 'rect', gravity: 190, vy: 60,
          });
        } else {
          sound.lapBell();
        }
      }
    }
  }
}

// --- frame ---------------------------------------------------------------

function step(dt) {
  state.dt = dt;
  state.time += dt;
  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 1 && after <= 3) sound.countdown(false);
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.lapStartedAt = 0;
      banner('GO!', '', 84, '#37f2c8', 0.9);
      sound.countdown(true);
    }
  }
  if (state.phase === 'race' || state.phase === 'finished') {
    if (state.phase === 'race') state.raceTime += dt;
    for (const racer of state.racers) {
      const input = racer.isPlayer
        ? (state.phase === 'finished' ? aiInput(racer, dt) : playerInput())
        : aiInput(racer, dt);
      stepRacer(racer, dt, input);
    }
    checkPickupsAndHazards();
    checkKartCollisions();
    checkLapsAndFinish();
    updatePlaces();
  }
  // Camera follows the player; sky and ridges parallax against the curve.
  const playerSeg = state.track.segmentAt(state.player.dist + PLAYER_Z);
  const speedPct = state.player.speed / MAX_SPEED;
  state.skyShift += playerSeg.curve * speedPct * dt * 0.6;
  state.hillShift += playerSeg.curve * speedPct * dt * 1.1;
  state.cameraDist = state.player.dist;
  state.cameraOffset = state.player.offset * 0.82;
  syncSegments();

  // Drift smoke and boost sparks from the player's tyres.
  const p = state.player;
  if (p.drift !== 0 && state.phase === 'race') {
    spawnParticles(VIEW.width / 2 - p.drift * 70, VIEW.height - 52, 3, {
      colors: [p.driftCharge > 1.05 ? '#b678f0' : p.driftCharge > 0.45 ? '#37c8f2' : '#e8f4ff'],
      size: 11, life: 0.55, spread: 46, grow: true, alpha: 0.55, vy: 26,
    });
  }
  if (p.boostTime > 0 && state.phase === 'race') {
    spawnParticles(VIEW.width / 2, VIEW.height - 46, 2, {
      colors: ['#7ef2d4', '#37c8f2', '#ffffff'], size: 5, life: 0.4, spread: 90, vy: 8,
    });
  }
  for (const part of state.particles) {
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += (part.gravity || 0) * dt;
    part.rot += (part.vr || 0) * dt;
  }
  state.particles = state.particles.filter((part) => part.life > 0);
  state.shake = Math.max(0, state.shake - dt);

  if (state.soundOn) {
    sound.engine(speedPct, p.boostTime > 0, state.phase === 'race');
  } else {
    sound.engine(0, false, false);
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 26, (Math.random() - 0.5) * state.shake * 18);
  }
  drawWorld(ctx, state);
  // The player's own kart, big at the bottom of the frame.
  const p = state.player;
  const bounce = Math.abs(p.offset) > 1 && p.speed > 0 ? Math.sin(state.time * 40) * 3 : 0;
  const kartW = 218;
  drawKart(ctx, p, VIEW.width / 2, VIEW.height - 26 + bounce, kartW, {
    lean: p.steerLean,
    boost: p.boostTime > 0,
    shield: p.shieldTime > 0,
    spin: p.spinTime > 0 ? state.time : 0,
    braking: playerInput().brake && state.phase === 'race',
    time: state.time,
  });
  drawParticles(ctx, state.particles);
  ctx.restore();

  if (state.phase === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.phase === 'countdown') {
      const n = Math.max(1, Math.ceil(state.countdown));
      ctx.fillStyle = 'rgba(7,11,29,0.55)';
      ctx.beginPath();
      ctx.arc(VIEW.width / 2, 150, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#37f2c8';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 76px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), VIEW.width / 2, 154);
      ctx.font = '800 19px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText('Hold W to rev — release on GO for a clean start', VIEW.width / 2, 238);
    }
    if (state.phase === 'finished') drawResults(ctx, state);
    if (state.paused) drawPaused(ctx);
  }
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!state.paused && !state.frozen) step(dt);
  render();
  requestAnimationFrame(frame);
}

// --- input ---------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (state.soundOn) sound.wake();
  keys.add(e.code);
  if (e.code === 'Space' && state.phase === 'race' && !state.paused) useItem(state.player);
  if ((e.code === 'KeyP' || e.code === 'Escape') && (state.phase === 'race' || state.phase === 'countdown')) {
    state.paused = !state.paused;
  }
  if (e.code === 'KeyR' && state.phase === 'race') {
    state.player.offset = 0;
    state.player.speed = Math.min(state.player.speed, MAX_SPEED * 0.3);
    state.player.spinTime = 0;
  }
  if (e.code === 'Enter' && (state.phase === 'title' || state.phase === 'finished')) startCountdown();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * VIEW.width / rect.width,
    y: (e.clientY - rect.top) * VIEW.height / rect.height,
  };
}
canvas.addEventListener('mousemove', (e) => { state.mouse = canvasPos(e); });
canvas.addEventListener('mousedown', (e) => {
  if (state.soundOn) sound.wake();
  const pos = canvasPos(e);
  if (state.phase === 'title') {
    for (const b of titleButtons(state)) {
      if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
        if (b.id === 'start') startCountdown();
        if (b.id === 'laps') state.totalLaps = state.totalLaps >= 5 ? 2 : state.totalLaps + 1;
        if (b.id === 'diff') {
          state.difficulty = state.difficulty === 'CHILL' ? 'CLUB'
            : state.difficulty === 'CLUB' ? 'PRO' : 'CHILL';
        }
        if (b.id === 'sound') state.soundOn = !state.soundOn;
        return;
      }
    }
  } else if (state.phase === 'finished') {
    startCountdown();
  } else if (state.phase === 'race' && !state.paused) {
    // Click fires the item; holding the mouse also holds the throttle.
    useItem(state.player);
    keys.add('MouseHold');
  }
});
window.addEventListener('mouseup', () => keys.delete('MouseHold'));

// --- screenshot staging (?scene=...) -------------------------------------
// Deterministic tableaux rendered through the same code as live play, so
// the handed-in screenshots are real frames of this game.

function stageScene(name) {
  resetRace();
  state.frozen = true;
  const p = state.player;
  const rivals = state.racers.slice(1);
  const put = (racer, ahead, offset, extra = {}) => {
    racer.dist = p.dist + ahead;
    racer.offset = offset;
    Object.assign(racer, extra);
  };

  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 1.6;
    p.dist = -5400; p.offset = 0.42;
    const slots = [[-0.42, 5000], [0.42, 5000], [-0.42, 4100], [0.42, 4100],
      [-0.42, 3200], [0.42, 3200], [-0.35, 2300]];
    rivals.forEach((r, i) => put(r, slots[i][1], slots[i][0]));
    state.time = 12.0;
  } else if (name === 'cover') {
    // Lap 2, third place, mid-drift through the lighthouse bend with the
    // item row ahead and two rivals to hunt.
    state.phase = 'race';
    state.raceTime = 47.3;
    state.bestLap = 31.8;
    p.dist = state.track.length * 1.225;
    p.offset = 0.18;
    p.speed = MAX_SPEED * 0.94;
    p.lap = 2;
    p.drift = 1;
    p.driftCharge = 0.8;
    p.steerLean = 0.9;
    p.item = 'rocket';
    put(rivals[0], 5200, -0.30, { lap: 2, item: 'shield' });
    put(rivals[2], 2400, -0.40, { lap: 2, boostTime: 1 });
    put(rivals[1], -1600, 0.48, { lap: 2 });
    put(rivals[3], -1800, 0.35, { lap: 2 });
    put(rivals[4], -3400, -0.3, { lap: 2 });
    put(rivals[5], -5200, 0.1, { lap: 2 });
    put(rivals[6], -7000, -0.15, { lap: 2 });
    state.time = 30.0;
    banner('LAP 2', 'Rocket ready — SPACE to fire', 40, '#ffffff', 99);
    spawnParticles(VIEW.width / 2 - 78, VIEW.height - 50, 26, {
      colors: ['#37c8f2', '#e8f4ff'], size: 13, life: 0.9, spread: 70, grow: true, alpha: 0.5, vy: 30,
    });
    for (const part of state.particles) part.life = part.maxLife * (0.35 + Math.random() * 0.6);
  } else if (name === 'drift') {
    // Final lap, second place, boost lit, shielded leader, peel on the line.
    state.phase = 'race';
    state.raceTime = 83.6;
    state.bestLap = 30.4;
    p.dist = state.track.length * 2.685;
    p.offset = -0.12;
    p.speed = MAX_SPEED * 1.18;
    p.lap = 3;
    p.boostTime = 0.9;
    p.steerLean = -0.55;
    p.item = 'triple';
    p.tripleLeft = 2;
    put(rivals[3], 2600, 0.22, { lap: 3, shieldTime: 5 });
    put(rivals[0], -2100, -0.4, { lap: 3 });
    put(rivals[5], -3900, 0.3, { lap: 3 });
    put(rivals[1], -5600, 0, { lap: 3 });
    put(rivals[2], -7400, -0.2, { lap: 3 });
    put(rivals[4], -9200, 0.2, { lap: 3 });
    put(rivals[6], -11000, 0, { lap: 3 });
    state.hazards = [{ dist: p.dist + 4300, offset: -0.45, owner: rivals[3], bornAt: 0 }];
    state.time = 44.0;
    banner('FINAL LAP!', 'Second place — the shielded leader is in reach', 52, '#ffd23f', 99);
    spawnParticles(VIEW.width / 2, VIEW.height - 44, 22, {
      colors: ['#7ef2d4', '#37c8f2', '#ffffff'], size: 6, life: 0.7, spread: 120, vy: 14,
    });
  } else if (name === 'finish') {
    // Crossing the line first: gantry, chequered paint, confetti, results.
    state.phase = 'finished';
    state.raceTime = 94.2;
    state.bestLap = 30.4;
    p.dist = state.track.length * 3 - 5600;
    p.offset = 0.05;
    p.speed = MAX_SPEED * 1.05;
    p.lap = 3;
    p.boostTime = 0.8;
    p.finishedAt = 94.2;
    const gaps = [1.8, 3.1, 4.6, 6.2, 7.9, 9.8, 12.4];
    rivals.forEach((r, i) => {
      put(r, -(2600 + gaps[i] * 2600), [-0.4, 0.45, -0.15, 0.3, -0.5, 0.1, -0.3][i],
        { lap: 3, finishedAt: 94.2 + gaps[i] });
    });
    state.time = 58.0;
    spawnParticles(VIEW.width / 2, 110, 120, {
      colors: ['#ffd23f', '#37f2c8', '#ff6fa5', '#37c8f2', '#b678f0'],
      size: 10, life: 2.4, spread: 780, shape: 'rect', gravity: 0, vy: 40,
    });
    for (const part of state.particles) {
      part.y = 40 + Math.random() * 300;
      part.life = part.maxLife * (0.4 + Math.random() * 0.6);
    }
  } else if (name === 'title') {
    state.phase = 'title';
    p.dist = state.track.length * 0.225;
    p.offset = 0;
    rivals.forEach((r, i) => put(r, 2400 + i * 2100, [-0.4, 0.35, -0.1, 0.5, -0.5, 0.15, -0.25][i]));
    state.time = 8.0;
  }
  state.cameraDist = p.dist;
  state.cameraOffset = p.offset * 0.82;
  syncSegments();
  updatePlaces();
  if (name === 'finish') state.player.place = 1;
}

const scene = new URLSearchParams(location.search).get('scene');
if (scene) {
  document.body.classList.add('shot');
  stageScene(scene);
}
else {
  resetRace();
  // Attract mode behind the title: karts parked on the start straight.
  state.player.dist = -3350;
  state.cameraDist = state.player.dist;
  syncSegments();
  updatePlaces();
}
requestAnimationFrame(frame);
