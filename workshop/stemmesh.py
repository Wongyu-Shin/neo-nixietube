"""Reconstruct the connected free surface, including its displaced inner edge.

The 2D section knows about the hole in the metal, while long waves come from
the original cup. Enforce arc averages and volume after interpolation. Mirror
the half surface exactly. Coordinates in mm, height above the inner floor.
"""

from pathlib import Path
from types import SimpleNamespace
import sys
import numpy as np
from . import PLANS
from .annulus import Section
from .localcap import full, observed


def shapes(q, s, count):
    T, D, P = observed(q, s.x, s.a, count)
    H, b, U = full(s, count)
    r = np.minimum(abs(s.xy) * 0.001, q.x[-1])
    m = np.clip(np.searchsorted(q.x, r, side="right") - 1, 0, len(q.x) - 2)
    f = (r - q.x[m]) / (q.x[m + 1] - q.x[m])
    modes = q.modes[:, m] * (1.0 - f[:, None]) + q.modes[:, m + 1] * f[:, None]
    projection = np.cos(np.outer(np.angle(s.xy), np.arange(q.n)))
    W = (projection[:, :, None] * modes.transpose(1, 0, 2)).reshape(s.n, q.n * q.l)
    # Interpolate the arc moments without shifting the trace on the outer wall.
    W += U @ np.linalg.solve(H, T - b.T @ W)
    np.testing.assert_allclose(b.T @ W, T, atol=1.0e-10)
    local = U - W @ D.T
    np.testing.assert_allclose(b.T @ local, H - P, atol=1.0e-10)
    return W, local, b


def compute(path, key="main"):
    file = "state.npz" if key == "main" else f"state-{key}.npz"
    with np.load(path / "stem" / file) as m:
        modes, freq, x, h = (m[k] for k in ("modes", "freq", "x", "h"))
    q = SimpleNamespace(x=x, modes=modes, freq=freq, n=len(modes), l=modes.shape[-1])
    with np.load(path / "stem" / (key + ".npz")) as d:
        raw, line, force = (d[k] for k in ("raw", "line", "angular"))
    s = Section(level=2.0)
    W, L, b = shapes(q, s, line.shape[1])
    z0 = (h.reshape(len(h), -1) @ W.T - raw @ L.T) * 1.0e3
    # Remove only the volume residual. This shape vanishes on both edges.
    adjust = (1.0 - (abs(s.xy) / s.cup) ** 2) * (1.0 - (s.a / s.radius) ** 2)
    adjust[s.border] = 0.0
    err = np.outer(z0 @ s.vol, adjust / (adjust @ s.vol))
    z = z0 - err
    np.testing.assert_allclose(z @ b, line, atol=1.0e-8)
    z += s.rest
    residual = max(abs(z @ s.vol - s.volume))
    assert residual < 1.0e-8 and z[:, s.inner].min() > s.lower
    return (
        s,
        z,
        force,
        dict(
            points=s.n,
            faces=len(s.t),
            change=np.max(abs(err)),
            error=residual * 2,
            heightMin=z.min(),
            heightMax=z.max(),
            low=z[:, s.inner].min(),
            high=z[:, s.inner].max(),
            wall=np.ptp(z[:, s.outer], axis=0).max(),
        ),
    )


def export(work):
    s, z, force, summary = compute(work)
    assert z.shape == (576, s.n)
    surf = z[288::3]
    faces = s.t  # same connectivity on both sides of the mirror
    PLANS.mkdir(parents=True, exist_ok=True)
    np.vstack((s.p.T, surf)).astype("<f4").tofile(PLANS / "fiber-surface.f32")
    np.r_[len(s.p), len(s.inner), len(s.outer), s.inner, s.outer, faces.ravel()].astype("<u4").tofile(
        PLANS / "fiber-mesh.u32"
    )
    np.testing.assert_allclose(surf.astype("<f4") @ s.vol, s.volume, rtol=0, atol=2.0e-5)
    print(summary)
    return s, z, force, summary


if __name__ == "__main__":
    export(Path(sys.argv[1]))
