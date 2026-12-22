"""Small-deflection plate check for an unpowered P10 coupon.

Linear isotropic Reissner-Mindlin plate. Four-node rectangular elements
interpolate shear at the two edge midpoints on each axis (MITC4). Cell centres
select material. Use 'python -m sim.elastic'. mm, N, MPa, rotations in radians.
"""

from pathlib import Path
import json
import csv
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from shapely import contains_xy, box

ROOT = Path(__file__).resolve().parents[1]
YOUNG = 193000.0
POISSON = 0.30
DENSITY = 7900.0
T = 0.20
SELF = DENSITY * 9.80665 * (T / 1000) / 1e6
# One metre radius in the rolling direction.
CURL = 0.001


def element(h, t=T, E=YOUNG, nu=POISSON):
    """DOFs [w, rotation x-slope, rotation y-slope] at each vertex."""
    u = np.array([-1, 1, 1, -1])
    v = np.array([-1, -1, 1, 1])
    D = (
        E
        * t**3
        / (12 * (1 - nu**2))
        * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    )
    S = (5 / 6) * E * t / (2 * (1 + nu))
    K = np.zeros((12, 12))
    loads = np.zeros((12, 4))
    for a in [-1 / np.sqrt(3), 1 / np.sqrt(3)]:
        for b in [-1 / np.sqrt(3), 1 / np.sqrt(3)]:
            N = (1 + a * u) * (1 + b * v) / 4
            dx = u * (1 + b * v) / (2 * h)
            dy = v * (1 + a * u) / (2 * h)
            B = np.zeros((3, 12))
            B[0, 1::3] = B[2, 2::3] = dx
            B[1, 2::3] = B[2, 1::3] = dy
            C = np.zeros((2, 12))
            C[0, 0::3] = dx
            C[1, 0::3] = dy
            C[0, 1::3] = -(1 + b * v) / 4
            C[1, 2::3] = -(1 + a * u) / 4
            K += (B.T @ D @ B + S * (C.T @ C)) * h * h / 4
            loads[0::3, 0] += N * h * h / 4
            loads[:, 1:] += B.T @ D * h * h / 4
    return K, loads


def solve(poly, h, clamp, t=T, E=YOUNG, nu=POISSON):
    lo = np.floor(np.array(poly.bounds[:2]) / h) * h
    nx, ny = np.ceil((np.array(poly.bounds[2:]) - lo) / h).astype(int)
    cols, rows = np.meshgrid(np.arange(nx), np.arange(ny))
    mask = contains_xy(poly, lo[0] + (cols + 0.5) * h, lo[1] + (rows + 0.5) * h)
    cells = cols[mask] + rows[mask] * (nx + 1)
    keys, vertices = np.unique(
        cells[:, None] + [0, 1, nx + 2, nx + 1], return_inverse=True
    )
    vertices = vertices.reshape(-1, 4)
    x, y = lo[0] + keys % (nx + 1) * h, lo[1] + (keys // (nx + 1)) * h
    lock = clamp(x, y)
    free = np.repeat(~lock, 3)
    if not np.any(lock) or not len(cells):
        raise ValueError("no support")
    k, f = element(h, t, E, nu)
    dofs = (3 * vertices[:, :, None] + np.arange(3)).reshape(-1, 12)
    # Symmetric stencil. CSR assembly sums repeated entries on shared nodes.
    data = np.broadcast_to(k, (len(cells), 12, 12))
    ii = np.broadcast_to(dofs[:, :, None], data.shape)
    jj = np.broadcast_to(dofs[:, None, :], data.shape)
    size = len(keys) * 3
    K = coo_matrix((data.ravel(), (ii.ravel(), jj.ravel())), shape=(size, size)).tocsr()
    load = np.zeros((size, 4))
    np.add.at(load, dofs, f)
    A = K[free][:, free].tocsc()
    # The clamped operator is positive definite. Pivoting across rows
    # destroys sparsity along narrow ribs. Check the equilibrium residual
    # against the original, unscaled operator after the symmetric solve.
    factor = splu(
        A,
        permc_spec="MMD_AT_PLUS_A",
        diag_pivot_thresh=0.0,
        options={"SymmetricMode": True},
    )
    sol = np.zeros_like(load)
    sol[free] = factor.solve(load[free])
    relative = np.linalg.norm(A @ sol[free] - load[free], axis=0) / np.linalg.norm(
        load[free], axis=0
    )
    if np.max(relative) > 0.001:
        raise RuntimeError("equilibrium residual too high")
    reactions = (K @ sol - load)[0::3]
    pressure_error = abs(reactions[lock, 0].sum() / load[::3, 0].sum() + 1)
    return dict(
        x=x,
        y=y,
        w=sol[0::3],
        nodes=len(x),
        balance=pressure_error,
        residual=float(relative.max()),
        area=h * h * len(cells),
        vertices=vertices,
        clamp=lock,
    )


def beam(h, L=16.0, width=1.0, t=T, E=YOUNG):
    # Exact 1-D solution when nu=0 and all nodes at the root are clamped.
    b = solve(box(0, 0, width, L), h, lambda x, y: y < 1e-8, t, E, 0.0)
    tip = b["y"] > L - 1e-7
    value = b["w"][tip, 0].mean()
    exact = 1.5 * L**4 / (E * t**3) + L**2 / (2 * (5 / 6) * E / 2 * t)
    warp = b["w"][tip, 2].mean()
    return dict(
        dx=h,
        tip=float(value),
        exact=exact,
        relative=float(value / exact - 1),
        curve=float(warp / (0.5 * L * L) - 1),
        balance=float(b["balance"]),
    )


def study(folder):
    from cad.folio import plates, grid

    output = ROOT / "web/app/planar"
    floor = json.loads((output / "p10.json").read_text())["choice"]
    screen = grid(floor["pitch"], floor["angle"], floor["shift"])
    polys = [s[1] for s in plates()] + [screen]
    rows = []
    work = Path(folder)
    work.mkdir(parents=True, exist_ok=True)
    for item, poly in enumerate(polys):
        clamp = (
            (lambda x, y: abs(y) >= 18 - 1e-7)
            if item < 10
            else (lambda x, y: abs(x) >= 31.0 - 1e-7)
        )
        for dx in (
            [0.2, 0.125, 0.1, 0.0625, 0.05] if item < 10 else [0.25, 0.2, 0.125, 0.10]
        ):
            record = work / f"coupon-{item}-{dx}.json"
            if record.exists():
                rows.append(json.loads(record.read_text()))
                continue
            b = solve(poly, dx, clamp)
            coord = np.stack([b["x"], b["y"]], axis=1)
            scaled = b["w"] * [SELF, CURL, CURL, CURL]
            peaks = np.argmax(abs(scaled), axis=0)
            values = np.max(abs(scaled), axis=0)
            row = dict(
                item=item,
                dx=dx,
                nodes=b["nodes"],
                area=b["area"],
                reference=poly.area,
                weight_mm=float(values[0]),
                curl_x_mm=float(values[1]),
                curl_y_mm=float(values[2]),
                tip_x=float(coord[peaks[0], 0]),
                tip_y=float(coord[peaks[0], 1]),
                balance=float(b["balance"]),
                residual=b["residual"],
                error=b["area"] / poly.area - 1,
            )
            print(
                item,
                dx,
                len(coord),
                np.round(values, 6),
                round(row["error"], 4),
                row["balance"],
                flush=True,
            )
            record.write_text(json.dumps(row))
            rows.append(row)
            if dx == (0.05 if item < 10 else 0.10):
                v = b["vertices"]
                np.savez_compressed(
                    work / f"mesh-{item}.npz",
                    nodes=coord,
                    deflection=scaled,
                    connectivity=v,
                    restrained=b["clamp"],
                )
    check = [beam(h) for h in [0.5, 0.25, 0.125, 0.0625]]
    (output / "elastic.json").write_text(
        json.dumps(
            dict(
                rows=rows,
                tests=check,
                E=YOUNG,
                nu=POISSON,
                thickness=T,
                density=DENSITY,
                load=SELF,
                curvature=CURL,
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    angles = []
    cards = []
    for index in range(11):
        with np.load(work / f"mesh-{index}.npz") as mesh:
            w = mesh["deflection"][:, 1:]
            # Contract the three curvature basis fields with e(θ)⊗e(θ).
            a = np.deg2rad(np.arange(180))
            columns = np.array([np.cos(a) ** 2, np.sin(a) ** 2, np.sin(2 * a)])
            cards.append(np.max(np.abs(w @ columns), axis=0))
    cards = np.stack(cards)
    for i in range(180):
        angles.append(
            dict(
                angle=i,
                **{f"K{digit}": float(col[i]) for digit, col in enumerate(cards[:-1])},
                screen=float(cards[-1, i]),
                bound=float(cards[:-1, i].max() + cards[-1, i]),
            )
        )
    with (ROOT / "web/public/lab/p10-orientation.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(angles[0]))
        writer.writeheader()
        writer.writerows(angles)
    (output / "orientation.json").write_text(
        json.dumps(np.round(cards, 9).tolist(), separators=(",", ":")) + "\n"
    )
    print("best", min(angles, key=lambda r: r["bound"]))
    with (ROOT / "web/public/lab/p10-stiffness.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("directory")
    study(parser.parse_args().directory)
