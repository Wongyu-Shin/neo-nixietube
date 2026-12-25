"""External optical lever for the reflected-light version only. No light is
injected into the dark runs used for electrostatic-emission tests.
x horizontal, y toward the front, z up; distances in mm, angles in radians.
"""

from math import pi
from pathlib import Path
import json
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.stats import qmc
from .swirlcheck import sheet
from . import save
from .wire import standard

N = 1.473
R = 9.0
G = 11.0
Y0 = 23.4  # clear rear distance to the final aperture plane
TARGET = 13.0
BOTTOM = 27.0
TOP = 87.0
HALF = 5.0


def profiles(path):
    f = json.loads((Path(path) / "film.json").read_text())
    x = np.array(f["x"])
    return [
        CubicSpline(x, 21.0 + np.array(row), bc_type=((1, 0.0), "not-a-knot")) for row in f["profiles"]
    ]


def pass_fraction(ci, n1, n2):
    """Power in the transmitted branch. Fresnel average, unpolarized."""
    ct = np.sqrt(np.maximum(0.0, 1.0 - (n1 / n2) ** 2 * (1.0 - ci * ci)))
    s = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct + 1.0e-32)
    p = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct + 1.0e-32)
    return 1.0 - 0.5 * (s * s + p * p)


def axial(profile, height, angle, D=Y0, screen=TARGET):
    # Analytic Snell angles for the sagittal section; glass walls are
    # locally parallel only for rays passing through the cylinder axis.
    def offset(a):
        return (G - R) * np.cos(a) / np.sqrt(N * N - np.cos(a) ** 2)

    def trans(a):
        return pass_fraction(np.sin(a), 1.0, N) ** 2

    leave = height - (D - G) / np.tan(angle) - offset(angle)
    m = np.tan(angle)
    lo = np.full_like(leave, -R)
    hi = np.full_like(leave, R)
    good = (leave > profile(R)) & (leave - 2 * R / m < profile(R))
    for _ in range(32):
        y = (lo + hi) * 0.5
        more = leave - (R + y) / m > profile(abs(y))
        lo = np.where(more, y, lo)
        hi = np.where(more, hi, y)
    hit = profile(abs(y))
    slope = profile(abs(y), 1) * np.sign(y)
    reflected = angle - 2 * np.arctan(slope)
    edge = hit + (R - y) / np.tan(reflected)
    z = edge + offset(reflected) + (screen - G) / np.tan(reflected)
    good &= (reflected > 0) & (reflected < 1.45) & (edge > profile(R)) & (z >= BOTTOM) & (z <= TOP)
    return np.where(good, z, np.nan), y, hit, np.where(good, trans(angle) * trans(reflected), 0)


def find(path):
    shapes = profiles(path)
    height, axis = np.meshgrid(np.arange(34.0, 89.01, 0.25), np.arange(13.0, 65.0, 0.05))
    result = []
    for key in [0, 12, 18, 24, 36, 48, 72, 84, 93, 108, 132, 168]:
        z, y, h, t = axial(shapes[key], height, np.radians(axis))
        result.append(z)
    Z = np.array(result)
    span = np.ptp(Z, axis=0)
    stats = []
    for val in np.arange(35.0, 89.1, 1.0):
        idx = np.where(height == val)
        sel = span[idx]
        if not np.isfinite(sel).any():
            continue
        j = np.nanargmax(sel)
        ids = (idx[0][j], idx[1][j])
        stats.append(
            (val, axis[ids], sel[j], Z[(slice(None), *ids)].min(), Z[(slice(None), *ids)].max())
        )
    return np.array(stats), height, axis, span, Z


def dot(a, b):
    return np.einsum("ij,ij->i", a, b)


def unit(a):
    return a / np.maximum(1.0e-15, np.linalg.norm(a, axis=1))[:, None]


def surface(point, direction, rad, sense, n1, n2):
    # sense = -1 on entry, +1 on exit. The outward-pointing normal is
    # reversed at exit so that the optical normal opposes the incoming ray.
    p = point[:, :2]
    d = direction[:, :2]
    a = dot(d, d)
    b = dot(p, d)
    c = dot(p, p) - rad * rad
    disc = b * b - a * c
    t = (-b + sense * np.sqrt(np.maximum(0.0, disc))) / np.maximum(1.0e-14, a)
    q = point + t[:, None] * direction
    normal = -sense * unit(np.c_[q[:, :2], np.zeros(len(q))])
    ci = -dot(normal, direction)
    ratio = n1 / n2
    ct2 = 1.0 - ratio**2 * (1.0 - ci**2)
    ct = np.sqrt(np.maximum(0.0, ct2))
    out = ratio * direction + (ratio * ci - ct)[:, None] * normal
    good = (
        (disc > 0.0)
        & (a > 1.0e-13)
        & (ct2 > 0.0)
        & (ci > 0.0)
        & (t > 0.0)
        & (q[:, 2] > 9.0)
        & (q[:, 2] < 91.0)
    )
    return q, out, np.where(good, pass_fraction(ci, n1, n2), 0.0)


def aperture(
    height=75.0,
    angle=20.3,
    length=26.0,
    source=(1.2, 0.4),
    exit=(1.2, 0.4),
    shift=0.0,
    sx=0.0,
    power=13,
    seed=987,
):
    """Parallel rectangular source and mask perpendicular to the central
    ray. Only light crossing BOTH openings is sampled. Lambertian emitter.
    """
    a = np.deg2rad(angle)
    u = np.array([1.0, 0.0, 0.0])
    v = np.array([0.0, np.cos(a), np.sin(a)])
    z = np.array([0.0, np.sin(a), -np.cos(a)])
    samples = qmc.Sobol(6, scramble=True, seed=seed).random_base2(power)
    rng = samples[:, :4] - 0.5
    centre = np.array([sx, -Y0, height])
    led = centre - z * length + u * shift
    p = led + np.outer(rng[:, 0] * source[0], u) + np.outer(rng[:, 1] * source[1], v)
    q = centre + np.outer(rng[:, 2] * exit[0], u) + np.outer(rng[:, 3] * exit[1], v)
    k = unit(q - p)
    # Relative to the entire forward hemisphere from the emitting patch.
    weights = (k @ z) ** 2 * exit[0] * exit[1] / (pi * dot(q - p, q - p)) / len(q)
    entering = weights.sum()
    a0, d, b = surface(q, k, G, -1, 1.0, N)
    a1, d, t = surface(a0, d, R, -1, N, 1.0)
    weights *= b * t
    ok = np.nonzero(weights > 0.0)[0]
    from scipy.special import ndtri

    rough = ndtri(samples[ok, 4:])
    return dict(
        direction=k[ok],
        origin=p[ok],
        start=q[ok],
        a0=a0[ok],
        a1=a1[ok],
        d=d[ok],
        weights=weights[ok],
        spread=rough,
        entering=entering,
    )


def trace(f, emit, rough=0.5, albedo=0.80, screen=TARGET, half=HALF):
    # Find where the transmitted beam first meets the one-valued liquid.
    p = emit["a1"]
    d = emit["d"]
    near = np.zeros(len(d))
    far = -2.0 * dot(p[:, :2], d[:, :2]) / dot(d[:, :2], d[:, :2])
    good = (p[:, 2] > f(R)) & (p[:, 2] + far * d[:, 2] < f(R)) & (d[:, 2] < 0.0)
    for j in range(26):
        t = 0.5 * (near + far)
        hit = p + t[:, None] * d
        r = np.hypot(*hit[:, :2].T)
        higher = hit[:, 2] > f(np.minimum(r, R))
        near = np.where(higher, t, near)
        far = np.where(higher, far, t)
    m = f(r, 1) / np.maximum(r, 1.0e-12)
    normal = unit(np.c_[-hit[:, :2] * m[:, None], np.ones(len(d))])
    out = d - 2.0 * dot(normal, d)[:, None] * normal
    if rough:
        # Two perpendicular angular errors on the outgoing *ray*, in degrees.
        e1 = unit(np.cross(out, [1, 0, 0]))
        e2 = np.cross(e1, out)
        out = unit(out + np.deg2rad(rough) * (e1 * emit["spread"][:, 0:1] + e2 * emit["spread"][:, 1:2]))
    g0, k, T0 = surface(hit, out, R, 1, 1.0, N)
    g1, k, T1 = surface(g0, k, G, 1, N, 1.0)
    # No subterranean or twice-reflected shortcuts. Test for interception
    # by the opposite shoulder of the meniscus before the returning wall.
    for u in np.linspace(0.04, 1.0, 12):
        through = hit + (g0 - hit) * u
        good &= through[:, 2] > f(np.minimum(R, np.hypot(*through[:, :2].T)))
    last = g1 + k * ((screen - g1[:, 1]) / np.maximum(k[:, 1], 0.01))[:, None]
    good &= (
        (k[:, 1] > 0.01)
        & (g0[:, 2] > f(R))
        & (last[:, 2] >= BOTTOM)
        & (last[:, 2] <= TOP)
        & (abs(last[:, 0]) <= half)
    )
    weights = np.where(good, emit["weights"] * T0 * T1 * albedo, 0.0)
    return last, weights, hit, g0, g1


def stats(beam):
    x, w = beam[0], beam[1]
    total = w.sum()
    if not total > 0:
        return [0.0, np.nan, np.nan, np.nan, np.nan, np.nan]
    sel = np.where(w > 0)[0]
    z = x[sel, 2]
    order = z.argsort()
    width = np.interp([0.1, 0.5, 0.9], np.cumsum(w[sel][order]) / total, z[order])
    return [total, np.dot(w, x[:, 2]) / total, *width, np.sqrt(np.dot(w, x[:, 0] ** 2) / total)]


def flat(emit, intercept, tilt, screen=TARGET, half=HALF):
    """Dry optical test: no tube, no liquid. Reflecting face is 20 x 16 mm."""
    d = emit["direction"]
    p = emit["start"]
    slope = np.tan(np.deg2rad(tilt))
    time = (intercept + slope * p[:, 1] - p[:, 2]) / (d[:, 2] - slope * d[:, 1])
    hit = p + time[:, None] * d
    n = np.array([0.0, -slope, 1.0]) / np.hypot(1.0, slope)
    out = d - 2.0 * np.outer(d @ n, n)
    wall = hit + ((screen - hit[:, 1]) / out[:, 1])[:, None] * out
    valid = (
        (abs(wall[:, 0]) <= half)
        & (wall[:, 2] > BOTTOM)
        & (wall[:, 2] < TOP)
        & (abs(hit[:, 1]) <= 10 * np.cos(np.deg2rad(tilt)))
        & (abs(hit[:, 0]) < 8.0)
    )
    z = emit["start"] - emit["origin"]
    ux = unit(z)
    cos = ux @ np.array([0.0, np.sin(np.deg2rad(20.3)), -np.cos(np.deg2rad(20.3))])
    weights = cos**2 * 0.48 / (pi * dot(z, z)) / len(z)
    return wall, weights * valid, hit


def picture(point, w):
    # Illuminance (lux) for 1 lm from the clipped emitting area. Screen
    # transfer is defined separately. +x to the right, z measured from base.
    from scipy.ndimage import gaussian_filter

    lum, _, _ = np.histogram2d(
        point[:, 2], point[:, 0], bins=(600, 100), range=((BOTTOM, TOP), (-HALF, HALF)), weights=w
    )
    assert abs(lum.sum() - w.sum()) < 1.0e-10
    return gaussian_filter(lum, 4.0, mode="constant") * 1.0e8


def diagram(f, light):
    beam = trace(f, light, rough=0.0)
    out, _, hit, g0, g1 = beam
    i = 0
    line = np.vstack(
        [
            light["origin"][i],
            light["start"][i],
            light["a0"][i],
            light["a1"][i],
            hit[i],
            g0[i],
            g1[i],
            out[i],
        ]
    )
    return line[:, 1:]


def sweep(path):
    profiles_ = profiles(path)
    s = aperture(power=3, source=(1.0e-6, 1.0e-6), exit=(1.0e-6, 1.0e-6))
    records = []
    checks = []
    for frame in [0, 24, 72]:
        par = profiles_[frame]
        z, y, v, t = axial(par, 75.0, np.radians(20.3))
        traced = trace(par, s, rough=0.0)
        assert np.max(abs(z - traced[0][:, 2])) < 0.0001
        assert np.max(abs(y - traced[2][:, 1])) < 0.0001
        assert abs(sum(traced[1]) / s["entering"] / 0.8 - t) < 1.0e-6
        for power in [10, 12, 14, 16, 18]:
            p = aperture(power=power)
            checks.append([frame, 2**power, *stats(trace(par, p))])
    sheet(
        "optics-resolution", "frame rays fraction centroid_mm p10_mm median_mm p90_mm x_rms_mm", checks
    )
    for key, x in [
        ("width_mm", [0.2, 0.4, 0.6, 0.8, 1.0]),
        ("tilt_deg", [-1.0, -0.5, -0.25, 0.0, 0.25, 0.5, 1.0]),
        ("scatter_deg", [0.0, 0.5, 1.0, 2.0, 4.0]),
        ("lateral_mm", [0.0, 0.5, 1.0, 2.0, 3.0]),
        ("height_mm", [-2.0, -1.0, 0.0, 1.0, 2.0]),
        ("offset_mm", [-0.5, -0.25, 0.0, 0.25, 0.5]),
    ]:
        for v in x:
            delta = 0.4 if key != "width_mm" else v
            p = aperture(
                75.0 + v * (key == "height_mm"),
                20.3 + v * (key == "tilt_deg"),
                source=(1.2, delta),
                exit=(1.2, delta),
                power=14,
                sx=v * (key == "lateral_mm"),
                shift=v * (key == "offset_mm"),
            )
            rough = v if key == "scatter_deg" else 0.5
            a = [stats(trace(profiles_[j], p, rough)) for j in [0, 24, 72]]
            records.append([key, v, p["entering"], *[n for u in a for n in u]])
    columns = " ".join(
        str(k) + "_" + n
        for k in (0, 24, 72)
        for n in "fraction centroid_mm p10_mm median_mm p90_mm x_rms".split()
    )
    sheet("optics-bounds", "test value after_mask " + columns, records)
    led = aperture(power=16)
    print("alignment", len(led["weights"]), flush=True)
    calibrate = []
    for slope, mid in [(2.54, 21.65), (-12.07, 18.74)]:
        img = flat(led, mid, slope)
        probe = flat(s, mid, slope)
        calibrate.append([slope, mid, probe[0][0, 2], *stats(img)])
    sheet(
        "optics-air",
        "tilt_deg z_mm central_ray_mm fraction_ideal centroid_mm p10_mm median_mm p90_mm x_rms_mm",
        calibrate,
    )
    print("dry", calibrate, flush=True)
    return records, calibrate


def bench(path):
    """Prepare two screen maps, an equivalent dark field and test images."""
    from PIL import Image
    from . import PHOTO

    sample = aperture(power=18)
    central = aperture(power=1, source=(1.0e-6, 1.0e-6), exit=(1.0e-6, 1.0e-6))
    records = []
    maps = []
    for i, (tilt, z) in enumerate([(2.54, 21.65), (-12.07, 18.74)]):
        point, w, _ = flat(sample, z, tilt)
        screen = picture(point, w * 0.8)
        assert screen.max() < 100.0
        values = np.rint(np.sqrt(screen[::-1] * 0.01) * 65535).astype(np.uint16)
        Image.fromarray(values).save(path / f"dry-{i}.png")
        image, _, hit = flat(central, z, tilt)
        ray = np.vstack([central["origin"][0], central["start"][0], hit[0], image[0]])
        records.append(dict(tilt=tilt, z=z, ray=ray[:, 1:]))
        maps.append(screen[::-1])
    save("dry", standard(records))
    thumb = np.hstack([q.reshape(120, 5, 20, 5).mean(axis=(1, 3)) for q in maps])
    Image.fromarray(np.rint(255 * np.sqrt(thumb / 16.0)).astype(np.uint8)).save(PHOTO / "dry-strip.png")
    # A flat, front-on synthetic camera. Include the paper border, two
    # illumination patterns and identical exposure. Gamma is sRGB.
    for k, q in enumerate([np.zeros_like(maps[0]), *maps]):
        field = np.full((672, 244, 3), 0.006)
        field[36:-36, 72:-72] = 0.028 + q[:, :, None] * np.array([0.054, 0.021, 0.005])
        for sign in (-1, 1):
            center = 122 + 56 * sign
            for j in range(61):
                end = center + sign * (22 if j % 10 == 0 else 12 if j % 5 == 0 else 5)
                field[35 + 10 * j : 37 + 10 * j, min(center, end) : max(center, end)] = 0.35
        rgb = np.where(field < 0.0031308, field * 12.92, 1.055 * field ** (1.0 / 2.4) - 0.055)
        Image.fromarray(np.rint(255 * rgb).astype(np.uint8)).save(PHOTO / f"read-{k}.png")


def run(path):
    from PIL import Image

    path = Path(path)
    bench(path)
    result, dry = sweep(path)
    f = profiles(path)
    p = aperture(power=18)
    ref = aperture(power=2, source=(1.0e-6, 1.0e-6), exit=(1.0e-6, 1.0e-6))
    t = []
    data = []
    spot = []
    # High-resolution scalar export used by the receiver material in Cycles.
    # Compression stores a square root so that the dimmer edges survive.
    for i, q in enumerate(f):
        b = trace(q, p)
        total, mid, low, avg, high, bx = stats(b)
        lux = picture(*b[:2])
        peak = np.max(lux)
        assert peak < 100.0
        line = diagram(q, ref)
        arr = np.rint(np.sqrt(lux[::-1] * 0.01) * 65535).astype(np.uint16)
        Image.fromarray(arr).save(path / f"light-{i}.png")
        t.append([i, i / 24, total, mid, low, avg, high, bx, peak, *line[4], line[-1, 1]])
        if i % 3 == 0:
            data.append(
                dict(t=i / 24, flux=total * 1e6, z=mid, min=low, med=avg, max=high, peak=peak, ray=line)
            )
            spot.append(lux.reshape((120, 5, 20, 5)).mean(axis=(1, 3)))
        if not i % 24:
            print(i, total, mid, peak, flush=True)
    sheet(
        "optics",
        "frame s fraction centroid_mm p10_mm median_mm p90_mm x_rms_mm peak_lux_per_lm ray_y_mm ray_z_mm ray_screen_mm",
        t,
    )
    thumb = np.sqrt(np.maximum(0, np.array(spot)[:, ::-1, :]))
    peak = thumb.max()
    strip = (thumb / peak * 255).round().astype(np.uint8)
    from . import PHOTO

    atlas = strip.reshape(6, 12, 120, 20).transpose(0, 2, 1, 3).reshape(720, 240)
    Image.fromarray(atlas).save(PHOTO / "irradiance.png")
    # Store flux in parts per million so six-place rounding preserves precision.
    simple = [
        dict(key=k, value=v, rest=a[1], spin=a[13], rest_ppm=a[0] * 1.0e6, spin_ppm=a[12] * 1.0e6)
        for k, v, p0, *a in result
        if a[0] > 0 and a[12] > 0
    ]
    save(
        "optics",
        standard(dict(time=data, check=simple, dry=dry, through=p["entering"] * 1.0e6, maximum=peak**2)),
    )
    print("ranges", np.array(t).min(axis=0), np.array(t).max(axis=0))


if __name__ == "__main__":
    import sys

    run(sys.argv[1])
