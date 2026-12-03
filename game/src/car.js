// car.js — the player's car and how it drives.
// One job: arcade physics with a real feel. Accelerate, brake, steer, drift
// when you throw it into a corner too fast, scrub speed on the grass, and
// scrape the wall when you run wide. No assists, no autopilot: this is the
// car the player drives.

import { HALF_WIDTH, nearestOnTrack } from './track.js';

/** Top speed in world units per second (about 250 km/h on the readout). */
export const CAR_TOP_SPEED = 620;
/** The wheelbase the steering turn rate is built from. */
const WHEELBASE = 46;
/** Car body size, in world units. */
export const CAR_LENGTH = 44;
export const CAR_WIDTH = 22;

/** A fresh car at a centre-line sample, pointed along the road. */
export function createCar(circuit, sampleIndex, lateralOffset = 0) {
  const s = circuit.samples[sampleIndex];
  return {
    x: s.x + s.nx * lateralOffset,
    y: s.y + s.ny * lateralOffset,
    heading: Math.atan2(s.ty, s.tx),
    vx: 0,
    vy: 0,
    steer: 0,
    drifting: false,
    offTrack: false,
    scraping: false,
    onKerb: false,
    slip: 0, // seconds of lost grip left after an oil slick
    isPlayer: false, // set for the player's car in placeOnGrid
    boostT: 0, // seconds of boost left (0 when not boosting)
    boostMeter: 0, // 0-100; full means Shift fires a boost
    boosting: false, // true while a boost is firing
    nearestIndex: sampleIndex,
    distance: Math.abs(lateralOffset),
  };
}

/** Speed along the car's nose, in world units per second. */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.heading) + car.vy * Math.sin(car.heading);
}

/** What the speedometer shows. */
export function speedKmh(car) {
  return Math.max(0, Math.round(Math.hypot(car.vx, car.vy) * 0.42));
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * One physics step. `input` is { up, down, left, right, handbrake }.
 * Returns nothing; the car is updated in place, and its flags (drifting,
 * offTrack, scraping) say what the driver should feel and hear.
 */
export function updateCar(car, input, circuit, dt) {
  const speed = forwardSpeed(car);
  const absSpeed = Math.hypot(car.vx, car.vy);
  const speedRatio = clamp(absSpeed / CAR_TOP_SPEED, 0, 1);

  // Steering: full lock at parking speeds, a quarter of it flat out.
  // On oil the wheel goes light: half the lock and it answers slowly.
  const steerMax = (0.55 - 0.41 * speedRatio) * (car.slip > 0 ? 0.45 : 1);
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerRate = input.handbrake ? 9 : 6;
  car.steer += clamp(steerTarget * steerMax - car.steer, -steerRate * dt, steerRate * dt);
  car.heading += (speed / WHEELBASE) * Math.tan(car.steer) * dt;

  // Engine and brakes, along the nose.
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  if (input.up) {
    const pull = 430 * (1 - 0.62 * speedRatio);
    car.vx += fx * pull * dt;
    car.vy += fy * pull * dt;
  }
  if (input.down) {
    if (speed > 8) {
      car.vx -= fx * 760 * dt;
      car.vy -= fy * 760 * dt;
    } else {
      car.vx -= fx * 260 * dt;
      car.vy -= fy * 260 * dt;
      const rev = forwardSpeed(car);
      if (rev < -150) {
        const scale = -150 / rev;
        car.vx *= scale;
        car.vy *= scale;
      }
    }
  }

  // Boost: a short, hard shove along the nose while the boost lasts. The
  // pull tapers off toward 780 so the car tops out well above its normal
  // 620, and the grass drag still kills it off road. The meter and the
  // trigger live in game.js / rivals.js; here the boost is just physics.
  car.boosting = false;
  if (car.boostT > 0) {
    car.boostT = Math.max(0, car.boostT - dt);
    car.boosting = true;
    const sp = forwardSpeed(car);
    const pull = 760 * (1 - clamp(sp / 780, 0, 1));
    if (pull > 0) {
      car.vx += fx * pull * dt;
      car.vy += fy * pull * dt;
    }
  }

  // Grip: the tyres pull the velocity back toward the nose. Throw the car
  // sideways at speed (or pull the handbrake) and the grip lets go: the
  // tail steps out, the car drifts, and speed scrubs off.
  car.drifting = false;
  const lateral = -car.vx * fy + car.vy * fx;
  const hardTurn = Math.abs(car.steer) > 0.34 && absSpeed > 300;
  if (hardTurn || (input.handbrake && absSpeed > 140) || car.slip > 0) {
    car.drifting = true;
  }
  if (car.slip > 0) car.slip = Math.max(0, car.slip - dt);
  const grip = car.drifting ? 2.1 : 8.5;
  const keep = Math.exp(-grip * dt);
  const newLateral = lateral * keep;
  const newForward = forwardSpeed(car);
  car.vx = fx * newForward - fy * newLateral;
  car.vy = fy * newForward + fx * newLateral;
  if (car.drifting) {
    car.vx *= Math.exp(-0.22 * dt);
    car.vy *= Math.exp(-0.22 * dt);
  }

  // Rolling drag, then the grass: heavy drag and a low top speed off road.
  const near = nearestOnTrack(circuit, car.x, car.y, car.nearestIndex);
  car.nearestIndex = near.index;
  car.distance = near.distance;
  car.offTrack = near.distance > HALF_WIDTH - 6;
  car.onKerb = !car.offTrack && near.distance > HALF_WIDTH - 18;
  const drag = car.offTrack ? 1.15 : 0.1;
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);
  if (car.offTrack && Math.hypot(car.vx, car.vy) > 250) {
    const s = 250 / Math.hypot(car.vx, car.vy);
    car.vx *= s;
    car.vy *= s;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // The wall: the car may not leave the road. Push it back inside, kill
  // the outward velocity, and take a bite out of its speed.
  car.scraping = false;
  const after = nearestOnTrack(circuit, car.x, car.y, car.nearestIndex);
  car.nearestIndex = after.index;
  car.distance = after.distance;
  if (after.distance > HALF_WIDTH - 4) {
    const s = circuit.samples[after.index];
    const ox = car.x - s.x;
    const oy = car.y - s.y;
    const len = Math.hypot(ox, oy) || 1;
    const limit = HALF_WIDTH - 4;
    car.x = s.x + (ox / len) * limit;
    car.y = s.y + (oy / len) * limit;
    const nx = ox / len;
    const ny = oy / len;
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      // Take the outward velocity off, and scrub a little speed for the
      // scrape. The car slides along the wall instead of stopping dead.
      car.vx -= nx * outward;
      car.vy -= ny * outward;
      car.vx *= 1 - 0.6 * dt;
      car.vy *= 1 - 0.6 * dt;
      car.scraping = true;
    }
  }
}
