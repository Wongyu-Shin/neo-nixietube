"""Electron multiplication along the electrode-free glass rod.

No wire fixes the potential of the dielectric. Sample an instantaneous
surface-charge distribution. Use the existing atomic scattering data and
track 3D rays in an n-gonal approximation to the meridian field.
"""

from pathlib import Path
from dataclasses import dataclass, asdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
import os
import sys
from functools import lru_cache
import numpy as np
from .hebridge import compile_kernel, Transport, meridian, flux, borders, profile, launch, from_glass
from .wetcharge import Trace, frame
from .helium import write


@lru_cache(4)
def domain(work, j=73, tau=0.0, res=12, key="main", a=0.15, far=6.0):
    t = Trace.load(work, key)
    m, s, q, v = next(frame(t, j, a=a, res=res, taus=(tau,), far=far))
    width = t.cut(j)[1].max()
    assert v.min() > -1.0e-8
    d = meridian(
        s.xyz * 1.0e3,
        s.mesh[s.gas, ::-1],
        np.maximum(v, 0.0),
        s.metal,
        width,
        0.0,
        m["pC"],
        m["pJ"] * 1.0e-12,
        s.a * 1000,
    )
    psi, ratio = flux(d)
    metal, glass = borders(d, psi)
    d.update(psi=psi, ratio=ratio, surface=metal, glass=glass)
    return d


def starts(d, sign, lo, hi, n=64):
    """Launch over equal areas between the two meridian coordinates (µm)."""
    fraction = (np.arange(n) + 0.5) / n
    if sign < 0:
        return from_glass(d, lo + fraction * (hi - lo))
    line = d["metal"][:, :, 0].ravel()
    edges = np.unique(np.r_[lo, line[(line > lo) & (line < hi)], hi])
    mid = (edges[1:] + edges[:-1]) * 0.5
    normal = launch(d, mid)[:, 3]
    weights = np.r_[0.0, np.cumsum(np.diff(edges) * mid / normal)]
    return launch(d, np.interp(fraction * weights[-1], weights, edges))


@dataclass(frozen=True)
class Spec:
    sign: int = 1
    atom: str = "Ne"
    torr: float = 100.0
    q: float = 30.0
    key: str = "main"
    j: int = 73
    tau: float = 0.0
    n: int = 256
    blocks: int = 4
    sides: int = 48
    res: int = 16
    refine: int = 1
    far: float = 6.0
    mode: int = 0
    energy: float = 2.0
    split: int = 0


PRESSURES = (4, 20, 60, 100, 160, 300, 760)


def cases(group):
    def pair(**kw):
        for sign in (1, -1):
            yield Spec(sign=sign, **kw)

    if group == "front":
        for gas in ("Ne", "He"):
            for torr in PRESSURES:
                yield from pair(atom=gas, torr=torr)
    elif group == "charge":
        for torr in (4, 100, 760):
            for opts in (
                dict(q=10.0),
                dict(tau=0.1, j=67),
                dict(tau=0.01, j=20),
                dict(key="outer835", j=69),
            ):
                yield from pair(torr=torr, **opts, n=192, blocks=3)
    elif group == "bottle":
        for p in PRESSURES:
            for key, j in (("deep820", 78), ("space9f820", 62)):
                yield from pair(key=key, j=j, torr=p)
        for p in (4, 100, 760):
            for opts in (dict(q=10.0, j=78), dict(tau=0.1, j=72), dict(tau=0.01, j=23)):
                yield from pair(key="deep820", torr=p, **opts, n=192, blocks=3)
        for tau, j in ((0.1, 57), (0.01, 9)):
            yield from pair(key="space9f820", torr=100, tau=tau, j=j, n=192, blocks=3)
    elif group == "check":
        for opts in (
            dict(sides=96),
            dict(sides=24),
            dict(res=10),
            dict(res=24),
            dict(refine=2),
            dict(far=10.0),
            dict(mode=1),
            dict(split=1),
            dict(energy=0.5),
            dict(energy=5.0),
        ):
            yield from pair(**opts, n=192, blocks=3)
    else:
        raise KeyError(group)


GROUPS = ("front", "charge", "check", "bottle")


def source_hash():
    # Work directory may be reused across experiments. Invalidate stale draws.
    h = sha256()
    for f in (
        "stemgas.py",
        "stemfield.py",
        "wetcharge.py",
        "strand.py",
        "hebridge.py",
        "helium.py",
        "heflight.cpp",
        "contact.py",
        "annulus.py",
    ):
        h.update(Path(__file__).with_name(f).read_bytes())
    return h.hexdigest()[:12]


def idx(spec, block):
    return sha256(json.dumps([asdict(spec), block], sort_keys=True).encode()).hexdigest()


def path(work, version, spec, block):
    key = spec.key
    model = sha256((work / "stem" / (key + ".npz")).read_bytes()).hexdigest()[:12]
    return work / "stemgas" / (version + "-" + model + "-" + idx(spec, block)[:14] + ".npz")


def limits(d, spec):
    if spec.sign < 0:
        return np.linspace(0.0, d["delta"] * 1.0e3, 1 + 16 * spec.refine)
    r = d["radius"]
    x = np.r_[
        r + np.arange(0, 600, 50),
        750.0,
        875.0,
        1050.0,
        1300.0,
        1650.0,
        2100.0,
        2700.0,
        3450.0,
        4400.0,
        d["surface"][-1, 0],
    ]
    assert np.all(np.diff(x) > 0.0)
    z = np.arange(len(x))
    return np.interp(np.arange((len(x) - 1) * spec.refine + 1) / spec.refine, z, x)


def flux_lines(d, edges, sign):
    # The ion follows a flux contour from its actual collision coordinate.
    # clip to the monotone exposed part. Repeated endpoints encode empty bins.
    boundary = profile(d, sign)
    labels = np.interp(edges, *boundary.T)
    assert np.all(np.diff(labels) >= 0)
    pts = d["pts"][d["tri"]]
    P = np.concatenate([pts, np.ones((*pts.shape[:2], 1))], 2)
    b = d["psi"][d["tri"]]
    gradient = np.linalg.solve(P, b[:, :, None])[:, :, 0]
    np.testing.assert_allclose((P @ gradient[:, :, None])[:, :, 0], b, atol=1.0e-8)
    return gradient, labels


@lru_cache(8)
def field(work, spec):
    d = domain(work, spec.j, spec.tau, spec.res, spec.key, far=spec.far)
    edges = limits(d, spec)
    lines = flux_lines(d, edges, spec.sign)
    cells = d["cells"]
    if spec.sign < 0:
        cells = cells.copy()
        # Multiplication by the negative charge reverses extrema.
        cells[:, 3] = d["phi"][d["tri"]].min(1)
    return d, edges, lines, cells


@lru_cache(4)
def kernel(work, atom):
    return Transport(work / "stemgas", atom=atom)


def simulate(work, spec, block):
    sample = kernel(work, spec.atom)
    base = Spec(
        sign=spec.sign,
        key=spec.key,
        j=spec.j,
        tau=spec.tau,
        res=spec.res,
        refine=spec.refine,
        far=spec.far,
    )
    d, edges, lines, cells = field(work, base)
    info = []
    n = len(edges) - 1
    mat = np.zeros((n, n + 1))
    density = np.zeros((80, 80), dtype=np.uint64)
    offspring = np.zeros((n, spec.n, n + 1), dtype=np.uint32)
    seed = int(idx(spec, block)[:15], 16)
    for i, (lo, hi) in enumerate(zip(edges, edges[1:])):
        start = starts(d, spec.sign, lo, hi)
        score, _, landing, image = sample.run(
            spec.sign * spec.q,
            n=spec.n,
            seed=seed + i,
            energy=spec.energy,
            density=spec.torr / 760,
            mode=spec.mode,
            share=spec.split,
            cells=cells,
            start=start,
            sides=spec.sides,
            flux_lines=lines,
        )
        offspring[i] = landing
        mat[i] = landing.sum(0)
        assert mat[i].sum() == score[:, 0].sum()
        density += image
        info.append(
            [
                *score[:, :9].mean(0),
                score[:, 9].max(),
                score[:, 10].max(),
                np.mean(score[:, 0] > 0),
                np.mean(score[:, 0] ** 2),
            ]
        )
    return dict(
        offspring=offspring,
        matrix=mat / spec.n,
        edges=edges,
        info=info,
        density=density,
        ratio=d["ratio"],
        potential=d["phi"].max() * spec.q,
    )


def one(task):
    work, ver, c, j = task
    dest = path(work, ver, c, j)
    if dest.is_file():
        return
    raw = simulate(work, c, j)
    tmp = dest.with_suffix(".tmp.npz")
    np.savez(tmp, **raw)
    tmp.replace(dest)
    gain = max(abs(np.linalg.eigvals(raw["matrix"][:, :-1])))
    print(
        f"{c.atom} {c.sign:+d} {c.torr:g} {c.key} {c.q:g} {c.tau:g} {c.sides} {c.res} {c.refine} {j} {gain:.5g}",
        flush=True,
    )


def run(work, groups=GROUPS):
    out = work / "stemgas"
    out.mkdir(exist_ok=True, parents=True)
    compile_kernel(out)
    write(work, out)
    ver = source_hash()
    jobs = [(work, ver, c, j) for group in groups for c in cases(group) for j in range(c.blocks)]
    print(ver, len(jobs), flush=True)
    with ThreadPoolExecutor(max_workers=int(os.environ.get("GAS_WORKERS", "5"))) as t:
        list(t.map(one, jobs))


if __name__ == "__main__":
    run(Path(sys.argv[1]), sys.argv[2:] or GROUPS)
