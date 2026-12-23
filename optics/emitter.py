"""Cycles heterogeneous volume from the electron Monte Carlo. One unit is 1 mm."""

from pathlib import Path
import os
import numpy as np
import bpy


def emit(api):
    # state encodes the number of emitting rows and special comparison exposures.
    n = api.state if api.state in (1, 3, 4, 6) else 4
    v = api.state if api.state in (20, 30) else 24
    for sign in (-1, 1):
        for i in range(n):
            z = 8.6 * sign + 14.4 * ((i + 0.5) / n - 0.5)
            api.box(
                "Emitter",
                (0, -1.8, z),
                (60.0, 0.2, 0.2),
                api.metal_wire,
                "screen",
                0.025,
            )
    for x in (-30.95, 30.95):
        api.box("Terminal", (x, -1.8, 0), (1.9, 0.2, 31.5), api.satin, "screen", 0.05)
    if api.view == "glb" or api.state < 0:
        return
    directory = Path(os.environ.get("NX_NEON", api.folder))
    rgb = np.load(directory / f"emission-8-{n}-{v}.npz")["rgb"]
    cloud(
        api,
        rgb,
        (12.0, -0.95, -8.6),
        (12.0, 1.50, 14.4),
        float(os.environ.get("NX_EXPOSURE", "4.0")),
    )


def cloud(api, rgb, centre, extent, power, panel=True):
    """Sample the voxel centres without bleed between depth slices."""
    depth, height, width, _ = rgb.shape
    tex = bpy.data.images.new(
        "Linear 3D atlas", width, height * depth, float_buffer=True
    )
    tex.colorspace_settings.name = "Non-Color"
    pixels = np.ones((depth, height, width, 4), np.float32)
    pixels[:, :, :, :3] = rgb
    tex.pixels.foreach_set(pixels.ravel())
    tex.update()
    vol = api.volume("Direct 3p-3s radiation", (1, 0.21, 0.04), power)
    if hasattr(vol, "cycles"):
        vol.cycles.volume_step_rate = 0.08
    t = vol.node_tree

    def node(name):
        return t.nodes.new("ShaderNode" + name)

    def math(op, a, b=0.0):
        item = node("Math")
        item.operation = op
        for i, x in enumerate((a, b)):
            if isinstance(x, (int, float)):
                item.inputs[i].default_value = x
            else:
                t.links.new(x, item.inputs[i])
        return item.outputs[0]

    split = node("SeparateXYZ")
    t.links.new(node("TexCoord").outputs["Generated"], split.inputs[0])
    if panel:
        x, rev, y = split.outputs
    else:
        x, y, z = split.outputs
        rev = math("SUBTRACT", 1.0, z)
    idx = math(
        "MINIMUM",
        depth - 1,
        math("MAXIMUM", 0, math("SUBTRACT", depth - 0.5, math("MULTIPLY", rev, depth))),
    )
    lo = math("FLOOR", idx)
    hi = math("MINIMUM", depth - 1, math("ADD", lo, 1))
    y = math("MINIMUM", 1 - 0.5 / height, math("MAXIMUM", 0.5 / height, y))

    def layer(i):
        xy = node("CombineXYZ")
        t.links.new(x, xy.inputs[0])
        t.links.new(math("DIVIDE", math("ADD", i, y), depth), xy.inputs[1])
        image = node("TexImage")
        image.interpolation = "Linear"
        image.extension = "EXTEND"
        image.image = tex
        t.links.new(xy.outputs[0], image.inputs["Vector"])
        return image.outputs["Color"]

    def scaled(layer_rgb, weight):
        item = node("VectorMath")
        item.operation = "SCALE"
        t.links.new(layer_rgb, item.inputs[0])
        t.links.new(weight, item.inputs["Scale"])
        return item.outputs[0]

    mix = node("VectorMath")
    mix.operation = "ADD"
    f = math("FRACT", idx)
    t.links.new(scaled(layer(lo), math("SUBTRACT", 1.0, f)), mix.inputs[0])
    t.links.new(scaled(layer(hi), f), mix.inputs[1])
    volume = next(nd for nd in t.nodes if nd.type == "PRINCIPLED_VOLUME")
    t.links.new(mix.outputs[0], volume.inputs["Emission Color"])
    api.box("Neon", centre, extent, vol, "glow", 0.0)
    # Rate is relative to the procedural volume's voxel step heuristic.
    api.cycles.volume_step_rate = 0.12
    api.cycles.volume_max_steps = 512


def finish(api,fill=True):
    """Small spatial variations of brushed steel and polished cover."""
    if api.view == "glb":
        return
    for material, scales, low, high, amplitude in [
        (api.steel, (0.75, 7.0, 35.0), 0.18, 0.49, 0.0034),
        (api.satin, (5.0, 7.0, 23.0), 0.21, 0.42, 0.0024),
        (api.metal_wire, (1.2, 18.0, 45.0), 0.13, 0.37, 0.0011),
        (api.glass, (0.33, 0.4, 0.62), 0.008, 0.058, 0.0012),
        (api.porcelain, (18.0, 18.0, 18.0), 0.21, 0.59, 0.0081),
        (api.dark, (11.0, 18.0, 8.0), 0.2, 0.49, 0.0068),
    ]:
        tree = material.node_tree
        nodes = tree.nodes
        link = tree.links.new
        p = nodes["Principled BSDF"]
        coord = nodes.new("ShaderNodeTexCoord")
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = scales
        link(coord.outputs["Object"], scale.inputs[0])
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.0
        noise.inputs["Detail"].default_value = 4.0
        noise.inputs["Roughness"].default_value = 0.62
        link(scale.outputs[0], noise.inputs[0])
        width = nodes.new("ShaderNodeMapRange")
        width.inputs["From Min"].default_value = 0.23
        width.inputs["From Max"].default_value = 0.82
        width.inputs["To Min"].default_value = low
        width.inputs["To Max"].default_value = high
        link(noise.outputs[0], width.inputs[0])
        link(width.outputs[0], p.inputs["Roughness"])
        scratch = nodes.new("ShaderNodeBump")
        scratch.inputs["Strength"].default_value = 0.47
        scratch.inputs["Distance"].default_value = amplitude
        link(noise.outputs[0], scratch.inputs["Height"])
        link(scratch.outputs[0], p.inputs["Normal"])
    if not fill: return
    api.panel((-18, -130, -8), 54, 6, 1160, (1.0, 0.80, 0.63))
    api.panel((51, -98, 16), 3, 57, 1400, (0.8, 0.91, 1.0))
