"""Model a wind-grown fir and bake its needle sprays into the embedded glTF atlas."""
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory

import bpy
import numpy as np


rng = Random(2819)
size = 768
atlas = np.zeros((size, size, 4), dtype=np.float32)
atlas[:, :, :3] = (.17, .25, .135)


def stroke(a, b, radius, pigment):
    radius *= size / 384
    x, y = np.array(a) * size
    dx, dy = (np.array(b) - a) * size
    left, right = max(0, int(min(x, x + dx) - radius - 1)), min(size, int(max(x, x + dx) + radius + 2))
    bottom, top = max(0, int(min(y, y + dy) - radius - 1)), min(size, int(max(y, y + dy) + radius + 2))
    if left >= right or bottom >= top:
        return
    yy, xx = np.mgrid[bottom:top, left:right]
    t = np.clip(((xx - x) * dx + (yy - y) * dy) / max(.01, dx * dx + dy * dy), 0, 1)
    coverage = np.clip(radius + .6 - np.hypot(xx - x - t * dx, yy - y - t * dy), 0, 1)
    tile = atlas[bottom:top, left:right]
    tile[:, :, :3] += (np.array(pigment) - tile[:, :, :3]) * coverage[:, :, None]
    tile[:, :, 3] = np.maximum(tile[:, :, 3], coverage)


def spray(start, end, span, light):
    axis = np.subtract(end, start)
    cross = np.array((-axis[1], axis[0])) / np.linalg.norm(axis)
    stroke(start, end, 1.45, (.17,.13,.065))
    for t in np.linspace(.03, .98, 32):
        base = start + axis*t
        for side in (-1, 1):
            size = span*(1-.76*t)*rng.uniform(.7,1.22)
            point = base + side*size*cross + axis*.14
            tint = np.array((.125,.255,.155))*light*rng.uniform(.7,1.38)
            stroke(base, point, rng.uniform(.68,1.51), tint)


stroke((.5,.01),(.5,.95),2.7,(.21,.12,.06))
for i in range(17):
    t = .045+i*.048
    for side in (-1,1):
        width = (.11+.25*sin(pi*t))*(1-.5*t)*rng.uniform(.78,1.16)
        start = np.array((.5,t))
        tip = np.array((.5+side*width,t+.14))
        spray(start,tip,.047,.93+t*.44)
        fork = start*.47+tip*.53
        spray(fork, fork+np.array((side*.054,.096)), .024,1.35)
spray(np.array((.5,.74)),(.5,.951),.062,1.54)
atlas[:20, :20] = (.264, .175, .091, 1)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
image = bpy.data.images.new("Fir needle sprays", width=size, height=size, alpha=True)
image.alpha_mode = 'STRAIGHT'
image.pixels.foreach_set(atlas.ravel())
with TemporaryDirectory() as folder:
    image.filepath_raw = str(Path(folder) / "fir-sprays.png")
    image.file_format = 'PNG'
    image.save()
    image.pack()

vertices, uv, faces = [], [], []
def point(x, y, z, tex):
    vertices.append((x, y, z))
    uv.append(tex)
    return len(vertices) - 1


def trunk(z):
    return .004*z*z, .046*sin(z*1.55)


for j in range(13):
    z = -.4+j*.57
    x,y = trunk(z)
    r = .014+.155*(1-j/12)**1.35
    for i in range(8):
        a = tau*i/8
        v = point(x+r*cos(a), y+r*sin(a), z, (.01,.01))
        if j:
            w = j*8+(i+1)%8
            faces.append((v-8,w-8,w,v))

# Stagger the whorls and turn each branch tip back towards the light.
for j in range(21):
    level = j/21
    arms = 7 if j < 14 else 5
    for i in range(arms):
        z = .96 + .25*j + rng.uniform(-.09,.09)
        x,y = trunk(z)
        a = tau*i/arms + j*2.4 + rng.uniform(-.19,.19)
        reach = (1.66*(1-level)**.77+.08)*rng.uniform(.78,1.14)
        sag = rng.uniform(.34,.66) - level*.68
        roll = rng.uniform(-.43,.43)
        rows = []
        for t in (0,.34,.68,1):
            along = t*reach
            row = []
            for side in (-1,0,1):
                width = side*reach*.53
                h = z - along*sag + reach*(.46*t**3-.24*t) - abs(width)*.54 + roll*width
                row.append(point(x+along*cos(a)-width*sin(a)+.13*along,
                                 y+along*sin(a)+width*cos(a),h,((1+side)/2,t)))
            if rows:
                for k in (0,1):
                    faces.append((rows[-1][k],row[k],row[k+1],rows[-1][k+1]))
            rows.append(row)

data = bpy.data.meshes.new("Fir canopy and trunk")
data.from_pydata(vertices, [], faces)
data.update()
layer = data.uv_layers.new(name="Sprays")
for i, loop in enumerate(data.loops):
    layer.data[i].uv = uv[loop.vertex_index]
obj = bpy.data.objects.new("Alpine fir", data)
bpy.context.collection.objects.link(obj)
mat = bpy.data.materials.new("Fir needles and bark")
tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
tex.image = image
bsdf = mat.node_tree.nodes.get("Principled BSDF")
mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
mask = mat.node_tree.nodes.new("ShaderNodeMath")
mask.operation = 'GREATER_THAN'
mask.inputs[1].default_value = .36
mat.node_tree.links.new(tex.outputs["Alpha"], mask.inputs[0])
mat.node_tree.links.new(mask.outputs[0], bsdf.inputs["Alpha"])
bsdf.inputs["Roughness"].default_value = .96
obj.data.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1] / "apps/website/public/models/alpine-fir.glb"),
                          export_format="GLB", export_animations=False)
