"""blender -b --python-exit-code 1 -P art/sculpt-landmarks.py"""
from math import sin, cos, pi, tau, exp
from pathlib import Path
from random import Random

import bpy
import bmesh
from mathutils import Vector, noise

out = Path(__file__).resolve().parents[1] / "apps/website/public/models"
rng = Random(638)
vertices, faces = [], []


def loft(rows):
    first = len(vertices)
    n = len(rows[0])
    for j, row in enumerate(rows):
        start = len(vertices)
        vertices.extend(row)
        if j:
            for i in range(n):
                a, b = start + i, start + (i + 1) % n
                faces.append((a-n, b-n, b, a))
    faces.extend([tuple(range(first, first+n)), tuple(range(start, start+n))])


def write(name, smooth=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if not smooth:
        # A narrow broken lip catches grazing sunlight on otherwise flat faces.
        exposed = [e for e in bm.edges if e.is_manifold and e.calc_face_angle() > .63]
        bmesh.ops.bevel(bm, geom=exposed, offset=.026, segments=2,
                        affect="EDGES", clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.export_scene.gltf(filepath=str(out / (name + ".glb")), export_animations=False)
    vertices.clear()
    faces.clear()


def arch_section(t):
    # The two feet extend below grade, leaving a continuous open floor.
    a = pi * (1.26*t - .13)
    x, z = 6.25*cos(a), 5.95*sin(a)
    width = 1.05 + 1.57*cos(a)**2 + .43*sin(5*a+.6)
    row = []
    for i in range(96):
        b = tau*i/96
        r = width*cos(b)
        p = Vector((x+r*cos(a)-.17*z, .55*sin(2*a)+(width+.75)*sin(b), z+r*sin(a)))
        grain = noise.fractal(p*.84, 1., 2.2, 4)
        bed = p.z + .13*p.x + .08*sin(p.y*3)
        cut = .21*sin(4.8*bed) + .065*sin(13*bed) + .29*grain + .036*noise.noise(p*6)
        p.y += cut*sin(b)
        p.x += cut*cos(a)*cos(b)
        p.z += .25*grain + .36*sin(7*a)
        row.append(p)
    return row


loft([arch_section(i/288) for i in range(289)])
write("sandstone-window", True)

for i in range(42):
    x = rng.uniform(-9, 9)
    y = .19*x + rng.uniform(-2.4, 2.4)
    yaw = rng.uniform(-.7, .7)
    lean = rng.uniform(.25, 1.3) * (-1 if i % 2 else 1)
    h = rng.uniform(1.5, 3.5) + 3*exp(-((x+2)/4)**2)
    w, d = rng.uniform(.62, 2.5), rng.uniform(.12, .46)
    rows = []
    for level, size in [(-.48, 1), (.45, 1), (.94, .81), (1, .67)]:
        row = []
        for across, depth in [(-1,-.6),(-.8,-1),(.76,-1),(1,.1),(.9,1),(-.84,1)]:
            u = across*w*size + .32*level
            v = depth*d*size + lean*level*h
            row.append((x+u*cos(yaw)-v*sin(yaw), y+v*cos(yaw)+u*sin(yaw),
                        h*level*(1+.14*across)+rng.uniform(-.035,.035)))
        rows.append(row)
    loft(rows)
write("pressure-ice")

for j in range(5):
    for i in range(11):
        x, y = (i-5+.5*(j%2))*1.18, (j-2)*1.03
        h = .8 + 4.8*exp(-((x-1.7)/3.4)**2) + j*.38 + rng.uniform(-.6,.6)
        tilt = rng.uniform(-.12,.02)
        rim = [(tau*k/6+.52, rng.uniform(.59,.74), rng.uniform(-.16,.16)) for k in range(6)]
        loft([[(x+r*scale*cos(a)+z*tilt, y+r*scale*sin(a)-.06*z, z+chip)
               for a,r,chip in rim]
              for z,scale in [(-1.2,1.09),(.48*h,1),(.5*h,.93),(.52*h,1),
                              (h-.12,.97),(h,.79)]])
write("basalt-joints")
