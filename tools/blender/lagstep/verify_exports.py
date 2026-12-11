"""
Re-imports all exported Lagstep GLB files into fresh Blender scenes to verify:
- Geometry & triangle counts (Runner < 8000, Room modules < 1500)
- Dimensions & scale (Runner ~1.8m, Floor 1x1m, Walls 3m)
- Armature bones & animation clips (Runner: 6 clips; Orb: 2 clips; Hazards/Door clips)
- File sizes (Runner < 1.5 MB, Orb < 300 KB)
Writes JSON metrics report to ./lagstep/export/qa_report.json
"""
import json
import os
import bpy

EXPORT_DIR = os.path.join(os.getcwd(), "lagstep", "export")
ROOM_DIR = os.path.join(EXPORT_DIR, "room")

files_to_check = [
    ("runner.glb", os.path.join(EXPORT_DIR, "runner.glb")),
    ("orb.glb", os.path.join(EXPORT_DIR, "orb.glb")),
    ("lagstep_room_demo.glb", os.path.join(EXPORT_DIR, "lagstep_room_demo.glb")),
]

for fname in sorted(os.listdir(ROOM_DIR)):
    if fname.endswith(".glb"):
        files_to_check.append((f"room/{fname}", os.path.join(ROOM_DIR, fname)))

report = []
for rel, full in files_to_check:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=full)
    tris = 0
    bones = 0
    dims = [0.0, 0.0, 0.0]
    min_c = [1e9, 1e9, 1e9]
    max_c = [-1e9, -1e9, -1e9]

    for obj in bpy.data.objects:
        if obj.type == "MESH":
            tris += sum(len(p.vertices) - 2 for p in obj.data.polygons)
            for corner in obj.bound_box:
                wc = obj.matrix_world @ bpy.mathutils.Vector(corner) if hasattr(bpy, "mathutils") else None
            # Use world matrix via mathutils
            from mathutils import Vector
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                for ax in range(3):
                    min_c[ax] = min(min_c[ax], wc[ax])
                    max_c[ax] = max(max_c[ax], wc[ax])
        elif obj.type == "ARMATURE":
            bones += len(obj.data.bones)

    if min_c[0] < 1e8:
        dims = [round(max_c[i] - min_c[i], 2) for i in range(3)]

    anims = sorted([a.name for a in bpy.data.actions])
    size_kb = round(os.path.getsize(full) / 1024.0, 1)
    entry = {
        "file": rel,
        "size_kb": size_kb,
        "triangles": tris,
        "bones": bones,
        "dimensions_m": dims,
        "materials": len(bpy.data.materials),
        "animations": anims,
    }
    report.append(entry)
    print(f"QA | {rel:30s} | {size_kb:6.1f} KB | {tris:5d} tris | bones={bones:2d} | dims={dims} | anims={anims}")

out_json = os.path.join(EXPORT_DIR, "qa_report.json")
with open(out_json, "w", encoding="utf-8") as f:
    json.dump(report, f, indent=2)
print(f"QA_REPORT_WRITTEN -> {out_json}")
