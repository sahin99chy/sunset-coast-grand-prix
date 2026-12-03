// hud.js — the interface on top of the canvas.
// One job: everything the player reads. Lap, position, speed, times, the
// minimap, the countdown, the menus and the results. It stays off the road:
// the numbers live at the edges, the track stays clear.

/** mm:ss.t — race times, lap times, best laps. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/**
 * The HUD. Pass the document; it finds its elements by id. Every method is
 * safe to call before the race starts: hidden panels stay hidden.
 */
export function createHud(doc) {
  const el = (id) => doc.getElementById(id);
  const lapEl = el('lap');
  const posEl = el('pos');
  const speedEl = el('speed');
  const raceTimeEl = el('race-time');
  const lapTimeEl = el('lap-time');
  const bestEl = el('best-lap');
  const gapEl = el('gap');
  const sectorEl = el('sector');
  const towerEl = el('tower');
  const bannerEl = el('banner');
  const bannerTitle = el('banner-title');
  const bannerSub = el('banner-sub');
  const countEl = el('countdown');
  const menuEl = el('menu');
  const menuBestEl = el('menu-best');
  const resultsEl = el('results');
  const resultsBody = el('results-body');
  const pauseEl = el('pause');
  const mapCanvas = el('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  let bannerTimer = 0;

  /** The track outline, drawn once, then the dots move over it. */
  function drawMinimap(circuit, cars, features, time) {
    const w = mapCanvas.width;
    const h = mapCanvas.height;
    mapCtx.clearRect(0, 0, w, h);
    const xs = circuit.samples.map((s) => s.x);
    const ys = circuit.samples.map((s) => s.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const scale = Math.min((w - 16) / (maxX - minX), (h - 16) / (maxY - minY));
    const ox = (w - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (h - (maxY - minY) * scale) / 2 - minY * scale;
    const px = (i) => circuit.samples[i].x * scale + ox;
    const py = (i) => circuit.samples[i].y * scale + oy;
    mapCtx.strokeStyle = '#f5f1e6';
    mapCtx.lineWidth = 3;
    mapCtx.lineJoin = 'round';
    mapCtx.beginPath();
    circuit.samples.forEach((s, i) => {
      const x = s.x * scale + ox;
      const y = s.y * scale + oy;
      if (i === 0) mapCtx.moveTo(x, y);
      else mapCtx.lineTo(x, y);
    });
    mapCtx.closePath();
    mapCtx.stroke();
    // Start line (white tick) and sector ticks at 25/50/75% of the lap.
    mapCtx.strokeStyle = '#ffffff';
    mapCtx.lineWidth = 2;
    const tick = (i) => {
      const s = circuit.samples[i];
      mapCtx.beginPath();
      mapCtx.moveTo((s.x - s.nx * 5) * scale + ox, (s.y - s.ny * 5) * scale + oy);
      mapCtx.lineTo((s.x + s.nx * 5) * scale + ox, (s.y + s.ny * 5) * scale + oy);
      mapCtx.stroke();
    };
    tick(0);
    for (const f of [0.25, 0.5, 0.75]) tick(Math.floor(f * circuit.count));
    // Boost pads as cyan dots on the outline.
    if (features) {
      mapCtx.fillStyle = '#29e6ff';
      for (const pad of features.boostPads) {
        mapCtx.beginPath();
        mapCtx.arc(px(pad.index), py(pad.index), 3, 0, Math.PI * 2);
        mapCtx.fill();
      }
    }
    for (const c of cars) {
      mapCtx.fillStyle = c.color;
      mapCtx.beginPath();
      mapCtx.arc(c.x * scale + ox, c.y * scale + oy, c.player ? 5 + Math.sin((time || 0) * 6) * 1.5 : 3.5, 0, Math.PI * 2);
      mapCtx.fill();
      if (c.player) {
        mapCtx.strokeStyle = '#ffffff';
        mapCtx.lineWidth = 1.5;
        mapCtx.stroke();
      }
    }
  }

  return {
    /** Race numbers, every frame. */
    update(state) {
      lapEl.textContent = `LAP ${Math.min(state.lap, state.totalLaps)}/${state.totalLaps}`;
      posEl.textContent = `P${state.position}`;
      posEl.className = state.position === 1 ? 'pos first' : 'pos';
      speedEl.textContent = String(state.speedKmh);
      raceTimeEl.textContent = formatTime(state.raceTime);
      lapTimeEl.textContent = formatTime(state.lapTime);
      bestEl.textContent = state.bestLap ? formatTime(state.bestLap) : '--:--.-';
      gapEl.textContent = state.gapAhead > 0 ? `+${state.gapAhead.toFixed(1)}s` : '---';
      sectorEl.textContent = `S${state.sector}${state.lastSector ? ` ${formatTime(state.lastSector)}` : ''}`;
      towerEl.innerHTML = state.order
        .map((e, i) => `<div class="tower-row ${e.player ? 'you' : ''}"><span class="tower-pos">P${i + 1}</span><span class="tower-dot" style="background:${e.color}"></span><span class="tower-name">${e.name}</span><span class="tower-num">#${e.number}</span></div>`)
        .join('');
      drawMinimap(state.circuit, state.cars, state.features, state.raceTimeMs);
    },

    /** A big centre message with a smaller line under it, fading on its own. */
    banner(title, sub = '') {
      bannerTitle.textContent = title;
      bannerSub.textContent = sub;
      bannerEl.classList.remove('hidden');
      bannerEl.classList.add('show');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => bannerEl.classList.add('hidden'), 2400);
    },
    hideBanner() {
      bannerEl.classList.add('hidden');
    },

    /** The 3-2-1-GO lights. Pass 0 for GO. */
    countdown(n) {
      if (n === 0) {
        countEl.textContent = 'GO!';
        countEl.className = 'go';
      } else {
        countEl.textContent = String(n);
        countEl.className = '';
      }
      countEl.classList.remove('hidden');
    },
    hideCountdown() {
      countEl.classList.add('hidden');
    },

    showMenu(bestLap) {
      menuBestEl.textContent = bestLap ? `Best lap: ${formatTime(bestLap)}` : 'No laps yet. Set the pace.';
      menuEl.classList.remove('hidden');
    },
    hideMenu() {
      menuEl.classList.add('hidden');
    },

    showResults(rows, totalTime, bestLap) {
      resultsBody.innerHTML = rows
        .map((r, i) => `<div class="result-row ${r.player ? 'you' : ''}"><span>${i + 1}</span><span class="rname">${r.name}</span><span>${r.time}</span></div>`)
        .join('');
      el('results-total').textContent = `Total time ${formatTime(totalTime)} · Best lap ${formatTime(bestLap)}`;
      resultsEl.classList.remove('hidden');
    },
    hideResults() {
      resultsEl.classList.add('hidden');
    },

    showPause(show) {
      pauseEl.classList.toggle('hidden', !show);
    },
  };
}
