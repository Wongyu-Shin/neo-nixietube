"""Nine heights, three views. Project the bubble ray operator onto light controls.

Binary layout in row-major order [height,yaw,row,column,channel] as int16 LE.
Entries 0...5 are pairs of side-wall terms for A, B and solid-white.
6,7,8 are the back wall, room, and nominal reference, all after blank subtraction.
9 is the disk mask. All except 9 multiplied by 32767.
"""

from argparse import ArgumentParser
import json
import numpy as np
from .bubble import ROOT, SITE, Scene, Path, cards, system, weights, evaluate


def slice_map(w, scene, fit):
    patterns = cards()
    _, height, width, _ = w.shape
    response = system(w, scene, height)
    gas = response[1] - response[0]
    metal = response[2] - response[0]
    pair = []
    for intensity in (fit, patterns["bands"], patterns["white"]):
        pair.extend(
            [gas[:, :, :25] @ intensity[:25], gas[:, :, 25:50] @ intensity[25:50]]
        )
    # A black surround is the baseline for every strip.
    ambience = Scene(tilt=scene.tilt, white=0.0, dark=0.0, ambient=1.0)
    blank = system(w, ambience, height)
    exposed = blank[1, :, :, 50] - blank[0, :, :, 50]
    dark = gas[:, :, 50] - exposed * scene.ambient
    aim = metal @ np.r_[patterns["bands"], 1.0]
    mask = w[2, :, :, 52] > 0
    table = np.stack([*pair, dark, exposed, aim, mask], axis=2)
    assert table.shape == (height, width, 10) and abs(table).max() <= 1.0 + 1e-9
    data = np.rint(table * 32767).astype("<i2")
    # Exercise the client calculation against the full 55-channel pipeline.
    checked, _ = evaluate(scene, w, {"fit": fit})
    scaled = data.astype(float) / 32767
    v = (
        scaled[:, :, 0]
        + scaled[:, :, 1]
        + scaled[:, :, 6]
        + scene.ambient * scaled[:, :, 7]
        - scaled[:, :, 8]
    )
    rms = np.sqrt(np.mean(v[mask] ** 2))
    assert abs(rms - checked["fit"]["error"]) < 0.00005
    return data


def design(folder):
    d = json.loads((SITE / "bubble.json").read_text())
    fit = np.array(d["levels"])
    out = ROOT / "web/public/optics/bubble.bin"
    with out.open("wb") as file:
        for z in range(20, 61, 5):
            for yaw in (-8.0, 0.0, 8.0):
                scene = Scene(z=z, yaw=yaw, tilt=d["tilt"])
                slice_map(weights(folder, scene, 64), scene, fit).tofile(file)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("folder", type=Path)
    design(**vars(parser.parse_args()))
