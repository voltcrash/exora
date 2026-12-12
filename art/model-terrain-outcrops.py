"""Turn irregular cross sections into five instanced mineral forms."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(4783)
material = bpy.data.materials.new("Stratified mineral")
tree = material.node_tree
paint = tree.nodes.new("ShaderNodeVertexColor")
paint.layer_name = "Mineral"
shader = tree.nodes.get("Principled BSDF")
tree.links.new(paint.outputs["Color"], shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value = .87


def stone(name, sides, aspect, lean, profile):
    vertices, faces, colors = [], [], []
    rim = [(tau*(i + rng.uniform(-.14,.14))/sides, rng.uniform(.77,1.16),
            rng.uniform(-.11,.11)) for i in range(sides)]
    if name != "Pebble":
        chipped = []
        for low, high in zip(profile,profile[1:]):
            chipped.append(low)
            if high[0]-low[0] > .10:
                median = tuple((a+b)*.5 for a,b in zip(low,high))
                chipped.append((median[0],median[1]*1.06,median[2]*.91))
        profile = [*chipped,profile[-1]]
    if name == "Boulder":
        # Narrow ledges break up the long faces near the walking camera.
        profile = [row for a, b in zip(profile, profile[1:])
                   for row in (a, ((a[0]+b[0])*.5, (a[1]+b[1])*.48, a[2]*.93))] + [profile[-1]]
    for j, (z, width, tone) in enumerate(profile):
        for i, (angle, radius, fault) in enumerate(rim):
            r = width*radius*rng.uniform(.93,1.07)
            x, y = r*cos(angle), aspect*r*sin(angle)
            vertices.append((x+z*lean, y+.09*z, z+fault+.13*x-.075*y))
            shade = tone*rng.uniform(.86,1.08)
            colors.append((shade, shade, shade, 1))
            if j:
                a, b = j*sides+i, j*sides+(i+1)%sides
                faces.append((a-sides,b-sides,b,a))
    top = len(vertices)
    faces.extend([tuple(reversed(range(sides))), tuple(range(top-sides,top))])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    pigment = mesh.color_attributes.new(name="Mineral", type="BYTE_COLOR", domain="POINT")
    for i, color in enumerate(colors):
        pigment.data[i].color = color
    if name in ("Boulder","Pebble"):
        for polygon in mesh.polygons:
            polygon.use_smooth = True
    mesh.update()
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))


stone("Boulder", 38, .82, -.18, [(-.52,.65,.38),(-.08,1,.56),(.33,.94,.76),(.64,.72,.83),(.79,.36,.92)])
stone("Slab", 24, .7, .35, [(-.34,.91,.34),(.04,1,.63),(.12,.89,.44),(.18,1,.79),(.32,.86,.94)])
stone("Spire", 19, .78, -.24, [(-.56,.64,.41),(.25,.59,.67),(.83,.36,.54),(1.23,.32,.81),(1.62,.12,.91)])
stone("IceShard", 24, 1.14, .31, [(-.64,.47,.55),(.22,.48,.78),(1.06,.34,.91),(1.5,.07,1)])
stone("Pebble", 15, .65, .06, [(-.33,.7,.44),(.09,1,.73),(.44,.52,.85)])

output = Path(__file__).resolve().parents[1] / "apps/website/public/models/terrain-outcrops.glb"
bpy.ops.export_scene.gltf(filepath=str(output), export_texcoords=False, export_animations=False)
