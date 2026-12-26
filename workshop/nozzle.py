"""Audit visible background bands in Chao & Yi (2021), figure 5.

https://doi.org/10.32604/fdmp.2021.015478, CC BY 4.0. Originals are unmodified.
This is an image-space contrast test. It cannot establish a physical break
in the liquid or convert the published montage to millimetres.
"""

from hashlib import sha256
import numpy as np
from PIL import Image
from . import PHOTO, save
from .swirlcheck import sheet


EXPECTED = {
    3: "e42803c2d38a4daa64711189d1b1096cfd4934bc8d13c2199aafa06a7066cc78",
    5: "634a0ec3199a1c4623c4b1b524758fef172195b678123dfcd8aea158c1697b39",
}
# One approximate needle centre per panel, in the full-size PNG.
PANELS = [(1, 87), (2, 315), (3, 538), (4, 761), (5, 984), (6, 1194), (7, 1397), (8, 1607), (10, 1819)]
LEVELS = [24, 32, 40, 50]
START, STOP = 390, 505


def contrasts(image, x):
    # 31 search pixels, 3 unused on each side, then 10 reference pixels.
    scan = image[START:STOP, x - 28 : x + 29].astype(float)
    background = np.median(np.concatenate([scan[:, :10], scan[:, -10:]], axis=1), axis=1)
    score = np.abs(scan[:, 13:-13] - background[:, None]).max(2)
    return np.sort(score, axis=1)[:, -2]


def band(values, threshold):
    indices = np.flatnonzero(values >= threshold)
    if len(indices) < 2:
        raise ValueError("need two endpoints")
    delta = np.diff(indices) - 1
    j = np.argmax(delta)
    length = int(delta[j])
    return (length, int(START + indices[j] + 1)) if length else (0, None)


def publish():
    for j, expected in EXPECTED.items():
        raw = PHOTO / f"chao-{j}.png"
        if sha256(raw.read_bytes()).hexdigest() != expected:
            raise ValueError("check credit, scale and panel registration")
    with Image.open(PHOTO / "chao-5.png") as img:
        w, h = img.size
        f = np.array(img.convert("RGB"))
    frames = []
    data = []
    for ms, x in PANELS:
        score = contrasts(f, x)
        rows = []
        for level in LEVELS:
            count, first = band(score, level)
            near = [band(contrasts(f, x + i), level)[0] for i in range(-3, 4)]
            rows.append(dict(count=count, first=first, lo=min(near), hi=max(near)))
            data.append([ms, x, level, count, first, min(near), max(near)])
        frames.append(dict(ms=ms, x=x, score=score.tolist(), rows=rows))
        print(ms, [r["count"] for r in rows], [(r["lo"], r["hi"]) for r in rows[:3]])
    sheet(
        "nozzle", "time_ms x_center_px contrast longest_run_rows first_y_px min_shift3 max_shift3", data
    )
    save("nozzle", dict(levels=LEVELS, top=START, bottom=STOP, width=w, height=h, frames=frames))


if __name__ == "__main__":
    publish()
