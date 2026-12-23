"""Direct tetrahedral cuts through one rail for the browser.
Labels 0 metal or truncated sleeve, 1 dry bore air, 2 glass, 3 cell gas,
4 floating droplet. No interpolation through a metal boundary.
"""

from dataclasses import dataclass
import numpy as np

from .core_mesh import mesh, R
from .core_field import Solver, Trail
from .core_runs import carrier
from .core_report import LAB, save, table


@dataclass(frozen=True)
class Window:
    x: float
    y: float = 1.497
    top: float = 7.0
    step: float = 0.05
    nx: int = 400
    nz: int = 200

    def sites(self):
        x = self.x + np.arange(self.nx) * self.step
        z = self.top - np.arange(self.nz) * self.step
        a, b = np.meshgrid(x, z)
        return np.column_stack([a.ravel(), np.full(a.size, self.y), b.ravel()])


def cut(v, m, window):
    """Generate a sparse interpolation table from simplex-local coordinates.
    Clip the candidate boxes first. Divide into batches to cap scratch use.
    """
    w = window
    points = w.sites()
    y = v[m, 1]
    cells = np.flatnonzero((y.min(axis=1) <= w.y) & (y.max(axis=1) >= w.y))
    parent = np.full(len(points), -1, dtype=int)
    phi = np.zeros((len(points), 4))
    for start in range(0, len(cells), 5000):
        idx = cells[start : start + 5000]
        a = v[m[idx]]
        p = (a[:, :, [0, 2]] - [w.x, w.top]) * [1 / w.step, -1 / w.step]
        low = np.maximum(0, np.ceil(p.min(axis=1) - 1.0e-6).astype(int))
        high = np.minimum(
            [w.nx - 1, w.nz - 1], np.floor(p.max(axis=1) + 1.0e-6).astype(int)
        )
        span = np.maximum(high - low + 1, 0)
        count = span[:, 0] * span[:, 1]
        if not count.sum():
            continue
        origin = np.cumsum(count) - count
        local = np.repeat(np.arange(len(idx)), count)
        j = np.arange(len(local)) - origin[local]
        n = span[local, 0]
        x = low[local, 0] + j % n
        z = low[local, 1] + j // n
        row = x + z * w.nx
        matrix = np.linalg.inv(a[:, 1:] - a[:, 0, None])
        u = np.einsum("ij,ijk->ik", points[row] - a[local, 0], matrix[local])
        bary = np.column_stack([1 - u.sum(axis=1), u])
        active = bary.min(axis=1) >= -1.0e-9
        parent[row[active]] = idx[local[active]]
        phi[row[active]] = bary[active]
    ok = parent >= 0
    found = m[parent[ok]]
    verify = (v[found] * phi[ok, :, None]).sum(axis=1)
    if np.max(abs(verify - points[ok])) > 1.0e-8:
        raise ArithmeticError("barycentric location")
    return parent, phi


def image(p, window, output):
    solver = Solver(p)
    # Replay mesh assembly to audit that indices match with an independent
    # triangulation before applying the sparse cut to the field vectors.
    v, m, regions, _, _ = mesh(p)
    if not np.array_equal(v, solver.v):
        raise ArithmeticError("non-repeatable tetrahedralisation")
    idx, phi = cut(v, m, window)
    pts = window.sites()
    x, y, z = pts.T
    inside = idx >= 0
    tag = np.zeros(len(x), dtype=np.uint8)
    tag[inside] = regions[idx[inside]]
    r = np.hypot(y - R, z)
    mask = (~inside) & (r > 0.48)
    tag[mask] = 4
    if np.any((~inside) & (~mask) & (r > 0.401)) or (
        np.any(mask)
        and (
            np.max(abs(x[mask] - p.x)) > 2.5
            or np.min(z[mask]) < 0.4
            or np.max(z[mask]) > 4.2
        )
    ):
        raise ArithmeticError("a gap outside the metal")
    if p.sensor == "empty" and not np.all(mask == ~inside):
        raise ArithmeticError("empty bore")
    tr = Trail(solver)
    layers = []
    fields = {}

    def sample(key, u, body):
        a = np.zeros(len(x))
        a[inside] = (u[m[idx[inside]]] * phi[inside]).sum(axis=1)
        a[mask] = body
        # The region beyond the sleeve cut is not solved. Neither it
        # nor the electrode interior is represented as measured data.
        if not np.isfinite(a).all():
            raise ArithmeticError(key)
        fields[key] = dict(lo=float(min(a)), hi=float(max(a)), drop=float(body))
        layers.append(a)

    summary = []
    for key in ("uniform", "pair"):
        t = tr.t[:, None]
        sign = (
            1
            if key == "uniform"
            else ((t >= -9) & (t < 1)).astype(float)
            - ((t >= 1) & (t < 11)).astype(float)
        )
        rhs = tr.rhs(sign)
        u, q, en = solver.replay(rhs, -rhs.sum())
        pot = u[solver.nodes["drop"][0]]
        sample(key, u, pot)
        summary.append(
            dict(
                probe=p.sensor,
                x_mm=p.x,
                profile=key,
                body_pC=q["drop"],
                V=pot,
                U_pJ=en,
                C_pC=-q.get("wire", 0),
                R_pC=-q.get("right", 0),
                shell_pC=-q["cage"],
                L_pC=-q.get("left", 0),
            )
        )
    if p.sensor == "window":
        wc, bc = solver.weight("wire")
        wr, br = solver.weight("right")
        b = br / (bc + br)
        sample("centre", wc, bc)
        sample("right", wr, br)
        sample("combined", b * wc - (1 - b) * wr, 0)
    scale = np.max(np.abs(layers), axis=1)
    if np.min(scale) <= 0:
        raise ArithmeticError("zero raster scale")
    vals = np.rint(np.stack(layers) / scale[:, None] * 32767).astype("<i2")
    output.write_bytes(tag.tobytes() + vals.tobytes())
    return dict(
        **vars(window),
        layers=list(fields),
        fields=fields,
        scale=scale.tolist(),
        file=output.name,
    ), summary


def main():
    root = LAB.parent / "optics"
    root.mkdir(exist_ok=True, parents=True)
    shots = {}
    check = []
    for x in (7.0, 30.0):
        for mode in ("window", "whole", "empty"):
            name = mode + str(int(x))
            window = Window(x - 9.975, top=6.975)
            p = carrier("soda", mode, x, h=0.17, ratio=1.6)
            dst = root / ("core-" + name + ".bin")
            shots[name], r = image(p, window, dst)
            check.extend(r)
            print(name, r, flush=True)
            if x == 30:
                name = mode + "mid"
                dst = root / ("core-" + name + ".bin")
                shots[name], r2 = image(p, Window(-11.975, top=6.975, nx=480), dst)
                if r != r2:
                    raise ArithmeticError("cut mismatch")
                print(name, flush=True)
    save("fields", shots)
    table("sections", check)


if __name__ == "__main__":
    main()
