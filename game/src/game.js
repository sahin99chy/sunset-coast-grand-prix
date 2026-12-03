// game.js — the race.
// One job: the rules and the running of it. The countdown, the laps, the
// checkpoints, the positions, the finish and the podium. Cars, drawing and
// sound live elsewhere; this file decides what a race means.
//
// Distance is kept as one continuous number per car: the centre-line samples
// travelled since the grid, so crossing the start line never makes it jump.
// A lap is one full loop past the line; a lap counts only after all three
// checkpoint gates, at a quarter, a half and three quarters of the lap.

import { buildCircuit, checkpointIndices, makeDecorations, makeTrackFeatures } from './track.js';
import { createCar, updateCar, forwardSpeed, speedKmh } from './car.js';
import { RIVALS, createRival, updateRival } from './rivals.js';

/** Laps in a race. */
export const TOTAL_LAPS = 3;
/** The player's car: gold, number 1. */
export const PLAYER_COLOR = '#f5b83d';
export const PLAYER_NAME = 'You';

const BEST_KEY = 'sunset-coast-best-lap';

/** Race radio: the drivers and the pit wall talk while the race runs.
 * An event line (overtake, fastest lap, final lap, lights out) shows for
 * a few seconds, then the idle banter rotates every 4 s. The idle line is
 * a pure function of raceTime, so a staged frozen frame is deterministic. */
export const RADIO_BANTER = [
  'KOFI ADE: Catch me if you can.',
  'MARA VOSS: The chicane is mine.',
  'PIT WALL: Boost ready. Use it on the straight.',
  'JUNO PARK: Nice line through the Esses.',
  'COMMENTARY: The gold car is on a charge.',
  'LENA MOREAU: I see you in my mirrors.',
  'NICO VIDAL: Not today, gold.',
  'SOFIA REYES: The tunnel is my corner.',
  'TOMAS LINDQVIST: Draft me and I will block you.',
  'ANA DUARTE: Smooth is fast.',
  'FELIX BRANDT: Oil on the hairpin. Careful.',
  'INES COSTA: The bridge is where I pass.',
];

/** Show an event radio line for `seconds` of race time. */
export function setRadio(game, line, seconds = 4) {
  game.radio = line;
  game.radioUntil = game.raceTime + seconds;
}

/** The radio line to show now: the event line while it is fresh, else
 * the idle banter rotating every 4 s. */
export function radioLine(game) {
  if (game.raceTime < game.radioUntil) return game.radio;
  const idx = Math.floor(game.raceTime / 4) % RADIO_BANTER.length;
  return RADIO_BANTER[idx];
}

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
 * grid and eleven rivals ahead of them.
 */
export function createGame() {
  const circuit = buildCircuit();
  const decorations = makeDecorations(circuit);
  const features = makeTrackFeatures(circuit);
  const game = {
    circuit,
    decorations,
    features,
    state: 'menu',
    player: null,
    rivals: [],
    lap: 1,
    checkpoints: [false, false, false],
    raceTime: 0,
    lapTime: 0,
    lapTimes: [],
    bestLap: readBest(),
    newBestLap: false,
    countdown: 0,
    countdownStep: -1,
    skids: [],
    particles: [],
    shake: 0,
    // v6 counters, for the playthrough log and the dossier: how many
    // boosts the player fired, how many the rivals fired, how many places
    // the player gained (counted in main.js, where the slam fires).
    overtakes: 0,
    boosts: 0,
    rivalBoosts: 0,
    boostKeyPrev: false,
    // v7: drafting is exposed so the renderer and HUD can show it.
    drafting: false,
    draftTarget: null,
    // v8: race radio — an event line plus a freshness deadline; the idle
    // banter rotates off raceTime (see radioLine).
    radio: '',
    radioUntil: 0,
    finished: false,
    results: null,
    playerDistance: 0,
    playerFloor: 0,
    sectorStart: 0,
    currentSector: 1,
    lastSector: null,
  };
  placeOnGrid(game);
  return game;
}

/** Cars on the grid: rivals ahead, the player at the back. Spacing is 5
 * samples so all twelve cars sit on the main straight (grid-check-v5:
 * minTx 0.9944, same as v4's 10-car layout at spacing 6). */
function placeOnGrid(game) {
  const { circuit } = game;
  game.rivals = RIVALS.map((def, i) => createRival(circuit, def, i));
  const count = circuit.count;
  const startIndex = (count - 8 - RIVALS.length * 5 + count) % count;
  game.player = createCar(circuit, startIndex, -28);
  game.player.isPlayer = true;
  game.player.boostCd = 0;
  game.player.oilCd = 0;
  game.player.boostMeter = 0;
  game.player.boostT = 0;
  game.player.boosting = false;
  game.overtakes = 0;
  game.boosts = 0;
  game.rivalBoosts = 0;
  game.boostKeyPrev = false;
  game.playerDistance = game.player.nearestIndex;
  game.playerFloor = Math.floor(game.playerDistance / count);
  game.prevIndex = game.player.nearestIndex;
  for (const r of game.rivals) {
    r.distance = r.car.nearestIndex;
    r.prevIndex = r.car.nearestIndex;
    r.floor = Math.floor(r.distance / count);
    r.finishTime = null;
    r.car.boostCd = 0;
    r.car.oilCd = 0;
    r.car.boostMeter = 0;
    r.car.boostT = 0;
    r.car.boosting = false;
    r.wasBoosting = false;
  }
}

/**
 * Boost pads and oil slicks. A pad is a burst of speed with a shower of
 * sparks; a slick kills the grip for a moment. Cooldowns keep one pad from
 * firing twice in a row.
 */
function trackFeatureHit(game, car, now) {
  const { features, circuit } = game;
  for (const pad of features.boostPads) {
    const ps = circuit.samples[pad.index];
    const dx = car.x - (ps.x + ps.nx * pad.side);
    const dy = car.y - (ps.y + ps.ny * pad.side);
    if (dx * dx + dy * dy < 42 * 42 && now > (car.boostCd || 0)) {
      car.boostCd = now + 3;
      const fx = Math.cos(car.heading);
      const fy = Math.sin(car.heading);
      const sp = Math.hypot(car.vx, car.vy);
      const add = Math.min(200, 760 - sp);
      if (add > 0) {
        car.vx += fx * add;
        car.vy += fy * add;
      }
      for (let i = 0; i < 8; i++) {
        game.particles.push({ kind: 'spark', x: car.x - fx * 20, y: car.y - fy * 20, vx: -fx * 120 + (Math.random() - 0.5) * 120, vy: -fy * 120 + (Math.random() - 0.5) * 120, r: 2, life: 1 });
      }
      return 'boost';
    }
  }
  for (const slick of features.oilSlicks) {
    const ss = circuit.samples[slick.index];
    const dx = car.x - (ss.x + ss.nx * slick.side);
    const dy = car.y - (ss.y + ss.ny * slick.side);
    if (dx * dx + dy * dy < 34 * 34 && now > (car.oilCd || 0) && car.slip <= 0) {
      car.oilCd = now + 4;
      car.slip = 1.5;
      return 'oil';
    }
  }
  return null;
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
  game.newBestLap = false;
  game.skids = [];
  game.particles = [];
  game.shake = 0;
  game.finished = false;
  game.results = null;
  game.state = 'countdown';
  game.countdown = 0;
  game.countdownStep = -1;
  game.radio = 'PIT WALL: Lights out. Go, go, go!';
  game.radioUntil = 3;
  game.sectorStart = 0;
  game.currentSector = 1;
  game.lastSector = null;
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

/** The player's position, 1 to 12. */
export function playerPosition(game) {
  return raceOrder(game).findIndex((e) => e.player) + 1;
}

/**
 * The GO launch burst: three smoke puffs behind every car on the grid,
 * and a shake. Called when the countdown hits GO, and mirrored by the
 * staged start shot so the frozen frame catches the same cloud.
 */
export function launchBurst(game) {
  const cars = [game.player, ...game.rivals.map((r) => r.car)];
  for (const c of cars) {
    const fx = Math.cos(c.heading);
    const fy = Math.sin(c.heading);
    for (let i = 0; i < 3; i++) {
      game.particles.push({
        kind: 'smoke',
        x: c.x - fx * (18 + i * 8) + (Math.random() - 0.5) * 10,
        y: c.y - fy * (18 + i * 8) + (Math.random() - 0.5) * 10,
        vx: -fx * 40,
        vy: -fy * 40,
        r: 9 + Math.random() * 6,
        life: 0.9,
      });
    }
  }
  game.shake = Math.max(game.shake, 8);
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
      // GO launch: a smoke burst behind every car on the grid and a
      // shake, so the start explodes instead of just rolling away.
      launchBurst(game);
    }
    return { lights: 3 - step };
  }
  if (game.state !== 'racing') return null;

  const { circuit } = game;
  const player = game.player;
  const prevX = player.x;
  const prevY = player.y;
  updateCar(player, input, circuit, dt);
  if (trackFeatureHit(game, player, game.raceTime) === 'boost') {
    // A pad charges the boost meter, it does not fire it.
    player.boostMeter = Math.min(100, player.boostMeter + 35);
    if (audio) {
      audio.boost();
      audio.whoosh();
    }
  }

  // The boost meter: slow passive fill, a faster fill from drafting
  // (within 14 samples of the car ahead and close in the world), and
  // +35 from a pad. Shift fires it, edge-based, only when it is full.
  // Drafting is also exposed on the game (game.drafting, game.draftTarget)
  // so the renderer can show wind streaks and the HUD can light a chip:
  // the mechanic was invisible before, and a hidden mechanic is not a
  // spectacle.
  player.boostMeter = Math.min(100, player.boostMeter + 2 * dt);
  game.drafting = false;
  game.draftTarget = null;
  {
    const order = raceOrder(game);
    const pi = order.findIndex((e) => e.player);
    if (pi > 0) {
      const ahead = order[pi - 1];
      const gap = ahead.distance - game.playerDistance;
      const dx = ahead.car.x - player.x;
      const dy = ahead.car.y - player.y;
      if (gap > 0 && gap < 14 && dx * dx + dy * dy < 90 * 90) {
        player.boostMeter = Math.min(100, player.boostMeter + 10 * dt);
        game.drafting = true;
        game.draftTarget = ahead.car;
      }
    }
  }
  if (input.boost && !game.boostKeyPrev && player.boostMeter >= 100 && player.boostT <= 0) {
    player.boostT = 1.1;
    player.boostMeter = 0;
    game.boosts++;
    game.shake = Math.max(game.shake, 6);
    if (audio) {
      audio.boost();
      audio.whoosh();
    }
  }
  game.boostKeyPrev = !!input.boost;
  // Boost flames from the exhaust while the boost is firing.
  if (player.boosting) {
    const fx = Math.cos(player.heading);
    const fy = Math.sin(player.heading);
    for (let i = 0; i < 3; i++) {
      game.particles.push({
        kind: 'flame',
        x: player.x - fx * 20 + (Math.random() - 0.5) * 10,
        y: player.y - fy * 20 + (Math.random() - 0.5) * 10,
        vx: -fx * 160 + (Math.random() - 0.5) * 60,
        vy: -fy * 160 + (Math.random() - 0.5) * 60,
        r: 7 + Math.random() * 4,
        life: 0.6,
      });
    }
  }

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
      // Sectors: sector 1 ends at checkpoint 1, sector 2 at checkpoint 2.
      if (i < 2) {
        game.lastSector = game.lapTime - game.sectorStart;
        game.sectorStart = game.lapTime;
        game.currentSector = i + 2;
      }
    }
  }
  if (floor !== game.playerFloor) {
    game.playerFloor = floor;
    if (floor === 1) {
      // First crossing of the line: lap 1 timing starts here, so the run
      // from the grid does not count against the first lap.
      game.lapTime = 0;
      game.sectorStart = 0;
      game.currentSector = 1;
    }
    // A lap line was crossed. Lap 1 begins at the first crossing; later
    // crossings close a lap, but only when every checkpoint was visited.
    if (floor >= 2 && game.checkpoints.every(Boolean)) {
      game.lapTimes.push(game.lapTime);
      game.lastSector = game.lapTime - game.sectorStart;
      if (audio) {
        audio.chime();
        audio.cheer();
      }
      if (game.bestLap === null || game.lapTime < game.bestLap) {
        game.bestLap = game.lapTime;
        game.newBestLap = true;
        setRadio(game, 'COMMENTARY: Fastest lap of the race.', 4);
        writeBest(game.lapTime);
      }
      game.lapTime = 0;
      game.sectorStart = 0;
      game.currentSector = 1;
      if (game.lap >= TOTAL_LAPS) {
        finishRace(game, audio);
        return null;
      }
      game.lap++;
      game.checkpoints = [false, false, false];
      // The final lap: the crowd roars as the banner goes up, on top of
      // the fireworks and the dusk the third lap already brings.
      if (game.lap === 3) {
        setRadio(game, 'PIT WALL: Last lap. Everything you have.', 5);
        if (audio) audio.roar();
      }
    }
  }

  game.raceTime += dt;
  game.lapTime += dt;

  // Rivals race their own race, on the same distance. The field (player
  // + rivals) is passed in so a rival can pull out to pass on a straight.
  const playerProgress = game.playerDistance / circuit.count;
  const field = [player, ...game.rivals.map((r) => r.car)];
  for (const r of game.rivals) {
    updateRival(r, circuit, dt, playerProgress, game.features, field);
    if (trackFeatureHit(game, r.car, game.raceTime) === 'boost') {
      r.car.boostMeter = Math.min(100, r.car.boostMeter + 35);
    }
    // Rival boost flames, and the counter on the rising edge.
    if (r.car.boosting) {
      const fx = Math.cos(r.car.heading);
      const fy = Math.sin(r.car.heading);
      for (let i = 0; i < 2; i++) {
        game.particles.push({
          kind: 'flame',
          x: r.car.x - fx * 20 + (Math.random() - 0.5) * 10,
          y: r.car.y - fy * 20 + (Math.random() - 0.5) * 10,
          vx: -fx * 160 + (Math.random() - 0.5) * 60,
          vy: -fy * 160 + (Math.random() - 0.5) * 60,
          r: 7 + Math.random() * 4,
          life: 0.6,
        });
      }
      if (!r.wasBoosting) game.rivalBoosts++;
    }
    r.wasBoosting = r.car.boosting;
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
    return { name: e.name, number: e.number, color: e.color, player: e.player, time };
  });
  rows.sort((a, b) => a.time - b.time);
  game.results = { rows, totalTime, bestLap: game.bestLap };
}

/** Numbers for the HUD, every frame. */
export function hudState(game) {
  const order = raceOrder(game);
  const playerIndex = order.findIndex((e) => e.player);
  let gapAhead = 0;
  if (playerIndex > 0) {
    gapAhead = Math.max(0, (order[playerIndex - 1].distance - game.playerDistance) / 620);
  }
  return {
    circuit: game.circuit,
    lap: game.lap,
    totalLaps: TOTAL_LAPS,
    position: playerIndex + 1,
    speedKmh: speedKmh(game.player),
    raceTime: game.raceTime,
    lapTime: game.lapTime,
    bestLap: game.bestLap,
    cars: order.map((e) => ({ x: e.car.x, y: e.car.y, color: e.color, player: e.player })),
    order: order.map((e, i) => ({ name: e.name, number: e.number, color: e.color, player: e.player, gap: i === 0 ? null : Math.max(0, (order[i - 1].distance - e.distance) / 620) })),
    gapAhead,
    // A battle is on when the race is underway and the player is within
    // half a second of the car ahead and not already leading: the HUD
    // shows which place is at stake. Not at GO, when the grid is still
    // bumper to bumper and no fight has started.
    battleFor: game.raceTime > 3 && playerIndex > 0 && gapAhead > 0 && gapAhead < 0.5 ? playerIndex + 1 : null,
    radio: radioLine(game),
    sector: game.currentSector,
    lastSector: game.lastSector,
    features: game.features,
    boostMeter: game.player.boostMeter,
    boosting: game.player.boosting,
    drafting: !!game.drafting,
    draftTarget: game.draftTarget ? { x: game.draftTarget.x, y: game.draftTarget.y } : null,
    raceTimeMs: game.raceTime,
  };
}
