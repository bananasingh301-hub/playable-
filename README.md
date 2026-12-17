# Skyhearth — Tri-Frontier Survival Builder

A stylized 3D survival and home-building game built with **Three.js + Vite** and ready for **YouTube Playables** (9:16 mobile & 16:9 desktop).

## Core Gameplay
You start on a small central rock with a **Stone Axe**, surrounded by three interconnected frontiers:
- **Deep Forest (NW):** Chop trees to clear paths; felled logs snap into **Log Palisade Walls** that block Forest Lurkers, and **Lantern Posts** permanently push back shadow fog.
- **Great Desert (NE):** Dig layered sand mounds for buried iron & quartz while managing **Sand Vibration**—lay **Silent Stone Slabs** to mask your footsteps from tunneling **Sandworms**.
- **Sunken Sea (South):** Build **Anchored Timber Piers** (using Forest wood + Desert iron) and dash onto exposed wrecks during **Low Tide** to salvage Coral Resin before the tide rises and **Sea Serpents** strike.

Every haul upgrades your **Central Skyhearth Home** across 5 architectural stages until you collect all 3 frontier relics and **lift your entire home into the sky**.

## Run Locally
```bash
npm install
npm run dev
```

## Build for YouTube Playables
```bash
npm run build
```
The self-contained bundle is emitted to `dist/` with relative asset paths (`base: './'`) and automatic `ytgame` SDK hooks (`src/sdk/ytgame.js`) with a `localStorage` fallback.
