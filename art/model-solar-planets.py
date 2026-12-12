"""Build both levels of detail from the embedded NASA color maps, without importing meshes."""
from math import cos, pi, radians, sin, tan, tau
from pathlib import Path
import json
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector
from urllib.request import urlretrieve

public = Path(__file__).resolve().parents[1] / "apps/website/public"
models = public / "models/planets"
cache = Path(sys.argv[sys.argv.index("--") + 1])
cache.mkdir(parents=True, exist_ok=True)
# Polar/equatorial ratio, obliquity and opening rotation in degrees.
planets = [
    ("mercury", 1, .034, -26),
    ("venus", 1, 177.36, 10),
    ("earth", .996647, 23.439, 24),
    ("mars", .994111, 25.19, -48),
    ("jupiter", .935126, 3.13, 160),
    ("saturn", .902038, 26.73, 90),
    ("uranus", .977073, 97.77, 0),
    ("neptune", .982919, 28.32, 0),
]
tile = 384
portraits = np.zeros((tile, tile * len(planets), 4), dtype=np.float32)


base = "https://assets.science.nasa.gov/content/dam/science/psd/"
assets = {
    "mercury": "Mercury_1_4878",
    "venus": "Venus_1_12103",
    "earth": "EarthClouds_1_12756",
    "mars": "24881_Mars_1_6792",
    "jupiter": "Jupiter_1_142984",
    "saturn": "Saturn_1_120536",
    "uranus": "Uranus_1_51118",
    "neptune": "Neptune_1_49528",
}


def maps(name):
    source = cache / f"{name}.glb"
    if not source.exists():
        folder = "mars/resources/gltf_files/" if name == "mars" else f"solar/2023/09/{name[0]}/"
        urlretrieve(base + folder + assets[name] + ".glb", source)
    data = source.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    manifest = json.loads(data[20:20 + size])
    for image in manifest["images"]:
        view = manifest["bufferViews"][image["bufferView"]]
        start = 28 + size + view.get("byteOffset", 0)
        label = image["name"]
        raw = cache / f"{name}-{image['bufferView']}.png"
        raw.write_bytes(data[start:start + view["byteLength"]])
        normal = "_norm" in label
        ring = "rings" in label
        texture = bpy.data.images.load(str(raw))
        if normal:
            texture.colorspace_settings.name = "Non-Color"
        suffix = "-normal.jpg" if normal else ".png" if ring else ".jpg"
        if not texture.size[0]:
            raise ValueError(f"Unreadable texture: {raw}")
        texture.file_format = "PNG" if ring else "JPEG"
        texture.filepath_raw = str(cache / (name + suffix))
        texture.save()
        bpy.data.images.remove(texture)


def surface(label, path, variant):
    mesh = bpy.data.meshes.new(label)
    obj = bpy.data.objects.new(label, mesh)
    bpy.context.collection.objects.link(obj)
    material = bpy.data.materials.new(label)
    mesh.materials.append(material)
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 1
    shader.inputs["Specular IOR Level"].default_value = 0
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(path))
    if variant:
        w, h = tex.image.size
        limit = 512 if variant == "-small" else 2048
        tex.image.scale(limit, round(h * limit / w))
        tex.image.filepath_raw = str(cache / (("overview-" if variant == "-small" else "mobile-") + path.name))
        tex.image.save()
    tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    if label == "Rings":
        tree.links.new(tex.outputs["Alpha"], shader.inputs["Alpha"])
    if not variant and label == "Body" and path.stem in ("earth", "mars"):
        relief = tree.nodes.new("ShaderNodeTexImage")
        relief.image = bpy.data.images.load(str(cache / (path.stem + "-normal.jpg")))
        relief.image.colorspace_settings.name = "Non-Color"
        bump = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(relief.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mesh


def grid(mesh, patches, polar=1, rotation=0):
    vertices, faces, coords, normals = [], [], [], []
    for width, height, sample in patches:
        for j in range(height + 1):
            for i in range(width + 1):
                (x, y, z), uv = sample(i / width, j / height)
                x, y = x * cos(rotation) - y * sin(rotation), x * sin(rotation) + y * cos(rotation)
                p = Vector((x, y, z))
                if mesh.name == "Body":
                    p.normalize()
                    normals.append(Vector((p.x, p.y, p.z / polar)).normalized())
                    p.z *= polar
                vertices.append(p)
                coords.append(uv)
                if i and j:
                    k = len(vertices) - 1
                    face = (k-width-2, k-width-1, k, k-1)
                    # Collapse duplicate pole vertices in longitude grids.
                    if sample == longitude and j == height:
                        face = face[:3]
                    elif sample == longitude and j == 1:
                        face = (face[0], k, k-1)
                    faces.append(face)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]
    if normals:
        for face in mesh.polygons:
            face.use_smooth = True
        mesh.normals_split_custom_set_from_vertices(normals)


def cube_patch(side):
    def sample(u, v):
        x, z = tan((u - .5) * pi / 2), tan((v - .5) * pi / 2)
        point, col, row = [
            ((-x, 1, z), 0, 1), ((-1, -x, z), 1, 1),
            ((x, -1, z), 2, 1), ((1, x, z), 3, 1),
            ((x, z, 1), 2, 2), ((-x, z, -1), 0, 0),
        ][side]
        # Keep bilinear samples inside each atlas tile.
        return point, ((col + .002 + .996*u)/4, (row + .002 + .996*v)/3)
    return sample


def longitude(u, v):
    a, b = tau * (u - .5), pi * (v - .5)
    return (sin(a)*cos(b), -cos(a)*cos(b), sin(b)), (u, (1 + sin(b)) / 2)


def annulus(u, v):
    r = 1.232 + u * (2.3309 - 1.232)
    return (r*cos(tau*v), r*sin(tau*v), 0), (u, v)


for index, (name, polar, tilt, turn) in enumerate(planets):
    maps(name)
    variants = ("-small", "-mobile", "") if name in ("earth", "saturn", "jupiter") else ("-small", "")
    for variant in variants:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        body = surface("Body", cache / f"{name}.jpg", variant)
        n = {"-small": 8, "-mobile": 40, "": 72}[variant]
        if name in ("venus", "uranus", "neptune"):
            patches = [(4*n, 2*n, longitude)]
        else:
            patches = [(n, n, cube_patch(i)) for i in range(6)]
        grid(body, patches, polar, radians(turn))
        if name == "saturn":
            grid(surface("Rings", cache / "saturn.png", variant), [(1, 8*n, annulus)])
        path = models / (name + variant + ".glb")
        bpy.ops.export_scene.gltf(filepath=str(path), export_image_format="AUTO")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = tile
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("Fill")
    scene.world.color = (.12, .12, .12)
    for obj in tuple(scene.objects):
        obj.rotation_mode = "XYZ"
        obj.rotation_euler.y = radians(tilt)
    bpy.ops.object.light_add(type="SUN", location=(-4, -5, 5))
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.energy = 3
    light.data.angle = radians(1)
    bpy.ops.object.camera_add(location=(0, -6, 2.2))
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (-scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = 4.8 if name == "saturn" else 2.45
    scene.render.filepath = str(cache / f"{name}-portrait.png")
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath)
    pixels = np.empty(tile * tile * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    portraits[:, index * tile:(index + 1) * tile] = pixels.reshape(tile, tile, 4)
sheet = bpy.data.images.new("Solar planets", tile * len(planets), tile, alpha=True)
sheet.alpha_mode = "STRAIGHT"
sheet.pixels.foreach_set(portraits.ravel())
sheet.file_format = "WEBP"
sheet.filepath_raw = str(public / "textures/solar-planets.webp")
sheet.save()
