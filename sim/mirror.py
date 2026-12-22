"""Read a dry glass track between opposed charge pickups.

D is an electric potential discontinuity across the track, not a second
sheet of net charge. Dimensions mm, pC and V. The signed reading is MINUS
the integrated charge change of the collecting conductor. The third
coordinate across the strip is integrated out. This is for a separate,
stationary measurement after the metal leaves, not a discharge geometry.
"""

from dataclasses import dataclass, replace
from pathlib import Path
import csv, json
import numpy as np
from scipy.fft import dct, idct
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

ROOT = Path(__file__).resolve().parents[1]
E0 = 0.0088541878188  # pF/mm
SIDE = 12.0
Y = 4.0  # width of the test track


@dataclass(frozen=True)
class Plate:
    a: float = 1.0  # air above the surface
    d: float = 1.0  # glass below the surface
    eps: float = 4.6
    b: float = 0.0  # extra layer between glass and lower conductor
    eb: float = 1.0
    slit: float = 0.1
    shift: float = 0.0  # lateral displacement of the upper board
    backing: tuple[float, float] = (4.6, 1.0)
    gain: tuple[float, float] = (1.0, 1.0)


def branch(k, h, e):
    """Map potentials at either face to outward potential derivatives times ε."""
    z = k * h
    # No overflow on the fine grid. k may be zero.
    v = 1 / np.where(z > 0, np.tanh(z), 1.0)
    w = 2 * np.exp(-z) / np.where(z > 0, -np.expm1(-2 * z), 1.0)
    return np.where(z > 0, k * v, 1 / h) * e, np.where(z > 0, k * w, 1 / h) * e


def admittance(p, k):
    a, t = branch(k, p.a, 1.0)
    h, l = branch(k, p.d, p.eps)
    g = h
    if p.b:
        b, m = branch(k, p.b, p.eb)
        h, l, g = h - l**2 / (h + b), l * m / (h + b), b - m**2 / (h + b)
    return a, t, h, l, g


def signal(p, k):
    """Harmonic of the two planes before integration over finite pads.
    Returns coefficients for real charge and for a voltage discontinuity.
    """
    a, t, h, l, _ = admittance(p, k)
    u = p.gain[0] * np.exp(1j * k * p.shift) * t
    v = p.gain[1] * l
    return (u + v) / (a + h), E0 * (u * h - v * a) / (a + h)


def geometry(p, x):
    x = np.stack([x - p.shift, x])
    # Boundary made up of left and right pads and grounded side guards.
    edges = np.abs(x)
    clear = (edges < p.slit / 2) | ((edges > 8) & (edges < 8 + p.slit))
    return clear, (x >= 0) & (edges < 8)


def solve(p, dx=0.0125):
    """Two-dimensional weighting potential at a split interface.

    Each vertical layer is solved exactly. A cell-centred difference in x
    uses an even (no-flux) end reflection. Each open slot is a window to
    a region of specified permittivity ending at a grounded screen 0.6 mm
    behind the zero-thickness metal. Solve for its unknown potentials by
    matching fluxes. Model A sets the flux from behind both slots to zero.
    """
    n = int(round(2 * SIDE / dx))
    x = (np.arange(n) + 0.5) * dx - SIDE
    k = 2 * np.sin(np.arange(n) * np.pi / (2 * n)) / dx
    a, t, h, l, g = admittance(p, k)
    back = np.array(p.backing)[:, None] * branch(k, 0.6, 1.0)[0]
    open_slot, right = geometry(p, x)
    index = np.where(open_slot.ravel())[0]
    fixed = (right & ~open_slot) * np.array(p.gain)[:, None]

    def amplitudes(v):
        w = dct(v, type=2, norm="ortho")
        return w, (t * w[..., 0, :] + l * w[..., 1, :]) / (a + h)

    def residual(v):
        w, s = amplitudes(v)
        out = (np.array([a, g]) + back) * w - np.array([t, l]) * s[..., None, :]
        return idct(out, type=2, norm="ortho").reshape((-1, n * 2))[:, index]

    if len(index):
        # The response is Toeplitz plus Hankel. Build columns in batches
        # so a fine grid does not need a dense full-domain matrix.
        matrix = []
        for part in np.array_split(index, (len(index) + 31) // 32):
            basis = np.zeros((len(part), 2 * n))
            basis[np.arange(len(part)), part] = 1.0
            matrix.append(residual(basis.reshape(-1, 2, n)))
        matrix = np.vstack(matrix).T
        fixed.ravel()[index] = np.linalg.solve(matrix, -residual(fixed).ravel())
        assert abs(residual(fixed)).max() < 1e-9
    w, s = amplitudes(fixed)
    value = idct(s, norm="ortho")
    dipole = E0 * idct(t * w[0] - a * s, norm="ortho")
    return x, value, dipole


def finite_volume(p, dx):
    """Independent, fully meshed 2-D finite-volume check of the boundary model."""

    def size(d):
        n = round(d / dx)
        assert abs(n * dx - d) < 1.0e-9
        return n

    nx = size(2 * SIDE)
    x = (0.5 + np.arange(nx)) * dx - SIDE
    ntop, nglass, nback, nend = map(size, (p.a, p.d, p.b, 0.6))
    e = np.repeat(
        [p.backing[0], 1.0, p.eps, p.eb, p.backing[1]],
        [nend, ntop, nglass, nback, nend],
    )
    assert e.min() > 0
    nz = len(e)
    cells = np.arange(nx * nz).reshape(nz, nx)
    gx = np.broadcast_to(e[:, None], (nz, nx - 1))
    gz = np.broadcast_to(2.0 / (1 / e[1:] + 1 / e[:-1])[:, None], (nz - 1, nx)).copy()
    diag = np.zeros((nz, nx))
    source = np.zeros_like(diag)
    diag[0] = 2 * e[0]
    diag[-1] = 2 * e[-1]
    opens, right = geometry(p, x)
    for face, i in enumerate([nend, nz - nend]):
        use = ~opens[face]
        gz[i - 1, use] = 0
        for level in [i - 1, i]:
            diag[level, use] += 2 * e[level]
            source[level, use] += 2 * e[level] * right[face, use] * p.gain[face]
    row = np.r_[cells[:, :-1].ravel(), cells[:-1].ravel()]
    col = np.r_[cells[:, 1:].ravel(), cells[1:].ravel()]
    y = np.r_[gx.ravel(), gz.ravel()]
    inc = lambda v: np.bincount(v, weights=y, minlength=nx * nz)
    m = coo_matrix((-y, (row, col)), shape=(nz * nx, nz * nx)).tocsr()
    m = m + m.T
    m.setdiag(diag.ravel() + inc(row) + inc(col))
    v = spsolve(m.tocsc(), source.ravel()).reshape(nz, nx)
    j = nend + ntop
    value = (v[j - 1] + p.eps * v[j]) / (1 + p.eps)
    dipole = E0 * (v[j - 1] - v[j]) * 2 * p.eps / (1 + p.eps) / dx
    return x, value, dipole


def bound_stats(x, w, f):
    dx = x[1] - x[0]
    select = abs(x) <= 4
    return dict(
        center=float(np.interp(0.5, x, w) - np.interp(-0.5, x, w)),
        ratio=float(np.interp(1.0, x, w) - np.interp(-1.0, x, w)),
        max_fc=float(1000 * Y * dx * np.sum(abs(f[select]))),
        min_weight=float(min(w)),
        max_weight=float(max(w)),
    )


def cases():
    ideal = Plate(slit=0.0)
    ref = Plate()
    return dict(
        ideal=ideal,
        top=replace(ref, gain=(1.0, 0.0)),
        closed=replace(ref, backing=(0.0, 0.0)),
        nominal=ref,
        wider=replace(ref, slit=0.2),
        height=replace(ref, a=1.05),
        shift=replace(ref, shift=0.05),
        air=replace(ref, b=0.025),
        film=replace(ref, b=0.025, eb=3.0),
        gain=replace(ref, gain=(1.0, 0.99)),
        both=replace(ref, a=1.05, shift=0.05, b=0.025, eb=3.0, gain=(1.0, 0.99)),
        matched=replace(ref, a=1.10, b=0.025),
    )


def save(name, rows):
    with (ROOT / "web/public/lab" / ("metal-" + name + ".csv")).open(
        "w", newline=""
    ) as out:
        dest = csv.DictWriter(out, list(rows[0]))
        dest.writeheader()
        dest.writerows(rows)


def run():
    rows = []
    profiles = {}
    for name, p in cases().items():
        for dx in [0.025, 0.0125, 0.00625, 0.003125]:
            x, v, f = solve(p, dx)
            item = dict(
                key=name,
                dx=dx,
                a=p.a,
                d=p.d,
                eps=p.eps,
                b=p.b,
                eb=p.eb,
                slit=p.slit,
                shift=p.shift,
                env1=p.backing[0],
                env2=p.backing[1],
                gain1=p.gain[0],
                gain2=p.gain[1],
                **bound_stats(x, v, f),
            )
            rows.append(item)
        pos = np.linspace(-4.0, 4.0, 321)
        profiles[name] = [
            np.interp(pos, x, q).round(10).tolist() for q in [v, 1000 * f]
        ]
        print(
            name,
            *[round(item[k], 7) for k in ["center", "ratio", "max_fc"]],
            flush=True,
        )
    checks = []
    for name in ["nominal", "shift", "air", "both"]:
        p = cases()[name]
        for dx in [0.025, 0.0125]:
            x, v, f = solve(p, dx)
            x, b, g = finite_volume(p, dx)
            stats = bound_stats(x, b, g)
            checks.append(
                dict(
                    key=name,
                    dx=dx,
                    weight=float(max(abs(v - b))),
                    field=float(max(abs(f - g))) * 1000,
                    **stats,
                )
            )
            print(checks[-1], flush=True)
    save("mirror", rows)
    save("mirror-check", checks)
    out = ROOT / "web/app/gallium/sign"
    out.mkdir(exist_ok=True)
    (out / "sweep.json").write_text(
        json.dumps(
            dict(rows=rows, checks=checks, profiles=profiles), separators=(",", ":")
        )
        + "\n"
    )


if __name__ == "__main__":
    run()
