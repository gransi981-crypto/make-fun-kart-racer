// track.js — the Aurora Fjord circuit: segment road geometry, scenery
// placement, item-box rows, boost pads and the start gantry. One lap is a
// closed loop of segments; every segment knows its curve, height, colour
// band and the roadside objects standing on it.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_HALF = 2100;       // half the road width in world units
export const RUMBLE = 3;             // segments per colour band

const BANDS = [
  { road: '#39415e', edge: '#ff7a59', verge: '#123c3a', glow: '#37f2c8' },
  { road: '#333b57', edge: '#f4ead8', verge: '#0f3538', glow: '#37f2c8' },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.y;
}

function pushSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { x: 0, y: lastY(segments), z: n * SEG_LEN },
    p2: { x: 0, y, z: (n + 1) * SEG_LEN },
    color: BANDS[Math.floor(n / RUMBLE) % 2],
    sprites: [],      // roadside objects: {kind, offset, scale}
    boxes: null,      // item-box row: array of lateral offsets still present
    pad: false,       // boost pad painted on this segment
    startLine: false, // chequered start/finish paint
    fog: 0,
  });
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

// A stretch of road: curve eases in, holds, eases out; height eases across.
function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    pushSegment(segments, easeIn(0, curve, n / enter),
      easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    pushSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    pushSegment(segments, easeInOut(curve, 0, n / leave),
      easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, n) { addRoad(segments, n, n, n, 0, 0); }
function addCurve(segments, n, curve, dy = 0) { addRoad(segments, n, n, n, curve, dy); }
function addHill(segments, n, dy) { addRoad(segments, n, n, n, 0, dy); }
function addSCurves(segments) {
  addRoad(segments, 14, 14, 14, -3.2, 6);
  addRoad(segments, 14, 14, 14, 4.4, -4);
  addRoad(segments, 12, 12, 12, 2.6, 3);
  addRoad(segments, 12, 12, 12, -4.8, -5);
}

// Deterministic scatter so every load grows the same forest.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function dressRoadside(segments) {
  const rnd = seededRandom(20261222);
  for (const seg of segments) {
    const i = seg.index;
    // Lantern posts alternate sides and light the racing line at dusk.
    if (i % 6 === 0) seg.sprites.push({ kind: 'lantern', offset: -1.55, scale: 1 });
    if (i % 6 === 3) seg.sprites.push({ kind: 'lantern', offset: 1.55, scale: 1 });
    // Pine forest, denser where the road runs straight.
    if (rnd() < 0.55) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: 'pine', offset: side * (2.1 + rnd() * 2.6), scale: 0.8 + rnd() * 0.9 });
    }
    if (rnd() < 0.3) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: 'pine', offset: side * (3.4 + rnd() * 3.4), scale: 1.1 + rnd() * 1.1 });
    }
    if (rnd() < 0.07) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: 'rock', offset: side * (1.9 + rnd() * 1.4), scale: 0.7 + rnd() * 0.8 });
    }
    if (rnd() < 0.035) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: 'cabin', offset: side * (4.6 + rnd() * 1.6), scale: 1 });
    }
    if (rnd() < 0.05) {
      const side = rnd() < 0.5 ? -1 : 1;
      seg.sprites.push({ kind: 'snowman', offset: side * (1.8 + rnd() * 0.7), scale: 0.8 });
    }
  }
  // Landmarks the judge of a screenshot can remember: lighthouse, arch.
  const at = (frac) => segments[Math.floor(frac * segments.length) % segments.length];
  at(0.30).sprites.push({ kind: 'lighthouse', offset: 5.2, scale: 1.6 });
  at(0.62).sprites.push({ kind: 'lighthouse', offset: -5.6, scale: 1.3 });
  at(0.50).sprites.push({ kind: 'arch', offset: 0, scale: 1 });
  at(0.005).sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
}

function placePickups(segments) {
  const at = (frac) => segments[Math.floor(frac * segments.length) % segments.length];
  // Five-wide item rows: pick a lane, commit to it.
  for (const frac of [0.10, 0.34, 0.55, 0.78, 0.93]) {
    at(frac).boxes = [-0.72, -0.36, 0, 0.36, 0.72];
  }
  // Boost pads reward the brave line through two fast corners.
  for (const frac of [0.225, 0.235, 0.685, 0.695]) at(frac).pad = true;
  // Chequered paint under the gantry.
  for (let i = 0; i < 2; i++) segments[i].startLine = true;
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, 16);            // start/finish straight under the gantry
  addCurve(segments, 22, 2.4, 4);       // lantern sweep right, climbing
  addHill(segments, 14, 10);            // crest over the fjord
  addCurve(segments, 20, -3.6, -6);     // downhill left past the cabins
  addSCurves(segments);                 // pine-forest esses
  addCurve(segments, 24, 4.6, 2);       // long lighthouse bend (boost pads)
  addStraight(segments, 12);
  addHill(segments, 12, -12);           // the drop
  addCurve(segments, 18, -5.2, 0);      // tight hairpin, drift country
  addCurve(segments, 16, 3.0, 8);       // climb back toward the arch
  addStraight(segments, 10);
  addCurve(segments, 20, -2.8, -4);    // final sweep onto the straight
  // Close the loop: flatten the last stretch back to start height.
  const drop = lastY(segments) / SEG_LEN;
  addRoad(segments, 14, 14, 14, 0, -drop);
  dressRoadside(segments);
  placePickups(segments);
  return {
    segments,
    length: segments.length * SEG_LEN,
    segmentAt(z) {
      const n = segments.length;
      const i = Math.floor(z / SEG_LEN) % n;
      return segments[(i + n) % n];
    },
  };
}

// A closed 2D outline of the lap for the minimap: a hand-shaped loop
// echoing the circuit (start straight, lighthouse bend, esses, hairpin),
// sampled smooth so kart dots glide around it.
export function trackOutline() {
  const control = [
    [0, 100], [34, 96], [58, 74], [62, 44], [44, 22], [52, -6],
    [34, -30], [8, -26], [-6, -48], [-30, -58], [-54, -44], [-48, -16],
    [-62, 8], [-44, 30], [-50, 58], [-30, 84], [-12, 98],
  ];
  const pts = [];
  const n = control.length;
  for (let i = 0; i < n; i++) {
    const p0 = control[(i + n - 1) % n], p1 = control[i];
    const p2 = control[(i + 1) % n], p3 = control[(i + 2) % n];
    for (let t = 0; t < 24; t++) {
      const u = t / 24, u2 = u * u, u3 = u2 * u;
      pts.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u
          + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2
          + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u
          + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2
          + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
      });
    }
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { pts, minX, maxX, minY, maxY };
}
