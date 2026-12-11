# LAGSTEP — Production 3D Asset Pack (glTF / GLB)

Stylized low-poly neo-noir 3D asset pack created in **Blender 5.3.0** for **LAGSTEP**, a top-down/isometric puzzle game where the player steers a glowing cyan Orb and a human Runner follows the Orb's exact path 2 seconds later.

All assets are exported in binary glTF 2.0 (`.glb`), Y-up, meters scale, PBR Principled BSDF materials, and re-import verified in Blender ([qa_report.json](./qa_report.json)).

---

## Preview Renders

- **Runner Turnaround (1920×1080 Eevee)**: [preview_runner.png](./preview_runner.png)
- **7×7 Isometric Demo Room (1920×1080 Eevee)**: [preview_room.png](./preview_room.png)
- **Editable Blender Source Files**:
  - `../lagstep.blend` (complete 7×7 demo room, lighting, orthographic isometric camera, imported runner & orb)
  - `../runner.blend` (humanoid character, 29-bone rig, 6 actions, turnaround rig)

---

## Asset Inventory & Verified QA Metrics

Measured by automated glTF re-import verification (`tools/blender/lagstep/verify_exports.py` → `qa_report.json`):

| File | Size | Triangles | Bones | Dimensions (W × D × H, m) | Materials | Animation Clips (30 FPS) |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| `runner.glb` | 321.7 KB | 5,204 | 29 | 1.90 × 2.00 × 2.77 *(animated bounds; 1.80 m standing height)* | 5 | `Idle`, `Run`, `Hit_Laser`, `Hit_Blade`, `PickUp_Key`, `Victory` |
| `orb.glb` | 47.6 KB | 800 | 0 | 0.75 × 0.75 × 0.50 *(~0.50 m core + orbit ring)* | 3 | `Orb_Float`, `Orb_Pulse`, `Orb_ParticleRingAction` |
| `lagstep_room_demo.glb` | 1,019.6 KB | 19,432 | 29 | 7.17 × 7.50 × 4.22 | 19 | All 15 combined scene clips |
| `room/SM_FloorTile.glb` | 6.6 KB | 120 | 0 | 0.98 × 0.98 × 0.12 | 2 | — |
| `room/SM_FloorTile_Worn.glb` | 9.7 KB | 180 | 0 | 0.98 × 0.98 × 0.13 | 2 | — |
| `room/SM_WallStraight.glb` | 12.2 KB | 240 | 0 | 1.00 × 0.30 × 3.00 | 2 | — |
| `room/SM_WallCorner.glb` | 9.6 KB | 180 | 0 | 0.67 × 0.67 × 3.04 | 2 | — |
| `room/SM_WallWithDoorFrame.glb` | 9.6 KB | 180 | 0 | 1.00 × 0.30 × 3.00 | 2 | — |
| `room/SM_LaserEmitter.glb` | 15.8 KB | 224 | 0 | 0.34 × 0.40 × 1.14 | 3 | — |
| `room/SM_LaserBeam.glb` | 4.7 KB | 36 | 0 | 0.06 × 3.00 × 0.06 | 1 | `Laser_On`, `Laser_Off` |
| `room/SM_SpinningBlade.glb` | 24.1 KB | 376 | 0 | 1.34 × 1.34 × 0.22 | 2 | `Blade_Spin` |
| `room/SM_Key.glb` | 92.4 KB | 1,332 | 0 | 0.35 × 0.07 × 0.65 | 1 | `Key_Bob` |
| `room/SM_ExitDoor.glb` | 17.7 KB | 300 | 0 | 0.98 × 0.32 × 3.22 | 3 | `Door_Locked`, `Door_Open` |
| `room/SM_Crate.glb` | 9.7 KB | 180 | 0 | 0.80 × 0.80 × 0.76 | 2 | — |
| `room/SM_Pillar.glb` | 9.7 KB | 180 | 0 | 0.58 × 0.58 × 3.00 | 2 | — |

### Budget Compliance
- **Runner**: 5,204 tris (< 8,000), 321.7 KB (< 1.5 MB), 5 PBR materials (≤ 5), 29 bones (humanoid + 4-bone scarf chain), 6 separate 30 FPS actions.
- **Orb**: 800 tris, 47.6 KB (< 300 KB), emissive cyan core + translucent outer shell + 10 orbiting low-poly particles.
- **Modular Room Kit**: Every piece is 36–1,332 tris (< 1,500 tris each), snapped to a **1.0 m grid** with **3.0 m wall height**.

---

## Color Palette (Neo-Noir Low-Poly)

| Role | Hex | Usage |
| --- | --- | --- |
| Vault Floor / Deep Navy | `#141B2D` / `#0B1020` | Floor tiles, ambient backdrop |
| Wall Slate & Trim | `#1E2842` / `#2A3654` | Modular walls, pillars, crates |
| Glowing Orb & Trail | `#3AD6E8` | Orb core, chest orb-link light, 2-second trail |
| Runner Adventure Jacket | `#E87A24` | Stylized hooded/collared jacket |
| Runner Scarf | `#C83238` | 4-bone secondary-motion neck scarf |
| Runner Trousers | `#20324E` | Dark blue utility trousers |
| Laser Hazard | `#FF3B4E` | Active laser beam & emitter lens |
| Collectible Key | `#F0C24B` | Metallic gold rotating key |
| Exit Portal | `#2FD39A` | Unlocked exit glow |

---

## Three.js Integration Example (`GLTFLoader` + `AnimationMixer`)

```ts
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

async function loadLagstepActor(url: string, scene: THREE.Scene) {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  scene.add(root);

  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  return { root, mixer, actions };
}

// Example usage in your render loop:
const runner = await loadLagstepActor('/lagstep/export/runner.glb', scene);
const orb = await loadLagstepActor('/lagstep/export/orb.glb', scene);

runner.actions['Run']?.play();
orb.actions['Orb_Float']?.play();
orb.actions['Orb_Pulse']?.play();

// Switch runner state cleanly with cross-fade:
function playRunnerState(next: 'Idle' | 'Run' | 'Hit_Laser' | 'Hit_Blade' | 'PickUp_Key' | 'Victory', current: string) {
  const prevAction = runner.actions[current];
  const nextAction = runner.actions[next];
  if (!nextAction) return;
  if (next === 'Hit_Laser' || next === 'Hit_Blade' || next === 'PickUp_Key') {
    nextAction.setLoop(THREE.LoopOnce, 1);
    nextAction.clampWhenFinished = true;
  }
  nextAction.reset().fadeIn(0.15).play();
  prevAction?.fadeOut(0.15);
}

// Inside requestAnimationFrame(dt):
// runner.mixer.update(dt);
// orb.mixer.update(dt);
```

---

## Rebuilding Assets from Source Scripts

All assets are reproducibly generated from Python scripts in `tools/blender/lagstep/`:

```powershell
blender --background --python tools/blender/lagstep/build_runner.py
blender --background --python tools/blender/lagstep/build_orb_and_room.py
blender --background --python tools/blender/lagstep/verify_exports.py
```
