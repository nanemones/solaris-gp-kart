// Solaris GP: Apex — Entry Bootstrap, Controls, Title Pickers & Showcase Mode Runner

import { PLAYER_LIVERIES } from './ai.js';
import { SoundEngine } from './audio.js';
import { HudController } from './hud.js';
import { RaceController } from './race.js';
import { TRACK_DEFS } from './tracks.js';
import { World3DRenderer } from './world3d.js';

const gameCanvas = document.getElementById('game-canvas');
const hudCanvas = document.getElementById('hud-canvas');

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
const hudItemSlot = document.getElementById('hud-item-slot');
const hudOdSlot = document.getElementById('hud-od-slot');

const sound = new SoundEngine();
const race = new RaceController(sound);
const world = new World3DRenderer(gameCanvas);
const hud = new HudController(hudCanvas);

const keys = {};
let queuedUseItem = false;
let queuedOverdrive = false;

function renderPickers() {
  trackPicker.innerHTML = '';
  for (const def of TRACK_DEFS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-card${race.trackId === def.id ? ' selected' : ''}`;
    btn.innerHTML = `
      <div class="track-card-accent" style="background:linear-gradient(90deg,${def.accent},${def.secondary})"></div>
      <div class="track-card-name">${def.name}</div>
      <div class="track-card-sub">${def.subtitle}</div>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      race.setupRace(def.id, { phase: 'title' });
      renderPickers();
    });
    trackPicker.appendChild(btn);
  }

  liveryPicker.innerHTML = '';
  PLAYER_LIVERIES.forEach((liv, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `livery-btn${race.liveryIndex === idx ? ' selected' : ''}`;
    btn.innerHTML = `
      <span class="swatch" style="background:linear-gradient(135deg,${liv.primary},${liv.secondary})"></span>
      <span>${liv.name}</span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      race.setLivery(idx);
      renderPickers();
    });
    liveryPicker.appendChild(btn);
  });

  mirrorBtn.textContent = `MIRROR: ${race.mirror ? 'ON' : 'OFF'}`;
  mirrorBtn.classList.toggle('active', race.mirror);
}

function startRace(trackId, keepCup = false) {
  sound.unlock();
  hud.resetFinishModal();
  if (!keepCup && race.mode === 'cup') race.resetCup();
  race.setupRace(trackId, { phase: 'countdown', seed: Date.now() & 0xffff, keepCup });
  hud.syncOverlays(race);
}

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    race.setMode(btn.dataset.mode);
    race.setupRace(race.trackId, { phase: 'title' });
  });
});

mirrorBtn.addEventListener('click', () => {
  sound.unlock();
  race.setMirror(!race.mirror);
  renderPickers();
});

startBtn.addEventListener('click', () => startRace(race.trackId, false));
resumeBtn.addEventListener('click', () => { if (race.phase === 'paused') { race.phase = 'racing'; hud.syncOverlays(race); } });
restartBtn.addEventListener('click', () => startRace(race.trackId, true));
menuBtn.addEventListener('click', () => { race.setupRace(race.trackId, { phase: 'title' }); hud.syncOverlays(race); });
replayBtn.addEventListener('click', () => startRace(race.trackId, false));
nextTrackBtn.addEventListener('click', () => startRace((race.trackId + 1) % TRACK_DEFS.length, race.mode === 'cup'));
finishMenuBtn.addEventListener('click', () => { race.setupRace(race.trackId, { phase: 'title' }); hud.syncOverlays(race); });
hudItemSlot.addEventListener('click', () => { sound.unlock(); queuedUseItem = true; });
hudOdSlot.addEventListener('click', () => { sound.unlock(); queuedOverdrive = true; });
muteBtn.addEventListener('click', () => { sound.unlock(); muteBtn.textContent = sound.toggleMute() ? 'MUTE' : 'SFX'; });

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
  sound.unlock();
  if (!keys[code]) {
    if ((code === 'KeyE' || code === 'KeyX' || code === 'Enter') && race.phase === 'racing') queuedUseItem = true;
    if ((code === 'KeyF' || code === 'KeyQ') && race.phase === 'racing') queuedOverdrive = true;
    if (code === 'KeyP' || code === 'Escape') {
      if (race.phase === 'racing') { race.phase = 'paused'; hud.syncOverlays(race); }
      else if (race.phase === 'paused') { race.phase = 'racing'; hud.syncOverlays(race); }
    }
    if (code === 'KeyR' && (race.phase === 'racing' || race.phase === 'paused')) startRace(race.trackId, true);
    if (code === 'KeyM') muteBtn.textContent = sound.toggleMute() ? 'MUTE' : 'SFX';
  }
  keys[code] = true;
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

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

function renderShowcaseFrame() {
  world.render(race, 0.0001);
  hud.drawVectorHud(race);
}

function handleResize() {
  const stage = document.getElementById('stage');
  const w = Math.max(640, stage.clientWidth || 1280);
  const h = Math.max(360, stage.clientHeight || 720);
  world.resize(w, h);
  hud.resize(w, h);
  if (race.isShowcase) renderShowcaseFrame();
}

window.addEventListener('resize', handleResize);
renderPickers();

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = parseInt(params.get('seed') || '1', 10) || 1;

if (shotParam && ['grid', 'drift', 'items', 'finish'].includes(shotParam)) {
  try {
    race.applyShowcaseState(shotParam, seedParam);
    hud.syncOverlays(race);
    hud.syncHudDom(race);
    handleResize();
    renderShowcaseFrame();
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
  hud.syncOverlays(race);
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    race.step(dt, readInput());
    hud.syncOverlays(race);
    hud.syncHudDom(race);
    world.render(race, dt);
    hud.drawVectorHud(race);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
