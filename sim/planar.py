"""Pre-breakdown electrostatics of the actual P10 outlines.

Cell-centred finite differences in a uniform gas, zero normal exterior flux.
Eliminate the free grid analytically using 2-D cosine transforms. Apply
conductor voltage conditions only on the six occupied z slices. Units mm.
"""

from pathlib import Path
import argparse
import json
import sys
import numpy as np
from scipy.fft import dctn, idctn
from scipy.sparse.linalg import cg, LinearOperator
from scipy.ndimage import map_coordinates
import shapely

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from cad.folio import plates, grid, GAP, THICK
from sim.gallium import EPS0


class Slab:
    def __init__(
        self, spacing=0.2, depth=0.1, gap=GAP, margin=1.0, upright=False, leads=False
    ):
        self.h, self.dz = spacing, depth
        nx, ny = round(72 * margin / spacing), round(40 * margin / spacing)
        self.x = (np.arange(nx) + 0.5 - nx / 2) * spacing
        self.y = (np.arange(ny) + 0.5 - ny / 2) * spacing
        a = round(2.4 * margin / depth)
        self.z = (np.arange(a + round(4 * margin / depth) + 1) - a) * depth
        self.bottom = a
        self.top = a + round(THICK / depth)
        self.anode = a + round((gap + THICK) / depth)
        self.active = np.r_[
            a : self.top + 1, self.anode : self.anode + (self.top - a + 1)
        ]
        self.shape = (len(self.z), ny, nx)
        self.gap = gap
        # In the leads case, expose the full metal tabs as a stress test.
        # Always start traces only on the numeral faces.
        spec = json.loads((ROOT / "web/app/planar/p10.json").read_text())
        screen = grid(
            spec["choice"]["pitch"],
            0 if upright else spec["choice"]["angle"],
            spec["control"]["phase"] if upright else spec["choice"]["shift"],
        )
        digits = list(plates())
        self.foot = np.zeros((ny, nx), dtype=np.int8)
        self.launch = np.zeros_like(self.foot)
        assert not leads or self.y[-1] > 27
        for i, (face, part, _) in enumerate(digits):
            self.launch[
                shapely.intersects_xy(face, self.x[None, :], self.y[:, None])
            ] = i + 1
            outline = part if leads else face
            self.foot[
                shapely.intersects_xy(outline, self.x[None, :], self.y[:, None])
            ] = i + 1
        self.screen = 11 * shapely.intersects_xy(
            screen, self.x[None, :], self.y[:, None]
        ).astype(np.int8)
        self.sites = np.stack(
            [self.foot if k < self.anode else self.screen for k in self.active]
        )
        self.where = np.nonzero(self.sites)
        self.cond = self.sites[self.where] - 1
        assert len(set(self.cond)) == 11

        # Split the Neumann null space from all nonzero modes. Replace only
        # the spatially constant eigenvalue and impose charge neutrality below.
        def eigen(n, h):
            return 4.0 * np.sin(np.arange(n) * np.pi / (2 * n)) ** 2 / h**2

        sz = len(self.z)
        lam = eigen(nx, spacing)[None, :] + eigen(ny, spacing)[:, None]
        cz = eigen(sz, depth)
        weights = np.cos(
            np.pi * (self.active[:, None] + 0.5) * np.arange(sz) / sz
        ) * np.sqrt(2 / sz)
        weights[:, 0] /= np.sqrt(2)
        base = lam[None, :, :] + cz[:, None, None]
        base[0, 0, 0] = 1.0 / sz**2 / depth**2
        spectrum = 1 / base
        self.full = spectrum
        self.kz = weights
        self.reduced = (
            np.einsum("iz,jz->ijz", weights, weights).reshape(len(weights) ** 2, -1)
            @ spectrum.reshape(len(cz), -1)
        ).reshape(len(weights), len(weights), ny, nx)
        self.neutral = None
        self.area = spacing**2

    def spectrum(self, source):
        raw = np.zeros(self.sites.shape)
        raw[self.where] = source
        return dctn(raw, norm="ortho", axes=(1, 2))

    def green(self, source):
        lateral = self.spectrum(source)
        v = np.einsum("ijab,jab->iab", self.reduced, lateral)
        return idctn(v, norm="ortho", axes=(1, 2))[self.where]

    def solve(self, rhs):
        iterations = 0

        def increment(_):
            nonlocal iterations
            iterations += 1

        kernel = LinearOperator((len(rhs),) * 2, matvec=self.green, dtype=float)
        q, flag = cg(kernel, rhs, rtol=3e-8, atol=0.0, maxiter=800, callback=increment)
        if flag:
            raise ArithmeticError("surface solve failed")
        return q, iterations

    def potential(self, levels):
        levels = np.asarray(levels)
        if self.neutral is None:
            self.neutral, _ = self.solve(np.ones(len(self.cond)))
        q, it = self.solve(levels[self.cond])
        baseline = q.sum() / self.neutral.sum()
        q -= baseline * self.neutral
        charge = np.bincount(self.cond, q, minlength=11) * self.h**2 * self.dz * EPS0
        assert abs(charge.sum()) < 1.0e-8
        nz, ny, nx = self.shape
        data = self.spectrum(q).reshape(len(self.active), -1)
        expand = (self.kz.T @ data).reshape(nz, ny, nx)
        phi = idctn(self.full * expand, norm="ortho", overwrite_x=True) + baseline
        field = phi[self.active][self.where]
        residual = abs(field - levels[self.cond]).max()
        assert residual < 2.0e-6
        return phi, charge, float(residual), it

    def solve_unit(self, index):
        levels = np.eye(11)[index]
        return self.potential(levels)


def paths(slab, phi, digit):
    # Seed every exposed top-face cell, move parallel to +grad(phi). Exclude
    # trajectories outside the box or not terminating at the actual mesh.
    sites = np.argwhere(slab.launch == digit + 1)
    h = np.array([slab.dz, slab.h, slab.h])
    z0 = slab.top
    origin = np.r_[slab.z[0], slab.y[0], slab.x[0]]
    pos = origin[:, None] + np.vstack((np.full(len(sites), z0), sites.T)) * h[:, None]
    steps = [pos.copy()]
    potential = [np.zeros(len(sites))]
    active = np.ones(len(sites), dtype=bool)
    gradient = np.gradient(phi, *h)

    def interpolate(array, x):
        return map_coordinates(
            array, (x - origin[:, None]) / h[:, None], order=1, mode="nearest"
        )

    def unit(x):
        g = np.array([interpolate(f, x) for f in gradient])
        return g / np.maximum(np.linalg.norm(g, axis=0), 1.0e-12)

    ds = min(h) * 0.36
    terminal = np.full(len(sites), -1, dtype=int)
    for k in range(round(12 / ds)):
        if not active.any():
            break
        mid = pos + ds * 0.5 * unit(pos)
        pos = pos + ds * unit(mid) * active
        index = (pos - origin[:, None]) / h[:, None]
        v = interpolate(phi, pos)
        hit = map_coordinates(
            slab.screen.astype(float) / 11, index[1:], order=1, mode="nearest"
        )
        mesh = (
            (hit > 0.5)
            & (index[0] >= slab.anode - 0.5)
            & (index[0] <= slab.active[-1] + 0.5)
        )
        outside = np.any(
            (index < 0) | (index >= np.asarray(slab.shape)[:, None] - 1), axis=0
        )
        stop = (v <= potential[-1]) | outside
        terminal[active & mesh] = len(steps) - 1
        active &= ~(stop | mesh)
        steps.append(pos.copy())
        potential.append(v)
    # Store all positive path-voltage segments. Ignore the last unresolved
    # fraction of voltage to avoid assigning an ionisation gain inside metal.
    vv = np.array(potential)
    xyz = np.array(steps)
    mask = np.arange(len(steps) - 1)[:, None] < terminal
    dv = np.diff(vv, axis=0) * mask
    ds = np.linalg.norm(np.diff(xyz, axis=0), axis=1) * mask
    span = dv.sum(axis=0)
    valid = (terminal > 0) & (span > 0.9) & (span <= 1.000001)
    assert (dv[mask] > 0).all()
    return dict(
        dv=dv[:, valid],
        ds=ds[:, valid],
        xyz=xyz[:, :, valid],
        total=len(sites),
        kept=int(valid.sum()),
        span=span[valid],
    )


def reduce_paths(trace):
    field = trace["dv"] / np.maximum(trace["ds"], 1.0e-16)
    return dict(e=field, dv=trace["dv"], x=trace["xyz"][0, 2], y=trace["xyz"][0, 1])


def floating(C, digit):
    """Set the nine unselected plates to zero net charge."""
    passive = np.delete(np.arange(10), digit)
    v = np.zeros(11)
    v[10] = 1.0
    v[passive] = np.linalg.solve(C[np.ix_(passive, passive)], -C[passive, 10])
    assert np.max(abs((C @ v)[passive])) < 1.0e-7
    return v


def conduct(folder, h=0.2, isolated=False, **kwargs):
    folder.mkdir(exist_ok=True, parents=True)
    slab = Slab(h, **kwargs)
    print("Shape", slab.shape, "sites", len(slab.cond), flush=True)
    meta = []
    cs = []
    for digit in range(11):
        field, q, err, it = slab.solve_unit(digit)
        cs.append(q)
        meta.append(dict(digit=digit, residual=err, iterations=it))
        if digit < 10:
            # Unselected cathodes clamped to the same potential as the grid.
            trace = paths(slab, 1.0 - field, digit)
            meta[-1].update(
                total=trace["total"],
                kept=trace["kept"],
                span=float(np.median(trace["span"])),
            )
            np.savez_compressed(folder / f"ray-{digit}.npz", **reduce_paths(trace))
        print(meta[-1], "C", q[digit], flush=True)
    C = np.array(cs)
    assert abs(C - C.T).max() < 1.0e-6
    if isolated:
        for digit in range(10):
            v = floating(C, digit)
            phi, q, err, it = slab.potential(v)
            assert np.max(abs(q - C @ v)) < 1.0e-6
            trace = paths(slab, phi, digit)
            meta[digit].update(
                total=trace["total"],
                kept=trace["kept"],
                span=float(np.median(trace["span"])),
                levels=v.tolist(),
                biasError=err,
            )
            np.savez_compressed(folder / f"ray-{digit}.npz", **reduce_paths(trace))
    (folder / "summary.json").write_text(
        json.dumps(
            dict(
                h=h,
                isolated=isolated,
                meta=meta,
                gap=slab.gap,
                capacity=C.tolist(),
                **{k: v for k, v in kwargs.items() if k != "gap"},
            )
        )
        + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--h", type=float, default=0.2)
    parser.add_argument("--depth", type=float, default=0.1)
    parser.add_argument("--gap", type=float, default=1.5)
    parser.add_argument("--upright", action="store_true")
    parser.add_argument("--leads", action="store_true")
    parser.add_argument("--isolated", action="store_true")
    parser.add_argument("--margin", type=float, default=1.0)
    conduct(**vars(parser.parse_args()))
