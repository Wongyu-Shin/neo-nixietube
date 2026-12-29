"""One open vial, full length stock fibre, external protective cage.

z=0 is the support datum. No light is assigned to the dielectric. Mesh and
heights are the exact exported time samples in the same units as the GLB.
"""

import numpy as np
import bpy
from setrod import materials, ring_arc
from setsole import assembly
from setsingle import light, inside_profile


def rims(s, m):
    # A slotted saddle rests on the lip, split along y at the fibre. The four
    # stand-offs intentionally leave an open gas path below the clear guard.
    clean = s.view == "mount"
    s.turn(
        "Locator collar",
        [(10.2, 59), (11.25, 59), (11.9, 59.65), (11.9, 65.5), (10.4, 65.5), (10.4, 63), (10.2, 63)],
        m["dark"],
        group="latch",
        steps=128,
        smooth=False,
    )
    s.turn(
        "Vent base",
        [(7.7, 63), (10.38, 63), (10.38, 65.5), (7.7, 65.5)],
        m["coat"],
        group="latch",
        steps=128,
        smooth=False,
    )
    # Two pairs of pads wrap around the 300 µm shank without intersecting it.
    for sign in [-1, 1]:
        y = sign * 0.825
        s.box("Grip", (6, y, 65.4), (2.0, 1.35, 4.8), m["slate"], 0.075, "grip")
        s.box("Bridge", (6, sign * 3.2, 66.6), (2.0, 3.4, 2.15), m["dark"], 0.11, "grip")
        s.box("Return", (6, sign * 5.68, 66.6), (1.68, 1.58, 2.15), m["dark"], 0.10, "grip")
    for x in (-6.0, 6.0):
        for y in (-6.0, 6.0):
            s.pin("Vent stand", (x, y, 67), 0.70, 3.0, m["dark"], 0.075, "latch")
    if clean:
        return
    s.turn(
        "Shoulder",
        [(7.4, 68.5), (11.85, 68.5), (11.85, 69.4), (11.1, 70.3), (7.4, 70.3)],
        m["nut"],
        group="cover",
        steps=192,
        smooth=False,
    )
    s.turn(
        "Dry guard",
        [(9.32, 70.3), (10.70, 70.3), (10.70, 108.25), (9.32, 108.25)],
        m["glass"],
        group="guard",
        steps=192,
        smooth=False,
    )
    s.turn(
        "Guard rim",
        [(8.61, 108.25), (11.14, 108.25), (11.5, 108.6), (11.5, 109.55), (8.61, 109.55)],
        m["dark"],
        group="cover",
        smooth=False,
    )
    s.turn(
        "Guard top",
        [
            (0, 109.55),
            (10.6, 109.55),
            *ring_arc(10.65, 110.15, 0.6, -90, 0),
            (11.25, 111.15),
            *ring_arc(10.1, 111.2, 1.15, 0, 90),
            (0, 112.35),
        ],
        m["nut"],
        group="cover",
        close=False,
    )
    s.pin("Pointer", (6, 0, 112.38), 0.43, 0.10, m["coat"], 0.035, "cover")


def wet(s, m):
    folder = s.PUBLIC / "plans"
    meta = np.fromfile(folder / "fiber-mesh.u32", dtype="<u4").astype(int)
    n, a, b = meta[:3]
    inner = meta[3 : 3 + a]
    outer = meta[3 + a : 3 + a + b]
    faces = meta[3 + a + b :].reshape(-1, 3)
    poses = np.fromfile(folder / "fiber-surface.f32", dtype="<f4").reshape(98, n)
    xy = poses[:2].T
    height = 5.0 + poses[2 + max(s.state, 0)]
    # Share points on the symmetry axis. Winding stays counter-clockwise.
    refl = np.where(xy[:, 1] > 0)[0]
    back = np.arange(n)
    back[refl] = n + np.arange(len(refl))
    p = np.column_stack((xy, height))
    glb = s.view == "glb"
    if glb:
        p[outer, :2] *= 11.496 / 11.5
    verts = np.vstack((p, p[refl] * [1, -1, 1]))
    free = s.mesh(
        "Free surface",
        verts.tolist(),
        np.vstack((faces, back[faces[:, ::-1]])).tolist(),
        m["silver"],
        group="rock",
    )
    for f in free.data.polygons:
        f.use_smooth = True

    def ring(ids):
        return np.r_[ids, back[ids[-2:0:-1]]]

    # Bottom and outside interface of the connected pool.
    fit = ring(outer)
    mark = verts[fit, 2]
    d = 5.005 if glb else 5.0
    r = 11.496 if glb else 11.5
    rim = s.turn(
        "Wetted wall",
        [(0, d), (r - 0.2, d), (r, d), (r, d + 0.25), (r, 10.0)],
        m["silver"],
        steps=len(fit),
        group="wet",
        smooth=False,
        close=False,
    )
    contour = [(r0, h - 4.0) for r0, h in inside_profile(11.5)]
    # Separate the upright sidewall from the rounded heel when computing
    # normals. Otherwise the two refractions do not cancel on a meridian.
    j = contour.index((13.0, 41.0))
    contour[j:j] = [(13.0, 6.0), (13.0, 32.0)]
    contour += [(11.5, 9.0), (11.5, 5.0), (0, 5.0)] if glb else [(r, 10.0)]
    cup = s.turn("Open vial", contour, m["glass"], steps=len(fit), group="vial", close=False)
    for ob in [rim] if glb else [rim, cup]:
        for idx, v in enumerate(mark):
            ob.data.vertices[(idx + 1) * len(ob.data.vertices) // len(mark) - 1].co.z = v
        ob.data.update()
    # In the optical render there is no air/glass boundary below the
    # meniscus. The annular inner boundary and the liquid have the same nodes.
    start = ring(inner)
    tip = 7.0
    if glb:
        s.turn(
            "Stock rod",
            [(0.0, tip), (0.15, tip), (0.15, 107.0), (0.0, 107.0)],
            m["glass"],
            center=(6.0, 0, 0),
            steps=len(start),
            group="fiber",
            close=False,
        )
    else:
        rod = s.turn(
            "Stock rod",
            [(0.15, 11.0), (0.15, 106.96), (0.146, 107.0), (0.144, 107.0), (0, 107.0)],
            m["glass"],
            center=(6.0, 0, 0),
            steps=len(start),
            group="fiber",
            close=False,
        )
        for idx, i in enumerate(start):
            rod.data.vertices[idx * 5].co.z = verts[i, 2]
        rod.data.update()
    if glb:
        return
    bottom = s.turn(
        "Wet glass at centre",
        [(0.15, 11.0), (0.15, tip), (0.0, tip)],
        m["silver"],
        center=(6.0, 0, 0),
        steps=len(start),
        group="wetcore",
        close=False,
        smooth=False,
    )
    for idx, i in enumerate(start):
        bottom.data.vertices[idx * 3].co.z = verts[i, 2]
    bottom.data.update()
    if s.view == "film":
        original = np.r_[np.arange(n), refl]

        def patch(ob, key, step=1, offset=0):
            return (ob.data, np.arange(len(key)) * step + offset, original[key])

        s.track = (
            poses[2:],
            [
                patch(free, np.arange(len(original))),
                patch(rim, fit, 5, 4),
                patch(cup, fit, len(contour), len(contour) - 1),
                patch(rod, start, 5),
                patch(bottom, start, 3),
            ],
        )


def camera(s):
    if s.view in ("macro", "film"):
        s.camera((1.3, 14.5, 6.7), (6.0, 11.32, 0.0), 3.15, 1.62, stop=52)
    elif s.view.startswith(("scope", "check")):
        # An exterior entrance pupil 94 mm from the rod, looking through
        # the cylindrical sidewall. Centre the field after both refractions.
        theta = np.deg2rad(float(s.view[5:]))
        h = 11.15 - 1.5 * (np.tan(theta) - np.tan(np.arcsin(np.sin(theta) / 1.477)))
        c = (100, h + 94 * np.tan(theta), 0)
        cam = s.camera(c, (6, h, 0), 5.8, 1.62)
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = np.hypot(94, c[1] - h) - 0.6
        cam.data.dof.aperture_fstop = cam.data.lens / 2.8
    elif s.view == "close":
        s.camera((3.0, 18.2, 5.8), (6.0, 11.15, 0.0), 5.2, 1.5, stop=64)
    elif s.view == "mount":
        s.camera((70.0, 158.0, 47.0), (0.0, 64.0, 0.0), 27.0, 1.42, stop=54)
    elif s.view == "side":
        s.camera((36.0, 34.0, 94.0), (4.0, 11.15, 0.0), 15.0, 1.66, stop=70)
    elif s.view == "inside":
        s.camera((-4.0, 22.0, 5.0), (2.0, 11.0, 0.0), 13.0, 1.58, stop=36)
    elif s.view == "hero":
        s.camera((139.0, 99.0, 181.0), (0.0, 40.0, 0.0), 173.0, 0.86, stop=26)
    else:
        s.camera((0.0, 83.0, 140.0), (0.0, 14.0, 0.0), 35.0, 1.55, stop=48)


def silhouette(s):
    """Check a central chief ray independently from surface and camera arrays.

    Keep the actual meshes. Only the rod is white. The cup transmits and
    refracts, the metal absorbs, and the pupil is reduced to a point.
    """
    s.scene.camera.data.dof.use_dof = False
    s.scene.render.use_border = True
    s.scene.render.border_min_x = 0.46
    s.scene.render.border_max_x = 0.54
    s.scene.cycles.use_denoising = False
    s.scene.view_settings.view_transform = "Standard"
    s.scene.view_settings.look = "None"
    s.scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0

    def diagnostic(name, glass=False, white=False):
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        nodes.clear()
        out = nodes.new("ShaderNodeOutputMaterial")
        shader = nodes.new("ShaderNodeBsdfRefraction" if glass else "ShaderNodeEmission")
        if glass:
            shader.inputs["Roughness"].default_value = 0
            shader.inputs["IOR"].default_value = 1.477
            shader.inputs["Color"].default_value = (1, 1, 1, 1)
        else:
            shader.inputs["Strength"].default_value = 1.0 if white else 0.0
        mat.node_tree.links.new(shader.outputs[0], out.inputs["Surface"])
        return mat

    black = diagnostic("Black")
    rod = diagnostic("Rod", white=True)
    glass = diagnostic("Clear", glass=True)
    for o in s.scene.objects:
        if o.type == "LIGHT":
            o.hide_render = True
        elif o.type == "MESH" and o.data.materials:
            o.data.materials[0] = (
                rod if o.name == "Stock rod" else glass if o.name == "Open vial" else black
            )


def build(s):
    m = materials(s)
    assembly(s, m, study=True)
    wet(s, m)
    rims(s, m)
    s.bake()
    if s.view != "glb":
        light(s, m)
        if s.view.startswith("check"):
            silhouette(s)


def movie(s):
    levels, maps = s.track
    s.scene.render.use_persistent_data = True
    for j in range(s.state, len(levels)):
        for mesh, points, keys in maps:
            v = np.empty(len(mesh.vertices) * 3, dtype="f")
            mesh.vertices.foreach_get("co", v)
            if j == s.state:
                np.testing.assert_allclose(v[3 * points + 1], 5.0 + levels[j, keys], atol=0.00002)
            v[3 * points + 1] = 5.0 + levels[j, keys]
            mesh.vertices.foreach_set("co", v)
            mesh.update()
        s.scene.render.filepath = str(s.out / f"fiber-film-{j}.png")
        bpy.ops.render.render(write_still=True)
