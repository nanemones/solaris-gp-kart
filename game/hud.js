// Solaris GP: Apex — Broadcast HUD, Incoming Threat Telegraph, Vector Speedometer & Shortcut Minimap

import { ITEMS } from './items.js';
import { formatTime, ordinal, TOTAL_LAPS } from './race.js';
import { trackToWorld } from './tracks.js';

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

export class HudController {
  constructor(hudCanvas) {
    this.canvas = hudCanvas;
    this.ctx = hudCanvas.getContext('2d');
    this.finishRendered = false;

    this.raceHud = document.getElementById('race-hud');
    this.titleOverlay = document.getElementById('title-overlay');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.finishOverlay = document.getElementById('finish-overlay');

    this.hudPos = document.getElementById('hud-pos');
    this.hudTotal = document.getElementById('hud-total');
    this.hudLap = document.getElementById('hud-lap');
    this.hudCircuit = document.getElementById('hud-circuit');
    this.hudTimer = document.getElementById('hud-timer');
    this.hudItemSlot = document.getElementById('hud-item-slot');
    this.hudItemName = document.getElementById('hud-item-name');
    this.hudOdSlot = document.getElementById('hud-od-slot');
    this.hudOdPct = document.getElementById('hud-od-pct');
    this.hudOdFill = document.getElementById('hud-od-fill');
    this.hudThreat = document.getElementById('hud-threat');
    this.hudBanner = document.getElementById('hud-banner');
    this.hudBannerMain = document.getElementById('hud-banner-main');
    this.hudBannerSub = document.getElementById('hud-banner-sub');

    this.finishBadge = document.getElementById('finish-badge');
    this.finishHeadline = document.getElementById('finish-headline');
    this.finishCircuit = document.getElementById('finish-circuit');
    this.standingsBody = document.getElementById('standings-body');
  }

  resetFinishModal() {
    this.finishRendered = false;
  }

  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
  }

  populateFinishModal(race) {
    const standings = race.getStandings();
    const player = race.player;
    const winnerTime = standings[0]?.finishTime || race.raceTime;

    this.finishBadge.textContent = player.position === 1
      ? (race.mode === 'cup' ? 'GRAND PRIX CHAMPION' : 'CIRCUIT WINNER')
      : (player.position <= 3 ? 'PODIUM FINISH' : 'RACE COMPLETE');
    this.finishHeadline.textContent = `${ordinal(player.position)} PLACE!`;
    this.finishCircuit.textContent = `${race.track.def.name.toUpperCase()} • ${TOTAL_LAPS} LAPS COMPLETE`;

    this.standingsBody.innerHTML = '';
    for (const k of standings) {
      const gap = k.position === 1 ? 'LEADER' : `+${(k.finishTime - winnerTime).toFixed(2)}s`;
      const pts = race.cupStandings[k.name] ?? '-';
      const tr = document.createElement('tr');
      if (k.isPlayer) tr.className = 'player-row';
      tr.innerHTML = `
        <td>${ordinal(k.position)}</td>
        <td><span class="driver-cell"><span class="driver-dot" style="background:${k.primary}"></span>${k.name}${k.isPlayer ? ' ★' : ''}</span></td>
        <td>${formatTime(k.finishTime)}</td>
        <td>${formatTime(k.bestLap)}</td>
        <td>${gap}</td>
        <td>${race.mode === 'cup' ? `${pts} PTS` : '—'}</td>
      `;
      this.standingsBody.appendChild(tr);
    }
  }

  syncOverlays(race) {
    this.titleOverlay.classList.toggle('hidden', race.phase !== 'title');
    this.pauseOverlay.classList.toggle('hidden', race.phase !== 'paused');
    this.finishOverlay.classList.toggle('hidden', race.phase !== 'finished');
    this.raceHud.classList.toggle('hidden', race.phase === 'title');

    if (race.phase === 'finished' && !this.finishRendered) {
      this.populateFinishModal(race);
      this.finishRendered = true;
    }
  }

  syncHudDom(race) {
    if (race.phase === 'title') return;
    const p = race.player;

    this.hudPos.textContent = ordinal(p.position);
    this.hudTotal.textContent = `/ ${race.karts.length}`;
    this.hudLap.textContent = `LAP ${Math.min(TOTAL_LAPS, p.lap)} / ${TOTAL_LAPS}`;
    this.hudCircuit.textContent = race.track.def.name + (race.mirror ? ' (MIRROR)' : '');
    this.hudTimer.textContent = formatTime(race.raceTime);

    if (p.heldItem && ITEMS[p.heldItem]) {
      const info = ITEMS[p.heldItem];
      this.hudItemName.textContent = p.itemCharges > 1 ? `${info.name} ×${p.itemCharges}` : info.name;
      this.hudItemName.style.color = info.color;
      this.hudItemName.classList.remove('empty');
      this.hudItemSlot.classList.add('has-item');
    } else {
      this.hudItemName.textContent = 'NONE';
      this.hudItemName.style.color = '';
      this.hudItemName.classList.add('empty');
      this.hudItemSlot.classList.remove('has-item');
    }

    const odPct = Math.round(p.overdrive);
    this.hudOdPct.textContent = p.overdriveTimer > 0 ? 'ACTIVE!' : `${odPct}%`;
    this.hudOdFill.style.width = `${Math.max(0, Math.min(100, p.overdrive))}%`;
    this.hudOdSlot.classList.toggle('ready', p.overdrive >= 100 && p.overdriveTimer <= 0);
    this.hudOdSlot.classList.toggle('active', p.overdriveTimer > 0);

    // Incoming Threat Telegraph Pill (! INCOMING ORB / ! CRYO MINE AHEAD)
    if (race.incomingThreat && race.phase === 'racing') {
      this.hudThreat.classList.remove('hidden');
      this.hudThreat.textContent = `${race.incomingThreat.label} • ${race.incomingThreat.dist}M`;
      this.hudThreat.style.borderColor = race.incomingThreat.color;
      this.hudThreat.style.color = race.incomingThreat.color;
    } else {
      this.hudThreat.classList.add('hidden');
    }

    if (race.banner.timer > 0 && race.phase !== 'finished') {
      this.hudBanner.classList.remove('hidden');
      this.hudBannerMain.textContent = race.banner.text;
      this.hudBannerMain.style.color = race.banner.color;
      this.hudBannerSub.textContent = race.banner.sub;
    } else {
      this.hudBanner.classList.add('hidden');
    }
  }

  drawVectorHud(race) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (race.phase === 'title') return;

    const p = race.player;

    // 1. Crisp Radial Boost Speed Lines along screen perimeter during Boost / Overdrive
    if ((p.overdriveTimer > 0 || p.boostTimer > 0) && race.phase !== 'finished') {
      const cx = w * 0.5;
      const cy = h * 0.52;
      const lineCount = p.overdriveTimer > 0 ? 34 : 22;
      ctx.save();
      ctx.strokeStyle = p.overdriveTimer > 0 ? 'rgba(255, 210, 76, 0.34)' : 'rgba(0, 242, 255, 0.25)';
      ctx.lineWidth = p.overdriveTimer > 0 ? 2.4 : 1.7;
      for (let i = 0; i < lineCount; i++) {
        const a = (i / lineCount) * Math.PI * 2 + race.elapsedAnim * 0.45;
        const r0 = 370 + (i % 3) * 48;
        const r1 = 760;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (race.phase === 'finished') return;

    // 2. Bottom-Left: Track Minimap drawing BOTH Main Circuit AND Dashed Gold Shortcut Paths!
    const mapX = 24;
    const mapY = h - 174;
    const mapW = 152;
    const mapH = 150;

    ctx.save();
    ctx.fillStyle = 'rgba(9, 15, 32, 0.76)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, mapX, mapY, mapW, mapH, 14);
    ctx.fill();
    ctx.stroke();

    const b = race.track.bounds;
    const spanX = Math.max(1, b.maxX - b.minX);
    const spanZ = Math.max(1, b.maxZ - b.minZ);
    const pad = 22;
    const scale = Math.min((mapW - pad * 2) / spanX, (mapH - pad * 2) / spanZ);
    const offX = mapX + mapW * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
    const offY = mapY + mapH * 0.5 - ((b.minZ + b.maxZ) * 0.5) * scale;

    // Main loop path
    const samples = race.track.samples;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 4) {
      const px = samples[i].pos.x * scale + offX;
      const py = samples[i].pos.z * scale + offY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = race.track.def.accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Dashed Bright Gold Shortcut Paths on Minimap!
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#ffd24c';
    ctx.lineWidth = 2.6;
    for (const sc of race.track.shortcuts) {
      ctx.beginPath();
      sc.pathPoints.forEach((pt, idx) => {
        const px = pt.x * scale + offX;
        const py = pt.z * scale + offY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.restore();

    // Checkered Start Line Tick
    const s0 = samples[0].pos;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(s0.x * scale + offX - 4, s0.z * scale + offY - 2, 8, 4);

    // 8 Color-Coded Racer Dots
    for (let i = race.karts.length - 1; i >= 0; i--) {
      const k = race.karts[i];
      const wp = trackToWorld(race.track, k.s, k.d, 0).worldPos;
      const dx = wp.x * scale + offX;
      const dy = wp.z * scale + offY;
      ctx.beginPath();
      ctx.arc(dx, dy, k.isPlayer ? 5.4 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = k.primary;
      ctx.fill();
      ctx.lineWidth = k.isPlayer ? 2.2 : 1;
      ctx.strokeStyle = k.isPlayer ? '#ffffff' : '#090f20';
      ctx.stroke();
    }

    // Subtle legend tag for gold shortcut lines
    ctx.fillStyle = '#ffd24c';
    ctx.font = '900 8.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('--- GOLD: SHORTCUTS', mapX + mapW * 0.5, mapY + mapH - 6);
    ctx.restore();

    // 3. Bottom-Right: Curved Digital Speedometer + 3-Tier Drift Charge Bar
    const gaugeCx = w - 102;
    const gaugeCy = h - 90;
    const radius = 64;
    const kmh = Math.round(Math.max(0, p.speed) * 2.45);
    const speedFrac = Math.min(1, kmh / 295);

    ctx.save();
    ctx.beginPath();
    ctx.arc(gaugeCx, gaugeCy, radius + 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(9, 15, 32, 0.76)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = p.boostTimer > 0 || p.overdriveTimer > 0 ? 'rgba(255, 210, 76, 0.78)' : 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();

    const startA = Math.PI * 0.78;
    const endA = Math.PI * 2.22;
    ctx.beginPath();
    ctx.arc(gaugeCx, gaugeCy, radius - 2, startA, endA);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    const activeEnd = startA + (endA - startA) * speedFrac;
    const grad = ctx.createLinearGradient(gaugeCx - radius, gaugeCy, gaugeCx + radius, gaugeCy);
    grad.addColorStop(0, '#00f2ff');
    grad.addColorStop(0.58, '#ffd24c');
    grad.addColorStop(1, '#ff3dc8');
    ctx.beginPath();
    ctx.arc(gaugeCx, gaugeCy, radius - 2, startA, activeEnd);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kmh), gaugeCx, gaugeCy - 4);

    ctx.fillStyle = p.boostTimer > 0 ? '#ffd24c' : '#9db2ce';
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.fillText(p.overdriveTimer > 0 ? 'OVERDRIVE' : (p.boostTimer > 0 ? 'BOOSTING' : 'KM/H'), gaugeCx, gaugeCy + 22);

    const barW = 114;
    const barH = 12;
    const barX = gaugeCx - barW * 0.5;
    const barY = gaugeCy + 42;
    roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();

    const driftFill = p.isDrifting ? Math.min(1, p.driftCharge / 2.15) : 0;
    if (driftFill > 0) {
      const tierCol = p.driftTier >= 3 ? '#ff3dc8' : (p.driftTier === 2 ? '#ffd24c' : '#00f2ff');
      roundRect(ctx, barX, barY, Math.max(8, barW * driftFill), barH, 6);
      ctx.fillStyle = tierCol;
      ctx.fill();
    }
    ctx.fillStyle = p.driftTier >= 3 ? '#ff85df' : '#cbd5e1';
    ctx.font = '900 9px "Trebuchet MS", sans-serif';
    ctx.fillText(p.isDrifting ? `DRIFT TIER ${p.driftTier}` : 'DRIFT TURBO', gaugeCx, barY + 22);
    ctx.restore();
  }
}
