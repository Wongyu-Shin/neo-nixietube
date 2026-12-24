"""Independent clocks and visible events on five controls for curved rolling."""

import numpy as np
from scipy.ndimage import gaussian_filter1d, binary_closing
from .bowl_sources import frames, check_clock, time_ms


# Width of the largest continuous bright interval across a narrow column.
def intervals(h):
    return np.flatnonzero(np.diff(np.r_[False, h, False])).reshape(-1, 2)


def width(h):
    runs = intervals(h)
    return int(np.max(np.diff(runs), initial=0))


def gap(f, y0, y1, x, th):
    return width(np.median(f[y0:y1, x - 5 : x + 6], axis=1) > th)


def run_list(h, period=1):
    return [[int(u), int(v - 1)] for u, v in intervals(h) if v - u >= period]


def withdrawal(root, k):
    # Width on a line displaced from the substrate. This is not area of contact.
    x, y0, y1, left, r, cut = {
        81: (583, 370, 382, 365, 812, 171),
        91: (322, 406, 423, 60, 595, 112),
    }[k]
    out = []
    for f in frames(root, k):
        g = f[..., 1]
        signal = np.median(g[y0 - 1 : y0 + 2, left:r], 0)
        out.append(
            [width(signal < t) for t in (cut - 20, cut, cut + 20)]
            + [gap(g, y0 - 9, y1, x, t) for t in (143, 167, 192)]
        )
    return np.array(out)


def contrast82(im, offset=0):
    score = []
    for y in range(380, 486, 13):
        line = np.mean(im[y : y + 13], axis=0).astype(float)
        grad = line[16:, 1] - line[:-16, 1]
        left = 538 + np.argmin(grad[530:645])
        r = 1028 + np.argmax(grad[1020:1144])
        x = (left + r) // 2 - 9 + offset
        color = line[:, 2]

        def sample(p):
            return np.mean(color[p - 9 : p + 10])

        score.append(0.5 * (sample(x - 62) + sample(x + 62)) - sample(x))
    return np.median(score)


def track94(a, th=0.64):

    line = gaussian_filter1d(a, 3, axis=1)
    ref = np.percentile(line, 85, axis=0)
    areas = binary_closing(line < th * np.maximum(ref, 10), structure=np.ones((1, 50)))
    out = []
    for h in areas:
        x = np.flatnonzero(np.diff(np.r_[False, h, False])).reshape(-1, 2)
        x = x[np.argmax(np.diff(x, axis=1))]
        out.append([x.mean(), x[1] - x[0]])
    return np.array(out)


def reservoir(root):
    a = np.array([[contrast82(im, b) for b in (-4, 0, 4)] for im in frames(root, 82)])
    trials = [
        dict(offset=b, cut=t, spans=run_list(a[:, i] > t, 8))
        for i, b in enumerate((-4, 0, 4))
        for t in (5, 7, 9)
    ]
    return a, trials


def channel(root):
    colors = np.array([im[447:513].mean(axis=0) for im in frames(root, 94)])
    cut = [0.56, 0.64, 0.70]
    q = np.array([track94(colors[..., 2] - colors[..., 0], h) for h in cut])
    trials = [
        dict(
            cut=t,
            start=a[0, 0],
            end=a[-1, 0],
            span=float(np.ptp(a[11:37, 0])),
            min=a[:, 1].min(),
            max=a[:, 1].max(),
        )
        for t, a in zip(cut, q)
    ]
    return q[1], trials


def plunge(f, limit=146, base=936):
    import cv2

    im = f[108:base, 220:700]
    n, labels, s, p = cv2.connectedComponentsWithStats((im < limit).astype("uint8"))
    if n == 1:
        return [0] * 7
    z = np.argmax(s[1:, -1]) + 1
    if s[z, -1] < 390:
        return [0] * 7
    x, y, w, h, area = s[z]
    rows = y + np.arange(h)
    m = labels[rows, x : x + w] == z
    u = x + np.argmax(m, axis=1)
    v = x + w - np.argmax(m[:, ::-1], axis=1)
    r = (v - u) * 0.5
    vol = np.pi * r**2
    yc = np.average(rows, weights=vol) + 108
    xc = np.average((u + v) / 2, weights=vol) + 220
    return [y + 108, w, h, xc, yc, vol.sum(), area]


def fall_fit(a, lo, hi, event):
    # Images with the silhouette entirely in frame, outside the surface layer.
    u = np.arange(lo, hi + 1)
    t = (time_ms(92, u) - time_ms(92, event)) / 1000
    x, y, vol = a[u, 3:6].T
    c, v, p = np.polyfit(t, y, 2)
    d = y - (p + v * t + c * t * t)
    return dict(
        lo=lo,
        hi=hi,
        event=event,
        v=v,
        second=2 * c,
        volume=np.median(vol),
        cv=vol.std() / vol.mean(),
        rms=np.sqrt(np.mean(d * d)),
        diameter=(6 * np.median(vol) / np.pi) ** (1 / 3),
        drift=np.ptp(x),
        pos=p,
    )


def strike(root):
    g = np.stack([f[..., 1].copy() for f in frames(root, 92)])
    clock = check_clock(g, 92)
    variants = []
    for t in [122, 146, 178]:
        r = np.array([plunge(f, t) for f in g])
        gap_pixels = np.array([gap(f, 906, 950, 445, t) for f in g])
        runs = run_list(gap_pixels >= 3, 4)
        down = [fall_fit(r, k, 57, event) for k in (29, 35, 38) for event in (58, 59)]
        up = [
            fall_fit(r, m, n, event)
            for m, n in [(127, 158), (128, 155), (132, 157)]
            for event in (126, 127)
        ]
        ratios = np.array([-y["v"] / x["v"] for y in up for x in down])
        variants.append(
            dict(
                cut=t,
                spans=runs,
                peak=int(np.argmax(r[:, 1])),
                maxwidth=int(r[:, 1].max()),
                width=float(np.median(r[29:58, 1])),
                lo=ratios.min(),
                hi=ratios.max(),
                down=down,
                up=up,
            )
        )
        if t == 146:
            data = np.column_stack(
                (np.arange(len(g)), time_ms(92, np.arange(len(g))), r, gap_pixels)
            )
    return data, dict(clock=clock, cases=variants)
