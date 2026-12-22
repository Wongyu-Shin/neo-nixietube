"""Finite electrodes for the opposed-track readout. See mirror.py for units."""

from dataclasses import replace
import numpy as np
from scipy.fft import dctn, idctn
from scipy.sparse.linalg import LinearOperator, cg
import json
from .mirror import admittance, branch, SIDE, E0, Plate, ROOT, save


def layout(x, y, lead=1, slit=0.1):
    """Two pads with optional outgoing 0.6 mm traces. Outer metal is grounded."""
    x = np.abs(x)
    pad = (x > slit / 2) & (x < 8) & (abs(y) < 8)
    outline = (x < 8 + slit) & (abs(y) < 8 + slit)
    if lead:
        pad |= (abs(x - 4) < 0.3) & (lead * y >= 8)
        outline |= (abs(x - 4) < 0.3 + slit) & (lead * y >= 8)
    return pad, outline & ~pad


def mirror(p, dx, leads=(1, 1)):
    """Schur complement sampled only in the narrow slots around the traces.
    Use a matrix-free application of the symmetric Dirichlet-to-Neumann map.
    """
    n = round(2 * SIDE / dx)
    x = dx * (np.arange(n) + 0.5) - SIDE
    _, dy = np.meshgrid(x, x)
    w = np.array([x - p.shift, x])[:, None, :]
    vals = [layout(s, dy, lead, p.slit) for s, lead in zip(w, leads)]
    gaps = np.stack([s[1] for s in vals])
    drive = (np.stack([s[0] for s in vals]) & (w > 0)) * np.array(p.gain)[:, None, None]
    masks = np.nonzero(gaps)
    k = 2 * np.sin(np.arange(n) * np.pi / (2 * n)) / dx
    k = np.hypot(k[:, None], k)
    a, t, h, l, g = admittance(p, k)
    rear = np.array(p.backing)[:, None, None] * branch(k, 0.6, 1.0)[0]
    # Each row and column belongs to one of the two planes.
    m = rear + np.stack([a - t * t / (a + h), g - l * l / (a + h)])
    cross = -t * l / (a + h)

    def response(v):
        z = dctn(v, axes=(1, 2), norm="ortho")
        return idctn(m * z + cross * z[::-1], axes=(1, 2), norm="ortho")[masks]

    null = np.zeros_like(drive)

    def action(v):
        null[masks] = v
        return response(null)

    count = 0

    def iteration(_):
        nonlocal count
        count += 1

    b = -response(drive)
    op = LinearOperator((len(b), len(b)), matvec=action, dtype=float)
    result, info = cg(op, b, rtol=3.0e-9, atol=1.0e-12, maxiter=240, callback=iteration)
    assert info == 0
    residual = float(np.linalg.norm(action(result) - b) / np.linalg.norm(b))
    drive[masks] = result
    z = dctn(drive, axes=(1, 2), norm="ortho")
    u = (z[0] * t + z[1] * l) / (a + h)
    value = idctn(u, norm="ortho")
    f = E0 * idctn(t * z[0] - a * u, norm="ortho")
    return x, value, f, count, residual


def stats(res):
    x, val, f, iterations, residual = res
    dx = x[1] - x[0]
    W = val[abs(x) < 2, :].mean(axis=0)

    def diff(a):
        return float(np.interp(a, x, W) - np.interp(-a, x, W))

    return dict(
        center=diff(0.5),
        ratio=diff(1.0),
        max_fc=float(1e3 * abs(f[abs(x) < 2, :][:, abs(x) < 4]).sum() * dx**2),
        peak=float(max(np.abs(f.ravel())) * 1e3),
        min_weight=float(val.min()),
        max_weight=float(val.max()),
        steps=iterations,
        error=residual,
    )


def run():
    p = Plate()
    rows = []
    grids = {}
    configurations = {
        "nominal": (p, (1, 1)),
        "opposite": (p, (1, -1)),
        "air": (replace(p, b=0.025), (1, 1)),
        "match": (replace(p, b=0.025, a=1.10), (1, 1)),
        "shift": (replace(p, b=0.025, a=1.10, shift=0.05), (1, 1)),
        "top": (replace(p, gain=(1.0, 0.0)), (1, 1)),
        "legacy": (replace(p, a=9.0), (1, 1)),
        "epsilon": (replace(p, b=0.025, a=1.10, eps=7.0), (1, 1)),
    }
    for name, (p, leads) in configurations.items():
        for dx in [0.05, 0.025, 0.0125]:
            ans = mirror(p, dx, leads)
            r = stats(ans)
            rows.append(
                dict(
                    key=name,
                    dx=dx,
                    a=p.a,
                    eps=p.eps,
                    b=p.b,
                    shift=p.shift,
                    lower_lead=leads[1],
                    gain2=p.gain[1],
                    **r,
                )
            )
            print(name, dx, r["ratio"], r["max_fc"], r["steps"], r["error"], flush=True)

        def block(v):
            # Save averages in 0.25 mm squares (y then x).
            return v.reshape(96, -1, 96, round(0.25 / dx)).mean(axis=(1, 3))

        grids[name] = [
            np.round(block(val) * 1.0e4).astype(int).tolist()
            for val in [ans[1], ans[2] * 1.0e3]
        ]
    save("mirror-3d", rows)
    out = ROOT / "web/app/gallium/sign"
    (out / "corners.json").write_text(
        json.dumps(dict(rows=rows, maps=grids), separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    run()
