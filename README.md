# Solaris GP: Apex

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)'s **"Make the best kart racer game"** bounty (`best-kart-racer-game-20261222-1600`).

![Solaris GP: Apex — Sunset Marina Viaduct Grid Launch](screenshots/1-grid.jpg)

## Overview

**Solaris GP: Apex** is a 100% offline **3D PBR WebGL (`Three.js` + custom GLSL shaders)** arcade kart racer architected into 12 clean, single-purpose ES modules. Master inside apex racing lines, discover elevated **branching jump shortcuts** on all 4 circuits, swing races with **position-weighted comeback items**, carve **3-tier intent drifts**, and recover cleanly from **exact single-360° spin hits**.

### Key Features
- **4 Original 3D Circuits with Discoverable Branching Shortcuts** (*Sunset Marina Viaduct*, *Neon Rain Expressway*, *Alpine Aurora Pass*, *Caldera Magma Run*): High-contrast raised apex kerbs, custom GLSL ocean waves / molten lava / shimmering aurora curtains / scrolling boost chevrons, and 2 playable elevated shortcut jump ramps per circuit (also marked as dashed gold paths on the live minimap).
- **Sculpted Aerodynamic 3D Karts & 8 Color-Distinct Racers**: Extruded beveled monocoque chassis, front wishbone suspension, double-plane rear wings, colored alloy rims, steering driver arms & visored helmets, and orbiting 3D golden stars on single-spin hits.
- **3-Tier Intent Drift, Apex Grip Bonus & Readable Boost**: Tap `Space`/`Shift` to hop and charge **Cyan → Gold → Magenta** mini-turbos, hug inside apexes for exit speed, draft slipstreams to fuel **Solar Overdrive (`F`/`Q`)**, and feel crisp FOV + plasma flame boost surges.
- **Comeback Item System & Pre-Impact Telegraphing**: Position-weighted items (`SOLAR_SURGE ×2`, `SLIP_MAGNET`, homing `PULSE_ORB` with 3D lock-on trajectory arc, `CRYO_MINE`, `AEGIS_DOME`, `EMP_RING`) plus a live `! INCOMING ORB` HUD telegraph pill and exact single-360° spin recovery with post-hit invulnerability.
- **Clean 12-Module ES Architecture**: `tracks.js`, `physics.js`, `items.js`, `ai.js`, `shaders.js`, `textures.js`, `karts3d.js`, `world3d.js`, `hud.js`, `audio.js`, `race.js`, `main.js`.

## Controls

| Action | Keys |
| :--- | :--- |
| Drive / Steer / Brake | `W` `A` `S` `D` or `Arrow Keys` |
| Hop & 3-Tier Intent Drift | `Space` or `Shift` |
| Use Held Comeback Item | `E`, `X`, `Enter`, or HUD Click |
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
MAKEFUN_OUTPUT_DIR=./out bun main.ts
```

## License

MIT License — see [LICENSE](./LICENSE).
