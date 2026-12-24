"""First-surface reflection at grazing incidence on a dark polished sheet.

The transmitted beam is discarded. Each ray transports two independent
electric-field directions through all reflections. Polarization transfer
at the two viewing covers is normalized out; both designs use the same
transmitted paths. Reference target is uniform, not the rendered metal.
"""

from dataclasses import replace
import numpy as np

from .bowl_aperture import R, copies, position, land, disk, steer

ANGLES = np.arange(-30.0, 30.01, 5.0)


def dot(a, b):
    return np.einsum("ij,ij->i", a, b)


def direction(a):
    return a / np.linalg.norm(a, axis=1)[:, None]


def three(d):
    return direction(np.column_stack((d, np.ones(len(d)))))


def coefficients(c, n):
    h = np.sqrt(n * n - 1 + c * c)
    return (c - h) / (c + h), (n * n * c - h) / (n * n * c + h)


def jones(k, nn, E, n):
    """Vector Fresnel map from incoming to reflected transverse plane."""
    s = direction(np.cross(k, nn))
    c = -dot(k, nn)
    p = np.cross(k, s)
    w = k + 2 * c[:, None] * nn
    after = np.cross(w, s)
    rs, rp = coefficients(c, n)
    a = np.einsum("ijk,ik->ij", E, s) * rs[:, None]
    b = np.einsum("ijk,ik->ij", E, p) * rp[:, None]
    field = a[:, :, None] * s[:, None, :] + b[:, :, None] * after[:, None, :]
    return w, field, c


def powers(E):
    # Eigenvalues of Jones.T @ Jones plus unpolarized mean.
    a, b = E[:, 0], E[:, 1]
    tr = (dot(a, a) + dot(b, b)) / 2
    spread = np.hypot((dot(a, a) - dot(b, b)) / 2, dot(a, b))
    return tr, tr - spread, tr + spread


def layout(m, angles, unit, rad=0.80):
    balls = np.stack([position(m, a) for a in angles])
    center, ball = balls.transpose(1, 0, 2)
    points = ball[:, None, :] + rad * unit
    virtual = np.einsum("ani,kij->aknj", points, copies()).reshape(-1, 2)
    shape = (len(angles), 6, len(unit))
    original = np.broadcast_to(points[:, None], (*shape, 2)).reshape(-1, 2)
    bore = np.broadcast_to(center[:, None, None], (*shape, 2)).reshape(-1, 2)
    return shape, virtual, original, bore


def evaluate(m, source, index=1.49, detail=False):
    shape, target, original, bore = source
    k = three(steer(m, target))
    e = direction(np.column_stack((k[:, 2], np.zeros(len(k)), -k[:, 0])))
    fields = np.stack((e, np.cross(k, e)), axis=1)
    shortcut = np.ones(len(k))
    high = np.zeros(len(k))
    low = np.ones(len(k))
    records = []

    def bounce(pick, d, n, w, point, remain):
        xy = three(d)
        nn = np.column_stack((n, np.zeros(len(n))))
        _, fields[pick], c = jones(xy, nn, fields[pick], index)
        high[pick] = np.maximum(high[pick], c)
        low[pick] = np.minimum(low[pick], c)
        rs, rp = coefficients(c, index)
        shortcut[pick] *= (rs * rs + rp * rp) * 0.5
        if detail:
            records.append((pick, w, point, remain, np.degrees(np.arccos(c))))

    q, exit, valid, hits = land(m, target, bounce)
    ok = (
        valid
        & (np.linalg.norm(q - original, axis=1) < 1.0e-6)
        & (
            np.maximum(
                np.linalg.norm(q - bore, axis=1), np.linalg.norm(exit - bore, axis=1)
            )
            < R
        )
    )

    def avg(v):
        return (v * ok).reshape(shape).mean(-1)

    un, weak, strong = powers(fields)
    hit = ok & (hits > 0)
    if np.max(strong) > 1 + 1e-9 or np.min(weak) < -1e-10:
        raise ArithmeticError("Gain in passive sheet")
    group = dict(
        profile=avg(ok),
        reference=avg(0.9**hits),
        black=avg(un),
        weak=avg(weak),
        strong=avg(strong),
        scalar=avg(shortcut),
    )
    meta = (
        dict(
            low=float(np.degrees(np.arccos(high[hit].max()))),
            high=float(np.degrees(np.arccos(low[hit].min()))),
        )
        if hit.any()
        else {}
    )
    return group, meta, records, ok.reshape(shape)


def trial(m, level=7, angles=ANGLES):
    a, b, _, _ = evaluate(m, layout(m, angles, disk(level)))
    return dict(
        x=m.side,
        h=m.eye,
        dist=m.dist,
        trim=m.trim,
        visibility=a["profile"].min(),
        avg=a["black"].mean(),
        worst=a["black"].min(),
        lower=a["weak"].min(),
        mirror=a["reference"].min(),
        **b,
    )


def stress(position, level=7, angles=ANGLES):
    # Registration box sampled at the centre and its eight corners.
    m = position
    points = [m] + [
        replace(m, side=m.side + dx, eye=m.eye + dh, dist=m.dist + dy)
        for dx in (-1, 1)
        for dh in (-1, 1)
        for dy in (-4, 4)
    ]
    rows = [trial(v, level, angles) for v in points]
    return dict(
        **rows[0],
        stress=min(q["worst"] for q in rows),
        strongest=min(q["mirror"] for q in rows),
        weakest=min(q["lower"] for q in rows),
    )


def search(m):
    # Discrete stand dimensions. Candidate's minimum accounts for loss
    # AND pupil clipping. Comparison across all rows is at equal radiance.
    candidates = [
        trial(replace(m, side=x, eye=h, dist=d), 6)
        for x in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5)
        for h in np.arange(4.0, 14.1, 1.0)
        for d in np.arange(186.0, 266.1, 5.0)
    ]
    nominees = []
    for h in np.arange(4.0, 14.1, 1.0):
        best = sorted(
            [r for r in candidates if r["h"] == h], key=lambda t: -t["worst"]
        )[:4]
        for r in best:
            nominees.append(stress(replace(m, side=r["x"], eye=h, dist=r["dist"]), 7))
    winner = max(nominees, key=lambda r: r["stress"])
    return (
        replace(m, side=winner["x"], eye=winner["h"], dist=winner["dist"]),
        candidates,
        nominees,
    )
