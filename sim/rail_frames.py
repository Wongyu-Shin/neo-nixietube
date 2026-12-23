"""Compare the two colour transitions in the PNG frames and the published MP4.
Values in the display encoding describe this recording, not photometry.
"""

import argparse
from pathlib import Path
from subprocess import Popen, PIPE
import numpy as np
from PIL import Image
from .rail_cases import LAB, table, save

WIDTH = 1346
HEIGHT = 756
RECT = ((520, 196, 865, 290), (490, 192, 879, 303), (550, 198, 830, 276))
THRESHOLD = (3, 8, 14, 20)
AXIS = np.linspace(-30.0, 30.0, 121)


def images(source):
    if source.is_dir():
        for i in range(len(AXIS)):
            with Image.open(source / f"{i:03d}.png") as f:
                rgb = np.asarray(f.convert("RGB"))
                if rgb.shape != (HEIGHT, WIDTH, 3):
                    raise ValueError(rgb.shape)
                yield rgb
        return
    with Popen(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            str(source),
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "pipe:1",
        ],
        stdout=PIPE,
    ) as proc:
        for i in range(len(AXIS)):
            b = proc.stdout.read(HEIGHT * WIDTH * 3)
            if len(b) != HEIGHT * WIDTH * 3:
                raise ValueError(f"bad frame {i}")
            yield np.frombuffer(b, np.uint8).reshape(HEIGHT, WIDTH, 3)
        if proc.stdout.read() or proc.wait():
            raise ValueError("additional frames or decode failure")


def scores(rgb, rect):
    a, b, c, d = rect
    r, g, blue = rgb[b:d, a:c].astype(np.int16).transpose(2, 0, 1)
    h = np.stack(
        [x - np.maximum(y, z) for x, y, z in ((blue, r, g), (r, g, blue), (g, r, blue))]
    )
    return np.stack([np.maximum(0, h - v).sum(axis=(1, 2)) for v in THRESHOLD])


def cross(q):
    xs = []
    for j, x in enumerate((-15.0, 15.0)):
        h = q[:, j + 1] - q[:, j]
        i = np.flatnonzero((h[:-1] <= 0) & (h[1:] > 0) & (abs(AXIS[:-1] - x) < 10))
        if len(i) != 1:
            raise ArithmeticError((j, i))
        k = i[0]
        xs.append(AXIS[k] - 0.5 * h[k] / (h[k + 1] - h[k]))
    return xs


def levels(count):
    ref = np.array(
        [count[abs(AXIS - x) <= 2.5].mean(axis=0) for x in (-27.0, 0.0, 27.0)]
    )
    q = np.linalg.solve(ref.T, count.T).T
    q = np.maximum(q, 0.0)
    total = q.sum(axis=1, keepdims=True)
    if np.any(total <= 0):
        raise ArithmeticError("no illuminated pixels")
    return ref, q / total


def scan(src, name):
    cube = np.array([[scores(rgb, r) for r in RECT] for rgb in images(src)])
    result = []
    rows = []
    full = []
    for i, box in enumerate(RECT):
        for j, t in enumerate(THRESHOLD):
            count = cube[:, i, j]
            ref, q = levels(count)
            old = cross(count)
            after = cross(q)
            stat = dict(
                kind=name,
                window=i,
                threshold=t,
                rawLeft=old[0],
                rawRight=old[1],
                left=after[0],
                right=after[1],
                condition=np.linalg.cond(ref),
            )
            result.append(stat)
            full.append(dict(**stat, ref=ref.tolist(), data=np.c_[count, q].tolist()))
            for x, z, v in zip(AXIS, count, q):
                rows.append(
                    dict(
                        kind=name,
                        window=i,
                        threshold=t,
                        x=x,
                        B=z[0],
                        R=z[1],
                        G=z[2],
                        blue=v[0],
                        warm=v[1],
                        green=v[2],
                    )
                )
    return result, rows, full


def make(folder=None):
    ref, rows, full = scan(LAB.parent / "optics/rail-flow.mp4", "mp4")
    if folder:
        p, v, _ = scan(folder / "rail-stroke", "png")
        ref += p
        rows += v
    table("frame-check", ref)
    table("frame", rows)
    save("frame", dict(areas=RECT, keys=ref, series=full))
    print(ref[1], len(ref), len(rows))


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("folder", nargs="?", type=Path)
    make(args.parse_args().folder)
