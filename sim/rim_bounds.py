"""Separation certificate for passive charge observations.

For a given pose, H0 = Z, H1 = s+Z, where Z contains the unknown net
charge, arbitrary signed upper-surface density and possible potential
variations along the wet region. Each allowed measurement direction
w has L1 norm <= 1 so that an error of e per terminal adds at most e.

A cutting plane gives a lower bound (one explicit measurement) and an
upper bound (a convex combination of explicit opposing pairs). For a
single pose the combinations are physical within the stated linear
model. For multiple poses the upper bound applies to fixed linear rules.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace

import numpy as np
from scipy.optimize import linprog

from .rim_study import weighted
from .rings import line_weights


def wet_flux(d):
    m = d.mesh
    W = d.field[:, :6] + np.outer(d.field[:, 6], d.coupling)
    mask = m.index == 6
    g = (m.K @ W)[mask]
    if np.max(abs(g.sum(axis=0))) > 1e-7 or np.max(abs(g.sum(axis=1))) > 1e-7:
        raise ArithmeticError("floating offset")
    return [g[m.points[mask, 1] == z] for z in (0.0, m.cell.height)]


def exposed(d, side):
    m = d.mesh
    on = (m.r[side] >= m.cur[side] - 1.0e-10) & (m.r[side] <= m.old[side] + 1.0e-10)
    r = m.r[side][on]
    u = d.field[m.faces[side][on], :6]
    z = u - np.outer(u.sum(axis=1), d.coupling)
    return r, z


def upper(d):
    """For arbitrary sign and |density|<=1, give inner/outer symmetric sets.
    Inner uses a constant density on each FE interval. Outer allows the
    integrated charge on each triangular basis function to vary separately.
    """
    r, z = exposed(d, 1)
    if len(r) < 2:
        return np.zeros((0, 6)), np.zeros((0, 6))
    h = np.pi * np.diff(r) / 3
    left = h * (2 * r[:-1] + r[1:])
    u = h * (r[:-1] + 2 * r[1:])
    return z[:-1] * left[:, None] + z[1:] * u[:, None], z * line_weights(r)[:, None]


@dataclass
class Record:
    signal: np.ndarray
    pre: np.ndarray
    upper: np.ndarray
    inner: np.ndarray
    wet: np.ndarray
    flat: np.ndarray
    extra: np.ndarray = field(default_factory=lambda: np.zeros((0, 6)))

    def variation(self, pre=30.0, other=6.0, mv=0.0, mode="pattern", inner=False):
        if min(pre, other, mv) < 0 or mode not in ("pattern", "flat", "shared"):
            raise ValueError("nuisance parameters")
        surfaces = dict(
            pattern=self.wet,
            flat=self.flat,
            shared=self.flat.reshape(-1, 2, 6).sum(axis=1),
        )
        basis = np.vstack(
            [
                self.extra,
                pre * self.pre,
                other * (self.inner if inner else self.upper),
                0.001 * mv * surfaces[mode],
            ]
        )
        return basis[np.any(basis != 0, axis=1)]


def record(d, travel=5.0, density=6.0, step=0.005):
    if travel <= 0 or density < 0:
        raise ValueError("positive travel and nonnegative initial magnitude")
    _, t, a, _, z = weighted(d, step=step)
    u, v = upper(d)
    g = wet_flux(d)
    # Positive measured signals correspond here to *negative* lower glass.
    return Record(
        (np.exp(-t / travel) * a * density) @ z,
        d.coupling,
        v,
        u,
        np.vstack(g),
        np.vstack([x.sum(axis=0) for x in g]),
    )


def extrema(signals, bases, w, pair=None):
    """Worst pair for a fixed direction, allowing a different pose per trial."""
    adverse = np.vstack([np.sign(b @ w) @ b for b in bases])
    high = adverse @ w
    low = signals @ w - high
    i, j = (np.argmax(high), np.argmin(low)) if pair is None else pair
    return adverse[i], signals[j] - adverse[j], int(i), int(j)


def certificate(records, ports=(0, 1, 2, 3, 4, 5), tol=2.0e-8, pair=None, **kwargs):
    if (
        not records
        or not ports
        or len(set(ports)) != len(ports)
        or min(ports) < 0
        or max(ports) >= 6
    ):
        raise ValueError("terminal list or records")
    signals = np.array([r.signal for r in records])
    bases = [r.variation(**kwargs) for r in records]
    cp = np.eye(6)[np.asarray(ports)]
    proj = np.vstack([cp, -cp])
    # Differences of the allowed outcomes constrain all possible directions.
    pairs = (
        [(np.zeros(6), s, i, i) for i, s in enumerate(signals)]
        if pair is None
        else [(np.zeros(6), signals[pair[1]], *pair)]
    )
    obj = np.r_[np.zeros(len(proj)), -1.0]
    for k in range(256):
        delta = np.array([b - a for a, b, _, _ in pairs])
        A = np.vstack(
            [
                np.c_[-delta @ proj.T, np.ones(len(pairs))],
                np.r_[np.ones(len(proj)), 0.0],
            ]
        )
        res = linprog(
            obj,
            A,
            b_ub=np.r_[np.zeros(len(pairs)), 1.0],
            bounds=(0, None),
            method="highs-ds",
            options={
                "dual_feasibility_tolerance": 1.0e-9,
                "primal_feasibility_tolerance": 1.0e-9,
            },
        )
        if not res.success:
            raise ArithmeticError(res.message)
        w = res.x[:-1] @ proj
        p, q, i, j = extrema(signals, bases, w, pair)
        if -res.fun - (q - p) @ w <= tol:
            if abs(w).sum() > 1.000001:
                raise ArithmeticError("unbounded direction")
            # The marginal weights certify the opposite bound on separation.
            mix = -res.ineqlin.marginals[:-1]
            if mix.sum() < 0.5:
                # At a zero optimum the objective must be free at the lower bound.
                extra = linprog(
                    np.r_[np.zeros(len(pairs)), 1.0],
                    np.c_[proj @ delta.T, -np.ones(len(proj))],
                    np.zeros(len(proj)),
                    np.array([np.r_[np.ones(len(pairs)), 0.0]]),
                    [1.0],
                    bounds=(0, None),
                    method="highs",
                )
                if not extra.success:
                    raise ArithmeticError(extra.message)
                mix = extra.x[:-1]
            mix = np.maximum(mix, 0.0)
            mix = mix / mix.sum()
            zero = mix @ np.array([a for a, _, _, _ in pairs])
            one = mix @ np.array([b for _, b, _, _ in pairs])
            hi = abs((one - zero)[list(ports)]).max()
            lo = max(0.0, (q - p) @ w)
            if not (-tol < hi - lo < tol * 10):
                raise ArithmeticError(("duality", hi, lo))
            return dict(
                allowed=lo / 2,
                ceiling=hi / 2,
                weights=w,
                high=p @ w,
                low=q @ w,
                cut=(p + q) @ w / 2,
                zero=zero,
                one=one,
                pose0=i,
                pose1=j,
                iterations=k + 1,
            )
        pairs.append((p, q, i, j))
    raise ArithmeticError("separation did not converge")


def balance(
    initial,
    d,
    z,
    *,
    threshold=0.05,
    hold_mv=0.2,
    feed_fF=0.5,
    limit=1.0,
    drive=3,
    reference=0,
):
    """Condition on a successful null before departure, then hold one voltage.

    Terminal signs are given by q=-c*P + F[:,drive]*V + surface contributions.
    Empty-fixture trim should remove only parasitics exterior to the model.
    The selected drive is *not* simultaneously an observed charge channel.
    """
    r, u = reference, drive
    f = initial.F[r, u]
    if abs(f) < 0.01 or min(threshold, hold_mv, feed_fF, limit) < 0 or u == r:
        raise ValueError("calibration range")
    gain = d.F[:, u] / f
    initial_wet = wet_flux(initial)
    g = np.concatenate([x[:, r] for x in initial_wet])
    wet = np.vstack([z.wet, -np.outer(g, gain)])
    # Flat patches may differ independently before and after the motion.
    flat = np.vstack([z.flat, -np.outer([x[:, r].sum() for x in initial_wet], gain)])
    prior = -d.coupling + gain * initial.coupling[r]
    extra = np.vstack(
        [
            gain * threshold,
            d.F[:, u] * hold_mv * 0.001,
            np.eye(6) * limit * feed_fF * 0.001,
        ]
    )
    return replace(z, pre=prior, wet=wet, flat=flat, extra=extra)


def swing(initial, pre=30.0, mv=0.0, threshold=0.05, drive=3, reference=0):
    g = wet_flux(initial)
    film = sum(abs(x[:, reference]).sum() for x in g) * mv * 0.001
    return (pre * initial.coupling[reference] + film + threshold) / abs(
        initial.F[reference, drive]
    )


def port(d, z, reference=0, sense=1, drive=3):
    """Project away the actual guard drive. All coefficients are in pF or pC."""
    f = d.F[reference, drive]
    a = d.F[sense, drive] / f
    w = np.eye(6)[sense] - a * np.eye(6)[reference]
    return dict(
        alpha=a,
        f=f,
        signal=z.signal @ w,
        prior=abs(z.pre @ w),
        other=abs(z.upper @ w).sum(),
        flat=abs(z.flat @ w).sum(),
        pattern=abs(z.wet @ w).sum(),
        shared=abs(z.flat.sum(axis=0) @ w),
        ref_bias=abs(z.pre[reference]),
        ref_sig=abs(z.signal[reference]),
        ref_other=abs(z.upper[:, reference]).sum(),
        ref_film=abs(z.wet[:, reference]).sum(),
    )


def limit(
    rows,
    residual=0.1,
    pre=30.0,
    other=6.0,
    mv=0.0,
    mode="pattern",
    feed=0.5,
    volts=1.0,
    uncertainty=0.0,
):
    """Observed |q_ref| <= residual after any controller or passive selection.
    For arbitrary poses and actual q_ref, the ring's possible signed
    values are bounded by a pair of affine lines, one for each hypothesis.
    Enumerate the active pairs and solve for the largest terminal error.
    """
    if not rows or min(residual, pre, other, mv, feed, volts, uncertainty) < 0:
        raise ValueError("gate parameters")
    a = np.array([r["alpha"] for r in rows])
    s = np.array([r["signal"] for r in rows])
    b = np.array(
        [r["prior"] * pre + r["other"] * other + 0.001 * mv * r[mode] for r in rows]
    )
    factor = 1 + abs(a)
    extra = 0.001 * feed * volts
    span = abs(a[None, :] - a[:, None]) + 2 * uncertainty
    diff = s[None, :] - b[None, :] - b[:, None] - span * residual
    allowed = diff / (factor[None, :] + factor[:, None] + 2 * uncertainty) - extra
    i, j = np.unravel_index(np.argmin(allowed), allowed.shape)
    return float(allowed[i, j]), int(i), int(j)


def two_bands(d, rec, transition=0.02):
    """Ports per pC precharge, per negative µC/m² on top and per mV on four wet bands."""
    variants = [-rec.pre, rec.inner.sum(axis=0)]
    m = d.mesh
    for j, g in enumerate(wet_flux(d)):
        x = m.points[(m.index == 6) & (m.points[:, 1] == j * m.cell.height), 0]
        low = 0.5 + 0.5 * np.tanh((m.cell.lower.ref - x) / transition)
        variants.extend([0.001 * low @ g, 0.001 * (1 - low) @ g])
    return np.stack(variants)


def collision(pair, records, other=6.0):
    """Small counterexample with just four smooth wet offsets per specimen."""
    scales = np.r_[30.0, other, np.ones(4)]
    basis = [two_bands(d, z) for d, z in zip(pair, records)]
    A = np.vstack([basis[0] * scales[:, None], -basis[1] * scales[:, None]])
    m = len(A)
    # The sum of all six electrodes reads −P, so the two initial charges must agree.
    sides = np.vstack([np.eye(m), -np.eye(m)])
    res = linprog(
        np.r_[np.zeros(m), 1.0],
        np.c_[sides, -np.ones(2 * m)],
        np.zeros(2 * m),
        np.vstack((A, np.zeros(6))).T * 1.0e3,
        records[1].signal * 1.0e3,
        bounds=[(None, None)] * m + [(0, None)],
        method="highs",
        options={
            "primal_feasibility_tolerance": 1.0e-9,
            "dual_feasibility_tolerance": 1.0e-9,
        },
    )
    if not res.success:
        raise ArithmeticError("band fit")
    x = res.x[:-1].reshape(2, 6) * scales
    y = np.stack([x[0] @ basis[0], x[1] @ basis[1] + records[1].signal])
    if abs(y[1] - y[0]).max() > 1.0e-7:
        raise ArithmeticError(("collision mismatch", res.fun, y[1] - y[0]))
    return dict(
        scale=res.fun,
        upper=other,
        settings=x,
        charges=y,
        raw=records[1].signal,
        matrix=np.stack(basis),
        diff=abs(y[1] - y[0]).max(),
    )


def loading(d, bias, volts, drive=3, widths=(20, 50, 200)):
    """Charge on wetted metal from net charge and a rear electrode bias only.

    Discrete dual-control annuli use boundaries halfway between neighbour nodes.
    Cut at a bin edge with the exact overlapping area. This is a surface average
    and depends on resolution near the material junction.
    """
    m = d.mesh
    metal = m.index == 6
    M = d.coupling[drive] * volts + bias / d.c
    phi = d.field[:, drive] * volts + d.field[:, 6] * M
    q = m.K @ phi
    if abs(q[metal].sum() - bias) > 1.0e-7:
        raise ArithmeticError("metal balance")
    summary = dict(
        volts=volts,
        bias=bias,
        liquid=M,
        qref=q[m.index == 0].sum(),
        qring=q[m.index == 1].sum(),
    )
    for side in [0, 1]:
        wet = metal & (m.points[:, 1] == side * m.cell.height)
        order = np.argsort(m.points[wet, 0])
        x = m.points[wet, 0][order]
        qx = q[wet][order]
        b = np.r_[0.0, 0.5 * (x[1:] + x[:-1]), x[-1]]
        areas = np.pi * np.diff(b * b)
        for width in widths:
            overlap = np.pi * np.maximum(
                b[1:] ** 2 - np.maximum(b[:-1], x[-1] - width * 0.001) ** 2, 0
            )
            summary[f"edge{side}_{width:g}"] = (
                np.dot(qx / areas, overlap) / overlap.sum()
            )
        summary["avg%d" % side] = qx.sum() / areas.sum()
    return summary
