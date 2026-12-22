"""Linear polarimetry of a near-tangent spot through a covered coupon.

Only the single-hit region is used. Intensities add across rays, fields
within each ray. Lengths in mm, film thickness in nm, angles in degrees.
"""

from dataclasses import dataclass

import numpy as np

from .glass_edge import Pair, amplitude


def skin(gap=0.0, oxide=3.0, n=1.82):
    if not (0 <= gap < 1e3 and 0 <= oxide < 1e3 and n > 0):
        raise ValueError("film")
    return ((1.0, float(gap)), (n, float(oxide)))


def normalized(stokes):
    if np.any(stokes[0] <= 0):
        raise ValueError("zero power")
    return stokes[1:] / stokes[0]


def launch(pair, polarizer=45.0, phase=0.0, center=0.0):
    """Radius of first metal hit and Jones/Stokes paths for a dry plate."""
    q = pair.ray
    if np.any(pair.total == 0) or abs(center) > 0.5:
        raise ValueError("path")
    a = (q.phase - center * pair.drift) % q.step
    offset = q.offset - center * np.sqrt(1 - pair.drift**2)
    nearest = np.hypot(np.minimum(a, q.step - a), offset)
    limit = np.hypot(np.maximum(a, q.step - a), offset).min()
    d = [amplitude(q.angle, k, q.wave, q.index, surface=1.0) for k in "sp"]
    path = [v**pair.total for v in d]
    dry = pair.stokes(*path, polarizer, phase)
    return Spot(pair, polarizer, phase, nearest, limit, path, d, dry)


@dataclass
class Spot:
    pair: Pair
    polarizer: float
    phase: float
    first: np.ndarray
    limit: float
    path: list
    factor: list
    dry: np.ndarray

    def change(self, films=(), surface=None):
        a = [
            p
            * (
                amplitude(
                    self.pair.ray.angle,
                    k,
                    self.pair.ray.wave,
                    self.pair.ray.index,
                    films=films,
                    surface=surface,
                )
                / d
            )
            for k, p, d in zip("sp", self.path, self.factor)
        ]
        return self.pair.stokes(*a, self.polarizer, self.phase) - self.dry

    def sample(self, regions=()):
        """Concentric zones (outer radius, films[, backing index]), wet disk first."""
        result = self.dry.sum(axis=1)
        last = 0.0
        for region in regions:
            r = region[0]
            if not last < r < self.limit:
                raise ValueError("zone radius")
            take = (last < self.first) & (self.first <= r)
            result += self.change(*region[1:])[:, take].sum(axis=1)
            last = r
        return result / self.pair.ray.count

    def menu(self, maxgap=3.0, interval=0.5, oxide=(3.0,), indices=(1.82,), radii=None):
        g = np.linspace(0.0, maxgap, round(maxgap / interval) + 1)
        changes = np.stack(
            [self.change(skin(x, o, n))[:3] for n in indices for o in oxide for x in g],
            axis=1,
        )
        if radii is None:
            radii = np.arange(4600, 4821) / 1000
        return family(self, changes, radii)


def axes(steps=36):
    # Extra normals near a typical gap derivative; the box facets are exact.
    t = np.deg2rad(
        np.unique(np.r_[np.arange(steps) * 180.0 / steps, np.arange(20, 74, 0.5), 90.0])
    )
    w = np.c_[np.cos(t), np.sin(t)]
    return w / np.sum(abs(w), axis=1)[:, None]


def family(spot, changes, radii):
    radii = np.asarray(radii)
    if (
        radii.ndim != 1
        or radii[0] <= 0
        or np.any(np.diff(radii) <= 0)
        or radii[-1] >= spot.limit
    ):
        raise ValueError("outside single hit scan")
    # Sort once. Each trial radius wets a prefix of the same rays.
    order = np.argsort(spot.first)
    count = np.searchsorted(spot.first[order], radii, side="right")
    c = changes[:, :, order[: count[-1]]].copy(order="C")
    dry = spot.dry[:3].sum(axis=1)
    return Family(radii, count, dry, c)


@dataclass
class Family:
    radii: np.ndarray
    count: np.ndarray
    dry: np.ndarray
    changes: np.ndarray

    def curves(self):
        """Each entry uses one common gap over all hits."""
        total = (
            self.dry[:, None, None]
            + np.pad(np.cumsum(self.changes, axis=-1), ((0, 0), (0, 0), (1, 0)))[
                :, :, self.count
            ]
        )
        return normalized(total)

    def possible(self, obs, error=0.001, normals=None):
        """Necessary tests for variable per-hit gaps; returns an outer mask.

        For L1-normalized w and observation z in normalized Q,U, a match
        needs w.(Q,U) - (w.z + error) S0 <= 0. Minimize the left hand
        side over the menu independently per hit. If even that minimum
        is positive there is no match. Check the reverse inequality too.
        Each normal is allowed to pick its own gaps, never certifying a fit.
        """
        if (
            error < 0
            or not np.isfinite(error)
            or np.shape(obs) != (2,)
            or not np.isfinite(obs).all()
        ):
            raise ValueError("observation")
        w = axes() if normals is None else np.asarray(normals)
        if (
            w.ndim != 2
            or w.shape[1] != 2
            or not np.allclose(np.sum(abs(w), axis=1), 1.0)
        ):
            raise ValueError("normal scale")
        c = self.count
        valid = np.ones(len(c), dtype=bool)
        d, a, b = self.changes
        for x, y in w:
            z = x * obs[0] + y * obs[1]
            base = x * self.dry[1] + y * self.dry[2] - z * self.dry[0]
            t = x * a + y * b - z * d
            u = error * d
            upper = (
                np.r_[0.0, (t + u).max(axis=0).cumsum()][c] + base + error * self.dry[0]
            )
            lower = (
                np.r_[0.0, (t - u).min(axis=0).cumsum()][c] + base - error * self.dry[0]
            )
            valid &= (upper >= -1e-11 * self.dry[0]) & (lower <= 1e-11 * self.dry[0])
            if not valid.any():
                break
        return valid
