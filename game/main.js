// Solaris GP: Overdrive — Main Controller, Input Handling, 2D Vector HUD & Showcase Bootstrap

import { SoundEngine } from './audio.js';
import {
  formatTime,
  ITEMS,
  ordinal,
  PLAYER_LIVERIES,
  RaceEngine,
  TOTAL_LAPS,
} from './engine.js';
import { Renderer3D } from './renderer3d.js';
import { TRACK_DEFS, trackToWorld } from './tracks.js';

const gameCanvas = document.getElementById('game-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const hudCtx = hudCanvas.getContext('2d');

const raceHud = document.getElementById('race-hud');
const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const finishOverlay = document.getElementById('finish-overlay');

const hudPos = document.getElementById('hud-pos');
const hudTotal = document.getElementById('hud-total');
const hudLap = document.getElementById('hud-lap');
const hudCircuit = document.getElementById('hud-circuit');
const hudTimer = document.getElementById('hud-timer');
const hudItemSlot = document.getElementById('hud-item-slot');
const hudItemName = document.getElementById('hud-item-name');
const hudOdSlot = document.getElementById('hud-od-slot');
const hudOdPct = document.getElementById('hud-od-pct');
const hudOdFill = document.getElementById('hud-od-fill');
const hudBanner = document.getElementById('hud-banner');
const hudBannerMain = document.getElementById('hud-banner-main');
const hudBannerSub = document.getElementById('hud-banner-sub');

const trackPicker = document.getElementById('track-picker');
const liveryPicker = document.getElementById('livery-picker');
const mirrorBtn = document.getElementById('mirror-btn');
const muteBtn = document.getElementById('mute-btn');
const startBtn = document.getElementById('start-btn');
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');
const replayBtn = document.getElementById('replay-btn');
const nextTrackBtn = document.getElementById('next-track-btn');
const finishMenuBtn = document.getElementById('finish-menu-btn');

const finishBadge = document.getElementById('finish-badge');
const finishHeadline = document.getElementById('finish-headline');
const finishCircuit = document.getElementById('finish-circuit');
const standingsBody = document.getElementById('standings-body');

const sound = new SoundEngine();
const engine = new RaceEngine(sound);
const renderer = new Renderer3D(gameCanvas);

const keys = {};
let queuedUseItem = false;
let queuedOverdrive = false;
let finishRendered = false;

// === UI PICKER POPULATION ===
function renderPickers() {
  trackPicker.innerHTML = '';
  for (const def of TRACK_DEFS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-card${engine.trackId === def.id ? ' selected' : ''}`;
    btn.innerHTML = `
      <div class="track-card-accent" style="background:linear-gradient(90deg,${def.accent},${def.secondary})"></div>
      <div class="track-card-name">${def.name}</div>
      <div class="track-card-sub">${def.subtitle}</div>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      engine.setupRace(def.id, { phase: 'title' });
      renderPickers();
    });
    trackPicker.appendChild(btn);
  }

  liveryPicker.innerHTML = '';
  PLAYER_LIVERIES.forEach((liv, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `livery-btn${engine.liveryIndex === idx ? ' selected' : ''}`;
    btn.innerHTML = `
      <span class="swatch" style="background:linear-gradient(135deg,${liv.primary},${liv.secondary})"></span>
      <span>${liv.name}</span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      engine.setLivery(idx);
      renderPickers();
    });
    liveryPicker.appendChild(btn);
  });

  mirrorBtn.textContent = `MIRROR: ${engine.mirror ? 'ON' : 'OFF'}`;
  mirrorBtn.classList.toggle('active', engine.mirror);
}

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    engine.setMode(btn.dataset.mode);
    engine.setupRace(engine.trackId, { phase: 'title' });
  });
});

mirrorBtn.addEventListener('click', () => {
  sound.unlock();
  engine.setMirror(!engine.mirror);
  renderPickers();
});

function startRace(trackId, keepCup = false) {
  sound.unlock();
  finishRendered = false;
  if (!keepCup && engine.mode === 'cup') {
    engine.resetCup();
  }
  engine.setupRace(trackId, { phase: 'countdown', seed: Date.now() & 0xffff, keepCup });
  syncOverlays();
}

startBtn.addEventListener('click', () => startRace(engine.trackId, false));

resumeBtn.addEventListener('click', () => {
  if (engine.phase === 'paused') {
    engine.phase = 'racing';
    syncOverlays();
  }
});

restartBtn.addEventListener('click', () => startRace(engine.trackId, true));

menuBtn.addEventListener('click', () => {
  engine.setupRace(engine.trackId, { phase: 'title' });
  syncOverlays();
});

replayBtn.addEventListener('click', () => startRace(engine.trackId, false));

nextTrackBtn.addEventListener('click', () => {
  const nextId = (engine.trackId + 1) % TRACK_DEFS.length;
  startRace(nextId, engine.mode === 'cup');
});

finishMenuBtn.addEventListener('click', () => {
  engine.setupRace(engine.trackId, { phase: 'title' });
  syncOverlays();
});

hudItemSlot.addEventListener('click', () => {
  sound.unlock();
  queuedUseItem = true;
});

hudOdSlot.addEventListener('click', () => {
  sound.unlock();
  queuedOverdrive = true;
});

muteBtn.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? 'MUTE' : 'SFX';
});

// === KEYBOARD CONTROLS ===
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  sound.unlock();

  if (!keys[code]) {
    if (code === 'KeyE' || code === 'KeyX' || code === 'Enter') {
      if (engine.phase === 'racing') queuedUseItem = true;
    }
    if (code === 'KeyF' || code === 'KeyQ') {
      if (engine.phase === 'racing') queuedOverdrive = true;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (engine.phase === 'racing') {
        engine.phase = 'paused';
        syncOverlays();
      } else if (engine.phase === 'paused') {
        engine.phase = 'racing';
        syncOverlays();
      }
    }
    if (code === 'KeyR' && (engine.phase === 'racing' || engine.phase === 'paused')) {
      startRace(engine.trackId, true);
    }
    if (code === 'KeyM') {
      const muted = sound.toggleMute();
      muteBtn.textContent = muted ? 'MUTE' : 'SFX';
    }
  }
  keys[code] = true;
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function readInput() {
  const input = {
    up: !!(keys['KeyW'] || keys['ArrowUp']),
    down: !!(keys['KeyS'] || keys['ArrowDown']),
    left: !!(keys['KeyA'] || keys['ArrowLeft']),
    right: !!(keys['KeyD'] || keys['ArrowRight']),
    drift: !!(keys['Space'] || keys['ShiftLeft'] || keys['ShiftRight']),
    useItem: queuedUseItem,
    overdrive: queuedOverdrive,
  };
  queuedUseItem = false;
  queuedOverdrive = false;
  return input;
}

// === OVERLAYS & PODIUM MODAL ===
function populateFinishModal() {
  const standings = engine.getStandings();
  const player = engine.player;
  const winnerTime = standings[0]?.finishTime || engine.raceTime;

  const badgeText = player.position === 1
    ? (engine.mode === 'cup' ? 'GRAND PRIX CHAMPION' : 'CIRCUIT WINNER')
    : (player.position <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE');
  finishBadge.textContent = badgeText;
  finishHeadline.textContent = `${ordinal(player.position)} PLACE!`;
  finishCircuit.textContent = `${engine.track.def.name.toUpperCase()} • ${TOTAL_LAPS} LAPS COMPLETE`;

  standingsBody.innerHTML = '';
  for (const k of standings) {
    const gap = k.position === 1 ? 'LEADER' : `+${(k.finishTime - winnerTime).toFixed(2)}s`;
    const pts = engine.cupStandings[k.name] ?? '-';
    const tr = document.createElement('tr');
    if (k.isPlayer) tr.className = 'player-row';
    tr.innerHTML = `
      <td>${ordinal(k.position)}</td>
      <td><span class="driver-cell"><span class="driver-dot" style="background:${k.primary}"></span>${k.name}${k.isPlayer ? ' ★' : ''}</span></td>
      <td>${formatTime(k.finishTime)}</td>
      <td>${formatTime(k.bestLap)}</td>
      <td>${gap}</td>
      <td>${engine.mode === 'cup' ? `${pts} PTS` : '—'}</td>
    `;
    standingsBody.appendChild(tr);
  }
}

function syncOverlays() {
  titleOverlay.classList.toggle('hidden', engine.phase !== 'title');
  pauseOverlay.classList.toggle('hidden', engine.phase !== 'paused');
  finishOverlay.classList.toggle('hidden', engine.phase !== 'finished');
  raceHud.classList.toggle('hidden', engine.phase === 'title');

  if (engine.phase === 'finished' && !finishRendered) {
    populateFinishModal();
    finishRendered = true;
  }
}

function syncHudDom() {
  if (engine.phase === 'title') return;
  const p = engine.player;

  hudPos.textContent = ordinal(p.position);
  hudTotal.textContent = `/ ${engine.karts.length}`;
  hudLap.textContent = `LAP ${Math.min(TOTAL_LAPS, p.lap)} / ${TOTAL_LAPS}`;
  hudCircuit.textContent = engine.track.def.name + (engine.mirror ? ' (MIRROR)' : '');
  hudTimer.textContent = formatTime(engine.raceTime);

  if (p.heldItem && ITEMS[p.heldItem]) {
    const info = ITEMS[p.heldItem];
    hudItemName.textContent = info.name;
    hudItemName.style.color = info.color;
    hudItemName.classList.remove('empty');
    hudItemSlot.classList.add('has-item');
  } else {
    hudItemName.textContent = 'NONE';
    hudItemName.style.color = '';
    hudItemName.classList.add('empty');
    hudItemSlot.classList.remove('has-item');
  }

  const odPct = Math.round(p.overdrive);
  hudOdPct.textContent = p.overdriveTimer > 0 ? 'ACTIVE!' : `${odPct}%`;
  hudOdFill.style.width = `${Math.max(0, Math.min(100, p.overdrive))}%`;
  hudOdSlot.classList.toggle('ready', p.overdrive >= 100 && p.overdriveTimer <= 0);
  hudOdSlot.classList.toggle('active', p.overdriveTimer > 0);

  if (engine.banner.timer > 0 && engine.phase !== 'finished') {
    hudBanner.classList.remove('hidden');
    hudBannerMain.textContent = engine.banner.text;
    hudBannerMain.style.color = engine.banner.color;
    hudBannerSub.textContent = engine.banner.sub;
  } else {
    hudBanner.classList.add('hidden');
  }
}

// === 2D VECTOR HUD OVERLAY (Speedometer, 3-Tier Drift Gauge, 8-Dot Minimap & Overdrive Speed Lines) ===
function drawHudCanvas() {
  const w = hudCanvas.width;
  const h = hudCanvas.height;
  hudCtx.clearRect(0, 0, w, h);

  if (engine.phase === 'title') return;
  const p = engine.player;

  // 1. Subtle Radial Speed Lines around screen perimeter when Boosting / Overdrive!
  if ((p.overdriveTimer > 0 || p.boostTimer > 0) && engine.phase !== 'finished') {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const lineCount = p.overdriveTimer > 0 ? 34 : 20;
    const color = p.overdriveTimer > 0 ? 'rgba(255, 210, 76, 0.34)' : 'rgba(0, 242, 255, 0.24)';
    hudCtx.save();
    hudCtx.strokeStyle = color;
    hudCtx.lineWidth = p.overdriveTimer > 0 ? 2.4 : 1.6;
    for (let i = 0; i < lineCount; i++) {
      const a = (i / lineCount) * Math.PI * 2 + engine.elapsedAnim * 0.45;
      const r0 = 360 + (i % 3) * 45;
      const r1 = 760;
      hudCtx.beginPath();
      hudCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      hudCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      hudCtx.stroke();
    }
    hudCtx.restore();
  }

  // Hide bottom gauges cleanly while Finish Podium modal is displayed
  if (engine.phase === 'finished') return;

  // 2. Bottom-Left: Crisp 2D Track Minimap with 8 Colored Racer Dots
  const mapX = 24;
  const mapY = h - 166;
  const mapW = 148;
  const mapH = 144;

  hudCtx.save();
  hudCtx.fillStyle = 'rgba(9, 15, 32, 0.72)';
  hudCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  hudCtx.lineWidth = 1.5;
  roundRect(hudCtx, mapX, mapY, mapW, mapH, 14);
  hudCtx.fill();
  hudCtx.stroke();

  const b = engine.track.bounds;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const pad = 20;
  const scale = Math.min((mapW - pad * 2) / spanX, (mapH - pad * 2) / spanZ);
  const offX = mapX + mapW * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
  const offY = mapY + mapH * 0.5 - ((b.minZ + b.maxZ) * 0.5) * scale;

  // Track outline
  hudCtx.beginPath();
  const samples = engine.track.samples;
  for (let i = 0; i < samples.length; i += 4) {
    const px = samples[i].pos.x * scale + offX;
    const py = samples[i].pos.z * scale + offY;
    if (i === 0) hudCtx.moveTo(px, py);
    else hudCtx.lineTo(px, py);
  }
  hudCtx.closePath();
  hudCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  hudCtx.lineWidth = 7;
  hudCtx.stroke();
  hudCtx.strokeStyle = engine.track.def.accent;
  hudCtx.lineWidth = 2.6;
  hudCtx.stroke();

  // Start line tick
  const s0 = samples[0].pos;
  hudCtx.fillStyle = '#ffffff';
  hudCtx.fillRect(s0.x * scale + offX - 4, s0.z * scale + offY - 2, 8, 4);

  // 8 Racer dots (draw AI first, player on top with white halo)
  for (let i = engine.karts.length - 1; i >= 0; i--) {
    const k = engine.karts[i];
    const wp = trackToWorld(engine.track, k.s, k.d, 0).worldPos;
    const dx = wp.x * scale + offX;
    const dy = wp.z * scale + offY;
    hudCtx.beginPath();
    hudCtx.arc(dx, dy, k.isPlayer ? 5.2 : 3.6, 0, Math.PI * 2);
    hudCtx.fillStyle = k.primary;
    hudCtx.fill();
    hudCtx.lineWidth = k.isPlayer ? 2.2 : 1;
    hudCtx.strokeStyle = k.isPlayer ? '#ffffff' : '#090f20';
    hudCtx.stroke();
  }
  hudCtx.restore();

  // 3. Bottom-Right: Curved Digital Speedometer + 3-Tier Drift Gauge
  const gaugeCx = w - 102;
  const gaugeCy = h - 88;
  const radius = 64;
  const kmh = Math.round(Math.max(0, p.speed) * 2.45);
  const speedFrac = Math.min(1, kmh / 285);

  hudCtx.save();
  // Backing disc
  hudCtx.beginPath();
  hudCtx.arc(gaugeCx, gaugeCy, radius + 12, 0, Math.PI * 2);
  hudCtx.fillStyle = 'rgba(9, 15, 32, 0.74)';
  hudCtx.fill();
  hudCtx.lineWidth = 1.5;
  hudCtx.strokeStyle = p.overdriveTimer > 0 ? 'rgba(255, 210, 76, 0.75)' : 'rgba(255, 255, 255, 0.16)';
  hudCtx.stroke();

  // Speed arc background
  const startA = Math.PI * 0.78;
  const endA = Math.PI * 2.22;
  hudCtx.beginPath();
  hudCtx.arc(gaugeCx, gaugeCy, radius - 2, startA, endA);
  hudCtx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  hudCtx.lineWidth = 10;
  hudCtx.lineCap = 'round';
  hudCtx.stroke();

  // Active speed arc
  const activeEnd = startA + (endA - startA) * speedFrac;
  const grad = hudCtx.createLinearGradient(gaugeCx - radius, gaugeCy, gaugeCx + radius, gaugeCy);
  grad.addColorStop(0, '#00f2ff');
  grad.addColorStop(0.58, '#ffd24c');
  grad.addColorStop(1, '#ff3dc8');
  hudCtx.beginPath();
  hudCtx.arc(gaugeCx, gaugeCy, radius - 2, startA, activeEnd);
  hudCtx.strokeStyle = grad;
  hudCtx.lineWidth = 10;
  hudCtx.lineCap = 'round';
  hudCtx.stroke();

  // Numeric KM/H readout
  hudCtx.fillStyle = '#ffffff';
  hudCtx.font = '900 34px "Impact", "Arial Black", sans-serif';
  hudCtx.textAlign = 'center';
  hudCtx.textBaseline = 'middle';
  hudCtx.fillText(String(kmh), gaugeCx, gaugeCy - 4);

  hudCtx.fillStyle = '#9db2ce';
  hudCtx.font = '800 11px "Trebuchet MS", sans-serif';
  hudCtx.fillText(p.overdriveTimer > 0 ? 'OVERDRIVE' : 'KM/H', gaugeCx, gaugeCy + 22);

  // 3-Tier Drift Mini-Turbo Charge Pill beside speedometer
  const barW = 114;
  const barH = 12;
  const barX = gaugeCx - barW * 0.5;
  const barY = gaugeCy + 42;
  roundRect(hudCtx, barX, barY, barW, barH, 6);
  hudCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  hudCtx.fill();

  const driftFill = p.isDrifting ? Math.min(1, p.driftCharge / 2.25) : 0;
  if (driftFill > 0) {
    const tierCol = p.driftTier >= 3 ? '#ff3dc8' : (p.driftTier === 2 ? '#ffd24c' : '#00f2ff');
    roundRect(hudCtx, barX, barY, Math.max(8, barW * driftFill), barH, 6);
    hudCtx.fillStyle = tierCol;
    hudCtx.fill();
  }
  hudCtx.fillStyle = p.driftTier >= 3 ? '#ff85df' : '#cbd5e1';
  hudCtx.font = '900 9px "Trebuchet MS", sans-serif';
  hudCtx.fillText(p.isDrifting ? `DRIFT TIER ${p.driftTier}` : 'DRIFT TURBO', gaugeCx, barY + 22);
  hudCtx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// === RESPONSIVE RESIZE ===
function renderShowcaseFrame() {
  renderer.render(engine, 0.0001);
  drawHudCanvas();
}

function handleResize() {
  const stage = document.getElementById('stage');
  const w = Math.max(640, stage.clientWidth || 1280);
  const h = Math.max(360, stage.clientHeight || 720);
  renderer.resize(w, h);
  hudCanvas.width = w;
  hudCanvas.height = h;
  if (engine.isShowcase) {
    renderShowcaseFrame();
  }
}

window.addEventListener('resize', handleResize);
renderPickers();

// === SHOWCASE QUERY PARAMETER HANDLER (?shot=grid|drift|items|finish&seed=1) ===
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = parseInt(params.get('seed') || '1', 10) || 1;

if (shotParam && ['grid', 'drift', 'items', 'finish'].includes(shotParam)) {
  try {
    engine.applyShowcaseState(shotParam, seedParam);
    syncOverlays();
    syncHudDom();
    handleResize();
    renderShowcaseFrame();
    // Keep painting deterministic showcase frame so any viewport resize or compositor flush stays crisp
    let framesLeft = 18;
    const repaint = () => {
      renderShowcaseFrame();
      if (--framesLeft > 0) requestAnimationFrame(repaint);
    };
    requestAnimationFrame(repaint);
  } catch (err) {
    console.error('SOLARIS_RENDER_ERR:', err && err.stack ? err.stack : err);
  }
} else {
  handleResize();
  syncOverlays();
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const input = readInput();
    engine.step(dt, input);
    syncOverlays();
    syncHudDom();
    renderer.render(engine, dt);
    drawHudCanvas();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
