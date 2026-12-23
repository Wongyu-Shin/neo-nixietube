"""Independent pinhole check of a camera looking through three optics.

Trace rays to individual pixel centres, intersect continuous conical
frusta. This needs neither outline tessellation nor the inverse shooting
step used to compute the field scores. Compare against the direct
refraction pass from Cycles after it has been encoded as a lossless WebP.
"""

import json
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt

from .transit_run import WEB, BIN
from .loupe_grid import save
from .loupe_rays import Lens, trace, unit, flat, layers, dot, NG, NO
from .loupe_motion import profile


def intercept(x, y, dx, dy, rz):
    """(x,y) is the intercept at the front oil plane. z runs downward.
    A ray a millimetre into oil is (x+dx, y+dy). Sweep each line segment of
    the surface about the vertical axis; its z coordinate need not increase.
    """
    out = np.zeros(len(x), dtype=bool)
    r, z = rz[:-1].T
    dr, dz = np.diff(rz, axis=0).T
    flat_ray = np.abs(dy) < 1.0e-10
    # A horizontal line has fixed z. Intersect a horizontal cross section.
    if np.any(flat_ray):
        ids = np.flatnonzero(flat_ray)
        for j in ids:
            h = 6.5 - y[j] - z
            u = np.divide(h, dz, where=dz != 0, out=np.full_like(z, np.inf))
            mask = (u >= 0.0) & (u <= 1.0)
            if mask.any():
                distance = abs(x[j] + 7 * dx[j]) / np.hypot(1.0, dx[j])
                out[j] = distance <= max(r[mask] + dr[mask] * u[mask])
    ids = np.flatnonzero(~flat_ray)
    for i in range(0, len(ids), 800):
        j = ids[i : i + 800]
        a, b = dx[j, None], dy[j, None]
        q = 6.5 - y[j, None] - z
        # At segment parameter u, the oil depth is (q-u*dz)/b. Test
        # zero crossings of radius error multiplied by b² for 0 <= u <= 1.
        h = b * x[j, None] + a * q
        k = q - 7 * b
        A = (1 + a * a) * dz**2 - (b * dr) ** 2
        B = -dz * (a * h + k) - r * dr * b * b
        C = h * h + k * k - (b * r) ** 2
        end = A + 2 * B + C
        mid = (B * (A + B) < 0) & (B * B >= A * C)
        hit = (C * end <= 0) | (mid & (C * A > 0))
        out[j] = hit.any(axis=1)
    return out


def arc(hit, index, fillet):
    """Intersect a cylindrical oil-window fillet. No lateral edge is
    near the drop here. Return coordinates extrapolated to oil depth 0,
    along with the refracted ray in oil and its incidence mask.
    """
    point = hit["inner"][index]
    air = unit(flat(hit["channel"][index]))
    glass, oil, _ = layers(air)
    y = point[:, 1] - 2.0
    seen = np.abs(y) <= 4.5
    strip = np.abs(y) > 4.5 - fillet
    if np.any(strip) and fillet > 0:
        s = np.sign(y[strip])
        v = glass[strip]
        a = v[:, 1] * s
        offset = np.abs(y[strip]) - (4.5 - fillet)
        b = fillet - a * offset
        root = b * b - (1 + a * a) * offset * offset
        depth = offset**2 / np.maximum(1.0e-12, b + np.sqrt(np.maximum(0.0, root)))
        dy = (offset + depth * a) / fillet
        normal = np.stack((np.zeros_like(a), s * dy, depth / fillet - 1.0), axis=-1)
        light = unit(flat(v))
        c = -dot(light, normal)
        eta = NG / NO
        q = 1 - eta**2 * (1 - c * c)
        vec = eta * light + (eta * c - np.sqrt(np.maximum(0.0, q)))[:, None] * normal
        ok = (
            (root >= 0)
            & (depth >= 0)
            & (depth <= fillet)
            & (dy >= 0)
            & (c > 0)
            & (q > 0)
            & (vec[:, 2] > 0.05)
        )
        oil[strip] = vec[:, :2] / np.maximum(vec[:, 2:], 1.0e-10)
        point[strip] += depth[:, None] * (v - oil[strip])
        seen[strip] = ok
    return point, oil, seen


def projection(shape, ms, side, fillet=0.085):
    h, w = shape
    xeye, aim = (32.0, 8.3) if side else (0.0, 0.0)
    look = np.array([aim - xeye, 350.0, 3.0])
    right = unit(np.array([350.0, xeye - aim, 0.0]))
    up = np.cross(right, unit(look))
    u, v = np.meshgrid(
        (np.arange(w) + 0.5 - w * 0.5) * 23 / h, (h * 0.5 - 0.5 - np.arange(h)) * 23 / h
    )
    vec = look + u[..., None] * right + v[..., None] * up
    eye = np.array([xeye, 0.0])
    x = eye + 350.0 * vec[..., [0, 2]] / vec[..., 1:2]
    out = np.zeros((h, w), dtype=bool)
    rim = profile(ms)
    for start in range(0, h, 40):
        span = slice(start, start + 40)
        hit = trace(x[span], eye, 350.0, 44.0, Lens(), details=True)
        X, Y = hit["inner"].transpose(2, 0, 1)
        region = (
            hit["ok"]
            & (hit["margin"] >= 0)
            & (np.abs(X) < 9.9)
            & (np.abs(Y - 2) <= 4.6)
        )
        xy, do, seen = arc(hit, region, fillet)
        X, Y = xy.T
        dx, dy = do.T
        far = np.abs(X + 7 * dx) - np.abs(dx) * 2.3
        z = 6.5 - Y - 7 * dy
        cut = (
            seen
            & (far < 2.3)
            & (z + np.abs(dy) * 2.3 >= rim[:, 1].min())
            & (z - np.abs(dy) * 2.3 <= rim[:, 1].max())
        )
        view = np.zeros(len(seen), dtype=bool)
        view[cut] = intercept(X[cut], Y[cut], dx[cut], dy[cut], rim)
        out[span][region] = view
    return out


def compare(mask, sim):
    edge = mask & ~binary_erosion(mask)
    boundary = sim & ~binary_erosion(sim)
    distances = np.r_[
        distance_transform_edt(~edge)[boundary], distance_transform_edt(~boundary)[edge]
    ]
    ov = (sim & mask).sum() / (sim | mask).sum()
    dx, dy = (np.argwhere(mask).mean(axis=0) - np.argwhere(sim).mean(axis=0))[::-1]
    return dict(
        observed=int(mask.sum()),
        solved=int(sim.sum()),
        overlap=float(ov),
        dx=float(dx),
        dy=float(dy),
        rms=float(np.sqrt(np.mean(distances**2))),
        p99=float(np.quantile(distances, 0.99)),
        maximum=float(np.max(distances)),
    )


def envelope(shape):
    # Extreme occupied pixels per column for the zoomed comparison.
    # The overlap metrics retain the full masks, including any interior gaps.
    xs = np.flatnonzero(shape.any(axis=0))
    upper = np.argmax(shape[:, xs], axis=0)
    lower = shape.shape[0] - 1 - np.argmax(shape[::-1, xs], axis=0)
    return np.c_[np.r_[xs, xs[::-1]], np.r_[upper, lower[::-1]]].tolist()


def main():
    report = []
    outlines = []
    for label, side in [("mask", False), ("sideeye", True)]:
        for ms in (0, 1430, 5800):
            field = np.array(Image.open(BIN / f"loupe-{label}-{ms}.webp").convert("L"))
            flat_view = projection(field.shape, ms, side, 0.0)
            design = projection(field.shape, ms, side)
            # Half linear intensity, transferred to standard sRGB ≈ 188.
            for threshold in (156, 188, 213):
                a = compare(field >= threshold, flat_view)
                row = dict(
                    label=label,
                    ms=ms,
                    threshold=threshold,
                    flat=a["overlap"],
                    flatRms=a["rms"],
                    flatMax=a["maximum"],
                    **compare(field >= threshold, design),
                )
                report.append(row)
                if threshold == 188:
                    print(row, flush=True)
                    outlines.append(
                        dict(
                            actual=envelope(field >= threshold),
                            sharp=envelope(flat_view),
                            round=envelope(design),
                        )
                    )
    save("mask", report)
    focus = [r for r in report if r["threshold"] == 188]
    for r, v in zip(focus, outlines):
        r.update(v)
    (WEB / "loupe-mask.json").write_text(
        json.dumps(focus, separators=(",", ":"), allow_nan=False) + "\n"
    )
    if min(r["overlap"] for r in focus) < 0.98:
        raise ArithmeticError("check edge paths and clipping")


if __name__ == "__main__":
    main()
