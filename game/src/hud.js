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
  const lightsEl = el('lights');
  const lightDots = lightsEl ? [...lightsEl.querySelectorAll('.light-dot')] : [];
  const menuEl = el('menu');
  const menuBestEl = el('menu-best');
  const resultsEl = el('results');
  const resultsBody = el('results-body');
  const resultsTitle = el('results-title');
  const podiumEl = el('podium');
  const resultsStats = el('results-stats');
  const pauseEl = el('pause');
  const mapCanvas = el('minimap');
  const mapCtx = mapCanvas.getContext('2d');
  const boostFill = el('boost-fill');
  const boostChip = el('boost-chip');
  const boostLabel = el('boost-label');
  const draftChip = el('draft-chip');
  const battleChip = el('battle-chip');
  const radioEl = el('radio');
  const slamEl = el('slam');
  const slamTitle = el('slam-title');
  const slamSub = el('slam-sub');
  let bannerTimer = 0;
  let slamTimer = 0;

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
    // Tunnel stretch (lap fractions 0.37-0.43) as a darker segment, and a
    // gold diamond at the start line for the gantry.
    if (features && features.tunnel) {
      mapCtx.strokeStyle = '#2a2e35';
      mapCtx.lineWidth = 5;
      mapCtx.beginPath();
      for (let i = features.tunnel.start; i <= features.tunnel.end; i++) {
        const x = px(i % circuit.count);
        const y = py(i % circuit.count);
        if (i === features.tunnel.start) mapCtx.moveTo(x, y);
        else mapCtx.lineTo(x, y);
      }
      mapCtx.stroke();
      mapCtx.fillStyle = '#e8b13c';
      const gx = px(0);
      const gy = py(0);
      mapCtx.beginPath();
      mapCtx.moveTo(gx, gy - 5);
      mapCtx.lineTo(gx + 5, gy);
      mapCtx.lineTo(gx, gy + 5);
      mapCtx.lineTo(gx - 5, gy);
      mapCtx.closePath();
      mapCtx.fill();
    }
    // Boost pads as cyan dots on the outline.
    if (features) {
      mapCtx.fillStyle = '#29e6ff';
      for (const pad of features.boostPads) {
        mapCtx.beginPath();
        mapCtx.arc(px(pad.index), py(pad.index), 3, 0, Math.PI * 2);
        mapCtx.fill();
      }
    }
    // The bridge lagoon as a blue diamond at the bridge midpoint.
    if (features && features.bridge) {
      mapCtx.fillStyle = '#4aa8d8';
      const bx = px(features.bridge.midIndex);
      const by = py(features.bridge.midIndex);
      mapCtx.beginPath();
      mapCtx.moveTo(bx, by - 5);
      mapCtx.lineTo(bx + 5, by);
      mapCtx.lineTo(bx, by + 5);
      mapCtx.lineTo(bx - 5, by);
      mapCtx.closePath();
      mapCtx.fill();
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
      // Toggle 'first' instead of resetting className, so the 'flash'
      // class the overtake slam adds survives the next frame.
      posEl.classList.toggle('first', state.position === 1);
      speedEl.textContent = String(state.speedKmh);
      raceTimeEl.textContent = formatTime(state.raceTime);
      lapTimeEl.textContent = formatTime(state.lapTime);
      bestEl.textContent = state.bestLap ? formatTime(state.bestLap) : '--:--.-';
      gapEl.textContent = state.gapAhead > 0 ? `+${state.gapAhead.toFixed(1)}s` : '---';
      sectorEl.textContent = `S${state.sector}${state.lastSector ? ` ${formatTime(state.lastSector)}` : ''}`;
      // The boost meter: fills from pads, drafting and time; READY at 100.
      if (boostFill) {
        boostFill.style.width = `${Math.round(state.boostMeter || 0)}%`;
        const ready = (state.boostMeter || 0) >= 100;
        if (boostChip) boostChip.classList.toggle('ready', ready);
        if (boostLabel) boostLabel.textContent = ready ? 'BOOST READY' : 'BOOST';
      }
      // The drafting chip: lights up while the player is tucked behind a
      // rival, so the slipstream reads on the HUD as well as on the road.
      if (draftChip) draftChip.classList.toggle('on', !!state.drafting);
      // The battle chip: which place is at stake, when the player is
      // within half a second of the car ahead.
      if (battleChip) {
        const on = state.battleFor !== null && state.battleFor !== undefined;
        battleChip.classList.toggle('hidden', !on);
        if (on) battleChip.textContent = `BATTLE FOR P${state.battleFor}`;
      }
      // The race-radio ticker: the drivers and the pit wall talk.
      if (radioEl && state.radio && radioEl.textContent !== state.radio) radioEl.textContent = state.radio;
      towerEl.innerHTML = state.order
        .map((e, i) => `<div class="tower-row ${e.player ? 'you' : ''}"><span class="tower-pos">P${i + 1}</span><span class="tower-dot" style="background:${e.color}"></span><span class="tower-name">${e.name}</span><span class="tower-num">#${e.number}</span><span class="tower-gap">${e.gap === null || e.gap === undefined ? '—' : `+${e.gap.toFixed(1)}s`}</span></div>`)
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

    /** A big centre slam: "OVERTAKE! P11", popping once and fading. */
    slam(title, sub = '') {
      slamTitle.textContent = title;
      slamSub.textContent = sub;
      slamEl.classList.remove('hidden');
      slamEl.classList.remove('pop');
      void slamEl.offsetWidth; // restart the animation
      slamEl.classList.add('pop');
      clearTimeout(slamTimer);
      slamTimer = setTimeout(() => slamEl.classList.add('hidden'), 900);
    },
    /** Flash the position chip when the player gains a place. */
    posFlash() {
      posEl.classList.remove('flash');
      void posEl.offsetWidth;
      posEl.classList.add('flash');
    },

    /** The 3-2-1-GO lights. Pass 0 for GO. The red light dots light one
     * per countdown step (lit count = step, all out at GO). */
    countdown(n) {
      if (n === 0) {
        countEl.textContent = 'GO!';
        countEl.className = 'go';
      } else {
        countEl.textContent = String(n);
        countEl.className = '';
      }
      countEl.classList.remove('hidden');
      const lit = n === 0 ? 0 : 3 - n;
      lightDots.forEach((d, i) => d.classList.toggle('lit', i < lit));
      if (lightsEl) lightsEl.classList.remove('hidden');
    },
    hideCountdown() {
      countEl.classList.add('hidden');
      if (lightsEl) lightsEl.classList.add('hidden');
    },

    showMenu(bestLap) {
      menuBestEl.textContent = bestLap ? `Best lap: ${formatTime(bestLap)}` : 'No laps yet. Set the pace.';
      menuEl.classList.remove('hidden');
    },
    hideMenu() {
      menuEl.classList.add('hidden');
    },

    /** The podium: the top three on steps, then the full field with a
     * colour dot per driver, and the race stats. The title celebrates a
     * player win. Started P12, so the places-gained line is real. */
    showResults(rows, totalTime, bestLap) {
      const playerPos = rows.findIndex((r) => r.player) + 1;
      const gained = 12 - playerPos;
      resultsTitle.textContent = playerPos === 1 ? 'You win the Grand Prix!' : 'Results';
      const medalColors = ['#f5b83d', '#cfd4da', '#c47b4a'];
      podiumEl.innerHTML = rows.slice(0, 3)
        .map((r, i) => `<div class="podium-spot p${i + 1} ${r.player ? 'you' : ''}"><span class="podium-medal" style="background:${medalColors[i]}">${i + 1}</span><span class="podium-name">${r.name}</span><span class="podium-num">#${r.number}</span></div>`)
        .join('');
      resultsBody.innerHTML = rows
        .map((r, i) => `<div class="result-row ${r.player ? 'you' : ''}"><span>${i + 1}</span><span class="tower-dot" style="background:${r.color}"></span><span class="rname">${r.name}</span><span>${r.time}</span></div>`)
        .join('');
      resultsStats.textContent = `Finished P${playerPos} · Started P12 · ${gained === 0 ? 'No places gained' : `${gained} place${gained === 1 ? '' : 's'} gained`}`;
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
