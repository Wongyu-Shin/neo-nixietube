"""Three open paper pieces cut from pod.pdf, with the ink reprojected 1:1.
Nominal cut lines are used. Seam overlap, thickness at the tape and the slit
in the top annulus are ignored for the purpose of comparing sight lines.
"""

from math import sin, cos, pi
import bpy


def build(s):
    page = s.mat("A4 print", (0.78, 0.76, 0.735), 0.79, grain=0.017, scale=12)
    tree = page.node_tree
    img = tree.nodes.new("ShaderNodeTexImage")
    img.image = bpy.data.images.load(str(s.out / "sheet-pod.png"))
    tree.links.new(img.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    verso = s.mat("Unprinted back", (0.794, 0.762, 0.726), 0.84)
    glb = s.view == "glb"
    split = s.view == "parts"
    n = 116 if glb else 320

    def make(part, pairs, place, print_map):
        xy = []
        vertices = []
        faces = []
        for j in range(n + 1):
            phi = 2 * pi * j / n - pi
            for step in pairs:
                x, y = print_map(phi, step)
                xy.append((x / 210, 1 - y / 297))
                vertices.append(place(phi, step))
            if j:
                q = 2 * j
                faces.append([q - 2, q, q + 1, q - 1])
        obj = s.mesh(part, vertices, faces, page, group=part)
        uv = obj.data.uv_layers.new(name="Paper")
        for face in obj.data.polygons:
            face.use_smooth = True
            for k in face.loop_indices:
                uv.data[k].uv = xy[obj.data.loops[k].vertex_index]
        # Duplicate the back independently for a different unprinted surface.
        obj.data.materials.append(verso)
        solid = obj.modifiers.new("Paper 0.12 mm", "SOLIDIFY")
        solid.offset = -1
        solid.thickness = 0.12
        solid.material_offset = 1
        return obj

    wall = make(
        "skirt",
        [0, 32.3],
        lambda t, h: (34 * sin(t), h, 34 * cos(t)),
        lambda t, h: (13 + h, 43 + (t + pi) * 34),
    )
    lid = make(
        "top",
        [34, 11.6],
        lambda t, r: (r * sin(t), 32.42, r * cos(t)),
        lambda t, r: (91 + r * sin(t), 162 + r * cos(t)),
    )
    neck = make(
        "roll",
        [0, 73],
        lambda t, h: (11 * sin(t), h, 11 * cos(t)),
        lambda t, h: (53 + (t + pi) * 11, 47 + 73 - h),
    )
    if glb:
        return
    if split:
        wall.location = (-44, 0, 0)
        lid.location = (-44, 24, 0)
        neck.location = (37, 0, 0)
    desk = s.mat("Desk", (0.103, 0.089, 0.073), 0.67, grain=0.034, scale=9)
    s.box("Desk", (0, -3.02, 0), (1700, 6, 1700), desk)
    # A 50 mm ruler with millimetre divisions for a second scale cue.
    wood = s.mat("Maple", (0.45, 0.295, 0.135), 0.64, grain=0.015)
    ink = s.mat("Marks", (0.022, 0.020, 0.016), 0.87)
    s.box("Reference", (0, 1.4, 43), (62, 2.8, 9), wood, 0.32)
    for j in range(51):
        w = 4.5 if j % 10 == 0 else 3 if j % 5 == 0 else 1.5
        s.box("Tick", (j - 25, 2.804, 39 + w * 0.5), (0.26 if j % 5 == 0 else 0.12, 0.006, w), ink, 0)
    for p, w, h, k, color in [
        ((-89, 145, 95), 70, 114, 50000, (1, 0.90, 0.81)),
        ((63, 45, 112), 80, 97, 21800, (0.82, 0.92, 1)),
        ((37, 117, -124), 110, 82, 66700, (1, 0.96, 0.90)),
    ]:
        s.panel(p, w, h, k, color, target=(0, 32, 0))
    s.scene.view_settings.exposure = 1.05
    if split:
        s.camera((55, 161, 255), (-9, 31, 0), 133, 1.47, stop=18)
    else:
        s.camera((53, 148, 228), (0, 32.5, 0), 123, 1.25, stop=18)
