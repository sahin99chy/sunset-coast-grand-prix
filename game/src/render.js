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
export function drawCar(ctx, car, color, dark, number, braking) {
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
  // Centre stripe and roof.
  ctx.fillStyle = dark;
  ctx.fillRect(-CAR_LENGTH * 0.28, -3.5, CAR_LENGTH * 0.52, 7);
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

/** A grandstand with a roof strip and bobbing fans. Vertical stands run
 * along the east straight; horizontal ones over the main straight. */
function drawGrandstand(ctx, g, time) {
  const rows = g.rows || 3;
  const cols = g.cols || 14;
  const vertical = !!g.vertical;
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = '#e8b13c';
  if (vertical) ctx.fillRect(g.x - 10, g.y - 6, 10, g.h + 12);
  else ctx.fillRect(g.x - 6, g.y - 10, g.w + 12, 10);
  const crowdColors = ['#f5b83d', '#e84a8a', '#19c2b8', '#f5f1e6', '#a8d420', '#ff8c1a', '#7a5cff'];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const bob = Math.sin(time * 3 + col * 0.7 + row * 2.1) * 1.6;
      ctx.fillStyle = crowdColors[(row * cols + col) % crowdColors.length];
      ctx.beginPath();
      if (vertical) ctx.arc(g.x + 11 + row * 12 + bob, g.y + 14 + col * 20, 3.4, 0, Math.PI * 2);
      else ctx.arc(g.x + 14 + col * 20, g.y + 11 + row * 12 + bob, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPalm(ctx, palm) {
  ctx.save();
  ctx.translate(palm.x, palm.y);
  ctx.rotate(palm.lean);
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

/**
 * Paint one frame. `view` is { player, rivals, skids, particles, shake,
 * time }. The camera sits on the player, turns with them, and pulls back a
 * little as the speed rises.
 */
export function renderWorld(ctx, view, circuit, decorations, width, height) {
  const player = view.player;
  const speed = Math.hypot(player.vx, player.vy);
  const zoom = 0.86 - Math.min(0.2, speed * 0.00028);
  const shakeX = (Math.random() - 0.5) * view.shake;
  const shakeY = (Math.random() - 0.5) * view.shake;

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
  drawGrandstand(ctx, decorations.grandstand, view.time);
  drawGrandstand(ctx, decorations.grandstand2, view.time);
  for (const p of decorations.palms) drawPalm(ctx, p);

  // Skid marks, fading.
  for (const s of view.skids) {
    ctx.strokeStyle = `rgba(20, 16, 12, ${0.55 * s.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }

  // Particles: smoke puffs and sparks.
  for (const p of view.particles) {
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(225, 220, 210, ${0.5 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - p.life * 0.6), 0, Math.PI * 2);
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
    drawCar(ctx, r.car, r.color, r.dark, r.number, r.braking);
  }
  drawCar(ctx, player, '#f5b83d', '#8a6a1f', 1, view.braking);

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
