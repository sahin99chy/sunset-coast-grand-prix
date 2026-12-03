// main.js — the bootstrap.
// One job: wire the game together. The canvas, the keys and the mouse, the
// frame loop, the menus, and the staged screenshot scenes. The racing
// itself lives in game.js; this file only runs it.

import { createGame, startRace, updateGame, hudState, setRadio, TOTAL_LAPS } from './game.js';
import { createHud } from './hud.js';
import { renderWorld } from './render.js';
import { createAudio } from './audio.js';
import { applyStage } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hud = createHud(document);
const audio = createAudio();
const game = createGame();

// The test hook: the playtest drives and reads the race through this.
window.__game = game;
window.__hud = hud;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

/** The keys, held down or not. */
const keys = { up: false, down: false, left: false, right: false, handbrake: false, boost: false };
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    keys[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyR' && (game.state === 'racing' || game.state === 'finished' || game.state === 'paused')) restart();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'Enter' && game.state === 'menu') begin();
  if (e.code === 'Enter' && game.state === 'finished') restart();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    keys[KEYMAP[e.code]] = false;
    e.preventDefault();
  }
});

const hudBar = document.getElementById('hud');
const muteBtn = document.getElementById('mute-btn');
function toggleMute() {
  audio.ensure();
  audio.setMuted(!audio.muted);
  muteBtn.textContent = audio.muted ? 'Sound: off' : 'Sound: on';
}
muteBtn.addEventListener('click', toggleMute);
document.getElementById('start-btn').addEventListener('click', begin);
document.getElementById('again-btn').addEventListener('click', restart);
document.getElementById('resume-btn').addEventListener('click', togglePause);

function showHud(show) {
  hudBar.classList.toggle('hidden', !show);
}

function clearConfetti() {
  document.querySelectorAll('#results .confetti-piece').forEach((el) => el.remove());
}

/** CSS-only confetti over the results when the player wins. */
function spawnConfetti() {
  const overlay = document.getElementById('results');
  const colors = ['#f5b83d', '#e84a8a', '#19c2b8', '#f5f1e6', '#a8d420', '#ff8c1a', '#7a5cff', '#2ee6a8'];
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${(Math.random() * 0.9).toFixed(2)}s`;
    piece.style.animationDuration = `${(2.2 + Math.random() * 1.2).toFixed(2)}s`;
    overlay.appendChild(piece);
  }
  setTimeout(clearConfetti, 4500);
}

function begin() {
  audio.ensure();
  hud.hideMenu();
  hud.hideResults();
  clearConfetti();
  resultsShown = false;
  lastLap = 1;
  lastPos = 12;
  showHud(true);
  startRace(game, audio);
}

function restart() {
  hud.hideResults();
  hud.showPause(false);
  clearConfetti();
  resultsShown = false;
  lastLap = 1;
  lastPos = 12;
  showHud(true);
  startRace(game, audio);
}

function togglePause() {
  if (game.state === 'racing') {
    game.state = 'paused';
    hud.showPause(true);
    audio.engine(0, false, false);
    audio.skid(false);
  } else if (game.state === 'paused') {
    game.state = 'racing';
    hud.showPause(false);
  }
}

let lastLap = 1;
let lastPos = 12;
let lastTime = performance.now();
let resultsShown = false;

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (game.state === 'racing' || game.state === 'countdown') {
    const evt = updateGame(game, keys, audio, dt);
    if (evt && evt.lights !== undefined) hud.countdown(evt.lights);
    if (game.state === 'racing') {
      hud.hideCountdown();
      if (game.lap !== lastLap) {
        lastLap = game.lap;
        if (game.lap === 2) hud.banner('LAP 2', 'Keep pushing');
        if (game.lap === 3) hud.banner('FINAL LAP', 'One lap to the flag');
      }
      // A new best lap beats the lap banner: it is the rarer moment.
      if (game.newBestLap) {
        game.newBestLap = false;
        hud.banner('FASTEST LAP', `New best ${formatLap(game.bestLap)}`);
      }
    }
  }
  if (game.state === 'finished' && game.results && !resultsShown) {
    resultsShown = true;
    const rows = game.results.rows.map((r) => ({ ...r, time: formatLap(r.time) }));
    hud.showResults(rows, game.results.totalTime, game.results.bestLap);
    if (game.results.rows[0] && game.results.rows[0].player) spawnConfetti();
    lastLap = 1;
  }
  const st = hudState(game);
  hud.update(st);
  // An overtake: the player gained a place. Slam it on screen, flash
  // the position chip, whoosh it, and count it. Only after the first
  // three seconds, so the grid shuffle at the start does not fire it.
  if (game.state === 'racing' && game.raceTime > 3) {
    if (st.position < lastPos) {
      game.overtakes++;
      hud.slam('OVERTAKE!', `P${st.position}`);
      hud.posFlash();
      setRadio(game, `COMMENTARY: Overtake! P${st.position} for the gold car.`, 4);
      audio.overtake();
    }
    lastPos = st.position;
  }
  renderWorld(ctx, {
    player: game.player,
    rivals: game.rivals.map((r) => ({ ...r, braking: false })),
    skids: game.skids,
    particles: game.particles,
    shake: game.shake,
    time: now / 1000,
    braking: keys.down,
    boosting: game.player.boosting,
    drafting: st.drafting,
    draftTarget: st.draftTarget,
    features: game.features,
    lap: game.lap,
  }, game.circuit, game.decorations, window.innerWidth, window.innerHeight);
  requestAnimationFrame(frame);
}

function formatLap(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

// Staged screenshot scenes (?shot=start|race|finish): set the scene, paint
// one frozen frame with its interface, and stop. No loop, no input.
if (shot) {
  const staged = applyStage(game, shot, seed);
  showHud(true);
  hud.hideMenu();
  if (staged.countdown !== undefined) hud.countdown(staged.countdown);
  if (staged.banner) hud.banner(staged.banner[0], staged.banner[1]);
  hud.update(hudState(game));
  renderWorld(ctx, {
    player: game.player,
    rivals: game.rivals.map((r) => ({ ...r, braking: false })),
    skids: game.skids,
    particles: game.particles,
    shake: 0,
    time: 4.2,
    braking: false,
    boosting: game.player.boosting,
    snap: true,
    features: game.features,
    lap: game.lap,
  }, game.circuit, game.decorations, window.innerWidth, window.innerHeight);
  window.__shotReady = true;
} else {
  hud.showMenu(game.bestLap);
  showHud(false);
  requestAnimationFrame(frame);
}
