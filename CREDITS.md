# Asset & Library Credits — Halfsight Visual Upgrade

All 3D geometry, PBR surface maps, IBL lighting probes, character rig parts, and sound effects for **Halfsight** are **100% procedurally generated in-browser** with zero external binary asset downloads (`0 MB` added download size, CC0 / original project code).

## Procedural Visual & Audio Assets (Original / Project-Authored)

| Asset | Implementation | License |
|---|---|---|
| Architectural Concrete Panel PBR Maps (Albedo, Bump, Roughness) | `src/lib/halfsight/visuals/pbrTextures.ts` (`createWallMaps`) | Original / Project License |
| Worn Architectural Floor Tile PBR Maps (Albedo, Bump, Roughness) | `src/lib/halfsight/visuals/pbrTextures.ts` (`createFloorMaps`) | Original / Project License |
| Hazard Warning Chevron & Floor Scuff Decals | `src/lib/halfsight/visuals/pbrTextures.ts` (`createWarningDecalMap`, `createScuffDecalMap`) | Original / Project License |
| Procedural PMREM Studio/Vault IBL Probe | `src/lib/halfsight/visuals/pbrTextures.ts` (`createProceduralPmremEnv`) | Original / Project License |
| Articulated Humanoid Explorer 3D Rig & Animation State Machine | `src/components/halfsight/HalfsightCharacter3D.tsx` | Original / Project License |
| Modular Biome Architecture, Hazards, Lamps, Fans & Exit Portal | `src/lib/halfsight/core/biomes.ts`, `src/components/halfsight/HalfsightWorld3D.tsx` | Original / Project License |
| Procedural Web Audio API Sound Synthesizer | `src/lib/halfsight/audio.ts` | Original / Project License |

## Open-Source Libraries Used

| Library | Role | License |
|---|---|---|
| Three.js | WebGL / PBR 3D rendering engine | MIT |
| @react-three/fiber | React renderer for Three.js | MIT |
| @react-three/drei | 3D helpers (`Html` overlays) | MIT |
| @react-three/postprocessing & postprocessing | ACES tone mapping, Bloom, Vignette, Noise, ChromaticAberration | MIT / Zlib |
| Zustand | Client state management | MIT |
| Socket.IO | Real-time multiplayer transport | MIT |
| Lucide React | Vector UI icons | ISC |
