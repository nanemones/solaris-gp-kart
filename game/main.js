// Solaris GP: Apex — Entry Bootstrap, Controls, Title Pickers & Showcase Mode Runner

import { PLAYER_LIVERIES } from './ai.js';
import { SoundEngine } from './audio.js';
import { HudController } from './hud.js';
import { RaceController } from './race.js';
import { TRACK_DEFS } from './tracks.js';
import { World3DRenderer } from './world3d.js';

const $ = (id) => document.getElementById(id);
const sound = new SoundEngine();
const race = new RaceController(sound);
const world = new World3DRenderer($('game-canvas'));
const hud = new HudController($('hud-canvas'));
const keys = {};
let queuedItem = false, queuedOd = false;

function renderPickers() {
  const tp = $('track-picker'), lp = $('livery-picker');
  tp.innerHTML = '';
  for (const def of TRACK_DEFS) {
    const b = document.createElement('button'); b.type = 'button';
    b.className = `track-card${race.trackId === def.id ? ' selected' : ''}`;
    b.innerHTML = `<div class="track-card-accent" style="background:linear-gradient(90deg,${def.accent},${def.secondary})"></div><div class="track-card-name">${def.name}</div><div class="track-card-sub">${def.subtitle}</div>`;
    b.onclick = () => { sound.unlock(); race.setupRace(def.id, { phase: 'title' }); renderPickers(); };
    tp.appendChild(b);
  }
  lp.innerHTML = '';
  PLAYER_LIVERIES.forEach((liv, idx) => {
    const b = document.createElement('button'); b.type = 'button';
    b.className = `livery-btn${race.liveryIndex === idx ? ' selected' : ''}`;
    b.innerHTML = `<span class="swatch" style="background:linear-gradient(135deg,${liv.primary},${liv.secondary})"></span><span>${liv.name}</span>`;
    b.onclick = () => { sound.unlock(); race.setLivery(idx); renderPickers(); };
    lp.appendChild(b);
  });
  $('mirror-btn').textContent = `MIRROR: ${race.mirror ? 'ON' : 'OFF'}`;
  $('mirror-btn').classList.toggle('active', race.mirror);
}

function startRace(trackId, keepCup = false) {
  sound.unlock(); hud.resetFinishModal();
  if (!keepCup && race.mode === 'cup') race.resetCup();
  race.setupRace(trackId, { phase: 'countdown', seed: Date.now() & 0xffff, keepCup });
  hud.syncOverlays(race);
}

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.onclick = () => {
    sound.unlock();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active'); race.setMode(btn.dataset.mode); race.setupRace(race.trackId, { phase: 'title' });
  };
});

$('mirror-btn').onclick = () => { sound.unlock(); race.setMirror(!race.mirror); renderPickers(); };
$('start-btn').onclick = () => startRace(race.trackId, false);
$('resume-btn').onclick = () => { if (race.phase === 'paused') { race.phase = 'racing'; hud.syncOverlays(race); } };
$('restart-btn').onclick = () => startRace(race.trackId, true);
$('menu-btn').onclick = $('finish-menu-btn').onclick = () => { race.setupRace(race.trackId, { phase: 'title' }); hud.syncOverlays(race); };
$('replay-btn').onclick = () => startRace(race.trackId, false);
$('next-track-btn').onclick = () => startRace((race.trackId + 1) % TRACK_DEFS.length, race.mode === 'cup');
$('hud-item-slot').onclick = () => { sound.unlock(); queuedItem = true; };
$('hud-od-slot').onclick = () => { sound.unlock(); queuedOd = true; };
$('mute-btn').onclick = () => { sound.unlock(); $('mute-btn').textContent = sound.toggleMute() ? 'MUTE' : 'SFX'; };

window.addEventListener('keydown', (e) => {
  const c = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
  sound.unlock();
  if (!keys[c]) {
    if ((c === 'KeyE' || c === 'KeyX' || c === 'Enter') && race.phase === 'racing') queuedItem = true;
    if ((c === 'KeyF' || c === 'KeyQ') && race.phase === 'racing') queuedOd = true;
    if (c === 'KeyP' || c === 'Escape') { if (race.phase === 'racing' || race.phase === 'paused') { race.phase = race.phase === 'racing' ? 'paused' : 'racing'; hud.syncOverlays(race); } }
    if (c === 'KeyR' && (race.phase === 'racing' || race.phase === 'paused')) startRace(race.trackId, true);
    if (c === 'KeyM') $('mute-btn').textContent = sound.toggleMute() ? 'MUTE' : 'SFX';
  }
  keys[c] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function readInput() {
  const i = { up: !!(keys.KeyW || keys.ArrowUp), down: !!(keys.KeyS || keys.ArrowDown), left: !!(keys.KeyA || keys.ArrowLeft), right: !!(keys.KeyD || keys.ArrowRight), drift: !!(keys.Space || keys.ShiftLeft || keys.ShiftRight), useItem: queuedItem, overdrive: queuedOd };
  queuedItem = queuedOd = false;
  return i;
}

const renderShowcase = () => { world.render(race, 0.0001); hud.drawVectorHud(race); };
function handleResize() {
  const st = $('stage'), w = Math.max(640, st.clientWidth || 1280), h = Math.max(360, st.clientHeight || 720);
  world.resize(w, h); hud.resize(w, h);
  if (race.isShowcase) renderShowcase();
}
window.addEventListener('resize', handleResize);
renderPickers();

const params = new URLSearchParams(window.location.search), shot = params.get('shot');
if (shot && ['grid', 'drift', 'items', 'finish'].includes(shot)) {
  try {
    race.applyShowcaseState(shot, parseInt(params.get('seed') || '1', 10) || 1);
    hud.syncOverlays(race); hud.syncHudDom(race); handleResize(); renderShowcase();
    let n = 18; const repaint = () => { renderShowcase(); if (--n > 0) requestAnimationFrame(repaint); };
    requestAnimationFrame(repaint);
  } catch (err) { console.error('SOLARIS_RENDER_ERR:', err?.stack || err); }
} else {
  handleResize(); hud.syncOverlays(race);
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    race.step(dt, readInput()); hud.syncOverlays(race); hud.syncHudDom(race);
    world.render(race, dt); hud.drawVectorHud(race);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
