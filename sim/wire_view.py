"""Photopic views of the luminous gas, in anode-plane mm.

A ray to the observer leaves parallel to (tan(ax),tan(ay),1).
Outside a planar window its slope resumes. A screen at the inside pane
has no refraction offset. A screen outside uses Snell in the cover.
"""

from dataclasses import dataclass
from functools import cached_property
from pathlib import Path
import json

import numpy as np
import shapely

from .electron import data, image_quality
from .wire_grid import Layout
from .wire_trace import glyphs, local


@dataclass
class Cloud:
    layout: Layout
    digit: int
    torr: float
    emitted: int
    events: np.ndarray
    levels: np.ndarray
    scores: np.ndarray | None = None

    @classmethod
    def load(cls, info):
        path = Path(info)
        cfg = json.loads(path.read_text())["config"]
        return cls(
            Layout(**cfg["layout"]),
            cfg["digit"],
            cfg["torr"],
            cfg["n"],
            np.load(path.with_suffix(".npz"))["events"].astype(float),
            data(path.parent)[1],
        )

    @cached_property
    def positions(self):
        return self.events[:, :3].T

    @cached_property
    def active(self):
        group = self.layout.select(self.digit)[0]
        return self.layout.centers[group]

    @cached_property
    def source(self):
        return np.argmin(abs(self.events[:, 4, None] - self.active), axis=1)

    @cached_property
    def weight(self):
        if self.scores is not None:
            return self.scores / self.emitted
        return self.levels[self.events[:, 3].astype(int)] / self.emitted

    @property
    def offset(self):
        return (self.layout.spacing - 12) * (self.digit % 5 - 2)

    def project(self, ax=0.0, ay=0.0, thick=0.0, index=1.52):
        a = self.layout
        if not a.vertical or min(thick, index - 1) < 0 or max(abs(ax), abs(ay)) >= 90:
            raise ValueError("view")
        tx, ty = np.tan(np.radians([ax, ay]))
        x, y, z = self.positions
        # Intersection of the forward ray with square wires.
        xa = x + tx * np.maximum(0.0, a.gap - z)
        xb = x + tx * (a.gap + a.width - z)
        lo = np.minimum(xa, xb) - a.width * 0.5
        hi = np.maximum(xa, xb) + a.width * 0.5
        positions = np.r_[a.centers.ravel(), np.inf]
        blocked = (z < a.gap + a.width) & (
            positions[np.searchsorted(positions, lo)] <= hi
        )
        if np.any(z < 0.0):
            from cad.wirecomb import rows

            if a.feet != "rail":
                raise ValueError("rear occlusion")
            for row in rows(a.spacing):
                shapely.prepare(row)
                # Both slab faces. Interpolate within the 0.2 mm sheet.
                for dz in np.linspace(-0.2, 0.0, 5):
                    behind = z <= dz
                    blocked[behind] |= shapely.intersects_xy(
                        row,
                        x[behind] + (dz - z[behind]) * tx,
                        y[behind] + (dz - z[behind]) * ty,
                    )
        if a.lip:
            n = round(2 * a.span[1] / a.h)
            pitch = 2 * a.span[1] / n
            lip = (np.ceil(a.lip / pitch - 0.50000001) + 0.5) * pitch
            ya = y + ty * np.maximum(0.0, a.floor - z)
            yb = y + ty * (a.floor + a.gauge - z)
            blocked |= (z < a.floor + a.gauge) & (np.maximum(abs(ya), abs(yb)) >= lip)
            if a.rib:
                xa = x + tx * np.maximum(0.0, a.floor - z)
                xb = x + tx * (a.floor + a.gauge - z)
                left = np.minimum(xa, xb) - a.rib * 0.5
                right = np.maximum(xa, xb) + a.rib * 0.5
                bars = np.r_[a.dividers, np.inf]
                blocked |= (z < a.floor + a.gauge) & (
                    bars[np.searchsorted(bars, left)] <= right
                )
        virtual = thick / np.sqrt(index**2 + (index**2 - 1) * (tx**2 + ty**2))
        return Projection(
            self,
            x - z * tx,
            y - z * ty,
            y + ty * (a.gap + a.after + virtual - z),
            self.weight * (~blocked),
        )


@dataclass
class Projection:
    scene: Cloud
    x: np.ndarray
    y: np.ndarray
    screen: np.ndarray
    flux: np.ndarray

    @cached_property
    def core(self):
        return shapely.intersects_xy(
            glyphs()[self.scene.digit], self.x - self.scene.offset, self.y
        )

    @cached_property
    def pixel(self):
        a, b = local(self.scene.digit)
        a += self.scene.offset
        x = np.floor((self.x - a + 6) * 10).astype(int)
        y = np.floor((self.y - b + 7.2) * 10).astype(int)
        return np.where(
            (abs(self.x - a) < self.scene.layout.spacing / 2)
            & (0 <= x)
            & (x < 120)
            & (0 <= y)
            & (y < 144),
            120 * y + x,
            120 * 144,
        )

    def capture(self, aperture=100.0, offset=0.0, coat=100.0, gain=None):
        u = (
            self.flux
            * (abs(self.screen - offset) <= aperture)
            * (abs(self.scene.events[:, 5]) <= coat)
        )
        if gain is not None:
            u = u * gain
        f = np.bincount(self.pixel, u, minlength=144 * 120 + 1)
        m = f[:-1].reshape(144, 120)
        result = image_quality(self.scene.digit, m, u.sum())
        result.update(
            core=u[self.core].sum(), total=u.sum(), spill=f[-1] / max(1.0e-16, u.sum())
        )
        return result, m


def rails(folder):
    for path in sorted(Path(folder).glob("wire-rail-*.json")):
        yield Cloud.load(path)
