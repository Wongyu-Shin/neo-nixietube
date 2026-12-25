"""Static Maxwell traction sensitivity of the receding free surface.

A thought experiment conditional on charging the entire uncovered band.
The upper limit of the band is fixed at the uncharged advancing edge.
The receding angle and angular speed are held fixed. The surface pressure
does not include a line force, oxide fracture or electrochemical changes.
"""

from dataclasses import replace
import json
import numpy as np

from .charge import case, domain, solve, EPS, R, DATA
from .meniscus import Pool


class LoadedPool(Pool):
    def pressure(self, speed, shape="solid"):
        return super().pressure(speed, shape) + self.traction


def projected(pool, d, u):
    """Gas traction per squared µC/m², averaged on horizontal annuli.
    The vertical projection of n dA is r dr dθ, including on a sloped face.
    """
    tri = d["tri"][: d["ng"]]
    boundary = np.isin(tri, d["metal"])
    keep = boundary.sum(axis=1) == 2
    faces = tri[keep]
    points = d["pos"][faces]
    phi = u["pot"][faces]
    field = (
        np.linalg.solve(points[:, 1:] - points[:, :1], (phi[:, 1:] - phi[:, :1])[:, :, None])[:, :, 0]
        * 1.0e3
    )
    press = EPS * 0.5 * np.sum(field**2, axis=1)
    ends = np.sort(points[:, :, 0][boundary[keep]].reshape((-1, 2)), axis=1) ** 2
    sort = ends[:, 0].argsort()
    a, b = ends[sort].T
    np.testing.assert_allclose(a[1:], b[:-1], atol=1.0e-9)
    np.testing.assert_allclose([a[0], b[-1]], [0, R * R], atol=1.0e-9)
    x = (pool.faces * 1.0e3) ** 2
    total = np.r_[0.0, np.cumsum(press[sort] * (b - a))]
    avg = np.diff(np.interp(x, np.r_[0.0, b], total)) / np.diff(x)
    np.testing.assert_allclose(np.average(avg, weights=pool.area), total[-1] / R**2)
    return avg


def warp(mesh, reference, current):
    """Keep connectivity fixed so remeshing noise cannot drive the iteration."""
    points = mesh["pos"].copy()
    x, y = points.T
    z = np.interp(x, *reference.arc.T)
    dz = np.interp(x, *current.arc.T) - z
    # At r=R the upper edge of the charge and both ends of the wet edge
    # stay on the wall. The outer wall is fixed. Elsewhere the displacement
    # is tapered linearly to zero up and down from the original surface.
    y += (
        dz
        * np.clip(1.0 - abs(y - z) / reference.delta, 0.0, 1.0)
        * np.clip((R + 2.0 - x) / 2.0, 0.0, 1.0)
    )

    def areas(a):
        p = a[mesh["tri"]]
        u, v = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
        return u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]

    assert np.min(areas(points) / areas(mesh["pos"])) > 0.4
    return dict(mesh, pos=points)


def loaded(density, scale=0.42, n=144, tolerance=2.0e-6, quiet=True):
    pool = LoadedPool(n=n)
    speed = json.loads((DATA / "column.json").read_text())["transient"][2]["low"]
    pool.traction = np.zeros(n)
    empty = pool.solve(speed, s=pool.R)
    st = case(2)
    origin = st.low - empty["edge"]
    base = st.delta

    # Keep the reference height identical, even when refining capillary cells.
    def profile(state):
        low = origin + state["edge"]
        arc = np.c_[
            np.r_[0.0, state["x"], R], origin + np.r_[state["center"], state["y"], state["edge"]]
        ]
        return replace(st, low=low, delta=st.hi - low, arc=arc)

    reference = st = profile(empty)
    if density:
        mesh = domain(st, scale=scale)
    for i in range(20):
        if density:
            d = warp(mesh, reference, st)
            u = solve(st, d)
            pool.traction = projected(pool, d, u) * density**2
        state = pool.solve(speed, s=pool.R)
        result = profile(state)
        error = np.max(abs(st.arc[:, 1] - result.arc[:, 1]))
        if not quiet:
            print(i, st.delta, state["edge"], pool.traction.max(), error, flush=True)
        st = result
        if error < tolerance:
            break
        if st.delta <= 0:
            raise ArithmeticError("swept track vanished")
    else:
        raise ArithmeticError("Maxwell iteration did not converge")
    return st, dict(
        q=density,
        scale=scale,
        cells=n,
        steps=i + 1,
        delta=st.delta,
        rise=base - st.delta,
        error=error,
        mean=np.average(pool.traction, weights=pool.area),
        edge=pool.traction[-1],
        centre=state["center"] - empty["center"],
    )
