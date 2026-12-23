"""Measurements from the six public EGaIn peeling movies, without republishing frames.

Frame numbers are zero-based in presentation order. All lengths below
are image-plane lengths in mm, not calibrated actuator positions.
"""

from dataclasses import dataclass
from itertools import product

import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

from .peel_sources import source

# Left edge, top, dark run length in pixels, physical length in mm.
BARS = {
    1: (383, 48, 169, 1),
    2: (415, 53, 180, 1),
    3: (292, 138, 291, 1),
    4: (267, 46, 178, 1),
    5: (162, 46, 178, 1),
    6: (518, 38, 365, 5),
}
COUNTS = {1: 199, 2: 289, 3: 1583, 4: 275, 5: 237, 6: 293}
# Clip boundaries, origin of substrate (global y) and visible grip.
SIDE = {
    1: (625, 1285, 100, 1075, 962),
    2: (625, 1285, 480, 1075, 970),
    3: (410, 1550, 88, 1000, 936),
}
WINDOW = {2: (80, 260), 3: (250, 1150)}


def scale(movie):
    _, _, d, length = BARS[movie]
    return d / length


def elapsed(movie, frame):
    # AVI has duplicate count metadata. ffprobe -select_streams v:0
    # -show_frames confirms a first skipped instant in all but Movie 3.
    step = frame + int(movie != 3 and frame > 0)
    return step * {2: 20, 3: 20, 6: 3}.get(movie, 1) / 30


def stream(root, movie):
    import cv2

    cv2.setNumThreads(1)
    cap = cv2.VideoCapture(str(source(root, movie)))
    n = 0
    try:
        while True:
            ok, image = cap.read()
            if not ok:
                break
            if n == 0:
                x, y, d, _ = BARS[movie]
                bar = cv2.cvtColor(
                    image[y + 5 : y + 12, x - 12 : x + d + 12], cv2.COLOR_BGR2GRAY
                )
                if np.median(np.sum(bar < 65, axis=1)) != d or image.shape[:2] != (
                    1080,
                    1920,
                ):
                    raise ValueError(f"Check scale on Movie {movie}")
            yield n, image
            n += 1
    finally:
        cap.release()
    if n != COUNTS[movie]:
        raise ValueError(
            f"Movie {movie}: {n} decoded pictures, expected {COUNTS[movie]}"
        )


def sides(a, cut):
    # Remove isolated dark points. Restore both half-pixels by using
    # edges of the three consecutive dark pixels, upper end exclusive.
    import cv2

    q = cv2.erode((a < cut).astype("uint8"), np.ones((1, 3), np.uint8))
    lo = np.argmax(q, axis=1).astype(float) - 1
    hi = q.shape[1] - np.argmax(q[:, ::-1], axis=1).astype(float) + 1
    bad = ~q.any(1)
    lo[bad] = hi[bad] = np.nan
    return lo, hi


def tip(im, movie, level=18):
    x, _, y, _, _ = SIDE[movie]
    if movie in (1, 2):
        f = np.median(im[:, 830 - x : 1040 - x], axis=1)
        k = np.flatnonzero(np.convolve(f, np.ones(5) / 5, mode="valid") < 69)
        return int(y + k[0] + 12) if len(k) else None
    f = im[:, 924 - x : 1086 - x].astype(np.float32)
    d = np.mean(abs(f[9:] - f[:-9]), 1)
    e = np.convolve(d, np.ones(6) / 6, mode="valid")
    k = np.flatnonzero((e > level) & (np.arange(len(e)) > 19))
    return int(y + k[0] + 9) if len(k) else None


@dataclass(frozen=True)
class Shape:
    z: np.ndarray  # vertical distance from glass
    r: np.ndarray  # horizontal half width
    x: np.ndarray  # shift of the horizontal mid-point relative to its base
    top: int = 0
    plane: int = 0
    midpoint: float = 0.0
    mirror: float = 0.0


def profile(
    im, movie, cut=230, sigma=4, top_offset=8, base_offset=0, pitch=4, level=18
):
    """Locate the plane of reflection from edge symmetry, then crop above it."""
    left, right, high, _, ref = SIDE[movie]
    u = scale(movie)
    t = tip(im, movie, level)
    if t is None:
        return
    t += top_offset
    g = im[t - high :].copy()
    if movie == 3 and t < 275:  # exclude the scale and speed annotation
        g[: 275 - t, : 690 - left] = 255
        g[: 275 - t, 1270 - left :] = 255
    lo, hi = sides(g, cut)
    w = hi - lo
    index = ref - t
    d = np.arange(1, round(u * 0.09) + 1)
    candidates = index + np.arange(-8, 9)
    if index < d[-1] + 8:
        return
    mismatch = np.mean(
        abs(w[candidates[:, None] - d] - w[candidates[:, None] + d]), axis=1
    )
    if not np.isfinite(mismatch).any():
        return
    best = np.nanargmin(mismatch)
    last = int(candidates[best] + base_offset)
    if not np.isfinite(w[: last + 1]).all():
        return

    # Smooth the part on the physical side of the reflection only.
    def smooth(v):
        return gaussian_filter1d(median_filter(v[: last + 1], 5), sigma)

    a = np.r_[0, np.arange(pitch, last, pitch), last]
    r = smooth(w / 2)[::-1]
    c = smooth((hi + lo) / 2)[::-1] + left
    return Shape(a / u, r[a] / u, (c[a] - c[0]) / u, t, t + last, c[0], mismatch[best])


def frusta(p):
    """Volume, side area and footprint for a centred stack of circular frusta."""
    dz = np.diff(p.z)
    a, b = p.r[:-1], p.r[1:]
    if (dz <= 0).any() or np.min(p.r) < 0:
        raise ValueError("Expect positive heights and nonnegative radii")
    vol = np.pi / 3 * np.sum(dz * (a * a + a * b + b * b))
    side = np.pi * np.sum((a + b) * np.hypot(dz, a - b))
    return vol, side, np.pi * p.r[0] ** 2


def slopes(p, window=0.1):
    """Apparent internal angles from two finite secants. Not AFM curvature."""
    if window > p.z[-1]:
        raise ValueError("Slope window exceeds drop height")
    diff = p.r[0] - np.interp(window, p.z, p.r)
    shift = np.interp(window, p.z, p.x)
    return np.degrees(np.arctan2(window, [diff + shift, diff - shift]))


def measure(p):
    v, f, b = frusta(p)
    left, right = slopes(p) if p.z[0] == 0 else (None, None)
    return dict(
        plane=p.plane,
        top=p.top,
        mirror_px=p.mirror,
        mid_px=p.midpoint,
        gap=p.z[0],
        h=p.z[-1],
        grip=2 * p.r[-1],
        diameter=2 * p.r[0],
        neck=2 * p.r.min(),
        volume=v,
        side=f,
        base=b,
        total=f + b,
        left=left,
        right=right,
        drift=np.max(np.abs(p.x)),
        minAngle=min(left, right) if left is not None else None,
    )


def detached(im):
    """Movie 2 after release. Use the last reflection plane near y=967.

    The last visible row ends on a flat pixel segment. Close it to
    the axis one pixel lower and publish the resulting volume change.
    """
    left, right, high, _, _ = SIDE[2]
    t = tip(im, 2) + 8
    a, b = sides(im[t - high : 967 - high], 230)
    stop = int(np.flatnonzero(~np.isfinite(a))[0])
    r = gaussian_filter1d(median_filter((b[:stop] - a[:stop]) / 2, 5), 4)
    c = gaussian_filter1d(median_filter((b[:stop] + a[:stop]) / 2, 5), 4) + left
    idx = np.r_[stop - 1, np.arange(stop - 4, 0, -4), 0]
    u = scale(2)
    return Shape(
        np.r_[967 - t - stop, 967 - t - idx] / u,
        np.r_[0, r[idx]] / u,
        np.r_[0, c[idx] - c[-1]] / u,
        t,
        967,
        c[-1],
        0.0,
    )


def gap_row(im, movie, cut=230):
    """Longest run of blank rows between grip and glass."""
    x, _, y, _, z = SIDE[movie]
    roi = im[320 - y if movie == 3 else 0 : z - y + 1, 690 - x : 1270 - x]
    mask = np.any(roi < cut, axis=1)
    return int(max(np.diff(np.r_[-1, np.flatnonzero(mask), len(mask)])) - 1)


def side_series(root, movie):
    import cv2

    x, x1, y, y1, z = SIDE[movie]
    rows = []
    shots = {}
    gap = None
    final = None
    for i, image in stream(root, movie):
        im = cv2.cvtColor(image[y:y1, x:x1], cv2.COLOR_BGR2GRAY)
        if gap_row(im, movie) >= 6:
            if gap is None:
                gap = i
        elif gap is not None:
            raise ValueError(f"Movie {movie}: check apparent reattachment at frame {i}")
        if movie == 3 and i % 5 and i < 1430:
            continue
        if movie == 1 and i < 125:
            continue
        if i == COUNTS[movie] - 1:
            band = im[z - y - 4 : z - y - 1]
            lo, hi = sides(band, 230)
            final = (
                0.0
                if not np.any(np.isfinite(hi))
                else np.nanmedian(hi - lo) / scale(movie)
            )
        if movie == 3 and i > 1250 or movie == 1 and i > 167:
            continue
        p = detached(im) if movie == 2 and gap is not None else profile(im, movie)
        if p is None:
            continue
        if movie in WINDOW and i in WINDOW[movie]:
            shots[i] = im
        bright = profile(im, movie, cut=244, sigma=8) if movie == 3 else None
        rows.append(
            dict(
                movie=movie,
                i=i,
                time=elapsed(movie, i),
                **measure(p),
                p=p,
                bright=bright,
            )
        )
    if gap is None:
        raise ValueError(f"Missing final gap in Movie {movie}")
    return dict(movie=movie, rows=rows, shots=shots, firstGap=gap, lastSpan=final)


def sweep(movie, shots):
    """Paired processing choices for sensitivity, never independent samples."""
    a, b = [shots[i] for i in WINDOW[movie]]
    ranges = (
        [200, 218, 230, 240],
        [2, 5, 8],
        [3, 8, 13],
        [-6, -3, 0, 3, 6],
        [3, 8, 14],
    )
    out = []
    for cut, sigma, top, plane, pitch in product(*ranges):
        pair = [profile(v, movie, cut, sigma, top, plane, pitch) for v in (a, b)]
        if any(t is None for t in pair):
            raise ValueError("Recheck contour at a sensitivity endpoint")
        x, y = map(measure, pair)
        s = y["total"] / x["total"]
        v = y["volume"] / x["volume"]
        out.append(
            dict(
                movie=movie,
                cut=cut,
                sigma=sigma,
                offset=top,
                plane=plane,
                pitch=pitch,
                ratio_v=v,
                delta_total=y["total"] - x["total"],
                gain=y["side"] - x["side"],
                release=x["base"] - y["base"],
                raw=s,
                constant=s / v ** (2 / 3),
                grip=y["grip"] / x["grip"],
                left_start=x["left"],
                right_start=x["right"],
                left_end=y["left"],
                right_end=y["right"],
            )
        )
    return out


def motion(image, first, x, y, glass=False):
    """Normalised 2D cross-correlation with no subpixel interpolation."""
    left, right, height = (15, 15, 14) if glass else (16, 220, 50)
    dx, dy = 108, 136
    a = first[y : y + dy, x : x + dx]
    b = image[y - height : y + dy + height, x - left : x + dx + right]
    import cv2

    z = cv2.matchTemplate(b, a, cv2.TM_CCOEFF_NORMED)
    _, r, _, (u, v) = cv2.minMaxLoc(z)
    return (u - left, v - height, r)


def contact(image, y0=140, y1=992, cut=120, column_first=False):
    band = image[y0:y1, 795:1060]
    if not column_first:
        dark = band < cut
        valid = dark.any(axis=1) & ~dark[:, 0]
        if valid.sum() < 0.5 * len(valid):
            raise ValueError("Front missing on more than half the lines")
        return float(np.median(np.argmax(dark[valid], axis=1))) + 795
    g = np.median(band[::3], axis=0)
    pos = np.flatnonzero(g < cut)
    if not len(pos) or pos[0] == 0:
        return None
    return int(pos[0] + 795)


def marks(root, movie):
    import cv2

    # The film and the glass have different apparent velocities. Include
    # all patches, also the ones where contrast or shape changes spoil NCC.
    tracks = []
    tests = []
    frames = []
    for i, image in stream(root, movie):
        g = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        if i == 0:
            ref = g
        end = i == COUNTS[movie] - 1
        if i % 3 != 0 and not end:
            continue
        glass = []
        skin = []
        for x, y in product((715, 900), range(200, 801, 150)):
            u, v, r = motion(g, ref, x, y, x == 715)
            if r >= 0.85:
                (glass if x == 715 else skin).append(u)
            tracks.append(dict(movie=movie, i=i, x=x, y=y, dx=u, dy=v, ncc=r))
        if end:
            for x, y in product((880, 958, 1050), range(200, 801, 150)):
                u, v, r = motion(g, ref, x, y)
                tracks.append(dict(movie=movie, i=i, x=x, y=y, dx=u, dy=v, ncc=r))
            for y0, sz, cut in product(
                (140, 260, 380), (320, 500, 610), (70, 90, 110, 120, 130, 150, 170)
            ):
                a, b = [contact(h, y0, y0 + sz, cut) for h in (ref, g)]
                c, d = [contact(h, y0, y0 + sz, cut, True) for h in (ref, g)]
                tests.append(
                    dict(
                        movie=movie,
                        y0=y0,
                        rows=sz,
                        cut=cut,
                        initial=a,
                        final=b,
                        dx=b - a,
                        column=None if c is None or d is None else d - c,
                    )
                )
        frames.append(
            dict(
                movie=movie,
                i=i,
                t=elapsed(movie, i),
                front=contact(g),
                glass=np.median(glass) if glass else None,
                film=np.median(skin) if skin else None,
                nGlass=len(glass),
                nFilm=len(skin),
            )
        )
    return dict(movie=movie, frames=frames, tracks=tracks, tests=tests)


def lines(frame, delta=60, floor=46):
    """Track the three silver line tips against the amber PI belt."""
    f = frame[210:802, 740:1180].astype(np.int16)
    mask = (f[:, :, 2] - f[:, :, 0] < delta) & (f[:, :, 0] > floor)
    import cv2

    contours, _ = cv2.findContours(
        mask.astype("uint8"), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    ranges = []
    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        if cv2.contourArea(c) > 240 and h >= 24 and w >= 16:
            ranges.append([740 + x, 210 + y, w, h])
    return sorted(ranges)


def rolling(root):
    rows = []
    sensitivity = []
    for i, f in stream(root, 6):
        if i < 120 or i > 290:
            continue
        for d, b in (
            [(60, 46)] if i not in (120, 275) else product((40, 60, 80), (26, 46, 66))
        ):
            pts = lines(f, d, b)
            if len(pts) != 3:
                raise ValueError(f"Movie 6, {i}: check line tips")
            for k, (x, y, w, h) in enumerate(pts):
                if d == 60 and b == 46:
                    rows.append(
                        dict(
                            movie=6,
                            i=i,
                            t=elapsed(6, i),
                            lane=k + 1,
                            x=x,
                            y=y,
                            w=w,
                            h=h,
                        )
                    )
                if i in (120, 275):
                    sensitivity.append(
                        dict(i=i, delta=d, floor=b, lane=k + 1, x=x, y=y, w=w, h=h)
                    )
    a = np.array([s["y"] for s in sensitivity if s["i"] == 120])
    b = np.array([s["y"] for s in sensitivity if s["i"] == 275])
    dt = elapsed(6, 275) - elapsed(6, 120)
    velocities = (a - b) / scale(6) / dt
    return dict(rows=rows, tests=sensitivity, speeds=velocities)
