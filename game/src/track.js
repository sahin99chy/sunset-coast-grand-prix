// track.js — the Sunset Coast circuit: its shape, its geometry and its scenery.
// One job: know where the road is. Everything else (cars, drawing, rules)
// asks this module: the centre line, the nearest point on it, the distance
// from it, and where the checkpoints and decorations sit.

import { mulberry32 } from './random.js';

/** The road is this wide, in world units. */
export const TRACK_WIDTH = 124;
export const HALF_WIDTH = TRACK_WIDTH / 2;

/** World bounds the camera and the scenery stay inside. */
export const WORLD = { minX: 320, minY: 140, maxX: 2480, maxY: 1660 };

/**
 * The circuit's control points, clockwise, y down. The main straight runs
 * east along the sea at the bottom; the start/finish line sits mid-straight
 * so the grid queues on the straight behind it. The north side holds the
 * Sunset Chicane (a left-right flick on the north straight) and the Harbor
 * Hairpin; the west side holds the Palm Esses and the tight Last Hairpin
 * onto the straight.
 */
export const CONTROL_POINTS = [
  [1300, 1450], // start / finish, mid main straight
  [2000, 1450], // end of the main straight
  [2280, 1100], // turn 1, right-hander
  [2240, 620], // east straight
  [1950, 360], // turn 2, fast sweeper
  [1680, 300], // north straight
  [1480, 380], // Sunset Chicane, left
  [1240, 300], // Sunset Chicane, right
  [1000, 350], // hairpin approach
  [680, 560], // Harbor Hairpin apex
  [720, 900], // hairpin exit
  [1020, 1020], // Palm Esses, right
  [760, 1180], // Palm Esses, left
  [600, 1250], // Last Hairpin, in
  [620, 1390], // Last Hairpin, apex
  [820, 1410], // Last Hairpin, out; the straight runs from here to the line
];

/** How many samples each spline segment is cut into. */
const SAMPLES_PER_SEGMENT = 60;

/**
 * A closed Catmull-Rom spline through the control points, sampled into a
 * centre line. Each sample carries its position, its tangent, its normal
 * and its curvature (how sharply the road bends there).
 */
export function buildCircuit(points = CONTROL_POINTS) {
  const n = points.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const t = s / SAMPLES_PER_SEGMENT;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      samples.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curvature: 0 });
    }
  }
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const s = samples[i];
    s.tx = dx / len;
    s.ty = dy / len;
    s.nx = -s.ty;
    s.ny = s.tx;
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const cross = prev.tx * next.ty - prev.ty * next.tx;
    const dot = prev.tx * next.tx + prev.ty * next.ty;
    samples[i].curvature = Math.atan2(cross, dot);
  }
  return { samples, count };
}

/**
 * The nearest centre-line sample to a point. Searches a window around the
 * hint first (a car moves a little each frame), and falls back to a full
 * scan when the hint is stale. Returns the sample index, the distance to
 * the centre line, and which side of it the point is on.
 */
export function nearestOnTrack(circuit, x, y, hint = 0) {
  const { samples, count } = circuit;
  let best = -1;
  let bestDist = Infinity;
  const probe = (i) => {
    const s = samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  };
  const window = 48;
  for (let k = -window; k <= window; k++) {
    probe(((hint + k) % count + count) % count);
  }
  if (bestDist > 240 * 240) {
    for (let i = 0; i < count; i++) probe(i);
  }
  const s = samples[best];
  const side = Math.sign((x - s.x) * s.nx + (y - s.y) * s.ny) || 1;
  return { index: best, distance: Math.sqrt(bestDist), side };
}

/** How far along the lap a sample index is, 0 at the start line, 1 a lap on. */
export function lapProgress(circuit, index) {
  return index / circuit.count;
}

/** Sample indices of the three checkpoint gates (the start line is index 0). */
export function checkpointIndices(circuit) {
  return [0.25, 0.5, 0.75].map((f) => Math.floor(f * circuit.count));
}

/**
 * Track features: five boost pads (cyan chevrons, a burst of speed), three
 * oil slicks (lose grip for a moment) and a tunnel on the north straight.
 * Placed by lap fraction so they sit on the straights and corner exits,
 * never in a braking zone.
 */
export function makeTrackFeatures(circuit) {
  const at = (f) => Math.floor(f * circuit.count);
  return {
    boostPads: [
      { index: at(0.06), side: 0 }, // main straight, just past the line
      { index: at(0.18), side: -18 }, // east straight, mid-straight
      { index: at(0.30), side: 0 }, // east straight, after turn 1
      { index: at(0.47), side: -18 }, // north straight, before the hairpin
      { index: at(0.90), side: 18 }, // main straight, after the Last Hairpin
    ],
    oilSlicks: [
      { index: at(0.58), side: -28 }, // Harbor Hairpin exit
      { index: at(0.66), side: -30 }, // Palm Esses exit
      { index: at(0.86), side: 28 }, // Last Hairpin exit
    ],
    // The tunnel: a roof frame over the north straight, lap fractions
    // 0.37-0.43. Cars stay visible under it; it is never a cover.
    tunnel: { start: at(0.37), end: at(0.43) },
    // The coastal bridge: the east straight (lap fractions 0.13-0.175)
    // crosses a lagoon on a bridge deck. Render-only: the road geometry
    // never changes, so the physics and the autopilot are untouched.
    bridge: bridgeGeometry(circuit),
  };
}

/**
 * The lagoon the east straight crosses, and the bridge deck over it. The
 * lagoon is an axis-aligned water ellipse whose eastern edge the road runs
 * through: its centre is offset 220 from the road along the sample normal
 * (west, infield), so the east grandstand stays on dry land. rx is the
 * perpendicular extent, ry the along-track extent.
 */
export function bridgeGeometry(circuit) {
  const at = (f) => Math.floor(f * circuit.count);
  const start = at(0.13);
  const end = at(0.175);
  const midIndex = Math.floor((start + end) / 2);
  const mid = circuit.samples[midIndex];
  // The lagoon sits to the west (infield) of the road: its centre is
  // offset from the road by 160 along the sample normal (west), so the
  // road crosses the lagoon's eastern half and water shows on both sides
  // of the deck, while the east grandstand stays on dry land. rx is the
  // perpendicular extent, ry the along-track extent.
  return {
    start,
    end,
    midIndex,
    cx: mid.x - mid.nx * 160,
    cy: mid.y - mid.ny * 160,
    rx: 260,
    ry: 185,
  };
}

/**
 * The scenery, placed once from a fixed seed so every load looks the same:
 * palm trees on the grass, tyre stacks guarding the outside of the sharp
 * corners, a grandstand over the main straight, buoys out in the sea, and
 * slow clouds drifting high above the circuit.
 */
export function makeDecorations(circuit) {
  const next = mulberry32(7);
  const bridge = bridgeGeometry(circuit);
  const palms = [];
  let guard = 0;
  while (palms.length < 84 && guard < 4000) {
    guard++;
    const x = 380 + next() * 2040;
    const y = 200 + next() * 1330;
    if (y > 1540) continue; // the sea and the sand stay clear
    const near = nearestOnTrack(circuit, x, y, 0);
    if (near.distance < 132) continue; // keep off the road and its verges
    // The bridge lagoon stays clear of palms, with a small margin.
    const bx = (x - bridge.cx) / bridge.rx;
    const by = (y - bridge.cy) / bridge.ry;
    if (bx * bx + by * by < 1.15) continue;
    if (palms.some((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < 52 * 52)) continue;
    palms.push({ x, y, size: 15 + next() * 9, lean: (next() - 0.5) * 0.35 });
  }

  // Tyre stacks on the outside of the six sharpest bends.
  const byBend = circuit.samples
    .map((s, i) => ({ i, bend: Math.abs(s.curvature) }))
    .sort((a, b) => b.bend - a.bend);
  const tires = [];
  const used = [];
  for (const { i } of byBend) {
    if (tires.length >= 6) break;
    if (used.some((u) => Math.abs(u - i) < 40 || Math.abs(u - i) > circuit.count - 40)) continue;
    used.push(i);
    const s = circuit.samples[i];
    const side = Math.sign(s.curvature) || 1;
    for (let k = -1; k <= 1; k++) {
      const at = circuit.samples[(i + k * 7 + circuit.count) % circuit.count];
      tires.push({
        x: at.x + at.nx * side * (HALF_WIDTH + 26),
        y: at.y + at.ny * side * (HALF_WIDTH + 26),
        r: 11,
      });
    }
  }

  const buoys = [];
  for (let i = 0; i < 9; i++) {
    buoys.push({ x: 480 + next() * 1900, y: 1595 + next() * 45 });
  }

  // Clouds drift slowly across the sky, each with its own speed and size.
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    clouds.push({
      x: 420 + next() * 2000,
      y: 180 + next() * 1250,
      r: 90 + next() * 90,
      speed: 6 + next() * 10,
      alpha: 0.10 + next() * 0.08,
    });
  }

  // Yachts out in the sea, bobbing gently. Placed after the clouds so the
  // seeded order above (palms, buoys, clouds) never moves.
  const yachts = [];
  for (let i = 0; i < 4; i++) {
    yachts.push({
      x: 560 + next() * 1680,
      y: 1612 + next() * 55,
      size: 15 + next() * 9,
      phase: next() * 6.28,
    });
  }

  // The blimp, drifting over the infield like the clouds.
  const blimp = { x: 1450, y: 820, r: 62, speed: 6 };

  // The lighthouse on the sand by the main straight, a coastal landmark
  // the field races past every lap. Fixed, not seeded, so it never moves.
  // It stands on the sand (y 1560, clear of the road at y 1450 +/- 62
  // and of the palms, which stop at y 1540), just ahead of the grid by
  // the pole car, so it photographs in the start and finish shots; the
  // beam turns on for lap 3, when the sun is gone.
  const lighthouse = { x: 1150, y: 1560 };

  // Birds drifting across the sky, wings oscillating as they go.
  const birds = [];
  for (let i = 0; i < 5; i++) {
    birds.push({
      x: 500 + next() * 1900,
      y: 300 + next() * 900,
      speed: 20 + next() * 25,
      phase: next() * 6.28,
    });
  }

  // The ferris wheel on the infield by the main straight, west of the
  // main grandstand: a coastal landmark the field races past every lap,
  // and a second big shape in the start and finish shots beside the
  // lighthouse. Fixed, not seeded, so it never moves. Its edge clears
  // the road by 29 units (nearest road centre 151, road half-width 62,
  // wheel radius 60) and it sits clear of the grandstand (its right edge
  // touches the stand's left edge, its base 32 above the stand's roof).
  const ferrisWheel = { x: 1020, y: 1220, r: 60 };

  // Trackside billboards, placed by lap fraction and side (side -1 is
  // the infield, left of travel; +1 is the outside). They face the road,
  // so they read from the racing line, and they sit 100-140 units off
  // the centre line, clear of the road, the lagoon and both grandstands.
  // The beach board (f 0.95, sea side) photographs in the start and
  // finish shots; the three infield boards photograph in the race shot.
  const billboardDefs = [
    { f: 0.95, side: 1, dist: 100, text: 'SUNSET COAST', color: '#f5b83d' },
    { f: 0.10, side: -1, dist: 100, text: 'BOOST', color: '#29e6ff' },
    { f: 0.20, side: -1, dist: 100, text: 'GRAND PRIX', color: '#e84a8a' },
    { f: 0.28, side: -1, dist: 140, text: 'SUNSET COAST', color: '#f5b83d' },
  ];
  const billboards = billboardDefs.map((b) => {
    const s = circuit.samples[Math.floor(b.f * circuit.count)];
    return {
      x: s.x + s.nx * b.side * b.dist,
      y: s.y + s.ny * b.side * b.dist,
      angle: Math.atan2(s.ty, s.tx),
      text: b.text,
      color: b.color,
    };
  });

  // The main grandstand and the east stand, each with the nearest
  // centre-line sample to its middle, so the crowd wave can run when the
  // leader passes it.
  const grandstand = { x: 1080, y: 1312, w: 300, h: 46 };
  grandstand.sampleIndex = nearestOnTrack(circuit, grandstand.x + grandstand.w / 2, grandstand.y + grandstand.h / 2, 0).index;
  // Second stand on the east straight, by turn 1: 28 fans in 2 rows.
  const grandstand2 = { x: 2352, y: 640, w: 46, h: 300, vertical: true, rows: 2, cols: 14 };
  grandstand2.sampleIndex = nearestOnTrack(circuit, grandstand2.x + grandstand2.w / 2, grandstand2.y + grandstand2.h / 2, 0).index;

  return {
    palms,
    tires,
    buoys,
    clouds,
    yachts,
    blimp,
    birds,
    lighthouse,
    ferrisWheel,
    billboards,
    grandstand,
    grandstand2,
  };
}
