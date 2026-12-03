// rivals.js — the three rival drivers.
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
];

/** A rival on the grid, `slot` places 0..4 ahead of the player. */
export function createRival(circuit, def, slot) {
  const count = circuit.count;
  const startIndex = (count - 10 - slot * 10 + count) % count;
  const car = createCar(circuit, startIndex, slot % 2 === 0 ? -28 : 28);
  return { ...def, car, offset: 0, targetSpeed: 0 };
}

/** Where a rival wants to be, a little way up the road, on their own line. */
function aimPoint(rival, circuit) {
  const car = rival.car;
  const speed = Math.abs(forwardSpeed(car));
  const lookahead = Math.round(10 + speed * 0.045);
  const at = circuit.samples[(car.nearestIndex + lookahead) % circuit.count];
  const sway = Math.sin(car.nearestIndex * rival.weave + rival.phase) * 26;
  return {
    x: at.x + at.nx * sway,
    y: at.y + at.ny * sway,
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
export function updateRival(rival, circuit, dt, playerLapProgress) {
  const car = rival.car;
  const aim = aimPoint(rival, circuit);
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
