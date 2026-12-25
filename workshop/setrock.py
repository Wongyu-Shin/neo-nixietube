"""Contact-resolved rocking on the 30 mm cylinder from setrod.

The liquid has a top surface, separate wetted part of the vertical wall
and a shared contact edge with the gas-glass surface. One CAD unit is 1 mm.
"""

from math import pi
import bpy
import numpy as np
from mathutils import Matrix
import setrod


def heights(s, j, count):
    file = s.PUBLIC / "plans" / "rock-surface.f32"
    q = np.fromfile(file, dtype="<f4").reshape(96, 32, 121)
    angles = np.outer(np.arange(count) * 2 * pi / count, np.arange(32))
    h = 5.0 + np.einsum("aj,jk->ak", np.cos(angles), q[j].astype(np.float64))
    assert np.isfinite(h).all() and h.min() > 8.0 and h.max() < 14.0
    return h


def metal(s, m, outer, inner, res):
    solid = s.view == "glb"
    # GLTF viewers draw the inner glass shell all the way to the floor.
    # The Cycles mesh instead stops at the actual glass/metal/gas boundary.
    h = heights(s, max(0, s.state), res)
    above = inner if solid else inner[: inner.index((13.0, 37.0)) + 1] + [(13.0, 9.0)]
    glass = s.turn("Upper glass", outer + above, m["glass"], steps=res, group="glass", close=False)
    radius = 12.996 if solid else 13.0
    bottom = [
        (0, 5.005 if solid else 5.0),
        (11.8, 5.005 if solid else 5.0),
        *setrod.ring_arc(12.68, 5.32, 0.318 if solid else 0.32, -90, 0),
        (radius, 6.0),
        (radius, 9.0),
    ]
    below = s.turn("Wetted wall", bottom, m["silver"], steps=res, group="wet", close=False)
    profile = [(j * radius / 120, 10.0) for j in range(120, -1, -1)]
    top = s.turn("Rocking surface", profile, m["silver"], steps=res, group="rock", close=False)
    for o in [top, below] + ([] if solid else [glass]):
        mesh = o.data
        v = np.empty(len(mesh.vertices) * 3, dtype="f")
        mesh.vertices.foreach_get("co", v)
        x = v.reshape(res, -1, 3)
        if o == top:
            x[:, :, 2] = h[:, ::-1]
        else:
            x[:, -1, 2] = h[:, -1]
        mesh.vertices.foreach_set("co", v)
        mesh.update()


def evening(s):
    # Studio accents are reflected by the liquid. No emission in the object.
    for o in s.scene.objects:
        if o.type == "LIGHT":
            o.data.energy *= 0.27
    bg = s.scene.world.node_tree.nodes.get("Background")
    bg.inputs["Strength"].default_value = 0.072
    s.panel((-82, 105, -116), 18, 107, 159000, (1.0, 0.447, 0.172), target=(0, 10, 0))
    s.panel((-55, 105, -124), 5, 112, 24600, (1.0, 0.525, 0.255), target=(0, 10, 0))
    s.panel((69, 57, -91), 23, 62, 42200, (0.356, 0.585, 1.0), target=(0, 8, 0))
    s.panel((43, 98, 117), 64, 138, 50400, (1.0, 0.821, 0.587), target=(0, -3, 0))
    s.panel((-141, 52, 54), 26, 176, 58000, (1.0, 0.62, 0.251), target=(0, -20, 0))
    s.panel((112, 43, -14), 3.2, 122, 18800, (0.532, 0.707, 1.0), target=(0, 8, 0))
    o = s.panel((5.0, 74.0, -108.0), 24, 24, 36400, (1.0, 0.527, 0.198), target=(0, 9, 0))
    o.data.shape = "DISK"


def build(s):
    m = setrod.materials(s)
    setrod.display(s, m)
    rotation = Matrix.Rotation(-pi / 2, 4, "X")
    for obj in list(s.scene.objects):
        obj.data.transform(rotation @ obj.matrix_basis)
        obj.matrix_basis = Matrix.Identity(4)
    if s.view == "glb":
        return
    setrod.room(s, m, False)
    # Keep the camera and lights fixed through a pair of cycles.
    if s.view in ("dusk", "night", "study", "film"):
        evening(s)
        if s.view == "night":
            s.camera((37.0, 47.0, 173.0), (0.0, 20.0, 1.0), 134.0, 0.91, stop=18)
        elif s.view == "study":
            s.camera((51.0, 35.0, 82.0), (0.0, 9.7, 2.0), 20.4, 1.78, stop=42)
        else:
            s.camera((5.0, 43.0, 94.0), (0.0, 9.0, 2.0), 21.4, 1.78, stop=42)


def movie(s):
    meshes = []
    for name in ("Upper glass", "Wetted wall", "Rocking surface"):
        mesh = bpy.data.objects[name].data
        v = np.empty(len(mesh.vertices) * 3, dtype="f")
        mesh.vertices.foreach_get("co", v)
        meshes.append((mesh, v))
    s.scene.render.use_persistent_data = True
    for j in range(s.state, 96):
        h = heights(s, j, 384)
        for i, (mesh, v) in enumerate(meshes):
            x = v.reshape(384, -1, 3)
            if i == 2:
                x[:, :, 1] = h[:, ::-1]
            else:
                x[:, -1, 1] = h[:, -1]
            mesh.vertices.foreach_set("co", v)
            mesh.update()
        s.scene.render.filepath = str(s.out / f"rock-film-{j}.png")
        bpy.ops.render.render(write_still=True)
