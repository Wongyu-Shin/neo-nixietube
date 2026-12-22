"""Convert direct 3p events into photon and radiometric budgets.

The 2p indexes in Paschen notation run from 10 (lowest) to 1 (highest).
Rate constants and their reported errors from Coolen (1976), Table 5.1,
https://pure.tue.nl/ws/portalfiles/portal/3443946/55253.pdf#page=74 .
Only the author's own 19 directed ground-Ne transfer terms are retained.
"""

from dataclasses import dataclass
import hashlib
import json

import numpy as np
from .gallium import ROOT, drop
from .radiance import visual
from .pulse import E

# Initial, destination, rate, reported ± in 10^-17 m³/s.
TRANSFER = [
    (2, 4, 0.15, 0.07),
    (4, 2, 0.08, 0.04),
    (3, 4, 14.4, 3.2),
    (4, 3, 1.7, 0.4),
    (3, 5, 0.62, 0.20),
    (5, 3, 0.09, 0.04),
    (4, 5, 2.1, 0.4),
    (5, 4, 2.3, 0.4),
    (4, 6, 0.29, 0.10),
    (4, 7, 0.22, 0.08),
    (5, 7, 0.54, 0.09),
    (6, 7, 0.85, 0.16),
    (7, 6, 0.60, 0.13),
    (6, 8, 0.28, 0.09),
    (7, 8, 0.63, 0.12),
    (7, 10, 0.27, 0.09),
    (8, 9, 1.9, 0.4),
    (9, 8, 0.55, 0.10),
    (9, 10, 2.6, 0.4),
]
EV = E * 1.0e-12
HC = 6.62607015e-34 * 299792458.0
SPECTRUM = ROOT / "web/app/planar/spectrum.json"


def redistribution(torr, lifetimes, scale=0.0, multiplier=1.0):
    """Transition probabilities before one photon is emitted, no quenching.
    Residence-time matrix is the inverse of radiative+transfer loss minus
    directed coupling. The final state distribution is row stochastic.
    """
    if not (torr >= 0 and abs(scale) <= 1 and multiplier >= 0):
        raise ValueError("rates")
    density = torr * 133.32236842105263 / (1.380649e-23 * 293.15)
    mix = np.zeros((10, 10))
    for i, j, k, err in TRANSFER:
        mix[10 - i, 10 - j] = density * 1.0e-17 * multiplier * (k + scale * err)
    spontaneous = 1.0e9 / np.asarray(lifetimes)
    inverse = np.diag(spontaneous + mix.sum(1)) - mix
    final = np.linalg.solve(inverse, np.diag(spontaneous))
    assert final.min() >= -1.0e-12 and np.allclose(final.sum(1), 1.0)
    return final, np.linalg.solve(inverse, np.ones(10)) * 1.0e9


@dataclass
class Response:
    lines: np.ndarray
    wavelengths: np.ndarray
    energy: np.ndarray
    rates: np.ndarray
    V: np.ndarray
    dark: np.ndarray
    xyz: np.ndarray
    lifetime: np.ndarray

    def exposure(self, counts):
        """Per emitted photon expectations projected back to each starting level."""
        counts = np.asarray(counts, float)
        line_counts = counts @ self.lines
        energy = line_counts * self.energy * EV
        return dict(
            photons=line_counts.sum(axis=-1),
            J=energy.sum(axis=-1),
            photopic=683.0 * (energy @ self.V),
            scotopic=1700.0 * (energy @ self.dark),
            rod510=energy @ self.dark / (HC / 510.0e-9) / self.d510,
            cone550=energy @ self.V / (HC / 550.0e-9) / self.v550,
            red=line_counts @ (self.wavelengths > 600.0),
            lines=line_counts,
        )

    d510: float
    v550: float
    line_xyz: np.ndarray


def response(source, torr, **opts):
    table = json.loads(SPECTRUM.read_text())
    xyz = visual(source)
    mixing, lifetime = redistribution(
        torr, [level["ns"] for level in table["levels"]], **opts
    )
    line = table["lines"]
    wavelengths = np.array([r["air_nm"] for r in line])
    energy = np.array([r["upper_eV"] - r["lower_eV"] for r in line])
    B = np.zeros((10, len(line)))
    for j, r in enumerate(line):
        B[r["level"], j] = r["prob"]
    path = source / "nx-sco.csv"
    if (
        hashlib.sha256(path.read_bytes()).hexdigest()
        != "6a75d3fdbcbf5e9e9a07478511933eefeda953f3e2cc14b74459e5a099ec3759"
    ):
        raise ValueError("unexpected scotopic file")
    curve = np.loadtxt(path, delimiter=",").T
    dark = np.interp(wavelengths, *curve, left=0.0, right=0.0)
    V = np.array([r["V"] for r in line])
    d510 = float(np.interp(510.0, *curve))
    v550 = float(np.interp(550.0, *np.loadtxt(source / "nx-cie.csv", delimiter=",").T))
    assert np.allclose(B.sum(1), 1.0)
    assert np.allclose(B @ (683 * energy * V), xyz[:, 1], rtol=1.0e-5)
    cmf = np.loadtxt(source / "nx-xyz.csv", delimiter=",").T
    line_xyz = (
        683.0
        * energy[:, None]
        * np.column_stack([np.interp(wavelengths, cmf[0], c) for c in cmf[1:]])
    )
    return Response(
        mixing @ B,
        wavelengths,
        energy,
        mixing,
        V,
        dark,
        mixing @ xyz,
        lifetime,
        d510,
        v550,
        line_xyz,
    )


def cone_fraction(diameter_mm, distance_mm):
    """Isotropic point and on-axis circular aperture in the same medium."""
    if diameter_mm <= 0 or distance_mm <= 0:
        raise ValueError("positive lengths")
    u = (0.5 * diameter_mm / distance_mm) ** 2
    return 0.5 * u / (1.0 + u + np.sqrt(1.0 + u))


def weights(s):
    """For each initial state: photons, rod- and cone-weighted equivalents,
    then XYZ in the same lumen-second convention as the photopic table."""
    from .interface import Experiment, power
    from .radiance import RGB

    wave = s.wavelengths
    angle = np.rad2deg(np.arccos(np.maximum(1.0e-6, np.linspace(0.0, 1.0, 256))))[
        :, None
    ]
    m = Experiment(glass=1.0)
    reflect = 0.5 * (power(0.0, angle, "s", wave, m) + power(0.0, angle, "p", wave, m))
    assert np.isfinite(reflect).all() and reflect.min() >= 0.0 and reflect.max() <= 1.0
    # Recompute XYZ per line in order to apply Fresnel losses before mixing.
    line = s.line_xyz
    y = np.stack(
        [
            np.ones_like(wave),
            s.energy * EV * s.dark / (HC / 510.0e-9) / s.d510,
            s.energy * EV * s.V / (HC / 550.0e-9) / s.v550,
        ],
        axis=1,
    )
    channels = np.column_stack((y, line * EV))
    assert np.max(np.abs((s.lines @ line) @ RGB.T - s.xyz @ RGB.T)) < 1.0e-4
    block = np.vstack((np.ones_like(wave), reflect))
    return np.ascontiguousarray(s.lines @ (channels[None, :, :] * block[:, :, None]))


def population(data):
    # First column contains voxel and level, second the number of ions
    # represented by this event. Compatibility with ordinary unmerged runs.
    events = data["events"]
    keys = events if events.ndim == 1 else events[:, 0]
    copies = None if events.ndim == 1 else events[:, 1]
    size = (len(data["z"]), len(data["y"]), len(data["x"]), 10)
    field = np.bincount(keys, weights=copies, minlength=np.prod(size)).reshape(size)
    assert np.array_equal(field.sum((0, 1, 2)), data["stats"][:, 31:41].sum(0))
    assert field[-1].sum() + field[:, -1].sum() + field[:, :, -1].sum() == 0.0
    return field[:-1, :-1, :-1].copy()


def native_ray(folder):
    import ctypes as ct

    f = ct.CDLL(str(folder.resolve() / "pulse_ray.so")).pulse_ray
    i, d, a = ct.c_int, ct.c_double, ct.c_void_p
    f.argtypes = [i, i, i, d, a, a, a, i, a, d, d, a, i, i, d, a, d]
    f.restype = i
    return f


class Camera:
    """Counts per effective mm² at the aperture. The image plane at the
    object centre is 44 by 40 mm. A small-angle pupil is integrated by
    projected area, or by multiple parallel-axis sample positions."""

    def __init__(self, folder, data):
        self.ray = native_ray(folder)
        self.config = json.loads(str(data["config"]))
        self.s = response(folder.parent / "inputs", self.config["p"])
        self.weights = weights(self.s)
        self.x = self.config["x"]
        self.h = float(np.diff(data["x"]).mean())
        self.origin = np.array([data["x"][0], data["y"][0], 0.0])
        self.pane = 1.0
        self.double = "variant" in self.config
        if self.double:
            from .bridge import bridge
            from .facing import models

            m = next(v for v in models() if v.name == self.config["variant"])
            assert m.shape == "clean" and m.gap == 3
            self.profile = np.ascontiguousarray(bridge(m.gap)["points"][::-1], float)
            self.pane = m.glass
        else:
            self.profile = np.ascontiguousarray(drop(0.5, "soda")["points"], float)
        assert np.diff(self.profile[:, 1]).max() < 0.0
        self.radius = self.profile[:, 0].max()
        self.centre = np.array([-0.6, 0.0, 1.5 if self.double else 3.0])
        self.field = np.ascontiguousarray(
            population(data) * self.config["weight"] / self.h**3
        )
        self.alpha = self.field.sum((0, 1, 2)) * self.h**3
        self.n = self.alpha.sum()
        self.total = self.alpha @ self.weights[0]

    def render(
        self,
        elevation=90.0,
        azimuth=-90.0,
        distance=300.0,
        pixel=0.08,
        offset=(0.0, 0.0),
        glass=False,
        shift=(0.0, 0.0),
        span=(44.0, 40.0),
    ):
        if not (5 <= elevation <= 90 and distance >= 150 and 0.01 <= pixel <= 0.5):
            raise ValueError("camera range")
        a, b = np.radians([elevation, azimuth])
        axis = np.array([np.cos(a) * np.cos(b), np.cos(a) * np.sin(b), np.sin(a)])
        u = np.array([-np.sin(b), np.cos(b), 0.0])
        v = np.cross(axis, u)
        camera = np.array(
            [
                self.centre + u * shift[0] + v * shift[1],
                self.centre + distance * axis + u * offset[0] + v * offset[1],
                u,
                v,
                axis,
            ]
        )
        w, h = [round(s / pixel) for s in span]
        data = np.zeros((h, w, 19))
        f = self.field
        assert f.flags.c_contiguous and f.dtype == np.float64 and f.shape[3] == 10
        code = self.ray(
            *f.shape[:3][::-1],
            self.h,
            self.origin.ctypes.data,
            f.ctypes.data,
            self.weights.ctypes.data,
            len(self.profile),
            self.profile.ctypes.data,
            self.x,
            self.radius,
            camera.ctypes.data,
            w,
            h,
            pixel,
            data.ctypes.data,
            self.pane if glass else 0.0,
        )
        if code:
            raise ArithmeticError(code)
        assert np.isfinite(data).all()
        return data

    def point_test(self, elevation, azimuth, distance):
        """Independent transparent-volume estimate using voxel centres."""
        a, b = np.radians([elevation, azimuth])
        axis = np.array([np.cos(a) * np.cos(b), np.cos(a) * np.sin(b), np.sin(a)])
        where = np.nonzero(self.field.sum(-1))
        point = (np.column_stack(where[::-1]) + 0.5) * self.h + self.origin
        ray = self.centre + distance * axis - point
        norm = np.linalg.norm(ray, axis=-1)
        fraction = (ray @ axis) / (4.0 * np.pi * norm**3)
        return (fraction @ self.field[where]) * self.h**3 @ self.weights[0]


def detector(image, pixel, distance, arcminutes=10):
    """Maximum weighted count pooled in a circular test area. No eye PSF."""
    from scipy.signal import fftconvolve

    radius = distance * np.tan(np.deg2rad(arcminutes / 120.0)) / pixel
    n = int(np.ceil(radius + 0.5))
    y, x = np.ogrid[-n : n + 1, -n : n + 1]
    offsets = (np.arange(12) + 0.5) / 12 - 0.5
    mask = np.mean(
        [(x + i) ** 2 + (y + j) ** 2 < radius**2 for i in offsets for j in offsets],
        axis=0,
    )
    field = fftconvolve(image, mask, mode="same")
    p = np.unravel_index(np.argmax(field), field.shape)
    return float(field[p]), [int(v) for v in p]
