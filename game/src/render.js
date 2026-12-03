// render.js — everything the eye sees.
// One job: draw the world. The camera chases the player with the car
// pointing up the screen, the road, kerbs, palms and sea slide past, and
// the skid marks, smoke and sparks sell the speed. The HUD lives in the DOM
// (hud.js); this file only paints the canvas.

import { HALF_WIDTH, TRACK_WIDTH } from './track.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';

/** Sunset coast palette: warm grass, sand, teal sea, dusk asphalt. */
export const PALETTE = {
  grass: '#b99a55',
  grassDark: '#a8873f',
  sand: '#e8cf96',
  sea: '#2e7f8a',
  seaDeep: '#1f5f6e',
  asphalt: '#3b4048',
  asphaltEdge: '#2f333c',
  kerbRed: '#d84a3a',
  kerbWhite: '#f2ead8',
  lineWhite: '#f5f1e6',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A top-down race car, nose to the right, drawn at its world position. */
export function drawCar(ctx, car, color, dark, number, braking, livery = 'stripe') {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(20, 12, 4, 0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 4, CAR_LENGTH * 0.62, CAR_WIDTH * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a tapered nose, a flat tail.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 3);
  ctx.lineTo(CAR_LENGTH * 0.18, -CAR_WIDTH / 2);
  ctx.quadraticCurveTo(CAR_LENGTH / 2, -CAR_WIDTH * 0.32, CAR_LENGTH / 2, 0);
  ctx.quadraticCurveTo(CAR_LENGTH / 2, CAR_WIDTH * 0.32, CAR_LENGTH * 0.18, CAR_WIDTH / 2);
  ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2 - 3);
  ctx.quadraticCurveTo(-CAR_LENGTH / 2 - 3, 0, -CAR_LENGTH / 2, -CAR_WIDTH / 2 + 3);
  ctx.closePath();
  ctx.fill();
  // Livery: each rival wears a different paint scheme so the twelve cars
  // read as twelve characters, not twelve copies of one car. The player
  // keeps the gold centre stripe.
  if (livery === 'bands') {
    ctx.fillStyle = dark;
    ctx.fillRect(-CAR_LENGTH * 0.28, -CAR_WIDTH / 2 + 2, CAR_LENGTH * 0.52, 3);
    ctx.fillRect(-CAR_LENGTH * 0.28, CAR_WIDTH / 2 - 5, CAR_LENGTH * 0.52, 3);
  } else if (livery === 'twotone') {
    // A dark nose panel over the front half of the body.
    ctx.fillStyle = dark;
    ctx.fillRect(CAR_LENGTH * 0.08, -CAR_WIDTH / 2 + 3, CAR_LENGTH * 0.34, CAR_WIDTH - 6);
  } else if (livery === 'checker') {
    // A checkered tail band, two rows of four squares at the rear.
    const sq = 3.5;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f1e6' : dark;
        ctx.fillRect(-CAR_LENGTH / 2 + 2 + c * sq, -CAR_WIDTH / 2 + 2 + r * sq, sq, sq);
      }
    }
  } else if (livery === 'flash') {
    // A diagonal lightning flash down the side of the body.
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-CAR_LENGTH * 0.3, -CAR_WIDTH / 2 + 4);
    ctx.lineTo(-CAR_LENGTH * 0.05, CAR_WIDTH / 2 - 5);
    ctx.lineTo(CAR_LENGTH * 0.08, CAR_WIDTH / 2 - 5);
    ctx.lineTo(CAR_LENGTH * 0.3, -CAR_WIDTH / 2 + 4);
    ctx.stroke();
  } else {
    // 'stripe': the classic centre stripe.
    ctx.fillStyle = dark;
    ctx.fillRect(-CAR_LENGTH * 0.28, -3.5, CAR_LENGTH * 0.52, 7);
  }
  ctx.fillStyle = '#20242c';
  roundRect(ctx, -6, -CAR_WIDTH / 2 + 4, 15, CAR_WIDTH - 8, 4);
  ctx.fill();
  // Windshield.
  ctx.fillStyle = '#9fd8e8';
  ctx.fillRect(9, -CAR_WIDTH / 2 + 5, 5, CAR_WIDTH - 10);
  // Number roundel on the roof.
  ctx.fillStyle = '#f5f1e6';
  ctx.beginPath();
  ctx.arc(-1, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), -1, 0.5);
  // Headlights and brake lights.
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 3, 2, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 7, 2, 4);
  ctx.fillStyle = braking ? '#ff2e2e' : '#7a1f1f';
  ctx.fillRect(-CAR_LENGTH / 2 - 1, -CAR_WIDTH / 2 + 3, 2, 4);
  ctx.fillRect(-CAR_LENGTH / 2 - 1, CAR_WIDTH / 2 - 7, 2, 4);
  ctx.restore();
}

/** Start/finish gantry at sample 0: posts, a beam with checkered trim and
 * the event name along it. Drawn before the cars, like the tunnel portals,
 * so the field drives under it and it photographs in the start shot. */
function drawGantry(ctx, circuit) {
  const s = circuit.samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  // Posts at the road edges.
  ctx.fillStyle = '#1c1e24';
  ctx.fillRect(-7, -HALF_WIDTH - 10, 14, 20);
  ctx.fillRect(-7, HALF_WIDTH - 10, 14, 20);
  // Beam across the road.
  ctx.fillStyle = '#23262e';
  ctx.fillRect(-7, -HALF_WIDTH - 10, 14, TRACK_WIDTH + 20);
  // Checkered trim down both long edges of the beam.
  const squares = 12;
  const step = (TRACK_WIDTH + 20) / squares;
  for (let i = 0; i < squares; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f5f1e6' : '#141414';
    ctx.fillRect(-7, -HALF_WIDTH - 10 + i * step, 4, step);
    ctx.fillRect(3, -HALF_WIDTH - 10 + i * step, 4, step);
  }
  // Event name along the beam, dark-backed so it reads on the checker.
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#141414';
  ctx.fillText('SUNSET COAST GRAND PRIX', 1, 1);
  ctx.fillStyle = '#f5b83d';
  ctx.fillText('SUNSET COAST GRAND PRIX', 0, 0);
  ctx.restore();
  ctx.restore();
}

/** Floodlight glow pools on lap 3, when the sun is gone: both grandstands,
 * the gantry and the tunnel portals. Drawn on the ground, before the cars,
 * so the field drives through the light. */
function drawFloodlightPools(ctx, circuit, decorations, features) {
  const pool = (x, y, r) => {
    const g = ctx.createRadialGradient(x, y, 6, x, y, r);
    g.addColorStop(0, 'rgba(255, 220, 140, 0.20)');
    g.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const g1 = decorations.grandstand;
  pool(g1.x + g1.w / 2, g1.y + g1.h / 2, 170);
  const g2 = decorations.grandstand2;
  pool(g2.x + g2.w / 2, g2.y + g2.h / 2, 170);
  const line = circuit.samples[0];
  pool(line.x, line.y, 120);
  if (features && features.tunnel) {
    const a = circuit.samples[features.tunnel.start];
    const b = circuit.samples[features.tunnel.end];
    pool(a.x, a.y, 110);
    pool(b.x, b.y, 110);
  }
}

/** Fireworks over the sea and the main grandstand on the final lap: four
 * bursts on a slow cycle, so the last straight always has colour in the
 * sky. Render-only; the phases are chosen so a staged lap-3 shot at
 * time 4.2 catches two bursts mid-bloom. */
function drawFireworks(ctx, time) {
  const bursts = [
    { x: 1000, y: 1630, color: '#f5b83d', offset: 0 },
    { x: 1500, y: 1660, color: '#e84a8a', offset: 0.75 },
    { x: 2000, y: 1640, color: '#29e6ff', offset: 1.5 },
    { x: 1250, y: 1300, color: '#f5f1e6', offset: 2.25 },
  ];
  const cycle = 3.0;
  const window = 1.8;
  for (const b of bursts) {
    const phase = (time + b.offset) % cycle;
    if (phase >= window) continue;
    const spread = phase * 46;
    const alpha = Math.max(0.3, 1 - phase / window);
    if (phase < 0.25) {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + b.offset;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(a) * spread * 0.55, b.y + Math.sin(a) * spread * 0.55);
      ctx.lineTo(b.x + Math.cos(a) * spread, b.y + Math.sin(a) * spread);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/** The checkered start/finish line across the road at sample 0. */
function drawStartLine(ctx, circuit) {
  const s = circuit.samples[0];
  const squares = 8;
  const step = TRACK_WIDTH / squares;
  for (let i = 0; i < squares; i++) {
    const off = -HALF_WIDTH + i * step;
    ctx.fillStyle = i % 2 === 0 ? '#141414' : '#f5f1e6';
    ctx.fillRect(s.x + s.nx * off - s.tx * 5, s.y + s.ny * off - s.ty * 5, 10, step);
  }
}

/** Red and white kerb blocks on the outside of the sharp corners. */
function drawKerbs(ctx, circuit) {
  const count = circuit.count;
  for (let i = 0; i < count; i += 2) {
    const s = circuit.samples[i];
    if (Math.abs(s.curvature) < 0.028) continue;
    const side = Math.sign(s.curvature) || 1;
    const block = Math.floor(i / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.fillStyle = block;
    const ex = s.x + s.nx * side * (HALF_WIDTH - 2);
    const ey = s.y + s.ny * side * (HALF_WIDTH - 2);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillRect(-4, -7, 8, 14);
    ctx.restore();
  }
}

/** Boost pads: cyan chevrons on the road, pointing the way. */
function drawBoostPads(ctx, circuit, pads) {
  for (const pad of pads) {
    const s = circuit.samples[pad.index];
    const cx = s.x + s.nx * pad.side;
    const cy = s.y + s.ny * pad.side;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = 'rgba(41, 230, 255, 0.9)';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 16 - 4, -20);
      ctx.lineTo(k * 16 + 8, 0);
      ctx.lineTo(k * 16 - 4, 20);
      ctx.lineTo(k * 16 + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Oil slicks: dark glossy patches that cost you grip. */
function drawOilSlicks(ctx, circuit, slicks) {
  for (const slick of slicks) {
    const s = circuit.samples[slick.index];
    const cx = s.x + s.nx * slick.side;
    const cy = s.y + s.ny * slick.side;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = 'rgba(16, 12, 10, 0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 10, 0, 0.3, Math.PI * 1.6);
    ctx.stroke();
    ctx.restore();
  }
}
/** The tunnel: a darker road tint, portal arches and hanging lights. The
 * roof is a frame, never a cover, so the cars stay visible under it. */
function drawTunnel(ctx, circuit, tunnel) {
  const count = circuit.count;
  const pts = circuit.samples;
  // Darker asphalt under the roof, with the centre dashes kept.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a2e35';
  ctx.lineWidth = TRACK_WIDTH;
  ctx.beginPath();
  for (let i = tunnel.start; i <= tunnel.end; i++) {
    const s = pts[i % count];
    if (i === tunnel.start) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245, 241, 230, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  for (let i = tunnel.start; i <= tunnel.end; i++) {
    const s = pts[i % count];
    if (i === tunnel.start) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Portal arches at both ends: posts at the road edges, a beam across.
  // Drawn under the cars, so the field drives through the frame.
  for (const idx of [tunnel.start, tunnel.end]) {
    const s = pts[idx % count];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillStyle = '#1c1e24';
    ctx.fillRect(-6, -HALF_WIDTH - 8, 12, 16);
    ctx.fillRect(-6, HALF_WIDTH - 8, 12, 16);
    ctx.fillStyle = 'rgba(28, 30, 36, 0.75)';
    ctx.fillRect(-6, -HALF_WIDTH - 8, 12, TRACK_WIDTH + 16);
    ctx.fillStyle = '#e8b13c';
    ctx.fillRect(-2, -HALF_WIDTH - 8, 4, TRACK_WIDTH + 16);
    ctx.restore();
  }
  // Hanging lights down the middle of the roof.
  for (let i = tunnel.start + 8; i < tunnel.end; i += 16) {
    const s = pts[i % count];
    ctx.fillStyle = 'rgba(255, 214, 130, 0.25)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 130, 0.95)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The bridge lagoon: an inland water ellipse the east straight crosses.
 * Drawn on the ground, before the road, so the road reads as a bridge
 * deck over it. The shimmer strokes are clipped to the water, and they
 * drift slowly with time, like the sea's waves. */
function drawLagoon(ctx, bridge, time) {
  const g = ctx.createRadialGradient(bridge.cx, bridge.cy, 20, bridge.cx, bridge.cy, Math.max(bridge.rx, bridge.ry));
  g.addColorStop(0, '#2e7f8a');
  g.addColorStop(1, '#1f5f6e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(bridge.cx, bridge.cy, bridge.rx, bridge.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bridge.cx, bridge.cy, bridge.rx, bridge.ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const wx = bridge.cx - bridge.rx * 0.6 + i * (bridge.rx * 0.3) + ((time * 10 + i * 7) % 20);
    const wy = bridge.cy - bridge.ry * 0.5 + (i % 3) * bridge.ry * 0.4;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 14, wy - 4, wx + 28, wy);
    ctx.stroke();
  }
  ctx.restore();
}

/** The bridge deck: railings along both road edges and support pillars
 * beside the road, over the lagoon. Drawn after the road, before the
 * cars, so the field drives over the deck and the pillars peek out at
 * the sides. Render-only. */
function drawBridge(ctx, circuit, bridge) {
  const count = circuit.count;
  // Railings: a gold line along each road edge through the stretch,
  // with a post every 12 samples.
  ctx.strokeStyle = '#e8b13c';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = bridge.start; i <= bridge.end; i++) {
      const s = circuit.samples[i % count];
      const x = s.x + s.nx * side * (HALF_WIDTH + 6);
      const y = s.y + s.ny * side * (HALF_WIDTH + 6);
      if (i === bridge.start) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = bridge.start; i <= bridge.end; i += 12) {
      const s = circuit.samples[i % count];
      const x = s.x + s.nx * side * (HALF_WIDTH + 6);
      const y = s.y + s.ny * side * (HALF_WIDTH + 6);
      ctx.fillStyle = '#8a6a1f';
      ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
  }
  // Support pillars beside the road at three points along the deck.
  for (const f of [0.25, 0.5, 0.75]) {
    const idx = Math.floor(bridge.start + (bridge.end - bridge.start) * f);
    const s = circuit.samples[idx % count];
    const ang = Math.atan2(s.ty, s.tx);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(s.x + s.nx * side * (HALF_WIDTH + 16), s.y + s.ny * side * (HALF_WIDTH + 16));
      ctx.rotate(ang);
      ctx.fillStyle = '#3a3f4a';
      ctx.fillRect(-6, -11, 12, 22);
      ctx.restore();
    }
  }
}

/** A grandstand with a roof strip and bobbing fans. Vertical stands run
 * along the east straight; horizontal ones over the main straight. The
 * crowd does a travelling wave along the stand (waveAmp 1 normally, 2.2
 * when the leader is passing, so the stand roars as the field goes by);
 * the wave position is a pure function of time, so a staged frame is
 * deterministic. */
function drawGrandstand(ctx, g, time, waveAmp = 1) {
  const rows = g.rows || 3;
  const cols = g.cols || 14;
  const vertical = !!g.vertical;
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = '#e8b13c';
  if (vertical) ctx.fillRect(g.x - 10, g.y - 6, 10, g.h + 12);
  else ctx.fillRect(g.x - 6, g.y - 10, g.w + 12, 10);
  const crowdColors = ['#f5b83d', '#e84a8a', '#19c2b8', '#f5f1e6', '#a8d420', '#ff8c1a', '#7a5cff'];
  // The wave travels along the stand (across the columns for a horizontal
  // stand, down the rows for a vertical one) and lifts the fans it passes.
  const waveSpan = vertical ? rows : cols;
  const wavePos = (time * 1.5) % waveSpan;
  const waveLift = (along) => {
    const d = Math.min(Math.abs(along - wavePos), Math.abs(along - wavePos + waveSpan), Math.abs(along - wavePos - waveSpan));
    return waveAmp * 3 * Math.exp(-(d * d) / 6);
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const bob = Math.sin(time * 3 + col * 0.7 + row * 2.1) * 1.6;
      const lift = waveLift(vertical ? row : col);
      ctx.fillStyle = crowdColors[(row * cols + col) % crowdColors.length];
      ctx.beginPath();
      if (vertical) ctx.arc(g.x + 11 + row * 12 + bob, g.y + 14 + col * 20 - lift, 3.4, 0, Math.PI * 2);
      else ctx.arc(g.x + 14 + col * 20, g.y + 11 + row * 12 + bob - lift, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Flags on the roof strip, waving with the wind.
  const flag = (fx, fy, color) => {
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 14);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    const wave = Math.sin(time * 4 + fx * 0.05) * 3;
    ctx.moveTo(fx, fy - 14);
    ctx.lineTo(fx + 12, fy - 11 + wave);
    ctx.lineTo(fx, fy - 8);
    ctx.closePath();
    ctx.fill();
  };
  if (vertical) {
    flag(g.x - 10, g.y + 8, '#f5b83d');
    flag(g.x - 10, g.y + g.h - 8, '#e84a8a');
  } else {
    flag(g.x + 8, g.y - 10, '#f5b83d');
    flag(g.x + g.w - 8, g.y - 10, '#19c2b8');
  }
}

function drawPalm(ctx, palm, time) {
  ctx.save();
  ctx.translate(palm.x, palm.y);
  // The fronds sway gently with the wind, so the grass is never still.
  ctx.rotate(palm.lean + Math.sin(time * 0.8 + palm.x * 0.01) * 0.05);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -palm.size);
  ctx.stroke();
  ctx.fillStyle = '#3f7a34';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.save();
    ctx.translate(0, -palm.size);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(palm.size * 0.42, 0, palm.size * 0.5, palm.size * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#6b4a26';
  ctx.beginPath();
  ctx.arc(2, -palm.size + 3, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The lighthouse on the sand by the main straight: a striped tower seen
 * from above as concentric red and white rings, a lamp that glows, and a
 * short jetty running into the sea. Drawn with the scenery, before the
 * cars, so the field races past it every lap. */
function drawLighthouse(ctx, decorations, time, lap) {
  const lh = decorations.lighthouse;
  if (!lh) return;
  // Jetty: a short dark pier from the sand into the water.
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lh.x, lh.y + 12);
  ctx.lineTo(lh.x, lh.y + 48);
  ctx.stroke();
  ctx.strokeStyle = '#7a5f42';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(lh.x - 3, lh.y + 18 + i * 9);
    ctx.lineTo(lh.x + 3, lh.y + 18 + i * 9);
    ctx.stroke();
  }
  // Sand base under the tower.
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.ellipse(lh.x, lh.y, 30, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Striped tower as concentric rings, red over white over red.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.arc(lh.x, lh.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f1e6';
  ctx.beginPath();
  ctx.arc(lh.x, lh.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.arc(lh.x, lh.y, 7, 0, Math.PI * 2);
  ctx.fill();
  // The lamp: a warm dot, brighter once the sun is gone.
  const glow = lap >= 3 ? 0.55 : 0.25;
  const g = ctx.createRadialGradient(lh.x, lh.y, 1, lh.x, lh.y, 26);
  g.addColorStop(0, `rgba(255, 220, 140, ${glow})`);
  g.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(lh.x, lh.y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(lh.x, lh.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

/** The lighthouse beam on lap 3: a long rotating cone of warm light
 * sweeping across the sand and the road, a second light source beside the
 * floodlights. The phase is set so the staged finish frame catches it
 * pointing back toward the start line, across the road ahead of the
 * player. Drawn after the cars, before the dusk overlay, so it reads as
 * light over the scene; the alpha is deliberately strong, with a brighter
 * inner core, so it still reads through the lap-3 dusk. */
function drawLighthouseBeam(ctx, decorations, time) {
  const lh = decorations.lighthouse;
  if (!lh) return;
  const angle = time * 0.5 + 1.04;
  const len = 720;
  const spread = 0.22;
  const bx = lh.x + Math.cos(angle) * len;
  const by = lh.y + Math.sin(angle) * len;
  const px = -Math.sin(angle);
  const py = Math.cos(angle);
  const w = Math.tan(spread) * len;
  const grad = ctx.createLinearGradient(lh.x, lh.y, bx, by);
  grad.addColorStop(0, 'rgba(255, 230, 160, 0.38)');
  grad.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(lh.x, lh.y);
  ctx.lineTo(bx + px * w, by + py * w);
  ctx.lineTo(bx - px * w, by - py * w);
  ctx.closePath();
  ctx.fill();
  // A brighter, narrower inner core, so the beam has a hot centre.
  const core = ctx.createLinearGradient(lh.x, lh.y, bx, by);
  core.addColorStop(0, 'rgba(255, 240, 190, 0.4)');
  core.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(lh.x, lh.y);
  ctx.lineTo(bx + px * w * 0.45, by + py * w * 0.45);
  ctx.lineTo(bx - px * w * 0.45, by - py * w * 0.45);
  ctx.closePath();
  ctx.fill();
}

/** The ferris wheel on the infield by the main straight: a big rotating
 * wheel seen from above as a rim, spokes and cabins, with a support
 * under the hub. It turns slowly (0.15 rad/s), so the staged frames
 * catch it at a fixed angle, and on lap 3 the cabins light up gold.
 * Drawn with the scenery, before the cars, so the field races past it. */
function drawFerrisWheel(ctx, decorations, time, lap) {
  const w = decorations.ferrisWheel;
  if (!w) return;
  const rot = time * 0.15;
  // Shadow on the grass, offset to the south-east.
  ctx.fillStyle = 'rgba(20, 12, 4, 0.25)';
  ctx.beginPath();
  ctx.ellipse(w.x + 8, w.y + 10, w.r + 6, w.r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Support legs: a small A-frame under the hub.
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w.x - 16, w.y + w.r * 0.7);
  ctx.lineTo(w.x, w.y);
  ctx.lineTo(w.x + 16, w.y + w.r * 0.7);
  ctx.stroke();
  // The rim, gold, with a thinner inner ring.
  ctx.strokeStyle = '#e8b13c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 177, 60, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  // Eight spokes and a cabin on each, turning with the wheel.
  const cabinColors = ['#f5b83d', '#e84a8a', '#19c2b8', '#f5f1e6', '#a8d420', '#ff8c1a', '#7a5cff', '#2ee6a8'];
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const cx = w.x + Math.cos(a) * w.r;
    const cy = w.y + Math.sin(a) * w.r;
    ctx.strokeStyle = 'rgba(232, 177, 60, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    // The cabin: a coloured dot on the rim, glowing on lap 3.
    if (lap >= 3) {
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 12);
      g.addColorStop(0, 'rgba(255, 220, 140, 0.8)');
      g.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = cabinColors[i];
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 12, 4, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // The hub.
  ctx.fillStyle = '#e8b13c';
  ctx.beginPath();
  ctx.arc(w.x, w.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17100a';
  ctx.beginPath();
  ctx.arc(w.x, w.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** Trackside billboards: a dark board with a coloured border and the
 * event name along the road, so they read from the racing line. Drawn
 * with the scenery, before the cars. */
function drawBillboards(ctx, decorations) {
  for (const b of decorations.billboards || []) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    // Support posts behind the board.
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, 22);
    ctx.lineTo(-34, 30);
    ctx.moveTo(34, 22);
    ctx.lineTo(34, 30);
    ctx.stroke();
    // The board.
    ctx.fillStyle = '#17100a';
    ctx.fillRect(-52, -18, 104, 36);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(-52, -18, 104, 36);
    ctx.fillStyle = b.color;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, 1);
    ctx.restore();
  }
}

/**
 * Where the TV helicopter hovers: ahead of the player and to the infield
 * side, so it is always in the frame the camera shows, with a gentle
 * bob so it never looks glued to the car. A pure function of the player
 * and the time, so a staged frozen frame is deterministic.
 */
export function heliPosition(player, circuit, time) {
  const s = circuit.samples[player.nearestIndex];
  const tx = s.tx;
  const ty = s.ty;
  const nx = s.nx;
  const ny = s.ny;
  const bobF = Math.sin(time * 0.5) * 25;
  const bobN = Math.cos(time * 0.7) * 15;
  const hx = player.x + tx * (260 + bobF) - nx * (180 + bobN);
  const hy = player.y + ty * (260 + bobF) - ny * (180 + bobN);
  return { x: hx, y: hy, heading: player.heading };
}

/** The TV helicopter, seen from above: a red body, a tail boom, a
 * spinning rotor disc and a tail rotor. Big and bright, so it reads as
 * the broadcast helicopter and not a speck: the body is red on the grass,
 * the rotor disc is wide and visible. Drawn in the sky section, after
 * the cars, with the blimp and the birds, so it reads as above the track. */
function drawHelicopter(ctx, heli, time) {
  if (!heli) return;
  // A soft shadow on the ground below it.
  ctx.fillStyle = 'rgba(20, 12, 4, 0.18)';
  ctx.beginPath();
  ctx.ellipse(heli.x + 14, heli.y + 16, 32, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(heli.x, heli.y);
  ctx.rotate(heli.heading);
  // The rotor disc, a visible blur, with two blades crossing it.
  ctx.fillStyle = 'rgba(245, 241, 230, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  const ra = time * 20;
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-Math.cos(ra) * 38, -Math.sin(ra) * 38);
  ctx.lineTo(Math.cos(ra) * 38, Math.sin(ra) * 38);
  ctx.moveTo(-Math.cos(ra + Math.PI / 2) * 38, -Math.sin(ra + Math.PI / 2) * 38);
  ctx.lineTo(Math.cos(ra + Math.PI / 2) * 38, Math.sin(ra + Math.PI / 2) * 38);
  ctx.stroke();
  // The tail boom, back from the body.
  ctx.fillStyle = '#a83a2e';
  ctx.fillRect(-40, -4, 24, 8);
  // The tail rotor, a small spinning cross at the tail.
  const ta = time * 26;
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40 - Math.cos(ta) * 7, -Math.sin(ta) * 7);
  ctx.lineTo(-40 + Math.cos(ta) * 7, Math.sin(ta) * 7);
  ctx.stroke();
  // The body: a red ellipse with a white stripe and a light nose, so it
  // pops against the grass and the road.
  ctx.fillStyle = '#d84a3a';
  ctx.beginPath();
  ctx.ellipse(2, 0, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(-10, -3, 24, 6);
  ctx.fillStyle = '#9fd8e8';
  ctx.beginPath();
  ctx.ellipse(16, 0, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Skids under the body.
  ctx.strokeStyle = '#17100a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(12, -14);
  ctx.moveTo(-8, 14);
  ctx.lineTo(12, 14);
  ctx.stroke();
  ctx.restore();
}

/** The helicopter's searchlight on lap 3: a warm cone from the heli down
 * to the player, and a bright pool where it lands. Strong enough to read
 * through the lap-3 dusk. Drawn after the cars, with the lighthouse beam,
 * so it reads as light over the scene. */
function drawHeliSearchlight(ctx, heli, player) {
  if (!heli) return;
  const dx = player.x - heli.x;
  const dy = player.y - heli.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;
  const len = Math.min(dist, 340);
  const bx = heli.x + ux * len;
  const by = heli.y + uy * len;
  const w = Math.tan(0.16) * len;
  const grad = ctx.createLinearGradient(heli.x, heli.y, bx, by);
  grad.addColorStop(0, 'rgba(255, 230, 160, 0.32)');
  grad.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(heli.x, heli.y);
  ctx.lineTo(bx + px * w, by + py * w);
  ctx.lineTo(bx - px * w, by - py * w);
  ctx.closePath();
  ctx.fill();
  // The pool of light where the beam lands.
  const pool = ctx.createRadialGradient(bx, by, 4, bx, by, 70);
  pool.addColorStop(0, 'rgba(255, 230, 160, 0.28)');
  pool.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(bx, by, 70, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Paint one frame. `view` is { player, rivals, skids, particles, shake,
 * time }. The camera sits on the player, turns with them, and pulls back a
 * little as the speed rises.
 */

// The camera zoom, smoothed so a boost punches the frame out instead of
// snapping it. Staged shots pass snap: true and take the target at once,
// so a frozen frame is framed exactly as intended.
let smoothZoom = 0.86;

export function renderWorld(ctx, view, circuit, decorations, width, height) {
  const player = view.player;
  const speed = Math.hypot(player.vx, player.vy);
  const targetZoom = 0.86 - Math.min(0.2, speed * 0.00028) - (view.boosting ? 0.04 : 0);
  if (view.snap) smoothZoom = targetZoom;
  else smoothZoom += (targetZoom - smoothZoom) * 0.08;
  const zoom = smoothZoom;
  const shakeX = (Math.random() - 0.5) * view.shake;
  const shakeY = (Math.random() - 0.5) * view.shake;
  // The TV helicopter, tracking the player from ahead and infield.
  const heli = heliPosition(player, circuit, view.time);

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2 + shakeX, height * 0.56 + shakeY);
  ctx.rotate(-player.heading - Math.PI / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-player.x, -player.y);

  // Ground: warm dry grass everywhere the camera can see.
  const span = 2600;
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(player.x - span, player.y - span, span * 2, span * 2);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 26; i++) {
    const gx = player.x + ((i * 379) % 1600) - 800;
    const gy = player.y + ((i * 571) % 1600) - 800;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 110, 34, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // The sea, south of the circuit, and its sand.
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(player.x - span, 1508, span * 2, 74);
  const seaGrad = ctx.createLinearGradient(0, 1582, 0, 1750);
  seaGrad.addColorStop(0, PALETTE.sea);
  seaGrad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(player.x - span, 1582, span * 2, 200);
  // Low sun over the sea, laps 1-2; it sinks a little on lap 2 and is
  // gone by lap 3, when the floodlights take over.
  if ((view.lap || 1) < 3) {
    const sunY = (view.lap || 1) === 1 ? 1640 : 1668;
    const sunGlow = ctx.createRadialGradient(1900, sunY, 8, 1900, sunY, 120);
    sunGlow.addColorStop(0, 'rgba(255, 180, 80, 0.5)');
    sunGlow.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(1900, sunY, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(1900, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // A golden-hour lens flare: small ghosts stepping up-left from the
    // sun and a thin horizontal streak through it.
    const flare = [[-120, -60, 12, 0.16], [-240, -120, 8, 0.12], [-360, -180, 16, 0.09]];
    for (const [fx, fy, fr, fa] of flare) {
      ctx.fillStyle = `rgba(255, 200, 120, ${fa})`;
      ctx.beginPath();
      ctx.arc(1900 + fx, sunY + fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 200, 120, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(1900 - 260, sunY);
    ctx.lineTo(1900 + 260, sunY);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const wx = player.x - 1200 + i * 220 + ((view.time * 12) % 60);
    ctx.beginPath();
    ctx.moveTo(wx, 1615 + (i % 3) * 34);
    ctx.quadraticCurveTo(wx + 30, 1608 + (i % 3) * 34, wx + 62, 1615 + (i % 3) * 34);
    ctx.stroke();
  }
  // Sparkles on the sea, twinkling with time.
  for (let i = 0; i < 8; i++) {
    const sx = player.x - 1000 + i * 280 + ((i * 137) % 90);
    const sy = 1600 + (i % 4) * 28;
    const a = 0.25 + 0.3 * Math.sin(view.time * 2 + i * 1.7);
    if (a <= 0.05) continue;
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
  }
  for (const b of decorations.buoys) {
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Yachts in the sea, bobbing gently and drifting slowly along the coast.
  for (const y of decorations.yachts) {
    const bob = Math.sin(view.time * 0.9 + y.phase) * 3;
    const drift = Math.sin(view.time * 0.06 + y.phase) * 46;
    ctx.save();
    ctx.translate(y.x + drift, y.y + bob);
    ctx.fillStyle = '#7a3b2e';
    ctx.beginPath();
    ctx.moveTo(-y.size, 0);
    ctx.lineTo(y.size, 0);
    ctx.lineTo(y.size * 0.7, 7);
    ctx.lineTo(-y.size * 0.7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -y.size * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#f5f1e6';
    ctx.beginPath();
    ctx.moveTo(0, -y.size * 1.5);
    ctx.lineTo(0, 0);
    ctx.lineTo(y.size * 0.75, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // A speedboat crossing the sea, wake trailing behind it.
  {
    const bx = 480 + ((view.time * 90) % 1900);
    const by = 1648;
    ctx.save();
    ctx.translate(bx, by);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(-52, 16);
    ctx.moveTo(-14, 4);
    ctx.lineTo(-52, -8);
    ctx.stroke();
    ctx.fillStyle = '#f5f1e6';
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(16, -4);
    ctx.lineTo(10, 5);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e7f8a';
    ctx.fillRect(-2, -8, 8, 4);
    ctx.restore();
  }

  // The bridge lagoon, before the road, so the road reads as a deck.
  if (view.features && view.features.bridge) drawLagoon(ctx, view.features.bridge, view.time);

  // The road: asphalt, edge lines, centre dashes.
  const pts = circuit.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = TRACK_WIDTH + 6;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK_WIDTH;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  drawKerbs(ctx, circuit);
  if (view.features && view.features.tunnel) drawTunnel(ctx, circuit, view.features.tunnel);
  drawStartLine(ctx, circuit);
  drawGantry(ctx, circuit);
  if (view.features && view.features.bridge) drawBridge(ctx, circuit, view.features.bridge);
  if ((view.lap || 1) >= 3) drawFloodlightPools(ctx, circuit, decorations, view.features);
  if (view.features) {
    drawBoostPads(ctx, circuit, view.features.boostPads);
    drawOilSlicks(ctx, circuit, view.features.oilSlicks);
  }

  // Cloud shadows on the ground, drifting with the clouds above.
  for (const c of decorations.clouds) {
    const cx = 320 + (((c.x + view.time * c.speed - 320) % 2160) + 2160) % 2160;
    ctx.fillStyle = 'rgba(30, 20, 10, 0.10)';
    ctx.beginPath();
    ctx.ellipse(cx + 70, c.y + 50, c.r, c.r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scenery.
  for (const t of decorations.tires) {
    ctx.fillStyle = '#1c1e22';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a4e57';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r - 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The crowd wave runs harder when the player is passing a stand: the
  // amplitude is 2.2 within 70 samples of the stand, 1.0 otherwise.
  const waveAmpFor = (g) => {
    if (g.sampleIndex === undefined) return 1;
    const d = Math.abs(player.nearestIndex - g.sampleIndex);
    const wrap = Math.min(d, circuit.count - d);
    return wrap <= 70 ? 2.2 : 1;
  };
  drawGrandstand(ctx, decorations.grandstand, view.time, waveAmpFor(decorations.grandstand));
  drawGrandstand(ctx, decorations.grandstand2, view.time, waveAmpFor(decorations.grandstand2));
  for (const p of decorations.palms) drawPalm(ctx, p, view.time);
  drawLighthouse(ctx, decorations, view.time, view.lap || 1);
  drawFerrisWheel(ctx, decorations, view.time, view.lap || 1);
  drawBillboards(ctx, decorations);

  // Skid marks, fading.
  for (const s of view.skids) {
    ctx.strokeStyle = `rgba(20, 16, 12, ${0.55 * s.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // Particles: smoke puffs, boost flames and sparks.
  for (const p of view.particles) {
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(225, 220, 210, ${0.5 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flame') {
      const a = Math.min(1, p.life * 2);
      const fg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      fg.addColorStop(0, `rgba(255, 240, 160, ${a})`);
      fg.addColorStop(0.5, `rgba(255, 140, 40, ${a * 0.9})`);
      fg.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255, 200, 80, ${p.life})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    }
  }

  // The field, rivals first so the player draws on top.
  for (const r of view.rivals) {
    drawCar(ctx, r.car, r.color, r.dark, r.number, r.braking, r.livery);
  }
  drawCar(ctx, player, '#f5b83d', '#8a6a1f', 1, view.braking, 'stripe');

  // Lap 3 headlights: a soft glow cone ahead of every car as dusk falls.
  if ((view.lap || 1) >= 3) {
    const field = [...view.rivals.map((r) => r.car), player];
    for (const c of field) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.heading);
      const beam = ctx.createLinearGradient(20, 0, 150, 0);
      beam.addColorStop(0, 'rgba(255, 230, 150, 0.25)');
      beam.addColorStop(1, 'rgba(255, 230, 150, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(18, -8);
      ctx.lineTo(150, -44);
      ctx.lineTo(150, 44);
      ctx.lineTo(18, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // The lighthouse beam on lap 3, sweeping across the road.
  if ((view.lap || 1) >= 3) drawLighthouseBeam(ctx, decorations, view.time);
  // The helicopter's searchlight on lap 3, shining down on the player.
  if ((view.lap || 1) >= 3) drawHeliSearchlight(ctx, heli, player);

  // Drafting streaks: when the player is tucked behind a rival, wind
  // streaks in the gap say so without a word.
  if (view.drafting && view.draftTarget) {
    const tx = view.draftTarget.x;
    const ty = view.draftTarget.y;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const t = 0.22 + i * 0.2;
      const wob = Math.sin(view.time * 9 + i * 2.1) * 8;
      const cx = player.x + dx * t + px * wob;
      const cy = player.y + dy * t + py * wob;
      ctx.beginPath();
      ctx.moveTo(cx - ux * 13, cy - uy * 13);
      ctx.lineTo(cx + ux * 13, cy + uy * 13);
      ctx.stroke();
    }
  }

  // Clouds drifting high above the circuit.
  for (const c of decorations.clouds) {
    const cx = 320 + (((c.x + view.time * c.speed - 320) % 2160) + 2160) % 2160;
    ctx.fillStyle = `rgba(255, 248, 235, ${c.alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.r, c.r * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + c.r * 0.5, c.y + 8, c.r * 0.6, c.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The blimp, drifting over the infield with the clouds.
  {
    const b = decorations.blimp;
    const bx = 320 + (((b.x + view.time * b.speed - 320) % 2160) + 2160) % 2160;
    ctx.save();
    ctx.translate(bx, b.y);
    ctx.fillStyle = '#ece7db';
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r, b.r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b13c';
    ctx.fillRect(-b.r * 0.7, -2, b.r * 1.4, 4);
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-14, b.r * 0.28 - 2, 28, 8);
    ctx.fillStyle = '#7a5a34';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET COAST', 0, 0);
    ctx.restore();
  }
  // Birds drifting across the sky, wings oscillating as they go.
  for (const b of decorations.birds || []) {
    const bx = 320 + (((b.x + view.time * b.speed - 320) % 2160) + 2160) % 2160;
    const by = b.y + Math.sin(view.time * 2 + b.phase) * 8;
    const flap = Math.sin(view.time * 6 + b.phase) * 4;
    ctx.strokeStyle = 'rgba(40, 30, 20, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by - flap);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + 8, by - flap);
    ctx.stroke();
  }
  // The TV helicopter, above the track, following the action.
  drawHelicopter(ctx, heli, view.time);
  // Fireworks on the final lap, over the sea and the main grandstand.
  if ((view.lap || 1) >= 3) drawFireworks(ctx, view.time);
  ctx.restore();

  // Dusk deepens as the race goes on: lap 1 is golden hour, lap 3 is
  // nearly night, with the sun low and the sky warm at the edges.
  const lap = view.lap || 1;
  if (lap > 1) {
    const strength = lap === 2 ? 0.07 : 0.22;
    const dusk = ctx.createLinearGradient(0, 0, 0, height);
    dusk.addColorStop(0, `rgba(255, 120, 40, ${strength})`);
    dusk.addColorStop(0.6, `rgba(120, 40, 120, ${strength * 0.7})`);
    dusk.addColorStop(1, `rgba(30, 10, 60, ${strength})`);
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, width, height);
  }

  // Speed lines at the screen edges when flat out.
  if (speed > 430) {
    const strength = Math.min(0.5, (speed - 430) / 500);
    ctx.strokeStyle = `rgba(255, 255, 255, ${strength})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? 0 : width;
      const y = ((i * 173 + view.time * 900) % height);
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side + (side === 0 ? 46 : -46), y + 8);
      ctx.stroke();
    }
  }
}
