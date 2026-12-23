"""Geometric envelope in millimetres, x to the cameras and z towards the metal.

A virtual tilted object as seen through the prism is relayed by a thin lens.
Tangential pupil fan only. Camera placement compensates the paraxial focus
slope. The camera plane is not constrained to a stock fixed mount.
"""

import numpy as np
from dataclasses import dataclass
from .tilt_paths import OPT, READERS, write, store
from .tilt_prism import route

LEG = 25.0
INDEX = 1.49
DEPTH = 0.7
BOND = 0.02
F = 75.0
PUPIL = 0.025


@dataclass
class View:
    reader: int = 0
    focal: float = F
    mag: float = 1.0

    def __post_init__(self):
        self.cam = cam = READERS[self.reader]
        c = OPT.build()[0].c
        self.u, self.forward, self.backward, hop, _, _ = route(
            c, cam, cam.angle, cam.nm
        )
        self.start = (0.5 * hop - c.d * self.backward) * 1000
        self.beta0 = self.beta(self.u)
        self.exit = self.place(self.u, 0.0)
        self.theta = np.pi / 4 + self.beta0
        self.axis = np.array([np.sin(self.theta), -np.cos(self.theta)])
        self.normal = np.array([-self.axis[1], self.axis[0]])
        self.d = self.focal * (1 + 1 / self.mag)
        self.i = self.focal * (1 + self.mag)
        # The datum at the chief-ray exit plane includes refraction from
        # the glass cover, gel and prism. Fit the virtual object line by
        # the derivative in the pupil at the nominal direction.
        self.virtual = self.depth(0.0)
        self.scale = self.reference(self.u, 1.0)[0]
        self.slope = (self.depth(1.0) - self.virtual) / self.scale
        self.gamma = np.arctan(self.mag * self.slope)
        self.lens = self.exit + (self.d - self.virtual) * self.axis
        self.sensor = self.lens + self.i * self.axis
        positions = self.focal * np.tan(
            self.beta(self.u + np.array([-1, 1]) * PUPIL) - self.beta0
        )
        self.stop = (positions[1] - positions[0]) / 2
        self.ecc = positions.mean()
        self.track = self.normal * np.cos(self.gamma) + self.axis * np.sin(self.gamma)
        self.chip_axis = -self.normal * np.sin(self.gamma) + self.axis * np.cos(
            self.gamma
        )
        # Emission on the other side is collimated. Start from the entrance
        # slit at the reflected position of the incident LC transit.
        self.source_exit = self.place(
            self.u, c.d * (self.forward + self.backward) * 1000
        )
        self.source_exit[0] *= -1

    def beta(self, u):
        return np.arcsin(INDEX * np.sin(np.arcsin(u / INDEX) - np.pi / 4))

    def place(self, u, x):
        """Intersect z=−b and the sloping right leg of the entrance prism."""
        angle = np.arcsin(u / INDEX)
        t = (
            self.start
            + x
            + DEPTH * u / np.sqrt(self.cam.ng**2 - u**2)
            + BOND * np.tan(angle)
        )
        d = (LEG / np.sqrt(2) - t) / (np.sin(angle) + np.cos(angle))
        return np.stack(
            (t + d * np.sin(angle), -BOND - DEPTH - d * np.cos(angle)), axis=-1
        )

    def reference(self, u, x):
        coords = self.place(u, x) - self.exit
        slope = np.tan(self.beta(u) - self.beta0)
        return coords @ self.normal - slope * (coords @ self.axis), slope

    def depth(self, x):
        a, b = self.reference(self.u + 1e-5, x)
        c, d = self.reference(self.u - 1e-5, x)
        return (a - c) / (b - d)

    def spread(self, x, tilt=True):
        u = self.u + np.linspace(-PUPIL, PUPIL, 101)
        offset, m = self.reference(u, x)
        height = offset + (self.d - self.virtual) * m
        # Slope after ideal thin lens at this image distance.
        out = m - height / self.focal
        g = self.gamma if tilt else 0.0
        where = (height + self.i * out) / (np.cos(g) - np.sin(g) * out)
        px = -self.mag * self.scale / np.cos(self.gamma)
        return dict(
            arm="AB"[self.reader],
            field=x,
            tilted=int(tilt),
            radius=max(abs(height)),
            virtual=self.depth(x),
            peak=np.ptp(where) / abs(px) * 1000,
            rms=where.std() / abs(px) * 1000,
            center=np.mean(where),
            pitch=abs(px) * 25 / 3.45,
        )

    def report(self):
        return dict(
            arm="AB"[self.reader],
            theta=self.cam.angle,
            outer=np.rad2deg(self.theta),
            tilt=np.rad2deg(self.gamma),
            index=self.u,
            scale=self.scale,
            virtual=self.virtual,
            offset=self.d - self.virtual,
            stop=self.stop,
            ecc=self.ecc,
            exit=self.exit.tolist(),
            entry=self.source_exit.tolist(),
            lens=self.lens.tolist(),
            sensor=self.sensor.tolist(),
            rays=[
                self.spread(x, t)
                for x in [-2.7, -0.9, 0, 0.9, 2.7]
                for t in [False, True]
            ],
        )


def main():
    info = []
    table = []
    for a in (0, 1):
        data = View(a).report()
        info.append(data)
        table += data["rays"]
    write("focus", table)
    store("bench", info)


if __name__ == "__main__":
    main()
