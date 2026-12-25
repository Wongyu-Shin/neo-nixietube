"""Virtual work on the travelling crest, with dielectric mesh and charge motion."""

from .quadrant import EPS, BASE, R, WALL, Surface, Barrel, Pickup, PER
from .orbitstudy import ACTIVE, TARGET, setup, attach, MED, projection, save, numbers
from .swirlcheck import sheet
from scipy.interpolate import CubicSpline
from math import pi
from pathlib import Path
import sys
import numpy as np


def derivative(y, v, dx, w, radial=False):
    """Derivative of .5 v^T K v wrt the four vertical coordinates at fixed
    nodal potential. Preserve the cross term in both warped charts."""
    force = np.zeros_like(y)
    gauss = (0.5 - 0.5 / np.sqrt(3), 0.5 + 0.5 / np.sqrt(3))
    for a in gauss:
        d = np.array([a - 1, -a, a, 1 - a])
        h = y @ d
        uz = (v @ d) / h
        c = w(a) * dx * (0.125 * EPS * 1.0e9)
        for b in gauss:
            e = np.array([b - 1, 1 - b, b, -b])
            tilt = (y @ e) / dx
            ux = (v @ e) / dx - tilt * uz
            vertical = ux * ux + 2 * ux * uz * tilt
            if radial:
                vertical -= uz * uz
            force += (c * vertical)[..., None] * d - (2 * c * h * ux * uz / dx)[..., None] * e
    return force


def work(g, v, tau):
    """Virtual work for an instantaneous height perturbation at fixed
    charge per physical dry patch. Include charge interpolation motion.
    Positive force raises the liquid. Output per nodal displacement, N."""
    r, z = g.shape
    n = g.size
    base = np.arange(g.length)[:, None, None] * n
    f = g.deposit(tau, voltage=v).ravel()
    for radial in (True, False):
        if radial:
            ix, dx, b, x = g.meridian

            def weight(a):
                return b * (x + a * dx)
        else:
            ix, dx, b = g.around

            def weight(a):
                return b

        ids = (ix + base) % f.size
        a = derivative(g.y.ravel()[ids], v.ravel()[ids], dx, weight, radial)
        f += np.bincount(ids.ravel(), a.ravel(), minlength=f.size)
    # The mesh tapers radially through glass. All its moving vertical
    # nodes respond to the single height at r=R.
    f = f.reshape(g.y.shape) * z[None, :] * np.clip((R + WALL - g.X) / WALL, 0.0, 1.0)
    k = np.count_nonzero(g.r <= R)
    mapping = np.minimum(r, k - 1)
    return np.stack([np.bincount(mapping, weights=a, minlength=k) for a in f]) * 1.0e-9


def project_work(q, g, v, tau):
    """Transpose of the interpolation used to build the electric domain."""
    f = work(g, v, tau)
    modes = np.empty((q.n, f.shape[1], q.l))
    for i in range(q.n):
        for j in range(q.l):
            modes[i, :, j] = np.interp(g.r[: f.shape[1]], q.x * 1.0e3, q.modes[i, :, j])
    phase = np.cos(np.outer(g.s.phi, q.harm) - q.delta)
    return np.einsum("ar,aj,jrl->jl", f, phase, modes, optimize=True)


def traction(g, v):
    # Quadratic one-sided slope in the gas. Since u is constant on the
    # metal, |grad u|^2=(du/dz)^2 (1+|grad h|^2).
    use = g.r <= R
    iz = np.where(g.z >= BASE)[0][:3]
    nodes = g.index[use][:, iz]
    u = v[:, nodes]
    y = g.y[:, nodes]
    d0 = y[:, :, 1] - y[:, :, 0]
    d1 = y[:, :, 2] - y[:, :, 0]
    grad = ((u[:, :, 1] - u[:, :, 0]) * d1 / d0 - (u[:, :, 2] - u[:, :, 0]) * d0 / d1) / (d1 - d0)
    h = y[:, :, 0]
    r = g.r[use]
    dh = np.gradient(h, r, axis=1, edge_order=2)
    dt = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) / (2 * g.s.step * np.maximum(0.0001, r))
    P = 0.5 * EPS * 1.0e6 * grad**2 * (1 + dh**2 + dt**2)
    return r, P


def loads(q, g, v):
    r, P = traction(g, v)
    w = q.x * 1.0e3
    a = np.stack([np.interp(w, r, row) for row in P])
    weight = w * np.diff(w)[0] * g.s.step * 1.0e-6
    weight[-1] *= 0.5
    phase = np.cos(np.outer(g.s.phi, q.harm) - q.delta)
    return np.einsum("ar,aj,jrl,r->jl", a, phase, q.modes, weight, optimize=True)


def coeffs(q, output, p, nt):
    frames = (ACTIVE - 2) * p + np.arange(2 * PER) * p // PER - 1
    phi = np.arange(nt) * 2 * pi / nt
    h = q.heights(output[0][frames], phi) + q.top[None, None, :] * 1.0e3
    return Surface(nt, (q.x * 1.0e3, h))


def relax(q, p, nt=48, scale=0.78, steps=12, tau=np.inf, sigma=58.0, alpha=0.55, its=22, pressure=False):
    assert p % PER == 0 and PER % steps == 0
    c0, _ = projection(q, TARGET)
    x = (np.arange(p) + 0.5) / p
    f = (np.exp(-2j * pi * np.outer(x, np.arange(3))) @ c0.reshape(3, -1)).real.reshape(p, q.n, q.l)
    ext = np.zeros((steps, q.n, q.l))
    recent, answers = [], []
    rows = []
    method = "pressure" if pressure else "work"
    last = None
    for i in range(its + 1):
        extra = CubicSpline(
            np.arange(steps + 1) / steps, np.concatenate((ext, ext[:1])), axis=0, bc_type="periodic"
        )(x)
        out = q.advance(
            1.0 / (p * TARGET.speed), np.tile(f + extra, (ACTIVE, 1, 1)), TARGET.speed, 0.005
        )
        s = coeffs(q, out, p, nt)
        y = q.trace(out[0][-p:])
        new = np.zeros_like(ext)
        charges = []
        for k, j in enumerate(np.arange(steps) * PER // steps):
            g = Barrel(s, j, scale, mechanics=True)
            d, v = Pickup(g, 0).measure(tau)
            new[k] = (loads(q, g, v) if pressure else project_work(q, g, v, tau)) * sigma**2
            charges.append((d["volts"] * sigma, d["pC"] * sigma, d["energy"] * sigma**2 / 1.0e6))
        diff = abs(last - y).max() if last is not None else None
        last = y
        v = np.fft.ifft(new[:, 1, 0])[1] * 2 / c0[1, 1, 0]
        resid = new - ext
        err = np.linalg.norm(resid) / max(1e-6, np.linalg.norm(new))
        widths = np.ptp(y, axis=0)
        energy = 1.0e6 * np.sum((out[0][-p:] - out[0][-p - 1 : -1]) * extra)
        drain = 2 * np.mean(np.array(charges)[:, 2]) / (tau * TARGET.speed)
        peak = np.max(charges, axis=0)
        rows.append(
            dict(
                update=i,
                arcs=q.n,
                strips=q.r,
                modes=q.l,
                steps=p,
                angles=nt,
                scale=scale,
                electric=steps,
                density=sigma,
                ms=0 if np.isinf(tau) else int(tau * 1000),
                method=method,
                minimum=widths.min(),
                maximum=widths.max(),
                area=widths.mean() * 2 * pi * R,
                feedback=abs(v),
                work=energy,
                drain=drain,
                residual=energy + drain,
                volts=peak[0],
                charge=peak[1],
                stored=peak[2],
                change=diff,
                error=err,
            )
        )
        print(
            method,
            q.n,
            nt,
            scale,
            sigma,
            tau,
            i,
            round(widths.min(), 5),
            round(err, 5),
            round(energy + drain, 5),
            flush=True,
        )
        if diff is not None and diff < 2.0e-4 and err < 0.001:
            return rows
        recent.append(resid.ravel())
        answers.append((ext + alpha * resid).ravel())
        recent, answers = recent[-4:], answers[-4:]
        a = np.stack(recent)
        K = a @ a.T
        inv = np.linalg.solve(K + np.max(K) * np.eye(len(a)) * 1.0e-6, np.ones(len(a)))
        weights = inv / inv.sum()
        ext = (weights @ np.array(answers)).reshape(ext.shape)
    raise ArithmeticError("unconverged electrostatic traction")


def batch(folder, large=False):
    mesh = (15, 20, 72, 36, 192) if large else MED
    q = setup(folder, mesh)
    attach(q, mesh)
    nt, scale, count = (72, 1.0, 24) if large else (48, 0.78, 12)
    options = [(False, np.inf, 58.0), (False, 0.1, 58.0), (False, 0.01, 58.0), (True, np.inf, 58.0)]
    if not large:
        options.extend([(False, np.inf, 30.0), (False, 0.1, 30.0)])
    return [
        relax(q, mesh[-1], nt, scale, count, tau, sigma, pressure=direct)
        for direct, tau, sigma in options
    ]


def publish(history):
    names = "arcs modes strips steps angles scale electric method density ms update minimum maximum area feedback work drain residual volts charge stored change error".split()
    sheet(
        "orbit-pull",
        "arcs modes strips steps angles scale frames method initial_uC_m2 lifetime_ms_zero_is_no_decay iteration min_mm max_mm swept_mm2 force_ratio work_uJ leakage_uJ residual_uJ voltage_V wall_pC storage_uJ change_mm relative_change",
        [[q[k] for k in names] for group in history for q in group],
    )
    save(
        "orbitPull",
        numbers([dict(q[-1], before=q[0]["minimum"], initialRatio=q[0]["feedback"]) for q in history]),
    )


if __name__ == "__main__":
    path = Path(sys.argv[1])
    publish(batch(path) + batch(path, True))
