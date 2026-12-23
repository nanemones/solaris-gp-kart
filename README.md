# Solaris GP: Overdrive

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)'s **"Make the best kart racer game"** bounty (`best-kart-racer-game-20261222-1600`).

![Solaris GP: Overdrive — Sunset Marina Viaduct Starting Grid](screenshots/1-grid.jpg)

## Overview

**Solaris GP: Overdrive** is a 100% offline **3D PBR WebGL (`Three.js`)** arcade kart racer featuring 4 distinct 3D closed-loop spline worlds, 8 articulated 3D racers, a signature **Solar Slipstream & Overdrive** system, 6 original tactical items, procedural offscreen-Canvas PBR textures, and a synthesized Web Audio API sound engine.

### Key Features
- **4 Original 3D Closed-Loop Worlds** built from smooth banked `THREE.CatmullRomCurve3` splines with elevation viaducts, raised striped curbs, glowing boost pads, and **Solar Apex Gates**:
  - **Sunset Marina Viaduct** — Golden-hour sunset sky, sparkling turquoise ocean bay, architectural grandstands, red/white coastal lighthouse, 3D palm trees, and luxury yachts.
  - **Neon Rain Expressway** — Cyberpunk midnight skyway with glowing magenta & cyan light arches, wet specular carbon asphalt, illuminated skyscrapers, and diagonal 3D rain streaks.
  - **Alpine Aurora Pass** — Polar twilight mountain circuit beneath glowing emerald & violet 3D aurora borealis curtains, snow-capped peaks, frosted pine trees, and crystal ice-bridge arches.
  - **Caldera Magma Run** — Dramatic volcanic obsidian skybridge suspended over a glowing molten lava sea with volcanic rib arches, basalt spires, and rising golden embers.
- **Hop & 3-Tier Drift Mini-Turbo (`Space` / `Shift`)**: Carve corners to charge **Cyan → Gold → Magenta** rear-tire spark tiers and release for blistering mini-turbos.
- **Signature Solar Slipstream & Overdrive (`F` / `Q`)**: Draft in rivals' slipstreams via a live glowing golden tether, thread **Solar Apex Gates**, and chain drift turbos to fill the **Solar Overdrive Core** to 100% — unleashing +35% speed, dynamic FOV kick, twin plasma energy rings, and an automatic shield aura.
- **6 Original 3D Items**: Smash rotating holographic `?` prism crates for **Solar Surge**, **Pulse Orb** (homing dual-ring plasma projectile), **Cryo Mine**, **Aegis Dome** (translucent hexagonal 3D energy sphere), **Slip Magnet**, and **EMP Ring** (expanding 3D shockwave).
- **8 Articulated 3D Karts & Full Championship Modes**: Battle 7 named AI rivals (*Valkyrie*, *Cobalt*, *Verdant*, *Nova*, *Blaze*, *Zephyr*, *Onyx*) across **Grand Prix Cup**, **Single Race**, **Time Trial**, and **Mirror Mode**, with 4 selectable player liveries, rotating/steering wheels, leaning driver helmets, live broadcast HUD, 2D vector speedometer, and real-time 8-racer minimap.
- **Procedural Web Audio API Synth**: RPM-modulated dual-oscillator kart engine, solar turbine whine, drift tire screech, Overdrive power chord, subtle synthwave pulse, item cues, and victory fanfare (toggle with `M`).

## Controls

| Action | Keys |
| :--- | :--- |
| Drive / Steer / Brake | `W` `A` `S` `D` or `Arrow Keys` |
| Hop & 3-Tier Drift Turbo | `Space` or `Shift` |
| Use Held Item | `E`, `X`, `Enter`, or HUD Click |
| Activate Solar Overdrive | `F`, `Q`, or HUD Click |
| Pause / Resume | `P` or `Esc` |
| Quick Restart | `R` |
| Toggle Audio | `M` |

## Play Locally

Requires Node.js 22+ (or Bun):

```bash
node serve.ts
```

Then open `http://127.0.0.1:8080` in your browser.

## Build Deterministic Dossier

```bash
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

## License

MIT License — see [LICENSE](./LICENSE).
