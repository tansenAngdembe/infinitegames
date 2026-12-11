"""
Headless Blender 5.3.0 Python script to build, rig, material-assign, and export
the stylized adult male Explorer character for Hollow Orbit:
  Output: public/models/hollow-orbit/explorer.glb (< 15k triangles, < 2 MB)

Run:
  blender --background --python tools/blender/build_explorer.py
"""
import os
import bpy
from mathutils import Vector

# Clear default scene
bpy.ops.wm.read_factory_settings(use_empty=True)

def make_pbr_mat(name, base_color, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

mat_skin = make_pbr_mat("ExplorerSkin", (0.85, 0.65, 0.52), roughness=0.52)
mat_hair = make_pbr_mat("ExplorerHair", (0.12, 0.09, 0.08), roughness=0.72)
mat_jacket = make_pbr_mat("ExplorerJacket", (0.14, 0.34, 0.38), roughness=0.65)
mat_pants = make_pbr_mat("ExplorerPants", (0.20, 0.18, 0.16), roughness=0.74)
mat_boots = make_pbr_mat("ExplorerBoots", (0.16, 0.10, 0.07), roughness=0.45, metallic=0.1)
mat_belt = make_pbr_mat("ExplorerBelt", (0.24, 0.14, 0.08), roughness=0.48, metallic=0.25)
mat_scarf = make_pbr_mat("ExplorerScarf", (0.78, 0.16, 0.18), roughness=0.78)
mat_lantern = make_pbr_mat("ExplorerLantern", (1.0, 0.85, 0.42), roughness=0.18, metallic=0.2, emission=(1.0, 0.78, 0.32), emission_strength=3.5)
mat_eyes = make_pbr_mat("ExplorerEyes", (0.06, 0.08, 0.12), roughness=0.15)

parts = []

def add_part(name, primitive, location, scale, mat, segments=14):
    if primitive == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=10, radius=1.0, location=location)
    elif primitive == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=1.0, depth=1.0, location=location)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    # Smooth shading
    for poly in obj.data.polygons:
        poly.use_smooth = True
    parts.append(obj)
    return obj

# Stylized athletic male proportions (height ~1.72m, feet at Z=0)
# Boots & Legs
add_part("Boot_L", "cube", (-0.12, 0.03, 0.09), (0.13, 0.24, 0.18), mat_boots)
add_part("Boot_R", "cube", (0.12, 0.03, 0.09), (0.13, 0.24, 0.18), mat_boots)
add_part("Leg_L", "cylinder", (-0.12, 0.0, 0.46), (0.085, 0.09, 0.62), mat_pants)
add_part("Leg_R", "cylinder", (0.12, 0.0, 0.46), (0.085, 0.09, 0.62), mat_pants)

# Hips & Utility Belt
add_part("Hips", "cube", (0.0, 0.0, 0.80), (0.36, 0.22, 0.18), mat_pants)
add_part("UtilityBelt", "cube", (0.0, 0.0, 0.86), (0.39, 0.25, 0.08), mat_belt)

# Torso / Rugged Jacket
add_part("Torso", "cube", (0.0, 0.0, 1.12), (0.44, 0.25, 0.48), mat_jacket)
add_part("ScarfCollar", "cylinder", (0.0, 0.0, 1.36), (0.18, 0.17, 0.10), mat_scarf)

# Backpack & Glowing Lantern
add_part("Backpack", "cube", (0.0, -0.18, 1.14), (0.28, 0.16, 0.36), mat_belt)
add_part("ChestLantern", "sphere", (0.11, 0.15, 1.18), (0.055, 0.055, 0.07), mat_lantern, segments=12)

# Arms & Fingerless Gloves
add_part("Shoulder_L", "sphere", (-0.27, 0.0, 1.28), (0.09, 0.09, 0.09), mat_jacket, segments=10)
add_part("Shoulder_R", "sphere", (0.27, 0.0, 1.28), (0.09, 0.09, 0.09), mat_jacket, segments=10)
add_part("Arm_L", "cylinder", (-0.29, 0.0, 1.04), (0.068, 0.068, 0.44), mat_jacket)
add_part("Arm_R", "cylinder", (0.29, 0.0, 1.04), (0.068, 0.068, 0.44), mat_jacket)
add_part("Hand_L", "sphere", (-0.29, 0.0, 0.78), (0.058, 0.065, 0.065), mat_skin, segments=10)
add_part("Hand_R", "sphere", (0.29, 0.0, 0.78), (0.058, 0.065, 0.065), mat_skin, segments=10)

# Neck, Head, Short Hair & Expressive Eyes
add_part("Neck", "cylinder", (0.0, 0.0, 1.40), (0.065, 0.065, 0.12), mat_skin, segments=10)
add_part("Head", "sphere", (0.0, 0.01, 1.56), (0.145, 0.155, 0.165), mat_skin, segments=16)
add_part("HairCap", "sphere", (0.0, -0.01, 1.62), (0.152, 0.16, 0.13), mat_hair, segments=14)
add_part("Eye_L", "sphere", (-0.055, 0.14, 1.57), (0.022, 0.016, 0.024), mat_eyes, segments=8)
add_part("Eye_R", "sphere", (0.055, 0.14, 1.57), (0.022, 0.016, 0.024), mat_eyes, segments=8)

# Join mesh parts into one clean skinned mesh
bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
mesh_obj = bpy.context.active_object
mesh_obj.name = "ExplorerMesh"

# Build Humanoid Armature
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
arm_obj = bpy.context.active_object
arm_obj.name = "ExplorerRig"
eb = arm_obj.data.edit_bones
eb.remove(eb[0])

def add_bone(name, head, tail, parent=None):
    b = eb.new(name)
    b.head = Vector(head)
    b.tail = Vector(tail)
    if parent:
        b.parent = parent
    return b

b_hips = add_bone("Hips", (0, 0, 0.76), (0, 0, 0.92))
b_spine = add_bone("Spine", (0, 0, 0.92), (0, 0, 1.15), b_hips)
b_chest = add_bone("Chest", (0, 0, 1.15), (0, 0, 1.36), b_spine)
b_neck = add_bone("Neck", (0, 0, 1.36), (0, 0, 1.46), b_chest)
add_bone("Head", (0, 0, 1.46), (0, 0, 1.72), b_neck)

b_sh_l = add_bone("Shoulder_L", (-0.12, 0, 1.28), (-0.27, 0, 1.28), b_chest)
b_arm_l = add_bone("UpperArm_L", (-0.27, 0, 1.28), (-0.29, 0, 1.02), b_sh_l)
add_bone("Hand_L", (-0.29, 0, 1.02), (-0.29, 0, 0.75), b_arm_l)

b_sh_r = add_bone("Shoulder_R", (0.12, 0, 1.28), (0.27, 0, 1.28), b_chest)
b_arm_r = add_bone("UpperArm_R", (0.27, 0, 1.28), (0.29, 0, 1.02), b_sh_r)
add_bone("Hand_R", (0.29, 0, 1.02), (0.29, 0, 0.75), b_arm_r)

b_leg_l = add_bone("Leg_L", (-0.12, 0, 0.76), (-0.12, 0, 0.36), b_hips)
add_bone("Foot_L", (-0.12, 0, 0.36), (-0.12, 0.08, 0.02), b_leg_l)

b_leg_r = add_bone("Leg_R", (0.12, 0, 0.76), (0.12, 0, 0.36), b_hips)
add_bone("Foot_R", (0.12, 0, 0.36), (0.12, 0.08, 0.02), b_leg_r)

bpy.ops.object.mode_set(mode="OBJECT")

# Parent mesh to armature with automatic weights
bpy.ops.object.select_all(action="DESELECT")
mesh_obj.select_set(True)
arm_obj.select_set(True)
bpy.context.view_layer.objects.active = arm_obj
bpy.ops.object.parent_set(type="ARMATURE_AUTO")

# Export optimized GLB
out_dir = os.path.join(os.getcwd(), "public", "models", "hollow-orbit")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "explorer.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_materials="EXPORT",
    export_skins=True,
    export_yup=True,
)

tri_count = sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons)
file_kb = os.path.getsize(out_path) / 1024.0
print(f"EXPORTED {out_path} | triangles={tri_count} | size={file_kb:.1f} KB")
