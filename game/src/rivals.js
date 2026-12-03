// rivals.js — the eleven rival drivers.
// One job: race the player. Each rival has a name, a colour, a number and a
// pace of their own, follows the racing line, brakes for the corners, pulls
// out to pass on the straights, and stays in the fight with a gentle
// rubber band so the field stays close for a whole race.

import { createCar, updateCar, forwardSpeed } from './car.js';

/** The field, quickest last so the player starts at the back of the grid. */
export const RIVALS = [
  { name: 'Kofi Ade', number: 23, color: '#a8d420', dark: '#5c7a08', skill: 1.0, weave: 0.021, phase: 1.7, livery: 'stripe' },
  { name: 'Mara Voss', number: 7, color: '#19c2b8', dark: '#0a6e68', skill: 0.99, weave: 0.017, phase: 4.2, livery: 'bands' },
  { name: 'Juno Park', number: 12, color: '#e84a8a', dark: '#8f2352', skill: 0.97, weave: 0.025, phase: 0.4, livery: 'twotone' },
  { name: 'Sofia Reyes', number: 44, color: '#7a5cff', dark: '#3d2a8f', skill: 0.95, weave: 0.019, phase: 2.9, livery: 'checker' },
  { name: 'Tomas Lindqvist', number: 9, color: '#ff8c1a', dark: '#8f4a08', skill: 0.93, weave: 0.023, phase: 5.6, livery: 'flash' },
  { name: 'Ana Duarte', number: 33, color: '#2ee6a8', dark: '#0f7a58', skill: 0.91, weave: 0.019, phase: 3.3, livery: 'stripe' },
  { name: 'Felix Brandt', number: 17, color: '#ff5c5c', dark: '#8f2020', skill: 0.89, weave: 0.022, phase: 0.9, livery: 'bands' },
  { name: 'Nico Vidal', number: 5, color: '#3a7bff', dark: '#1e4a9f', skill: 0.87, weave: 0.02, phase: 5.1, livery: 'twotone' },
  { name: 'Lena Moreau', number: 27, color: '#e8e8e8', dark: '#8f8f8f', skill: 0.85, weave: 0.024, phase: 1.2, livery: 'checker' },
  { name: 'Ines Costa', number: 21, color: '#c44ae8', dark: '#7a2a8f', skill: 0.83, weave: 0.02, phase: 2.2, livery: 'flash' },
  { name: 'Omar Haddad', number: 63, color: '#3a9f5c', dark: '#1e5c34', skill: 0.81, weave: 0.026, phase: 4.8, livery: 'stripe' },
];

/** A rival on the grid, `slot` places 0..10 ahead of the player. Spacing
 * is 5 samples so all twelve cars sit on the main straight (grid-check-v5:
 * minTx 0.9944, same as v4's 10-car layout). */
export function createRival(circuit, def, slot) {
  const count = circuit.count;
  const startIndex = (count - 8 - slot * 5 + count) % count;
  const car = createCar(circuit, startIndex, slot % 2 === 0 ? -28 : 28);
  return { ...def, car, offset: 0, targetSpeed: 0 };
}

/** A car's lateral offset from the centre line, signed by the road normal. */
function lateralOf(car, circuit) {
  const s = circuit.samples[car.nearestIndex];
  const side = Math.sign((car.x - s.x) * s.nx + (car.y - s.y) * s.ny) || 1;
  return side * car.distance;
}

/**
 * Where a rival wants to be, a little way up the road, on their own line.
 * The line is a real racing line now: the aim point shifts toward the
 * inside of the corner ahead (signed curvature over the next 20 samples)
 * and back toward the centre on the exit, on top of each driver's own
 * weave. A boost pad inside the lookahead pulls the line toward it. On a
 * straight, a rival closing on a car ahead pulls to the open side and
 * tries a pass instead of sitting in its wake.
 */
function aimPoint(rival, circuit, features, field) {
  const car = rival.car;
  const speed = Math.abs(forwardSpeed(car));
  const lookahead = Math.round(10 + speed * 0.045);
  const count = circuit.count;
  const aimIdx = (car.nearestIndex + lookahead) % count;
  const at = circuit.samples[aimIdx];
  // Signed curvature ahead: positive bends right (toward +normal), so a
  // positive sum moves the aim to the inside of the coming corner.
  let curvSum = 0;
  for (let k = 0; k < 20; k++) {
    curvSum += circuit.samples[(aimIdx + k) % count].curvature;
  }
  const lineShift = Math.max(-34, Math.min(34, curvSum * 30));
  const sway = Math.sin(car.nearestIndex * rival.weave + rival.phase) * 26;
  let padBias = 0;
  if (features) {
    for (const pad of features.boostPads) {
      let d = (pad.index - car.nearestIndex + count) % count;
      if (d > 0 && d <= lookahead + 30) {
        padBias = pad.side * 0.5;
        break;
      }
    }
  }
  let lateral = Math.max(-48, Math.min(48, sway + lineShift + padBias));
  // Overtake: on a straight, at speed, with a car just ahead in the same
  // lane, pull to the open side. The shift stays on the road (clamped
  // above) and only fires when the gap is small, so the field jostles
  // without swerving across the track.
  if (field && speed > 320 && Math.abs(at.curvature) < 0.02) {
    let best = null;
    let bestD = 26;
    for (const other of field) {
      if (other === car) continue;
      const d = (other.nearestIndex - car.nearestIndex + count) % count;
      if (d <= 0 || d >= bestD) continue;
      const latDiff = Math.abs(lateralOf(other, circuit) - lateral);
      if (latDiff > 44) continue;
      best = other;
      bestD = d;
    }
    if (best) {
      const otherLat = lateralOf(best, circuit);
      const shift = lateral >= otherLat ? 30 : -30;
      lateral = Math.max(-48, Math.min(48, lateral + shift));
    }
  }
  // Defensive blocking: on a straight, at speed, with the player closing
  // just behind in the same lane, shift toward the player's lane so the
  // pass has to go around. A small nudge (18) inside the same clamp, so
  // the block is a jostle, never a swerve across the track.
  if (field && speed > 300 && Math.abs(at.curvature) < 0.02) {
    for (const other of field) {
      if (!other.isPlayer || other === car) continue;
      const d = (car.nearestIndex - other.nearestIndex + count) % count;
      if (d <= 0 || d > 26) continue;
      const diff = lateralOf(other, circuit) - lateral;
      if (Math.abs(diff) > 50) continue;
      lateral = Math.max(-48, Math.min(48, lateral + Math.sign(diff) * 18));
      break;
    }
  }
  return {
    x: at.x + at.nx * lateral,
    y: at.y + at.ny * lateral,
    bend: Math.abs(at.curvature),
  };
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One AI step. The rival steers at a point up the road, lifts for the
 * corners, and gets a small pace nudge when the player pulls away or
 * drops back, so the race never spreads out into a procession.
 */
export function updateRival(rival, circuit, dt, playerLapProgress, features, field) {
  const car = rival.car;
  const aim = aimPoint(rival, circuit, features, field);
  const want = Math.atan2(aim.y - car.y, aim.x - car.x);
  const turn = angleDifference(want, car.heading);

  // Corner speed: flat out on the straights, hard on the brakes for the
  // hairpin. Each driver takes it at their own pace.
  const cornerSpeed = 620 * Math.max(0.32, Math.min(1, 1.18 - aim.bend * 9));
  let target = cornerSpeed * rival.skill;
  const myProgress = rival.distance / circuit.count;
  let gap = playerLapProgress - myProgress;
  if (gap > 0.5) gap -= 1;
  if (gap < -0.5) gap += 1;
  if (gap > 0.02) target *= 1.03;
  else if (gap < -0.02) target *= 0.97;
  rival.targetSpeed = target;

  const speed = forwardSpeed(car);
  const input = {
    up: speed < target,
    down: speed > target + 45,
    left: turn < -0.05,
    right: turn > 0.05,
    handbrake: false,
  };
  // The rival boost: the meter fills slowly on its own (pads fill it
  // faster, in game.js), and when it is full on a straight at speed the
  // rival fires it, the same 1.1 s boost the player gets. The trigger is
  // edge-based through the meter: firing empties it, so it cannot retrigger
  // until it fills again.
  car.boostMeter = Math.min(100, (car.boostMeter || 0) + 6 * dt);
  if (car.boostMeter >= 100 && car.boostT <= 0 && speed > 300 && aim.bend < 0.02) {
    car.boostT = 1.1;
    car.boostMeter = 0;
  }
  updateCar(car, input, circuit, dt);
}
