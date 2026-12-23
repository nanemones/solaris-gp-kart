# Solaris GP: Apex

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nanemones/solaris-gp-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?ref=ks3hjavk)'s **"Make the best kart racer game"** bounty (`best-kart-racer-game-20261222-1600`).

![Solaris GP: Apex — Sunset Marina Viaduct Grid Launch](screenshots/1-grid.jpg)

## Overview

**Solaris GP: Apex** is a 100% offline **3D PBR WebGL (`Three.js` + custom GLSL shaders)** arcade kart racer cleanly architected into **13 single-purpose ES modules** (with 100% of source included in `dossier.json`). Master 24 named signature corners, discover 8 playable branching jump shortcuts across 4 sculpted 3D worlds, race a translucent **Time Trial Ghost Kart**, swing races with position-weighted comeback items, carve 3-tier intent drifts, and recover cleanly from exact single-360° spin hits.

### Key Features
- **4 Sculpted 3D Worlds with 8 Playable Shortcuts & 24 Named Corners**:
  - **Sunset Marina Viaduct** — GLSL ocean waves with golden sunset reflection, cable-stayed suspension towers with golden cables, Mediterranean cliff villas, coastal lighthouse, 8-frond drooping palms & yachts.
  - **Neon Rain Expressway** — Wet specular asphalt with rain-spray mist behind drifting karts, glowing `APEX GP` / `SOLAR` / `DRIFT` holographic billboards, rooftop spires, neon arches & diagonal rain streaks.
  - **Alpine Aurora Pass** — Dual-curtain GLSL emerald/violet northern lights, multi-ridge snow-capped peaks, warm-lit wooden alpine chalet lodges, snow-laden pines & illuminated `FINISH` gantry.
  - **Caldera Magma Run** — GLSL molten lava sea, clustered hexagonal basalt cliffs with glowing orange magma waterfalls, iron-truss volcanic viaduct ribs & rising embers.
- **Sculpted 3D Karts & Grounded Contact Shadows**: Extruded beveled monocoque hulls, front wishbone suspension, double-plane rear wings, colored brake calipers, glossy visored F1 helmets, afterburner bloom halos, grounded radial contact shadows, and orbiting golden stars on single-spin hits.
- **Feel, Comebacks & Telegraphing**: Hop + 3-tier intent drift (**Cyan → Gold → Magenta**), inside-apex grip bonus, Solar Slipstream & Overdrive (`F`/`Q`), position-weighted comeback items (`SOLAR_SURGE ×2`, `SLIP_MAGNET`, homing `PULSE_ORB` with 3D trajectory arc, `CRYO_MINE`, `AEGIS_DOME`, `EMP_RING`), `! INCOMING ORB` HUD telegraph pill, and exact single-360° spin recovery.
- **Clean 13-Module ES Architecture**: `tracks.js`, `physics.js`, `items.js`, `ai.js`, `shaders.js`, `textures.js`, `karts3d.js`, `biomes3d.js`, `world3d.js`, `hud.js`, `audio.js`, `race.js`, `main.js`.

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
