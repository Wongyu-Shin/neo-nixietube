"""Finite-width check for contact.py with the exact same static liquid shape.

Charged rows follow the receding semicircle. A zero-thickness strip touching
the conductor represents continuous residue. Potential on the liquid is
unknown and its net charge exactly balances the remaining dielectric strip.
Dirichlet walls are now remote ground, not insulating boundaries as in 2D.
"""

from __future__ import annotations

import csv
import json
import numpy as np
from scipy import ndimage as nd
from scipy.linalg import cho_factor, cho_solve
from scipy.fft import dstn, idstn

if __package__:
    from .gallium import ROOT, drop, Stack, EPS0
    from .pickup3d import Window
    from .contact import case
else:
    from gallium import ROOT, drop, Stack, EPS0
    from pickup3d import Window
    from contact import case


def solve_volume(model, labels, scaled):
    # Independently solve the volume stencil via two sine transforms and
    # tridiagonal elimination. Recovered metal voltages check the BEM charges.
    b = np.zeros((len(model.z), model.nx + 1, model.ny + 1))
    i, j, k = labels.T
    b[k, i, j] = scaled
    b[k, i, model.ny - j] = scaled
    return solve_box(model, b)


def solve_box(model, b):
    """Replace node charges divided by ε₀ by the 3-D potential. Zero exterior."""
    rhs = dstn(b[1:-1, 1:-1, 1:-1], type=1, axes=(1, 2), overwrite_x=False)
    for k, w in enumerate(model.links):
        rhs[k + 1] += w * rhs[k] / model.pivots[k]
    rhs[-1] /= model.pivots[-1]
    for k in reversed(range(len(model.links))):
        rhs[k] = (rhs[k] + model.links[k] * rhs[k + 1]) / model.pivots[k]
    b[1:-1, 1:-1, 1:-1] = idstn(rhs, type=1, axes=(1, 2), overwrite_x=True)
    return b


def volume(
    step=0.2,
    covered=0.0,
    film=0.0,
    radius=12.0,
    mode="contact",
    surface="soda",
    mass=0.5,
    decay=0.0,
    width=4.0,
    epsilon=4.6,
    glass=1.0,
    backing=None,
):
    """Return the solved 3-D potential and a complete charge/energy balance.

    'dark' removes contact area without adding mobile charge. 'island' leaves
    a neutral floating metal film one cell away from the bulk metal. The
    total charge is always ±1 pC per mm² of exposed track, even when the
    prescribed spatial distribution is changed.
    """
    if not (0 <= covered < 1 and mode in ("dark", "island", "contact", "bridge")):
        raise ValueError("invalid residue condition")
    points = drop(mass, surface)["points"]
    model = Window(
        step,
        radius,
        Stack(half=radius, above=9, below=6, film=film, eps=epsilon, glass=glass),
        backing,
    )
    layers = model.body(points, 0.0)
    xs, ys = model.x[:, None], model.y[None, :]
    base = np.hypot(xs, ys) <= points[-1][0]
    rim = np.argmax(base, axis=0)
    cols = np.arange(len(xs))[:, None]
    length = round(width / step)
    region = (ys < 0) & base.any(axis=0) & (cols >= rim - length) & (cols < rim)
    residue = region & (cols >= rim - round(covered * length))

    def sites(mask):
        i, j = np.nonzero(mask)
        return np.c_[i, j, i * 0 + model.wall]

    island = 0
    if mode == "contact" and residue.any():
        layers[0] = np.vstack([layers[0], sites(residue)])
    if mode in ("bridge", "island"):
        # Remove every site adjacent to the metal, including at the edge
        # of the curved footprint. This gap is electrically insulating.
        isolated = residue & ~nd.binary_dilation(base)
        if not isolated.any():
            raise ValueError("the floating strip is unresolved")
        layers.append(sites(isolated))
        if mode == "island":
            island = len(layers[-1])
        # The bridge control retains the identical patch but gives it the
        # bulk potential, representing a link outside the resolved region.
    boundary = np.vstack(layers)
    charge = sites(region & ~residue)
    if not len(charge):
        raise ValueError("empty charge strip")
    G = np.block([[model.block(a, b) for b in layers] for a in layers])
    wall = np.vstack([model.block(a, charge) for a in layers])
    age = (rim[charge[:, 1]] - charge[:, 0] - 0.5) * step
    relative = np.exp(-decay * age)
    qs = -(step**2) / EPS0 * relative / relative.mean()
    nodes = np.ones((len(boundary), 1))
    if island:
        end = np.arange(len(boundary)) >= len(boundary) - island
        nodes = np.stack((~end, end), axis=1).astype(float)
    columns = cho_solve(cho_factor(G), np.c_[nodes, -wall @ qs])
    target = np.zeros(nodes.shape[1])
    target[0] = -qs.sum()
    v = np.linalg.solve(nodes.T @ columns[:, :-1], target - nodes.T @ columns[:, -1])
    potential = v[0]
    qm = columns[:, :-1] @ v + columns[:, -1]
    assert max(abs(nodes.T @ qm - target)) < 1e-7
    assert abs(qm.sum() + qs.sum()) < 1e-7
    phi = solve_volume(model, np.vstack([boundary, charge]), np.r_[qm, qs])
    i, j, k = boundary.T
    residual = float(abs(phi[k, i, j] - nodes @ v).max())
    assert residual < 1e-7
    a, b, c = charge.T
    # Mirror pairs cancel the 1/2 in electrostatic energy U = sum(q V)/2.
    energy = float(EPS0 * (qm @ (nodes @ v) + qs @ phi[c, a, b]))
    assert energy > 0
    return dict(
        model=model,
        phi=phi - potential,
        boundary=boundary,
        island=island,
        charge=charge,
        area=float(-2 * qs.sum() * EPS0),
        factor=float(relative.max() / relative.mean()),
        residual=residual,
        energy_pJ=energy,
        peakV=float(potential - phi.min()),
        free=region & ~residue,
    )


def solve(step=0.2, covered=0.0, film=0.0, radius=12.0):
    data = volume(step, covered, film, radius)
    model = data["model"]
    i, j, k = data["boundary"].T
    middle = model.ny // 2
    p = data["phi"][:, :, middle]
    surface = np.zeros_like(p, dtype=bool)
    surface[k[j == middle], i[j == middle]] = True
    surface = nd.binary_fill_holes(surface)
    charged = np.zeros_like(surface)
    charged[model.wall] = data["free"][:, middle]
    return (model.x, model.z, p, surface, charged, data["residual"]), data["area"]


def generate():
    result = {}
    options = [
        ("clear", {}),
        ("half", dict(covered=0.5)),
        ("heavy", dict(covered=0.75)),
        ("film", dict(film=0.1)),
        ("wide", dict(radius=20.0)),
        ("coarse", dict(step=0.25)),
        ("fine", dict(step=0.125)),
        ("halfFine", dict(step=0.125, covered=0.5)),
        ("heavyFine", dict(step=0.125, covered=0.75)),
    ]
    for name, params in options:
        settings = dict(step=0.2) | params
        grid, area = solve(**settings)
        row = case(**settings, grid=grid)
        row["area"] = area
        result[name] = row
        print(
            name,
            "rows",
            len(row["rows"]),
            "area",
            round(area, 2),
            "drop",
            round(row["vmax"], 2),
            [
                round(float(r["threshold"]), 3)
                for r in row["rows"]
                if r["gamma"] == 0.03
            ],
            flush=True,
        )
    (ROOT / "web/app/gallium/wake3d.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )
    with (ROOT / "web/public/lab/metal-wake3d.csv").open("w", newline="") as f:
        w = csv.DictWriter(
            f, fieldnames=["case", "area_mm2", *list(result["clear"]["rows"][0])]
        )
        w.writeheader()
        for key, record in result.items():
            for row in record["rows"]:
                w.writerow(dict(case=key, area_mm2=record["area"], **row))


if __name__ == "__main__":
    generate()
