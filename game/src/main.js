// main.js — the bootstrap.
// One job: wire the game together. The canvas, the keys and the mouse, the
// frame loop, the menus, and the staged screenshot scenes. The racing
// itself lives in game.js; this file only runs it.

import { createGame, startRace, updateGame, hudState, TOTAL_LAPS } from './game.js';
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
const keys = { up: false, down: false, left: false, right: false, handbrake: false };
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'handbrake',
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

function begin() {
  audio.ensure();
  hud.hideMenu();
  hud.hideResults();
  resultsShown = false;
  lastLap = 1;
  showHud(true);
  startRace(game, audio);
}

function restart() {
  hud.hideResults();
  hud.showPause(false);
  resultsShown = false;
  lastLap = 1;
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
    }
  }
  if (game.state === 'finished' && game.results && !resultsShown) {
    resultsShown = true;
    const rows = game.results.rows.map((r) => ({ ...r, time: formatLap(r.time) }));
    hud.showResults(rows, game.results.totalTime, game.results.bestLap);
    lastLap = 1;
  }
  hud.update(hudState(game));
  renderWorld(ctx, {
    player: game.player,
    rivals: game.rivals.map((r) => ({ ...r, braking: false })),
    skids: game.skids,
    particles: game.particles,
    shake: game.shake,
    time: now / 1000,
    braking: keys.down,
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
    features: game.features,
    lap: game.lap,
  }, game.circuit, game.decorations, window.innerWidth, window.innerHeight);
  window.__shotReady = true;
} else {
  hud.showMenu(game.bestLap);
  showHud(false);
  requestAnimationFrame(frame);
}
