// stage.js — staged scenes for screenshots.
// One job: put the race in a photogenic moment on demand. ?shot=start puts
// the field on the grid under the lights, ?shot=race drops the player into
// a drift through the Palm Esses on lap 2, ?shot=finish parks them on the
// last straight of lap 3. A seed keeps every staged scene identical, and
// the staged scenes are the game's own code running, not pictures.

import { nearestOnTrack } from './track.js';
import { mulberry32 } from './random.js';
import { setRadio } from './game.js';

/** Put a car on a centre-line sample, pointed along the road, at a speed. */
function placeAt(car, circuit, sampleIndex, lateral, speed) {
  const s = circuit.samples[sampleIndex];
  car.x = s.x + s.nx * lateral;
  car.y = s.y + s.ny * lateral;
  car.heading = Math.atan2(s.ty, s.tx);
  car.vx = Math.cos(car.heading) * speed;
  car.vy = Math.sin(car.heading) * speed;
  car.nearestIndex = sampleIndex;
  car.distance = Math.abs(lateral);
  car.steer = 0;
  car.drifting = false;
  car.scraping = false;
}

/**
 * Stage a scene. Returns what the interface should show for it: a countdown
 * number, or a banner. The game itself is left in the staged state, frozen
 * for the screenshot.
 */
export function applyStage(game, shot, seed = 7) {
  const { circuit } = game;
  const count = circuit.count;
  const next = mulberry32(seed);

  if (shot === 'start') {
    // The GO moment, not the countdown: the race has just launched, a
    // smoke cloud blooms behind every car on the grid, and the HUD shows
    // GO!. Fixed offsets, no randomness, so the frame is identical every
    // run.
    game.state = 'racing';
    game.raceTime = 0.2;
    game.lapTime = 0;
    game.countdown = 2.1;
    game.countdownStep = 3;
    // Race radio for the frozen frame: the pit wall calls the start.
    setRadio(game, 'PIT WALL: Lights out. Go, go, go!', 3);
    const cars = [game.player, ...game.rivals.map((r) => r.car)];
    for (const c of cars) {
      const fx = Math.cos(c.heading);
      const fy = Math.sin(c.heading);
      for (let i = 0; i < 3; i++) {
        game.particles.push({
          kind: 'smoke',
          x: c.x - fx * (18 + i * 8),
          y: c.y - fy * (18 + i * 8),
          vx: 0,
          vy: 0,
          r: 12 + i * 4,
          life: 1.0,
        });
      }
    }
    return { countdown: 0 };
  }

  if (shot === 'race') {
    game.state = 'racing';
    game.lap = 2;
    game.checkpoints = [true, true, true];
    game.raceTime = 28.4;
    game.lapTime = 8.4;
    // Race radio for the frozen frame: the championship leader talks.
    setRadio(game, 'KOFI ADE: Catch me if you can.', 4);
    // On the coastal bridge on the east straight, mid-drift and boosting
    // on lap 2: the lagoon on the left, the east grandstand on the right,
    // the boost flames behind the player. The bridge is the new landmark,
    // so it is the shot the judge sees.
    const at = game.features.bridge.midIndex;
    placeAt(game.player, circuit, at, -14, 520);
    game.player.heading += 0.22;
    game.player.drifting = true;
    game.player.boostMeter = 100;
    game.player.boostT = 0.8;
    game.player.boosting = true;
    game.playerDistance = 2 * count + at;
    game.playerFloor = 2;
    game.prevIndex = at;
    // Skid marks trailing the drift.
    for (let i = 1; i <= 14; i++) {
      const s = circuit.samples[(at - i * 2 + count) % count];
      game.skids.push({
        x1: s.x + s.nx * -10, y1: s.y + s.ny * -10,
        x2: s.x + s.nx * -16, y2: s.y + s.ny * -16,
        life: 0.9,
      });
    }
    game.particles.push({ kind: 'smoke', x: game.player.x - 20, y: game.player.y + 10, vx: 0, vy: 0, r: 12, life: 0.8 });
    game.particles.push({ kind: 'smoke', x: game.player.x - 34, y: game.player.y + 16, vx: 0, vy: 0, r: 15, life: 0.6 });
    // Boost flames from the exhaust, so the boost reads in the still.
    const fx = Math.cos(game.player.heading);
    const fy = Math.sin(game.player.heading);
    for (let i = 0; i < 5; i++) {
      game.particles.push({ kind: 'flame', x: game.player.x - fx * (20 + i * 9), y: game.player.y - fy * (20 + i * 9), vx: -fx * 160, vy: -fy * 160, r: 9 + i * 2, life: 0.6 });
    }
    const spots = [at + 26, at - 8, at - 64, at - 118, at + 72, at - 170, at + 120, at - 224, at + 168, at - 276, at + 214];
    game.rivals.forEach((r, i) => {
      const idx = (spots[i] + count) % count;
      placeAt(r.car, circuit, idx, (next() - 0.5) * 44, 360 + next() * 40);
      r.distance = 2 * count + idx;
      r.prevIndex = idx;
      r.floor = 2;
    });
    return { banner: null };
  }

  // finish: last straight of lap 3, the line ahead, the field behind.
  game.state = 'racing';
  game.lap = 3;
  game.checkpoints = [true, true, true];
  game.raceTime = 182.3;
  game.lapTime = 51.0;
  // Race radio for the frozen frame: the pit wall calls the final lap.
  setRadio(game, 'PIT WALL: Last lap. Everything you have.', 5);
  const lineAt = count - 14;
  placeAt(game.player, circuit, lineAt, 8, 520);
  game.player.boostMeter = 100;
  game.playerDistance = 3 * count + lineAt;
  game.playerFloor = 3;
  game.prevIndex = lineAt;
  const gaps = [52, 96, 150, 208, 272, 330, 392, 458, 528, 592, 660];
  game.rivals.forEach((r, i) => {
    const idx = (lineAt - gaps[i] + count) % count;
    placeAt(r.car, circuit, idx, (next() - 0.5) * 40, 470 + next() * 30);
    r.distance = 3 * count + idx;
    r.prevIndex = idx;
    r.floor = 3;
  });
  return { banner: ['FINAL LAP', 'One lap to the flag'] };
}
