"""Finite-element geometry and reproducible driver for the gas transport check."""

from pathlib import Path
import ctypes as ct
import subprocess
import numpy as np

FIELDS = (
    "ions",
    "excitations",
    "elastic",
    "extra_ions",
    "metal",
    "glass",
    "side",
    "cold",
    "metastable",
    "peak",
    "error",
)


def compile_kernel(work):
    src = Path(__file__).with_name("heflight.cpp")
    dest = work / "heflight.so"
    subprocess.run(
        ["c++", "-O3", "-shared", "-fPIC", "-std=c++17", str(src), "-o", str(dest)], check=True
    )


class Transport:
    def __init__(self, folder, tables=None, atom="He"):
        assert atom in ("He", "Ne")
        reader = ct.CDLL(str(folder.resolve() / "heflight.so")).sector_arrivals
        V, integer, F = ct.c_void_p, ct.c_int, ct.c_double
        reader.argtypes = [
            V,
            V,
            integer,
            V,
            integer,
            F,
            integer,
            integer,
            F,
            F,
            F,
            F,
            integer,
            ct.c_uint64,
            V,
            V,
            ct.c_uint,
            V,
            V,
            integer,
            V,
            V,
        ]
        reader.restype = integer
        self.execute = reader
        self.gas = np.fromfile((tables or folder) / f"{atom.lower()}.bin", dtype="<f8")
        assert self.gas.size == 57 + int(self.gas[1]) * 54

    def run(
        self,
        C,
        n=2000,
        seed=184747,
        energy=2.0,
        mode=0,
        share=0,
        excitation=1.0,
        density=1.0,
        gap=0.0,
        cells=None,
        start=None,
        sides=0,
        flux_lines=None,
    ):
        """C = V/µm between plane electrodes or µC/m² at the wet edge."""
        assert 0 <= sides <= 4096 and (cells is not None or sides == 0)
        if cells is None:
            assert gap > 0 and C > 0
            cells = np.zeros((1, 16))
            start = [[0, 0, 1, 0, 0]]
        polys = np.ascontiguousarray(cells, dtype=np.float64)
        seeds = np.ascontiguousarray(start, dtype=np.float64)
        assert polys.shape == (len(cells), 16)
        assert seeds.shape == (len(seeds), 5) and len(seeds)
        assert seeds[:, 4].min() >= 0 and seeds[:, 4].max() < len(polys)
        assert mode in [0, 1] and min(n, energy, density, excitation) > 0
        score = np.zeros((n, len(FIELDS)))
        loc = np.zeros(len(cells))
        if flux_lines is not None:
            assert sides > 2
            gradient, lines = (np.ascontiguousarray(v, dtype=np.float64) for v in flux_lines)
            assert gradient.shape == (len(polys), 3) and np.all(np.isfinite(gradient))
            assert lines.ndim == 1 and len(lines) >= 2 and np.all(np.diff(lines) >= 0)
            # One row per family. The final column holds all off-band returns.
            landing = np.zeros((n, len(lines)), dtype=np.uint32)
            image = np.zeros((80, 80), dtype=np.uint32)
            extra = (
                gradient.ctypes.data,
                lines.ctypes.data,
                len(lines) - 1,
                landing.ctypes.data,
                image.ctypes.data,
            )
        else:
            extra = (None, None, 0, None, None)
        status = self.execute(
            self.gas.ctypes.data,
            polys.ctypes.data,
            len(polys),
            seeds.ctypes.data,
            len(seeds),
            energy,
            mode,
            share,
            excitation,
            density,
            gap,
            C,
            n,
            seed,
            score.ctypes.data,
            loc.ctypes.data,
            sides,
            *extra,
        )
        if status:
            raise ArithmeticError(("flight failed", status, score[status - 1]))
        assert loc.sum() == score[:, 0].sum()
        if flux_lines is not None:
            np.testing.assert_array_equal(landing.sum(1), score[:, 0])
            return score, loc, landing, image
        return score, loc


def wedge(scale=0.28, index=2):
    """Triangular electrostatic field. x inward from the glass in µm.
    The local tangent coordinate is free. Its curvature is ignored in the
    flight kernel. The finite-element field itself is axisymmetric.
    """
    from .charge import case, domain, solve

    st = case(index) if isinstance(index, int) else index
    d = domain(st, scale=scale)
    u = solve(st, d)
    pts = (d["pos"] - [9.0, st.low]) * [-1000.0, 1000.0]
    phi = u["pot"]
    tri = d["tri"][: d["ng"]].copy()
    return meridian(pts, tri, phi, d["metal"], st.delta, st.low, u["pC"], u["ener"] * 1.0e-12)


def meridian(pts, tri, phi, conductor, width, level, charge, energy, radius=0.0):
    """Pack clockwise linear triangles and inward normals for analytic flights.
    A non-zero radius places the glass at r=radius, with gas on the outside.
    Coordinates and radius in µm. Width and level in mm.
    """
    assert phi[tri].min() >= 0  # cold-electron stopping in either polarity
    p = pts[tri]
    d1 = p[:, 1] - p[:, 0]
    d2 = p[:, 2] - p[:, 0]
    assert np.all(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0] < 0)
    vel = np.linalg.solve(np.stack([d1, d2], 1), (phi[tri[:, 1:]] - phi[tri[:, :1]])[:, :, None])[
        :, :, 0
    ]
    offset = phi[tri[:, 0]] - (vel * p[:, 0]).sum(1)
    adjacent = np.full((len(tri), 3), -3)
    ids = np.zeros(len(pts), dtype=bool)
    ids[conductor] = True
    lid = abs(pts[:, 0] - radius) < 1.0e-7
    face = np.zeros((len(tri), 3, 4))
    seg = np.stack([tri, np.roll(tri, -1, axis=1)], axis=2)
    low = ids[seg].all(axis=2)
    side = lid[seg].all(axis=2)
    adjacent[low] = -1
    adjacent[side] = -2
    edge = seg.reshape(-1, 2)
    address = np.sort(edge, axis=1)
    code = address[:, 0].astype(np.int64) * len(pts) + address[:, 1]
    key = np.argsort(code)
    seq = code[key]
    a, b = key[:-1][seq[1:] == seq[:-1]], key[1:][seq[1:] == seq[:-1]]
    adjacent.flat[a] = b // 3
    adjacent.flat[b] = a // 3
    assert np.all(adjacent[low] == -1) and np.all(adjacent[side] == -2)
    delta = np.roll(p, -1, axis=1) - p
    inner = delta[:, :, [1, 0]] * [1.0, -1.0]
    inner /= np.linalg.norm(inner, axis=2)[:, :, None]
    face[:, :, :2] = inner
    face[:, :, 2] = -(inner * p).sum(2)
    face[:, :, 3] = adjacent
    polys = np.column_stack([vel, offset, phi[tri].max(axis=1), face.reshape(-1, 12)])
    fp = seg[low]
    line = pts[fp]
    norm = inner[low]
    keys = np.nonzero(low)[0]
    by_x = line[:, :, 0].mean(axis=1).argsort()
    line = line[by_x]
    norm = norm[by_x]
    keys = keys[by_x]
    assert (norm[:, 1] > 0).all()
    return dict(
        cells=polys,
        metal=line,
        normal=norm,
        seed_cell=keys,
        pts=pts,
        tri=tri,
        phi=phi,
        delta=width,
        low=level,
        pC=charge,
        joules=energy,
        radius=radius,
    )


def launch(data, x):
    x = np.atleast_1d(x)
    line = data["metal"]
    k = np.searchsorted(np.max(line[:, :, 0], axis=1), x)
    a, b = line[k, 0], line[k, 1]
    f = (x - a[:, 0]) / (b[:, 0] - a[:, 0])
    assert np.min(f) >= 0 and np.max(f) <= 1
    start = a + (b - a) * f[:, None] + data["normal"][k] * 1.0e-7
    return np.column_stack([start, data["normal"][k], data["seed_cell"][k]])


def from_glass(d, z):
    z = np.atleast_1d(z)
    assert np.min(z) > 0 and np.max(z) < d["delta"] * 1000
    cell, side = np.nonzero(d["cells"][:, [7, 11, 15]] == -2)
    edge = d["pts"][d["tri"][cell[:, None], np.c_[side, (side + 1) % 3]], 1]
    high = np.max(edge, axis=1)
    order = np.argsort(high)
    take = order[np.searchsorted(high[order], z)]
    assert np.all(edge[take].min(axis=1) <= z)
    return np.column_stack(
        [
            np.full(z.shape, float(d.get("radius", 0)) + 1.0e-7),
            z,
            np.ones_like(z),
            np.zeros_like(z),
            cell[take],
        ]
    )


def flux(d):
    """Reconstruct an electric flux function in the gas by a least-squares
    projection. grad psi = (r phi_z, -r phi_x) / R. The ion drift in
    either polarity follows constant psi, neglecting thermal diffusion.
    """
    from scipy.sparse import coo_matrix
    from scipy.sparse.linalg import spsolve

    pts, tri = d["pts"], d["tri"]
    p = pts[tri]
    e = np.roll(p, -1, axis=1) - np.roll(p, 1, axis=1)
    area = e[:, 1, 0] * e[:, 2, 1] - e[:, 2, 0] * e[:, 1, 1]
    g = np.stack([e[:, :, 1], -e[:, :, 0]], axis=2) / area[:, None, None]
    # Check sign and units against the gradient of the electron potential.
    grad = d["cells"][:, :2]
    np.testing.assert_allclose(np.einsum("nij,ni->nj", g, d["phi"][tri]), grad, atol=1e-9)
    r = float(d.get("radius", 0))
    x = p[:, :, 0].mean(axis=1)
    weight = x / r if r else 1.0 - x / 9000
    v = grad[:, [1, 0]] * np.array([1.0, -1.0]) * weight[:, None]
    a = (g @ g.transpose(0, 2, 1)) * abs(area)[:, None, None]
    b = (g @ v[:, :, None])[:, :, 0] * abs(area)[:, None]
    ids = np.unique(tri)
    origin = ids[(pts[ids] ** 2).sum(1).argmin()]
    dof = ids[ids != origin]
    k = coo_matrix(
        (a.ravel(), (np.repeat(tri, 3, axis=1).ravel(), np.tile(tri, (1, 3)).ravel())),
        shape=(len(pts), len(pts)),
    ).tocsr()
    f = np.bincount(tri.ravel(), b.ravel(), minlength=len(pts))
    psi = np.zeros(len(pts))
    psi[dof] = spsolve(k[dof][:, dof], f[dof])
    err = np.einsum("nij,ni->nj", g, psi[tri]) - v
    ratio = np.sqrt(np.sum((err**2).sum(axis=1) * abs(area)) / np.sum((v**2).sum(axis=1) * abs(area)))
    return psi, ratio


def borders(d, psi):
    pts, tri, cells = d["pts"], d["tri"], d["cells"]

    def side(tag, axis):
        hit, k = np.nonzero(cells[:, [7, 11, 15]] == tag)
        nodes = np.unique(tri[hit[:, None], np.c_[k, (k + 1) % 3]])
        s = nodes[np.argsort(pts[nodes, axis])]
        return np.c_[pts[s, axis], psi[s]]

    return side(-1, 0), side(-2, 1)


def profile(d, sign):
    a = d["surface"] if sign == 1 else d["glass"]
    if sign < 0:
        # Stop at the end of the exposed band. Field lines do not pass
        # through glass to the liquid. Ignore uncharged glass for feedback.
        a = a[a[:, 0] <= float(d["delta"]) * 1000 + 1.0e-4]
    v = a[:, 1]
    stop = v.argmax() + 1
    a = a[:stop]
    take = np.r_[True, np.diff(np.maximum.accumulate(a[:, 1])) > 0]
    return a[take]


def ion_map(d, sign):
    a = profile(d, sign)
    x = d["psi"][d["tri"]].mean(axis=1)
    return np.interp(x, a[:, 1], a[:, 0], left=-1.0, right=-1.0)


def geometry(folder, k, scale=0.28, index=2):
    d = wedge(scale, index)
    psi, ratio = flux(d)
    metal, wall = borders(d, psi)
    d.update(psi=psi, ratio=ratio, surface=metal, glass=wall)
    np.savez(folder / (k + ".npz"), **d)
    return d
