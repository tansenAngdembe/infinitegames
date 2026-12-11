"""
Lagstep Assets 2, 3, 4, 5, 6, 7:
- Builds Animated Glowing Orb -> ./lagstep/export/orb.glb (Orb_Float, Orb_Pulse)
- Builds all 12 Modular 1m-grid Room Pieces -> ./lagstep/export/room/*.glb
  (SM_FloorTile, SM_FloorTile_Worn, SM_WallStraight, SM_WallCorner,
   SM_WallWithDoorFrame, SM_LaserEmitter, SM_LaserBeam, SM_SpinningBlade,
   SM_Key, SM_ExitDoor, SM_Crate, SM_Pillar)
- Assembles complete 7x7 Demo Room with Orb ahead of Laser + Runner 2s behind
  along a glowing cyan path trail -> ./lagstep/export/lagstep_room_demo.glb
- Configures Orthographic Isometric Camera (45 deg Z, 35.264 deg tilt) + 3-Point
  Neo-Noir Eevee Lighting -> ./lagstep/export/preview_room.png (1920x1080)
- Saves editable ./lagstep/lagstep.blend
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

OUT_ROOT = os.path.join(os.getcwd(), "lagstep")
EXPORT_DIR = os.path.join(OUT_ROOT, "export")
ROOM_DIR = os.path.join(EXPORT_DIR, "room")
os.makedirs(ROOM_DIR, exist_ok=True)


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b))


def make_pbr(name, hex_col, roughness=0.55, metallic=0.1, emission_hex=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*hex_to_linear(hex_col), 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if alpha < 1.0 and "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission_hex and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*hex_to_linear(emission_hex), 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.render.fps = 30


def export_selected_glb(filepath, objs, with_anims=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_materials="EXPORT",
        export_animations=with_anims,
        export_nla_strips=with_anims,
        export_yup=True,
    )


def add_nla_action(obj, name, end_frame, key_fn):
    action = bpy.data.actions.new(name=name)
    if not obj.animation_data:
        obj.animation_data_create()
    obj.animation_data.action = action
    key_fn(obj)
    track = obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.action_frame_start = 1
    strip.action_frame_end = end_frame
    track.mute = True
    return action


# ============================================================================
# ASSET 2: GLOWING ORB (./lagstep/export/orb.glb)
# ============================================================================
def build_and_export_orb():
    clear_scene()
    mat_core = make_pbr("Mat_Orb_Core", "#3AD6E8", roughness=0.1, metallic=0.1, emission_hex="#3AD6E8", emission_strength=6.5)
    mat_shell = make_pbr("Mat_Orb_Shell", "#7CEEFF", roughness=0.12, metallic=0.25, emission_hex="#3AD6E8", emission_strength=1.2, alpha=0.32)
    mat_part = make_pbr("Mat_Orb_Particle", "#A5F3FC", roughness=0.2, emission_hex="#3AD6E8", emission_strength=4.5)

    orb_root = bpy.data.objects.new("Orb_Root", None)
    bpy.context.collection.objects.link(orb_root)

    # Inner bright cyan emissive core (~0.28m diameter)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.14, location=(0, 0, 0))
    core = bpy.context.active_object
    core.name = "SM_OrbCore"
    core.data.materials.append(mat_core)
    for p in core.data.polygons:
        p.use_smooth = True
    core.parent = orb_root

    # Translucent outer energy shell (~0.50m diameter)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.25, location=(0, 0, 0))
    shell = bpy.context.active_object
    shell.name = "SM_OrbShell"
    shell.data.materials.append(mat_shell)
    for p in shell.data.polygons:
        p.use_smooth = True
    shell.parent = orb_root

    # Ring of 10 orbiting low-poly crystal particles parented to orb
    ring_pivot = bpy.data.objects.new("Orb_ParticleRing", None)
    bpy.context.collection.objects.link(ring_pivot)
    ring_pivot.parent = orb_root

    particles = []
    for i in range(10):
        ang = (i / 10.0) * math.pi * 2.0
        r = 0.34 + (0.04 if i % 2 == 0 else -0.02)
        z = math.sin(ang * 2.0) * 0.08
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.026, location=(math.cos(ang) * r, math.sin(ang) * r, z))
        pt = bpy.context.active_object
        pt.name = f"SM_OrbParticle_{i + 1:02d}"
        pt.data.materials.append(mat_part)
        pt.parent = ring_pivot
        particles.append(pt)

    # Action 1: Orb_Float (48f gentle bob + continuous ring spin)
    def key_float(obj):
        for f, z in ((1, 0.0), (13, 0.07), (25, 0.0), (37, -0.07), (49, 0.0)):
            obj.location = (0, 0, z)
            obj.keyframe_insert("location", frame=f)
        for f, rot in ((1, 0.0), (49, math.pi * 2.0)):
            ring_pivot.rotation_euler = (0.18, 0.0, rot)
            ring_pivot.keyframe_insert("rotation_euler", frame=f)

    # Action 2: Orb_Pulse (18f bright scale expansion + snap back)
    def key_pulse(obj):
        for f, sc in ((1, 1.0), (6, 1.24), (12, 0.96), (18, 1.0)):
            obj.scale = (sc, sc, sc)
            obj.keyframe_insert("scale", frame=f)

    add_nla_action(orb_root, "Orb_Float", 48, key_float)
    add_nla_action(orb_root, "Orb_Pulse", 18, key_pulse)
    orb_root.animation_data.action = bpy.data.actions["Orb_Float"]

    all_objs = [orb_root, core, shell, ring_pivot] + particles
    orb_glb = os.path.join(EXPORT_DIR, "orb.glb")
    export_selected_glb(orb_glb, all_objs, with_anims=True)
    print(f"ORB_DONE | glb_kb={os.path.getsize(orb_glb) / 1024.0:.1f}")


# ============================================================================
# SHARED NEO-NOIR ROOM MATERIALS & MODULAR PIECE BUILDERS (1m Grid, 3m Walls)
# ============================================================================
def create_room_materials():
    return {
        "floor": make_pbr("Mat_FloorNavy", "#151B30", roughness=0.58, metallic=0.18),
        "floor_worn": make_pbr("Mat_FloorNavyWorn", "#121729", roughness=0.72, metallic=0.12),
        "wall": make_pbr("Mat_WallNavy", "#232C4D", roughness=0.52, metallic=0.22),
        "trim": make_pbr("Mat_MetalTrim", "#323F66", roughness=0.35, metallic=0.68),
        "metal_blade": make_pbr("Mat_BladeSteel", "#CBD5E1", roughness=0.22, metallic=0.92),
        "laser": make_pbr("Mat_LaserRed", "#FF3B4E", roughness=0.15, emission_hex="#FF3B4E", emission_strength=7.0),
        "key": make_pbr("Mat_KeyGold", "#F2B21B", roughness=0.24, metallic=0.88, emission_hex="#F2B21B", emission_strength=1.2),
        "exit_green": make_pbr("Mat_ExitGreen", "#2FD39A", roughness=0.18, emission_hex="#2FD39A", emission_strength=5.0),
        "exit_red": make_pbr("Mat_ExitLockedRed", "#FF3B4E", roughness=0.25, emission_hex="#FF3B4E", emission_strength=2.2),
        "crate": make_pbr("Mat_Crate", "#2B365A", roughness=0.62, metallic=0.35),
        "trail": make_pbr("Mat_LagTrail", "#3AD6E8", roughness=0.2, emission_hex="#3AD6E8", emission_strength=3.8, alpha=0.65),
    }


def make_beveled_box_obj(name, size, loc, mat, bevel=0.025):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def join_into(name, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return res


def build_floor_tile(mats, worn=False):
    name = "SM_FloorTile_Worn" if worn else "SM_FloorTile"
    base = make_beveled_box_obj(name + "_Base", (0.98, 0.98, 0.12), (0, 0, -0.06), mats["floor_worn" if worn else "floor"], bevel=0.018)
    parts = [base]
    # Subtle grid groove inset trim
    if worn:
        parts.append(make_beveled_box_obj(name + "_Crack1", (0.46, 0.04, 0.02), (-0.12, 0.14, 0.002), mats["trim"], bevel=0.004))
        parts.append(make_beveled_box_obj(name + "_Crack2", (0.04, 0.34, 0.02), (0.18, -0.1, 0.002), mats["trim"], bevel=0.004))
    else:
        parts.append(make_beveled_box_obj(name + "_Inlay", (0.82, 0.82, 0.015), (0, 0, -0.003), mats["trim"], bevel=0.005))
    return join_into(name, parts)


def build_wall_straight(mats):
    body = make_beveled_box_obj("W_Body", (1.0, 0.24, 3.0), (0, 0, 1.5), mats["wall"], bevel=0.02)
    base = make_beveled_box_obj("W_Base", (1.0, 0.30, 0.22), (0, 0, 0.11), mats["trim"], bevel=0.015)
    cap = make_beveled_box_obj("W_Cap", (1.0, 0.30, 0.18), (0, 0, 2.91), mats["trim"], bevel=0.015)
    rib = make_beveled_box_obj("W_Rib", (0.14, 0.28, 2.5), (0, 0, 1.5), mats["trim"], bevel=0.01)
    return join_into("SM_WallStraight", [body, base, cap, rib])


def build_wall_corner(mats):
    a = make_beveled_box_obj("WC_A", (0.62, 0.24, 3.0), (0.19, 0, 1.5), mats["wall"], bevel=0.02)
    b = make_beveled_box_obj("WC_B", (0.24, 0.62, 3.0), (0, 0.19, 1.5), mats["wall"], bevel=0.02)
    col = make_beveled_box_obj("WC_Col", (0.34, 0.34, 3.04), (0, 0, 1.52), mats["trim"], bevel=0.02)
    return join_into("SM_WallCorner", [a, b, col])


def build_wall_doorframe(mats):
    left = make_beveled_box_obj("WD_L", (0.16, 0.28, 3.0), (-0.42, 0, 1.5), mats["wall"], bevel=0.015)
    right = make_beveled_box_obj("WD_R", (0.16, 0.28, 3.0), (0.42, 0, 1.5), mats["wall"], bevel=0.015)
    top = make_beveled_box_obj("WD_T", (1.0, 0.30, 0.68), (0, 0, 2.66), mats["trim"], bevel=0.02)
    return join_into("SM_WallWithDoorFrame", [left, right, top])


def build_laser_emitter(mats):
    base = make_beveled_box_obj("LE_Base", (0.34, 0.34, 0.18), (0, 0, 0.09), mats["trim"], bevel=0.015)
    post = make_beveled_box_obj("LE_Post", (0.20, 0.20, 1.05), (0, 0, 0.62), mats["wall"], bevel=0.015)
    head = make_beveled_box_obj("LE_Head", (0.26, 0.28, 0.24), (0, 0.04, 1.02), mats["trim"], bevel=0.015)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.075, depth=0.10, location=(0, 0.18, 1.02), rotation=(math.pi / 2, 0, 0))
    lens = bpy.context.active_object
    lens.data.materials.append(mats["laser"])
    return join_into("SM_LaserEmitter", [base, post, head, lens])


def build_laser_beam(mats):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.032, depth=3.0, location=(0, 1.5, 1.02), rotation=(math.pi / 2, 0, 0))
    beam = bpy.context.active_object
    beam.name = "SM_LaserBeam"
    beam.data.materials.append(mats["laser"])
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Laser_On & Laser_Off Actions
    add_nla_action(beam, "Laser_On", 12, lambda o: [
        (setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("scale", frame=1)),
        (setattr(o, "scale", (1.15, 1.0, 1.15)), o.keyframe_insert("scale", frame=6)),
        (setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("scale", frame=12)),
    ])
    add_nla_action(beam, "Laser_Off", 10, lambda o: [
        (setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("scale", frame=1)),
        (setattr(o, "scale", (0.001, 1.0, 0.001)), o.keyframe_insert("scale", frame=10)),
    ])
    beam.animation_data.action = bpy.data.actions["Laser_On"]
    return beam


def build_spinning_blade(mats):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.16, depth=0.22, location=(0, 0, 0.11))
    hub = bpy.context.active_object
    hub.data.materials.append(mats["trim"])
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.44, depth=0.05, location=(0, 0, 0.16))
    disc = bpy.context.active_object
    disc.data.materials.append(mats["metal_blade"])
    parts = [hub, disc]
    for i in range(4):
        ang = i * (math.pi / 2.0)
        bl = make_beveled_box_obj(f"SB_B{i}", (0.48, 0.12, 0.045), (0, 0, 0.17), mats["metal_blade"], bevel=0.008)
        bl.rotation_euler = (0, 0, ang + 0.25)
        bl.location = (math.cos(ang) * 0.42, math.sin(ang) * 0.42, 0)
        parts.append(bl)
    blade = join_into("SM_SpinningBlade", parts)

    # Blade_Spin (24 frames = 1 full 360 deg rotation)
    add_nla_action(blade, "Blade_Spin", 24, lambda o: [
        (setattr(o, "rotation_euler", (0, 0, 0)), o.keyframe_insert("rotation_euler", frame=1)),
        (setattr(o, "rotation_euler", (0, 0, math.pi * 2.0)), o.keyframe_insert("rotation_euler", frame=25)),
    ])
    blade.animation_data.action = bpy.data.actions["Blade_Spin"]
    return blade


def build_key(mats):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.036, location=(0, 0, 0.65), rotation=(math.pi / 2, 0, 0))
    bow = bpy.context.active_object
    bow.data.materials.append(mats["key"])
    shaft = make_beveled_box_obj("K_Shaft", (0.055, 0.055, 0.36), (0, 0, 0.36), mats["key"], bevel=0.008)
    t1 = make_beveled_box_obj("K_T1", (0.12, 0.045, 0.045), (0.07, 0, 0.24), mats["key"], bevel=0.006)
    t2 = make_beveled_box_obj("K_T2", (0.09, 0.045, 0.045), (0.055, 0, 0.33), mats["key"], bevel=0.006)
    key = join_into("SM_Key", [bow, shaft, t1, t2])

    add_nla_action(key, "Key_Bob", 48, lambda o: [
        (setattr(o, "location", (0, 0, 0.0)), setattr(o, "rotation_euler", (0, 0, 0)), o.keyframe_insert("location", frame=1), o.keyframe_insert("rotation_euler", frame=1)),
        (setattr(o, "location", (0, 0, 0.14)), setattr(o, "rotation_euler", (0, 0, math.pi)), o.keyframe_insert("location", frame=25), o.keyframe_insert("rotation_euler", frame=25)),
        (setattr(o, "location", (0, 0, 0.0)), setattr(o, "rotation_euler", (0, 0, math.pi * 2.0)), o.keyframe_insert("location", frame=49), o.keyframe_insert("rotation_euler", frame=49)),
    ])
    key.animation_data.action = bpy.data.actions["Key_Bob"]
    return key


def build_exit_door(mats):
    root = bpy.data.objects.new("SM_ExitDoor", None)
    bpy.context.collection.objects.link(root)

    left = make_beveled_box_obj("ED_L", (0.14, 0.28, 2.35), (-0.42, 0, 1.175), mats["trim"], bevel=0.015)
    right = make_beveled_box_obj("ED_R", (0.14, 0.28, 2.35), (0.42, 0, 1.175), mats["trim"], bevel=0.015)
    top = make_beveled_box_obj("ED_T", (0.98, 0.32, 0.22), (0, 0, 2.32), mats["trim"], bevel=0.015)
    frame = join_into("SM_ExitDoorFrame", [left, right, top])
    frame.parent = root

    portal = make_beveled_box_obj("SM_ExitPortalGlow", (0.68, 0.06, 2.15), (0, 0.02, 1.10), mats["exit_green"], bevel=0.008)
    portal.parent = root

    gate = make_beveled_box_obj("SM_ExitLockPanel", (0.68, 0.14, 2.12), (0, -0.02, 1.08), mats["exit_red"], bevel=0.012)
    gate.parent = root

    add_nla_action(gate, "Door_Locked", 24, lambda o: [
        (setattr(o, "location", (0, -0.02, 1.08)), setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("location", frame=1), o.keyframe_insert("scale", frame=1)),
        (setattr(o, "location", (0, -0.02, 1.08)), setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("location", frame=24), o.keyframe_insert("scale", frame=24)),
    ])
    add_nla_action(gate, "Door_Open", 24, lambda o: [
        (setattr(o, "location", (0, -0.02, 1.08)), setattr(o, "scale", (1.0, 1.0, 1.0)), o.keyframe_insert("location", frame=1), o.keyframe_insert("scale", frame=1)),
        (setattr(o, "location", (0, -0.02, 2.20)), setattr(o, "scale", (1.0, 1.0, 0.02)), o.keyframe_insert("location", frame=24), o.keyframe_insert("scale", frame=24)),
    ])
    gate.animation_data.action = bpy.data.actions["Door_Open"]
    return [root, frame, portal, gate]


def build_crate(mats):
    box = make_beveled_box_obj("CR_Body", (0.76, 0.76, 0.76), (0, 0, 0.38), mats["crate"], bevel=0.022)
    band1 = make_beveled_box_obj("CR_B1", (0.80, 0.80, 0.10), (0, 0, 0.14), mats["trim"], bevel=0.01)
    band2 = make_beveled_box_obj("CR_B2", (0.80, 0.80, 0.10), (0, 0, 0.62), mats["trim"], bevel=0.01)
    return join_into("SM_Crate", [box, band1, band2])


def build_pillar(mats):
    base = make_beveled_box_obj("PL_Base", (0.58, 0.58, 0.24), (0, 0, 0.12), mats["trim"], bevel=0.02)
    shaft = make_beveled_box_obj("PL_Shaft", (0.42, 0.42, 2.52), (0, 0, 1.50), mats["wall"], bevel=0.02)
    cap = make_beveled_box_obj("PL_Cap", (0.58, 0.58, 0.24), (0, 0, 2.88), mats["trim"], bevel=0.02)
    return join_into("SM_Pillar", [base, shaft, cap])


def export_all_room_modules():
    builders = [
        ("SM_FloorTile", lambda m: [build_floor_tile(m, worn=False)], False),
        ("SM_FloorTile_Worn", lambda m: [build_floor_tile(m, worn=True)], False),
        ("SM_WallStraight", lambda m: [build_wall_straight(m)], False),
        ("SM_WallCorner", lambda m: [build_wall_corner(m)], False),
        ("SM_WallWithDoorFrame", lambda m: [build_wall_doorframe(m)], False),
        ("SM_LaserEmitter", lambda m: [build_laser_emitter(m)], False),
        ("SM_LaserBeam", lambda m: [build_laser_beam(m)], True),
        ("SM_SpinningBlade", lambda m: [build_spinning_blade(m)], True),
        ("SM_Key", lambda m: [build_key(m)], True),
        ("SM_ExitDoor", lambda m: build_exit_door(m), True),
        ("SM_Crate", lambda m: [build_crate(m)], False),
        ("SM_Pillar", lambda m: [build_pillar(m)], False),
    ]
    for name, fn, has_anim in builders:
        clear_scene()
        mats = create_room_materials()
        objs = fn(mats)
        out = os.path.join(ROOM_DIR, f"{name}.glb")
        export_selected_glb(out, objs, with_anims=has_anim)
    print(f"ROOM_MODULES_DONE | count={len(builders)}")


# ============================================================================
# ASSET 4, 5, 6: ASSEMBLED 7x7 DEMO ROOM + ISOMETRIC EEVEE RENDER
# ============================================================================
def build_demo_room_and_render():
    clear_scene()
    mats = create_room_materials()

    # 1. 7x7 Modular Floor Grid (x,y in -3..3)
    for gx in range(-3, 4):
        for gy in range(-3, 4):
            worn = ((gx * 7 + gy * 13) % 5 == 0)
            tile = build_floor_tile(mats, worn=worn)
            tile.name = f"Floor_{gx + 3}_{gy + 3}"
            tile.location = (gx, gy, 0)

    # 2. Back-left (Y = +3.5) and Back-right (X = -3.5) 3-meter cutaway walls
    # (Leave front-facing edges open so isometric camera has a crystal-clear unobstructed view!)
    for gx in range(-3, 4):
        if gx == 1:
            w = build_wall_doorframe(mats)
            w.name = "Wall_DoorFrame_Exit"
        else:
            w = build_wall_straight(mats)
            w.name = f"Wall_North_{gx + 3}"
        w.location = (gx, 3.5, 0)

    for gy in range(-3, 4):
        w = build_wall_straight(mats)
        w.name = f"Wall_West_{gy + 3}"
        w.rotation_euler = (0, 0, math.pi / 2.0)
        w.location = (-3.5, gy, 0)

    corner = build_wall_corner(mats)
    corner.location = (-3.5, 3.5, 0)

    # 3. Exit Door (mounted in North Wall at X=1, Y=3.5)
    exit_objs = build_exit_door(mats)
    exit_objs[0].location = (1.0, 3.45, 0)

    # 4. Laser Emitter + Active Red Laser Beam across center corridor (Y = 0.0)
    emitter = build_laser_emitter(mats)
    emitter.location = (-3.1, 0.0, 0)
    emitter.rotation_euler = (0, 0, -math.pi / 2.0)

    beam_mount = bpy.data.objects.new("LaserBeamMount", None)
    bpy.context.collection.objects.link(beam_mount)
    beam_mount.location = (-2.9, 0.0, 0)
    beam_mount.rotation_euler = (0, 0, -math.pi / 2.0)
    beam_mount.scale = (1.0, 1.45, 1.0)
    beam = build_laser_beam(mats)
    beam.parent = beam_mount

    # 5. Spinning Blade hazard (X = 1.6, Y = -1.2)
    blade = build_spinning_blade(mats)
    blade.location = (1.6, -1.2, 0)

    # 6. Collectible Gold Key (mounted in local space so Key_Bob animation stays at (1.5, 1.5))
    key_mount = bpy.data.objects.new("KeyMount", None)
    bpy.context.collection.objects.link(key_mount)
    key_mount.location = (1.55, 1.45, 0.15)
    key = build_key(mats)
    key.parent = key_mount

    # 7. Decorative Crates & Pillars (kept clear of isometric camera sightline)
    for idx, (cx, cy, rz) in enumerate(((-2.2, -2.2, 0.12), (2.4, 2.2, -0.25), (2.6, 1.2, 0.4))):
        cr = build_crate(mats)
        cr.name = f"Crate_{idx + 1}"
        cr.location = (cx, cy, 0)
        cr.rotation_euler = (0, 0, rz)

    for idx, (px, py) in enumerate(((-2.5, 2.5), (-2.5, -1.2))):
        pl = build_pillar(mats)
        pl.name = f"Pillar_{idx + 1}"
        pl.location = (px, py, 0)

    # 8. Glowing Cyan 2-Second Lagstep Path Trail (from Runner at (-0.6, -1.8) -> Orb at (0.2, 1.35))
    trail_pts = [(-0.6, -1.8), (-0.45, -1.0), (-0.25, -0.2), (-0.05, 0.55), (0.2, 1.35)]
    for i in range(len(trail_pts) - 1):
        p0 = Vector((trail_pts[i][0], trail_pts[i][1], 0.05))
        p1 = Vector((trail_pts[i + 1][0], trail_pts[i + 1][1], 0.05))
        mid = (p0 + p1) * 0.5
        seg = p1 - p0
        ang = math.atan2(seg.y, seg.x)
        t_bar = make_beveled_box_obj(f"LagTrail_{i + 1}", (seg.length, 0.12, 0.03), (0, 0, 0), mats["trail"], bevel=0.005)
        t_bar.location = mid
        t_bar.rotation_euler = (0, 0, ang)

    # 9. Import Glowing Orb (mounted in local space so Orb_Float stays ahead of laser at (0.2, 1.35, 1.05))
    orb_mount = bpy.data.objects.new("OrbMount", None)
    bpy.context.collection.objects.link(orb_mount)
    orb_mount.location = (0.2, 1.35, 1.05)
    bpy.ops.import_scene.gltf(filepath=os.path.join(EXPORT_DIR, "orb.glb"))
    for o in bpy.context.selected_objects:
        if o.parent is None:
            o.parent = orb_mount
            o.location = (0, 0, 0)

    # 10. Import Human Runner (2 seconds behind orb at (-0.6, -1.8, 0.0), facing forward along path!)
    bpy.ops.import_scene.gltf(filepath=os.path.join(EXPORT_DIR, "runner.glb"))
    for o in bpy.context.selected_objects:
        if o.parent is None:
            o.location = (-0.6, -1.8, 0.0)
            o.rotation_euler = (0, 0, math.radians(-14))
    # Set frame 22 so exit door is open, runner is in dynamic stride, orb & key are floating cleanly
    bpy.context.scene.frame_set(22)

    # Export complete assembled 7x7 demo room GLB
    demo_glb = os.path.join(EXPORT_DIR, "lagstep_room_demo.glb")
    bpy.ops.export_scene.gltf(
        filepath=demo_glb,
        export_format="GLB",
        export_materials="EXPORT",
        export_skins=True,
        export_animations=True,
        export_yup=True,
    )

    # 11. Three-Point Neo-Noir Lighting + Orthographic Isometric Camera (45 deg Z, 35.264 deg tilt)
    scene = bpy.context.scene
    world = bpy.data.worlds.new("LagstepWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*hex_to_linear("#0B1020"), 1.0)
        bg.inputs["Strength"].default_value = 0.65

    def add_light(name, ltype, loc, rot_deg, energy, color, size=4.0):
        ld = bpy.data.lights.new(name=name, type=ltype)
        ld.energy = energy
        ld.color = color
        if ltype == "AREA":
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lo)

    add_light("Key_Cool", "AREA", (6.0, -6.5, 9.0), (42, 0, 38), 950, (0.76, 0.88, 1.0), 5.0)
    add_light("Rim_Warm", "AREA", (-6.0, 6.0, 6.5), (128, 0, -135), 620, (1.0, 0.72, 0.45), 4.0)
    add_light("Fill_Ambient", "AREA", (-5.5, -5.5, 5.0), (58, 0, -45), 260, (0.48, 0.62, 0.92), 6.0)
    # Local emissive accent point lights for orb, laser, key, and exit
    add_light("Pt_OrbCyan", "POINT", (0.2, 1.35, 1.2), (0, 0, 0), 130, hex_to_linear("#3AD6E8"))
    add_light("Pt_LaserRed", "POINT", (-0.8, 0.0, 1.1), (0, 0, 0), 85, hex_to_linear("#FF3B4E"))
    add_light("Pt_ExitGreen", "POINT", (1.0, 2.8, 1.4), (0, 0, 0), 95, hex_to_linear("#2FD39A"))
    add_light("Pt_KeyGold", "POINT", (1.55, 1.45, 0.95), (0, 0, 0), 65, hex_to_linear("#F0C24B"))

    # Orthographic Isometric Camera: Z = 45 deg, tilt = 35.264 deg (rotX = 54.736 deg)
    cam_data = bpy.data.cameras.new("IsoCamera")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 11.4
    cam_obj = bpy.data.objects.new("IsoCamera", cam_data)
    cam_obj.location = (9.5, -9.5, 9.8)
    cam_obj.rotation_euler = (math.radians(54.736), 0.0, math.radians(45.0))
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # Save complete editable Blender project ./lagstep/lagstep.blend
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT_ROOT, "lagstep.blend"))

    # Render 1920x1080 Eevee promotional preview
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.filepath = os.path.join(EXPORT_DIR, "preview_room.png")
    bpy.ops.render.render(write_still=True)

    print(f"DEMO_ROOM_DONE | glb_kb={os.path.getsize(demo_glb) / 1024.0:.1f}")


build_and_export_orb()
export_all_room_modules()
build_demo_room_and_render()
