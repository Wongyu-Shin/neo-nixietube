"""Does each preselected spot on the rotating opaque back remain visible?"""

from dataclasses import replace
import numpy as np
from .bowl_aperture import Mirrors, R, copies, reflect, steer
from .bowl_chord import hit, steady
from .bowl_report import APP, save, table
from .bowl_aperture import disk
from scipy.ndimage import minimum_filter
from scipy.signal import fftconvolve
from scipy.stats import qmc
import json


def spin(points, theta):
    a = np.radians(theta)
    c = np.cos(a)
    s = np.sin(a)
    return points @ np.array([[c, -s], [s, c]])


def trace(m, points, theta):
    view = replace(m, dist=m.dist + 2.6, cover=m.cover + 0.7)
    target = spin(points, theta) + [0, m.apex]
    center = spin(np.array([0.0, m.shift]), theta) + [0, m.apex]
    arc = target @ copies()
    dirs = steer(view, arc.reshape(-1, 2))
    p, d, valid, hops = reflect(m, dirs)
    for y in (5.18, 4.16):
        x, z = (p + (m.gap - y) * d).T
        valid &= ~(
            (z >= 2.54)
            & (z <= 25.86)
            & (abs(x) <= 5.55)
            & ((abs(x) >= 3.39) | (z >= 8.8))
        )
    glass = d / np.sqrt(m.index**2 + (m.index**2 - 1) * np.sum(d * d, axis=1))[:, None]
    front = p + (m.gap - m.front - m.cover) * d + m.cover * glass
    q = front + m.front * d
    far = q + 1.4 * d
    screen = far + 0.5 * d + 0.7 * glass
    close = front - 0.7 * glass - 0.5 * d
    pupil = p + (m.gap - 3.3) * d
    for pos, bore, offset in (
        (front, R, center),
        (far, R, center),
        (screen, 3.91, center),
        (close, 3.91, center),
        (pupil, 9.5, [0, m.apex]),
    ):
        valid &= np.linalg.norm(pos - offset, axis=1) < bore
    valid &= np.linalg.norm(screen - np.tile(target, (6, 1)), axis=1) < 1.0e-7
    return q, front, center, valid


def score(trace_output, shape, beta, offset=0.0, align=-5.726031395):
    q, front, center, valid = trace_output
    shift = (q - front) * (offset / 1.4)
    yes = hit(q + shift, front + shift, center, shape, align + beta, check_face=False)
    # The shifted entry in hit() is a point on the SAME straight line,
    # not a second wall. Clip only the actual entry and exit above.
    return np.where(valid, yes.astype(int), -1).reshape(6, -1)


GRID = 0.025
DESIGN = [
    (0.8, 11, 235, 30, 0.0, 15.323),
    (-0.7, 9.5, 230, 29, 0.5, 12.3),
    (2.3, 12.5, 240, 31, -0.5, 16.6),
    (-0.7, 12.5, 240, 31, 0.5, 12.3),
    (2.3, 9.5, 230, 29, 0.5, 12.3),
]


def plan():
    m = Mirrors()
    shape, _ = steady()
    x = np.arange(-0.6, 2.551, GRID)
    z = np.arange(3, 5.051, GRID)
    X, Z = np.meshgrid(x, z)
    targets = np.c_[X.ravel(), Z.ravel()]
    forms = spin(targets - [0, m.apex], -30)
    samples = []
    strict = np.ones((2, len(targets)), bool)
    for side, h, d, angle, bmin, bmax in DESIGN:
        t = trace(replace(m, side=side, eye=h, dist=d), forms, angle)
        raw = [score(t, shape, f) for f in (bmin, bmax)]
        a, b = [(q == 0).mean(0).reshape(X.shape) for q in raw]
        samples.append(a - b)
        strict[0] &= ((raw[0] == 0) & (raw[1] == 1)).all(0)
        strict[1] &= ((raw[0] == 1) & (raw[1] == 0)).all(0)
    from scipy.ndimage import distance_transform_edt

    strict_d = [distance_transform_edt(q.reshape(X.shape)).max() * GRID for q in strict]
    v = np.array(samples)

    def test(field, rx, rz, theta=0):
        radius = max(rx, rz)
        axis = np.arange(-round(radius / GRID), round(radius / GRID) + 1) * GRID
        xx, zz = np.meshgrid(axis, axis)
        ss, cs = np.sin(np.radians(theta)), np.cos(np.radians(theta))
        kernel = (
            ((xx * cs + zz * ss) / rx) ** 2 + ((zz * cs - xx * ss) / rz) ** 2 <= 1
        ).astype(float)
        kernel /= kernel.sum()
        g = fftconvolve(field, kernel[None], mode="same", axes=(-2, -1))
        # Registration uncertainty of two cells in x and z.
        floor = minimum_filter(np.min(g, axis=0), 5)
        j = np.argmax(np.round(floor, 7))
        q = np.asarray([X.ravel()[j], Z.ravel()[j]])
        best = floor.ravel()[j]
        return dict(contrast=best, x=q[0], z=q[1], rx=rx, rz=rz, angle=theta)

    trials = []
    for color, c in enumerate([1, -1]):
        for a in [
            (0.15, 0.15),
            (0.2, 0.2),
            (0.25, 0.25),
            (0.3, 0.3),
            (0.15, 0.45),
            (0.18, 0.6),
            (0.2, 0.7),
            (0.24, 0.8),
        ]:
            out = (
                [test(v * c, *a, theta) for theta in range(-55, 56, 5)]
                if a[1] != a[0]
                else [test(v * c, *a)]
            )
            trials.append(dict(side=color, **max(out, key=lambda row: row["contrast"])))
    # Largest tested mark whose *per-side* design contrast still exceeds .65
    choices = [
        max(
            (a for a in trials if a["side"] == side and a["contrast"] >= 0.65),
            key=lambda a: a["rx"] * a["rz"],
        )
        for side in range(2)
    ]
    # Equal area for the two inks.
    use = min(choices, key=lambda x: x["rx"] * x["rz"])
    result = [
        next(
            q
            for q in trials
            if q["side"] == j and q["rx"] == use["rx"] and q["rz"] == use["rz"]
        )
        for j in range(2)
    ]
    return result, trials, strict_d


def artwork(choices, points):
    return [
        spin(
            spin(points * [q["rx"], q["rz"]], -q["angle"]) + [q["x"], q["z"] - 4.3], -30
        )
        for q in choices
    ]


def metal(root):
    return json.loads((APP / (root + ".json")).read_text())


def assess(mark, knobs, shift, low, high, pair):
    dt, dx, dz, dist, theta, yaw, a, b, yo, sz, stretch = knobs
    m = replace(
        Mirrors(),
        side=0.8 + 1.5 * dx,
        eye=11 + 1.5 * dz,
        dist=235 + 5 * dist,
        trim=0.15 + 0.12 * dt,
    )
    u, w = shift
    forms = spin(mark * (1 + 0.01 * stretch), yaw) + np.array([u, w])
    data = trace(m, forms, 30 + theta)
    footprint = []
    for beta in (low + 0.5 * a, high + 2.17 * b):
        sh, alpha = pair
        pose = {**sh, "depth": sh["depth"] * (1 + 0.06 * sz)}
        raw = score(data, pose, beta, 0.15 * yo, alpha)
        raw = raw.reshape(6, 2, -1)
        ans = (raw == 0).mean(2)
        diff = ans[:, 0] - ans[:, 1]
        footprint.extend(
            [diff.mean(), diff.min(), diff.max(), *ans.mean(0), (raw < 0).mean()]
        )
    return np.array(footprint)


def simulation(choices, level=9, power=7):
    arc = metal("arc")["points"]
    forms = metal("shapes")["forms"]
    dots = disk(power)
    marks = np.vstack(artwork(choices, dots))
    draws = 2 * qmc.Sobol(14, scramble=True, seed=12683).random_base2(level) - 1
    results = []
    summary = []
    for reg in (0.0, 0.05, 0.1, 0.15, 0.20, 0.25):
        report = []
        for i, row in enumerate(draws):
            idx = min(123, 96 + int(14 * (row[11] + 1))) - 27
            pair = forms[idx], arc[idx]["deg"]
            result = assess(marks, row[:11], row[12:] * reg, 0.0, 14.48, pair)
            results.append(
                dict(
                    reg_mm=reg,
                    case=i,
                    shape=idx + 27,
                    side_mm=0.8 + 1.5 * row[1],
                    height_mm=11 + 1.5 * row[2],
                    handle=30 + row[4],
                    x_mm=row[12] * reg,
                    z_mm=row[13] * reg,
                    relax=result[0],
                    past=result[6],
                    masked=max(result[5], result[11]),
                )
            )
            report.append(result)
        z = np.array(report)
        # A negative sign on 'past' and a positive sign on 'relax' are correct.
        margin = np.minimum(z[:, 0], -z[:, 6])
        single = np.minimum(z[:, 1], -z[:, 8])
        summary.append(
            dict(
                reg=reg,
                n=len(z),
                p=[
                    float(np.quantile(margin, t))
                    for t in (0, 0.01, 0.05, 0.5, 0.95, 1.0)
                ],
                weak=int(np.sum(margin < 0.2)),
                wrong=int(np.sum(margin <= 0)),
                one=int(np.sum(single <= 0)),
                minone=single.min(),
                blocked=max(z[:, 5].max(), z[:, 11].max()),
            )
        )
    return results, summary


def main():
    choices, trials, strict = plan()
    print(choices, strict, flush=True)
    save("inks", dict(choices=choices, strict=strict, trials=trials))
    table("ink", trials)
    result, summary = simulation(choices)
    print(summary, flush=True)
    table("margin", result)
    save("tolerance", dict(summary=summary))


if __name__ == "__main__":
    main()
