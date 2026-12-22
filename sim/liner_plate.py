"""First-order deflection of two simply supported liners, with annular contact load.

No pressure-vessel analysis. The uniform term represents a small differential
pressure across a liner, not an assumed fraction of atmospheric pressure.
Surface elasticity and time-dependent creep are not modelled.
"""

import json
import numpy as np
from scipy.special import j0, j1
from .distribution import WEB
from .gallium import GAMMA, RHO, G
from .pulse_report import write
from .feedback_report import csvfile


class Plate:
    def __init__(self, n=127, A=0.035, B=0.025):
        self.A, self.B = A, B
        # The load centre lies on the transverse mid-line, so even modes
        # in y vanish. Keeping them would solely add round-off noise.
        self.ax = np.pi * np.arange(1, n + 1) / A
        self.ay = np.pi * np.arange(1, n + 1, 2) / B
        xx, yy = self.ax[:, None], self.ay[None, :]
        self.k2 = xx**2 + yy**2
        self.uniform = (
            4
            / (A * B)
            * (2 / yy)
            * np.where(np.arange(1, n + 1)[:, None] % 2, 2 / xx, 0.0)
        )

    def sine(self, x, y):
        return np.sin(self.ax[:, None] * (0.5 * self.A + np.atleast_1d(x))), np.sin(
            self.ay[:, None] * (0.5 * self.B + np.atleast_1d(y))
        )

    def basic(self, x):
        a, b = self.sine(x, 0.0)
        return a @ b.T

    def deposit(self, shape, side, x=0.002):
        upper = side == "upper"
        r = 0.0005 * shape["upper_width" if upper else "base_width"]
        p = shape["pressure_Pa"] - (RHO * G * shape["gap"] * 0.001 if upper else 0.0)
        angle = shape["top" if upper else "theta"]
        disc = np.pi * r * r * p
        ring = -2 * np.pi * r * GAMMA * np.sin(np.deg2rad(angle))
        assert abs(disc + ring - 1e-3 * shape["high_mN" if upper else "low_mN"]) < 1e-8
        phase = 4 / (self.A * self.B) * self.basic(x)
        kr = np.sqrt(self.k2) * r
        return (disc * phase * 2 * j1(kr) / kr, ring * phase * j0(kr)), (disc, ring)

    def response(self, h, N, E=480e6, nu=0.45):
        D = (h * 0.001) ** 3 * E / (12 * (1 - nu**2))
        return 1.0 / (D * self.k2**2 + N * self.k2)

    def evaluate(self, k, x, y=0):
        a, b = self.sine(x, y)
        return (a.T @ k @ b) * 1e6  # micrometres


def collect(n, shape, h, N, x):
    plate = Plate(n)
    compliance = plate.response(h, N)
    loc = plate.basic(x) * compliance * 1e6
    row = dict(
        n=n,
        shape=shape["label"],
        thickness_mm=h,
        tension_Nm=N,
        x_mm=1000 * x,
        um_Pa=(loc * plate.uniform).sum(),
    )
    u = {}
    for side in ("lower", "upper"):
        (a, b), (disc, ring) = plate.deposit(shape, side, x)
        value = ((a + b) * loc).sum()
        row.update(
            {
                side + "_p_mN": disc * 1e3,
                side + "_ring_mN": ring * 1e3,
                side + "_disc_um": (a * loc).sum(),
                side + "_ring_um": (b * loc).sum(),
                side + "_um": value,
                side + "_point_um": (
                    loc * 4 / (plate.A * plate.B) * plate.basic(x)
                ).sum()
                * (disc + ring),
            }
        )
        u[side] = (a + b) * compliance
    row["gap_um"] = row["lower_um"] + row["upper_um"]
    step = 0.00025
    xx = np.arange(-70, 71) * step
    yy = np.arange(0, 51) * step
    center = plate.evaluate(plate.uniform * compliance, xx)
    curves = dict(pressure=center[:, 0])
    for k, v in u.items():
        plane = plate.evaluate(v, xx, yy)
        row[k + "_abs_um"] = abs(plane).max()
        curves[k] = plane[:, 0]
        assert abs(plane[[0, -1]]).max() < 1e-8 and abs(plane[:, -1]).max() < 1e-8
    row["uniform_um_Pa"] = abs(center).max()
    return row, curves


def benchmark(n):
    p = Plate(n, 1.0, 1.0)
    return float((p.basic(0.0) * p.uniform / p.k2**2).sum())


def main():
    study = json.loads((WEB / "bridge.json").read_text())
    ref = {
        z["label"]: next(row for row in z["rows"] if row["gap"] == 3)
        for z in study["shapes"]
    }
    table = []
    profiles = []
    for label in ("clean", "af", "advance", "recede"):
        for h in (0.05, 0.1, 0.25):
            for tension in (0, 2, 5, 10, 20, 50):
                for x in (0.002, 0.0, 0.008):
                    row, data = collect(127, ref[label], h, tension, x)
                    table.append(row)
                    profiles.append(data)
    check = []
    for n in [15, 31, 63, 127, 255]:
        row, _ = collect(n, ref["clean"], 0.1, 0.0, 0.002)
        check.append(
            dict(
                n=n,
                coefficient=benchmark(n),
                deflection=row["gap_um"],
                uniform=row["um_Pa"],
            )
        )
    assert abs(check[-1]["coefficient"] - 0.00406235) < 1e-8
    print(check)
    for z in table:
        if z["shape"] == "clean" and z["x_mm"] == 2 and z["tension_Nm"] in (0, 10, 50):
            print(
                z["thickness_mm"],
                z["tension_Nm"],
                *(
                    round(z[a], 4)
                    for a in ("gap_um", "lower_um", "upper_um", "um_Pa", "lower_abs_um")
                ),
            )
    write("liner-plate", dict(rows=table, profiles=profiles, check=check))
    csvfile("liner-plate", table)
    csvfile("liner-convergence", check)


if __name__ == "__main__":
    main()
