"""Separated spheroid over a dielectric. STEP in mm. The probe produces
no light of its own. Studio illumination and optical constants as documented.
"""

from math import radians
from pathlib import Path
import bpy
from mathutils import Vector
from board import finish, laminate, foil_relief, ink
from flare import conductor
from room import walnut


def circuit(api, data):
    glb = api.view == "glb"
    gold = finish(api, "Immersion Au", 0.20)
    core = api.surface("Laminate", (0.285, 0.20, 0.08), 0, 0.50, grain=0.01)
    if not glb:
        laminate(core)
    traces=((-1.70,-12),(5.75,12)) if api.kind=="coin" else ((-2.28,-12),(5.75,12)) if api.kind in ("vane","quiet") else ((-1.60, -12), (4.30, 12))
    branches=((-2.28,-9.15),) if api.kind in ("vane","quiet") else ()
    surfaces = {
        "core": core,
        "rear": foil_relief(api, 0, traces, branches),
        "mask": api.surface("Resist", (0.008, 0.053, 0.04), 0.08, 0.31, grain=0.006),
    }
    silk = api.surface("Silkscreen", (0.87, 0.91, 0.89), 0, 0.56, grain=0.007)
    for g, k, p, f in data["parts"]:
        if g != "pcb":
            continue
        mat = surfaces.get(k, api.brass if "-via" in k else gold)
        obj = api.mesh(k, p, f, mat, g)
        printed = [ink(api, data, 0, silk, g)] if k == "rear" else []
        for ob in [obj, *printed]:
            if api.view == "rear":
                ob.rotation_euler.y = radians(180)
                ob.location.z = -4 - data["rear"] - ob.location.z
            if api.view == "open" and api.kind == "annular":
                ob.location.z -= 15.5


def make(api):
    data = api.cad(api.kind)
    annular = api.kind == "annular"
    pair = api.kind in ("sleeve", "annular")
    flat = api.view in ("copper", "rear")
    if annular:
        circuit(api, data)
    view = api.view
    glb = view == "glb"
    opened = view == "open"
    section = view == "inside"
    zoom = view in ("near", "macro", "inside", "aperture")
    wall = api.surface("Glass", (0.987, 0.997, 1.0), 0, 0.010, 1.5255)
    film = api.surface("Window", (0.893, 0.965, 0.978), 0, 0.023, 1.49)
    foil = finish(api, "Electrode", 0.219)
    bottom = finish(api, "Ground plane", 0.156)
    for g, k, p, f in data["parts"]:
        if flat or g == "pcb":
            continue
        if section and g not in ("ground", "glass"):
            continue
        if section and k != "floor" and g == "glass":
            continue
        mat = dict(glass=wall, guard=film, shield=film, sense=foil, ground=bottom)[g]
        bevel = {
            "glass": 0.022,
            "shield": 0.012,
            "guard": 0.012,
            "sense": 0.003,
            "ground": 0.002,
        }[g]
        # Micron-scale separation of coincident rendering faces only.
        if not glb:
            if g in ("sense", "guard"):
                for v in p:
                    v[0] *= 1.00022
                    v[1] *= 1.00022
            if k == "seat":
                for v in p:
                    v[2] = 0.999 * (v[2] + 4) - 4
            if k in ("cap", "lid", "floor", "back"):
                for v in p:
                    v[2] += 0.0005 if k in ("cap", "lid") else -0.0005
        ob = api.mesh(k, p, f, mat, g, 0.0 if glb else bevel)
        for poly in ob.data.polygons:
            if abs(poly.normal.z) < 0.001:
                poly.use_smooth = True
        if opened:
            ob.location.x = {
                "shield": 24.0,
                "guard": -18.0,
                "sense": -18.0,
                "ground": 0.0,
                "glass": 0.0,
            }[g]
            ob.location.z = {
                "lid": 6.0,
                "floor": -3.5,
                "seat": -10.5,
                "disk": -7.5,
                "skirt": -7.5,
                "band1": -3.0,
                "band2": 3.0 if pair else 0.0,
                "band3": 3.0,
                "guard": 6.0,
                "cap": 3.0,
                "back": -2.0,
            }.get(k, 0.0)
        if g == "ground":
            ob.location.z -= 0.004 if glb else 0.0015
    if not flat:
        d = api.state / 10.0
        lam = 1.25 if view == "near" else 1.0
        if not glb:
            conductor(api)
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=96 if glb else 384,
            ring_count=48 if glb else 192,
            radius=data["a"],
            location=(0, 0, d),
        )
        drop = api.part(bpy.context.object, "Free drop", api.metal, "drop")
        bpy.ops.object.shade_smooth()
        drop.scale = (lam**-0.5, lam**-0.5, lam)
    if glb:
        return
    folder = Path(api.args[6])
    world = api.scene.world.node_tree
    env = world.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(folder / "artist_workshop_2k.hdr"))
    node = world.nodes.new("ShaderNodeMapping")
    node.inputs["Rotation"].default_value = (0.0, 0.0, radians(57))
    world.links.new(
        world.nodes.new("ShaderNodeTexCoord").outputs["Generated"], node.inputs[0]
    )
    world.links.new(node.outputs[0], env.inputs[0])
    world.links.new(env.outputs[0], api.background.inputs["Color"])
    api.scene.render.film_transparent = False
    api.scene.render.image_settings.color_mode = "RGB"
    api.background.inputs["Strength"].default_value = 0.22
    api.scene.cycles.max_bounces = 32
    api.scene.cycles.transmission_bounces = 24
    base = -14.6 if opened else (-1.02 if section else -4.101)
    if annular:
        base = -20.38 if opened else -4.88
    api.scene.view_settings.exposure = 0.18 if zoom else 1.0
    if opened or section or flat:
        api.box(
            "Worktop",
            (0, 0, base - 10.0),
            (3600, 3600, 20),
            walnut(api, folder),
            bevel=1.0,
        )
    else:
        case = api.surface(
            "Blackened steel", (0.021, 0.028, 0.036), 0.82, 0.32, grain=0.012
        )
        api.box("Plinth", (0, 0, base - 1.5), (37, 35 if annular else 29, 3.0), case, bevel=0.75)
        api.box(
            "Desk", (0, 0, base - 13), (3600, 3600, 20), walnut(api, folder), bevel=1.0
        )
    lights = [
        ((-18, -28, 54), 38, 16, 5300, (1.0, 0.897, 0.761)),
        ((-36, 5, 20), 6, 57, 3100, (0.725, 0.86, 1.0)),
        ((33, 18, 24), 11, 48, 1950, (1.0, 0.69, 0.46)),
        ((19, -30, 15), 1.6, 40, 870, (0.76, 0.89, 1.0)),
        ((-6, 28, 27), 4.0, 61, 1370, (0.815, 0.9, 1.0)),
        ((-13, -32, 12), 1.3, 32, 330, (1.0, 0.81, 0.63)),
    ]
    for c, w, h, e, col in lights:
        api.panel(c, w, h, e, col, (0, 0, 14))
    if flat:
        api.panel((1, 12, 59), 36, 12, 810, (1, 0.91, 0.82), (0, 0, -4))
    if zoom:
        api.panel((-6.0, -16.0, 4.0), 1.4, 11.0, 54.0, (0.99, 0.835, 0.63), (0, 0, 2))
        api.panel((9.0, -14.0, 5.0), 0.7, 16.0, 68.0, (0.715, 0.84, 1.0), (0, 0, 2))
        api.panel((4.0, 18.0, 7.0), 16.0, 11.0, 281.0, (0.58, 0.78, 1.0), (0, 0, 2))
    if annular:
        eye, target, span, ratio, roll, aperture = {
            "front": ((51, -128, 63), (0, 0, 13), 66, 1.47, -8, 43),
            "open": ((-23, -135, 77), (1, 0, 12), 86, 1.48, -5, 46),
            "macro": ((9, -59, 16), (0, 0, -1), 20, 1.65, -8, 37),
            "copper": ((20, -34, 81), (0, 0, -4), 41, 1.38, -13, 36),
            "rear": ((-4, -7, 90), (0, 0, -4), 37, 1.4, 26, 41),
        }[view]
    elif pair:
        eye, target, span, ratio, roll, aperture = {
            "front": ((-47, -115, 49), (0, 0, 16), 66, 1.45, 9, 39),
            "open": ((-28, -129, 56), (2, 0, 14), 74, 1.51, 5, 44),
            "macro": ((-12, -61, 6), (0, 0, 1.85), 8.1, 1.81, 7, 29),
            "aperture": ((0.6, -63, 14), (0, 0, 14), 7.8, 2.26, 0, 50),
            "side": ((-52, -93, 25), (0, 0, 16.5), 58, 1.4, 0, 43),
        }[view]
    else:
        eye, target, span, ratio, roll, aperture = {
            "front": ((32, -102, 41), (0, 0, 15), 64, 1.38, -9, 38),
            "open": ((12, -118, 62), (2, 0, 14), 74, 1.48, -8, 40),
            "macro": ((2, -47, 4.0), (0, 0, 2), 7.4, 1.72, -4, 21),
            "near": ((-1.0, -45, 3.0), (0, 0, 2), 4.7, 1.54, 0, 27),
            "inside": ((9, -23, 11), (0, 0, 1.16), 6.75, 1.48, -6, 23),
            "side": ((31, -95, 19), (0, 0, 16), 56, 1.38, 0, 46),
        }[view]
    api.camera(eye, target, span, ratio, roll)
    cam = api.scene.camera
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (cam.location - Vector(target)).length
    cam.data.dof.aperture_fstop = aperture
    cam.data.dof.aperture_blades = 9
