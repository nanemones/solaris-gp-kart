// Solaris GP: Apex — Broadcast HUD, Incoming Threat Telegraph, Vector Speedometer & Shortcut Minimap

import { ITEMS } from './items.js';
import { formatTime, ordinal, TOTAL_LAPS } from './race.js';
import { getCurrentCornerName, trackToWorld } from './tracks.js';

const $ = (id) => document.getElementById(id);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

export class HudController {
  constructor(hudCanvas) {
    this.canvas = hudCanvas;
    this.ctx = hudCanvas.getContext('2d');
    this.finishRendered = false;
    this.el = {
      raceHud: $('race-hud'), title: $('title-overlay'), pause: $('pause-overlay'), finish: $('finish-overlay'),
      pos: $('hud-pos'), total: $('hud-total'), lap: $('hud-lap'), circuit: $('hud-circuit'), corner: $('hud-corner'),
      timer: $('hud-timer'), itemSlot: $('hud-item-slot'), itemName: $('hud-item-name'),
      odSlot: $('hud-od-slot'), odPct: $('hud-od-pct'), odFill: $('hud-od-fill'), threat: $('hud-threat'),
      banner: $('hud-banner'), bMain: $('hud-banner-main'), bSub: $('hud-banner-sub'),
      fBadge: $('finish-badge'), fHead: $('finish-headline'), fCirc: $('finish-circuit'), tbody: $('standings-body'),
    };
  }

  resetFinishModal() { this.finishRendered = false; }
  resize(w, h) { this.canvas.width = w; this.canvas.height = h; }

  populateFinishModal(race) {
    const standings = race.getStandings(), p = race.player, winT = standings[0]?.finishTime || race.raceTime;
    this.el.fBadge.textContent = p.position === 1 ? (race.mode === 'cup' ? 'GRAND PRIX CHAMPION' : 'CIRCUIT WINNER') : (p.position <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE');
    this.el.fHead.textContent = `${ordinal(p.position)} PLACE!`;
    this.el.fCirc.textContent = `${race.track.def.name.toUpperCase()} • ${TOTAL_LAPS} LAPS COMPLETE`;
    this.el.tbody.innerHTML = standings.map((k) => {
      const gap = k.position === 1 ? 'LEADER' : `+${(k.finishTime - winT).toFixed(2)}s`;
      const pts = race.mode === 'cup' ? `${race.cupStandings[k.name] ?? '-'} PTS` : '—';
      return `<tr class="${k.isPlayer ? 'player-row' : ''}"><td>${ordinal(k.position)}</td><td><span class="driver-cell"><span class="driver-dot" style="background:${k.primary}"></span>${k.name}${k.isPlayer ? ' ★' : ''}</span></td><td>${formatTime(k.finishTime)}</td><td>${formatTime(k.bestLap)}</td><td>${gap}</td><td>${pts}</td></tr>`;
    }).join('');
  }

  syncOverlays(race) {
    this.el.title.classList.toggle('hidden', race.phase !== 'title');
    this.el.pause.classList.toggle('hidden', race.phase !== 'paused');
    this.el.finish.classList.toggle('hidden', race.phase !== 'finished');
    this.el.raceHud.classList.toggle('hidden', race.phase === 'title');
    if (race.phase === 'finished' && !this.finishRendered) { this.populateFinishModal(race); this.finishRendered = true; }
  }

  syncHudDom(race) {
    if (race.phase === 'title') return;
    const p = race.player, e = this.el;
    e.pos.textContent = ordinal(p.position);
    e.total.textContent = `/ ${race.karts.length}`;
    e.lap.textContent = `LAP ${Math.min(TOTAL_LAPS, p.lap)} / ${TOTAL_LAPS}`;
    e.circuit.textContent = race.track.def.name + (race.mirror ? ' (MIRROR)' : '');
    if (e.corner) e.corner.textContent = getCurrentCornerName(race.track, p.s).toUpperCase();
    e.timer.textContent = formatTime(race.raceTime);

    if (p.heldItem && ITEMS[p.heldItem]) {
      const info = ITEMS[p.heldItem];
      e.itemName.textContent = p.itemCharges > 1 ? `${info.name} ×${p.itemCharges}` : info.name;
      e.itemName.style.color = info.color; e.itemName.classList.remove('empty'); e.itemSlot.classList.add('has-item');
    } else {
      e.itemName.textContent = 'NONE'; e.itemName.style.color = ''; e.itemName.classList.add('empty'); e.itemSlot.classList.remove('has-item');
    }

    e.odPct.textContent = p.overdriveTimer > 0 ? 'ACTIVE!' : `${Math.round(p.overdrive)}%`;
    e.odFill.style.width = `${Math.max(0, Math.min(100, p.overdrive))}%`;
    e.odSlot.classList.toggle('ready', p.overdrive >= 100 && p.overdriveTimer <= 0);
    e.odSlot.classList.toggle('active', p.overdriveTimer > 0);

    if (race.incomingThreat && race.phase === 'racing') {
      e.threat.classList.remove('hidden');
      e.threat.textContent = `${race.incomingThreat.label} • ${race.incomingThreat.dist}M`;
      e.threat.style.borderColor = e.threat.style.color = race.incomingThreat.color;
    } else e.threat.classList.add('hidden');

    if (race.banner.timer > 0 && race.phase !== 'finished') {
      e.banner.classList.remove('hidden'); e.bMain.textContent = race.banner.text;
      e.bMain.style.color = race.banner.color; e.bSub.textContent = race.banner.sub;
    } else e.banner.classList.add('hidden');
  }

  drawVectorHud(race) {
    const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (race.phase === 'title') return;
    const p = race.player;

    // Radial boost speed lines
    if ((p.overdriveTimer > 0 || p.boostTimer > 0) && race.phase !== 'finished') {
      const cnt = p.overdriveTimer > 0 ? 34 : 22;
      ctx.save(); ctx.strokeStyle = p.overdriveTimer > 0 ? 'rgba(255,210,76,0.34)' : 'rgba(0,242,255,0.25)'; ctx.lineWidth = p.overdriveTimer > 0 ? 2.4 : 1.7;
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + race.elapsedAnim * 0.45, r0 = 370 + (i % 3) * 48;
        ctx.beginPath(); ctx.moveTo(w * 0.5 + Math.cos(a) * r0, h * 0.52 + Math.sin(a) * r0); ctx.lineTo(w * 0.5 + Math.cos(a) * 760, h * 0.52 + Math.sin(a) * 760); ctx.stroke();
      }
      ctx.restore();
    }
    if (race.phase === 'finished') return;

    // Bottom-Left Minimap (Main Circuit + Dashed Gold Shortcut Paths + 8 Color Dots)
    const mX = 24, mY = h - 174, mW = 152, mH = 150, b = race.track.bounds;
    const sc = Math.min((mW - 44) / Math.max(1, b.maxX - b.minX), (mH - 44) / Math.max(1, b.maxZ - b.minZ));
    const oX = mX + mW * 0.5 - ((b.minX + b.maxX) * 0.5) * sc, oY = mY + mH * 0.5 - ((b.minZ + b.maxZ) * 0.5) * sc;
    ctx.save();
    ctx.fillStyle = 'rgba(9,15,32,0.76)'; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
    roundRect(ctx, mX, mY, mW, mH, 14); ctx.fill(); ctx.stroke();

    const samples = race.track.samples;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 4) { const px = samples[i].pos.x * sc + oX, py = samples[i].pos.z * sc + oY; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = race.track.def.accent; ctx.lineWidth = 2.6; ctx.stroke();

    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffd24c'; ctx.lineWidth = 2.6;
    for (const s of race.track.shortcuts) {
      ctx.beginPath(); s.pathPoints.forEach((pt, i) => (i ? ctx.lineTo(pt.x * sc + oX, pt.z * sc + oY) : ctx.moveTo(pt.x * sc + oX, pt.z * sc + oY))); ctx.stroke();
    }
    ctx.restore();

    const s0 = samples[0].pos; ctx.fillStyle = '#fff'; ctx.fillRect(s0.x * sc + oX - 4, s0.z * sc + oY - 2, 8, 4);
    for (let i = race.karts.length - 1; i >= 0; i--) {
      const k = race.karts[i], wp = trackToWorld(race.track, k.s, k.d, 0).worldPos;
      ctx.beginPath(); ctx.arc(wp.x * sc + oX, wp.z * sc + oY, k.isPlayer ? 5.4 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = k.primary; ctx.fill(); ctx.lineWidth = k.isPlayer ? 2.2 : 1; ctx.strokeStyle = k.isPlayer ? '#fff' : '#090f20'; ctx.stroke();
    }
    ctx.fillStyle = '#ffd24c'; ctx.font = '900 8.5px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('--- GOLD: SHORTCUTS', mX + mW * 0.5, mY + mH - 6);
    ctx.restore();

    // Bottom-Right Speedometer + 3-Tier Drift Gauge
    const gx = w - 102, gy = h - 90, rad = 64, kmh = Math.round(Math.max(0, p.speed) * 2.45), frac = Math.min(1, kmh / 295);
    ctx.save();
    ctx.beginPath(); ctx.arc(gx, gy, rad + 12, 0, Math.PI * 2); ctx.fillStyle = 'rgba(9,15,32,0.76)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = p.boostTimer > 0 || p.overdriveTimer > 0 ? 'rgba(255,210,76,0.78)' : 'rgba(255,255,255,0.18)'; ctx.stroke();
    const sA = Math.PI * 0.78, eA = Math.PI * 2.22;
    ctx.beginPath(); ctx.arc(gx, gy, rad - 2, sA, eA); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.stroke();
    const gr = ctx.createLinearGradient(gx - rad, gy, gx + rad, gy); gr.addColorStop(0, '#00f2ff'); gr.addColorStop(0.58, '#ffd24c'); gr.addColorStop(1, '#ff3dc8');
    ctx.beginPath(); ctx.arc(gx, gy, rad - 2, sA, sA + (eA - sA) * frac); ctx.strokeStyle = gr; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 34px "Impact","Arial Black",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(kmh), gx, gy - 4);
    ctx.fillStyle = p.boostTimer > 0 ? '#ffd24c' : '#9db2ce'; ctx.font = '900 11px "Trebuchet MS",sans-serif';
    ctx.fillText(p.overdriveTimer > 0 ? 'OVERDRIVE' : (p.boostTimer > 0 ? 'BOOSTING' : 'KM/H'), gx, gy + 22);

    const bW = 114, bX = gx - 57, bY = gy + 42;
    roundRect(ctx, bX, bY, bW, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    const df = p.isDrifting ? Math.min(1, p.driftCharge / 2.15) : 0;
    if (df > 0) { roundRect(ctx, bX, bY, Math.max(8, bW * df), 12, 6); ctx.fillStyle = p.driftTier >= 3 ? '#ff3dc8' : (p.driftTier === 2 ? '#ffd24c' : '#00f2ff'); ctx.fill(); }
    ctx.fillStyle = p.driftTier >= 3 ? '#ff85df' : '#cbd5e1'; ctx.font = '900 9px "Trebuchet MS",sans-serif';
    ctx.fillText(p.isDrifting ? `DRIFT TIER ${p.driftTier}` : 'DRIFT TURBO', gx, bY + 22);
    ctx.restore();
  }
}
