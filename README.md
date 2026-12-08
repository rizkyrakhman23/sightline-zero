# SIGHTLINE ZERO — Spatial Raycast Operator Profiler & Counter-Strat Engine

> Built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026**
> **Category 1:** VALORANT / Game Changers — Tactical Scouting, Utility Placement & Operator Profiler
> **Bonus Category:** Best AI-Powered Workflow Story (JetBrains WebStorm + Junie)

**Sightline Zero** replaces static esports spreadsheets and generic AI chatbots with a **60fps 2D Computational-Geometry Visibility-Polygon Raycaster** and **Interactive Counter-Strat Sandbox** built specifically for Cloud9 VALORANT & Game Changers coaching staff.

## Why Sightline Zero Stands Out
1. **True 2D Visibility-Polygon Raycasting (`src/engine/raycast.ts`):** Reconstructs tactical wall segments for **Ascent**, **Haven**, and **Bind** and casts exact visibility rays from enemy Operator coordinates. Dropping a Cloud9 Smoke on the live canvas mathematically slices the Operator's visibility polygon using 14-gon smoke occlusion and computes the exact **Sightline Neutralized %** via Shoelace polygon area integration.
2. **Interactive Counter-Strat Sandbox (`src/components/TacticalCanvas.tsx`):** Coaches don't just read past stats — they drop **C9 Smokes**, **Pop-Flashes** (verified with wall-aware `hasLineOfSight`), **Recon Darts**, or click **Auto-Counter Op** to test counter-setups directly on top of opponent GRID match data.
3. **Official GRID `.jsonl` Event Stream Parser (`src/engine/gridParser.ts`):** Ships with 3 rich VCT / Game Changers multi-round datasets and accepts drag-and-drop / upload of official GRID `.jsonl` files with automatic coordinate normalization.
4. **Operator Tendency Profiler & Utility Waste Auditor (`src/engine/analytics.ts`):** Quantifies Op buy triggers (`bank >= $4,700`), mean early-peek timings, post-shot reposition rates, double-smoke overlap waste, uncapitalized flashes, and exports a 1-click Markdown **Cloud9 Anti-Strat Briefing**.

## Quick Start (Local & JetBrains WebStorm)
```bash
npm install
npm run test:unit   # Runs 4 deterministic geometry, GRID parser, and analytics tests
npm run dev         # Starts Vite live dev server
npm run build       # Strict TypeScript check + production bundle
```

Ready-to-use JetBrains WebStorm Run Configurations are included under `.idea/runConfigurations/` (`Dev_Server.xml` and `Unit_Tests.xml`). See [JETBRAINS_WORKFLOW.md](./JETBRAINS_WORKFLOW.md) for the full JetBrains + Junie engineering workflow story.
