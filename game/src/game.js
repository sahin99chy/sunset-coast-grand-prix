// game.js — the race.
// One job: the rules and the running of it. The countdown, the laps, the
// checkpoints, the positions, the finish and the podium. Cars, drawing and
// sound live elsewhere; this file decides what a race means.
//
// Distance is kept as one continuous number per car: the centre-line samples
// travelled since the grid, so crossing the start line never makes it jump.
// A lap is one full loop past the line; a lap counts only after all three
// checkpoint gates, at a quarter, a half and three quarters of the lap.

import { buildCircuit, checkpointIndices, makeDecorations } from './track.js';
import { createCar, updateCar, forwardSpeed, speedKmh } from './car.js';
import { RIVALS, createRival, updateRival } from './rivals.js';

/** Laps in a race. */
export const TOTAL_LAPS = 3;
/** The player's car: gold, number 1. */
export const PLAYER_COLOR = '#f5b83d';
export const PLAYER_NAME = 'You';

const BEST_KEY = 'sunset-coast-best-lap';

function readBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function writeBest(v) {
  try {
    window.localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* private mode: the best lap just does not stick */
  }
}

/**
 * A fresh race: the circuit, the scenery, the player at the back of the
 * grid and three rivals ahead of them.
 */
export function createGame() {
  const circuit = buildCircuit();
  const decorations = makeDecorations(circuit);
  const game = {
    circuit,
    decorations,
    state: 'menu',
    player: null,
    rivals: [],
    lap: 1,
    checkpoints: [false, false, false],
    raceTime: 0,
    lapTime: 0,
    lapTimes: [],
    bestLap: readBest(),
    countdown: 0,
    countdownStep: -1,
    skids: [],
    particles: [],
    shake: 0,
    finished: false,
    results: null,
    playerDistance: 0,
    playerFloor: 0,
  };
  placeOnGrid(game);
  return game;
}

/** Cars on the grid: rivals ahead, the player at the back. */
function placeOnGrid(game) {
  const { circuit } = game;
  game.rivals = RIVALS.map((def, i) => createRival(circuit, def, i));
  const count = circuit.count;
  const startIndex = (count - 10 - 3 * 14 + count) % count;
  game.player = createCar(circuit, startIndex, -28);
  game.playerDistance = game.player.nearestIndex;
  game.playerFloor = Math.floor(game.playerDistance / count);
  game.prevIndex = game.player.nearestIndex;
  for (const r of game.rivals) {
    r.distance = r.car.nearestIndex;
    r.prevIndex = r.car.nearestIndex;
    r.floor = Math.floor(r.distance / count);
    r.finishTime = null;
  }
}

/** Forward steps along the centre line since last frame, wrap-aware. */
function forwardDelta(circuit, prev, next) {
  let d = (next - prev + circuit.count) % circuit.count;
  if (d > circuit.count / 2) d -= circuit.count;
  return d;
}

/** Begin the race: cars back on the grid, clocks at zero, lights coming. */
export function startRace(game, audio) {
  placeOnGrid(game);
  game.lap = 1;
  game.checkpoints = [false, false, false];
  game.raceTime = 0;
  game.lapTime = 0;
  game.lapTimes = [];
  game.skids = [];
  game.particles = [];
  game.shake = 0;
  game.finished = false;
  game.results = null;
  game.state = 'countdown';
  game.countdown = 0;
  game.countdownStep = -1;
  if (audio) audio.ensure();
}

/** The running order, best first, by distance raced. */
export function raceOrder(game) {
  const entries = [
    { name: PLAYER_NAME, color: PLAYER_COLOR, number: 1, player: true, distance: game.playerDistance, car: game.player },
    ...game.rivals.map((r) => ({ name: r.name, color: r.color, number: r.number, player: false, distance: r.distance, car: r.car, rival: r })),
  ];
  entries.sort((a, b) => b.distance - a.distance);
  return entries;
}

/** The player's position, 1 to 4. */
export function playerPosition(game) {
  return raceOrder(game).findIndex((e) => e.player) + 1;
}

/**
 * One frame. `input` is the keys, `audio` the synth. Handles the countdown,
 * the racing, the lap and checkpoint rules, the finish and the effects.
 */
export function updateGame(game, input, audio, dt) {
  if (game.state === 'countdown') {
    game.countdown += dt;
    const step = Math.floor(game.countdown / 0.7);
    if (step !== game.countdownStep) {
      game.countdownStep = step;
      if (audio) audio.beep(step >= 3);
    }
    if (game.countdown >= 2.1) {
      game.state = 'racing';
      if (audio) audio.beep(true);
    }
    return { lights: 3 - step };
  }
  if (game.state !== 'racing') return null;

  const { circuit } = game;
  const player = game.player;
  const prevX = player.x;
  const prevY = player.y;
  updateCar(player, input, circuit, dt);

  // Skid marks and smoke from the rear wheels while drifting.
  if (player.drifting) {
    const bx = player.x - Math.cos(player.heading) * 16;
    const by = player.y - Math.sin(player.heading) * 16;
    game.skids.push({ x1: prevX - Math.cos(player.heading) * 16, y1: prevY - Math.sin(player.heading) * 16, x2: bx, y2: by, life: 1 });
    if (game.skids.length > 700) game.skids.splice(0, game.skids.length - 700);
    if (Math.random() < 0.6) {
      const px = player.x - Math.cos(player.heading) * 16 - Math.sin(player.heading) * 8;
      const py = player.y - Math.sin(player.heading) * 16 + Math.cos(player.heading) * 8;
      game.particles.push({ kind: 'smoke', x: px, y: py, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, r: 7 + Math.random() * 6, life: 1 });
    }
  }
  if (player.scraping) {
    game.shake = 9;
    for (let i = 0; i < 3; i++) {
      game.particles.push({ kind: 'spark', x: player.x, y: player.y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, r: 2, life: 1 });
    }
  }
  game.shake = Math.max(0, game.shake - dt * 26);

  // Player distance, continuous across the start line.
  game.playerDistance += forwardDelta(circuit, game.prevIndex, player.nearestIndex);
  game.prevIndex = player.nearestIndex;
  const floor = Math.floor(game.playerDistance / circuit.count);
  const cps = checkpointIndices(circuit);
  const lapBase = game.lap * circuit.count;
  for (let i = 0; i < 3; i++) {
    if (!game.checkpoints[i] && game.playerDistance >= lapBase + cps[i]) {
      game.checkpoints[i] = true;
    }
  }
  if (floor !== game.playerFloor) {
    game.playerFloor = floor;
    if (floor === 1) {
      // First crossing of the line: lap 1 timing starts here, so the run
      // from the grid does not count against the first lap.
      game.lapTime = 0;
    }
    // A lap line was crossed. Lap 1 begins at the first crossing; later
    // crossings close a lap, but only when every checkpoint was visited.
    if (floor >= 2 && game.checkpoints.every(Boolean)) {
      game.lapTimes.push(game.lapTime);
      if (audio) audio.chime();
      if (game.bestLap === null || game.lapTime < game.bestLap) {
        game.bestLap = game.lapTime;
        writeBest(game.lapTime);
      }
      game.lapTime = 0;
      if (game.lap >= TOTAL_LAPS) {
        finishRace(game, audio);
        return null;
      }
      game.lap++;
      game.checkpoints = [false, false, false];
    }
  }

  game.raceTime += dt;
  game.lapTime += dt;

  // Rivals race their own race, on the same distance.
  const playerProgress = game.playerDistance / circuit.count;
  for (const r of game.rivals) {
    updateRival(r, circuit, dt, playerProgress);
    r.distance += forwardDelta(circuit, r.prevIndex, r.car.nearestIndex);
    r.prevIndex = r.car.nearestIndex;
    const rfloor = Math.floor(r.distance / circuit.count);
    if (rfloor !== r.floor) {
      r.floor = rfloor;
      if (rfloor >= 4 && r.finishTime === null) r.finishTime = game.raceTime;
    }
  }

  // Fade old skid marks and particles.
  for (const s of game.skids) s.life -= dt * 0.12;
  game.skids = game.skids.filter((s) => s.life > 0);
  for (const p of game.particles) {
    p.life -= dt * 1.4;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  // Sound follows the car.
  if (audio) {
    const ratio = Math.abs(forwardSpeed(player)) / 620;
    audio.engine(ratio, input.up, true);
    audio.skid(player.drifting || player.scraping);
  }

  return null;
}

/** The player crossed the line after lap 3: the race is over. */
function finishRace(game, audio) {
  game.state = 'finished';
  game.finished = true;
  if (audio) {
    audio.fanfare();
    audio.engine(0, false, false);
    audio.skid(false);
  }
  const order = raceOrder(game);
  const totalTime = game.raceTime;
  const rows = order.map((e) => {
    let time;
    if (e.player) {
      time = totalTime;
    } else if (e.rival && e.rival.finishTime !== null) {
      time = e.rival.finishTime;
    } else {
      const gap = Math.max(0, (game.playerDistance - e.distance) / 620);
      time = totalTime + gap;
    }
    return { name: e.name, player: e.player, time };
  });
  rows.sort((a, b) => a.time - b.time);
  game.results = { rows, totalTime, bestLap: game.bestLap };
}

/** Numbers for the HUD, every frame. */
export function hudState(game) {
  const order = raceOrder(game);
  return {
    circuit: game.circuit,
    lap: game.lap,
    totalLaps: TOTAL_LAPS,
    position: order.findIndex((e) => e.player) + 1,
    speedKmh: speedKmh(game.player),
    raceTime: game.raceTime,
    lapTime: game.lapTime,
    bestLap: game.bestLap,
    cars: order.map((e) => ({ x: e.car.x, y: e.car.y, color: e.color, player: e.player })),
  };
}
