"""Instantaneous 3-D Poisson solve for a floating droplet with moving charges.

pC, pF, mm, V, pJ. The rectangular external boundary stays at zero volts
and collects any particles that escape. Only the liquid is equipotential.
No symmetry is imposed on moving gas, metal or surface charge.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.linalg import cho_factor, cho_solve
from scipy.ndimage import binary_fill_holes

from .contact3d import solve_box
from .gallium import EPS0, drop
from .patch import Board, mask

# Interval counts with small prime factors speed up the sine transforms.
FAST = Board(half=17.4, side=12.4)


@dataclass
class Snapshot:
    phi: np.ndarray
    liquid: float
    energy: float
    surface: float
    metal: np.ndarray
    residual: float


class Box:
    """Invert the dielectric stencil twice and eliminate a floating conductor."""

    observe = None

    double = False

    def __init__(self, board=FAST, x=2.0):
        if board.gap is not None:
            raise ValueError("ungrounded back face required")
        self.h = board.step
        m = self.m = board.domain()
        shape = drop(0.5, board.surface)
        half = mask(m, board, x, shape)
        self.patch = np.ascontiguousarray((half | half[:, ::-1]).T, dtype=np.uint8)
        j, i = np.where(self.patch)
        self.sites = np.c_[self.h * i, self.h * j, np.zeros(len(i))]
        self.size = (len(m.z) - m.wall, len(m.y), len(m.x))
        assert np.allclose(np.diff(m.z[m.wall :]), self.h)
        layers = []
        for layer in m.body(shape["points"], x):
            mirrored = layer.copy()
            mirrored[:, 1] = m.ny - layer[:, 1]
            layers.append(np.vstack((layer, mirrored)))
        self.setup(m, layers)

    def setup(self, m, layers):
        green = np.block(
            [[m.block(a, b, mirrored=False) for b in layers] for a in layers]
        )
        if np.max(np.abs(green - green.T)) > 1.0e-11:
            raise ArithmeticError("asymmetric kernel")
        self.factor = cho_factor(green, overwrite_a=True)
        self.unit = cho_solve(self.factor, np.ones(len(green)))
        i, j, k = self.nodes = np.vstack(layers).T
        # Metal includes the complete lower face where it touches glass.
        shell = np.zeros(self.size, dtype=np.uint8)
        shell[k - m.wall, j, i] = 1
        self.body = np.ascontiguousarray(binary_fill_holes(shell), dtype=np.uint8)
        self.conducting = np.where(self.body)
        self.inside = np.where(self.body[0])
        assert not (self.body[0] & (self.patch[0] if self.double else self.patch)).any()
        self.volume_slice = slice(m.wall, m.wall + self.size[0])
        self.ground = np.zeros((len(m.z), m.nx + 1, m.ny + 1))

    def surface(self, q):
        return self.patch * (-q / len(self.sites))

    def solve(self, wall, liquid, gas=None):
        """Deposit signed pC. Any interpolation weight at metal nodes
        shares their potential, so it belongs in the total constraint.
        That particle is still propagated until it actually hits metal.
        """
        m = self.m
        b = self.ground.copy()
        active = b[self.volume_slice].transpose(0, 2, 1)
        if gas is not None:
            active[:] = gas
        if self.double:
            active[0] += wall[0]
            active[-1] += wall[1]
        else:
            active[0] += wall
        q = liquid + active[self.conducting].sum()
        active[self.conducting] = 0.0
        # Linear shape functions overlap the zero-potential outer boundary
        # before the particle reaches it. Such weights have no source term.
        if not self.double:
            active[-1] = 0
        active[:, :, 0] = active[:, :, -1] = 0
        active[:, 0] = active[:, -1] = 0
        i, j, k = self.nodes
        # The test charge at the conductor is cancelled then raised uniformly
        # until its net mobile charge matches q. The second solve adds it back.
        active /= EPS0
        bare = solve_box(m, b)
        induced = cho_solve(self.factor, -bare[k, i, j])
        volts = (q / EPS0 - induced.sum()) / self.unit.sum()
        metal = induced + self.unit * volts
        correction = self.ground.copy()
        correction[k, i, j] = metal
        bare += solve_box(m, correction)
        if self.observe is not None:
            self.observe(self, bare)
        phi = np.ascontiguousarray(active)
        err = float(np.max(abs(phi[self.conducting] - volts)))
        if err > 1.0e-6 or abs(q - metal.sum() * EPS0) > 1.0e-7:
            raise ArithmeticError("floating metal residual")
        energy = (
            liquid * volts + (wall * (phi[[0, -1]] if self.double else phi[0])).sum()
        )
        if gas is not None:
            energy += np.einsum("ijk,ijk->", gas, phi)
        return Snapshot(
            phi,
            float(volts),
            float(energy / 2),
            float((phi[-1].max() if self.double else volts) - phi[0].min()),
            EPS0 * metal,
            err,
        )


def field_error(old, new, old_wall, wall, old_metal, metal, old_gas, gas):
    """Exact positive splitting defect ½ Δq·ΔV (pJ) for a frozen-field push."""
    diff = new.phi - old.phi
    return float(
        0.5
        * (
            (metal - old_metal) * (new.liquid - old.liquid)
            + ((wall - old_wall) * (diff[[0, -1]] if wall.ndim == 3 else diff[0])).sum()
            + np.einsum("ijk,ijk->", gas - old_gas, diff)
        )
    )


class PairBox(Box):
    """Two dielectric faces. The same floating-conductor constraint, no mirror."""

    double = True

    def __init__(self, model, ratio=1.0):
        from .facing import Facing

        self.h = model.h
        s = Facing(model)
        self.m = m = s.m
        self.ratio = ratio
        self.patch = np.ascontiguousarray(s.free, dtype=np.uint8)
        j, i = np.where(s.free[0])
        self.sites = np.c_[self.h * i, self.h * j, np.zeros(len(i))]
        self.size = s.metal.shape
        assert np.allclose(np.diff(m.z[s.slice]), self.h)
        assert s.free[0].sum() == s.free[1].sum()
        layers = []
        for k in np.unique(s.boundary[:, 2]):
            t = s.boundary[s.boundary[:, 2] == k]
            other = t.copy()
            other[:, 1] = m.ny - t[:, 1]
            layers.append(np.vstack([t, other]))
        self.setup(m, layers)
        assert np.array_equal(self.body, s.metal)
        unit = self.solve(self.surface(1.0), 1.0 - ratio)
        assert (
            abs(
                unit.phi
                + s.fields[0][s.slice].transpose(0, 2, 1)
                - ratio * s.fields[1][s.slice].transpose(0, 2, 1)
            ).max()
            < 1e-7
        )
        assert abs(unit.energy - s.at(ratio)[1]["energy"]) < 1e-7

    def surface(self, q):
        return self.patch * (
            np.array([-q, self.ratio * q])[:, None, None] / len(self.sites)
        )
