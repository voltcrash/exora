"""Build a contact binary, a cratered asteroid and a fractured ice body."""
from math import exp, sin
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector, noise

out = Path(__file__).resolve().parents[1] / "apps/website/public/models"


def build(name, seed, tint, count):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rng = Random(seed)
    basins = [(Vector([rng.gauss(0,1) for _ in range(3)]).normalized(),
               rng.uniform(.09,.34)) for _ in range(count)]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5)
    obj = bpy.context.object
    obj.name = name
    mesh = obj.data
    colors = mesh.color_attributes.new(name="Rock", type="BYTE_COLOR", domain="POINT")
    for v in mesh.vertices:
        p = v.co.normalized()
        x,y,z = p
        q = p*2.5 + Vector((seed*.013, .85, -6.1))
        fold = noise.fractal(q, .95, 2.17, 4)
        seams = abs(sin(7*z + 3*x + 2*fold))
        grain = noise.noise(q*8)
        shade = .82+.32*fold+.15*grain
        if name == "comet-nucleus":
            waist = exp(-13*(x-.16)**2)
            radius = (1-.59*waist)*(1-.22*x)
            shape = Vector((1.38*x,.79*y*radius,.72*z*radius+.29*x*x+.12*x))
            shade += .42*waist
        elif name == "ice-fragment":
            shape = Vector((.86*x,1.19*y,.67*z+.13*y))
            crack = exp(-55*seams**2)
            shape *= 1-.064*crack
            shade += .19*seams-.45*crack
        else:
            shape = Vector((x,.77*y,.68*z))
            shape *= 1.14-.22*abs(z)+.045*sin(5*y)
        talus = abs(noise.noise(q*4.6))
        displacement = .19*fold + .024*grain + .038*talus
        shade += .25*talus
        for axis, size in basins:
            d = (p-axis).length / size
            if d > 1.55:
                continue
            lip = exp(-32*(d-1)**2)
            floor = max(0,1-d*d)
            displacement += size*(.19*lip-.46*floor)
            shade += .31*lip-.32*floor
        v.co = shape*(1+displacement)
        colors.data[v.index].color = (*[channel*max(.21,shade) for channel in tint],1)
    for face in mesh.polygons:
        face.use_smooth = True
    mat = bpy.data.materials.new("Deposit")
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .89
    pigment = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    pigment.layer_name = colors.name
    mat.node_tree.links.new(pigment.outputs["Color"],shader.inputs["Base Color"])
    mesh.materials.append(mat)
    mesh.update()
    bpy.ops.export_scene.gltf(filepath=str(out / (name+".glb")), export_texcoords=False, export_animations=False)


build("impact-fragment", 539, (.39,.3,.23), 43)
build("comet-nucleus", 912, (.16,.14,.13), 16)
build("ice-fragment", 641, (.4,.58,.71), 9)
