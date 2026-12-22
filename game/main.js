// Solaris GP: Sunset Circuit — Entrypoint, Controls, UI Binding & Showcase Hooks

import { LIVERIES, TRACK_CONFIGS } from './tracks.js';
import { formatTime, ordinal, RaceEngine } from './engine.js';
import { RaceRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('game-canvas');
const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const finishOverlay = document.getElementById('finish-overlay');
const trackPicker = document.getElementById('track-picker');
const liveryPicker = document.getElementById('livery-picker');
const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');
const replayBtn = document.getElementById('replay-btn');
const nextTrackBtn = document.getElementById('next-track-btn');
const finishMenuBtn = document.getElementById('finish-menu-btn');
const muteBtn = document.getElementById('mute-btn');
const finishBadge = document.getElementById('finish-badge');
const finishHeadline = document.getElementById('finish-headline');
const finishCircuit = document.getElementById('finish-circuit');
const standingsBody = document.getElementById('standings-body');

const sound = new SoundEngine();
const engine = new RaceEngine(sound);
const renderer = new RaceRenderer(canvas);
renderer.resize(1280, 720);

let selectedTrackId = TRACK_CONFIGS[0].id;
let selectedLiveryId = LIVERIES[0].id;
let lastUiState = null;

// Keyboard & Pointer Input State
const keys = new Set();
let driftEdge = false;
let itemEdge = false;

function buildInputSnapshot() {
  const snapshot = {
    accel: keys.has('ArrowUp') || keys.has('KeyW'),
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    drift: keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
    driftJustPressed: driftEdge,
    useItemJustPressed: itemEdge,
  };
  driftEdge = false;
  itemEdge = false;
  return snapshot;
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  sound.unlock();

  if (!keys.has(code)) {
    if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      driftEdge = true;
    }
    if (code === 'KeyE' || code === 'KeyX' || code === 'Enter') {
      if (engine.state === 'RACING') {
        itemEdge = true;
      } else if (engine.state === 'TITLE' && code === 'Enter') {
        startRace();
      }
    }
    if (code === 'KeyP' || code === 'Escape') {
      togglePause();
    }
    if (code === 'KeyR' && (engine.state === 'RACING' || engine.state === 'PAUSED' || engine.state === 'FINISHED')) {
      startRace();
    }
    if (code === 'KeyM') {
      toggleMute();
    }
  }
  keys.add(code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
});

canvas.addEventListener('pointerdown', () => {
  sound.unlock();
  if (engine.state === 'RACING') {
    itemEdge = true;
  }
});

// Populate Track & Livery Selectors
function renderSelectors() {
  trackPicker.innerHTML = '';
  for (const cfg of TRACK_CONFIGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-btn${cfg.id === selectedTrackId ? ' selected' : ''}`;
    const stars = '★'.repeat(cfg.difficulty) + '☆'.repeat(3 - cfg.difficulty);
    btn.innerHTML = `
      <div class="track-swatch" style="background: linear-gradient(90deg, ${cfg.swatch[0]}, ${cfg.swatch[1]}, ${cfg.swatch[2]})"></div>
      <div class="track-name">${cfg.name}</div>
      <div class="track-meta">${cfg.subtitle}</div>
      <div class="track-stars">DIFFICULTY ${stars}</div>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      selectedTrackId = cfg.id;
      renderSelectors();
      if (engine.state === 'TITLE') {
        engine.initRace(selectedTrackId, selectedLiveryId, 1, 'TITLE');
      }
    });
    trackPicker.appendChild(btn);
  }

  liveryPicker.innerHTML = '';
  for (const liv of LIVERIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `livery-btn${liv.id === selectedLiveryId ? ' selected' : ''}`;
    btn.innerHTML = `
      <span class="livery-dot" style="background:${liv.primary}"></span>
      <span>${liv.name}</span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      selectedLiveryId = liv.id;
      renderSelectors();
      if (engine.state === 'TITLE') {
        engine.initRace(selectedTrackId, selectedLiveryId, 1, 'TITLE');
      }
    });
    liveryPicker.appendChild(btn);
  }
}

function populateStandings() {
  const standings = engine.getStandings();
  const playerRow = standings.find((s) => s.isPlayer) || standings[0];
  const pos = playerRow.rank;

  finishBadge.textContent =
    pos === 1
      ? 'GRAND PRIX CHAMPION'
      : pos <= 3
        ? 'PODIUM FINISH'
        : 'RACE COMPLETE';
  finishHeadline.textContent = `${ordinal(pos)} PLACE!`;
  finishCircuit.textContent = `${engine.track.name.toUpperCase()} • ${engine.track.laps} LAPS COMPLETE`;

  standingsBody.innerHTML = '';
  for (const row of standings) {
    const tr = document.createElement('tr');
    if (row.isPlayer) tr.className = 'is-player';
    const gapText = row.rank === 1 ? 'WINNER' : `+${row.gap.toFixed(2)}s`;
    tr.innerHTML = `
      <td>${ordinal(row.rank)}</td>
      <td>
        <div class="driver-cell">
          <span class="driver-swatch" style="background:${row.livery.primary}"></span>
          <span>${row.name}</span>
          ${row.isPlayer ? '<span class="you-tag">YOU</span>' : ''}
        </div>
      </td>
      <td class="mono">${formatTime(row.time)}</td>
      <td class="mono">${formatTime(row.bestLap)}</td>
      <td>${gapText}</td>
    `;
    standingsBody.appendChild(tr);
  }
}

function syncOverlays() {
  if (engine.state === lastUiState) return;
  lastUiState = engine.state;

  titleOverlay.classList.toggle('hidden', engine.state !== 'TITLE');
  pauseOverlay.classList.toggle('hidden', engine.state !== 'PAUSED');
  finishOverlay.classList.toggle('hidden', engine.state !== 'FINISHED');
  muteBtn.classList.toggle('hidden', engine.state === 'TITLE' || engine.state === 'FINISHED');

  if (engine.state === 'FINISHED') {
    populateStandings();
  }
}

function startRace() {
  sound.unlock();
  const seed = Math.floor(Date.now() % 100000) || 1;
  engine.initRace(selectedTrackId, selectedLiveryId, seed, 'COUNTDOWN');
  lastUiState = null;
  syncOverlays();
}

function togglePause() {
  if (engine.state === 'RACING' || engine.state === 'COUNTDOWN') {
    engine.prevState = engine.state;
    engine.state = 'PAUSED';
    sound.updateContinuous(0, false, 0, false, false);
    syncOverlays();
  } else if (engine.state === 'PAUSED') {
    engine.state = engine.prevState || 'RACING';
    syncOverlays();
  }
}

function toggleMute() {
  sound.unlock();
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? 'SFX OFF' : 'SFX ON';
}

function goToMenu() {
  engine.initRace(selectedTrackId, selectedLiveryId, 1, 'TITLE');
  sound.updateContinuous(0, false, 0, false, false);
  lastUiState = null;
  syncOverlays();
}

function nextTrack() {
  const idx = TRACK_CONFIGS.findIndex((t) => t.id === selectedTrackId);
  selectedTrackId = TRACK_CONFIGS[(idx + 1) % TRACK_CONFIGS.length].id;
  renderSelectors();
  startRace();
}

startBtn.addEventListener('click', startRace);
resumeBtn.addEventListener('click', togglePause);
restartBtn.addEventListener('click', startRace);
menuBtn.addEventListener('click', goToMenu);
replayBtn.addEventListener('click', startRace);
nextTrackBtn.addEventListener('click', nextTrack);
finishMenuBtn.addEventListener('click', goToMenu);
muteBtn.addEventListener('click', toggleMute);

renderSelectors();

// Handle deterministic `?shot=` showcase parameter or start live 60fps loop
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = parseInt(params.get('seed') || '1', 10) || 1;

if (shotParam && ['grid', 'drift', 'items', 'finish'].includes(shotParam)) {
  engine.setupShot(shotParam, seedParam);
  lastUiState = null;
  syncOverlays();
  // Hide mute button on static showcase screenshots for ultra-clean framing
  muteBtn.classList.add('hidden');
  renderer.render(engine);
  window.__SOLARIS_READY__ = true;
} else {
  syncOverlays();
  let lastTs = performance.now();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    accumulator += dt;

    while (accumulator >= FIXED_DT) {
      engine.step(FIXED_DT, buildInputSnapshot());
      accumulator -= FIXED_DT;
    }

    syncOverlays();
    renderer.render(engine);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
