"""Observer-dependent visible-light budgets; no claim of a visibility threshold.

All reported counts are incident at a circular aperture. The image has no
corneal, lens or neural PSF. The apparent diameter is a circular test field.
"""

import argparse
import json
from pathlib import Path

import numpy as np
from .pulse_light import Camera, detector, response
from .distribution import PUBLIC
from .feedback_report import csvfile
from .pulse_report import write

AREA = np.pi * 3.5**2
ANGLES = [20, 35, 50, 70, 90]
DISTS = [150, 300, 600, 1000]
CASES = [
    "pulse-one0",
    "pulse-one1",
    "pulse-one2",
    "pulse-lifted",
    "pulse-original",
    "pair-pair-0",
    "pair-pair-1",
    "pair-pair-2",
    "pair-thin14-0",
    "pair-thin14-1",
    "pair-thin14-2",
]


def offsets(radius):
    # Integrate the area of a disk using one point at the centre and
    # six points on a circle. Constant, r² and r⁴ moments are exact.
    if radius == 0:
        yield 1.0, (0.0, 0.0)
        return
    yield 0.25, (0.0, 0.0)
    for i in range(6):
        angle = np.pi * i / 3
        yield (
            0.125,
            tuple(radius * np.sqrt(2 / 3) * np.array([np.cos(angle), np.sin(angle)])),
        )


def look(
    cam, key, elevation, azimuth, distance, window, pixel=0.08, aperture=0.0, save=False
):
    data = None
    for weight, d in offsets(aperture):
        frame = cam.render(elevation, azimuth, distance, pixel, offset=d, glass=window)
        if data is None:
            data = frame * weight
        else:
            data += frame * weight
    before, mirror, missing = data[:, :, :18].sum((0, 1)).reshape(3, 6) * AREA
    image = (data[:, :, :6] + data[:, :, 6:12]) * AREA
    point = cam.point_test(elevation, azimuth, distance) * AREA
    peak, coords = [], []
    for i in range(3):
        p, x = detector(image[:, :, i], pixel, distance)
        peak.append(p)
        coords.append(x[::-1])
    total = before + mirror
    assert np.allclose(total, image.sum((0, 1)))
    assert np.all(total >= -1.0e-12)

    def abscissa(c):
        return (c + 0.5) * pixel

    row = dict(
        name=key,
        angle=elevation,
        azimuth=azimuth,
        distance=distance,
        glass=int(window),
        pitch=pixel,
        aperture=aperture,
        photons=total[0],
        rod=total[1],
        cone=total[2],
        point=point[0],
        direct=before[0],
        mirror=mirror[0],
        blocked=missing[0],
        dark_reflected=mirror[1],
        peak=peak[0],
        best_rod=peak[1],
        best_cone=peak[2],
        area_ratio=(before[0] + missing[0]) / point[0],
        u=abscissa(coords[1][0]) - 22,
        v=20 - abscissa(coords[1][1]),
    )
    if not save:
        return row
    # Aggregate all 0.08 mm pixels in the central 32 × 22.4 mm field.
    # Show 0.16 mm pixels, with 1/4 power quantization for the faint wings.
    assert pixel == 0.08 and image.shape[:2] == (500, 550)
    sample = image[110:390, 75:475, 1].reshape(140, 2, 200, 2).sum((1, 3))
    scale = float(sample.max())
    if scale == 0.0:
        return row, np.zeros(sample.shape, "u1"), dict(scale=0, error=0, part=0)
    code = np.rint(255.0 * (sample / scale) ** 0.25).astype("u1")
    rel = abs((code.astype(float) / 255.0) ** 4 * scale - sample).sum() / sample.sum()
    return (
        row,
        code,
        dict(scale=scale, error=rel, part=sample.sum() / max(total[1], 1e-60)),
    )


def line_outputs(folder, cam, key):
    table = []
    vectors = []
    base = json.loads((Path("web/app/planar/spectrum.json")).read_text())
    for model, kw in [
        ("reference", {}),
        ("no_mix", dict(multiplier=0)),
        ("low", dict(scale=-1)),
        ("high", dict(scale=1)),
    ]:
        s = response(folder.parent / "inputs", cam.config["p"], **kw)
        val = s.exposure(cam.alpha)
        count = val.pop("lines")
        table.append(
            dict(
                name=key,
                model=model,
                pressure=cam.config["p"],
                total=val["photons"],
                pJ=val["J"] * 1.0e12,
                nlms=val["photopic"] * 1.0e9,
                scotopic_nlms=val["scotopic"] * 1.0e9,
                rod510=val["rod510"],
                cone550=val["cone550"],
                red=val["red"] / val["photons"],
            )
        )
        for n, num in enumerate(count):
            line = base["lines"][n]
            vectors.append(
                dict(
                    name=key,
                    model=model,
                    line=n,
                    nm=s.wavelengths[n],
                    state=10 - line["level"],
                    photons=num,
                    pJ=num * s.energy[n] * 1.602176634e-7,
                    v=s.V[n],
                    dark=s.dark[n],
                )
            )
    return table, vectors


def summarize(folder):
    samples = []
    optical = []
    lines = []
    probes = []
    screens = []
    matrix = None
    means = None
    for key in CASES:
        with np.load(folder / f"{key}.npz") as f:
            cam = Camera(folder, f)
        quality, branches = line_outputs(folder, cam, key)
        optical.extend(quality)
        lines.extend(branches)
        print(key, round(quality[0]["pJ"], 5), flush=True)
        reference = key == CASES[0]
        if reference:
            matrix, means = cam.s.rates, cam.s.lifetime
        if not reference:
            for a, b in [(90, -90), (20, 0), (20, 180), (50, -90), (35, 180)]:
                for window in (False, True):
                    samples.append(look(cam, key, a, b, 300, window))
            continue
        for dist in DISTS:
            for a in ANGLES:
                for b in [0, 90, 180, -90] if a < 90 else [-90]:
                    for window in (False, True):
                        r, code, meta = look(cam, key, a, b, dist, window, save=True)
                        samples.append(r)
                        screens.append((code, meta))
            print(dist, len(samples), flush=True)
        for a, b in [(90, -90), (50, -90), (20, 0), (20, 180)]:
            for window in (False, True):
                for pitch, radius in [
                    (0.16, 0.0),
                    (0.08, 0.0),
                    (0.04, 0.0),
                    (0.08, 3.5),
                ]:
                    probes.append(look(cam, key, a, b, 300, window, pitch, radius))
    with (PUBLIC.parent / "optics/photons.bin").open("wb") as f:
        for code, meta in screens:
            f.write(code.tobytes())
    csvfile("flash", samples)
    csvfile("flash-control", probes)
    csvfile("flash-lines", lines)
    csvfile("flash-light", optical)
    powers = [t for t in lines if t["name"] == CASES[0]]
    write(
        "flash",
        dict(
            table=samples,
            images=[m for _, m in screens],
            powers=powers,
            models=optical,
            probes=probes,
            matrix=matrix,
            lifetime=means,
        ),
    )
    print(
        len(samples),
        max(abs(1.0 - s["area_ratio"]) for s in samples if not s["glass"]),
        max(t["error"] for _, t in screens),
        flush=True,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    summarize(parser.parse_args().folder)
