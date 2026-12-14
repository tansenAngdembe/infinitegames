"""
Blender 5.3 Production 3D Character Sculptor, UV Fur Baker, Skeletal Rigger & Animator (v2 Polished)
Target: Himalayan Mountain Goat ("Bakhra") for Bagh-Chal 3D — matching the cute animated-movie
visual universe of the Bengal Tiger and Reference Image 2.
"""

import os
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector

OUT_GLB = r"a:\infinitegame\public\models\bagh-chal\himalayan_goat.glb"
PREVIEW_DIR = r"C:\Users\tanse\.gemini\antigravity\brain\19eecb4a-169d-4f10-8f7d-94a70203bdb6\scratch"
PREVIEW_PNG = os.path.join(PREVIEW_DIR, "goat_preview_sheet_v2.png")

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24


# ==============================================================================
# 1. ORGANIC SUBDIVIDED SCULPTING HELPERS
# ==============================================================================
def create_quad_ellipsoid(name, rx, ry, rz, center=(0, 0, 0), subdiv=2, cuts=2, sculpt_fn=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True, smooth=1.0)
    for v in bm.verts:
        if v.co.length > 1e-6:
            v.co = v.co.normalized()
    bm.to_mesh(mesh)
    bm.free()

    if subdiv >= 1:
        bpy.context.view_layer.objects.active = obj
        sub = obj.modifiers.new("Subd", "SUBSURF")
        sub.levels = subdiv
        sub.render_levels = subdiv
        bpy.ops.object.modifier_apply(modifier="Subd")

    cx, cy, cz = center
    for v in obj.data.vertices:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        px, py, pz = nx * rx, ny * ry, nz * rz
        if sculpt_fn is not None:
            px, py, pz = sculpt_fn(px, py, pz, nx, ny, nz)
        v.co = Vector((px + cx, py + cy, pz + cz))

    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.update()
    return obj


def create_lofted_tube(name, points, radii, sides=12, subdiv=1, cap_ends=True, flatten_z_min=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    pts = [Vector(p) for p in points]
    n = len(pts)
    rings = []
    prev_up = Vector((0, 0, 1))

    for i, p in enumerate(pts):
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()

        if abs(tangent.dot(prev_up)) > 0.94:
            ref = Vector((1, 0, 0)) if abs(tangent.x) < 0.8 else Vector((0, 1, 0))
        else:
            ref = prev_up
        side = tangent.cross(ref).normalized()
        up = side.cross(tangent).normalized()
        prev_up = up

        r_val = radii[i]
        rx, ry = (r_val if isinstance(r_val, tuple) else (r_val, r_val))
        ring = []
        for s in range(sides):
            ang = (2.0 * math.pi * s) / sides
            pos = p + side * (math.cos(ang) * rx) + up * (math.sin(ang) * ry)
            if flatten_z_min is not None and pos.z < flatten_z_min:
                pos.z = flatten_z_min
            ring.append(bm.verts.new(pos))
        rings.append(ring)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_ends:
        c0 = bm.verts.new(pts[0])
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((c0, rings[0][sn], rings[0][s]))
        c1 = bm.verts.new(pts[-1])
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((c1, rings[-1][s], rings[-1][sn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    if subdiv >= 1:
        bpy.context.view_layer.objects.active = obj
        sub = obj.modifiers.new("Subd", "SUBSURF")
        sub.levels = subdiv
        bpy.ops.object.modifier_apply(modifier="Subd")
    if flatten_z_min is not None:
        for v in obj.data.vertices:
            if v.co.z < flatten_z_min:
                v.co.z = flatten_z_min
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.update()
    return obj


def create_tucked_eyelid_cap(name, center, radius):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    cx, cy, cz = center
    u_steps, v_steps = 14, 7
    grid = []
    for iv in range(v_steps + 1):
        lat = math.radians(96.0 + (72.0 * iv) / v_steps)
        row = []
        for iu in range(u_steps + 1):
            lon = math.radians(-78.0 + (156.0 * iu) / u_steps)
            lx = radius * math.sin(lon) * math.sin(lat * 0.5)
            ly = -radius * math.cos(lat) * 0.84
            lz = radius * math.sin(lat) * math.cos(lon * 0.45)
            row.append(bm.verts.new((cx + lx, cy + ly, cz + lz)))
        grid.append(row)

    for iv in range(v_steps):
        for iu in range(u_steps):
            bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()

    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.update()
    return obj


def assign_part_tag(obj, tag_id):
    attr = obj.data.attributes.new(name="part_id", type="FLOAT", domain="POINT")
    attr.data.foreach_set("value", [float(tag_id)] * len(obj.data.vertices))


def dilate_uv_texture(col, mask, iterations=8):
    filled = col.copy()
    valid = mask.copy()
    shifts = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    for _ in range(iterations):
        unfilled = ~valid
        if not np.any(unfilled):
            break
        acc = np.zeros_like(filled)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy, dx in shifts:
            s_valid = np.roll(np.roll(valid, dy, axis=0), dx, axis=1)
            s_col = np.roll(np.roll(filled, dy, axis=0), dx, axis=1)
            acc += np.where(s_valid[..., None], s_col, 0.0)
            cnt += s_valid.astype(np.float32)
        can_fill = unfilled & (cnt > 0)
        filled[can_fill] = acc[can_fill] / cnt[can_fill, None]
        valid[can_fill] = True
    return filled, valid


# ==============================================================================
# 2. SCULPT THE CUTE HIMALAYAN MOUNTAIN GOAT (SEAMLESS ANATOMY!)
# ==============================================================================
fur_parts = []
horn_parts = []
hoof_parts = []
pink_parts = []
dark_parts = []


# --- A. FLUFFY HIMALAYAN BODY & INTEGRATED CHEST/COLLAR ---
def sculpt_goat_torso(px, py, pz, nx, ny, nz):
    chest = max(0.0, -ny)
    px *= 1.0 + chest * 0.12
    pz *= 1.0 + chest * 0.16
    # Integrated fluffy shaggy chest & flank waves (no floating detached chest plate!)
    if ny < -0.25 and nz < 0.35:
        lock = (0.5 + 0.5 * math.cos(nx * 12.0)) * 0.015 * max(0.0, -ny - 0.25)
        py -= lock + 0.010 * max(0.0, -ny - 0.35)
        pz -= 0.012 * max(0.0, -ny - 0.45) * max(0.0, -nz + 0.2)
    shag = math.sin(ny * 14.0 + nz * 7.0) * 0.004 * max(0.0, 0.45 - nz)
    px += (1.0 if nx >= 0 else -1.0) * abs(shag)
    return px, py, pz


torso_obj = create_quad_ellipsoid(
    "GoatTorso",
    rx=0.120,
    ry=0.178,
    rz=0.114,
    center=(0.0, 0.02, 0.226),
    subdiv=1,
    cuts=3,
    sculpt_fn=sculpt_goat_torso,
)
assign_part_tag(torso_obj, 1.0)
fur_parts.append(torso_obj)

# Seamless Full Neck with fluffy brown/cream mountain ruff blending chest into head!
neck_obj = create_lofted_tube(
    "GoatNeck",
    points=[(0.0, -0.088, 0.238), (0.0, -0.118, 0.308), (0.0, -0.138, 0.378)],
    radii=[(0.098, 0.096), (0.092, 0.090), (0.094, 0.090)],
    sides=14,
    subdiv=1,
)
assign_part_tag(neck_obj, 3.0)
fur_parts.append(neck_obj)


# --- B. FOUR INTEGRATED LEGS + REALISTIC SPLIT DARK CLOVEN HOOVES (Z = 0.000!) ---
leg_specs = [
    ("FL", -0.074, -0.094, True),
    ("FR",  0.074, -0.094, True),
    ("BL", -0.078,  0.115, False),
    ("BR",  0.078,  0.115, False),
]
for tag, lx, ly, is_front in leg_specs:
    # Top of leg tucks smoothly inside torso shoulder/thigh at z=0.258 -> zero toy joint gap!
    leg_pts = [
        (lx * 0.66, ly + (0.014 if is_front else -0.016), 0.258),
        (lx * 0.94, ly + (0.002 if is_front else  0.012), 0.185),
        (lx,        ly - 0.003,                           0.115),
        (lx,        ly - 0.008,                           0.060),
        (lx,        ly - 0.011,                           0.026),
    ]
    leg_rad = [(0.052, 0.058), (0.044, 0.046), (0.034, 0.036), (0.028, 0.029), (0.030, 0.031)]
    leg = create_lofted_tube(f"GoatLeg_{tag}", leg_pts, leg_rad, sides=10, subdiv=1)
    assign_part_tag(leg, 4.0)
    fur_parts.append(leg)

    for toe_s in (-1.0, 1.0):
        hx = lx + toe_s * 0.014
        hy = ly - 0.018
        hoof = create_quad_ellipsoid(
            f"Hoof_{tag}_{'L' if toe_s < 0 else 'R'}",
            rx=0.0135,
            ry=0.027,
            rz=0.023,
            center=(hx, hy, 0.018),
            subdiv=1,
            cuts=1,
            sculpt_fn=lambda px, py, pz, nx, ny, nz: (
                px * (1.0 - 0.18 * max(0.0, nz)),
                py - max(0.0, -nz) * 0.005,
                max(-0.018, pz),
            ),
        )
        hoof_parts.append(hoof)


# --- C. CUTE FRIENDLY HIMALAYAN GOAT HEAD, MUZZLE, CROWN TUFT & CHIN BEARD ---
HEAD_CX, HEAD_CY, HEAD_CZ = 0.0, -0.145, 0.402


def sculpt_goat_head(px, py, pz, nx, ny, nz):
    cheek_puff = math.exp(-((nz + 0.16) ** 2) / 0.22) * max(0.0, 1.0 - abs(ny) * 0.55)
    px *= 1.0 + 0.18 * cheek_puff
    if ny < -0.35:
        snout_t = (-ny - 0.35) / 0.65
        px *= 1.0 - 0.26 * snout_t
        pz *= 1.0 - 0.18 * snout_t
    if ny < -0.25:
        for sx in (-1.0, 1.0):
            dx = nx - sx * 0.40
            dz = nz - 0.08
            socket = math.exp(-(dx * dx / 0.070 + dz * dz / 0.078))
            py += socket * 0.028
    return px, py, pz


head_obj = create_quad_ellipsoid(
    "GoatHead",
    rx=0.138,
    ry=0.146,
    rz=0.136,
    center=(HEAD_CX, HEAD_CY, HEAD_CZ),
    subdiv=2,
    cuts=2,
    sculpt_fn=sculpt_goat_head,
)
assign_part_tag(head_obj, 5.0)
fur_parts.append(head_obj)

# Smooth Integrated Creamy-White Goat Muzzle
muzzle_obj = create_quad_ellipsoid(
    "GoatMuzzle",
    rx=0.062,
    ry=0.066,
    rz=0.052,
    center=(0.0, HEAD_CY - 0.118, HEAD_CZ - 0.030),
    subdiv=1,
    sculpt_fn=lambda px, py, pz, nx, ny, nz: (
        px * (1.0 - 0.20 * max(0.0, -ny)),
        py,
        pz * (1.0 - 0.14 * max(0.0, -ny)),
    ),
)
assign_part_tag(muzzle_obj, 6.0)
fur_parts.append(muzzle_obj)

# Fluffy White Forehead Crown Tuft between the Horns
for t_i, (dx, dy, h, rb) in enumerate([
    ( 0.000, -0.032, 0.056, 0.022),
    (-0.020, -0.028, 0.050, 0.018),
    ( 0.020, -0.028, 0.050, 0.018),
    (-0.012, -0.048, 0.040, 0.016),
    ( 0.012, -0.048, 0.040, 0.016),
]):
    bz = HEAD_CZ + 0.120
    by = HEAD_CY + dy
    ctuft = create_lofted_tube(
        f"GoatCrownTuft_{t_i}",
        points=[(dx * 0.5, by, bz - 0.005), (dx * 0.9, by - 0.010, bz + h * 0.6), (dx * 1.15, by - 0.018, bz + h)],
        radii=[(rb, rb * 0.85), (rb * 0.62, rb * 0.52), (0.005, 0.004)],
        sides=8,
        subdiv=1,
    )
    assign_part_tag(ctuft, 6.0)
    fur_parts.append(ctuft)

# Soft Curved Pointed White Chin Beard tucked gracefully under the lower jaw
beard_obj = create_lofted_tube(
    "GoatChinBeard",
    points=[
        (0.0, HEAD_CY - 0.112, HEAD_CZ - 0.068),
        (0.0, HEAD_CY - 0.122, HEAD_CZ - 0.106),
        (0.0, HEAD_CY - 0.138, HEAD_CZ - 0.136),
    ],
    radii=[(0.030, 0.026), (0.021, 0.018), (0.005, 0.004)],
    sides=10,
    subdiv=1,
)
assign_part_tag(beard_obj, 6.0)
fur_parts.append(beard_obj)

# Cute Flush V-Shaped Rosy-Peach Goat Nose Pad (embedded cleanly into muzzle tip — NOT protruding buttons!)
nose_pad = create_quad_ellipsoid(
    "GoatNosePad",
    rx=0.024,
    ry=0.012,
    rz=0.014,
    center=(0.0, HEAD_CY - 0.178, HEAD_CZ - 0.020),
    subdiv=1,
    sculpt_fn=lambda px, py, pz, nx, ny, nz: (px * (0.6 + 0.5 * ((nz + 1.0) * 0.5)), py, pz),
)
pink_parts.append(nose_pad)

# Snug Warm Friendly Smiling Mouth tucked cleanly into the lower muzzle contour!
smile_tube = create_lofted_tube(
    "GoatSmileMouth",
    points=[
        (-0.034, HEAD_CY - 0.160, HEAD_CZ - 0.040),
        (-0.017, HEAD_CY - 0.176, HEAD_CZ - 0.048),
        ( 0.000, HEAD_CY - 0.180, HEAD_CZ - 0.050),
        ( 0.017, HEAD_CY - 0.176, HEAD_CZ - 0.048),
        ( 0.034, HEAD_CY - 0.160, HEAD_CZ - 0.040),
    ],
    radii=[0.0022, 0.0038, 0.0042, 0.0038, 0.0022],
    sides=8,
    subdiv=1,
)
dark_parts.append(smile_tube)


# --- D. TWO NATURALLY CURVED RIBBED HIMALAYAN HORNS (PRONOUNCED GROWTH RINGS!) ---
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    horn_pts = []
    horn_rad = []
    steps = 32
    for k in range(steps):
        u = k / (steps - 1.0)
        hx = side_s * (0.042 + 0.108 * (u ** 1.25))
        hy = HEAD_CY - 0.012 + 0.188 * (u ** 1.35)
        hz = (HEAD_CZ + 0.114) + math.sin(u * math.pi * 0.72) * 0.108 - (u ** 2.4) * 0.038
        horn_pts.append((hx, hy, hz))

        base_r = 0.032 * (1.0 - 0.78 * u) + 0.0035
        rib = 1.0 + 0.115 * math.sin(u * math.pi * 22.0) * (1.0 - u * 0.50)
        horn_rad.append((base_r * rib, base_r * 0.88 * rib))

    horn = create_lofted_tube(f"GoatHorn_{side_lbl}", horn_pts, horn_rad, sides=16, subdiv=0)
    horn_parts.append(horn)


# --- E. LONG EXPRESSIVE HORIZONTAL EARS (`ear.L`, `ear.R` BONES) ---
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    ear_pts = [
        (side_s * 0.105, HEAD_CY - 0.005, HEAD_CZ + 0.056),
        (side_s * 0.158, HEAD_CY + 0.004, HEAD_CZ + 0.068),
        (side_s * 0.208, HEAD_CY + 0.012, HEAD_CZ + 0.072),
        (side_s * 0.236, HEAD_CY + 0.016, HEAD_CZ + 0.066),
    ]
    ear_outer = create_lofted_tube(
        f"GoatEarOuter_{side_lbl}",
        points=ear_pts,
        radii=[(0.022, 0.026), (0.032, 0.022), (0.026, 0.016), (0.006, 0.005)],
        sides=10,
        subdiv=1,
    )
    assign_part_tag(ear_outer, 7.0)
    fur_parts.append(ear_outer)

    ear_inner = create_lofted_tube(
        f"GoatEarInner_{side_lbl}",
        points=[
            (side_s * 0.122, HEAD_CY - 0.014, HEAD_CZ + 0.056),
            (side_s * 0.168, HEAD_CY - 0.008, HEAD_CZ + 0.066),
            (side_s * 0.210, HEAD_CY - 0.001, HEAD_CZ + 0.068),
        ],
        radii=[(0.013, 0.013), (0.019, 0.010), (0.008, 0.005)],
        sides=8,
        subdiv=1,
    )
    pink_parts.append(ear_inner)


# --- F. HUGE WIDE-OPEN EXPRESSIVE BLUE EYES + TUCKED BLINKING EYELIDS + SNUG LASHES & BROWS ---
eye_objs = []
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    ex = side_s * 0.056
    ey = HEAD_CY - 0.098
    ez = HEAD_CZ + 0.018
    eye_r = 0.045

    # IMPORTANT: location=(0,0,0) so object origin stays at world origin when joined!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=26, ring_count=18, radius=eye_r, location=(0.0, 0.0, 0.0))
    eye = bpy.context.active_object
    eye.name = f"GoatEye_{side_lbl}"
    yaw_ang = -side_s * 0.14
    for v in eye.data.vertices:
        lx, ly, lz = v.co.x, v.co.y, v.co.z
        ry0 = -lz * 0.83
        rz0 = ly
        rx1 = lx * math.cos(yaw_ang) - ry0 * math.sin(yaw_ang)
        ry1 = lx * math.sin(yaw_ang) + ry0 * math.cos(yaw_ang)
        v.co = Vector((ex + rx1, ey + ry1, ez + rz0))

    # Assign exact planar-front UVs directly from 3D front face (-Y) so blue iris & pupil ALWAYS face straight forward!
    uv_data = eye.data.uv_layers.active.data
    for poly in eye.data.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = eye.data.loops[li].vertex_index
            co = eye.data.vertices[vi].co
            dx = (co.x - ex) / eye_r
            dy = (co.y - ey) / (eye_r * 0.83)
            dz = (co.z - ez) / eye_r
            if dy < 0.15:
                u_val = 0.5 + dx * 0.48
                v_val = 0.5 + dz * 0.48
            else:
                u_val = 0.03
                v_val = 0.03
            uv_data[li].uv = (max(0.01, min(0.99, u_val)), max(0.01, min(0.99, v_val)))
    eye_objs.append(eye)

    # Tucked Blinking Eyelid Cap (100% open in rest pose!)
    lid = create_tucked_eyelid_cap(f"GoatEyelid_{side_lbl}", (ex, ey, ez), eye_r * 1.04)
    assign_part_tag(lid, 7.0)
    fur_parts.append(lid)

    # Snug Upper Lash Rim hugging the top of the eyeball
    lash_pts = []
    for k in range(6):
        u = k / 5.0
        ang = math.radians(-52.0 + u * 104.0)
        dx = side_s * math.sin(ang) * (eye_r * 0.98)
        dz = math.cos(ang) * (eye_r * 0.96)
        inside_sq = max(0.0, (eye_r * 1.01) ** 2 - dx * dx - dz * dz)
        dy = -math.sqrt(inside_sq) * 0.83 - 0.002
        lash_pts.append((ex + dx, ey + dy, ez + dz))
    lash = create_lofted_tube(
        f"GoatLash_{side_lbl}",
        points=lash_pts,
        radii=[0.0024, 0.0042, 0.0048, 0.0048, 0.0042, 0.0020],
        sides=8,
        subdiv=1,
    )
    dark_parts.append(lash)

    # Snug Soft Eyebrow projected directly onto GoatHead surface!
    brow_pts = []
    for bx_off, bz_off in [(-0.022, 0.056), (0.004, 0.063), (0.032, 0.051)]:
        bx = ex + side_s * bx_off
        bz = ez + bz_off
        nx_h = bx / 0.140
        nz_h = (bz - HEAD_CZ) / 0.138
        ny_h = -math.sqrt(max(0.08, 1.0 - nx_h * nx_h - nz_h * nz_h))
        by = HEAD_CY + ny_h * 0.146 - 0.003
        brow_pts.append((bx, by, bz))
    brow = create_lofted_tube(
        f"GoatBrow_{side_lbl}",
        points=brow_pts,
        radii=[0.0038, 0.0052, 0.0030],
        sides=8,
        subdiv=1,
    )
    dark_parts.append(brow)


# --- G. SHORT FLUFFY UPRIGHT TAIL (`tail` BONE) ---
for t_i, (dx, dz_h, r_b) in enumerate([
    ( 0.000, 0.092, 0.032),
    (-0.018, 0.072, 0.022),
    ( 0.018, 0.072, 0.022),
]):
    tail_tuft = create_lofted_tube(
        f"GoatTailTuft_{t_i}",
        points=[
            (dx * 0.4, 0.175, 0.252),
            (dx * 0.9, 0.214, 0.252 + dz_h * 0.55),
            (dx * 1.2, 0.230, 0.252 + dz_h),
        ],
        radii=[(r_b, r_b * 0.85), (r_b * 0.75, r_b * 0.65), (0.005, 0.004)],
        sides=8,
        subdiv=1,
    )
    assign_part_tag(tail_tuft, 6.0)
    fur_parts.append(tail_tuft)


# ==============================================================================
# 3. JOIN, UV UNWRAP & BAKE SEAM-DILATED 1024x1024 HIMALAYAN FUR + NORMAL MAP
# ==============================================================================
def join_objects(objs, new_name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = new_name
    return joined


fur_mesh_obj = join_objects(fur_parts, "HimalayanGoatFurBody")
horn_mesh_obj = join_objects(horn_parts, "HimalayanGoatHorns")
hoof_mesh_obj = join_objects(hoof_parts, "HimalayanGoatHooves")
pink_mesh_obj = join_objects(pink_parts, "HimalayanGoatPinkDetails")
dark_mesh_obj = join_objects(dark_parts, "HimalayanGoatFacialAccents")
eye_mesh_obj = join_objects(eye_objs, "HimalayanGoatEyes")

bpy.ops.object.select_all(action="DESELECT")
fur_mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = fur_mesh_obj
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(62.0), island_margin=0.018)
bpy.ops.object.mode_set(mode="OBJECT")


def bake_goat_fur_textures(mesh_obj, tex_size=1024):
    me = mesh_obj.data
    me.calc_loop_triangles()
    uv_layer = me.uv_layers.active.data
    part_attr = me.attributes.get("part_id")
    part_vals = np.zeros(len(me.vertices), dtype=np.float32)
    if part_attr:
        part_attr.data.foreach_get("value", part_vals)

    verts_co = np.zeros(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", verts_co)
    verts_co = verts_co.reshape((-1, 3))

    pos_map = np.zeros((tex_size, tex_size, 3), dtype=np.float32)
    part_map = np.zeros((tex_size, tex_size), dtype=np.float32)
    mask_map = np.zeros((tex_size, tex_size), dtype=bool)

    for tri in me.loop_triangles:
        l0, l1, l2 = tri.loops
        v0, v1, v2 = tri.vertices
        uv0, uv1, uv2 = uv_layer[l0].uv, uv_layer[l1].uv, uv_layer[l2].uv

        x0, y0 = uv0.x * (tex_size - 1), uv0.y * (tex_size - 1)
        x1, y1 = uv1.x * (tex_size - 1), uv1.y * (tex_size - 1)
        x2, y2 = uv2.x * (tex_size - 1), uv2.y * (tex_size - 1)

        min_x = max(0, int(math.floor(min(x0, x1, x2))) - 1)
        max_x = min(tex_size - 1, int(math.ceil(max(x0, x1, x2))) + 1)
        min_y = max(0, int(math.floor(min(y0, y1, y2))) - 1)
        max_y = min(tex_size - 1, int(math.ceil(max(y0, y1, y2))) + 1)
        if max_x < min_x or max_y < min_y:
            continue

        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-7:
            continue

        gx, gy = np.meshgrid(
            np.arange(min_x, max_x + 1, dtype=np.float32),
            np.arange(min_y, max_y + 1, dtype=np.float32),
        )
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / denom
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / denom
        w2 = 1.0 - w0 - w1

        inside = (w0 >= -0.05) & (w1 >= -0.05) & (w2 >= -0.05)
        if not np.any(inside):
            continue

        cw0 = np.clip(w0[inside], 0.0, 1.0)
        cw1 = np.clip(w1[inside], 0.0, 1.0)
        cw2 = np.clip(w2[inside], 0.0, 1.0)
        csum = np.maximum(1e-6, cw0 + cw1 + cw2)
        cw0 /= csum
        cw1 /= csum
        cw2 /= csum

        p_interp = cw0[:, None] * verts_co[v0] + cw1[:, None] * verts_co[v1] + cw2[:, None] * verts_co[v2]
        best_part = np.where(
            (cw0 >= cw1) & (cw0 >= cw2),
            part_vals[v0],
            np.where(cw1 >= cw2, part_vals[v1], part_vals[v2]),
        )

        pos_map[min_y : max_y + 1, min_x : max_x + 1][inside] = p_interp
        part_map[min_y : max_y + 1, min_x : max_x + 1][inside] = best_part
        mask_map[min_y : max_y + 1, min_x : max_x + 1][inside] = True

    x = pos_map[:, :, 0]
    y = pos_map[:, :, 1]
    z = pos_map[:, :, 2]
    ax = np.abs(x)
    pid = np.floor(part_map + 0.001)

    cream_bright = np.array([0.982, 0.958, 0.916], dtype=np.float32)
    beige_soft   = np.array([0.928, 0.878, 0.800], dtype=np.float32)
    caramel_warm = np.array([0.740, 0.460, 0.250], dtype=np.float32)
    brown_deep   = np.array([0.395, 0.230, 0.125], dtype=np.float32)

    beige_t = np.clip((0.28 - z) * 2.1, 0.0, 0.52)[..., None]
    col = cream_bright * (1.0 - beige_t) + beige_soft * beige_t

    fur1 = np.sin(x * 195.0 + np.sin(y * 110.0) * 2.1 + z * 95.0)
    fur2 = np.sin(y * 340.0 - z * 210.0 + np.cos(x * 220.0) * 1.5)
    fur_fiber = 0.58 * fur1 + 0.42 * fur2
    col = np.clip(col + fur_fiber[..., None] * 0.025, 0.0, 1.0)

    brown_w = np.zeros((tex_size, tex_size), dtype=np.float32)
    brown_w = np.where(pid == 7, 0.92, brown_w)

    # Warm caramel neck/shoulder ruff (leaving central throat & chest tuft creamy white!)
    neck_ruff = np.where(
        pid == 3,
        np.clip((ax - 0.036) * 18.0, 0.0, 0.92) * np.clip((z - 0.255) * 14.0, 0.25, 1.0),
        0.0,
    )
    torso_collar = np.where(
        pid == 1,
        np.clip((-y - 0.068) * 14.0, 0.0, 1.0)
        * np.clip((z - 0.240) * 16.0, 0.0, 1.0)
        * np.clip((ax - 0.042) * 18.0, 0.0, 0.85),
        0.0,
    )
    saddle_hint = np.where(
        pid == 1,
        np.clip((z - 0.305) * 16.0, 0.0, 0.28) * np.clip(1.0 - np.abs(y - 0.03) * 8.0, 0.0, 1.0),
        0.0,
    )
    brown_w = np.maximum(brown_w, np.maximum(neck_ruff, np.maximum(torso_collar, saddle_hint)))

    # Warm caramel cheeks & temples with bright creamy-white central blaze!
    hx = ax
    hy = y - HEAD_CY
    hz = z - HEAD_CZ
    blaze_half_width = 0.028 + np.clip((-hy - 0.04) * 0.26, 0.0, 0.036) + np.clip((-hz) * 0.22, 0.0, 0.030)
    head_side_brown = np.clip((hx - blaze_half_width) * 28.0, 0.0, 0.94)
    chin_white_guard = np.clip((hz + 0.080) * 24.0, 0.0, 1.0)
    brown_w = np.where(pid == 5, np.maximum(brown_w, head_side_brown * chin_white_guard), brown_w)

    # Lower legs transitioning from fluffy white thighs into warm tan shanks
    shank_tan = np.clip((0.125 - z) * 22.0, 0.0, 0.90)
    brown_w = np.where(pid == 4, np.maximum(brown_w, shank_tan), brown_w)
    brown_w = np.where(pid == 6, 0.0, brown_w)

    caramel_fur = np.clip(caramel_warm + fur_fiber[..., None] * 0.026, 0.0, 1.0)
    col = col * (1.0 - brown_w[..., None]) + caramel_fur * brown_w[..., None]

    # Dark espresso knee/fetlock spot on lower legs
    knee_spot = np.where(
        pid == 4,
        np.exp(-((z - 0.086) ** 2) / 0.00045) * np.clip((-y + 0.14) * 5.0, 0.4, 1.0) * 0.72,
        0.0,
    )
    col = col * (1.0 - knee_spot[..., None]) + brown_deep * knee_spot[..., None]

    # CRITICAL SEAM FIX: Dilate UV islands outward 8 pixels so zero seam hairlines ever appear on shanks or face!
    col_dilated, valid_dilated = dilate_uv_texture(col, mask_map, iterations=8)
    col_final = np.where(valid_dilated[..., None], col_dilated, cream_bright)

    rgba = np.ones((tex_size, tex_size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(col_final, 0.0, 1.0)
    albedo_img = bpy.data.images.new("GoatFurAlbedo", width=tex_size, height=tex_size, alpha=False)
    albedo_img.pixels.foreach_set(rgba.ravel())
    albedo_img.pack()

    height_field = np.where(mask_map, fur_fiber * 0.5 + 0.5, 0.5)
    dy_h, dx_h = np.gradient(height_field)
    strength = 1.65
    nx_m = -dx_h * strength
    ny_m = -dy_h * strength
    nz_m = np.ones_like(nx_m)
    norm_len = np.sqrt(nx_m * nx_m + ny_m * ny_m + nz_m * nz_m)
    n_rgba = np.ones((tex_size, tex_size, 4), dtype=np.float32)
    n_rgba[:, :, 0] = (nx_m / norm_len) * 0.5 + 0.5
    n_rgba[:, :, 1] = (ny_m / norm_len) * 0.5 + 0.5
    n_rgba[:, :, 2] = (nz_m / norm_len) * 0.5 + 0.5
    norm_img = bpy.data.images.new("GoatFurNormal", width=tex_size, height=tex_size, alpha=False)
    norm_img.colorspace_settings.name = "Non-Color"
    norm_img.pixels.foreach_set(n_rgba.ravel())
    norm_img.pack()

    return albedo_img, norm_img


def create_goat_blue_eye_image(name="GoatBlueEyeTex", size=512):
    """Planar-front 512x512 Pixar Sapphire-Blue Eye texture centered at UV (0.5, 0.5)!"""
    lin = np.linspace(-1.0, 1.0, size, dtype=np.float32)
    fx, fz = np.meshgrid(lin, lin)
    r = np.sqrt(fx * fx + fz * fz)
    phi = np.arctan2(fz, fx)

    pupil_r = 0.38
    iris_r = 0.68

    sclera = np.array([0.985, 0.990, 1.000], dtype=np.float32)
    limbal = np.array([0.030, 0.130, 0.325], dtype=np.float32)
    iris_outer = np.array([0.060, 0.450, 0.865], dtype=np.float32)
    iris_inner = np.array([0.360, 0.825, 1.000], dtype=np.float32)
    pupil_col = np.array([0.018, 0.020, 0.032], dtype=np.float32)

    col = np.broadcast_to(sclera, (size, size, 3)).copy()
    ao = np.clip(1.0 - np.maximum(0.0, r - iris_r) * 0.35, 0.80, 1.0)
    col *= ao[..., None]

    iris_t = np.clip((r - pupil_r) / (iris_r - pupil_r), 0.0, 1.0)
    fibers = 0.5 + 0.5 * np.sin(phi * 40.0 + np.sin(iris_t * 8.0) * 0.6)
    iris_col = iris_inner * (1.0 - iris_t[..., None] * 0.72) + iris_outer * (iris_t[..., None] * 0.72)
    iris_col = np.clip(iris_col + (fibers[..., None] - 0.5) * 0.11, 0.0, 1.0)

    limbal_mask = np.clip((iris_t - 0.78) * 4.8, 0.0, 1.0)
    iris_col = iris_col * (1.0 - limbal_mask[..., None] * 0.82) + limbal * (limbal_mask[..., None] * 0.82)

    in_iris = np.clip((iris_r - r) * 52.0, 0.0, 1.0)
    col = col * (1.0 - in_iris[..., None]) + iris_col * in_iris[..., None]

    in_pupil = np.clip((pupil_r - r) * 62.0, 0.0, 1.0)
    col = col * (1.0 - in_pupil[..., None]) + pupil_col * in_pupil[..., None]

    catch1 = np.clip(1.0 - ((fx + 0.19) ** 2 + (fz - 0.22) ** 2) / (0.125 ** 2), 0.0, 1.0) ** 0.35
    catch2 = np.clip(1.0 - ((fx - 0.17) ** 2 + (fz + 0.19) ** 2) / (0.062 ** 2), 0.0, 1.0) ** 0.45
    catch = np.where(r < iris_r * 1.04, np.clip(catch1 + catch2 * 0.88, 0.0, 1.0), 0.0)
    col = np.clip(col + catch[..., None] * 0.99, 0.0, 1.0)

    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = col
    img = bpy.data.images.new(name, width=size, height=size, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


albedo_img, normal_img = bake_goat_fur_textures(fur_mesh_obj, tex_size=1024)
eye_img = create_goat_blue_eye_image()


# ==============================================================================
# 4. PBR MATERIALS
# ==============================================================================
def make_pbr_textured_mat(name, albedo, normal=None, roughness=0.80, coat=0.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.05

    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = albedo
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

    if normal is not None:
        norm_tex = nt.nodes.new("ShaderNodeTexImage")
        norm_tex.image = normal
        norm_map = nt.nodes.new("ShaderNodeNormalMap")
        norm_map.inputs["Strength"].default_value = 0.65
        nt.links.new(norm_tex.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_solid_pbr_mat(name, rgb, roughness=0.50):
    mat = bpy.data.materials.new(name)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


fur_mat = make_pbr_textured_mat("GoatFurPBR", albedo_img, normal_img, roughness=0.80)
eye_mat = make_pbr_textured_mat("GoatEyeBluePBR", eye_img, None, roughness=0.06, coat=1.0)
horn_mat = make_solid_pbr_mat("GoatHornKeratinPBR", (0.45, 0.38, 0.32), roughness=0.48)
hoof_mat = make_solid_pbr_mat("GoatHoofCharcoalPBR", (0.12, 0.11, 0.11), roughness=0.42)
pink_mat = make_solid_pbr_mat("GoatPeachyPinkPBR", (0.87, 0.56, 0.49), roughness=0.42)
dark_mat = make_solid_pbr_mat("GoatAccentDarkPBR", (0.16, 0.09, 0.06), roughness=0.52)

fur_mesh_obj.data.materials.append(fur_mat)
eye_mesh_obj.data.materials.append(eye_mat)
horn_mesh_obj.data.materials.append(horn_mat)
hoof_mesh_obj.data.materials.append(hoof_mat)
pink_mesh_obj.data.materials.append(pink_mat)
dark_mesh_obj.data.materials.append(dark_mat)

assign_part_tag(horn_mesh_obj, 20.0)
assign_part_tag(hoof_mesh_obj, 21.0)
assign_part_tag(eye_mesh_obj, 22.0)

# Re-tag eyelid vertices explicitly as 12.0 before joining!
for poly in fur_mesh_obj.data.polygons:
    pass
# Note: GoatEyelid was tagged 7.0 for caramel texture baking; now tag its vertices 12.0 for skinning!
part_attr_fur = fur_mesh_obj.data.attributes.get("part_id")
fur_pids = np.zeros(len(fur_mesh_obj.data.vertices), dtype=np.float32)
part_attr_fur.data.foreach_get("value", fur_pids)
for idx, v in enumerate(fur_mesh_obj.data.vertices):
    if int(fur_pids[idx] + 0.01) == 7 and abs(v.co.x) < 0.105:
        fur_pids[idx] = 12.0
part_attr_fur.data.foreach_set("value", fur_pids)

goat_char_obj = join_objects(
    [fur_mesh_obj, eye_mesh_obj, horn_mesh_obj, hoof_mesh_obj, pink_mesh_obj, dark_mesh_obj],
    "HimalayanGoatCharacter",
)


# ==============================================================================
# 5. ARMATURE SKELETAL RIG (12 NAMED BONES) & SMOOTH VERTEX SKINNING
# ==============================================================================
arm_data = bpy.data.armatures.new("GoatArmature")
arm_obj = bpy.data.objects.new("GoatRig", arm_data)
bpy.context.collection.objects.link(arm_obj)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones


def add_bone(name, head, tail, parent_name=None):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent_name:
        b.parent = eb[parent_name]
    return b


add_bone("root",    (0.0, 0.0, 0.0),         (0.0, 0.0, 0.14))
add_bone("spine",   (0.0, 0.06, 0.22),       (0.0, -0.09, 0.24), "root")
add_bone("head",    (0.0, -0.11, 0.30),      (0.0, -0.15, 0.52), "spine")
add_bone("ear.L",   (-0.105, -0.15, 0.458),  (-0.235, -0.13, 0.468), "head")
add_bone("ear.R",   ( 0.105, -0.15, 0.458),  ( 0.235, -0.13, 0.468), "head")
add_bone("lid.L",   (-0.056, HEAD_CY - 0.098, HEAD_CZ + 0.018), (-0.056, HEAD_CY - 0.144, HEAD_CZ + 0.018), "head")
add_bone("lid.R",   ( 0.056, HEAD_CY - 0.098, HEAD_CZ + 0.018), ( 0.056, HEAD_CY - 0.144, HEAD_CZ + 0.018), "head")
add_bone("leg.FL",  (-0.074, -0.094, 0.205), (-0.074, -0.105, 0.01), "spine")
add_bone("leg.FR",  ( 0.074, -0.094, 0.205), ( 0.074, -0.105, 0.01), "spine")
add_bone("leg.BL",  (-0.078,  0.115, 0.205), (-0.078,  0.105, 0.01), "spine")
add_bone("leg.BR",  ( 0.078,  0.115, 0.205), ( 0.078,  0.105, 0.01), "spine")
add_bone("tail",    (0.0, 0.175, 0.252),     (0.0, 0.230, 0.345), "spine")

bpy.ops.object.mode_set(mode="OBJECT")

bone_names = [
    "root", "spine", "head", "ear.L", "ear.R", "lid.L", "lid.R",
    "leg.FL", "leg.FR", "leg.BL", "leg.BR", "tail",
]
vgroups = {bn: goat_char_obj.vertex_groups.new(name=bn) for bn in bone_names}

me_char = goat_char_obj.data
part_attr_final = me_char.attributes.get("part_id")
p_ids = np.zeros(len(me_char.vertices), dtype=np.float32)
if part_attr_final:
    part_attr_final.data.foreach_get("value", p_ids)

for idx, v in enumerate(me_char.vertices):
    co = v.co
    ptag = int(math.floor(p_ids[idx] + 0.001))
    weights = {}

    if ptag == 12:
        weights["lid.L" if co.x < 0 else "lid.R"] = 1.0
    elif abs(co.x) > 0.112 and co.z > 0.42 and co.z < 0.50 and co.y < -0.09:
        eb_name = "ear.L" if co.x < 0 else "ear.R"
        weights[eb_name] = 0.88
        weights["head"] = 0.12
    elif co.y > 0.165 and co.z > 0.242:
        weights["tail"] = 0.90
        weights["spine"] = 0.10
    elif ptag in (4, 21):
        if co.y < 0:
            lb = "leg.FL" if co.x < 0 else "leg.FR"
        else:
            lb = "leg.BL" if co.x < 0 else "leg.BR"
        sh_blend = max(0.0, min(0.60, (co.z - 0.172) * 6.5)) if ptag == 4 else 0.0
        weights[lb] = 1.0 - sh_blend
        if sh_blend > 0.01:
            weights["spine"] = sh_blend
    elif ptag in (5, 6, 20, 22) or co.z > 0.320 or (co.y < -0.115 and co.z > 0.235):
        if co.y > 0.15 and co.z < 0.37:
            weights["tail"] = 1.0
        else:
            neck_b = max(0.0, min(0.45, (0.335 - co.z) * 5.5)) if (co.y > -0.15 and ptag not in (20, 22)) else 0.0
            weights["head"] = 1.0 - neck_b
            if neck_b > 0.01:
                weights["spine"] = neck_b
    else:
        weights["spine"] = 1.0

    w_sum = sum(weights.values())
    for bn, w in weights.items():
        if w > 0.001:
            vgroups[bn].add([idx], w / w_sum, "REPLACE")

goat_char_obj.parent = arm_obj
arm_mod = goat_char_obj.modifiers.new("Armature", "ARMATURE")
arm_mod.object = arm_obj


# ==============================================================================
# 6. AUTHOR ALL 6 GOAT SKELETAL ANIMATION CLIPS (NLA_TRACKS @ 24 FPS)
# ==============================================================================
arm_obj.animation_data_create()
for pb in arm_obj.pose.bones:
    pb.rotation_mode = "XYZ"


def reset_pose():
    for pb in arm_obj.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def create_action_with_slot(name):
    act = bpy.data.actions.new(name=name)
    arm_obj.animation_data.action = act
    if hasattr(arm_obj.animation_data, "action_slot") and hasattr(act, "slots") and len(act.slots) == 0:
        slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
        arm_obj.animation_data.action_slot = slot
    return act


def push_to_nla(act, name):
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, act)
    strip.name = name
    arm_obj.animation_data.action = None


ALL_ANIM_BONES = [
    "spine", "head", "ear.L", "ear.R", "lid.L", "lid.R",
    "leg.FL", "leg.FR", "leg.BL", "leg.BR", "tail",
]


def key_bones(frame):
    for bn in ALL_ANIM_BONES:
        pb = arm_obj.pose.bones[bn]
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if bn == "spine":
            pb.keyframe_insert(data_path="location", frame=frame)


# 1. IDLE: Calm Breathing, +X Eyelid Blink, Ear Flutter, Head Look & Tail Wag
act_idle = create_action_with_slot("IDLE")
for f in range(1, 59, 3):
    reset_pose()
    u = (f - 1) / 57.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.007 * math.sin(ang), 0.0)
    pb["spine"].rotation_euler = (0.015 * math.sin(ang), 0.0, 0.012 * math.sin(ang))
    pb["head"].rotation_euler = (0.05 * math.sin(ang), 0.11 * math.sin(ang), 0.06 * math.cos(ang))
    ear_flap = math.exp(-((f - 38.0) ** 2) / 9.0) * 0.28
    pb["ear.L"].rotation_euler = (0.0, -0.05 * math.sin(ang) - ear_flap, 0.0)
    pb["ear.R"].rotation_euler = (0.0, 0.05 * math.sin(ang) + ear_flap, 0.0)
    pb["tail"].rotation_euler = (0.08 * math.sin(ang * 2.0), 0.0, 0.26 * math.sin(ang * 2.0))
    blink = math.exp(-((f - 22.0) ** 2) / 4.5) * 1.15
    pb["lid.L"].rotation_euler = (blink, 0.0, 0.0)
    pb["lid.R"].rotation_euler = (blink, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_idle, "IDLE")

# 2. WALKING: Grounded 4-Legged Quadruped Walk Cycle
act_walk = create_action_with_slot("WALKING")
for f in range(1, 13):
    reset_pose()
    u = (f - 1) / 11.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.013 * abs(math.sin(ang)), 0.0)
    pb["spine"].rotation_euler = (0.025 * math.sin(ang * 2.0), 0.038 * math.sin(ang), 0.0)
    pb["head"].rotation_euler = (0.065 * math.sin(ang * 2.0), 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.0, -0.09 * math.sin(ang * 2.0), 0.0)
    pb["ear.R"].rotation_euler = (0.0, 0.09 * math.sin(ang * 2.0), 0.0)
    swing = 0.50 * math.sin(ang)
    pb["leg.FL"].rotation_euler = (swing, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (swing * 0.92, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (-swing, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-swing * 0.92, 0.0, 0.0)
    pb["tail"].rotation_euler = (0.0, 0.0, 0.24 * math.sin(ang))
    key_bones(f)
push_to_nla(act_walk, "WALKING")

# 3. RUNNING: Brisk Mountain-Goat Trot
act_run = create_action_with_slot("RUNNING")
for f in range(1, 10):
    reset_pose()
    u = (f - 1) / 8.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.024 * math.sin(ang), 0.0)
    pb["spine"].rotation_euler = (0.10 * math.sin(ang), 0.0, 0.0)
    pb["head"].rotation_euler = (-0.08 * math.sin(ang), 0.0, 0.0)
    pb["leg.FL"].rotation_euler = (0.68 * math.sin(ang), 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (0.68 * math.sin(ang + 0.4), 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-0.65 * math.sin(ang), 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (-0.65 * math.sin(ang + 0.4), 0.0, 0.0)
    pb["tail"].rotation_euler = (0.15, 0.0, 0.25 * math.sin(ang * 2.0))
    key_bones(f)
push_to_nla(act_run, "RUNNING")

# 4. SMALL_JUMP: Nimble Playful Hop
act_hop = create_action_with_slot("SMALL_JUMP")
for f in range(1, 12):
    reset_pose()
    u = (f - 1) / 10.0
    arc = math.sin(u * math.pi)
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.095 * arc, 0.0)
    pb["head"].rotation_euler = (0.16 * arc, 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.0, -0.25 * arc, 0.0)
    pb["ear.R"].rotation_euler = (0.0, 0.25 * arc, 0.0)
    pb["leg.FL"].rotation_euler = (0.35 * arc, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (0.35 * arc, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-0.35 * arc, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (-0.35 * arc, 0.0, 0.0)
    pb["tail"].rotation_euler = (0.20 * arc, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_hop, "SMALL_JUMP")

# 5. CAPTURED: Startled Ear-Flare & Recoil Tumble
act_cap = create_action_with_slot("CAPTURED")
for f, k in [(1, 0.0), (5, 1.0), (13, 0.65)]:
    reset_pose()
    pb = arm_obj.pose.bones
    pb["head"].rotation_euler = (0.24 * k, 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.0, -0.42 * k, 0.15 * k)
    pb["ear.R"].rotation_euler = (0.0, 0.42 * k, -0.15 * k)
    pb["leg.FL"].rotation_euler = (-0.32 * k, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (0.28 * k, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (0.26 * k, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (-0.24 * k, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_cap, "CAPTURED")

# 6. VICTORY: Joyful Celebratory Bounce, Ear Wave & Tail Wag
act_vic = create_action_with_slot("VICTORY")
for f in range(1, 18, 2):
    reset_pose()
    u = (f - 1) / 16.0
    ang = u * 2.0 * math.pi
    hop = max(0.0, math.sin(ang))
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.088 * hop, 0.0)
    pb["head"].rotation_euler = (0.22 * hop, 0.0, 0.10 * math.sin(ang))
    pb["ear.L"].rotation_euler = (0.0, -0.34 * hop, 0.0)
    pb["ear.R"].rotation_euler = (0.0, 0.34 * hop, 0.0)
    pb["tail"].rotation_euler = (0.12, 0.0, 0.38 * math.sin(ang * 2.0))
    key_bones(f)
push_to_nla(act_vic, "VICTORY")

reset_pose()


# ==============================================================================
# 7. EXPORT OPTIMIZED GLB & RENDER 4-ANGLE STUDIO SHEET
# ==============================================================================
tri_count = sum(len(p.vertices) - 2 for p in goat_char_obj.data.polygons)
print(f"Himalayan Goat v2 Mesh: {len(goat_char_obj.data.vertices)} verts, {tri_count} tris")

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=88,
    export_yup=True,
    export_skins=True,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_apply=False,
)
print(f"Exported {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")

import sys
if "--skip-preview" in sys.argv:
    sys.exit(0)

world = bpy.data.worlds.new("StudioWorld")
scene.world = world
bg_node = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg_node.inputs["Color"].default_value = (0.17, 0.22, 0.31, 1.0)
bg_node.inputs["Strength"].default_value = 0.95

bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1.2, fill_type="NGON", location=(0, 0, 0.0))
ground = bpy.context.active_object
ground.data.materials.append(make_solid_pbr_mat("GroundMat", (0.34, 0.24, 0.17), roughness=0.82))


def add_light(name, energy, loc, rot, color=(1.0, 1.0, 1.0)):
    ld = bpy.data.lights.new(name, type="AREA")
    ld.energy = energy
    ld.color = color
    ld.size = 1.6
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = rot
    bpy.context.collection.objects.link(lo)


add_light("KeyLight", 42.0, (1.1, -1.6, 1.5), (math.radians(52), 0, math.radians(32)), (1.0, 0.96, 0.90))
add_light("FillLight", 22.0, (-1.4, -1.3, 1.0), (math.radians(62), 0, math.radians(-42)), (0.85, 0.93, 1.0))
add_light("RimLight", 34.0, (0.2, 1.6, 1.4), (math.radians(-50), 0, 0), (1.0, 0.92, 0.80))

cam_data = bpy.data.cameras.new("InspectCam")
cam_data.lens = 64
cam_obj = bpy.data.objects.new("InspectCam", cam_data)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

scene.render.engine = "CYCLES"
scene.cycles.samples = 36
scene.render.resolution_x = 512
scene.render.resolution_y = 512

target = Vector((0.0, -0.02, 0.30))
views = [
    ("front",     Vector((0.0, -1.42, 0.32))),
    ("three_qtr", Vector((0.88, -1.18, 0.40))),
    ("side",      Vector((1.42, -0.03, 0.33))),
    ("iso_board", Vector((0.84, -1.06, 1.02))),
]

panel_imgs = []
for vname, cpos in views:
    cam_obj.location = cpos
    direction = (target - cpos).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    p_path = os.path.join(PREVIEW_DIR, f"goat_v2_{vname}.png")
    scene.render.filepath = p_path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p_path)
    buf = np.zeros(512 * 512 * 4, dtype=np.float32)
    im.pixels.foreach_get(buf)
    panel_imgs.append(buf.reshape((512, 512, 4)))

top_row = np.concatenate([panel_imgs[0], panel_imgs[1]], axis=1)
bot_row = np.concatenate([panel_imgs[3], panel_imgs[2]], axis=1)
sheet = np.concatenate([bot_row, top_row], axis=0)

sheet_img = bpy.data.images.new("GoatSheetV2", width=1024, height=1024, alpha=True)
sheet_img.pixels.foreach_set(sheet.ravel())
sheet_img.filepath_raw = PREVIEW_PNG
sheet_img.file_format = "PNG"
sheet_img.save()
print("Saved v2 Goat preview sheet:", PREVIEW_PNG)
