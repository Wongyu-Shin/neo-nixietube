"""Test optical alignment tolerances in separate, explicitly defined metrics.
First screen single rays; independently sample new times and finite apertures.
"""

from itertools import product
from pathlib import Path
import numpy as np
from scipy.ndimage import minimum_filter
from .ribbon import profiles, find, aperture, axial, trace, stats, flat
from .swirlcheck import sheet
from . import save
from .wire import standard


def explore(path):
    # Each point must keep the central ray on the 60 mm target at 12 times.
    _, height, angle, span, _ = find(path)
    valid = np.isfinite(span)
    clean = np.nan_to_num(span, nan=0.0)
    # ±0.5 deg in steps of .05, ±1 mm in steps of .25, all combinations.
    robust = minimum_filter(clean, size=(21, 9), mode="constant", cval=0.0)

    def pick(index):
        return tuple(round(float(v.flat[index]), 2) for v in (height, angle))

    designs = [(75.0, 20.30), pick(robust.argmax()), pick(clean.argmax())]
    assert designs[1] == (73.5, 20.8)
    print(designs, int(valid.sum()), int((robust > 0).sum()), flush=True)
    summary = []
    for j in range(height.shape[1]):
        a = clean[:, j].argmax()
        b = robust[:, j].argmax()
        summary.append(
            [
                height[0, j],
                valid[:, j].sum(),
                angle[a, j] if clean[a, j] else "",
                clean[a, j],
                angle[b, j] if robust[b, j] else "",
                robust[b, j],
            ]
        )
    sheet(
        "optics-search",
        "exit_z_mm pass_count max_angle_deg max_travel_mm stable_angle_deg min_travel_mm",
        summary,
    )
    surfaces = profiles(path)
    rows = []
    results = []
    for label, (h, a) in zip(("model", "stable", "max"), designs):
        k = np.argmin(abs(angle[:, 0] - a))
        j = np.argmin(abs(height[0] - h))
        # Independently check the full 216-frame trajectory for each error.
        dh, da = np.meshgrid(np.arange(-4, 5) * 0.25, np.arange(-10, 11) * 0.05)
        z = np.array([axial(f, h + dh, np.deg2rad(a + da))[0] for f in surfaces])
        live = np.isfinite(z).all(axis=0)
        rng = np.where(live, np.ptp(z, axis=0), 0.0)
        # Finite source & mask, 5x5 alignment grid. Use time points
        # distributed along both accelerating and decelerating portions.
        heights = []
        for bias, delta in product(np.linspace(-1.0, 1.0, 5), np.linspace(-0.5, 0.5, 5)):
            p = aperture(h + bias, a + delta, power=12)
            frames = range(0, 216, 9)
            m = np.array([stats(trace(surfaces[f], p))[:2] for f in frames])
            size = np.ptp(m[:, 1]) if (m[:, 0] > 0).all() else 0.0
            rows.append([label, h, a, bias, delta, size, m[:, 0].min() * 1.0e6, m[0, 1], m[8, 1]])
            heights.append(size)
        dry = []
        for slope, mid in [(2.54, 21.65), (-12.07, 18.74)]:
            v = aperture(h, a, source=(1.0e-6, 1.0e-6), exit=(1.0e-6, 1.0e-6), power=1)
            dry.append(flat(v, mid, slope)[0][0, 2])
        item = dict(
            label=label,
            height=h,
            angle=a,
            chord=clean[k, j],
            test=robust[k, j],
            tested=live.size,
            passCount=int(live.sum()),
            stable=rng.min(),
            travel=rng[10, 4],
            best=max(heights),
            worst=min(heights),
            base=heights[12],
            dry=dry,
        )
        results.append(item)
        print(item, flush=True)
    sheet(
        "optics-align",
        "variant exit_z_mm angle_deg height_error_mm angle_error_deg travel_mm min_ppm start_mm fast_mm",
        rows,
    )
    save(
        "align",
        standard(
            dict(
                sample=valid.size,
                onScreen=int(valid.sum()),
                clear=int((robust > 0).sum()),
                options=results,
            )
        ),
    )


if __name__ == "__main__":
    import sys

    explore(Path(sys.argv[1]))
