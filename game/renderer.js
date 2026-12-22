// Solaris GP: Sunset Circuit — Pseudo-3D Perspective Canvas 2D Renderer & Arcade HUD

import { ROAD_WIDTH, SEGMENT_LENGTH } from './tracks.js';
import { formatTime, ITEMS, ordinal } from './engine.js';

const DRAW_DISTANCE = 240;
const CAMERA_HEIGHT = 1180;
const ITEM_LIST = Object.values(ITEMS);

export class RaceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1280;
    this.height = 720;
  }

  resize(width = 1280, height = 720) {
    this.width = width;
    this.height = height;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  render(engine) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const track = engine.track;
    const theme = track.theme;

    ctx.save();

    // Subtle camera shake on boost/collision
    if (engine.camera.shake > 0.1 && engine.state !== 'TITLE') {
      const sx = Math.sin(engine.time * 62) * engine.camera.shake;
      const sy = Math.cos(engine.time * 53) * engine.camera.shake * 0.65;
      ctx.translate(sx, sy);
    }

    // 1. Sky, Sun, Clouds, Parallax Mountains & Ocean Horizon
    const horizonY = Math.round(H * 0.455 - engine.camera.hillOffset);
    this.drawBackdrop(ctx, W, H, horizonY, theme, engine);

    // 2. Project 3D Road Segments & Draw Back-to-Front
    this.renderRoadAndWorld(ctx, W, H, horizonY, engine);

    // 3. Radial Speed Lines during Boost
    if (engine.player && engine.player.boostTimer > 0 && engine.state !== 'TITLE') {
      this.drawSpeedLines(ctx, W, H, engine);
    }

    // 4. Victory Confetti
    if (engine.state === 'FINISHED' && engine.confetti.length > 0) {
      this.drawConfetti(ctx, engine.confetti);
    }

    ctx.restore();

    // 5. Crisp Arcade HUD (hidden on Title and neatly minimized on Finish modal)
    if (engine.state === 'COUNTDOWN' || engine.state === 'RACING' || engine.state === 'PAUSED') {
      this.drawHUD(ctx, W, H, engine);
    }
  }

  drawBackdrop(ctx, W, H, horizonY, theme, engine) {
    const skyH = Math.max(120, horizonY + 8);

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.52, theme.skyMid);
    skyGrad.addColorStop(0.86, theme.skyHorizon);
    skyGrad.addColorStop(1, theme.skyGlow);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-10, -10, W + 20, skyH + 14);

    // Sun & atmospheric bloom
    const sunShift = -engine.camera.skyOffset * 180;
    const sunX = ((W * theme.sunX + sunShift) % (W + 320) + (W + 320)) % (W + 320) - 160;
    const sunY = horizonY - H * (0.45 - theme.sunY) * 0.92;

    const haloGrad = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 210);
    haloGrad.addColorStop(0, theme.sunColor);
    haloGrad.addColorStop(0.24, theme.sunHalo);
    haloGrad.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();

    // Stylized sunset clouds (parallax layer)
    const cloudOffset = ((engine.camera.skyOffset * -420 + engine.time * 4) % W + W) % W;
    this.drawCloudLayer(ctx, W, horizonY, cloudOffset, theme);

    // Distant mountain range (far parallax)
    const farShift = ((engine.camera.skyOffset * -580) % W + W) % W;
    this.drawMountains(ctx, W, horizonY, farShift, theme.mountainFar, 78, 0.0048, 1.2, theme.style === 'canyon');

    // Near coastal hills / mesas
    const nearShift = ((engine.camera.skyOffset * -940) % W + W) % W;
    this.drawMountains(ctx, W, horizonY + 4, nearShift, theme.mountainNear, 46, 0.0075, 3.7, theme.style === 'canyon');

    // Sparkling Ocean / Horizon Water Strip (below horizon until road fills foreground)
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    groundGrad.addColorStop(0, theme.oceanTop);
    groundGrad.addColorStop(0.24, theme.oceanBottom);
    groundGrad.addColorStop(0.32, theme.grassDark);
    groundGrad.addColorStop(1, theme.grassLight);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-10, horizonY, W + 20, H - horizonY + 14);

    // Animated sun reflection shimmer on ocean water
    if (theme.style !== 'canyon') {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = theme.oceanShimmer;
      for (let i = 0; i < 16; i++) {
        const y = horizonY + 4 + i * 5.2;
        const spread = 24 + i * 11;
        const shimmerW = Math.max(12, 95 - i * 4.5 + Math.sin(engine.time * 3.5 + i * 1.3) * 18);
        const offsetX = Math.sin(engine.time * 2.2 + i * 0.9) * (spread * 0.2);
        ctx.fillRect(sunX - shimmerW * 0.5 + offsetX, y, shimmerW, 2.2);
      }
      ctx.restore();
    }
  }

  drawCloudLayer(ctx, W, horizonY, offset, theme) {
    const clouds = [
      { x: 140, y: 0.34, s: 1.05 },
      { x: 430, y: 0.24, s: 0.85 },
      { x: 760, y: 0.38, s: 1.2 },
      { x: 1080, y: 0.26, s: 0.95 },
    ];
    for (const c of clouds) {
      for (let wrap = -1; wrap <= 1; wrap++) {
        const cx = c.x + offset + wrap * W;
        if (cx < -220 || cx > W + 220) continue;
        const cy = horizonY * c.y;
        const r = 34 * c.s;

        // Warm shadow base
        ctx.fillStyle = theme.cloudShadow;
        ctx.beginPath();
        ctx.ellipse(cx, cy + r * 0.32, r * 2.5, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sunlit fluffy puffs
        ctx.fillStyle = theme.cloudColor;
        ctx.beginPath();
        ctx.arc(cx - r * 1.15, cy + r * 0.08, r * 0.72, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.3, cy - r * 0.18, r * 0.96, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.65, cy - r * 0.04, r * 0.82, 0, Math.PI * 2);
        ctx.arc(cx + r * 1.4, cy + r * 0.14, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawMountains(ctx, W, baseY, offset, color, maxH, freq, phase, flatTops) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, baseY + 6);
    const step = 20;
    for (let x = -10; x <= W + 20; x += step) {
      const sample = x - offset;
      let h =
        (Math.sin(sample * freq + phase) * 0.5 + 0.5) * maxH * 0.62 +
        (Math.sin(sample * freq * 2.17 + phase * 1.8) * 0.5 + 0.5) * maxH * 0.38;
      if (flatTops) {
        // Stylized desert canyon mesas
        h = Math.min(maxH * 0.74, Math.floor(h / 14) * 14);
      }
      ctx.lineTo(x, baseY - h);
    }
    ctx.lineTo(W + 20, baseY + 6);
    ctx.closePath();
    ctx.fill();
  }

  project(p, camX, camY, camZ, camDepth, W, H) {
    p.camera.x = (p.world.x || 0) - camX;
    p.camera.y = (p.world.y || 0) - camY;
    p.camera.z = (p.world.z || 0) - camZ;
    const z = Math.max(1, p.camera.z);
    p.screen.scale = camDepth / z;
    p.screen.x = Math.round(W * 0.5 + p.screen.scale * p.camera.x * W * 0.5);
    p.screen.y = Math.round(H * 0.455 - p.screen.scale * p.camera.y * H * 0.5);
    p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * W * 0.5);
  }

  renderRoadAndWorld(ctx, W, H, horizonY, engine) {
    const track = engine.track;
    const segments = track.segments;
    const N = track.totalSegments;
    const L = track.trackLength;
    const theme = track.theme;

    const camDepth = 1 / Math.tan(((engine.camera.fov * 0.5) * Math.PI) / 180);
    const baseSegment = engine.segmentAtZ(engine.camera.z);
    const basePercent = (engine.camera.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerSeg = engine.segmentAtZ(engine.player.z);
    const playerPercent = (engine.player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;

    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    let maxy = H;

    // Bin dynamic world entities (AI karts, player kart, projectiles, hazards, sparks) by segment
    const segKarts = new Map();
    const addToBin = (map, idx, item) => {
      if (!map.has(idx)) map.set(idx, []);
      map.get(idx).push(item);
    };

    for (const k of engine.karts) {
      const idx = Math.floor(k.z / SEGMENT_LENGTH) % N;
      addToBin(segKarts, idx, { kind: 'kart', obj: k, frac: (k.z % SEGMENT_LENGTH) / SEGMENT_LENGTH });
    }
    for (const p of engine.projectiles) {
      const idx = Math.floor(p.z / SEGMENT_LENGTH) % N;
      addToBin(segKarts, idx, { kind: 'orb', obj: p, frac: (p.z % SEGMENT_LENGTH) / SEGMENT_LENGTH });
    }
    for (const hz of engine.hazards) {
      const idx = Math.floor(hz.z / SEGMENT_LENGTH) % N;
      addToBin(segKarts, idx, { kind: 'slick', obj: hz, frac: (hz.z % SEGMENT_LENGTH) / SEGMENT_LENGTH });
    }
    for (const pt of engine.particles) {
      const idx = Math.floor(pt.z / SEGMENT_LENGTH) % N;
      addToBin(segKarts, idx, { kind: 'spark', obj: pt, frac: (pt.z % SEGMENT_LENGTH) / SEGMENT_LENGTH });
    }

    const camX = engine.camera.x * ROAD_WIDTH;
    const camY = playerY + CAMERA_HEIGHT;

    // Forward pass: project segments and draw road surface
    const visibleSegs = [];
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const segIdx = (baseSegment.index + n) % N;
      const seg = segments[segIdx];
      const looped = seg.index < baseSegment.index;
      const camZ = engine.camera.z - (looped ? L : 0);

      this.project(seg.p1, camX - x, camY, camZ, camDepth, W, H);
      this.project(seg.p2, camX - x - dx, camY, camZ, camDepth, W, H);

      x += dx;
      dx += seg.curve;
      seg.clip = maxy;
      visibleSegs.push(seg);

      if (
        seg.p1.camera.z <= camDepth ||
        seg.p2.screen.y >= seg.p1.screen.y ||
        seg.p2.screen.y >= maxy
      ) {
        continue;
      }

      this.drawRoadSegment(ctx, W, seg, theme, engine.time);
      maxy = seg.p2.screen.y;
    }

    // Back-to-front painter's pass: roadside props, item boxes, hazards, orbs, karts, sparks
    for (let i = visibleSegs.length - 1; i >= 1; i--) {
      const seg = visibleSegs[i];
      const p1 = seg.p1.screen;
      const p2 = seg.p2.screen;
      if (p1.scale <= 0 || p1.y <= 0 || p1.y > H + 120) continue;

      // Roadside sprites
      for (const sp of seg.sprites) {
        const spriteScale = p1.scale;
        const spriteX = p1.x + spriteScale * sp.offset * ROAD_WIDTH * W * 0.5;
        const spriteY = p1.y;
        this.drawRoadsideSprite(ctx, sp, spriteX, spriteY, p1.w, spriteScale * W * 0.5, seg.clip, theme, engine);
      }

      // Holographic Item Box Row
      if (seg.itemRow) {
        for (const box of seg.itemRow.boxes) {
          if (box.respawnTimer > 0) continue;
          const bx = p1.x + box.lane * p1.w;
          const by = p1.y;
          this.drawItemBox(ctx, bx, by, p1.w * 0.145, seg.clip, engine.time + box.id * 0.7);
        }
      }

      // Dynamic objects on this segment (sorted by depth frac within segment)
      const bin = segKarts.get(seg.index);
      if (bin) {
        bin.sort((a, b) => b.frac - a.frac);
        for (const entry of bin) {
          const t = entry.frac;
          const sx = p1.x + (p2.x - p1.x) * t;
          const sy = p1.y + (p2.y - p1.y) * t;
          const sw = p1.w + (p2.w - p1.w) * t;
          if (sw <= 1) continue;

          if (entry.kind === 'slick') {
            const hx = sx + entry.obj.x * sw;
            this.drawOilSlick(ctx, hx, sy, sw * 0.22, seg.clip);
          } else if (entry.kind === 'orb') {
            const ox = sx + entry.obj.x * sw;
            this.drawPulseOrb(ctx, ox, sy, sw * 0.088, seg.clip, entry.obj.phase);
          } else if (entry.kind === 'spark') {
            const pt = entry.obj;
            const px = sx + pt.x * sw;
            const py = sy - (pt.y / 650) * sw;
            if (py < seg.clip) {
              const pr = Math.min(7.5, Math.max(1.6, (pt.size * sw) / 620));
              this.drawParticle(ctx, px, py, pr, pt);
            }
          } else if (entry.kind === 'kart') {
            const k = entry.obj;
            const kx = sx + k.x * sw;
            const hopPx = (k.hopY / 420) * sw * 0.45;
            const kartW = sw * 0.27;
            this.drawKart(ctx, k, kx, sy, hopPx, kartW, seg.clip, engine);
          }
        }
      }
    }

    // Subtle warm horizon atmosphere blend for depth
    if (horizonY > 0 && horizonY < H) {
      const fogGrad = ctx.createLinearGradient(0, horizonY - 24, 0, horizonY + 42);
      fogGrad.addColorStop(0, 'rgba(255,255,255,0)');
      fogGrad.addColorStop(0.5, theme.fogColor);
      fogGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizonY - 24, W, 66);
    }
  }

  drawPoly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  drawRoadSegment(ctx, W, seg, theme, time) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const y1 = p1.y;
    const y2 = p2.y - 0.85;
    const alt = seg.rumbleGroup === 0;

    // 1. Full-width grass/sand verge band (exact span so farther segments never paint over nearer asphalt!)
    ctx.fillStyle = alt ? theme.grassLight : theme.grassDark;
    ctx.fillRect(0, p2.y, W, Math.max(0, p1.y - p2.y));

    // 2. Outer coastal/canyon shoulder strip
    const sh1 = p1.w * 1.48;
    const sh2 = p2.w * 1.48;
    this.drawPoly(
      ctx,
      p1.x - sh1, y1,
      p1.x + sh1, y1,
      p2.x + sh2, y2,
      p2.x - sh2, y2,
      alt ? theme.shoulderLight : theme.shoulderDark
    );

    // 3. Raised racing curbs (rumble strips)
    const r1 = p1.w * 1.16;
    const r2 = p2.w * 1.16;
    this.drawPoly(
      ctx,
      p1.x - r1, y1,
      p1.x + r1, y1,
      p2.x + r2, y2,
      p2.x - r2, y2,
      alt ? theme.rumbleLight : theme.rumbleDark
    );

    // 4. Asphalt surface
    this.drawPoly(
      ctx,
      p1.x - p1.w, y1,
      p1.x + p1.w, y1,
      p2.x + p2.w, y2,
      p2.x - p2.w, y2,
      alt ? theme.asphaltLight : theme.asphaltDark
    );

    // Subtle dark center tire groove for rich tactile surface depth
    this.drawPoly(
      ctx,
      p1.x - p1.w * 0.56, y1,
      p1.x + p1.w * 0.56, y1,
      p2.x + p2.w * 0.56, y2,
      p2.x - p2.w * 0.56, y2,
      'rgba(14, 16, 28, 0.14)'
    );

    // Crisp outer white asphalt edge lines
    const edge1 = p1.w * 0.04;
    const edge2 = p2.w * 0.04;
    this.drawPoly(
      ctx,
      p1.x - p1.w * 0.96, y1,
      p1.x - p1.w * 0.96 + edge1, y1,
      p2.x - p2.w * 0.96 + edge2, y2,
      p2.x - p2.w * 0.96, y2,
      'rgba(255,255,255,0.86)'
    );
    this.drawPoly(
      ctx,
      p1.x + p1.w * 0.96 - edge1, y1,
      p1.x + p1.w * 0.96, y1,
      p2.x + p2.w * 0.96, y2,
      p2.x + p2.w * 0.96 - edge2, y2,
      'rgba(255,255,255,0.86)'
    );

    // 5. Dashed lane dividers (3-lane wide GP circuit)
    if (alt) {
      const lw1 = Math.max(1, p1.w * 0.022);
      const lw2 = Math.max(1, p2.w * 0.022);
      for (const laneFrac of [-0.33, 0.33]) {
        const lx1 = p1.x + p1.w * laneFrac;
        const lx2 = p2.x + p2.w * laneFrac;
        this.drawPoly(
          ctx,
          lx1 - lw1, y1,
          lx1 + lw1, y1,
          lx2 + lw2, y2,
          lx2 - lw2, y2,
          theme.laneColor
        );
      }
    }

    // 6. Checkered Start / Finish Line at segments 1..3
    if (seg.index >= 1 && seg.index <= 3) {
      const squares = 10;
      for (let s = 0; s < squares; s++) {
        const u0 = -1 + (s / squares) * 2;
        const u1 = -1 + ((s + 1) / squares) * 2;
        const isWhite = (s + seg.index) % 2 === 0;
        this.drawPoly(
          ctx,
          p1.x + p1.w * u0, y1,
          p1.x + p1.w * u1, y1,
          p2.x + p2.w * u1, y2,
          p2.x + p2.w * u0, y2,
          isWhite ? '#ffffff' : '#181a24'
        );
      }
    }

    // 7. Embedded Glowing Cyan/Gold Boost Pads
    if (seg.boostPad) {
      const bp = seg.boostPad;
      const hw1 = p1.w * bp.width * 0.5;
      const hw2 = p2.w * bp.width * 0.5;
      const cx1 = p1.x + p1.w * bp.lane;
      const cx2 = p2.x + p2.w * bp.lane;
      const pulse = ((bp.phase - Math.floor(time * 14)) % 4 + 4) % 4;
      const padColor = pulse === 0 ? '#ffffff' : pulse === 1 ? '#29f0ff' : pulse === 2 ? '#ffcf40' : '#0ea5e9';
      this.drawPoly(
        ctx,
        cx1 - hw1, y1,
        cx1 + hw1, y1,
        cx2 + hw2, y2,
        cx2 - hw2, y2,
        padColor
      );
      // Inner chevron highlight
      this.drawPoly(
        ctx,
        cx1 - hw1 * 0.55, y1,
        cx1 + hw1 * 0.55, y1,
        cx2, y2,
        cx2, y2,
        'rgba(255, 255, 255, 0.72)'
      );
    }
  }

  drawRoadsideSprite(ctx, sp, x, y, roadHalfW, scaleFactor, clipY, theme, engine) {
    if (y <= 0 || roadHalfW < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, clipY);
    ctx.clip();

    if (sp.type === 'gantry') {
      this.drawStartGantry(ctx, x, y, roadHalfW, engine);
    } else if (sp.type === 'arch') {
      this.drawSponsorArch(ctx, x, y, roadHalfW, sp.label, theme);
    } else if (sp.type === 'grandstand') {
      this.drawGrandstand(ctx, x, y, roadHalfW * 0.85, sp.flip, engine.time);
    } else if (sp.type === 'palm') {
      this.drawPalmTree(ctx, x, y, roadHalfW * 0.54 * (sp.scale || 1), sp.seed || 0, engine.time);
    } else if (sp.type === 'pine') {
      this.drawPineTree(ctx, x, y, roadHalfW * 0.44 * (sp.scale || 1));
    } else if (sp.type === 'cactus') {
      this.drawCactus(ctx, x, y, roadHalfW * 0.34 * (sp.scale || 1));
    } else if (sp.type === 'mesa') {
      this.drawMesa(ctx, x, y, roadHalfW * 0.78 * (sp.scale || 1));
    } else if (sp.type === 'lighthouse') {
      this.drawLighthouse(ctx, x, y, roadHalfW * 0.64 * (sp.scale || 1), engine.time);
    } else if (sp.type === 'chevron') {
      this.drawChevronSign(ctx, x, y, roadHalfW * 0.22, sp.dir);
    } else if (sp.type === 'billboard') {
      this.drawBillboard(ctx, x, y, roadHalfW * 0.46, sp.label, sp.accentIdx);
    }

    ctx.restore();
    void scaleFactor;
  }

  drawStartGantry(ctx, cx, groundY, roadW, engine) {
    const span = roadW * 1.24;
    const pillarW = Math.max(4, roadW * 0.11);
    const height = roadW * 0.96;
    const beamH = Math.max(8, roadW * 0.23);
    const topY = groundY - height;

    // Metallic truss side pillars
    for (const side of [-1, 1]) {
      const px = cx + side * span - pillarW * 0.5;
      const pGrad = ctx.createLinearGradient(px, topY, px + pillarW, topY);
      pGrad.addColorStop(0, '#cfd8e8');
      pGrad.addColorStop(0.5, '#ffffff');
      pGrad.addColorStop(1, '#7d8aa8');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, topY, pillarW, height);

      // Red accent bands on pillar
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(px, groundY - height * 0.22, pillarW, height * 0.08);
      ctx.fillRect(px, topY + beamH, pillarW, height * 0.06);
    }

    // Main overhead scoreboard gantry box
    const bx = cx - span - pillarW * 0.3;
    const bw = (span + pillarW * 0.3) * 2;
    ctx.fillStyle = '#141a30';
    ctx.fillRect(bx, topY, bw, beamH);

    // Top golden racing stripe & bottom checkered trim
    ctx.fillStyle = '#ffbe33';
    ctx.fillRect(bx, topY, bw, Math.max(2, beamH * 0.14));

    const chkH = Math.max(2, beamH * 0.16);
    const chkCount = 16;
    const cw = bw / chkCount;
    for (let i = 0; i < chkCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#141a30';
      ctx.fillRect(bx + i * cw, topY + beamH - chkH, cw + 0.5, chkH);
    }

    // Glowing "SOLARIS GP" title text on gantry
    if (beamH > 14) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(beamH * 0.44)}px 'Avenir Next', 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SOLARIS GP', cx, topY + beamH * 0.47);
    }

    // Suspended 4-lamp Countdown Light Pod beneath gantry
    const podW = roadW * 0.72;
    const podH = Math.max(6, roadW * 0.14);
    const podX = cx - podW * 0.5;
    const podY = topY + beamH + 2;
    ctx.fillStyle = '#0e1222';
    ctx.fillRect(podX, podY, podW, podH);
    ctx.strokeStyle = '#47557a';
    ctx.lineWidth = Math.max(1, podH * 0.08);
    ctx.strokeRect(podX, podY, podW, podH);

    // Light state from engine countdown
    const litReds =
      engine.state === 'COUNTDOWN'
        ? Math.min(3, Math.max(1, 4 - Math.ceil(engine.countdownTimer)))
        : 0;
    const allGreen = engine.state === 'RACING' || engine.state === 'FINISHED';

    for (let i = 0; i < 4; i++) {
      const lx = podX + podW * (0.16 + i * 0.225);
      const ly = podY + podH * 0.5;
      const lr = Math.max(2, podH * 0.32);

      let lightCol = '#2a3047';
      let glowCol = null;
      if (allGreen) {
        lightCol = '#2eff9b';
        glowCol = 'rgba(46, 255, 155, 0.65)';
      } else if (i < litReds) {
        lightCol = '#ff3855';
        glowCol = 'rgba(255, 56, 85, 0.7)';
      }

      if (glowCol && lr > 3) {
        ctx.fillStyle = glowCol;
        ctx.beginPath();
        ctx.arc(lx, ly, lr * 1.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lightCol;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSponsorArch(ctx, cx, groundY, roadW, label, theme) {
    const span = roadW * 1.22;
    const h = roadW * 0.86;
    const pillarW = Math.max(3, roadW * 0.085);
    const beamH = Math.max(6, roadW * 0.18);
    const topY = groundY - h;

    ctx.fillStyle = '#e5ecfa';
    ctx.fillRect(cx - span - pillarW * 0.5, topY, pillarW, h);
    ctx.fillRect(cx + span - pillarW * 0.5, topY, pillarW, h);

    ctx.fillStyle = '#182442';
    ctx.fillRect(cx - span - pillarW * 0.4, topY, (span + pillarW * 0.4) * 2, beamH);
    ctx.fillStyle = theme.rumbleLight;
    ctx.fillRect(cx - span - pillarW * 0.4, topY, (span + pillarW * 0.4) * 2, Math.max(2, beamH * 0.18));

    if (beamH > 12) {
      ctx.fillStyle = '#ffe38a';
      ctx.font = `900 ${Math.round(beamH * 0.48)}px 'Avenir Next', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, topY + beamH * 0.58);
    }
  }

  drawGrandstand(ctx, cx, groundY, size, flip, time) {
    const w = size * 1.5;
    const h = size * 0.82;
    const dir = flip ? -1 : 1;

    ctx.save();
    ctx.translate(cx, groundY);
    if (flip) ctx.scale(-1, 1);

    // Base concrete tier
    ctx.fillStyle = '#252d47';
    ctx.fillRect(-w * 0.5, -h * 0.72, w, h * 0.72);

    // Tiered seating rows + colorful animated cheering crowd dots
    const crowdColors = ['#ff4268', '#ffcf40', '#22e8ff', '#ffffff', '#ff8533', '#2eff9b'];
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const ry = -h * (0.16 + r * 0.14);
      ctx.fillStyle = r % 2 === 0 ? '#374163' : '#2e3757';
      ctx.fillRect(-w * 0.48, ry - h * 0.08, w * 0.96, h * 0.09);

      if (w > 28) {
        const cols = 10;
        for (let c = 0; c < cols; c++) {
          const dotX = -w * 0.44 + (c / (cols - 1)) * w * 0.88;
          const bounce = Math.sin(time * 7 + c * 1.7 + r * 2.1) * (h * 0.015);
          ctx.fillStyle = crowdColors[(c * 3 + r * 5) % crowdColors.length];
          ctx.beginPath();
          ctx.arc(dotX, ry - h * 0.05 + bounce, Math.max(1.5, w * 0.025), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Slanted bright roof canopy
    ctx.fillStyle = '#f4f7ff';
    ctx.beginPath();
    ctx.moveTo(-w * 0.56, -h * 0.74);
    ctx.lineTo(w * 0.56, -h * 0.92);
    ctx.lineTo(w * 0.56, -h * 0.82);
    ctx.lineTo(-w * 0.56, -h * 0.66);
    ctx.closePath();
    ctx.fill();

    // Accent racing stripe on roof
    ctx.fillStyle = '#ff425b';
    ctx.fillRect(-w * 0.52, -h * 0.72, w * 1.04, Math.max(2, h * 0.05));

    ctx.restore();
    void dir;
  }

  drawPalmTree(ctx, x, y, size, seed, time) {
    if (size < 6) return;
    const h = size * 1.95;
    const lean = Math.sin(seed) * size * 0.24 + Math.sin(time * 1.4 + seed) * size * 0.04;
    const topX = x + lean;
    const topY = y - h;

    // Soft ground shadow
    ctx.fillStyle = 'rgba(15, 22, 38, 0.26)';
    ctx.beginPath();
    ctx.ellipse(x + size * 0.14, y, size * 0.38, size * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Curved segmented trunk
    ctx.strokeStyle = '#6d4732';
    ctx.lineWidth = Math.max(2, size * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.35, y - h * 0.55, topX, topY);
    ctx.stroke();

    // Warm sunlit trunk rim highlight
    ctx.strokeStyle = '#a87049';
    ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.beginPath();
    ctx.moveTo(x - size * 0.02, y);
    ctx.quadraticCurveTo(x + lean * 0.35 - size * 0.02, y - h * 0.55, topX - size * 0.01, topY);
    ctx.stroke();

    // Lush layered palm fronds
    const fronds = [
      { ang: -2.75, len: 0.92, droop: 0.38, col: '#186b4a' },
      { ang: -2.2, len: 1.04, droop: 0.26, col: '#228c5c' },
      { ang: -1.6, len: 0.88, droop: 0.16, col: '#2fa869' },
      { ang: -0.95, len: 1.02, droop: 0.25, col: '#27995f' },
      { ang: -0.35, len: 0.94, droop: 0.4, col: '#1a754f' },
      { ang: 0.15, len: 0.78, droop: 0.45, col: '#145c3f' },
      { ang: -3.1, len: 0.76, droop: 0.44, col: '#155e41' },
    ];
    for (const f of fronds) {
      const sway = Math.sin(time * 2.1 + seed + f.ang) * 0.05;
      const a = f.ang + sway;
      const fl = size * f.len;
      const ex = topX + Math.cos(a) * fl;
      const ey = topY + Math.sin(a) * fl * 0.65 + fl * f.droop;
      const cx1 = topX + Math.cos(a) * fl * 0.52;
      const cy1 = topY + Math.sin(a) * fl * 0.55 - size * 0.12;

      ctx.fillStyle = f.col;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(cx1, cy1, ex, ey);
      ctx.quadraticCurveTo(cx1, cy1 + size * 0.17, topX, topY + size * 0.04);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawPineTree(ctx, x, y, size) {
    if (size < 5) return;
    const h = size * 2.0;
    ctx.fillStyle = 'rgba(12, 24, 38, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.42, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c3b28';
    ctx.fillRect(x - size * 0.09, y - h * 0.26, size * 0.18, h * 0.26);

    const tiers = [
      { bot: 0.22, top: 0.62, w: 0.62, col: '#146648' },
      { bot: 0.44, top: 0.84, w: 0.48, col: '#1d8259' },
      { bot: 0.66, top: 1.04, w: 0.34, col: '#28a36c' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.moveTo(x, y - h * t.top);
      ctx.lineTo(x - size * t.w, y - h * t.bot);
      ctx.lineTo(x + size * t.w, y - h * t.bot);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawCactus(ctx, x, y, size) {
    if (size < 5) return;
    const h = size * 1.8;
    const w = size * 0.26;
    ctx.fillStyle = '#2d8a57';
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y - h, w, h, w * 0.5);
    ctx.fill();
    // Arms
    ctx.beginPath();
    ctx.roundRect(x - w * 1.65, y - h * 0.68, w * 1.25, w * 0.72, w * 0.3);
    ctx.roundRect(x - w * 1.65, y - h * 0.92, w * 0.72, h * 0.34, w * 0.3);
    ctx.roundRect(x + w * 0.4, y - h * 0.56, w * 1.25, w * 0.72, w * 0.3);
    ctx.roundRect(x + w * 0.92, y - h * 0.82, w * 0.72, h * 0.34, w * 0.3);
    ctx.fill();
  }

  drawMesa(ctx, x, y, size) {
    if (size < 8) return;
    const h = size * 1.35;
    ctx.fillStyle = '#b54935';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.85, y);
    ctx.lineTo(x - size * 0.48, y - h);
    ctx.lineTo(x + size * 0.42, y - h);
    ctx.lineTo(x + size * 0.85, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e07246';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.48, y - h);
    ctx.lineTo(x + size * 0.42, y - h);
    ctx.lineTo(x + size * 0.52, y - h * 0.74);
    ctx.lineTo(x - size * 0.58, y - h * 0.74);
    ctx.closePath();
    ctx.fill();
  }

  drawLighthouse(ctx, x, y, size, time) {
    if (size < 8) return;
    const h = size * 2.25;
    const bw = size * 0.42;
    const tw = size * 0.24;

    // Striped tower
    const stripes = 5;
    for (let i = 0; i < stripes; i++) {
      const t0 = i / stripes;
      const t1 = (i + 1) / stripes;
      const w0 = bw + (tw - bw) * t0;
      const w1 = bw + (tw - bw) * t1;
      const y0 = y - h * t0 * 0.82;
      const y1 = y - h * t1 * 0.82;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ff3d4e';
      ctx.beginPath();
      ctx.moveTo(x - w0, y0);
      ctx.lineTo(x + w0, y0);
      ctx.lineTo(x + w1, y1);
      ctx.lineTo(x - w1, y1);
      ctx.closePath();
      ctx.fill();
    }

    // Lantern gallery & glowing beacon
    const deckY = y - h * 0.82;
    ctx.fillStyle = '#1b243b';
    ctx.fillRect(x - tw * 1.3, deckY - h * 0.04, tw * 2.6, h * 0.045);

    // Sweeping light beam
    const beamDir = Math.sin(time * 1.8) * size * 1.4;
    const beamGrad = ctx.createLinearGradient(x, deckY - h * 0.1, x + beamDir, deckY - h * 0.14);
    beamGrad.addColorStop(0, 'rgba(255, 240, 160, 0.75)');
    beamGrad.addColorStop(1, 'rgba(255, 240, 160, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(x, deckY - h * 0.1);
    ctx.lineTo(x + beamDir, deckY - h * 0.24);
    ctx.lineTo(x + beamDir, deckY + h * 0.04);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - tw * 0.72, deckY - h * 0.15, tw * 1.44, h * 0.11);

    // Red dome roof
    ctx.fillStyle = '#ff3d4e';
    ctx.beginPath();
    ctx.arc(x, deckY - h * 0.15, tw * 0.82, Math.PI, 0);
    ctx.fill();
  }

  drawChevronSign(ctx, x, y, size, dir) {
    if (size < 5) return;
    const postH = size * 0.55;
    const bw = size * 0.85;
    const bh = size * 0.72;

    ctx.fillStyle = '#6f7d99';
    ctx.fillRect(x - size * 0.07, y - postH, size * 0.14, postH);

    ctx.fillStyle = '#ffcf33';
    ctx.fillRect(x - bw * 0.5, y - postH - bh, bw, bh);
    ctx.strokeStyle = '#181c2b';
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.strokeRect(x - bw * 0.5, y - postH - bh, bw, bh);

    // Bold black chevron arrow
    ctx.fillStyle = '#181c2b';
    const cy = y - postH - bh * 0.5;
    const s = bw * 0.24 * dir;
    ctx.beginPath();
    ctx.moveTo(x - s, cy - bh * 0.28);
    ctx.lineTo(x + s * 0.2, cy - bh * 0.28);
    ctx.lineTo(x + s * 1.1, cy);
    ctx.lineTo(x + s * 0.2, cy + bh * 0.28);
    ctx.lineTo(x - s, cy + bh * 0.28);
    ctx.lineTo(x - s * 0.15, cy);
    ctx.closePath();
    ctx.fill();
  }

  drawBillboard(ctx, x, y, size, label, accentIdx) {
    if (size < 8) return;
    const bw = size * 1.35;
    const bh = size * 0.62;
    const postH = size * 0.45;
    const accents = ['#ff4268', '#22e8ff', '#ffbe33', '#2eff9b'];
    const accent = accents[accentIdx % accents.length];

    ctx.fillStyle = '#7e8ba8';
    ctx.fillRect(x - bw * 0.34, y - postH, size * 0.08, postH);
    ctx.fillRect(x + bw * 0.26, y - postH, size * 0.08, postH);

    ctx.fillStyle = '#151c33';
    ctx.fillRect(x - bw * 0.5, y - postH - bh, bw, bh);
    ctx.fillStyle = accent;
    ctx.fillRect(x - bw * 0.5, y - postH - bh, bw, bh * 0.18);

    if (bh > 12) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(bh * 0.34)}px 'Avenir Next', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y - postH - bh * 0.42);
    }
  }

  drawItemBox(ctx, x, groundY, size, clipY, phase) {
    if (size < 3 || groundY > this.height + 60) return;
    const bob = Math.sin(phase * 3.4) * size * 0.25;
    const cy = groundY - size * 1.15 + bob;
    if (cy - size > clipY) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, clipY);
    ctx.clip();

    // Ground glow shadow
    ctx.fillStyle = 'rgba(32, 227, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, groundY - 2, size * 0.72, size * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating glowing diamond prism crate
    ctx.translate(x, cy);
    ctx.rotate(Math.sin(phase * 2.1) * 0.26);

    const r = size * 0.85;
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, 'rgba(36, 232, 255, 0.88)');
    grad.addColorStop(0.5, 'rgba(255, 198, 66, 0.85)');
    grad.addColorStop(1, 'rgba(255, 66, 175, 0.88)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.92, -r * 0.24);
    ctx.lineTo(r * 0.78, r * 0.82);
    ctx.lineTo(-r * 0.78, r * 0.82);
    ctx.lineTo(-r * 0.92, -r * 0.24);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, size * 0.09);
    ctx.stroke();

    // Bold glowing '?' icon inside crate
    if (size > 10) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(size * 1.05)}px 'Avenir Next', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, size * 0.08);
    }

    ctx.restore();
  }

  drawOilSlick(ctx, x, y, radius, clipY) {
    if (radius < 3 || y > clipY + 4) return;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 14, 30, 0.92)';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, radius, radius * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iridescent sheen
    ctx.strokeStyle = 'rgba(180, 76, 255, 0.82)';
    ctx.lineWidth = Math.max(1, radius * 0.08);
    ctx.beginPath();
    ctx.ellipse(x - radius * 0.14, y - 1, radius * 0.56, radius * 0.13, 0, 0, Math.PI * 1.4);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(32, 227, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(x + radius * 0.16, y - 1, radius * 0.42, radius * 0.1, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPulseOrb(ctx, x, groundY, radius, clipY, phase) {
    if (radius < 3) return;
    const cy = groundY - radius * 1.45 + Math.sin(phase) * radius * 0.22;
    if (cy - radius > clipY) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, clipY);
    ctx.clip();

    // Ground plasma reflection
    ctx.fillStyle = 'rgba(32, 227, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, groundY - 2, radius * 1.15, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer luminous energy bloom
    const halo = ctx.createRadialGradient(x, cy, radius * 0.15, x, cy, radius * 2.15);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.32, 'rgba(38, 236, 255, 0.96)');
    halo.addColorStop(0.65, 'rgba(20, 140, 255, 0.45)');
    halo.addColorStop(1, 'rgba(32, 227, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, cy, radius * 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Intense core sphere
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, cy, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Dual crossed electric plasma rings
    ctx.strokeStyle = 'rgba(225, 252, 255, 0.95)';
    ctx.lineWidth = Math.max(1.4, radius * 0.11);
    ctx.beginPath();
    ctx.ellipse(x, cy, radius * 1.32, radius * 0.42, phase * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 245, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x, cy, radius * 1.25, radius * 0.38, -phase * 0.55 + 1.1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  drawParticle(ctx, x, y, radius, pt) {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    if (pt.isDust) {
      ctx.globalAlpha = alpha * 0.52;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sleek bright directional arcade spark streak
      ctx.globalAlpha = alpha;
      const tailX = x + (pt.vx < 0 ? -radius * 3.1 : radius * 2.2);
      const tailY = y + radius * 1.4;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.8, radius * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.4, radius * 0.52), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawKart(ctx, k, x, groundY, hopPx, width, clipY, engine) {
    if (width < 5 || groundY - width > clipY) return;
    const h = width * 0.62;
    const cy = groundY - hopPx;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, clipY);
    ctx.clip();

    // 1. Dynamic ground shadow
    const shadowScale = Math.max(0.6, 1 - hopPx / (width * 1.4));
    ctx.fillStyle = 'rgba(10, 14, 28, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + 1, width * 0.54 * shadowScale, h * 0.2 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, cy);
    // Subtle chassis vibration & steering/drift roll + spinout wobble
    const vib = k.speed > 1000 ? Math.sin(engine.time * 48 + k.z * 0.02) * (width * 0.008) : 0;
    const spinSkew = k.spinTimer > 0 ? Math.sin(k.spinAngle) * 0.45 : 0;
    ctx.translate(0, vib);
    ctx.rotate(k.visualRoll * 0.34 + spinSkew);

    const w = width;
    const liv = k.livery;
    const steerShift = k.steer * w * 0.09;

    // 2. Front tires (slightly tucked behind sidepods)
    const fw = w * 0.14;
    const fh = h * 0.34;
    ctx.fillStyle = '#181b24';
    ctx.beginPath();
    ctx.roundRect(-w * 0.42 + steerShift * 0.5, -h * 0.58, fw, fh, fw * 0.25);
    ctx.roundRect(w * 0.42 - fw + steerShift * 0.5, -h * 0.58, fw, fh, fw * 0.25);
    ctx.fill();

    // 3. Sculpted lower chassis & sidepods
    ctx.fillStyle = liv.secondary;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.14);
    ctx.lineTo(-w * 0.34, -h * 0.64);
    ctx.lineTo(w * 0.34, -h * 0.64);
    ctx.lineTo(w * 0.42, -h * 0.14);
    ctx.closePath();
    ctx.fill();

    // Main painted aerodynamic bodywork
    const bodyGrad = ctx.createLinearGradient(-w * 0.4, -h * 0.72, w * 0.4, -h * 0.15);
    bodyGrad.addColorStop(0, liv.accent);
    bodyGrad.addColorStop(0.28, liv.primary);
    bodyGrad.addColorStop(1, liv.primary);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.38, -h * 0.2);
    ctx.lineTo(-w * 0.44, -h * 0.44);
    ctx.lineTo(-w * 0.24 + steerShift * 0.4, -h * 0.74);
    ctx.lineTo(w * 0.24 + steerShift * 0.4, -h * 0.74);
    ctx.lineTo(w * 0.44, -h * 0.44);
    ctx.lineTo(w * 0.38, -h * 0.2);
    ctx.closePath();
    ctx.fill();

    // Racing center stripe
    ctx.fillStyle = liv.accent;
    ctx.beginPath();
    ctx.moveTo(-w * 0.08 + steerShift * 0.3, -h * 0.72);
    ctx.lineTo(w * 0.08 + steerShift * 0.3, -h * 0.72);
    ctx.lineTo(w * 0.12, -h * 0.22);
    ctx.lineTo(-w * 0.12, -h * 0.22);
    ctx.closePath();
    ctx.fill();

    // 4. Chunky rear rubber tires with spinning tread bars
    const rw = w * 0.22;
    const rh = h * 0.48;
    const treadPhase = Math.floor(k.wheelSpin) % 2;
    for (const side of [-1, 1]) {
      const tx = side < 0 ? -w * 0.52 : w * 0.52 - rw;
      const ty = -rh + h * 0.04;
      ctx.fillStyle = '#151821';
      ctx.beginPath();
      ctx.roundRect(tx, ty, rw, rh, rw * 0.22);
      ctx.fill();

      // Tire specular edge & spinning tread bars
      ctx.fillStyle = treadPhase === 0 ? '#2f364a' : '#232838';
      ctx.fillRect(tx + rw * 0.16, ty + rh * 0.16, rw * 0.68, rh * 0.15);
      ctx.fillRect(tx + rw * 0.16, ty + rh * 0.54, rw * 0.68, rh * 0.15);

      // Drift spark glow directly at tire contact patch!
      if (k.drifting && k.driftTier > 0) {
        const sparkCol =
          k.driftTier === 3
            ? '#ff38f0'
            : k.driftTier === 2
              ? '#ff9d1c'
              : '#22e8ff';
        const glowR = rw * (0.42 + k.driftTier * 0.14);
        const sg = ctx.createRadialGradient(tx + rw * 0.5, -rh * 0.05, 1, tx + rw * 0.5, -rh * 0.05, glowR);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.45, sparkCol);
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(tx + rw * 0.5, -rh * 0.05, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Stylized Driver Torso & Rear-View Racing Helmet leaning into turn
    const leanX = steerShift * 0.85;
    // Racing suit shoulders + carbon collar
    ctx.fillStyle = liv.secondary;
    ctx.beginPath();
    ctx.ellipse(leanX, -h * 0.72, w * 0.2, h * 0.21, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = liv.accent;
    ctx.fillRect(leanX - w * 0.14, -h * 0.81, w * 0.28, h * 0.055);

    // Glossy rear helmet shell with 3D spherical gradient
    const headR = w * 0.155;
    const headY = -h * 0.95;
    const helmGrad = ctx.createRadialGradient(
      leanX - headR * 0.3, headY - headR * 0.35, headR * 0.12,
      leanX, headY, headR
    );
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(0.28, liv.helmet);
    helmGrad.addColorStop(1, liv.secondary);
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(leanX, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    // Bold top-to-back twin racing stripe
    ctx.fillStyle = liv.primary;
    ctx.fillRect(leanX - headR * 0.16, headY - headR * 0.96, headR * 0.32, headR * 1.48);

    // Rear helmet aerodynamic aero-fin & dark neck trim (reads unmistakably as rear-facing helmet!)
    ctx.fillStyle = liv.secondary;
    ctx.beginPath();
    ctx.roundRect(leanX - headR * 0.52, headY + headR * 0.34, headR * 1.04, headR * 0.34, headR * 0.15);
    ctx.fill();

    // Side visor wrap edge peeking on turn direction
    ctx.fillStyle = liv.visor;
    ctx.fillRect(leanX - headR * 0.98, headY - headR * 0.12, headR * 0.24, headR * 0.28);
    ctx.fillRect(leanX + headR * 0.74, headY - headR * 0.12, headR * 0.24, headR * 0.28);

    // Specular crown highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(leanX - headR * 0.34, headY - headR * 0.42, headR * 0.26, headR * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // 6. Aerodynamic Rear Spoiler Wing with Endplates
    const wingY = -h * 0.64;
    ctx.fillStyle = liv.secondary;
    ctx.fillRect(-w * 0.24, wingY, w * 0.06, h * 0.24);
    ctx.fillRect(w * 0.18, wingY, w * 0.06, h * 0.24);

    ctx.fillStyle = liv.primary;
    ctx.beginPath();
    ctx.roundRect(-w * 0.38, wingY - h * 0.11, w * 0.76, h * 0.15, h * 0.04);
    ctx.fill();

    // Spoiler endplates
    ctx.fillStyle = liv.accent;
    ctx.fillRect(-w * 0.4, wingY - h * 0.14, w * 0.05, h * 0.21);
    ctx.fillRect(w * 0.35, wingY - h * 0.14, w * 0.05, h * 0.21);

    // 7. Dual Chrome Exhaust Pipes & Tapered Nitro Afterburner Cones
    const pipeR = Math.max(2, w * 0.052);
    for (const side of [-1, 1]) {
      const ex = side * w * 0.16;
      const ey = -h * 0.24;
      ctx.fillStyle = '#9aa8c4';
      ctx.beginPath();
      ctx.arc(ex, ey, pipeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b1f2e';
      ctx.beginPath();
      ctx.arc(ex, ey, pipeR * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Flickering tapered dual nitro flame cones during boost or magnet draft!
      if (k.boostTimer > 0 || k.magnetTimer > 0) {
        const flicker = 0.88 + Math.sin(engine.time * 65 + side) * 0.18;
        const flH = h * (0.42 + (k.boostTimer > 0 ? 0.26 : 0.14)) * flicker;
        const flameOuter = k.magnetTimer > 0 && k.boostTimer <= 0 ? '#ff427b' : '#ff9d1c';
        const flameInner = k.boostTimer > 0 ? '#32f2ff' : '#fff6b3';

        ctx.fillStyle = flameOuter;
        ctx.beginPath();
        ctx.moveTo(ex - pipeR * 1.15, ey);
        ctx.lineTo(ex + pipeR * 1.15, ey);
        ctx.lineTo(ex, ey + flH);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = flameInner;
        ctx.beginPath();
        ctx.moveTo(ex - pipeR * 0.65, ey);
        ctx.lineTo(ex + pipeR * 0.65, ey);
        ctx.lineTo(ex, ey + flH * 0.66);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 8. Active PRISM SHIELD sleek translucent hexagonal energy aura
    if (k.shieldTimer > 0) {
      const sr = w * 0.62;
      const scy = -h * 0.56;
      const pulse = 0.92 + Math.sin(engine.time * 8) * 0.05;
      const shGrad = ctx.createRadialGradient(0, scy, sr * 0.42, 0, scy, sr * pulse);
      shGrad.addColorStop(0, 'rgba(46, 255, 155, 0.02)');
      shGrad.addColorStop(0.78, 'rgba(32, 227, 255, 0.18)');
      shGrad.addColorStop(1, 'rgba(184, 255, 221, 0.62)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.arc(0, scy, sr * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(184, 255, 221, 0.85)';
      ctx.lineWidth = Math.max(1.5, w * 0.018);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + engine.time * 0.9;
        const hx = Math.cos(a) * sr * 0.94;
        const hy = scy + Math.sin(a) * sr * 0.86;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // 9. Clean floating rival name badge for mid-range opponents
    if (!k.isPlayer && width > 56 && width < 260 && engine.state !== 'TITLE') {
      const badgeY = -h * 1.38;
      ctx.font = `800 ${Math.round(Math.max(10, width * 0.095))}px 'Avenir Next', system-ui, sans-serif`;
      const tw = ctx.measureText(k.name).width + 14;
      const th = Math.max(15, width * 0.14);
      ctx.fillStyle = 'rgba(14, 19, 36, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-tw * 0.5, badgeY - th * 0.5, tw, th, th * 0.5);
      ctx.fill();
      ctx.fillStyle = liv.primary;
      ctx.fillRect(-tw * 0.5 + 3, badgeY - th * 0.25, 4, th * 0.5);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(k.name, 2, badgeY + 0.5);
    }

    ctx.restore();
  }

  drawSpeedLines(ctx, W, H, engine) {
    const intensity = Math.min(1, engine.player.boostTimer * 0.85);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 245, 200, ${0.42 * intensity})`;
    ctx.lineWidth = 2.4;
    const cx = W * 0.5;
    const cy = H * 0.46;
    const rays = 26;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2 + Math.sin(engine.time * 18 + i) * 0.03;
      const r0 = 330 + ((i * 73 + Math.floor(engine.time * 900)) % 180);
      const r1 = r0 + 180 + (i % 3) * 55;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.65);
      ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * 0.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawConfetti(ctx, confetti) {
    ctx.save();
    for (const c of confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
    ctx.restore();
  }

  drawHUD(ctx, W, H, engine) {
    const p = engine.player;
    if (!p) return;

    ctx.save();

    // --- TOP-LEFT: Position Badge + Lap + Timer ---
    const rankColors = {
      1: ['#ffd94a', '#ff9b19'],
      2: ['#eef3ff', '#9eb0d1'],
      3: ['#ffb178', '#cc6b35'],
    };
    const [rTop, rBot] = rankColors[p.rank] || ['#4ad8ff', '#1b78d6'];

    // Glass panel
    ctx.fillStyle = 'rgba(13, 18, 36, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(22, 20, 266, 94, 16);
    ctx.fill();
    ctx.stroke();

    // Bold Position Text
    const posGrad = ctx.createLinearGradient(0, 32, 0, 92);
    posGrad.addColorStop(0, rTop);
    posGrad.addColorStop(1, rBot);
    ctx.fillStyle = posGrad;
    ctx.font = "italic 900 42px 'Avenir Next', 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ordinal(p.rank), 34, 60);

    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = "700 14px 'Avenir Next', system-ui, sans-serif";
    ctx.fillText('/ 6', 118, 72);

    // Vertical divider
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(148, 34, 1.5, 66);

    // Lap & Time
    ctx.fillStyle = '#ffe07d';
    ctx.font = "800 17px 'Avenir Next', system-ui, sans-serif";
    ctx.fillText(`LAP ${Math.min(p.lap, engine.track.laps)} / ${engine.track.laps}`, 164, 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = "700 18px 'SF Mono', ui-monospace, monospace";
    ctx.fillText(formatTime(engine.raceTime), 164, 76);

    ctx.fillStyle = 'rgba(205, 224, 255, 0.75)';
    ctx.font = "600 11px 'Avenir Next', system-ui, sans-serif";
    ctx.fillText(engine.track.name.toUpperCase(), 164, 98);

    // --- TOP-CENTER: Sleek Item Box Slot ---
    const slotW = 196;
    const slotH = 66;
    const slotX = W * 0.5 - slotW * 0.5;
    const slotY = 20;

    ctx.fillStyle = 'rgba(13, 18, 36, 0.76)';
    ctx.strokeStyle = p.item ? p.item.color : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = p.item ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotW, slotH, 16);
    ctx.fill();
    ctx.stroke();

    const displayItem =
      p.itemRouletteTimer > 0
        ? ITEM_LIST[Math.floor(engine.time * 18) % ITEM_LIST.length]
        : p.item;

    // Item icon well
    ctx.fillStyle = displayItem ? displayItem.color : 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.roundRect(slotX + 10, slotY + 10, 46, 46, 11);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (displayItem) {
      this.drawItemGlyph(ctx, displayItem.id, slotX + 33, slotY + 33, 15);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = "900 15px 'Avenir Next', system-ui, sans-serif";
      ctx.fillText(displayItem.name, slotX + 66, slotY + 28);
      ctx.fillStyle = displayItem.glow;
      ctx.font = "700 11px 'Avenir Next', system-ui, sans-serif";
      ctx.fillText(p.itemRouletteTimer > 0 ? 'ROLLING...' : 'PRESS [E] TO USE', slotX + 66, slotY + 47);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = "900 24px 'Avenir Next', system-ui, sans-serif";
      ctx.fillText('?', slotX + 33, slotY + 34);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.font = "800 13px 'Avenir Next', system-ui, sans-serif";
      ctx.fillText('ITEM SLOT', slotX + 66, slotY + 28);
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.font = "600 11px 'Avenir Next', system-ui, sans-serif";
      ctx.fillText('HIT PRISM CRATES', slotX + 66, slotY + 46);
    }

    // --- TOP-RIGHT: Live 2D Track Minimap ---
    this.drawMinimap(ctx, W - 178, 20, 156, 134, engine);

    // --- BOTTOM-RIGHT: Speedometer & 3-Tier Drift Charge Meter ---
    this.drawSpeedometer(ctx, W - 228, H - 106, 206, 86, p);

    // --- BOTTOM-LEFT: Compact Controls Pill ---
    ctx.fillStyle = 'rgba(13, 18, 36, 0.56)';
    ctx.beginPath();
    ctx.roundRect(22, H - 46, 354, 28, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 243, 255, 0.85)';
    ctx.font = "700 11.5px 'Avenir Next', system-ui, sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD / ARROWS  Drive   •   SPACE  Drift   •   E  Item   •   P  Pause', 36, H - 32);

    // --- CENTER EVENT BANNER (Countdown / Drift Boost / Final Lap) ---
    if (engine.banner.timer > 0 && engine.banner.text) {
      const alpha = Math.min(1, engine.banner.timer * 2.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const by = engine.state === 'COUNTDOWN' ? H * 0.41 : H * 0.21;
      ctx.font = "italic 900 54px 'Avenir Next', system-ui, sans-serif";
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(12, 16, 32, 0.85)';
      ctx.strokeText(engine.banner.text, W * 0.5, by);
      ctx.fillStyle = engine.banner.color;
      ctx.fillText(engine.banner.text, W * 0.5, by);

      if (engine.banner.sub) {
        ctx.font = "800 16px 'Avenir Next', system-ui, sans-serif";
        ctx.lineWidth = 4;
        ctx.strokeText(engine.banner.sub, W * 0.5, by + 36);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(engine.banner.sub, W * 0.5, by + 36);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawItemGlyph(ctx, itemId, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;

    if (itemId === 'SOLAR_BOOST') {
      // Lightning / double chevron flame
      ctx.beginPath();
      ctx.moveTo(2, -r);
      ctx.lineTo(-r * 0.65, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-2, r);
      ctx.lineTo(r * 0.65, -2);
      ctx.lineTo(0, -2);
      ctx.closePath();
      ctx.fill();
    } else if (itemId === 'PULSE_ORB') {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r * 0.36, -0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (itemId === 'PRISM_SHIELD') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        const px = Math.cos(a) * r * 0.85;
        const py = Math.sin(a) * r * 0.85;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === 'SLICK_TRAP') {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.quadraticCurveTo(r * 0.85, r * 0.1, 0, r * 0.85);
      ctx.quadraticCurveTo(-r * 0.85, r * 0.1, 0, -r * 0.88);
      ctx.fill();
    } else {
      // MAGNET_DRAFT horseshoe wave
      ctx.beginPath();
      ctx.arc(0, -1, r * 0.66, Math.PI, 0);
      ctx.stroke();
      ctx.fillRect(-r * 0.78, -1, r * 0.28, r * 0.72);
      ctx.fillRect(r * 0.5, -1, r * 0.28, r * 0.72);
    }

    ctx.restore();
  }

  drawMinimap(ctx, x, y, w, h, engine) {
    const mm = engine.track.minimap;
    const pad = 18;
    const drawW = w - pad * 2;
    const drawH = h - pad * 2;

    ctx.save();
    ctx.fillStyle = 'rgba(13, 18, 36, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();

    // Circuit track path
    ctx.beginPath();
    mm.polyline.forEach((pt, idx) => {
      const px = x + pad + pt.x * drawW;
      const py = y + pad + pt.y * drawH;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Start/finish marker dot
    const sPt = mm.points[0];
    ctx.fillStyle = '#ff4268';
    ctx.fillRect(x + pad + sPt.x * drawW - 4, y + pad + sPt.y * drawH - 4, 8, 8);

    // Draw all 6 karts (AI first, player on top with crisp halo)
    const ordered = [...engine.karts].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : 0));
    for (const k of ordered) {
      const idx = Math.floor(k.z / SEGMENT_LENGTH) % mm.points.length;
      const pt = mm.points[idx];
      const kx = x + pad + pt.x * drawW;
      const ky = y + pad + pt.y * drawH;

      if (k.isPlayer) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(kx, ky, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = k.livery.primary;
        ctx.beginPath();
        ctx.arc(kx, ky, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = k.livery.primary;
        ctx.beginPath();
        ctx.arc(kx, ky, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawSpeedometer(ctx, x, y, w, h, p) {
    const kmh = Math.round((p.speed / p.maxSpeed) * 218);

    ctx.save();
    ctx.fillStyle = 'rgba(13, 18, 36, 0.76)';
    ctx.strokeStyle = p.boostTimer > 0 ? '#ffcf40' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = p.boostTimer > 0 ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();

    // Numeric speed readout
    ctx.fillStyle = p.boostTimer > 0 ? '#ffdf6b' : '#ffffff';
    ctx.font = "italic 900 38px 'Avenir Next', system-ui, sans-serif";
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(kmh), x + w - 58, y + 34);

    ctx.fillStyle = 'rgba(205, 224, 255, 0.72)';
    ctx.font = "800 12px 'Avenir Next', system-ui, sans-serif";
    ctx.textAlign = 'left';
    ctx.fillText('KM/H', x + w - 50, y + 40);

    // Speed bar
    const barX = x + 16;
    const barY = y + 58;
    const barW = w - 32;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 8, 4);
    ctx.fill();

    const fillRatio = Math.min(1, p.speed / (p.maxSpeed * 1.32));
    const speedGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    speedGrad.addColorStop(0, '#22e8ff');
    speedGrad.addColorStop(0.65, '#ffcf40');
    speedGrad.addColorStop(1, '#ff3878');
    ctx.fillStyle = speedGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(4, barW * fillRatio), 8, 4);
    ctx.fill();

    // 3-Tier Drift Turbo Charge Indicator
    const tierColors = ['#22e8ff', '#ff9d1c', '#ff38f0'];
    const segW = (barW - 10) / 3;
    for (let t = 0; t < 3; t++) {
      const lit = p.drifting && p.driftTier >= t + 1;
      ctx.fillStyle = lit ? tierColors[t] : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(barX + t * (segW + 5), barY + 12, segW, 6, 3);
      ctx.fill();
    }

    ctx.restore();
  }
}
