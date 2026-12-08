# JetBrains AI-Powered Workflow Story — Building Sightline Zero

> Submission companion for the **Best AI-Powered Workflow Story ($1,000 Bonus Category)** at Cloud9 × JetBrains: Sky's The Limit Hackathon 2026.

## How JetBrains Tooling Accelerated Solo Delivery

Building a real-time 2D raycasting engine, a multi-format GRID `.jsonl` normalizer, and a 60fps tactical coaching sandbox as a solo developer required tight feedback loops between geometry math, TypeScript types, and UI rendering:

1. **Workspace & Type-Safe Architecture in JetBrains WebStorm:**
   - Pre-configured shared run configurations in `.idea/runConfigurations/Dev_Server.xml` and `.idea/runConfigurations/Unit_Tests.xml` allowed instant switching between live Canvas debugging and `node --test` geometry assertions without leaving the IDE.
   - Strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) caught angle-wrapping and coordinate-normalization edge cases immediately as edits were made.
2. **Test-First Computational Geometry Iteration (Junie / AI Coding Workflow):**
   - Instead of eyeballing whether a smoke dome "looked" like it blocked an Operator sightline, we paired `src/engine/raycast.ts` with deterministic unit assertions in `test/engine.test.ts` verifying Shoelace polygon area reduction (`>= 50%` neutralized when smoking Ascent A Main) and wall-aware `hasLineOfSight` flash occlusion.
3. **Schema-Resilient GRID `.jsonl` Ingestion:**
   - Real GRID match feeds vary between nested `events[]` envelopes and flat event lines with raw game-world coordinates (`-4000..8000`). Using automated test fixtures inside JetBrains test runner, we verified automatic bounding-box normalization into the `0..1000` tactical canvas space in under 5ms.
