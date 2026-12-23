"""Pass records with drifting instruments and charge redistribution.

Design against DC offset, linear baseline, induction and the first
derivative with respect to each bulk loss. Test on independent time and
space discretizations without recalibrating on the test set.
"""

from __future__ import annotations

import numpy as np
from scipy.linalg import null_space
from scipy.interpolate import CubicSpline
from scipy.stats import qmc

from .oil_gate import jar, vector, fit, READ, GAIN
from .oil_memory import advance, SPEEDS
from .feedback_report import csvfile


class Run:
    def __init__(self, cell, n=32):
        self.wall = cell.frame()
        self.q = vector(self.wall)
        self.time = np.linspace(0.0, 1.0, n + 1)
        self.z = 2.5 + 4 * self.time
        states = [self.wall.pose(ball=z) for z in self.z]
        self.modes = [p.modes() for p in states]
        self.ports = [-p.weight() for p in states]
        self.ext = np.stack([s[:2] @ self.q for s in self.ports])

    def exact(self, duration, oil, glass, times=None):
        t = self.time if times is None else times
        r = advance(self.modes, self.ports, t * duration, self.q, oil, glass)
        record = np.stack([a["signal"][:2] for a in r])
        return record, max(d["error"] for d in r)

    def derivative(self):
        """At zero loss, ∂/∂(T/tau) for oil and glass respectively.

        Each geometry takes a half step before/after an instantaneous
        translation. The integrated conduction term only touches glass.
        """
        result = []
        for j in (0, 1):
            d = np.zeros_like(self.q)
            lead = np.zeros((4, self.q.shape[1]))
            out = [lead[:2].copy()]

            def step(i, dt):
                mode = self.modes[i]
                rate = mode.m if j == 0 else 1.0 - mode.m
                value = mode.U.T @ self.q
                d[:] -= dt * mode.D @ (rate * value)
                lead[:] += dt * mode.S @ ((j - rate) * value)

            for i, dt in enumerate(np.diff(self.time)):
                step(i, 0.5 * dt)
                lead += (self.ports[i + 1] - self.ports[i]) @ d
                step(i + 1, 0.5 * dt)
                out.append(lead[:2].copy())
            result.append(np.stack(out))
        return result


def timing_kernel(run):
    """First derivative for a single metal charge for variable dwell times.

    After a unit hold at j the change at a later k is determined by
    a free charge correction propagated to k and a cumulative conduction
    term from the hold. The two half stages use adjacent basis responses.
    """
    ports = np.stack([p[:2] for p in run.ports])
    out = []
    for glass in (0, 1):
        columns = []
        for j, mode in enumerate(run.modes):
            rate = mode.m if not glass else 1.0 - mode.m
            dq = -mode.D @ (rate[:, 0] * mode.U[-1])
            columns.append(ports @ dq + glass * run.ext[j, :, 0])
        kernel = np.stack(columns, axis=-1)
        pieces = 0.5 * (kernel[:, :, :-1] + kernel[:, :, 1:])
        out.append(np.tril(pieces.transpose(1, 0, 2), -1).transpose(1, 0, 2))
    return np.stack(out)


def soft(raw, t, loss):
    """Use both lead sensitivities to common height errors. The separate
    zero-current drift correction leaves a finite residual on each lead.
    Return one fixed weight per sample. t is normalized to 0..1.
    """
    flat = raw[:, :, 0].ravel()
    n = len(t)
    bias = np.tile(np.eye(2), (n, 1))
    h = np.column_stack([bias, flat, loss.reshape(2, -1).T])
    D = CubicSpline(np.linspace(2.5, 6.5, n), raw, axis=0)(np.linspace(2.5, 6.5, n), 1)
    E = np.eye(n)
    error = READ**2 * np.eye(2 * n)
    for i, q in enumerate((40.0, 1.0)):
        dx = np.einsum("ia,ib->iab", D[:, :, i], E).reshape(2 * n, n)
        error += (0.01 * q) ** 2 * (dx @ dx.T)
    for d, mag in [(flat, 40 * GAIN), (np.repeat(t, 2), 0.002)]:
        A = bias * d[:, None]
        error += mag**2 * (A @ A.T)
    L = np.linalg.cholesky(error)
    space = null_space(np.linalg.solve(L, h).T)
    V = np.linalg.solve(L.T, space)
    r = raw[:, :, 1].ravel()
    v = V @ (V.T @ r)
    return (v / (v @ r)).reshape(n, 2)


def estimator(t, raw, derivatives, mode):
    """Linear map, in time major order. Estimate bottom ring alone."""
    if mode == "quiet":
        return soft(raw, t, np.array([a[:, :, 0] for a in derivatives]))
    if mode == "three":
        v = np.zeros(raw.shape[:2])
        ix = [0, len(t) // 2, -1]
        w, _ = fit(raw[ix], t[ix])
        v[ix] = np.outer([-0.5, 1.0, -0.5], w)
        return v
    nuisance = np.einsum("ij,ab->iajb", np.c_[np.ones(len(t)), t], np.eye(2)).reshape(
        len(t) * 2, -1
    )
    # Allow independent metal amplitude on each lead to reject relative
    # gain errors multiplying the much larger metal signal.
    metal = np.einsum("ia,ab->iab", raw[:, :, 0], np.eye(2)).reshape(len(t) * 2, 2)
    cols = [nuisance, metal]
    if mode in ("first", "both"):
        cols.extend([a[:, :, 0].ravel() for a in derivatives])
    if mode == "both":
        cols.append(raw[:, :, 2].ravel())
    unused = null_space(np.column_stack(cols).T)
    target = raw[:, :, 1].ravel()
    residual = unused @ (unused.T @ target)
    return (residual / (residual @ target)).reshape(-1, 2)


def design(run):
    raw = run.ext
    loss = run.derivative()
    rows = []
    filters = []
    for name in ("three", "steady", "first", "both", "quiet"):
        w = estimator(run.time, raw, loss, name)
        response = np.einsum("ij,ijc->c", w, raw)
        sensitivity = np.array([np.sum(w * d[:, :, 0]) for d in loss])
        filters.append(w)
        rows.append(
            dict(
                name=name,
                noise=READ * np.linalg.norm(w),
                limit=READ * abs(w).sum(),
                dc=np.max(abs(w.sum(axis=0))),
                slope=abs(run.time @ w).sum(),
                response=response,
                sensitivity=sensitivity,
                weights=w,
            )
        )
    return np.stack(filters), rows


def filter_test(cal, hold, filters):
    period = (len(hold.time) - 1) // (len(cal.time) - 1)
    if not np.allclose(cal.time, hold.time[::period]):
        raise ValueError("time grid")
    rows = []
    for duration in (0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0, 40.0):
        for a, oil in enumerate(SPEEDS):
            for b, glass in enumerate(SPEEDS):
                record, error = hold.exact(duration, oil, glass)
                coeff = np.einsum("fij,ijc->fc", filters, record[::period])
                for i, obs in enumerate(coeff):
                    rows.append(
                        dict(
                            duration=duration,
                            oil=a,
                            glass=b,
                            method=i,
                            metal=obs[0],
                            ring=obs[1],
                            top=obs[2],
                            disk=obs[3],
                            found=obs[1] + 40 * obs[0],
                            error=error,
                        )
                    )
    return rows


def extend(hold):
    # Cover endpoints and all nonzero height jitter.
    lo, hi = hold.z[0], hold.z[-1]
    knots = np.r_[lo - 0.04, hold.z, hi + 0.04]
    base = hold.wall.pose(ball=lo - 0.04)
    end = hold.wall.pose(ball=hi + 0.04)
    side1 = -base.weight()[:2] @ hold.q
    side2 = -end.weight()[:2] @ hold.q
    return CubicSpline(
        knots,
        np.concatenate([side1[None], hold.ext, side2[None]]),
        axis=0,
        extrapolate=False,
    )


def perturb(cal, hold, filters, seed=604):
    """Same centered, nonleaky sphere on independently meshed weights.
    Height noise is in observed positions, not in acquisition times.
    Use a smooth observed crossing with fixed fractional timestamps.
    """
    u = qmc.Sobol(33 * 3 + 2, seed=seed).random_base2(10) * 2 - 1.0
    raw = extend(hold)
    err = READ * u[:, 33:99].reshape(-1, 33, 2)
    gain = GAIN * u[:, -2:]
    rows = []
    for dz in (0.0, 1.0, 5.0, 10.0, 25.0):
        z = cal.z + dz * 0.001 * u[:, :33]
        w = raw(z)
        for initial in (0.0, 1.0, 10.0, 40.0):
            data = (w[:, :, :, 1] + w[:, :, :, 0] * initial) * (
                1 + gain[:, None, :]
            ) + err
            response = np.einsum("fij,nij->nf", filters, data)
            for i, y in enumerate(response.T):
                e = abs(y - 1.0)
                rows.append(
                    dict(
                        jitter=dz,
                        initial=initial,
                        method=i,
                        n=len(e),
                        median=np.median(e),
                        p95=np.quantile(e, 0.95),
                        worst=e.max(),
                        sign=np.mean(y <= 0.0),
                        large=np.mean(e > 0.5),
                    )
                )
    return rows


def report():
    cal = Run(jar(pitch=0.19))
    filters, names = design(cal)
    print("filter calibration", len(names), flush=True)
    hold = Run(jar(pitch=0.14, flip=True), 64)
    trial = filter_test(cal, hold, filters)
    detail = perturb(cal, hold, filters)
    csvfile("orbit-gate-motion", trial)
    csvfile("orbit-gate-jitter", detail)
    csvfile(
        "orbit-gate-filter",
        [
            dict(
                t=t,
                z=z,
                **{
                    n["name"] + str(i): n["weights"][j, i]
                    for n in names
                    for i in range(2)
                },
            )
            for j, (t, z) in enumerate(zip(cal.time, cal.z))
        ],
    )
    results, examples = trial_data(cal, hold, filters)
    calibration = dict(
        t=cal.time,
        z=cal.z,
        ext=cal.ext,
        dx=CubicSpline(cal.z, cal.ext, axis=0)(cal.z, 1)[:, :, :2],
        kernel=timing_kernel(cal),
    )
    return dict(
        methods=names,
        trial=trial,
        detail=detail,
        joint=results,
        examples=examples,
        calibration=calibration,
    )


def timing(u, profile):
    alpha, beta = ((0.0, 0.0), (0.55, 0.0), (0.40, 0.28))[profile]
    return u + alpha * np.sin(2 * np.pi * u) / (2 * np.pi) + beta * u * (1.0 - u)


def crossing_weights(cal, filters, kernel, t):
    u = (t - t[0]) / (t[-1] - t[0])
    loss = kernel @ np.diff(u)
    combined = soft(cal.ext, u, loss)
    # Retain the fixed-speed weights as a separate control.
    ix = [0, len(t) // 2, -1]
    w, _ = fit(cal.ext[ix], u[ix])
    old = np.zeros_like(combined)
    old[ix] = np.outer([-1 + u[ix[1]], 1.0, -u[ix[1]]], w)
    return np.stack([old, filters[-1], combined])


def trial_data(cal, hold, filters):
    """Joint nuisance test at 33 indicated heights.

    The held-out grid resolves the actual signals including loss. The
    indicated and true heights differ by independent perturbations. The
    clock is taken as exact. Time stamps, gains and reading errors remain
    fixed within one replicate for paired comparisons of estimators.
    """
    n = len(cal.time)
    u = qmc.Sobol(3 * n + 4, seed=79173).random_base2(9) * 2 - 1
    kg = timing_kernel(cal)
    results = []
    examples = []
    for kind in range(3):
        clock = timing(hold.time, kind)
        for dz in (1.0, 10.0, 25.0):
            x = cal.time + u[:, :n] * (0.001 * dz / 4.0)
            t = timing(x, kind)
            w = np.stack([crossing_weights(cal, filters, kg, y) for y in t])
            for duration in (0.5, 2.0, 5.0):
                for a, b in ((0, 0), (0, 2), (2, 0), (1, 1), (3, 3)):
                    true, error = hold.exact(duration, SPEEDS[a], SPEEDS[b], clock)
                    src = true[:, :, 0] * 40 + true[:, :, 1]
                    # At most .025 mm of extrapolation past the two gates,
                    # compared to the reference interval of .0625 mm.
                    raw = CubicSpline(hold.time, src, axis=0)(x)
                    for residual in (0.5, 20.0):
                        obs = raw * (1 + GAIN * u[:, -4:-2, None].transpose(0, 2, 1))
                        obs += u[:, n : n + 2 * n].reshape(-1, n, 2) * READ
                        obs += (
                            duration
                            * 0.001
                            * residual
                            * t[:, :, None]
                            * u[:, None, -2:]
                        )
                        outputs = np.einsum("nkij,nij->kn", w, obs)
                        for method, y in enumerate(outputs):
                            e = abs(y - 1.0)
                            results.append(
                                dict(
                                    profile=kind,
                                    duration=duration,
                                    oil=a,
                                    glass=b,
                                    jitter=dz,
                                    residual=residual,
                                    n=len(u),
                                    method=method,
                                    median=np.median(e),
                                    p95=np.quantile(e, 0.95),
                                    worst=e.max(),
                                    wrong=np.mean(y <= 0.0),
                                    error=error,
                                )
                            )
                        if (
                            duration == 2
                            and dz == 10
                            and a == b == 0
                            and residual == 0.5
                        ):
                            z = 0
                            examples.append(
                                dict(
                                    kind=kind,
                                    t=t[z] * duration,
                                    measured=obs[z],
                                    weights=w[z],
                                    output=outputs[:, z],
                                    actual=x[z] * 4 + 2.5,
                                )
                            )
    csvfile("orbit-gate-joint", results)
    csvfile(
        "orbit-gate-example",
        [
            dict(
                profile=e["kind"],
                n=i,
                t=e["t"][i],
                marked=cal.z[i],
                actual=e["actual"][i],
                B=e["measured"][i, 0],
                T=e["measured"][i, 1],
                wB=e["weights"][2, i, 0],
                wT=e["weights"][2, i, 1],
            )
            for e in examples
            for i in range(n)
        ],
    )
    return results, examples
