"""A known air-film test for the image reader. No real camera observations.

The detector plane is sampled uniformly at a chosen object-side pitch.
Only transverse foreshortening for parallel illumination is applied.
The constructed subpixel gap is NOT a model of capillary deformation.
"""

from pathlib import Path
import json
import numpy as np
from scipy.ndimage import gaussian_filter

if __package__:
    from .porro import signal
    from .optical_bounds import limits
else:
    from porro import signal
    from optical_bounds import limits

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / "web/public/lab"
DATA = ROOT / "web/app/gallium"


def generate():
    p = json.loads((DATA / "porro.json").read_text())
    angle = np.array([56.0, 146.0])
    levels, baseline = signal(p["gaps"], 72.0, angle, nodes=9)
    both = levels / baseline
    planes = json.loads((DATA / "bounds.json").read_text())["planes"]
    beam = json.loads((DATA / "beam.json").read_text())
    h, w = 60, 360
    scale = beam["maxshift"] / 3
    pitch = 12 / w
    sub = 6
    x, y = np.ogrid[: h * sub, : w * sub]
    u = ((x + 0.5) / sub - h / 2) * pitch / scale
    v = ((y + 0.5) / sub - w / 2) * pitch
    # The moving silhouette, two different lifted regions and a detached dot.
    footprint = ((u / 2.5) ** 2 + ((v - 0.8) / 2.75) ** 2) < 1
    hole = np.exp(-((u - 0.53) ** 2 / 0.18 + (v + 0.21) ** 2 / 0.49))
    small = np.exp(-((u + 0.72) ** 2 / 0.1 + (v - 1.53) ** 2 / 0.17))
    gap = np.where(
        footprint, 1.4 + 2 * np.cos(2 * u + v) ** 2 + hole * 90 + small * 27, 1000.0
    )
    spot = ((u + 0.35) ** 2 + (v + 3.36) ** 2) < 0.27**2
    gap = np.where(spot, 4.0, gap)

    def model(ratio):
        ideal = np.interp(gap, p["gaps"], ratio)
        averaged = ideal.reshape(h, sub, w, sub).mean((1, 3))
        return gaussian_filter(averaged, sigma=(0.74, 1.1), mode="reflect")

    blurred, cross = [model(line) for line in both.T]
    rng = np.random.default_rng(35020)
    rows, cols = np.indices(blurred.shape)
    dark = 281 + 16 * np.cos(rows * 0.02 + cols * 0.1)
    flat = 27200 * (0.83 + 0.14 * np.cos(cols * 0.04) + 0.03 * np.cos(rows * 0.1))
    captures = {}
    other = flat * baseline[1] / baseline[0]
    for name, arr in [
        ("dark", dark),
        ("empty", dark + flat),
        ("scene", dark + flat * blurred),
        ("cross-ref", dark + other),
        ("cross", dark + other * cross),
    ]:
        v = np.round(arr + rng.uniform(-30, 30, arr.shape))
        assert v.min() > 0 and v.max() < 65535
        captures[name] = v
        (LAB / f"metal-{name}.pgm").write_bytes(
            f"P5\n# linear synthetic {name}\n{w} {h}\n65535\n".encode()
            + v.astype(">u2").tobytes()
        )
    observed = (captures["scene"] - captures["dark"]) / (
        captures["empty"] - captures["dark"]
    )
    second = (captures["cross"] - captures["dark"]) / (
        captures["cross-ref"] - captures["dark"]
    )
    error = float(max(np.max(abs(observed - blurred)), np.max(abs(second - cross))))
    tol = 0.02
    assert error < tol
    first = [r for r in planes if r["y"] == 0 and r["z"] == 0]
    total = (captures["scene"] + captures["cross"] - 2 * captures["dark"]) / (
        captures["empty"] + captures["cross-ref"] - 2 * captures["dark"]
    )
    single_a, single_b, bad = limits(observed, second, total, first, tol)
    lower, upper, bad2 = limits(observed, second, total, planes, tol)
    assert not bad.any() and not bad2.any()
    area = h * w * pitch**2 / scale

    def measure(mask):
        return float(np.mean(mask) * area)

    data = dict(
        h=h,
        w=w,
        scale=scale,
        pitch=pitch,
        area=area,
        err=error,
        tol=tol,
        lower=measure(lower),
        upper=measure(upper),
        oneLow=measure(single_a),
        oneHigh=measure(single_b),
        true5=measure(gap <= 5.0),
        true25=measure(gap < 25.0),
        silhouette=measure(footprint),
        spot=measure(spot),
    )
    assert data["lower"] <= data["true25"] and data["upper"] >= data["true5"]
    (DATA / "footprint.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(data)


if __name__ == "__main__":
    generate()
