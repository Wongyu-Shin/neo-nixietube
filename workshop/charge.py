"""Axisymmetric field of the track exposed by a receding liquid conductor.

Linear, dry, insulating wall; no impressed voltage and no pre-existing charge.
The metal is a *floating* equipotential with integral charge -Q. A hypothetical
external, grounded pickup is only present in the 'pickup' comparison. The
outer zero boundary is moved for a truncation check. Geometry in millimetres.
"""

from dataclasses import dataclass
from math import pi, e, log1p
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from .column import BODY
from .meniscus import Pool
from .swirlcheck import sheet
from .wire import standard
from . import DATA, save
import json

EPS = 8.8541878128e-12
SOURCE = 1.0e-6  # unit stimulus, coulomb / m2
R = BODY.radius
TOP = 90.0


@dataclass
class Stroke:
    delta: float
    low: float
    hi: float
    arc: np.ndarray
    off: float
    at: float
    start: float


def case(i):
    sample = json.loads((DATA / "column.json").read_text())["transient"][i]
    low = BODY.height + sample["lowH"]
    hi = BODY.height + sample["highH"]
    pool = Pool(n=144)
    u = pool.solve(sample["low"], s=pool.R)
    assert abs(u["edge"] - sample["lowH"]) < 0.001
    x = np.r_[0.0, u["x"], R]
    z = np.r_[u["center"], u["y"], u["edge"]] + (low - u["edge"])
    first = np.where(np.array(sample["t"]) >= sample["on"])[0]
    edges = np.array(sample["line"])[first, -1] + BODY.height
    go = sample["t"][first[np.nonzero(edges < hi - 1.0e-5)[0][0]]]
    return Stroke(sample["edge"], low, hi, np.c_[x, z], sample["off"], sample["on"], go)


def domain(st, scale=1.0, reach=85.0, wall=2.0, port=False):
    """2-D conforming linear triangles. Exact boundaries at charge endpoints.
    Sealed top cap is a deliberate truncation, remote from the wet edge.
    """
    import gmsh as g

    g.initialize([], readConfigFiles=False)
    try:
        g.option.setNumber("General.Terminal", 0)
        g.option.setNumber("General.NumThreads", 1)
        g.model.add("wall")
        geo = g.model.geo
        line = geo.addLine
        arc = geo.addCircleArc

        def point(x, z):
            return geo.addPoint(float(x), float(z), 0.0)

        def face(edges):
            return geo.addPlaneSurface([geo.addCurveLoop(edges)])

        surf = [point(x, z) for x, z in st.arc]
        free = [line(a, b) for a, b in zip(surf, surf[1:])]
        up = point(R, st.hi)
        end = point(R, TOP)
        hi = point(0, TOP)
        charged = line(surf[-1], up)
        air = line(up, end)
        innerTop = line(end, hi)
        gas = face([*free, charged, air, innerTop, line(hi, surf[0])])
        top = point(0, TOP + wall)
        vert = point(R + wall, TOP + wall)
        bot = point(0, -wall)
        bulb = point(R + wall, R)
        centre = point(0, R)
        lo = point(0, 0)
        base = point(R, R)
        rear = line(hi, top)
        lid = line(vert, top)
        side = [vert, point(R + wall, st.hi + 1.0), point(R + wall, st.low - 1.0), bulb]
        shell = [line(a, b) for a, b in zip(side, side[1:])]
        outer = arc(bulb, centre, bot)
        bath = [arc(lo, centre, base), line(base, surf[-1])]
        glass = face([charged, air, innerTop, rear, -lid, *shell, outer, line(bot, lo), *bath])
        margin = [
            point(0, TOP + reach),
            point(reach, TOP + reach),
            point(reach, -reach),
            point(0, -reach),
        ]
        far = [line(a, b) for a, b in zip(margin, margin[1:])]
        outside = face(
            [line(top, margin[0]), *far, line(margin[-1], bot), -outer, *[-u for u in shell[::-1]], lid]
        )
        geo.synchronize()
        opts = g.option.setNumber
        for name in ["MeshSizeFromPoints", "MeshSizeFromCurvature", "MeshSizeExtendFromBoundary"]:
            opts("Mesh." + name, 0)
        mesh = g.model.mesh
        f = mesh.field.add("MathEval")
        # Subdivide the wall and entire gas wedge, including the triple point.
        size = 0.032 * min(1.0, st.delta / 0.75) * scale
        dist = f"Sqrt((x-{R})^2+(Max(0,Abs(y-{0.5 * (st.low + st.hi)})-{0.5 * st.delta}))^2)"
        mesh.field.setString(f, "F", f"Min({reach / 9}, {size}+{0.081 * scale}*{dist})")
        mesh.field.setAsBackgroundMesh(f)
        mesh.generate(2)
        ids, pos, _ = mesh.getNodes()
        pos = pos.reshape(-1, 3)[:, :2]
        take = np.full(int(ids.max()) + 1, -1, dtype=int)
        take[ids] = np.arange(len(ids))

        def nodes(tag, d=1):
            types, _, a = mesh.getElements(d, tag)
            assert len(types) == 1 and types[0] == d
            return take[a[0]].reshape(-1, d + 1)

        def on(tags):
            return np.unique(np.vstack([nodes(q) for q in tags]))

        tgas = nodes(gas, 2)
        tglass = nodes(glass, 2)
        tout = nodes(outside, 2)
        fixed = np.union1d(on(far), take[mesh.getNodes(0, centre)[0]])
        read = on([shell[1]])
        return dict(
            pos=pos,
            tri=np.vstack([tgas, tglass, tout]),
            ng=len(tgas),
            nw=len(tglass),
            bands=nodes(charged),
            metal=on(free + bath),
            ground=np.union1d(fixed, read) if port else fixed,
            read=read,
        )
    finally:
        g.finalize()


def solve(st, d, eps=4.6):
    pts = d["pos"]
    tri = d["tri"]
    gas = d["ng"]
    sigma = np.ones(len(tri))
    sigma[gas : gas + d["nw"]] = eps
    v = pts[tri]
    radius = v[:, :, 0].mean(axis=1)
    edges = np.roll(v, -1, axis=1) - np.roll(v, 1, axis=1)
    # Gradient of the three nodal hat functions (1/mm) on each element.
    area2 = edges[:, 1, 0] * edges[:, 2, 1] - edges[:, 1, 1] * edges[:, 2, 0]
    assert abs(area2).min() > 1.0e-14
    grad = np.stack([edges[:, :, 1], -edges[:, :, 0]], axis=2) / area2[:, None, None]
    # eps0 * int grad N_i.grad N_j 2 pi r dA, in farads.
    f = EPS * 1.0e-3 * pi * sigma * radius * abs(area2)
    k = (grad @ grad.transpose(0, 2, 1)) * f[:, None, None]
    # Tie all points of the conductor, then eliminate prescribed ground.
    metal = d["metal"]
    ids = np.ones(len(pts), dtype=int)
    ids[d["ground"]] = 0
    ids[metal] = 0
    lookup = np.cumsum(ids)
    lookup[metal] = lookup[-1] + 1
    lookup[d["ground"]] = 0
    n = int(lookup.max())
    left = np.repeat(tri, 3, axis=1).ravel()
    right = np.tile(tri, (1, 3)).ravel()
    mat = coo_matrix((k.ravel(), (lookup[left], lookup[right])), shape=(n + 1, n + 1)).tocsc()
    # Exact nodal charge for uniformly charged straight vertical segments.
    band = d["bands"]
    area = pi * R * st.delta * 2 * 1.0e-6
    q = area * SOURCE
    charge = np.abs(np.diff(pts[band, 1], axis=1)[:, 0]) * 1.0e-6 * pi * R * SOURCE
    rhs = np.zeros(len(pts))
    for side in band.T:
        np.add.at(rhs, side, charge)
    assert abs(sum(rhs) / q - 1.0) < 0.00001
    rhs *= q / sum(rhs)
    force = np.bincount(lookup, weights=rhs)
    force = np.pad(force, (0, n + 1 - len(force)))
    force[n] -= q
    phi = spsolve(mat[1:, 1:], force[1:])
    rel = phi[-1]
    pot = np.r_[0.0, phi][lookup]
    vnodes = pot[tri]
    reactions = np.bincount(tri.ravel(), weights=(k @ vnodes[:, :, None]).ravel(), minlength=len(pts))
    assert (
        abs(sum((reactions - rhs)[metal]) / q + 1.0) < 1.0e-7
        and abs(sum(reactions[d["ground"]]) / q) < 1.0e-7
    )
    pot -= rel
    energy = 0.5 * np.dot(rhs, pot)
    check = 0.5 * np.sum((vnodes[:, :, None] * k) * vnodes[:, None, :])
    assert abs(check / energy - 1) < 1.0e-7
    bandnodes = np.unique(band)
    track = np.c_[pts[bandnodes, 1] - st.low, pot[bandnodes]]
    track = track[track[:, 0].argsort()]
    t = tri[:gas]
    electric = -np.einsum("ni,nij->nj", pot[t], grad[:gas])
    # Smooth only over elements on the gas side of an interface.
    nodal = np.zeros_like(pts)
    weights = np.zeros(len(pts))
    for k in t.T:
        w = np.abs(area2[:gas])
        np.add.at(nodal, k, electric * w[:, None])
        np.add.at(weights, k, w)
    nodal /= np.where(weights == 0, 1.0, weights)[:, None]
    return dict(
        pot=pot,
        nodal=nodal,
        track=track,
        ener=energy * 1.0e12,
        pC=q * 1.0e12,
        volts=max(track[:, 1]),
        rel=rel,
        read_pC=sum(reactions[d["read"]]) * 1.0e12,
        rms=2 * energy / q,
        source=rhs,
    )


def paths(st, d, u, n=45, steps=360):
    """Trace gas lines toward the liquid from inside the positive band.
    Store a conservative series of ds and dV, stopping at the *first* wall.
    No line at the triple point. Do not count a return to the dielectric as
    an electron avalanche bridging the liquid and the exposed track.
    """
    import matplotlib.tri as tr

    a = d["pos"]
    gas = d["tri"][: d["ng"]]
    grid = tr.Triangulation(*a.T, triangles=gas)
    fx, fy, v = [tr.LinearTriInterpolator(grid, f) for f in [*u["nodal"].T, u["pot"]]]

    def direction(x):
        z = np.stack([f(*x.T).filled(np.nan) for f in [fx, fy]], axis=1)
        return z / np.hypot(*z.T)[:, None]

    def ok(x):
        boundary = np.interp(x[:, 0], *st.arc.T)
        return np.isfinite(x).all(axis=1) & (x[:, 1] > boundary) & (x[:, 0] < R)

    # March at constant arc steps with a midpoint correction. Locate the
    # intersection with the finite-element surface by bisection at the end.
    dx = st.delta / steps
    x = np.c_[np.full(n, R - 1.0e-8), np.linspace(st.low + 0.04 * st.delta, st.hi - 0.025 * st.delta, n)]
    seq = [x]
    alive = ok(x)
    for j in range(steps * 10):
        if not alive.any():
            break
        dr = direction(x)
        half = x + dr * dx * 0.5
        dr = np.where(ok(half)[:, None], direction(half), dr)
        end = x + dr * dx
        walk = ok(end)
        finish = alive & (~walk)
        if np.any(finish):
            lo = x[finish]
            hi = end[finish]
            for _ in range(19):
                mid = 0.5 * (lo + hi)
                hit = ok(mid)
                lo[hit] = mid[hit]
                hi[~hit] = mid[~hit]
            end[finish] = lo
        x = np.where(alive[:, None], end, x)
        assert np.isfinite(x).all()
        seq.append(x)
        alive &= walk
    paths = np.array(seq)
    volts = v(*paths.transpose(2, 0, 1)).filled(np.nan)
    accept = np.where((volts[-1] < 0.0001) & (~alive))[0]
    out = []
    for j in accept:
        p = paths[:, j]
        ds = np.hypot(*np.diff(p, axis=0).T)
        stop = np.count_nonzero(ds > 0)
        value = volts[: stop + 1, j]
        if not np.isfinite(value).all():
            continue
        dv = -np.diff(value)
        assert np.sum(abs(dv)) < 1.003 * value[0]
        out.append(dict(x=p[: stop + 1], v=value, ds=ds[:stop], dv=dv))
    return out


GASES = {"N2": (12.0, 342.0, 100.0, 600.0), "air": (15.0, 365.0, 100.0, 800.0)}


def sample_line(path, points=48):
    # Retain the potential drops, not just a mean field or geometric length.
    x = path["x"]
    length = np.r_[0.0, np.cumsum(path["ds"])]
    s = np.linspace(0.0, length[-1], points + 1)
    rr = np.interp(s, length, x[:, 0])
    zz = np.interp(s, length, x[:, 1])
    volts = np.interp(s, length, path["v"])
    return dict(mm=s[-1], V=volts[0], field=-np.diff(volts) * points * 10 / s[-1], xy=np.c_[rr, zz][::2])


def townsend(line, pressure, charge, gas="N2", gamma=0.01):
    """Local alpha model in V, cm, Torr. Return in-range contribution and
    a deliberately optimistic extrapolation where E/p is outside the fit.
    """
    A, B, lo, hi = GASES[gas]
    v = np.asarray(line["field"]) * charge / pressure
    ok = (v >= lo) & (v <= hi)
    inside = A * pressure * np.exp(-B / np.maximum(v, 0.01))
    upper = np.where(ok, inside, A * pressure * np.maximum(0.0, v) / (B * e))
    return dict(
        known=np.mean(inside * ok) * line["mm"] * 0.1,
        optimistic=np.mean(upper) * line["mm"] * 0.1,
        fraction=np.mean(ok),
        required=log1p(1.0 / gamma),
    )


def study(st, scale=0.65, wall=2.0, port=False, reach=85.0, eps=4.6, n=45, steps=360):
    d = domain(st, scale=scale, wall=wall, reach=reach, port=port)
    u = solve(st, d, eps)
    probed = paths(st, d, u, n=n, steps=steps)
    rows = [sample_line(p) for p in probed]
    stats = {k: u[k] for k in ("volts", "ener", "read_pC", "pC", "rel", "rms")}
    stats.update(
        count=len(rows),
        nodes=len(d["pos"]),
        probe=max(r["V"] for r in rows),
        long=max(r["mm"] for r in rows),
    )
    return stats, rows, u, d


def oxygen(pressure=4.0, ppm=1.0, days=30.0, thickness=0.5):
    # Maximum oxide equivalent from the gas initially trapped in 15.42 mL.
    # No replenishment, kinetic model or sticking probability is implied.
    volume = (20.0 - pi * R * R * (BODY.height - R / 3) * 0.001) * 1.0e-6
    area = pi * (R * 0.001) ** 2
    density = 5880.0
    molar = 0.18744
    RT = 8.314462618 * 298.15
    amount = pressure * (101325 / 760) * ppm * 1.0e-6 * volume / RT
    conversion = (2 / 3) * molar / density / area * 1.0e9
    air = thickness / conversion / 0.2095 * RT / (days * 86400.0) * 10.0
    return dict(nm=amount * conversion, mol=amount, max_air=air)


def run():
    paths_header = "case i t_off_s r_mm z_mm potential_V"
    samples = []
    meta = []
    summary = []
    convergence = []
    materials = []
    for i in [1, 2, 3]:
        st = case(i)
        for scale in [1.0, 0.65, 0.42, 0.28] if i == 2 else [1.0, 0.42]:
            nom, lines, u, d = study(st, scale=scale)
            upper = max(townsend(line, 16.0, 30.0)["known"] for line in lines)
            convergence.append([i, scale, nom["nodes"], nom["volts"], nom["ener"], nom["long"], upper])
            print(i, scale, nom["volts"], nom["long"], upper, flush=True)
            if scale != 0.42:
                continue
            compare, _, _, _ = study(st, port=True, scale=scale)
            record = dict(
                case=i,
                **nom,
                lines=lines,
                diff=st.delta,
                z=st.low,
                first=st.start,
                t=st.at,
                period=st.at + st.off,
                capQ=compare["read_pC"],
                capV=compare["volts"],
                wet=st.arc[::3],
                track=u["track"],
            )
            meta.append(record)
            for j, line in enumerate(lines):
                volts = line["V"] - np.r_[0.0, np.cumsum(line["field"])] * line["mm"] / (
                    10 * len(line["field"])
                )
                for (x, z), v in zip(line["xy"], volts[::2]):
                    samples.append([i, j, st.off, x, z, v])
            for name, (A, B, lo, hi) in GASES.items():
                for gamma in [0.001, 0.01, 0.1]:
                    need = log1p(1 / gamma)
                    floor = need * e * B / A
                    threshold = floor / nom["volts"]
                    summary.append(
                        [
                            i,
                            st.delta,
                            st.start - st.at,
                            name,
                            gamma,
                            floor,
                            threshold,
                            threshold * nom["pC"],
                            threshold * nom["ener"] * threshold * 1.0e-6,
                            threshold * abs(compare["read_pC"]),
                        ]
                    )
    for label, name, values in [
        ("outer_mm", "reach", [45.0, 85.0, 145.0]),
        ("glass_mm", "wall", [1.0, 1.5, 2.0, 2.5, 3.0]),
        ("glass_epsilon", "eps", [3.0, 4.6, 6.0]),
        ("path_seeds", "n", [23, 45, 89]),
        ("path_steps", "steps", [180, 360, 720]),
    ]:
        for val in values:
            st = case(2)
            nom, lines, u, d = study(st, scale=0.42, **{name: val})
            materials.append(
                [
                    label,
                    val,
                    nom["volts"],
                    nom["ener"],
                    nom["long"],
                    max(townsend(line, 16.0, 30.0)["known"] for line in lines),
                ]
            )
    sheet("track", paths_header, samples)
    sheet(
        "track-floor",
        "case swept_mm wait_after_off_s gas gamma V_min charge_min_uC_m2 pC stored_uJ pickup_pC_at_same_density",
        summary,
    )
    sheet(
        "track-mesh", "case size nodes V_max pJ longest_mm max_integral_16Torr_N2_30uC_m2", convergence
    )
    sheet("track-tests", "test value V_max pJ longest_mm max_integral_16Torr_N2_30uC_m2", materials)
    save("track", standard(dict(cases=meta, gas=GASES)))
    print(oxygen(), oxygen(ppm=209500.0))


if __name__ == "__main__":
    run()
