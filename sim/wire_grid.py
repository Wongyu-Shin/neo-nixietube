"""Anode combs read through parallel heated wires in a planar neon cell.

x across wires, y along them, z normal to the anode. All lengths in mm.
Laplace equation with graded, separable finite volumes. A charge basis on
each metal surface avoids resolving the free gas in each Krylov iteration.
"""

from dataclasses import dataclass

import numpy as np
from scipy.linalg import eigh_tridiagonal
from scipy.fft import dct, idct
from scipy.sparse.linalg import cg, LinearOperator
import shapely


@dataclass(frozen=True)
class Layout:
    count: int = 3
    pitch: float = 2.8
    vertical: bool = True
    h: float = 0.2
    width: float = 0.012
    gap: float = 1.5
    after: float = 1.5
    rear: float = 2.4
    factor: float = 1.85
    bias: float = 10.0
    volt: float = 24.0
    feet: bool | str = False
    lip: float = 0.0  # aperture half-height of grounded retainer at |y|>=lip
    floor: float = 0.3
    gauge: float = 0.1
    spacing: float = 12.0
    rib: float = 0.0
    shift: float = 0.0  # filament mounting offset
    bar_shift: float = 0.0
    wall: float | None = None  # metal backing and conducting window, same V
    loss: float = 0.0  # work-function difference (steel minus hot cathode), eV
    guard: float = 0.0  # retainer bias relative to the common filament return
    glass: float = 0.0  # additional eV on the conducting window

    @property
    def groups(self):
        return (
            np.arange(-2, 3) * self.spacing if self.vertical else np.array([-8.6, 8.6])
        )

    @property
    def dividers(self):
        return (np.arange(6) - 2.5) * self.spacing + self.bar_shift

    @property
    def centers(self):
        return (
            self.groups[:, None]
            + self.shift
            + (np.arange(self.count) - (self.count - 1) / 2) * self.pitch
        )

    @property
    def span(self):
        return (25 if self.spacing <= 10.0 else 32, 22) if self.vertical else (20, 37)

    def select(self, digit):
        return (digit % 5, digit // 5) if self.vertical else (1 - digit // 5, digit % 5)

    def domain(self):
        gap, h = self.gap, self.h
        # Coarsest interval h away from wires. Include both metal faces.
        a, b = self.span
        edges = np.ravel(self.centers)
        if np.any(np.diff(edges) <= self.width * 3) or max(abs(edges)) > a - h:
            raise ValueError("wires overlap")
        x = graded(-a, a, h, edges - self.width / 2, self.width, self.factor)
        if self.rib:
            if (
                self.lip <= 0
                or not 0 < self.rib <= 1.25
                or max(abs(self.dividers)) + self.rib / 2 >= a
            ):
                raise ValueError("guard ribs")
            limits = (self.dividers[:, None] + np.array([-1, 1]) * self.rib / 2).ravel()
            keep = abs(x[:, None] - limits).min(axis=1) > 0.24 * min(self.h, self.rib)
            x = np.sort(np.round(np.r_[x[keep], limits], 10))
        n = round(2 * b / h)
        y = ((np.arange(n) + 0.5) / n * 2 - 1) * b
        if self.lip and (
            not self.vertical
            or self.lip >= b
            or not 0.1 <= self.floor < gap - self.gauge
            or self.gauge <= 0
        ):
            raise ValueError("retainer clearance")
        rails = (self.floor, round(self.floor + self.gauge, 10)) if self.lip else ()
        if self.rear <= 0.2:
            raise ValueError("backing clearance")
        z = graded(
            -self.rear,
            gap + self.after,
            min(h, 0.1),
            [gap],
            self.width,
            self.factor,
            extra=[-0.2, 0.0, *rails],
        )
        z = z[(z <= -0.2) | (z >= 0.0)]
        if self.lip:
            z = z[(z <= rails[0]) | (z >= rails[1])]
        return x, y, z


def graded(lo, hi, h, starts, width, factor, extra=()):
    """Closed intervals of width w with geometric refinement outside."""
    if (
        not np.isfinite([h, factor, width, lo, hi]).all()
        or h <= 0
        or factor <= 1
        or width <= 0
        or hi <= lo
    ):
        raise ValueError("invalid grid")
    nodes = [lo, *extra, hi]
    starts = np.asarray(starts)
    for a in starts:
        nodes.extend((a, a + width))
    lines = np.array(sorted(nodes))
    if np.any(np.diff(lines) <= 1e-8) or lines[0] != lo or lines[-1] != hi:
        raise ValueError("invalid electrodes")
    steps = [lo]
    for a, b in zip(lines[:-1], lines[1:]):
        if a in starts:
            steps.append(b)
            continue
        left = np.any(abs(starts + width - a) < 1e-8)
        right = b in starts
        w = width * 0.55
        series = []
        while w < h * 0.8 and w + sum(series) < (b - a) * 0.4:
            series.append(w)
            w *= factor
        l = a + (sum(series) if left else 0)
        r = b - (sum(series) if right else 0)
        if left:
            steps.extend(a + np.cumsum(series))
        steps.extend(np.linspace(l, r, int(np.ceil((r - l) / h - 1e-6)) + 1)[1:-1])
        if right:
            steps.extend((b - np.cumsum(series))[::-1])
        steps.append(b)
    return np.round(steps, 10)


def modes(nodes, plates=False):
    # Neumann flux at the endpoints. Weights are dual cell widths.
    interval = np.diff(nodes)
    mass = 0.5 * (np.r_[0, interval] + np.r_[interval, 0])
    d = 1 / interval
    diag = (np.r_[0, d] + np.r_[d, 0]) / mass
    edge = -d / np.sqrt(mass[1:] * mass[:-1])
    if plates:
        # Zero correction on both z faces. Two dummy columns with zero
        # weight preserve the charge-grid shape and drop surface sources.
        core, base = eigh_tridiagonal(diag[1:-1], edge[1:-1])
        values = np.r_[core, 1.0, 1.0]
        u = np.zeros((len(nodes), len(nodes)))
        u[1:-1, :-2] = base
    else:
        values, u = eigh_tridiagonal(diag, edge)
        values[0] = 0.0
    return values, u / np.sqrt(mass[:, None]), mass


def outlines(feet=False):
    from cad.folio import plates

    return [part if feet else face for face, part, _ in plates()]


class Solver:
    def __init__(self, layout=Layout()):
        self.a = layout
        self.x, self.y, self.z = layout.domain()
        self.nx, self.ny, self.nz = map(len, (self.x, self.y, self.z))
        h = self.y[1] - self.y[0]
        self.h = h
        kx, self.ux, mx = modes(self.x)
        kz, self.uz, mz = modes(self.z, layout.wall is not None)
        ky = (2 * np.sin(np.pi * np.arange(self.ny) / (2 * self.ny)) / h) ** 2
        # Two surfaces per object, with no interior z slices.
        self.planes = np.searchsorted(
            self.z, [-0.2, 0, layout.gap, round(layout.gap + layout.width, 10)]
        )
        assert (
            self.planes[1] == self.planes[0] + 1
            and self.planes[2] + 1 == self.planes[3]
        )
        mask = np.full((self.ny, self.nx), -1, dtype=np.int32)
        x, y = self.x[None, :], self.y[:, None]
        for i, s in enumerate(outlines(layout.feet)):
            mask[shapely.intersects_xy(s, *((x, y) if layout.vertical else (y, x)))] = (
                layout.select(i)[1]
            )
        if layout.feet == "rail":
            if not layout.vertical:
                raise ValueError("comb alignment")
            from cad.wirecomb import rows

            mask.fill(-1)
            for j, g in enumerate(rows(layout.spacing)):
                mask[shapely.intersects_xy(g, x, y)] = j
        self.anode = mask
        # All wires are clamped to the return during the read slot.
        hot = np.full_like(mask, -1)
        self.filaments = np.zeros(self.nx - 1, dtype=np.uint8)
        for j, centers in enumerate(layout.centers):
            for c in centers:
                k = int(np.argmin(abs(self.x - c + layout.width * 0.5)))
                assert abs(self.x[k + 1] - c - layout.width * 0.5) < 1e-8
                hot[:, k : k + 2] = 10 + j
                self.filaments[k] = 1
        tag = np.stack((mask, mask, hot, hot))
        self.bars = np.zeros(self.nx - 1, np.uint8)
        self.side = self.roof = -1
        self.lip = 0.0
        if layout.lip:
            self.side = int(np.searchsorted(self.y, layout.lip - 1e-8))
            self.lip = self.y[self.side]
            self.roof = int(np.searchsorted(self.z, layout.floor))
            self.planes = np.r_[self.planes, self.roof, self.roof + 1]
            assert (
                abs((self.z[self.roof + 1] - self.z[self.roof]) - layout.gauge) < 1.0e-8
            )
            shield = np.where(
                abs(self.y[:, None]) >= self.lip - 1e-8, 20, -1
            ) + np.zeros_like(mask)
            if layout.rib:
                spans = (
                    abs(self.x[:, None] - layout.dividers).min(axis=1)
                    <= layout.rib / 2 + 1e-8
                )
                shield[:, spans] = 20
                self.bars[:] = spans[:-1] & spans[1:]
            tag = np.concatenate([tag, [shield, shield]])
        self.levels = len(self.planes)
        self.ix = np.nonzero(tag >= 0)
        self.tag = tag[self.ix]
        self.sz = tag.shape
        # Modal kernel maps nodal charge to potential. Neumann zero mode
        # fixed to zero, total charge constraint enforced separately.
        inv = kz[:, None, None] + ky[None, :, None] + kx[None, None, :]
        if layout.wall is None:
            inv[0, 0, 0] = 1.0
        np.reciprocal(inv, out=inv)
        if layout.wall is None:
            inv[0, 0, 0] = 0.0
        self.inv = inv
        self.w = self.uz[self.planes]
        self.g = (
            np.einsum("aj,bj->abj", self.w, self.w).reshape(self.levels**2, self.nz)
            @ inv.reshape(self.nz, -1)
            / h
        ).reshape(self.levels, self.levels, self.ny, self.nx)
        self._neutral = None
        self.grid_mass = (mx, mz)
        self.stats = []

    def coefficients(self, q):
        rho = np.zeros(self.sz)
        rho[self.ix] = q
        return dct(rho @ self.ux, axis=1, norm="ortho")

    def kernel(self, q):
        v = np.einsum("abji,bji->aji", self.g, self.coefficients(q))
        return idct(v @ self.ux.T, axis=1, norm="ortho")[self.ix]

    def solve(self, values):
        self.stats.append(0)

        def tick(_):
            self.stats[-1] += 1

        n = len(values)
        q, code = cg(
            LinearOperator((n, n), self.kernel, dtype=float),
            values,
            rtol=3e-9,
            atol=1e-13,
            maxiter=1600,
            callback=tick,
        )
        if code:
            raise ArithmeticError("anode solve did not converge")
        return q

    def charges(self, values, total=0.0):
        if self.a.wall is not None:
            return self.solve(values), 0.0
        if self._neutral is None:
            self._neutral = self.solve(np.ones(len(self.tag)))
        q = self.solve(values)
        dc = (q.sum() + total) / self._neutral.sum()
        q -= dc * self._neutral
        return q, dc

    def expand(self, q, dc):
        co = self.coefficients(q)
        v = (self.w.T @ co.reshape(self.levels, -1)).reshape(self.inv.shape)
        v *= self.inv
        v /= self.h
        v = (self.uz @ v.reshape(self.nz, -1)).reshape(self.inv.shape)
        p = idct(v @ self.ux.T, axis=1, norm="ortho")
        p += dc
        return p

    def green(self, volume):
        """Input is nodal Q/(epsilon0*mm), numerically V mm."""
        if volume.shape != self.inv.shape:
            raise ValueError("charge grid")
        v = dct(volume @ self.ux, axis=1, norm="ortho")
        v = (self.uz.T @ v.reshape(self.nz, -1)).reshape(self.inv.shape)
        v *= self.inv
        v /= self.h
        v = (self.uz @ v.reshape(self.nz, -1)).reshape(self.inv.shape)
        return idct(v @ self.ux.T, axis=1, norm="ortho")

    def wall_flux(self, p):
        if self.a.wall is None:
            return 0.0
        a = (p[0] - p[1]) / (self.z[1] - self.z[0])
        b = (p[-1] - p[-2]) / (self.z[-1] - self.z[-2])
        return self.h * np.sum((a + b) @ self.grid_mass[0])

    def response(self, volume):
        """Ground every electrode to solve the induced voltage only."""
        p = self.green(volume)
        q, dc = self.charges(-p[self.planes][self.ix], volume.sum())
        p += self.expand(q, dc)
        err = abs(p[self.planes][self.ix]).max()
        charge = q.sum() + volume.sum() + self.wall_flux(p)
        if self.a.wall is not None:
            charge -= volume[0].sum() + volume[-1].sum()
        if err > 2.0e-5 or abs(charge) > 1.0e-5:
            raise ArithmeticError("space-charge boundary")
        return p, dict(
            residual=err,
            charge=charge,
            min=p.min(),
            max=p.max(),
            iterations=self.stats[-1],
        )

    def field(self, selected=1, force=None, full=False):
        levels = np.where(
            self.tag >= 10,
            0.0,
            np.where(self.tag == selected, self.a.volt, self.a.bias),
        )
        # An electron crossing from cathode C to metal M gains
        # e(V_M - V_C) + W_C - W_M. Equal terminal potentials need
        # not correspond to equal gas-side potentials.
        levels = levels.astype(float) + self.a.guard * (self.tag == 20)
        levels -= self.a.loss * ((self.tag < 10) | (self.tag == 20))
        if force is not None:
            levels = force(self.tag, self.y[self.ix[1]])
        wall = (self.a.wall or 0.0) - self.a.loss
        if self.a.wall is None:
            if self.a.glass:
                raise ValueError("ungrounded pane")
            wall = 0.0
        rise = -self.a.glass * (self.z - self.z[0]) / (self.z[-1] - self.z[0])
        drive = levels - wall - rise[self.planes[self.ix[0]]]
        q, dc = self.charges(drive)
        p = self.expand(q, dc + wall) + rise[:, None, None]
        error = q.sum() + self.wall_flux(p)
        err = abs(p[self.planes][self.ix] - levels).max()
        if err > 3e-5 or abs(error) > 1.0e-5:
            raise ArithmeticError(f"field failed {err:g}")
        return np.ascontiguousarray(p if full else p[self.planes[1] :]), dict(
            residual=err, total=error, iters=self.stats[-1]
        )
