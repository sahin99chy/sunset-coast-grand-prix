// rivals.js — the nine rival drivers.
// One job: race the player. Each rival has a name, a colour, a number and a
// pace of their own, follows the racing line, brakes for the corners, and
// stays in the fight with a gentle rubber band so the field stays close for
// a whole race.

import { createCar, updateCar, forwardSpeed } from './car.js';

/** The field, quickest last so the player starts at the back of the grid. */
export const RIVALS = [
  { name: 'Kofi Ade', number: 23, color: '#a8d420', dark: '#5c7a08', skill: 1.0, weave: 0.021, phase: 1.7 },
  { name: 'Mara Voss', number: 7, color: '#19c2b8', dark: '#0a6e68', skill: 0.99, weave: 0.017, phase: 4.2 },
  { name: 'Juno Park', number: 12, color: '#e84a8a', dark: '#8f2352', skill: 0.97, weave: 0.025, phase: 0.4 },
  { name: 'Sofia Reyes', number: 44, color: '#7a5cff', dark: '#3d2a8f', skill: 0.95, weave: 0.019, phase: 2.9 },
  { name: 'Tomas Lindqvist', number: 9, color: '#ff8c1a', dark: '#8f4a08', skill: 0.93, weave: 0.023, phase: 5.6 },
  { name: 'Ana Duarte', number: 33, color: '#2ee6a8', dark: '#0f7a58', skill: 0.91, weave: 0.019, phase: 3.3 },
  { name: 'Felix Brandt', number: 17, color: '#ff5c5c', dark: '#8f2020', skill: 0.89, weave: 0.022, phase: 0.9 },
  { name: 'Nico Vidal', number: 5, color: '#3a7bff', dark: '#1e4a9f', skill: 0.87, weave: 0.02, phase: 5.1 },
  { name: 'Lena Moreau', number: 27, color: '#e8e8e8', dark: '#8f8f8f', skill: 0.85, weave: 0.024, phase: 1.2 },
];

/** A rival on the grid, `slot` places 0..8 ahead of the player. */
export function createRival(circuit, def, slot) {
  const count = circuit.count;
  const startIndex = (count - 8 - slot * 6 + count) % count;
  const car = createCar(circuit, startIndex, slot % 2 === 0 ? -28 : 28);
  return { ...def, car, offset: 0, targetSpeed: 0 };
}

/**
 * Where a rival wants to be, a little way up the road, on their own line.
 * The line is a real racing line now: the aim point shifts toward the
 * inside of the corner ahead (signed curvature over the next 20 samples)
 * and back toward the centre on the exit, on top of each driver's own
 * weave. A boost pad inside the lookahead pulls the line toward it.
 */
function aimPoint(rival, circuit, features) {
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
  const lateral = Math.max(-48, Math.min(48, sway + lineShift + padBias));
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
export function updateRival(rival, circuit, dt, playerLapProgress, features) {
  const car = rival.car;
  const aim = aimPoint(rival, circuit, features);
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
  updateCar(car, input, circuit, dt);
}
