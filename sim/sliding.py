"""A finite receding contact on a laterally conducting, isolated glass coupon.

Charge is deposited on newly uncovered sites and set to zero under the moving
footprint. The opposite charge is on a floating conductor at all times. The
sheet can exchange charge with the metal across its perimeter. External
space is electrostatic with a distant grounded box but no DC circuit. Compare
different total traversal times normalized to a sheet resistance 1e12 Ω.
"""

from dataclasses import dataclass
from pathlib import Path
import argparse
import csv
import json
import numpy as np
from scipy.linalg import cholesky, cho_factor, cho_solve, eigh, solve_triangular
from scipy.sparse import coo_matrix

if __package__:
    from .contact3d import solve_volume
    from .pickup3d import Window
    from .gallium import EPS0, ROOT, Stack, drop
    from .tracks import screening
else:
    from contact3d import solve_volume
    from pickup3d import Window
    from gallium import EPS0, ROOT, Stack, drop
    from tracks import screening

TIMES = np.array(
    [
        0.0,
        0.02,
        0.2,
        2.0,
        10.0,
        20.0,
        50.0,
        100.0,
        200.0,
        500.0,
        1000.0,
        2000.0,
        20000.0,
        200000.0,
    ]
)
DEFAULT_CONTACT = (0.0, 5.0, np.inf)


@dataclass
class Grid:
    step: float = 0.4
    duration_mm: float = 4.0
    width: float = 6.0
    length: float = 10.0
    right: float = 6.0
    radius: float = 12.0
    surface: str = "soda"
    film: float = 0.0
    mass: float = 0.5
    glass: float = 1.0
    backing: tuple | None = None
    film_eps: float = 2.1
    below: float = 6.0

    def __post_init__(self):
        h = self.step
        self.points = drop(self.mass, self.surface)["points"]
        self.model = m = Window(
            h,
            self.radius,
            Stack(
                half=self.radius,
                above=9,
                below=self.below,
                film=self.film,
                glass=self.glass,
                film_eps=self.film_eps,
            ),
            self.backing,
        )
        self.steps = round(self.duration_mm / h)
        assert abs(h * self.steps - self.duration_mm) < 1e-8
        x, y = m.x[:, None], m.y[None, :]
        self.sites = (
            (x >= -self.length) & (x < self.right) & (y >= -self.width) & (y < 0.0)
        )
        self.indices = np.nonzero(self.sites)
        self.size = len(self.indices[0])
        self.wall = np.column_stack([*self.indices, np.full(self.size, m.wall)])
        # Keep inverse-kernel gathers bounded when resolving narrow bands.
        self.G = np.empty((self.size, self.size))
        for start in range(0, self.size, 192):
            self.G[start : start + 192] = m.block(
                self.wall[start : start + 192], self.wall
            )
        self.xy = np.column_stack([x[self.indices[0], 0], y[0, self.indices[1]]])
        self.domain = np.full(self.sites.shape, -1, int)
        self.domain[self.indices] = np.arange(self.size)
        edges = []
        for di, dj in ((1, 0), (0, 1)):
            a = self.domain[self.indices]
            b = self.domain[self.indices[0] + di, self.indices[1] + dj]
            edges.append(np.c_[a[b >= 0], b[b >= 0]])
        self.edges = np.vstack(edges)

    def footprint(self, position):
        return np.hypot(self.xy[:, 0] - position, self.xy[:, 1]) <= self.points[-1][0]


class Pose:
    def __init__(self, grid, at, *, factor=True):
        g = grid
        m = g.model
        self.grid = g
        self.wet = g.footprint(at)
        self.free = free = np.flatnonzero(~self.wet)
        tags = g.wall[free]
        layers = m.body(g.points, at)
        assert set(map(tuple, g.wall[self.wet])) == set(map(tuple, layers[0]))
        metal = np.vstack(layers)
        self.metal = metal
        G = np.block([[m.block(a, b) for b in layers] for a in layers])
        B = np.vstack([m.block(a, tags) for a in layers])
        self.constraint = cho_solve(cho_factor(G), np.c_[np.ones(len(G)), B])
        self.w = 1 - B.T @ self.constraint[:, 0]
        self.cap = float(self.constraint[:, 0].sum())
        H = (
            g.G[np.ix_(free, free)]
            - B.T @ self.constraint[:, 1:]
            + np.outer(self.w, self.w) / self.cap
        )
        self.H = (H + H.T) / (2 * EPS0)
        if factor:
            self.C = cholesky(self.H, lower=True)
        indices = np.full(g.size, -1, int)
        indices[free] = np.arange(len(free))
        a, b = indices[g.edges.T]
        link = (a >= 0) & (b >= 0)
        self.edges = np.c_[a[link], b[link]]
        self.border = np.maximum(a[~link], b[~link])
        self.border = self.border[self.border >= 0]

    def conductance(self, contact_length):
        a, b = self.edges.T
        border = self.border
        # Each dry-dry link is one square. Extra contact resistance is
        # equivalent to a strip of the same sheet with length contact_length.
        strength = 1 / (1 + contact_length / self.grid.step)
        vals = np.r_[
            np.tile(np.ones(len(a)), 2),
            np.tile(-np.ones(len(a)), 2),
            np.full(len(border), strength),
        ]
        n = len(self.free)
        return coo_matrix(
            (vals, (np.r_[a, b, a, b, border], np.r_[a, b, b, a, border])), shape=(n, n)
        ).tocsr()

    def modes(self, contact_length):
        lap = self.conductance(contact_length)
        matrix = self.C.T @ (lap @ self.C)
        # C.T q transforms H to the identity in the electrostatic energy.
        rates, modes = eigh(matrix, driver="evd", overwrite_a=True)
        if rates[0] < -1e-8:
            raise ArithmeticError("active shunt")
        if abs(lap.sum()) < 1.0e-10:
            assert abs(rates[0]) < 1e-7
            rates[0] = 0.0
        return np.maximum(0.0, rates) * 0.001, modes

    def evolve(self, q, time, mode):
        rate, U = mode
        transformed = U.T @ (self.C.T @ q)
        return solve_triangular(
            self.C.T, U @ (np.exp(-rate[:, None] * time) * transformed), lower=False
        )

    def solve_gas(self, q, strip):
        # q in pC, the potential kernel was computed before multiplying by ε0.
        v = -self.w @ q / self.cap
        metal = self.constraint[:, 0] * v - self.constraint[:, 1:] @ q
        assert abs(metal.sum() + q.sum()) < 1e-7
        volume = solve_volume(
            self.grid.model,
            np.vstack([self.metal, self.grid.wall[self.free]]),
            np.r_[metal, q] / EPS0,
        )
        i, j, k = self.metal.T
        err = float(np.max(abs(volume[k, i, j] - v / EPS0)))
        a, b, c = self.grid.wall[self.free].T
        local = volume[c, a, b] - v / EPS0
        assert abs(local - self.H @ q).max() < 1e-7 and err < 1e-7
        return dict(
            model=self.grid.model,
            phi=volume - v / EPS0,
            boundary=self.metal,
            island=0,
            area=strip.sum() * 2 * self.grid.step**2,
            residual=err,
            energy_pJ=float(q @ local),
            factor=float(-q.min() / self.grid.step**2),
            peakV=float(-local.min()),
            free=strip,
        )


def walk(grid, contacts=DEFAULT_CONTACT, times=TIMES, check_gas=False):
    g = grid
    shape = (len(contacts), g.size, len(times))
    q = np.zeros(shape)
    swept = np.zeros(shape[1], bool)
    neutral = np.zeros((len(contacts), len(times)))
    prev = g.footprint(-g.duration_mm)
    work = []
    loss = np.zeros((len(contacts), len(times)))
    step_t = times / g.steps
    for n in range(1, g.steps + 1):
        at = g.step * (n - g.steps)
        scene = Pose(g, at)
        # The strip is created at the midpoint of each travel increment.
        deposit = prev & ~scene.wet
        assert not np.any(swept & deposit)
        swept |= deposit
        prev = scene.wet
        dt = step_t * (0.5 if n == g.steps else 1.0)
        # Charge returning to the metal as the leading edge advances.
        neutral -= 2 * q[:, scene.wet].sum(axis=1)
        q[:, scene.wet] = 0.0
        q[:, deposit] -= g.step**2
        for i, contact in enumerate(contacts):
            init = q[i, scene.free]
            form = scene.modes(contact)
            end = scene.evolve(init, dt, form)
            if np.isinf(contact):
                assert abs(init.sum(axis=0) - end.sum(axis=0)).max() < 1.0e-7
            before = np.sum((scene.C.T @ init) ** 2, axis=0)
            after = np.sum((scene.C.T @ end) ** 2, axis=0)
            assert (after - before).max() < 1.0e-6
            loss[i] += before - after
            q[i, scene.free] = end
            for j, t in enumerate(times):
                work.append(
                    dict(
                        step=n,
                        position=at,
                        contact=i,
                        scaled_ms=float(t),
                        charge_pC=float(-2 * end[:, j].sum()),
                        energy_pJ=float(after[j]),
                    )
                )
        print("step", n, g.steps, flush=True)
    mask = np.zeros_like(g.sites)
    mask[g.indices] = swept
    area = float(g.step**2 * swept.sum() * 2)
    display = []
    records = []
    for i, contact in enumerate(contacts):
        values = q[i, scene.free]
        potential = scene.H @ values
        assert abs(-2 * values[:, 0].sum() - area) < 1e-7
        for j, t in enumerate(times):
            current = values[:, j]
            volts = potential[:, j]
            field = float(-volts.min())
            remaining = float(-2 * current.sum())
            energy = float(current @ volts)
            share = float(-2 * q[i, swept, j].sum() / area)
            record = dict(
                contact=i,
                scaled_ms=float(t),
                area_mm2=area,
                available_pC=remaining,
                net=remaining / area,
                within=share,
                peak_V=field,
                voltage_ratio=field / float(-potential[:, 0].min()),
                final_pJ=energy,
                energy_ratio=energy / float(values[:, 0] @ potential[:, 0]),
                loss_pJ=float(loss[i, j]),
                overrun=float(neutral[i, j] / area),
            )
            if check_gas and t in (0.0, 2.0, 20.0, 50.0, 100.0, 200.0, 500.0, 2000.0):
                simulated = scene.solve_gas(current, mask)
                a = screening(simulated, pressures=(40.0,))
                record["required"] = (
                    float(a["rows"][0]["threshold"]) if a["rows"] else None
                )
                record["hits"] = a["hits"]
                record["accepted"] = a["rows"][0]["accepted"] if a["rows"] else 0
            else:
                record.update(required=None, hits=None, accepted=None)
            records.append(record)
            if g.step == 0.25:
                xi, yi = g.indices

                def picture(vals):
                    img = np.zeros_like(mask, dtype=float)
                    img[xi[scene.free], yi[scene.free]] = vals
                    sub = img[xi.min() : xi.max() + 1, yi.min() : yi.max() + 1].T
                    return np.round(sub, 5).tolist()

                display.append(
                    dict(
                        **record,
                        density=picture(-current / g.step**2),
                        volts=picture(-volts),
                    )
                )
    return dict(
        step=g.step,
        steps=g.steps,
        grid=g.size,
        tracks=work,
        rows=records,
        maps=display,
        radius=g.points[-1][0],
    )


def study(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    results = {}
    cases = dict(
        main=dict(step=0.25),
        rough=dict(step=0.40),
        extent=dict(step=0.4, width=8.0, length=12.0, right=8.0, radius=16.0),
        surface=dict(step=0.25, surface="af", film=0.1),
        grid=dict(step=0.2),
        enlarged=dict(step=0.25, width=8.0, length=12.0, right=8.0, radius=16.0),
    )
    for name, params in cases.items():
        dest = folder / (name + ".json")
        if not dest.exists():
            g = Grid(**params)
            r = walk(g, check_gas=name in ("main", "grid", "surface", "enlarged"))
            dest.write_text(json.dumps(r, separators=(",", ":")))
        results[name] = json.loads(dest.read_text())
        print("completed", name, flush=True)
    for key, filename in [("rows", "metal-slide.csv"), ("tracks", "metal-history.csv")]:
        with (ROOT / "web/public/lab" / filename).open("w", newline="") as f:
            wr = csv.DictWriter(f, fieldnames=["model", *results["main"][key][0]])
            wr.writeheader()
            for name, r in results.items():
                for row in r[key]:
                    wr.writerow(dict(model=name, **row))
    output = {
        name: dict(step=r["step"], grid=r["grid"], radius=r["radius"], rows=r["rows"])
        for name, r in results.items()
    }
    output["maps"] = results["main"]["maps"]
    (ROOT / "web/app/gallium/sliding.json").write_text(
        json.dumps(output, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory")
    study(parser.parse_args().directory)
