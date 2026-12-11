"""
Lagstep Asset 1: Stylized Low-Poly Neo-Noir Human Male Runner
- Height: 1.80 m, athletic human proportions (head ~1/7.5 height), < 8,000 triangles
- 5 shared Principled BSDF PBR materials (<= 5 max):
  1. Mat_Runner_SkinHair (skin/face/eyes vertex-colored or dedicated)
  2. Mat_Runner_Jacket (orange adventure jacket + collar + pockets)
  3. Mat_Runner_Scarf (crimson red multi-segment scarf)
  4. Mat_Runner_Gear (dark blue trousers, boots, belt, fingerless gloves, hair)
  5. Mat_Runner_CyanLight (emissive cyan orb-link chest beacon)
- Full 26-bone humanoid armature (Root, Hips, Spine1-3, Neck, Head, Shoulder/UpperArm/LowerArm/Hand/Finger L/R,
  UpperLeg/LowerLeg/Foot/Toe L/R) + 4-bone Scarf chain (Scarf_1..4)
- Deterministic, clean anatomical vertex weights (zero bone-heat failure)
- 6 separate 30 FPS Actions exported as independent glTF animation clips:
  Idle, Run (24f loop), Hit_Laser, Hit_Blade, PickUp_Key, Victory
- Renders front/side/back turnaround to ./lagstep/export/preview_runner.png
- Exports ./lagstep/export/runner.glb and saves ./lagstep/runner.blend
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

OUT_ROOT = os.path.join(os.getcwd(), "lagstep")
EXPORT_DIR = os.path.join(OUT_ROOT, "export")
os.makedirs(EXPORT_DIR, exist_ok=True)

scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.fps = 30


def make_mat(name, color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


# Strictly 5 PBR materials (within the <= 5 material budget)
MAT_SKIN = make_mat("Mat_Runner_Skin", (0.86, 0.65, 0.52), roughness=0.48)
MAT_JACKET = make_mat("Mat_Runner_Jacket", (0.92, 0.40, 0.11), roughness=0.58, metallic=0.05)
MAT_SCARF = make_mat("Mat_Runner_Scarf", (0.78, 0.12, 0.16), roughness=0.72)
MAT_DARK = make_mat("Mat_Runner_DarkGear", (0.11, 0.16, 0.28), roughness=0.52, metallic=0.18)
MAT_CYAN = make_mat(
    "Mat_Runner_CyanLink",
    (0.23, 0.84, 0.91),
    roughness=0.18,
    metallic=0.2,
    emission=(0.23, 0.84, 0.91),
    emission_strength=4.5,
)

MATERIALS = [MAT_SKIN, MAT_JACKET, MAT_SCARF, MAT_DARK, MAT_CYAN]

# Build unified runner mesh via bmesh with exact per-part bone weighting tags
mesh = bpy.data.meshes.new("RunnerMeshData")
runner_obj = bpy.data.objects.new("SK_Runner", mesh)
bpy.context.collection.objects.link(runner_obj)

for m in MATERIALS:
    runner_obj.data.materials.append(m)

bm = bmesh.new()
# Track vertex index ranges -> primary bone name (and optional secondary blend)
part_weights = []


def add_bevel_box(center, size, mat_idx, bone_name, rot=(0, 0, 0), bevel=0.015):
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    mat_t = (
        Matrix.Translation(Vector(center))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    )
    bmesh.ops.transform(bm, matrix=mat_t, verts=verts)
    if bevel > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES")
    faces = {f for v in bm.verts for f in v.link_faces if all(fv in verts for fv in f.verts)}
    # Assign material to newly created faces using bounding proximity
    all_new_verts = set(verts)
    for f in bm.faces:
        if f.material_index == 0 and any(v in all_new_verts for v in f.verts):
            f.material_index = mat_idx
            f.smooth = True
    part_weights.append((list(all_new_verts), bone_name))


def add_limb_cyl(p0, p1, r0, r1, segs, mat_idx, bone_name, rings=4):
    """Creates a clean tapered cylindrical limb segment with edge loops for smooth bending."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    axis = v1 - v0
    length = axis.length
    if length < 1e-5:
        return
    z_dir = axis.normalized()
    up_ref = Vector((0, 1, 0)) if abs(z_dir.y) < 0.9 else Vector((1, 0, 0))
    x_dir = up_ref.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    ring_verts = []
    created = []
    for ri in range(rings + 1):
        t = ri / rings
        r = r0 + (r1 - r0) * t
        center = v0.lerp(v1, t)
        ring = []
        for si in range(segs):
            ang = (si / segs) * math.pi * 2.0
            pos = center + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * r
            v = bm.verts.new(pos)
            ring.append(v)
            created.append(v)
        ring_verts.append(ring)

    # Side quads
    for ri in range(rings):
        r_a = ring_verts[ri]
        r_b = ring_verts[ri + 1]
        for si in range(segs):
            s_next = (si + 1) % segs
            f = bm.faces.new((r_a[si], r_a[s_next], r_b[s_next], r_b[si]))
            f.material_index = mat_idx
            f.smooth = True

    # End caps
    f0 = bm.faces.new(list(reversed(ring_verts[0])))
    f0.material_index = mat_idx
    f0.smooth = False
    f1 = bm.faces.new(ring_verts[-1])
    f1.material_index = mat_idx
    f1.smooth = False
    part_weights.append((created, bone_name))


def add_ellipsoid(center, radii, mat_idx, bone_name, segs=14, rings=10):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    verts = ret["verts"]
    mat_t = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((radii[0], radii[1], radii[2], 1.0))
    bmesh.ops.transform(bm, matrix=mat_t, verts=verts)
    vset = set(verts)
    for f in bm.faces:
        if any(v in vset for v in f.verts):
            f.material_index = mat_idx
            f.smooth = True
    part_weights.append((verts, bone_name))


# ============================================================================
# MODELING: 1.80m Stylized Athletic Male Runner (facing +Y, feet at Z = 0.0)
# ============================================================================

# 1. Head (~0.24m tall = 1/7.5 of 1.80m), Neck, Hair, Facial features
add_limb_cyl((0, 0, 1.44), (0, 0, 1.54), 0.062, 0.056, 12, 0, "Neck", rings=2)
add_ellipsoid((0, 0.01, 1.66), (0.105, 0.118, 0.132), 0, "Head", segs=16, rings=12)
# Jaw & chin definition
add_ellipsoid((0, 0.045, 1.585), (0.072, 0.075, 0.055), 0, "Head", segs=12, rings=8)
# Nose bridge
add_ellipsoid((0, 0.132, 1.65), (0.018, 0.024, 0.028), 0, "Head", segs=8, rings=6)
# Two eyes + brow ridge
add_ellipsoid((-0.038, 0.116, 1.675), (0.016, 0.012, 0.016), 3, "Head", segs=8, rings=6)
add_ellipsoid((0.038, 0.116, 1.675), (0.016, 0.012, 0.016), 3, "Head", segs=8, rings=6)
add_ellipsoid((-0.038, 0.112, 1.702), (0.026, 0.014, 0.008), 3, "Head", segs=8, rings=6)
add_ellipsoid((0.038, 0.112, 1.702), (0.026, 0.014, 0.008), 3, "Head", segs=8, rings=6)
# Styled short hair cap + swept front tuft
add_ellipsoid((0, -0.015, 1.725), (0.114, 0.128, 0.095), 3, "Head", segs=14, rings=10)
add_ellipsoid((0.01, 0.065, 1.765), (0.088, 0.072, 0.045), 3, "Head", segs=12, rings=8)

# 2. Torso: Layered Orange Adventure Jacket (collar, broad chest, waist taper, coat hem)
add_limb_cyl((0, 0, 0.90), (0, 0, 1.06), 0.145, 0.165, 14, 1, "Spine1", rings=3)
add_limb_cyl((0, 0, 1.06), (0, 0, 1.24), 0.165, 0.195, 14, 1, "Spine2", rings=3)
add_limb_cyl((0, 0, 1.24), (0, 0, 1.44), 0.195, 0.165, 14, 1, "Spine3", rings=3)
# Jacket collar & shoulder pads (real 3D clothing volume)
add_limb_cyl((0, -0.01, 1.41), (0, -0.01, 1.49), 0.115, 0.122, 14, 1, "Spine3", rings=2)
# Jacket lower hem & side pockets
add_limb_cyl((0, 0, 0.80), (0, 0, 0.92), 0.178, 0.16, 14, 1, "Hips", rings=2)
add_ellipsoid((-0.11, 0.125, 1.00), (0.055, 0.032, 0.065), 1, "Spine1", segs=8, rings=6)
add_ellipsoid((0.11, 0.125, 1.00), (0.055, 0.032, 0.065), 1, "Spine1", segs=8, rings=6)
# Utility belt + brass/dark pouches + Cyan Orb-Link Chest Light
add_limb_cyl((0, 0, 0.88), (0, 0, 0.95), 0.165, 0.165, 14, 3, "Hips", rings=2)
add_ellipsoid((0, 0.162, 0.915), (0.042, 0.025, 0.034), 3, "Hips", segs=8, rings=6)
add_ellipsoid((-0.16, 0.02, 0.915), (0.035, 0.052, 0.045), 3, "Hips", segs=8, rings=6)
add_ellipsoid((0.16, 0.02, 0.915), (0.035, 0.052, 0.045), 3, "Hips", segs=8, rings=6)
# Tiny glowing cyan clip-on orb-link beacon on upper chest
add_ellipsoid((0.085, 0.168, 1.31), (0.026, 0.022, 0.032), 4, "Spine3", segs=10, rings=8)

# 3. Red Scarf (neck wrap + 4-bone articulated trailing tail!)
add_limb_cyl((0, 0.01, 1.38), (0, 0.01, 1.47), 0.135, 0.128, 16, 2, "Spine3", rings=2)
add_limb_cyl((0.03, -0.11, 1.40), (0.04, -0.24, 1.32), 0.052, 0.048, 10, 2, "Scarf_1", rings=2)
add_limb_cyl((0.04, -0.24, 1.32), (0.05, -0.37, 1.22), 0.048, 0.044, 10, 2, "Scarf_2", rings=2)
add_limb_cyl((0.05, -0.37, 1.22), (0.06, -0.50, 1.13), 0.044, 0.038, 10, 2, "Scarf_3", rings=2)
add_limb_cyl((0.06, -0.50, 1.13), (0.06, -0.62, 1.06), 0.038, 0.026, 10, 2, "Scarf_4", rings=2)

# 4. Symmetrical Arms, Fingerless Gloves & Hands (Left & Right)
for side, sgn in (("L", -1.0), ("R", 1.0)):
    sh = (sgn * 0.21, 0.0, 1.37)
    el = (sgn * 0.28, -0.02, 1.10)
    wr = (sgn * 0.30, 0.03, 0.84)
    hd = (sgn * 0.30, 0.05, 0.74)
    fg = (sgn * 0.30, 0.07, 0.67)

    add_ellipsoid(sh, (0.078, 0.075, 0.075), 1, f"Shoulder_{side}", segs=12, rings=8)
    add_limb_cyl(sh, el, 0.064, 0.054, 12, 1, f"UpperArm_{side}", rings=4)
    add_limb_cyl(el, wr, 0.052, 0.042, 12, 1, f"LowerArm_{side}", rings=4)
    # Dark fingerless glove cuff & palm
    add_limb_cyl(wr, hd, 0.044, 0.040, 10, 3, f"Hand_{side}", rings=2)
    # Exposed fingers
    add_limb_cyl(hd, fg, 0.036, 0.024, 10, 0, f"Finger_{side}", rings=2)

# 5. Symmetrical Dark Blue Trousers & Modeled Boots (Left & Right)
for side, sgn in (("L", -1.0), ("R", 1.0)):
    hip = (sgn * 0.105, 0.0, 0.86)
    knee = (sgn * 0.11, 0.02, 0.48)
    ankle = (sgn * 0.11, -0.01, 0.13)
    heel = (sgn * 0.11, -0.02, 0.055)
    toe = (sgn * 0.11, 0.14, 0.045)

    add_ellipsoid(hip, (0.088, 0.088, 0.09), 3, "Hips", segs=10, rings=8)
    add_limb_cyl(hip, knee, 0.082, 0.066, 12, 3, f"UpperLeg_{side}", rings=4)
    add_limb_cyl(knee, ankle, 0.064, 0.052, 12, 3, f"LowerLeg_{side}", rings=4)
    # Boot cuff, foot body & toe box (planted flat at Z = 0.0)
    add_limb_cyl((sgn * 0.11, -0.01, 0.17), (sgn * 0.11, -0.01, 0.06), 0.060, 0.058, 12, 3, f"Foot_{side}", rings=2)
    add_limb_cyl(heel, (sgn * 0.11, 0.085, 0.05), 0.058, 0.055, 10, 3, f"Foot_{side}", rings=2)
    add_ellipsoid(toe, (0.054, 0.062, 0.042), 3, f"Toe_{side}", segs=10, rings=8)

# Write bmesh -> mesh
bm.verts.ensure_lookup_table()
# Build vertex index list before to_mesh
indexed_weights = [([v.index for v in vlist], bname) for vlist, bname in part_weights]
bm.to_mesh(mesh)
bm.free()

# ============================================================================
# HUMANOID ARMATURE + 4-BONE SCARF CHAIN
# ============================================================================
arm_data = bpy.data.armatures.new("RunnerArmature")
arm_obj = bpy.data.objects.new("Armature_Runner", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
arm_obj.select_set(True)

bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def add_bone(name, head, tail, parent=None):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = parent
    return b


b_root = add_bone("Root", (0, 0, 0), (0, 0, 0.25))
b_hips = add_bone("Hips", (0, 0, 0.86), (0, 0, 0.96), b_root)
b_sp1 = add_bone("Spine1", (0, 0, 0.96), (0, 0, 1.12), b_hips)
b_sp2 = add_bone("Spine2", (0, 0, 1.12), (0, 0, 1.28), b_sp1)
b_sp3 = add_bone("Spine3", (0, 0, 1.28), (0, 0, 1.44), b_sp2)
b_neck = add_bone("Neck", (0, 0, 1.44), (0, 0, 1.54), b_sp3)
add_bone("Head", (0, 0, 1.54), (0, 0, 1.80), b_neck)

# 4-bone scarf chain
b_sc1 = add_bone("Scarf_1", (0.03, -0.11, 1.40), (0.04, -0.24, 1.32), b_sp3)
b_sc2 = add_bone("Scarf_2", (0.04, -0.24, 1.32), (0.05, -0.37, 1.22), b_sc1)
b_sc3 = add_bone("Scarf_3", (0.05, -0.37, 1.22), (0.06, -0.50, 1.13), b_sc2)
add_bone("Scarf_4", (0.06, -0.50, 1.13), (0.06, -0.62, 1.06), b_sc3)

for side, sgn in (("L", -1.0), ("R", 1.0)):
    b_sh = add_bone(f"Shoulder_{side}", (sgn * 0.08, 0, 1.37), (sgn * 0.21, 0, 1.37), b_sp3)
    b_ua = add_bone(f"UpperArm_{side}", (sgn * 0.21, 0, 1.37), (sgn * 0.28, -0.02, 1.10), b_sh)
    b_la = add_bone(f"LowerArm_{side}", (sgn * 0.28, -0.02, 1.10), (sgn * 0.30, 0.03, 0.84), b_ua)
    b_ha = add_bone(f"Hand_{side}", (sgn * 0.30, 0.03, 0.84), (sgn * 0.30, 0.05, 0.74), b_la)
    add_bone(f"Finger_{side}", (sgn * 0.30, 0.05, 0.74), (sgn * 0.30, 0.07, 0.67), b_ha)

    b_ul = add_bone(f"UpperLeg_{side}", (sgn * 0.105, 0, 0.86), (sgn * 0.11, 0.02, 0.48), b_hips)
    b_ll = add_bone(f"LowerLeg_{side}", (sgn * 0.11, 0.02, 0.48), (sgn * 0.11, -0.01, 0.13), b_ul)
    b_ft = add_bone(f"Foot_{side}", (sgn * 0.11, -0.01, 0.13), (sgn * 0.11, 0.085, 0.05), b_ll)
    add_bone(f"Toe_{side}", (sgn * 0.11, 0.085, 0.05), (sgn * 0.11, 0.18, 0.04), b_ft)

bpy.ops.object.mode_set(mode="OBJECT")

# Parent runner mesh to armature & assign clean vertex groups
runner_obj.parent = arm_obj
mod = runner_obj.modifiers.new(name="Armature", type="ARMATURE")
mod.object = arm_obj

for v_indices, bname in indexed_weights:
    vg = runner_obj.vertex_groups.get(bname) or runner_obj.vertex_groups.new(name=bname)
    vg.add(v_indices, 1.0, "REPLACE")


# ============================================================================
# 6 SEPARATE 30 FPS ANIMATION ACTIONS (Idle, Run, Hit_Laser, Hit_Blade, PickUp_Key, Victory)
# ============================================================================
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode="POSE")
pb = arm_obj.pose.bones
for bone in pb:
    bone.rotation_mode = "XYZ"


def reset_pose():
    for bone in pb:
        bone.location = (0, 0, 0)
        bone.rotation_euler = (0, 0, 0)


def key_pose(frame, bone_map):
    for bname, vals in bone_map.items():
        b = pb.get(bname)
        if not b:
            continue
        if "loc" in vals:
            b.location = vals["loc"]
            b.keyframe_insert(data_path="location", frame=frame)
        if "rot" in vals:
            b.rotation_euler = tuple(math.radians(a) for a in vals["rot"])
            b.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_action(name, end_frame, key_fn):
    action = bpy.data.actions.new(name=name)
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    arm_obj.animation_data.action = action
    reset_pose()
    key_fn()
    # Push to NLA strip so glTF exporter writes every single clip cleanly
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.action_frame_start = 1
    strip.action_frame_end = end_frame
    track.mute = True
    return action


# 1. Idle (60 frames looping: gentle breathing, head glance, scarf sway)
def anim_idle():
    for f, s, h in ((1, 0, 0), (15, 1, 6), (30, 0, 0), (45, -1, -6), (60, 0, 0)):
        key_pose(f, {
            "Hips": {"loc": (0, 0, s * 0.012)},
            "Spine2": {"rot": (s * 2.2, 0, 0)},
            "Head": {"rot": (s * 1.5, 0, h)},
            "UpperArm_L": {"rot": (s * 2, 0, 4)},
            "UpperArm_R": {"rot": (-s * 2, 0, -4)},
            "Scarf_1": {"rot": (6 + s * 5, 0, s * 4)},
            "Scarf_2": {"rot": (8 - s * 6, 0, -s * 5)},
            "Scarf_3": {"rot": (6 + s * 7, 0, s * 6)},
            "Scarf_4": {"rot": (4 - s * 8, 0, -s * 7)},
        })


# 2. Run (24 frames seamless loop: athletic stride, opposite arm swing, forward lean, scarf flow)
def anim_run():
    frames = [
        (1, 38, -32, -35, 35, 0.03),
        (7, 0, 12, 0, -10, -0.02),
        (13, -32, 38, 35, -35, 0.03),
        (19, 12, 0, -10, 0, -0.02),
        (25, 38, -32, -35, 35, 0.03),
    ]
    for f, ll, rl, la, ra, bob in frames:
        sc = 18 + (8 if f in (1, 13, 25) else -4)
        key_pose(f, {
            "Hips": {"loc": (0, 0, bob), "rot": (10, 0, 0)},
            "Spine2": {"rot": (12, 0, (ll - rl) * 0.12)},
            "Head": {"rot": (-10, 0, 0)},
            "UpperLeg_L": {"rot": (ll, 0, 0)},
            "LowerLeg_L": {"rot": (-max(0, -ll) * 1.1 - 12, 0, 0)},
            "Foot_L": {"rot": (-ll * 0.25, 0, 0)},
            "UpperLeg_R": {"rot": (rl, 0, 0)},
            "LowerLeg_R": {"rot": (-max(0, -rl) * 1.1 - 12, 0, 0)},
            "Foot_R": {"rot": (-rl * 0.25, 0, 0)},
            "UpperArm_L": {"rot": (la, 0, 8)},
            "LowerArm_L": {"rot": (38, 0, 0)},
            "UpperArm_R": {"rot": (ra, 0, -8)},
            "LowerArm_R": {"rot": (38, 0, 0)},
            "Scarf_1": {"rot": (sc, 0, (ll - rl) * 0.15)},
            "Scarf_2": {"rot": (sc * 0.8, 0, -(ll - rl) * 0.18)},
            "Scarf_3": {"rot": (sc * 0.6, 0, (ll - rl) * 0.2)},
            "Scarf_4": {"rot": (sc * 0.5, 0, -(ll - rl) * 0.22)},
        })


# 3. Hit_Laser (30 frames: zap flinch -> recoil -> controlled fall)
def anim_hit_laser():
    key_pose(1, {"Hips": {"loc": (0, 0, 0), "rot": (0, 0, 0)}, "Spine2": {"rot": (0, 0, 0)}})
    key_pose(6, {
        "Hips": {"loc": (0, -0.06, 0.04), "rot": (-14, 0, 0)},
        "Spine2": {"rot": (-22, 0, 8)},
        "UpperArm_L": {"rot": (-45, 0, 48)},
        "UpperArm_R": {"rot": (-45, 0, -48)},
        "Head": {"rot": (-25, 0, 12)},
    })
    key_pose(12, {
        "Hips": {"loc": (0, -0.14, 0.02), "rot": (-18, 0, -6)},
        "Spine2": {"rot": (-26, 0, -10)},
        "UpperArm_L": {"rot": (-55, 0, 56)},
        "UpperArm_R": {"rot": (-55, 0, -56)},
    })
    key_pose(30, {
        "Hips": {"loc": (0, -0.55, -0.74), "rot": (-82, 0, 0)},
        "Spine2": {"rot": (-12, 0, 0)},
        "UpperLeg_L": {"rot": (16, 0, 8)},
        "UpperLeg_R": {"rot": (12, 0, -8)},
        "UpperArm_L": {"rot": (-20, 0, 40)},
        "UpperArm_R": {"rot": (-15, 0, -42)},
    })


# 4. Hit_Blade (28 frames: sharp stumble backward + balance loss)
def anim_hit_blade():
    key_pose(1, {"Hips": {"loc": (0, 0, 0), "rot": (0, 0, 0)}})
    key_pose(8, {
        "Hips": {"loc": (0, -0.22, -0.06), "rot": (-22, 0, 14)},
        "Spine2": {"rot": (-18, 0, 16)},
        "UpperLeg_L": {"rot": (24, 0, 0)},
        "UpperLeg_R": {"rot": (-20, 0, 0)},
        "UpperArm_L": {"rot": (-40, 0, 38)},
        "UpperArm_R": {"rot": (25, 0, -35)},
    })
    key_pose(28, {
        "Hips": {"loc": (0, -0.42, -0.28), "rot": (-38, 0, 8)},
        "Spine2": {"rot": (-15, 0, 10)},
        "UpperLeg_L": {"rot": (35, 0, 0)},
        "LowerLeg_L": {"rot": (-48, 0, 0)},
        "UpperLeg_R": {"rot": (-15, 0, 0)},
        "UpperArm_L": {"rot": (-25, 0, 32)},
        "UpperArm_R": {"rot": (-20, 0, -30)},
    })


# 5. PickUp_Key (24 frames: bend down, reach right hand, close fingers, stand back up)
def anim_pickup_key():
    key_pose(1, {"Hips": {"loc": (0, 0, 0)}, "Spine1": {"rot": (0, 0, 0)}, "UpperArm_R": {"rot": (0, 0, 0)}})
    key_pose(12, {
        "Hips": {"loc": (0, 0.06, -0.18)},
        "Spine1": {"rot": (34, 0, 0)},
        "Spine2": {"rot": (22, 0, -8)},
        "UpperLeg_L": {"rot": (28, 0, 0)},
        "LowerLeg_L": {"rot": (-45, 0, 0)},
        "UpperLeg_R": {"rot": (24, 0, 0)},
        "LowerLeg_R": {"rot": (-40, 0, 0)},
        "UpperArm_R": {"rot": (78, 0, -10)},
        "LowerArm_R": {"rot": (18, 0, 0)},
        "Finger_R": {"rot": (45, 0, 0)},
    })
    key_pose(24, {
        "Hips": {"loc": (0, 0, 0)},
        "Spine1": {"rot": (0, 0, 0)},
        "Spine2": {"rot": (0, 0, 0)},
        "UpperLeg_L": {"rot": (0, 0, 0)},
        "LowerLeg_L": {"rot": (0, 0, 0)},
        "UpperLeg_R": {"rot": (0, 0, 0)},
        "LowerLeg_R": {"rot": (0, 0, 0)},
        "UpperArm_R": {"rot": (0, 0, 0)},
        "LowerArm_R": {"rot": (0, 0, 0)},
        "Finger_R": {"rot": (0, 0, 0)},
    })


# 6. Victory (36 frames: celebratory hop + double fist pump + scarf lift)
def anim_victory():
    key_pose(1, {"Hips": {"loc": (0, 0, 0)}, "UpperArm_L": {"rot": (0, 0, 0)}, "UpperArm_R": {"rot": (0, 0, 0)}})
    key_pose(8, {
        "Hips": {"loc": (0, 0, -0.12)},
        "UpperLeg_L": {"rot": (22, 0, 0)},
        "LowerLeg_L": {"rot": (-38, 0, 0)},
        "UpperLeg_R": {"rot": (22, 0, 0)},
        "LowerLeg_R": {"rot": (-38, 0, 0)},
    })
    key_pose(18, {
        "Hips": {"loc": (0, 0, 0.28)},
        "Spine2": {"rot": (-10, 0, 0)},
        "UpperArm_L": {"rot": (148, 0, 22)},
        "LowerArm_L": {"rot": (28, 0, 0)},
        "UpperArm_R": {"rot": (152, 0, -22)},
        "LowerArm_R": {"rot": (28, 0, 0)},
        "Scarf_1": {"rot": (35, 0, 0)},
        "Scarf_2": {"rot": (30, 0, 0)},
    })
    key_pose(36, {
        "Hips": {"loc": (0, 0, 0)},
        "Spine2": {"rot": (-4, 0, 0)},
        "UpperArm_L": {"rot": (135, 0, 18)},
        "UpperArm_R": {"rot": (135, 0, -18)},
        "UpperLeg_L": {"rot": (0, 0, 0)},
        "LowerLeg_L": {"rot": (0, 0, 0)},
        "UpperLeg_R": {"rot": (0, 0, 0)},
        "LowerLeg_R": {"rot": (0, 0, 0)},
    })


build_action("Idle", 60, anim_idle)
build_action("Run", 24, anim_run)
build_action("Hit_Laser", 30, anim_hit_laser)
build_action("Hit_Blade", 28, anim_hit_blade)
build_action("PickUp_Key", 24, anim_pickup_key)
build_action("Victory", 36, anim_victory)

# Leave Idle active in rest pose for clean export
arm_obj.animation_data.action = bpy.data.actions["Idle"]
bpy.ops.object.mode_set(mode="OBJECT")

# Save editable runner blend file
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT_ROOT, "runner.blend"))

# Export runner.glb with all 6 animation clips
runner_glb = os.path.join(EXPORT_DIR, "runner.glb")
bpy.ops.object.select_all(action="DESELECT")
arm_obj.select_set(True)
runner_obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=runner_glb,
    export_format="GLB",
    use_selection=True,
    export_materials="EXPORT",
    export_skins=True,
    export_animations=True,
    export_nla_strips=True,
    export_yup=True,
)

# ============================================================================
# RENDER 3-VIEW TURNAROUND SHEET (Front / Side / Back) -> preview_runner.png
# ============================================================================
# Duplicate visual mesh cleanly for Side (+1.35 X) and Back (+2.70 X) turnaround display
def dup_visual(offset_x, rot_z_deg):
    d = runner_obj.copy()
    d.data = runner_obj.data
    d.modifiers.clear()
    d.parent = None
    d.location = (offset_x, 0, 0)
    d.rotation_euler = (0, 0, math.radians(rot_z_deg))
    bpy.context.collection.objects.link(d)
    return d


# Keep Front at -1.35, Side at 0, Back at +1.35
front_copy = dup_visual(-1.35, 180)   # Facing camera at -Y
side_copy = dup_visual(0.0, 90)       # Profile view
back_copy = dup_visual(1.35, 0)       # Back view (shows scarf!)
runner_obj.hide_render = True

# Subtle dark navy studio cyclorama floor
bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 0, 0))
floor_obj = bpy.context.active_object
floor_obj.data.materials.append(make_mat("StudioFloor", (0.08, 0.11, 0.19), roughness=0.72))

# Dark navy world background
world = bpy.data.worlds.new("RunnerPreviewWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
if bg:
    bg.inputs["Color"].default_value = (0.06, 0.08, 0.15, 1.0)
    bg.inputs["Strength"].default_value = 0.85

# Three-point studio lighting (Cool Key, Warm Rim, Soft Fill)
def add_light(name, ltype, loc, rot_deg, energy, color, size=2.0):
    ld = bpy.data.lights.new(name=name, type=ltype)
    ld.energy = energy
    ld.color = color
    if ltype == "AREA":
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    bpy.context.collection.objects.link(lo)


add_light("KeyLight", "AREA", (-3.2, -4.5, 4.2), (55, 0, -35), 420, (0.82, 0.92, 1.0), 3.0)
add_light("RimLight", "AREA", (3.0, 3.8, 3.5), (125, 0, 145), 360, (1.0, 0.72, 0.42), 2.5)
add_light("FillLight", "AREA", (3.2, -3.5, 2.2), (72, 0, 42), 140, (0.55, 0.7, 0.95), 4.0)

# Camera framing all 3 turnaround views
cam_data = bpy.data.cameras.new("TurnaroundCam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 4.6
cam_obj = bpy.data.objects.new("TurnaroundCam", cam_data)
cam_obj.location = (0, -5.2, 0.98)
cam_obj.rotation_euler = (math.radians(88), 0, 0)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.filepath = os.path.join(EXPORT_DIR, "preview_runner.png")
bpy.ops.render.render(write_still=True)

tri_count = sum(len(p.vertices) - 2 for p in runner_obj.data.polygons)
size_kb = os.path.getsize(runner_glb) / 1024.0
print(f"RUNNER_DONE | tris={tri_count} | glb_kb={size_kb:.1f} | actions={len(bpy.data.actions)}")
