from .shell_field import EPS
from .shell_files import save, table, K
import numpy as np
from .shell_surface import Resolution, Cell, Vessel, Basis, Pair
from .shell_plane import Plane
from .shell_relay import reflection, port, transfer, fixed

COARSE = Resolution(14, 4, 72, 7, Basis(29, 160, 6, 4, 3, 2048))
THIN = Resolution(44, 10, 201, 14, Basis(84, 570, 12, 8, 5, 6144))
FINE = Resolution(60, 12, 270, 15, Basis(120, 765, 14, 10, 6, 8192))
STEP = Resolution(36, 6, 175, 11, Basis(76, 376, 8, 6, 4, 4096))
TEST = Resolution(48, 8, 229, 13, Basis(100, 510, 10, 6, 5, 6144))
HIGH = Resolution(62, 8, 286, 14, Basis(128, 678, 10, 6, 5, 8192))

WIDE = Vessel(wall=0.05, gap=0.042)
EYES = Pair(0.95, 0.23)


def radial(cells, name, base, z):
    s = base.shape(z[:-1])
    m, ell = base.mesh.columns(base.mesh.degree, base.mesh.side)
    h = (base.tip @ s.coeff - 1) * base.v.a * 1e3
    cells[name] = dict(
        a=base.v.a,
        ell=base.v.orbit,
        wall=base.v.wall,
        gap=base.v.gap,
        r=base.pair.arc,
        space=base.pair.space,
        charge=100 * np.sqrt(z[-1]),
        sd=base.sd,
        depth=h,
        flat=isinstance(base, Plane),
        coeff=[
            [int(i), int(j), round(float(y), 13)]
            for i, j, y in zip(m, ell, s.coeff, strict=True)
            if abs(y) > 5e-14
        ],
    )


def shapes():
    cells = {}
    a = Cell(mesh=TEST)
    z = None
    for h in [0, 5, 10, 15, 20, 25, 30, 35, 38, 40, 40.6, 42]:
        z = a.step(h, z)
        radial(cells, "point" + str(int(np.round(h * 10))), a, z)
    for name, cls, wall in [
        ("wide", Cell, 0.05),
        ("early", Plane, 0.05),
        ("sheet", Plane, 0.145),
    ]:
        b = cls(Vessel(wall=wall, gap=0.042), EYES, 1.25, -1.0, THIN)
        for q in (0.0, 60.0, 100.0):
            z = fixed(b, q)
            radial(cells, name + str(int(q)), b, z)
    return cells


def reaction(base, z):
    """Normal stress integrated with the vector area of the distorted surface."""
    f = base
    s, e = f.residual(z, 0.0, True)
    q2 = z[-1] * 1.0e4
    xi = f.h[1] / np.sqrt(3)
    weights = s.radius**2 * xi + s.radius * s.dt * np.sqrt(np.maximum(1 - xi**2, 0.0))
    normal = 4 * np.pi * f.v.a**2 * np.dot(e.pressure * f.w, weights) * q2
    vol = np.abs(f.w @ (s.radius**3) - 1)
    cm = np.max(abs(f.h[f.fixed[1:]] @ (f.w * s.radius**4)))
    # Exact polar point, which is absent on the Legendre grid.
    a = f.tip @ s.coeff
    m, ell = f.mesh.columns(f.mesh.modes.order, f.mesh.modes.ms)
    y = (m == 0) * np.sqrt(2 * ell + 1)
    term = e.moments[:-1, 0] * (f.ell + 1) * f.scale / a ** (f.ell + 1)
    term -= e.incident[:-1, 0] * f.ell * a**f.ell
    ef = term @ y / (f.v.unit * f.v.a * a)
    p = 0.5e-3 * f.v.liquid * EPS * ef**2 * q2
    gap = (1 - a) * f.v.a + f.v.gap
    dz = f.v.a + f.v.gap - f.v.a * xi * s.radius
    if not isinstance(f, Plane):
        dz = f.v.inside - np.sqrt(
            f.v.orbit**2
            + (f.v.a * s.radius) ** 2
            + 2 * f.v.orbit * f.v.a * s.radius * xi
        )
    return dict(
        h=(a - 1) * 1000 * f.v.a,
        room=min(gap, dz.min()) * 1e3,
        traction=normal,
        peak=max(p, e.pressure.max() * q2),
        field=ef * np.sqrt(q2) / 1000,
        extra=(s.area - 1) * f.energy / 1.0e3,
        volume=vol,
        centre=cm,
        energy=(e.voltage[0] + e.incident[-1, 0] * f.wall / f.v.unit) * q2 * 0.5e-3,
    )


def contexts(f, eps=1.0e-4):
    return reflection(f), reflection(f, -eps), reflection(f, eps)


def entry(f, z, views=None):
    main, lo, hi = views or contexts(f)
    r = port(main, transfer(f, main, z), lo, hi)
    r.update(reaction(f, z))
    r["eta"] = r["kSlow"] / K
    r["added"] = r["relaxed"] ** 2 / (0.1 * K) - r["slow"]
    return r


def folds():
    hs = (
        0,
        1,
        2,
        5,
        8,
        10,
        12,
        15,
        18,
        20,
        24,
        26,
        28,
        30,
        32,
        34,
        35,
        36,
        37,
        38,
        39,
        39.5,
        40,
        40.3,
        40.5,
        40.6,
        40.7,
        40.8,
        41,
        41.5,
        42,
        43,
    )
    chain = []
    series = []
    for tag, mesh in (
        ("short", COARSE),
        ("medium", STEP),
        ("main", TEST),
        ("high", HIGH),
    ):
        f = Cell(mesh=mesh)
        z = None
        use = hs if tag == "main" else (5, 25, 35, 40, 40.6, 40.7, 41, 43)
        states = []
        views = contexts(f) if tag == "main" else None
        for h in use:
            z = f.step(h, z)
            eigen, skew = f.slope(z)
            s, e = f.residual(z, h, True)
            m, ell = mesh.columns(mesh.degree, mesh.side)
            q = np.sqrt(z[-1]) * 100
            residual = np.max(abs(e.surface[0] - e.voltage[0])) * q
            delta = np.max(abs((s.coeff * (m > 0)) @ f.h)) * f.v.a * 1.0e3
            v = dict(
                name=tag,
                h=h,
                q=q,
                minEig=eigen[0],
                second=eigen[1],
                skew=skew,
                mv=residual * 1e3,
                side=delta,
            )
            series.append(v)
            states.append(z)
            if views:
                r = entry(f, z, views)
                chain.append(dict(nominal=h, side=delta, skew=skew, **r))
        from scipy.optimize import brentq

        def eig(h):
            return f.slope(f.step(h, states[-4]))[0][0]

        bend = brentq(eig, 36, 42.8, xtol=5.0e-5)
        z = f.step(bend, states[-4])
        row = summary(f, z, bend, tag)
        print("fold", row, flush=True)
        yield tag, mesh, chain, series, row


def summary(f, z, h, tag):
    s, e = f.residual(z, h, True)
    eig, skew = f.slope(z)
    q = np.sqrt(z[-1]) * 100
    return dict(
        name=tag,
        h=h,
        q=q,
        minEig=eig[0],
        second=eig[1],
        skew=skew,
        mv=np.max(abs(e.surface[0] - e.voltage[0])) * q * 1e3,
    )


def equilibria():
    meshlist = {}
    answers = []
    for tag, mesh, chain, series, row in folds():
        meshlist[tag] = mesh
        answers.append(row)
    axis = []
    from .shell_shape import Branch, Mesh

    for n, m in [(18, 40), (30, 68), (44, 96)]:
        simple = Branch(mesh=Mesh(n, 20, 2 * (m + 23), Basis(m, m * 5, 8, 5, 4, 4096)))
        z = None
        for h in [5, 20, 35, 40, 40.6, 40.7, 41, 42]:
            z = simple.step(h, z)
            axis.append(dict(h=h, order=m, degree=n, q=100 * np.sqrt(z[-1])))
    save(
        "fold",
        dict(
            curves=chain, meshes=meshlist, levels=series, roots=answers, axis=axis, K=K
        ),
    )
    table("fold", chain)
    table("fold-check", series)
    table("axis", axis)


if __name__ == "__main__":
    save("shapes", shapes(), 13)
    equilibria()
