"""
Blender 5.3 Production 3D Character Sculptor, UV Fur Baker, Skeletal Rigger & Animator (v2 Polished)
Target: Bengal Tiger ("Bagh") for Bagh-Chal 3D — matching the cute animated-movie reference image.
"""

import os
import math
import bpy
import bmesh
import numpy as np
from mathutils import Vector

OUT_GLB = r"a:\infinitegame\public\models\bagh-chal\bengal_tiger.glb"
PREVIEW_DIR = r"C:\Users\tanse\.gemini\antigravity\brain\19eecb4a-169d-4f10-8f7d-94a70203bdb6\scratch"
PREVIEW_PNG = os.path.join(PREVIEW_DIR, "tiger_preview_sheet_v2.png")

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
    """
    Creates a thin rear-upper spherical eyelid cap (lat 96..170 deg, completely BEHIND
    the visible front hemisphere in rest pose -> zero visor overhang!) that sweeps smoothly
    forward & down over the front cornea when rotated +1.35 rad around +X during a blink!
    """
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    cx, cy, cz = center
    u_steps, v_steps = 14, 7
    grid = []
    for iv in range(v_steps + 1):
        lat = math.radians(96.0 + (72.0 * iv) / v_steps)  # >90 deg => ly > 0 (tucked inside skull in rest pose!)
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
    """Bleeds UV island edge colors outward by `iterations` texels so zero UV seam lines ever appear!"""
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
# 2. SCULPT THE CUTE ANIMATED-MOVIE BENGAL TIGER (SEAMLESS ANATOMY!)
# ==============================================================================
fur_parts = []
pink_parts = []
dark_parts = []
whisker_parts = []


# --- A. TORSO, INTEGRATED FLUFFY CHEST & SEAMLESS NECK ---
def sculpt_torso(px, py, pz, nx, ny, nz):
    # Proud rounded Pixar tiger-cub chest (-Y) and plush haunches (+Y)
    chest_swell = max(0.0, -ny)
    px *= 1.0 + chest_swell * 0.14 - max(0.0, ny) * 0.06
    pz *= 1.0 + chest_swell * 0.18
    # Integrated soft fluffy chest fur contour (no detached bib plate!)
    if ny < -0.30 and nz < 0.35:
        ruff_wave = (0.5 + 0.5 * math.cos(nx * 10.0)) * 0.016 * max(0.0, -ny - 0.30)
        py -= ruff_wave + 0.012 * max(0.0, -ny - 0.4)
        pz -= 0.010 * max(0.0, -ny - 0.5) * max(0.0, -nz)
    if nz < -0.2:
        pz *= 0.90
    return px, py, pz


torso_obj = create_quad_ellipsoid(
    "TigerTorso", rx=0.146, ry=0.212, rz=0.136, center=(0.0, 0.015, 0.242), subdiv=1, cuts=3, sculpt_fn=sculpt_torso
)
assign_part_tag(torso_obj, 1.0)
fur_parts.append(torso_obj)

# Seamless Sculpted Neck bridging proud chest into oversized head (eliminates side-view neck gap!)
neck_obj = create_lofted_tube(
    "TigerNeck",
    points=[(0.0, -0.095, 0.255), (0.0, -0.122, 0.325), (0.0, -0.140, 0.395)],
    radii=[(0.118, 0.115), (0.112, 0.108), (0.116, 0.110)],
    sides=14,
    subdiv=1,
)
assign_part_tag(neck_obj, 1.0)
fur_parts.append(neck_obj)


# --- B. FOUR INTEGRATED MUSCULAR-CUTE LEGS + SOFT 4-TOED WHITE PAWS (Z = 0.000!) ---
leg_specs = [
    ("FL", -0.092, -0.112, True),
    ("FR",  0.092, -0.112, True),
    ("BL", -0.095,  0.125, False),
    ("BR",  0.095,  0.125, False),
]
for tag, lx, ly, is_front in leg_specs:
    # Top of leg tucks smoothly INSIDE the shoulder/haunch at z=0.285 so zero joint step appears!
    if is_front:
        leg_pts = [
            (lx * 0.68, ly + 0.020, 0.285),
            (lx * 0.94, ly + 0.004, 0.205),
            (lx,        ly - 0.008, 0.125),
            (lx,        ly - 0.016, 0.060),
            (lx,        ly - 0.020, 0.022),
        ]
        leg_rad = [(0.064, 0.070), (0.056, 0.058), (0.048, 0.049), (0.044, 0.045), (0.048, 0.052)]
    else:
        leg_pts = [
            (lx * 0.68, ly - 0.020, 0.285),
            (lx * 0.98, ly + 0.015, 0.195),
            (lx,        ly + 0.004, 0.120),
            (lx,        ly - 0.008, 0.058),
            (lx,        ly - 0.014, 0.022),
        ]
        leg_rad = [(0.068, 0.076), (0.062, 0.066), (0.048, 0.050), (0.043, 0.044), (0.048, 0.052)]

    leg = create_lofted_tube(f"Leg_{tag}", leg_pts, leg_rad, sides=10, subdiv=1, flatten_z_min=0.0)
    assign_part_tag(leg, 3.0)
    fur_parts.append(leg)

    # Soft Plump White Paw Cushion + 4 Individual Chubby Toes flush at Z = 0.000
    paw_y = ly - 0.032
    paw = create_quad_ellipsoid(
        f"Paw_{tag}",
        rx=0.055,
        ry=0.058,
        rz=0.030,
        center=(lx, paw_y, 0.025),
        subdiv=1,
        cuts=1,
        sculpt_fn=lambda px, py, pz, nx, ny, nz: (px, py, max(-0.025, pz)),
    )
    assign_part_tag(paw, 4.0)
    fur_parts.append(paw)

    for t_idx, ang_deg in enumerate([-33.0, -11.0, 11.0, 33.0]):
        rad = math.radians(ang_deg)
        tx = lx + math.sin(rad) * 0.043
        ty = paw_y - math.cos(rad) * 0.046
        toe = create_quad_ellipsoid(
            f"Toe_{tag}_{t_idx}",
            rx=0.017,
            ry=0.022,
            rz=0.018,
            center=(tx, ty, 0.017),
            subdiv=1,
            cuts=1,
            sculpt_fn=lambda px, py, pz, nx, ny, nz: (px, py, max(-0.017, pz)),
        )
        assign_part_tag(toe, 4.0)
        fur_parts.append(toe)


# --- C. OVERSIZED CUTE PIXAR TIGER HEAD WITH SOFT INTEGRATED CHEEK RUFFS ---
HEAD_CX, HEAD_CY, HEAD_CZ = 0.0, -0.150, 0.438


def sculpt_tiger_head(px, py, pz, nx, ny, nz):
    # Adorable wide pear-shaped plush tiger cub head matching Reference Image 1!
    lower_cheek = math.exp(-((nz + 0.24) ** 2) / 0.20) * max(0.0, 1.0 - abs(ny + 0.08) * 0.85)
    px *= 1.0 + 0.30 * lower_cheek
    # Softly scalloped cheek-ruff fur waves integrated directly into the wide cheek silhouette!
    if abs(nx) > 0.55 and nz < 0.12 and nz > -0.68:
        wave = 0.5 + 0.5 * math.cos((nz + 0.25) * 24.0)
        px += (1.0 if nx > 0 else -1.0) * wave * 0.016 * lower_cheek
        pz -= wave * 0.008 * lower_cheek
    # Gently domed cute forehead
    if nz > 0.22:
        px *= 1.0 - 0.11 * (nz - 0.22)
    # Smooth recessed eye sockets so big blue eyes sit naturally inside the face
    if ny < -0.35:
        for sx in (-1.0, 1.0):
            dx = nx - sx * 0.33
            dz = nz - 0.07
            socket = math.exp(-(dx * dx / 0.065 + dz * dz / 0.075))
            py += socket * 0.032
    return px, py, pz


head_obj = create_quad_ellipsoid(
    "TigerHead",
    rx=0.180,
    ry=0.156,
    rz=0.168,
    center=(HEAD_CX, HEAD_CY, HEAD_CZ),
    subdiv=2,
    cuts=2,
    sculpt_fn=sculpt_tiger_head,
)
assign_part_tag(head_obj, 5.0)
fur_parts.append(head_obj)

# Soft Downward-Sweeping Cheek Fur Tufts blended smoothly into cheek contour
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    for r_i, (z_off, x_start, x_end, z_drop, rad_b) in enumerate([
        (-0.014, 0.135, 0.212, -0.036, 0.042),
        (-0.048, 0.142, 0.218, -0.048, 0.044),
        (-0.080, 0.128, 0.192, -0.052, 0.036),
    ]):
        ruff = create_lofted_tube(
            f"CheekTuft_{side_lbl}_{r_i}",
            points=[
                (side_s * x_start, HEAD_CY - 0.015, HEAD_CZ + z_off),
                (side_s * ((x_start + x_end) * 0.54), HEAD_CY - 0.018, HEAD_CZ + z_off + z_drop * 0.52),
                (side_s * x_end, HEAD_CY - 0.005, HEAD_CZ + z_off + z_drop),
            ],
            radii=[(rad_b, rad_b * 0.72), (rad_b * 0.52, rad_b * 0.42), (0.003, 0.002)],
            sides=8,
            subdiv=1,
        )
        assign_part_tag(ruff, 6.0)
        fur_parts.append(ruff)

# Cute Fluffy Crown Hair Tuft (compact dark-tipped tuft on top of head like Reference Image 1!)
for b_i, (dx, dy, h, rb) in enumerate([
    ( 0.000, -0.012, 0.068, 0.024),
    (-0.020, -0.008, 0.060, 0.020),
    ( 0.020, -0.008, 0.062, 0.020),
    (-0.032,  0.004, 0.046, 0.016),
    ( 0.032,  0.004, 0.048, 0.016),
]):
    base_z = HEAD_CZ + 0.152
    tuft = create_lofted_tube(
        f"CrownTuft_{b_i}",
        points=[
            (dx * 0.4, HEAD_CY + dy, base_z - 0.006),
            (dx * 0.85, HEAD_CY + dy - 0.006, base_z + h * 0.55),
            (dx * 1.15, HEAD_CY + dy + 0.004, base_z + h),
        ],
        radii=[(rb, rb * 0.85), (rb * 0.65, rb * 0.55), (0.006, 0.005)],
        sides=8,
        subdiv=1,
    )
    assign_part_tag(tuft, 7.0)
    fur_parts.append(tuft)

# Snug Cute Cub Snout Bridge, Plump White Whisker Pads & Fluffy Chin/Jaw
snout_bridge = create_quad_ellipsoid(
    "SnoutBridge",
    rx=0.044,
    ry=0.044,
    rz=0.042,
    center=(0.0, HEAD_CY - 0.132, HEAD_CZ - 0.010),
    subdiv=1,
)
assign_part_tag(snout_bridge, 9.0)
fur_parts.append(snout_bridge)

for side_s in (-1.0, 1.0):
    mpad = create_quad_ellipsoid(
        f"MuzzlePad_{'L' if side_s < 0 else 'R'}",
        rx=0.054,
        ry=0.044,
        rz=0.040,
        center=(side_s * 0.042, HEAD_CY - 0.136, HEAD_CZ - 0.050),
        subdiv=1,
    )
    assign_part_tag(mpad, 8.0)
    fur_parts.append(mpad)

chin_obj = create_quad_ellipsoid(
    "TigerChinJaw",
    rx=0.056,
    ry=0.048,
    rz=0.042,
    center=(0.0, HEAD_CY - 0.118, HEAD_CZ - 0.096),
    subdiv=1,
)
assign_part_tag(chin_obj, 2.0)
fur_parts.append(chin_obj)

# Cute Soft Coral-Pink Heart Nose tucked cleanly onto muzzle
nose_obj = create_quad_ellipsoid(
    "TigerNose",
    rx=0.032,
    ry=0.020,
    rz=0.022,
    center=(0.0, HEAD_CY - 0.170, HEAD_CZ - 0.028),
    subdiv=1,
    sculpt_fn=lambda px, py, pz, nx, ny, nz: (px * (0.55 + 0.55 * ((nz + 1.0) * 0.5)), py, pz),
)
pink_parts.append(nose_obj)

# Snug Friendly Smile Line tucked right under muzzle pads
for side_s in (-1.0, 1.0):
    smile = create_lofted_tube(
        f"SmileLine_{'L' if side_s < 0 else 'R'}",
        points=[
            (0.0, HEAD_CY - 0.172, HEAD_CZ - 0.049),
            (side_s * 0.026, HEAD_CY - 0.172, HEAD_CZ - 0.068),
            (side_s * 0.060, HEAD_CY - 0.158, HEAD_CZ - 0.062),
            (side_s * 0.080, HEAD_CY - 0.138, HEAD_CZ - 0.048),
        ],
        radii=[0.0038, 0.0044, 0.0040, 0.0025],
        sides=8,
        subdiv=1,
    )
    dark_parts.append(smile)


# --- D. ROUNDED TIGER EARS WITH WHITE FUR RIM, BLACK TIPS & PINK INNER HOLLOW ---
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    ecx = side_s * 0.150
    ecy = HEAD_CY + 0.015
    ecz = HEAD_CZ + 0.132

    def make_ear_sculpt(s_sign):
        def _sculpt(px, py, pz, nx, ny, nz):
            if ny < -0.2:
                cup = max(0.0, 1.0 - (nx * nx + nz * nz) * 1.15)
                py += cup * 0.018
            ang = -s_sign * 0.36
            return px * math.cos(ang) - pz * math.sin(ang), py, px * math.sin(ang) + pz * math.cos(ang)
        return _sculpt

    ear_outer = create_quad_ellipsoid(
        f"EarOuter_{side_lbl}", rx=0.062, ry=0.034, rz=0.068, center=(ecx, ecy, ecz), subdiv=1, sculpt_fn=make_ear_sculpt(side_s)
    )
    assign_part_tag(ear_outer, 10.0)
    fur_parts.append(ear_outer)

    ear_inner = create_quad_ellipsoid(
        f"EarInner_{side_lbl}",
        rx=0.036,
        ry=0.014,
        rz=0.041,
        center=(ecx - side_s * 0.004, ecy - 0.018, ecz - 0.004),
        subdiv=1,
        sculpt_fn=make_ear_sculpt(side_s),
    )
    pink_parts.append(ear_inner)


# --- E. HUGE WIDE-OPEN EXPRESSIVE BLUE EYES + TUCKED BLINKING EYELIDS + SNUG LASHES & BROWS ---
eye_objs = []
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    ex = side_s * 0.060
    ey = HEAD_CY - 0.104
    ez = HEAD_CZ + 0.020
    eye_r = 0.052

    # IMPORTANT: location=(0,0,0) so object origin stays at world origin when joined!
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=eye_r, location=(0.0, 0.0, 0.0))
    eye = bpy.context.active_object
    eye.name = f"TigerEye_{side_lbl}"
    conv = side_s * 0.05
    for v in eye.data.vertices:
        lx, ly, lz = v.co.x, v.co.y, v.co.z
        ry0 = -lz * 0.82
        rz0 = ly
        rx1 = lx * math.cos(conv) - ry0 * math.sin(conv)
        ry1 = lx * math.sin(conv) + ry0 * math.cos(conv)
        v.co = Vector((ex + rx1, ey + ry1, ez + rz0))

    # Assign exact planar-front UVs directly from 3D front face (-Y) so blue iris & pupil ALWAYS face straight forward!
    uv_data = eye.data.uv_layers.active.data
    for poly in eye.data.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = eye.data.loops[li].vertex_index
            co = eye.data.vertices[vi].co
            dx = (co.x - ex) / eye_r
            dy = (co.y - ey) / (eye_r * 0.82)
            dz = (co.z - ez) / eye_r
            if dy < 0.15:
                u_val = 0.5 + dx * 0.48
                v_val = 0.5 + dz * 0.48
            else:
                u_val = 0.03
                v_val = 0.03
            uv_data[li].uv = (max(0.01, min(0.99, u_val)), max(0.01, min(0.99, v_val)))
    eye_objs.append(eye)

    # Tucked Blinking Eyelid Cap (100% open in rest pose, sweeps closed on +X rotation!)
    lid = create_tucked_eyelid_cap(f"Eyelid_{side_lbl}", (ex, ey, ez), eye_r * 1.04)
    assign_part_tag(lid, 12.0)
    fur_parts.append(lid)

    # Snug 3D Winged Upper Eyelash hugging the actual top rim of the eyeball!
    lash_pts = []
    for k in range(7):
        u = k / 6.0
        ang = math.radians(-58.0 + u * 118.0)
        dx = side_s * math.sin(ang) * (eye_r * 0.98)
        dz = math.cos(ang) * (eye_r * 0.96)
        inside_sq = max(0.0, (eye_r * 1.01) ** 2 - dx * dx - dz * dz)
        dy = -math.sqrt(inside_sq) * 0.83 - 0.002
        if k == 6:
            # Cute outer eyeliner wing!
            dx += side_s * 0.011
            dz += 0.007
            dy += 0.005
        lash_pts.append((ex + dx, ey + dy, ez + dz))
    lash = create_lofted_tube(
        f"UpperLash_{side_lbl}",
        points=lash_pts,
        radii=[0.0028, 0.0048, 0.0058, 0.0060, 0.0058, 0.0050, 0.0022],
        sides=8,
        subdiv=1,
    )
    dark_parts.append(lash)

    # Snug 3D Expressive Black Eyebrow resting right on the white supra-orbital brow!
    brow_pts = []
    for bx_off, bz_off in [(-0.032, 0.064), (-0.002, 0.073), (0.032, 0.064), (0.054, 0.048)]:
        bx = ex + side_s * bx_off
        bz = ez + bz_off
        # Project Y directly onto the front surface of the TigerHead ellipsoid so it never floats!
        nx_h = bx / 0.182
        nz_h = (bz - HEAD_CZ) / 0.170
        ny_h = -math.sqrt(max(0.08, 1.0 - nx_h * nx_h - nz_h * nz_h))
        by = HEAD_CY + ny_h * 0.156 - 0.003
        brow_pts.append((bx, by, bz))
    brow = create_lofted_tube(
        f"Eyebrow_{side_lbl}",
        points=brow_pts,
        radii=[0.0048, 0.0068, 0.0060, 0.0028],
        sides=8,
        subdiv=1,
    )
    dark_parts.append(brow)


# --- F. GRACEFUL WHITE 3D WHISKERS ---
for side_s in (-1.0, 1.0):
    side_lbl = "L" if side_s < 0 else "R"
    for w_i, (dz_off, dy_off, pitch_z, len_w) in enumerate([
        ( 0.008, -0.008,  0.018, 0.135),
        (-0.003, -0.012,  0.002, 0.150),
        (-0.013, -0.010, -0.014, 0.140),
        (-0.022, -0.005, -0.026, 0.118),
    ]):
        wx0 = side_s * 0.072
        wy0 = HEAD_CY - 0.144 + dy_off
        wz0 = HEAD_CZ - 0.044 + dz_off
        whisk = create_lofted_tube(
            f"Whisker_{side_lbl}_{w_i}",
            points=[
                (wx0, wy0, wz0),
                (wx0 + side_s * len_w * 0.5, wy0 + 0.018, wz0 + pitch_z * 0.6),
                (wx0 + side_s * len_w, wy0 + 0.048, wz0 + pitch_z - 0.012),
            ],
            radii=[0.0024, 0.0016, 0.0005],
            sides=6,
            subdiv=0,
        )
        whisker_parts.append(whisk)


# --- G. LONG CURVED STRIPED TAIL WITH FLUFFY WHITE TIP ---
tail_pts = [
    (0.0, 0.185, 0.252),
    (0.0, 0.265, 0.236),
    (0.0, 0.335, 0.262),
    (0.0, 0.382, 0.328),
    (0.0, 0.400, 0.405),
    (0.0, 0.386, 0.468),
]
tail_rad = [0.034, 0.029, 0.026, 0.025, 0.029, 0.039]
tail_obj = create_lofted_tube("TigerTail", tail_pts, tail_rad, sides=12, subdiv=1)
tail_attr = tail_obj.data.attributes.new(name="part_id", type="FLOAT", domain="POINT")
t_vals = [
    11.0 + min(0.99, max(0.0, ((v.co.y - 0.185) * 0.65 + max(0.0, v.co.z - 0.24) * 0.95) / 0.36))
    for v in tail_obj.data.vertices
]
tail_attr.data.foreach_set("value", t_vals)
fur_parts.append(tail_obj)


# ==============================================================================
# 3. JOIN, UV UNWRAP & BAKE SEAM-DILATED 1024x1024 FUR ALBEDO + NORMAL MAP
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


fur_mesh_obj = join_objects(fur_parts, "BengalTigerFurBody")
pink_mesh_obj = join_objects(pink_parts, "BengalTigerPinkDetails")
dark_mesh_obj = join_objects(dark_parts, "BengalTigerFacialAccents")
whisker_mesh_obj = join_objects(whisker_parts, "BengalTigerWhiskers")
eye_mesh_obj = join_objects(eye_objs, "BengalTigerEyes")

bpy.ops.object.select_all(action="DESELECT")
fur_mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = fur_mesh_obj
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(62.0), island_margin=0.018)
bpy.ops.object.mode_set(mode="OBJECT")


def bake_tiger_fur_textures(mesh_obj, tex_size=1024):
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

    orange_top  = np.array([0.968, 0.465, 0.105], dtype=np.float32)
    orange_mid  = np.array([0.985, 0.560, 0.165], dtype=np.float32)
    cream_white = np.array([0.992, 0.972, 0.935], dtype=np.float32)
    stripe_dark = np.array([0.068, 0.048, 0.038], dtype=np.float32)

    grad_t = np.clip((z - 0.12) / 0.42, 0.0, 1.0)[..., None]
    col = orange_mid * (1.0 - grad_t * 0.55) + orange_top * (grad_t * 0.55)

    fur1 = np.sin(x * 220.0 + np.cos(y * 95.0) * 1.8 + z * 85.0)
    fur2 = np.sin(x * 440.0 - z * 195.0 + np.sin(y * 235.0) * 1.4)
    fur_fiber = 0.6 * fur1 + 0.4 * fur2
    col = np.clip(col + fur_fiber[..., None] * np.array([0.032, 0.024, 0.012], dtype=np.float32), 0.0, 1.0)

    # White countershading & facial markings
    white_w = np.zeros((tex_size, tex_size), dtype=np.float32)
    white_w = np.where((pid == 2) | (pid == 4) | (pid == 6) | (pid == 8), 1.0, white_w)

    # Integrated white chest bib on front of torso & neck (pid == 1)
    chest_bib = (
        np.clip((-y - 0.072) * 12.0, 0.0, 1.0)
        * np.clip((0.105 - ax) * 14.0, 0.0, 1.0)
        * np.clip((0.365 - z) * 9.0, 0.0, 1.0)
    )
    belly = np.clip((0.195 - z) * 16.0 - ax * 3.8, 0.0, 1.0)
    white_w = np.where(pid == 1, np.maximum(white_w, np.maximum(chest_bib, belly)), white_w)

    # Lower leg blend into soft white paws (pid == 3)
    paw_blend = np.clip((0.056 - z) * 34.0, 0.0, 1.0)
    inner_leg = np.clip((0.056 - ax) * 15.0, 0.0, 0.55) * np.clip((0.21 - z) * 12.0, 0.0, 1.0)
    white_w = np.where(pid == 3, np.maximum(white_w, np.maximum(paw_blend, inner_leg)), white_w)

    # Head white cheeks, chin & bright supra-orbital eye/brow patches (pid == 5)
    hx = ax
    hy = y - HEAD_CY
    hz = z - HEAD_CZ
    head_cheek_w = (
        np.clip((-hz + 0.002) * 13.0, 0.0, 1.0)
        * np.clip((hx - 0.042) * 8.5 + (-hz - 0.04) * 8.0, 0.0, 1.0)
        * np.clip((0.045 - hy) * 12.0, 0.0, 1.0)
    )
    eye_dx = hx - 0.064
    eye_dz = hz - 0.042
    eye_patch = np.where(
        hy < -0.035,
        np.clip(1.42 - ((eye_dx / 0.056) ** 2 + (eye_dz / 0.062) ** 2), 0.0, 1.0),
        0.0,
    )
    center_orange_mask = np.clip((0.030 - hx) * 42.0, 0.0, 1.0) * np.clip((0.085 - np.abs(hz - 0.015)) * 18.0, 0.0, 1.0)
    head_white = np.clip(np.maximum(head_cheek_w, eye_patch) * (1.0 - center_orange_mask * 0.90), 0.0, 1.0)
    white_w = np.where(pid == 5, np.maximum(white_w, head_white), white_w)

    # Tiger Ears fluffy white rim (pid == 10)
    ear_z_local = z - (HEAD_CZ + 0.132)
    ear_rim_white = np.clip((ax - 0.158) * 24.0 + 0.58, 0.0, 1.0)
    white_w = np.where(pid == 10, ear_rim_white, white_w)

    white_fur_tinted = np.clip(cream_white + fur_fiber[..., None] * 0.016, 0.0, 1.0)
    col = col * (1.0 - white_w[..., None]) + white_fur_tinted * white_w[..., None]

    # Black Bengal Tiger Stripes
    stripe_w = np.zeros((tex_size, tex_size), dtype=np.float32)

    # Forehead crown & lateral arch stripes
    in_forehead = (pid == 5) & (hy < 0.03) & (hz > 0.035)
    center_flame = (
        np.exp(-((hx - 0.010 - 0.007 * np.sin(hz * 68.0)) ** 2) / 0.000050)
        * np.clip((0.155 - hz) * 18.0, 0.0, 1.0)
        * np.clip((hz - 0.042) * 26.0, 0.0, 1.0)
    )
    arch_wave = np.sin((hz - 0.072 - hx * 0.35) * 145.0)
    lateral_brows = (
        np.clip((arch_wave - 0.44) * 3.2, 0.0, 1.0)
        * np.clip((hx - 0.024) * 35.0, 0.0, 1.0)
        * np.clip((0.132 - hx) * 24.0, 0.0, 1.0)
        * np.clip((hz - 0.072) * 26.0, 0.0, 1.0)
    )
    stripe_w = np.where(in_forehead, np.maximum(stripe_w, np.maximum(center_flame, lateral_brows)), stripe_w)

    # Cheek stripes framing white eye patches
    in_cheek = (pid == 5) & (hy < 0.035) & (hx > 0.098) & (hz < 0.055) & (hz > -0.068)
    cheek_bars = np.clip((np.sin((hz + hx * 0.45) * 135.0) - 0.46) * 3.4, 0.0, 1.0) * np.clip((0.172 - hx) * 22.0, 0.0, 1.0)
    stripe_w = np.where(in_cheek, np.maximum(stripe_w, cheek_bars), stripe_w)

    # Whisker dots on white muzzle pads
    dot_mask = np.zeros_like(stripe_w)
    for d_row, dz_d in enumerate([-0.040, -0.051, -0.061]):
        for d_col in range(3):
            dx_d = 0.026 + d_col * 0.014 + (d_row % 2) * 0.004
            dist2 = (ax - dx_d) ** 2 + (hz - dz_d) ** 2
            dot_mask = np.maximum(
                dot_mask,
                np.where((pid == 8) & (hy < -0.145), np.clip(1.0 - dist2 / 0.000018, 0.0, 1.0), 0.0),
            )
    stripe_w = np.maximum(stripe_w, dot_mask)

    # Double V-shaped black collar stripes across the white chest bib
    in_front_chest = (pid == 1) & (y < -0.095) & (z > 0.21) & (z < 0.355)
    v_coord = z + ax * 0.58
    v_collar1 = np.exp(-((v_coord - 0.322) ** 2) / 0.00011) * np.clip((0.098 - ax) * 24.0, 0.0, 1.0)
    v_collar2 = np.exp(-((v_coord - 0.282) ** 2) / 0.00010) * np.clip((0.088 - ax) * 24.0, 0.0, 1.0)
    stripe_w = np.where(in_front_chest, np.maximum(stripe_w, np.maximum(v_collar1, v_collar2)), stripe_w)

    # Flank & back stripes
    flank_phase = (y * 38.0) + np.sin(z * 21.0) * 1.15 - ax * 5.0
    flank_stripes = (
        np.clip((np.sin(flank_phase) - 0.46) * 3.5, 0.0, 1.0)
        * np.clip((ax - 0.018) * 28.0, 0.0, 1.0)
        * np.clip((z - 0.165) * 18.0, 0.0, 1.0)
        * np.clip((y + 0.105) * 18.0, 0.0, 1.0)
    )
    stripe_w = np.where(pid == 1, np.maximum(stripe_w, flank_stripes), stripe_w)

    # Leg stripes
    leg_stripes = (
        np.clip((np.sin(z * 118.0 + y * 18.0) - 0.48) * 3.4, 0.0, 1.0)
        * np.clip((ax - 0.082) * 26.0, 0.0, 1.0)
        * np.clip((z - 0.070) * 28.0, 0.0, 1.0)
        * np.clip((0.235 - z) * 24.0, 0.0, 1.0)
    )
    stripe_w = np.where(pid == 3, np.maximum(stripe_w, leg_stripes), stripe_w)

    # Crown hair tuft dark charcoal-black tips (orange base -> rich black upper 65%!)
    tuft_tip_black = np.clip((z - (HEAD_CZ + 0.168)) * 34.0, 0.0, 1.0)
    stripe_w = np.where(pid == 7, np.maximum(stripe_w, tuft_tip_black), stripe_w)

    # Ear black upper-back tips
    ear_black = np.clip((ear_z_local - 0.010) * 30.0, 0.0, 1.0) * np.clip(((y - HEAD_CY) + 0.005) * 35.0, 0.0, 1.0)
    stripe_w = np.where(pid == 10, np.maximum(stripe_w, ear_black), stripe_w)

    # Ringed tail + black band + fluffy white tail tip
    tail_u = np.clip(part_map - 11.0, 0.0, 0.99)
    in_tail = pid == 11
    tail_tip_white = np.clip((tail_u - 0.83) * 28.0, 0.0, 1.0)
    col = np.where(
        in_tail[..., None],
        col * (1.0 - tail_tip_white[..., None]) + white_fur_tinted * tail_tip_white[..., None],
        col,
    )
    tail_sub_band = np.clip((tail_u - 0.70) * 35.0, 0.0, 1.0) * np.clip((0.835 - tail_u) * 35.0, 0.0, 1.0)
    tail_rings = np.clip((np.sin(tail_u * 46.0) - 0.36) * 3.5, 0.0, 1.0) * np.clip((0.68 - tail_u) * 20.0, 0.0, 1.0)
    stripe_w = np.where(in_tail, np.maximum(stripe_w, np.maximum(tail_sub_band, tail_rings)), stripe_w)

    col = col * (1.0 - stripe_w[..., None]) + stripe_dark * stripe_w[..., None]

    # CRITICAL SEAM FIX: Dilate UV islands outward 8 pixels before filling background!
    col_dilated, valid_dilated = dilate_uv_texture(col, mask_map, iterations=8)
    col_final = np.where(valid_dilated[..., None], col_dilated, orange_mid)

    rgba = np.ones((tex_size, tex_size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(col_final, 0.0, 1.0)
    albedo_img = bpy.data.images.new("TigerFurAlbedo", width=tex_size, height=tex_size, alpha=False)
    albedo_img.pixels.foreach_set(rgba.ravel())
    albedo_img.pack()

    height_field = np.where(mask_map, fur_fiber * 0.5 + 0.5, 0.5)
    dy_h, dx_h = np.gradient(height_field)
    strength = 1.55
    nx_m = -dx_h * strength
    ny_m = -dy_h * strength
    nz_m = np.ones_like(nx_m)
    norm_len = np.sqrt(nx_m * nx_m + ny_m * ny_m + nz_m * nz_m)
    n_rgba = np.ones((tex_size, tex_size, 4), dtype=np.float32)
    n_rgba[:, :, 0] = (nx_m / norm_len) * 0.5 + 0.5
    n_rgba[:, :, 1] = (ny_m / norm_len) * 0.5 + 0.5
    n_rgba[:, :, 2] = (nz_m / norm_len) * 0.5 + 0.5
    norm_img = bpy.data.images.new("TigerFurNormal", width=tex_size, height=tex_size, alpha=False)
    norm_img.colorspace_settings.name = "Non-Color"
    norm_img.pixels.foreach_set(n_rgba.ravel())
    norm_img.pack()

    return albedo_img, norm_img


def create_expressive_blue_eye_image(name="TigerBlueEyeTex", size=512):
    """Planar-front 512x512 Pixar Sapphire-Blue Eye texture centered at UV (0.5, 0.5)!"""
    lin = np.linspace(-1.0, 1.0, size, dtype=np.float32)
    fx, fz = np.meshgrid(lin, lin)
    r = np.sqrt(fx * fx + fz * fz)
    phi = np.arctan2(fz, fx)

    pupil_r = 0.36
    iris_r = 0.66

    sclera = np.array([0.985, 0.990, 1.000], dtype=np.float32)
    limbal = np.array([0.030, 0.130, 0.320], dtype=np.float32)
    iris_outer = np.array([0.065, 0.465, 0.865], dtype=np.float32)
    iris_inner = np.array([0.380, 0.855, 1.000], dtype=np.float32)
    pupil_col = np.array([0.018, 0.020, 0.030], dtype=np.float32)

    col = np.broadcast_to(sclera, (size, size, 3)).copy()
    ao = np.clip(1.0 - np.maximum(0.0, r - iris_r) * 0.35, 0.80, 1.0)
    col *= ao[..., None]

    iris_t = np.clip((r - pupil_r) / (iris_r - pupil_r), 0.0, 1.0)
    fibers = 0.5 + 0.5 * np.sin(phi * 42.0 + np.sin(iris_t * 9.0) * 0.6)
    iris_col = iris_inner * (1.0 - iris_t[..., None] * 0.72) + iris_outer * (iris_t[..., None] * 0.72)
    iris_col = np.clip(iris_col + (fibers[..., None] - 0.5) * 0.12, 0.0, 1.0)

    limbal_mask = np.clip((iris_t - 0.78) * 4.8, 0.0, 1.0)
    iris_col = iris_col * (1.0 - limbal_mask[..., None] * 0.82) + limbal * (limbal_mask[..., None] * 0.82)

    in_iris = np.clip((iris_r - r) * 52.0, 0.0, 1.0)
    col = col * (1.0 - in_iris[..., None]) + iris_col * in_iris[..., None]

    in_pupil = np.clip((pupil_r - r) * 62.0, 0.0, 1.0)
    col = col * (1.0 - in_pupil[..., None]) + pupil_col * in_pupil[..., None]

    # Dual crisp Pixar studio catchlights (big upper-left + soft lower-right)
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


albedo_img, normal_img = bake_tiger_fur_textures(fur_mesh_obj, tex_size=1024)
eye_img = create_expressive_blue_eye_image()


# ==============================================================================
# 4. PBR MATERIALS
# ==============================================================================
def make_pbr_textured_mat(name, albedo, normal=None, roughness=0.76, coat=0.0):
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
        norm_map.inputs["Strength"].default_value = 0.60
        nt.links.new(norm_tex.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_solid_pbr_mat(name, rgb, roughness=0.5):
    mat = bpy.data.materials.new(name)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


fur_mat = make_pbr_textured_mat("TigerFurPBR", albedo_img, normal_img, roughness=0.77)
eye_mat = make_pbr_textured_mat("TigerEyeBluePBR", eye_img, None, roughness=0.06, coat=1.0)
pink_mat = make_solid_pbr_mat("TigerPinkSkinPBR", (0.92, 0.48, 0.52), roughness=0.38)
dark_mat = make_solid_pbr_mat("TigerVelvetBlackPBR", (0.042, 0.030, 0.026), roughness=0.50)
whisker_mat = make_solid_pbr_mat("TigerWhiskerPBR", (0.98, 0.97, 0.95), roughness=0.28)

fur_mesh_obj.data.materials.append(fur_mat)
eye_mesh_obj.data.materials.append(eye_mat)
pink_mesh_obj.data.materials.append(pink_mat)
dark_mesh_obj.data.materials.append(dark_mat)
whisker_mesh_obj.data.materials.append(whisker_mat)

assign_part_tag(eye_mesh_obj, 22.0)

tiger_char_obj = join_objects(
    [fur_mesh_obj, eye_mesh_obj, pink_mesh_obj, dark_mesh_obj, whisker_mesh_obj],
    "BengalTigerCharacter",
)


# ==============================================================================
# 5. ARMATURE SKELETAL RIG (15 NAMED BONES) & SMOOTH VERTEX SKINNING
# ==============================================================================
arm_data = bpy.data.armatures.new("TigerArmature")
arm_obj = bpy.data.objects.new("TigerRig", arm_data)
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


add_bone("root",    (0.0, 0.0, 0.0),         (0.0, 0.0, 0.16))
add_bone("spine",   (0.0, 0.06, 0.24),       (0.0, -0.10, 0.26), "root")
add_bone("head",    (0.0, -0.12, 0.34),      (0.0, -0.16, 0.56), "spine")
add_bone("jaw",     (0.0, -0.21, 0.35),      (0.0, -0.29, 0.33), "head")
add_bone("ear.L",   (-0.135, -0.135, 0.53),  (-0.175, -0.135, 0.61), "head")
add_bone("ear.R",   ( 0.135, -0.135, 0.53),  ( 0.175, -0.135, 0.61), "head")
# Eyelid bone pivot right at eyeball center (ex, ey, ez) so +X rotation sweeps spherical cap over eye!
add_bone("lid.L",   (-0.060, HEAD_CY - 0.104, HEAD_CZ + 0.020), (-0.060, HEAD_CY - 0.154, HEAD_CZ + 0.020), "head")
add_bone("lid.R",   ( 0.060, HEAD_CY - 0.104, HEAD_CZ + 0.020), ( 0.060, HEAD_CY - 0.154, HEAD_CZ + 0.020), "head")
add_bone("leg.FL",  (-0.092, -0.112, 0.225), (-0.092, -0.130, 0.01), "spine")
add_bone("leg.FR",  ( 0.092, -0.112, 0.225), ( 0.092, -0.130, 0.01), "spine")
add_bone("leg.BL",  (-0.095,  0.125, 0.230), (-0.095,  0.115, 0.01), "spine")
add_bone("leg.BR",  ( 0.095,  0.125, 0.230), ( 0.095,  0.115, 0.01), "spine")
add_bone("tail.1",  (0.0, 0.185, 0.252),     (0.0, 0.305, 0.248), "spine")
add_bone("tail.2",  (0.0, 0.305, 0.248),     (0.0, 0.388, 0.345), "tail.1")
add_bone("tail.3",  (0.0, 0.388, 0.345),     (0.0, 0.392, 0.470), "tail.2")

bpy.ops.object.mode_set(mode="OBJECT")

bone_names = [
    "root", "spine", "head", "jaw", "ear.L", "ear.R", "lid.L", "lid.R",
    "leg.FL", "leg.FR", "leg.BL", "leg.BR", "tail.1", "tail.2", "tail.3",
]
vgroups = {bn: tiger_char_obj.vertex_groups.new(name=bn) for bn in bone_names}

me_char = tiger_char_obj.data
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
    elif ptag == 10 or (co.z > 0.51 and abs(co.x) > 0.105 and co.y < -0.06):
        eb_name = "ear.L" if co.x < 0 else "ear.R"
        weights[eb_name] = 0.86
        weights["head"] = 0.14
    elif ptag == 11:
        tu = max(0.0, min(0.99, p_ids[idx] - 11.0))
        if tu < 0.36:
            t = tu / 0.36
            weights["tail.1"] = 1.0 - t * 0.5
            weights["tail.2"] = t * 0.5
        elif tu < 0.72:
            t = (tu - 0.36) / 0.36
            weights["tail.1"] = max(0.0, 0.5 - t)
            weights["tail.2"] = 1.0 - abs(t - 0.5)
            weights["tail.3"] = max(0.0, t - 0.3)
        else:
            weights["tail.2"] = max(0.0, (1.0 - tu) * 1.2)
            weights["tail.3"] = 1.0
    elif ptag in (3, 4):
        if co.y < 0:
            lb = "leg.FL" if co.x < 0 else "leg.FR"
        else:
            lb = "leg.BL" if co.x < 0 else "leg.BR"
        shoulder_blend = max(0.0, min(0.65, (co.z - 0.185) * 6.5))
        weights[lb] = 1.0 - shoulder_blend
        if shoulder_blend > 0.01:
            weights["spine"] = shoulder_blend
    elif ptag == 2:
        weights["jaw"] = 0.85
        weights["head"] = 0.15
    elif ptag in (5, 6, 7, 8, 9, 22) or co.z > 0.345 or (co.y < -0.135 and co.z > 0.29):
        neck_blend = max(0.0, min(0.45, (0.36 - co.z) * 5.5)) if (co.y > -0.15 and ptag != 22) else 0.0
        weights["head"] = 1.0 - neck_blend
        if neck_blend > 0.01:
            weights["spine"] = neck_blend
    else:
        weights["spine"] = 1.0

    w_sum = sum(weights.values())
    for bn, w in weights.items():
        if w > 0.001:
            vgroups[bn].add([idx], w / w_sum, "REPLACE")

tiger_char_obj.parent = arm_obj
arm_mod = tiger_char_obj.modifiers.new("Armature", "ARMATURE")
arm_mod.object = arm_obj


# ==============================================================================
# 6. AUTHOR ALL 8 SKELETAL ANIMATION CLIPS (NLA_TRACKS @ 24 FPS)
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
    "spine", "head", "jaw", "ear.L", "ear.R", "lid.L", "lid.R",
    "leg.FL", "leg.FR", "leg.BL", "leg.BR", "tail.1", "tail.2", "tail.3",
]


def key_bones(frame):
    for bn in ALL_ANIM_BONES:
        pb = arm_obj.pose.bones[bn]
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if bn == "spine":
            pb.keyframe_insert(data_path="location", frame=frame)


# 1. IDLE: Breathing, +X Eyelid Blink, S-Curve Tail Sway, Ear Twitch & Curious Head Scan
act_idle = create_action_with_slot("IDLE")
for f in range(1, 62, 3):
    reset_pose()
    u = (f - 1) / 60.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.008 * math.sin(ang), 0.0)
    pb["spine"].rotation_euler = (0.018 * math.sin(ang), 0.0, 0.012 * math.sin(ang))
    pb["head"].rotation_euler = (0.04 * math.sin(ang), 0.11 * math.sin(ang), 0.07 * math.sin(ang * 0.5))
    pb["tail.1"].rotation_euler = (0.06 * math.sin(ang), 0.0, 0.24 * math.sin(ang))
    pb["tail.2"].rotation_euler = (0.04 * math.cos(ang), 0.0, 0.28 * math.sin(ang - 0.7))
    pb["tail.3"].rotation_euler = (0.0, 0.0, 0.22 * math.sin(ang - 1.3))
    twitch = math.exp(-((f - 40.0) ** 2) / 10.0) * 0.26
    pb["ear.L"].rotation_euler = (0.0, -twitch, 0.0)
    pb["ear.R"].rotation_euler = (0.0, twitch * 0.7, 0.0)
    # +X rotation sweeps tucked upper-back cap forward & down over front of eye!
    blink = math.exp(-((f - 28.0) ** 2) / 4.5) * 1.15
    pb["lid.L"].rotation_euler = (blink, 0.0, 0.0)
    pb["lid.R"].rotation_euler = (blink, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_idle, "IDLE")

# 2. WALKING: Grounded 4-Legged Feline Walk Cycle
act_walk = create_action_with_slot("WALKING")
for f in range(1, 14):
    reset_pose()
    u = (f - 1) / 12.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.014 * abs(math.sin(ang)), 0.0)
    pb["spine"].rotation_euler = (0.025 * math.sin(ang * 2.0), 0.045 * math.sin(ang), 0.0)
    pb["head"].rotation_euler = (0.055 * math.sin(ang * 2.0), -0.03 * math.sin(ang), 0.0)
    swing = 0.52 * math.sin(ang)
    pb["leg.FL"].rotation_euler = (swing, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (swing * 0.92, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (-swing, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-swing * 0.92, 0.0, 0.0)
    pb["tail.1"].rotation_euler = (-0.12, 0.0, 0.20 * math.sin(ang))
    pb["tail.2"].rotation_euler = (0.08, 0.0, 0.22 * math.sin(ang - 0.6))
    pb["tail.3"].rotation_euler = (0.05, 0.0, 0.18 * math.sin(ang - 1.1))
    key_bones(f)
push_to_nla(act_walk, "WALKING")

# 3. RUNNING: Energetic Feline Gallop
act_run = create_action_with_slot("RUNNING")
for f in range(1, 10):
    reset_pose()
    u = (f - 1) / 8.0
    ang = u * 2.0 * math.pi
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.026 * math.sin(ang), 0.0)
    pb["spine"].rotation_euler = (0.12 * math.sin(ang), 0.0, 0.0)
    pb["head"].rotation_euler = (-0.08 * math.sin(ang), 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.22, 0.0, 0.0)
    pb["ear.R"].rotation_euler = (0.22, 0.0, 0.0)
    pb["leg.FL"].rotation_euler = (0.72 * math.sin(ang), 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (0.72 * math.sin(ang + 0.35), 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-0.70 * math.sin(ang), 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (-0.70 * math.sin(ang + 0.35), 0.0, 0.0)
    pb["tail.1"].rotation_euler = (-0.28, 0.0, 0.12 * math.sin(ang))
    pb["tail.2"].rotation_euler = (-0.12, 0.0, 0.14 * math.cos(ang))
    key_bones(f)
push_to_nla(act_run, "RUNNING")

# 4. ANTICIPATION: Pre-Capture Crouch & Coil
act_ant = create_action_with_slot("ANTICIPATION")
for f, k in [(1, 0.0), (4, 0.7), (7, 1.0)]:
    reset_pose()
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, -0.055 * k, 0.0)
    pb["spine"].rotation_euler = (-0.12 * k, 0.0, 0.0)
    pb["head"].rotation_euler = (0.18 * k, 0.0, 0.0)
    pb["jaw"].rotation_euler = (-0.18 * k, 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.34 * k, 0.15 * k, 0.0)
    pb["ear.R"].rotation_euler = (0.34 * k, -0.15 * k, 0.0)
    pb["leg.FL"].rotation_euler = (-0.38 * k, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (-0.38 * k, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (0.45 * k, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (0.45 * k, 0.0, 0.0)
    pb["tail.1"].rotation_euler = (-0.25 * k, 0.0, 0.26 * math.sin(k * math.pi))
    pb["tail.2"].rotation_euler = (0.15 * k, 0.0, -0.28 * math.sin(k * math.pi))
    key_bones(f)
push_to_nla(act_ant, "ANTICIPATION")

# 5. JUMP_CAPTURE: Airborne Pounce
act_jmp = create_action_with_slot("JUMP_CAPTURE")
for f, reach, hind, jaw_a in [(1, 0.65, -0.65, -0.28), (6, 0.85, -0.78, -0.35), (12, 0.32, 0.18, -0.08)]:
    reset_pose()
    pb = arm_obj.pose.bones
    pb["head"].rotation_euler = (0.12 if f < 8 else -0.14, 0.0, 0.0)
    pb["jaw"].rotation_euler = (jaw_a, 0.0, 0.0)
    pb["ear.L"].rotation_euler = (0.32, 0.0, 0.0)
    pb["ear.R"].rotation_euler = (0.32, 0.0, 0.0)
    pb["leg.FL"].rotation_euler = (reach, 0.0, 0.08)
    pb["leg.FR"].rotation_euler = (reach, 0.0, -0.08)
    pb["leg.BL"].rotation_euler = (hind, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (hind, 0.0, 0.0)
    pb["tail.1"].rotation_euler = (-0.35, 0.0, 0.0)
    pb["tail.2"].rotation_euler = (-0.18, 0.0, 0.0)
    pb["tail.3"].rotation_euler = (-0.10, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_jmp, "JUMP_CAPTURE")

# 6. LANDING: Cushioned 4-Paw Touchdown
act_land = create_action_with_slot("LANDING")
for f, dip, leg_b in [(1, -0.02, 0.24), (3, -0.052, -0.20), (5, -0.012, -0.06)]:
    reset_pose()
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, dip, 0.0)
    pb["leg.FL"].rotation_euler = (leg_b, 0.0, 0.0)
    pb["leg.FR"].rotation_euler = (leg_b, 0.0, 0.0)
    pb["leg.BL"].rotation_euler = (-leg_b * 0.8, 0.0, 0.0)
    pb["leg.BR"].rotation_euler = (-leg_b * 0.8, 0.0, 0.0)
    key_bones(f)
push_to_nla(act_land, "LANDING")

# 7. FEEDING: Lowered Head & Subtle Jaw Motion
act_feed = create_action_with_slot("FEEDING")
for f in range(1, 15):
    reset_pose()
    u = (f - 1) / 13.0
    env = math.sin(u * math.pi)
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, -0.032 * env, 0.0)
    pb["spine"].rotation_euler = (-0.16 * env, 0.0, 0.0)
    pb["head"].rotation_euler = (-0.38 * env + 0.08 * math.sin(u * math.pi * 4.0) * env, 0.0, 0.0)
    pb["jaw"].rotation_euler = (-0.24 * abs(math.sin(u * math.pi * 3.0)) * env, 0.0, 0.0)
    pb["tail.1"].rotation_euler = (0.0, 0.0, 0.25 * math.sin(u * math.pi * 2.0))
    pb["tail.2"].rotation_euler = (0.0, 0.0, 0.28 * math.cos(u * math.pi * 2.0))
    key_bones(f)
push_to_nla(act_feed, "FEEDING")

# 8. VICTORY: Proud Celebratory Bounce & Tail Wag
act_vic = create_action_with_slot("VICTORY")
for f in range(1, 20, 2):
    reset_pose()
    u = (f - 1) / 18.0
    ang = u * 2.0 * math.pi
    hop = max(0.0, math.sin(ang))
    pb = arm_obj.pose.bones
    pb["spine"].location = (0.0, 0.085 * hop, 0.0)
    pb["spine"].rotation_euler = (0.10 * math.sin(ang), 0.0, 0.0)
    pb["head"].rotation_euler = (0.20 * hop, 0.0, 0.10 * math.sin(ang))
    pb["ear.L"].rotation_euler = (0.0, -0.22 * hop, 0.0)
    pb["ear.R"].rotation_euler = (0.0, 0.22 * hop, 0.0)
    pb["tail.1"].rotation_euler = (0.10, 0.0, 0.36 * math.sin(ang * 2.0))
    pb["tail.2"].rotation_euler = (0.12, 0.0, 0.38 * math.cos(ang * 2.0))
    pb["tail.3"].rotation_euler = (0.0, 0.0, 0.30 * math.sin(ang * 2.0))
    key_bones(f)
push_to_nla(act_vic, "VICTORY")

reset_pose()


# ==============================================================================
# 7. EXPORT OPTIMIZED GLB & RENDER 4-ANGLE STUDIO INSPECTION SHEET
# ==============================================================================
tri_count = sum(len(p.vertices) - 2 for p in tiger_char_obj.data.polygons)
print(f"Bengal Tiger v2 Mesh: {len(tiger_char_obj.data.vertices)} verts, {tri_count} tris")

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
bg_node.inputs["Color"].default_value = (0.16, 0.23, 0.34, 1.0)
bg_node.inputs["Strength"].default_value = 0.95

bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1.2, fill_type="NGON", location=(0, 0, 0.0))
ground = bpy.context.active_object
ground.data.materials.append(make_solid_pbr_mat("GroundMat", (0.20, 0.32, 0.16), roughness=0.88))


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
cam_data.lens = 62
cam_obj = bpy.data.objects.new("InspectCam", cam_data)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

scene.render.engine = "CYCLES"
scene.cycles.samples = 36
scene.render.resolution_x = 512
scene.render.resolution_y = 512

target = Vector((0.0, -0.02, 0.31))
views = [
    ("front",     Vector((0.0, -1.48, 0.34))),
    ("three_qtr", Vector((0.92, -1.24, 0.44))),
    ("side",      Vector((1.48, -0.04, 0.35))),
    ("iso_board", Vector((0.88, -1.10, 1.05))),
]

panel_imgs = []
for vname, cpos in views:
    cam_obj.location = cpos
    direction = (target - cpos).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    p_path = os.path.join(PREVIEW_DIR, f"tiger_v2_{vname}.png")
    scene.render.filepath = p_path
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(p_path)
    buf = np.zeros(512 * 512 * 4, dtype=np.float32)
    im.pixels.foreach_get(buf)
    panel_imgs.append(buf.reshape((512, 512, 4)))

top_row = np.concatenate([panel_imgs[0], panel_imgs[1]], axis=1)
bot_row = np.concatenate([panel_imgs[3], panel_imgs[2]], axis=1)
sheet = np.concatenate([bot_row, top_row], axis=0)

sheet_img = bpy.data.images.new("TigerSheetV2", width=1024, height=1024, alpha=True)
sheet_img.pixels.foreach_set(sheet.ravel())
sheet_img.filepath_raw = PREVIEW_PNG
sheet_img.file_format = "PNG"
sheet_img.save()
print("Saved v2 Tiger preview sheet:", PREVIEW_PNG)
