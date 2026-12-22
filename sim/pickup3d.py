"""3-D verification of the segmented pickup using a layered Green function.
Grounded rectangular box. Lateral sine modes diagonalise the discrete
Laplacian. Only the conducting boundaries are unknowns in the final solve.
Run after gallium.py. No measured charge data are used by this solver.
"""

from __future__ import annotations

import csv
from dataclasses import asdict
import json
import numpy as np
from scipy import ndimage as nd
from scipy.fft import dctn
from scipy.linalg import cho_factor, cho_solve

if __package__:
    from .gallium import EPS0, ROOT, Stack, response
else:
    from gallium import EPS0, ROOT, Stack, response


class Window:
    def __init__(
        self,
        step=0.5,
        side=16.0,
        stack=Stack(),
        backing=None,
        roof=None,
        cap=None,
        dividers=(),
    ):
        self.stack = stack
        self.step = step
        # Odd interval count puts the midline between nodes. Each conductor
        # site below the centre line is paired with its mirror on the far side.
        self.nx, self.ny = [2 * round(s / step) + 1 for s in (stack.half, side)]
        self.x = (np.arange(self.nx + 1) - self.nx / 2) * step
        self.y = (np.arange(self.ny + 1) - self.ny / 2) * step

        def levels(a, b):
            return (
                np.linspace(a, b, max(1, round((b - a) / step)) + 1)[:-1]
                if b > a
                else []
            )

        plate = -stack.glass - stack.film
        below = levels(-stack.below, plate)
        if backing is not None:
            gap, thickness, permittivity = backing
            top = plate - gap
            bottom = top - thickness
            assert -stack.below < bottom < top <= plate and permittivity >= 1
            below = np.r_[
                levels(-stack.below, bottom), levels(bottom, top), levels(top, plate)
            ]
        gas = levels(0, stack.above)
        if roof is not None:
            start, thick, rel = roof
            assert 0.0 < start < start + thick < stack.above and rel >= 1.0
            gas = np.r_[
                levels(0, start),
                levels(start, start + thick),
                levels(start + thick, stack.above),
            ]
        if cap is not None:
            if roof is None:
                raise ValueError("second dielectric requires an upper face")
            gap2, thick2, rel2 = cap
            start2 = start + thick + gap2
            if not (
                thick2 > 0 and gap2 >= 0 and start2 + thick2 < stack.above and rel2 >= 1
            ):
                raise ValueError("upper backing")
            gas = np.r_[
                levels(0, start),
                levels(start, start + thick),
                levels(start + thick, start2),
                levels(start2, start2 + thick2),
                levels(start2 + thick2, stack.above),
            ]
        z = np.r_[
            below,
            levels(plate, -stack.film),
            levels(-stack.film, 0),
            gas,
            stack.above,
        ]
        if dividers:
            # Plate offsets are specified from the inner liner's rear face.
            # Rebuild equal-z intervals *inside each pocket*, not inside
            # the contact gap or either solid wall.
            if backing is None or cap is None or backing[0] != cap[0]:
                raise ValueError("matched rear spaces required")
            edges = [0.0, *(v for a, b, _ in dividers for v in (a, b)), backing[0]]
            if min(np.diff(edges)) < 1e-7 or any(e < 1 for _, _, e in dividers):
                raise ValueError("divider ordering")
            for coords in (
                plate - np.array(edges[::-1]),
                start + thick + np.array(edges),
            ):
                inner = [levels(a, b) for a, b in zip(coords, coords[1:])]
                z = np.concatenate(
                    [z[z < coords[0] - 1e-9], *inner, z[z > coords[-1] - 1e-9]]
                )
            assert np.min(np.diff(z)) > 1e-8
        self.z = z
        self.pad = int(np.argmin(abs(z - plate)))
        self.wall = int(np.argmin(abs(z)))
        self.cache = {}
        # Conductances in mm, before multiplication by vacuum permittivity.
        dz = np.diff(z)
        mid = (z[1:] + z[:-1]) / 2
        eps = np.where(
            mid < plate,
            1.0,
            np.where(
                mid < -stack.film, stack.eps, np.where(mid < 0, stack.film_eps, 1.0)
            ),
        )
        if backing is not None:
            eps[(mid > bottom) & (mid < top)] = permittivity
        if roof is not None:
            eps[(mid > start) & (mid < start + thick)] = rel
        if cap is not None:
            eps[(mid > start2) & (mid < start2 + thick2)] = rel2
        for a, b, e in dividers:
            for coords in (plate - mid, mid - start - thick):
                selected = (coords > a) & (coords < b)
                assert abs(dz[selected].sum() - (b - a)) < 1e-8
                eps[selected] = e
        self.interval_epsilon = eps
        vertical = step**2 * eps / dz
        lateral = (eps[1:] * dz[1:] + eps[:-1] * dz[:-1]) / 2

        def eigen(n):
            return 2 - 2 * np.cos(np.pi * np.arange(1, n) / n)

        lambdas = eigen(self.nx)[:, None] + eigen(self.ny)[None, :]
        diag = (vertical[1:] + vertical[:-1])[:, None, None] + lateral[
            :, None, None
        ] * lambdas
        self.links = vertical[1:-1]
        # LDL^T elimination, then diagonal of the inverse by backward recursion.
        for k, w in enumerate(self.links):
            diag[k + 1] -= w * w / diag[k]
        self.pivots = diag
        inv = 1 / diag
        for k in reversed(range(len(self.links))):
            inv[k] += (self.links[k] / diag[k]) ** 2 * inv[k + 1]
        self.inverse_diag = inv

    def kernel(self, i, j):
        a, b = sorted((int(i) - 1, int(j) - 1))
        if (a, b) not in self.cache:
            value = self.inverse_diag[b].copy()
            for z in range(a, b):
                value *= self.links[z] / self.pivots[z]
            # Product-to-sum in both sine bases. Endpoint modes vanish.
            self.cache[(a, b)] = dctn(np.pad(value, 1), type=1) / (
                4 * self.nx * self.ny
            )
        return self.cache[(a, b)]

    def block(self, a, b, *, mirrored=True):
        x, y, z = a.T
        X, Y, Z = b.T
        if not (np.all(z == z[0]) and np.all(Z == Z[0])):
            raise ValueError("each block must have constant height")
        K = self.kernel(z[0], Z[0])

        def indices(u, v, n):
            total = u[:, None] + v
            return abs(u[:, None] - v), np.minimum(total, 2 * n - total)

        minus, plus = indices(x, X, self.nx)
        # Half-domain symmetry. A fixed wall patch is represented by a
        # symmetric pair of sample points at equal x on both sides of y=0.
        result = 0
        for t in (Y, self.ny - Y) if mirrored else (Y,):
            m, p = indices(y, t, self.ny)
            result = result + K[minus, m] - K[plus, m] - K[minus, p] + K[plus, p]
        return result

    def electrodes(self):
        i, j = np.nonzero(
            (abs(self.x[:, None]) < self.stack.extent)
            & (abs(self.x[:, None]) > self.stack.separation / 2)
            & (self.y > -self.stack.width / 2)
            & (self.y < 0)
        )
        pads = np.c_[i, j, i * 0 + self.pad]
        return pads, np.c_[self.x[i] < 0, self.x[i] > 0].astype(float)

    def body(self, points, pos):
        r, h = np.array(points).T
        x, y = self.x[:, None], self.y[None, :]
        rxy = np.hypot(x - pos, y)
        inside = rxy[None, :, :] <= np.interp(self.z, h[::-1], r[::-1])[:, None, None]
        inside[(self.z < 0) | (self.z > h[0])] = False
        boundary = inside & ~nd.binary_erosion(inside)
        layers = []
        for k in np.nonzero(np.any(boundary, axis=(1, 2)))[0]:
            i, j = np.nonzero(boundary[k] & (y < 0))
            if len(i):
                layers.append(np.c_[i, j, i * 0 + k])
        return layers

    def prepare(self, pads, drive):
        # Factor the electrode block once and eliminate it at every position.
        factor = cho_factor(self.block(pads, pads))
        bare = cho_solve(factor, drive)
        return factor, bare

    def weighting(self, drop, pads, drive, factor, bare):
        coupling = np.vstack([self.block(layer, pads) for layer in drop])
        metal = np.block([[self.block(a, b) for b in drop] for a in drop])
        back = cho_solve(factor, coupling.T)
        schur = metal - coupling @ back
        rhs = np.column_stack((-coupling @ bare, np.ones(len(metal))))
        qd = cho_solve(cho_factor(schur), rhs)
        sums = qd.sum(axis=0)
        potential = -sums[:2] / sums[2]
        qd = qd[:, :2] + qd[:, 2, None] * potential
        assert abs(qd.sum(axis=0)).max() < 1e-8
        qp = bare - back @ qd
        assert abs(coupling @ qp + metal @ qd - potential).max() < 1e-8
        capacity = 2 * EPS0 * drive.T @ qp
        assert abs(capacity[0, 1] - capacity[1, 0]) < 1e-8
        return potential, qp, qd, capacity

    def sweep(self, points, positions, *, track=False):
        pads, drive = self.electrodes()
        factor, bare = self.prepare(pads, drive)
        centre = np.searchsorted(self.x, self.stack.trail)
        wall = np.array([[centre + i, self.ny // 2, self.wall] for i in (-1, 0)])
        wall_pad = self.block(wall, pads).mean(axis=0)
        # Each newly uncovered strip is centred just behind the contact
        # patch. Average over its width and over the two bracketing x sites.
        if track:
            track_x = np.asarray(positions[1:]) - points[-1][0] - 0.5
            u = np.searchsorted(self.x, track_x)
            cols = np.stack((u - 1, u), axis=1)
            w = (track_x - self.x[u - 1]) / self.step
            weights = np.stack((1 - w, w), axis=1)
            yy = np.where((self.y < 0) & (self.y > -points[-1][0]))[0]
            marks = np.array([[i, j, self.wall] for i in cols.ravel() for j in yy])
            mark_pad = self.block(marks, pads)
        for i, x in enumerate(positions):
            drop = self.body(points, x)
            potential, qp, qd, capacity = self.weighting(
                drop, pads, drive, factor, bare
            )
            wp = np.hstack([self.block(wall, a) for a in drop]).mean(axis=0)
            trail = wall_pad @ qp + wp @ qd
            row = [x]
            for mode in (np.array([-0.5, 0.5]), np.ones(2)):
                row.extend([potential @ mode, trail @ mode, mode @ capacity @ mode])
            if track:
                mark_d = np.hstack([self.block(marks, a) for a in drop])
                taps = (
                    (mark_pad @ qp + mark_d @ qd)
                    .reshape(len(track_x), 2, len(yy), 2)
                    .mean(axis=2)
                )
                taps = (taps * weights[:, :, None]).sum(axis=1)
                # Transfer +1 pC in total to the metal, uniformly per unit of travel.
                # Each old strip carries the opposite charge and remains in place.
                inc = (i * potential - taps[:i].sum(axis=0)) / len(track_x)
                row.extend([(inc[1] - inc[0]) / 2, inc.sum()])
            yield row


def generate():
    data = ROOT / "web/app/gallium"
    shapes = json.loads((data / "profiles.json").read_text())["shapes"]
    results = {}
    for key, stack, step, side, pitch in [
        ("plain", Stack(), 0.5, 16.0, 0.5),
        ("film", Stack(film=0.1), 0.5, 16.0, 0.5),
        ("refined", Stack(), 0.25, 16.0, 2.0),
        ("far", Stack(above=24, below=16, half=48), 0.5, 24.0, 2.0),
    ]:
        model = Window(step, side, stack)
        rows = np.array(
            list(model.sweep(shapes[1]["points"], np.arange(-10.0, 10.0 + 1e-8, pitch)))
        )
        print(key, response(rows), flush=True)
        results[key] = dict(
            step=step,
            side=side,
            stack=asdict(stack),
            metrics=response(rows),
            rows=rows.round(7).tolist(),
        )
    with (ROOT / "web/public/lab/metal-3d.csv").open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow(
            [
                "geometry",
                "x_mm",
                "body_diff",
                "wall_diff",
                "C_diff_pF",
                "body_tied",
                "wall_tied",
                "C_tied_pF",
            ]
        )
        for key, r in results.items():
            out.writerows([[key, *line] for line in r["rows"]])
    (data / "pickup.json").write_text(json.dumps(results, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    generate()
