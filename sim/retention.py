"""Separation vs lateral leakage for a charge pattern on glass.

A moving parallel conductor is a local approximation. Periodic charge
σ(x)=s(t)cos(kx) on an Ohmic sheet with resistance R per square, above an
insulating slab. No imposed drive, metal contact after release, bulk
conduction, gas discharge or continued source. SI internally.
"""

from dataclasses import dataclass
from pathlib import Path
import csv
import json
import numpy as np
from scipy.integrate import quad
from scipy.optimize import minimize_scalar

ROOT = Path(__file__).resolve().parents[1]
VAC = 8.8541878188e-12


@dataclass(frozen=True)
class Mode:
    period_um: float = 200.0
    speed_mm_s: float = 10.0
    rs: float = 1.0e13
    glass_mm: float = 1.0
    backed: bool = False
    eps: float = 4.6

    @property
    def k(self):
        return 2 * np.pi * 1e6 / self.period_um

    @property
    def load(self):
        t = np.tanh(self.k * self.glass_mm * 0.001)
        e = self.eps
        return e / t if self.backed else e * (1 + e * t) / (e + t)

    @property
    def tau(self):
        return VAC * self.rs * (1 + self.load) / self.k

    @property
    def D(self):
        return VAC * self.rs * self.speed_mm_s * 0.001

    def at(self, seconds):
        # Exact integral of (1+Y)/(Y+coth ku t) from separation.
        y = self.load
        r = (y - 1) / (y + 1)
        a = seconds * self.k * self.speed_mm_s * 0.001
        part = -np.expm1(-2 * a)
        coupling = part / (1 - r + r * part)
        integral = a - (1 - r) / (2 * r) * np.log1p(r * part / (1 - r))
        remain = np.exp(-max(float(integral), 0.0) / ((1 + y) * self.D))
        return float(remain), float(coupling), float(remain * coupling)

    def peak(self):
        distance = np.arcsinh(np.sqrt(self.D)) / self.k
        t = distance / (self.speed_mm_s * 0.001)
        q, c, p = self.at(t)
        return dict(
            y=float(self.load),
            tau_ms=float(1000 * self.tau),
            peak_gap_um=float(1e6 * distance),
            peak_ms=float(1e3 * t),
            charge=q,
            unshielded=c,
            peak=p,
        )

    def check(self):
        """Direct quadrature of the continuity equation and numeric maximum."""
        y = self.load
        scale = self.k * self.speed_mm_s * 0.001

        def eta(time):
            return 1 / (1 / np.tanh(scale * time) + y)

        def value(time):
            q = np.exp(
                -self.k
                * quad(eta, 0, time, epsabs=1.0e-20, epsrel=1.0e-10)[0]
                / (VAC * self.rs)
            )
            return q * eta(time) * (1 + y)

        fit = minimize_scalar(
            lambda z: -value(np.exp(z)),
            bounds=(-24.0, 4.0),
            method="bounded",
            options=dict(xatol=1e-12),
        )
        result = self.peak()
        assert fit.success
        return dict(
            time_error=abs(float(np.exp(fit.x) * 1000 / result["peak_ms"] - 1)),
            field_error=abs(float(fit.fun / result["peak"] + 1)),
        )


def run():
    values = []
    for period in (100, 200, 1000, 4000, 20000):
        for backed in (False, True):
            for speed in (1.0, 10.0, 100.0):
                for power in range(8, 17):
                    m = Mode(period, speed, 10.0**power, 1.0, backed)
                    item = dict(
                        period_um=period,
                        speed_mm_s=speed,
                        log10_Rs=power,
                        back_plane=int(backed),
                        **m.peak(),
                        **m.check(),
                    )
                    values.append(item)
    with (ROOT / "web/public/lab/metal-retention.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(values[0]))
        writer.writeheader()
        writer.writerows(values)
    summary = dict(
        points=len(values),
        max_time=max(v["time_error"] for v in values),
        max_field=max(v["field_error"] for v in values),
        rows=[
            v
            for v in values
            if v["speed_mm_s"] == 10 and not v["back_plane"] and v["period_um"] == 200
        ],
    )
    (ROOT / "web/app/gallium/retention.json").write_text(
        json.dumps(summary, separators=(",", ":")) + "\n"
    )
    print(summary["points"], summary["max_time"], summary["max_field"])
    for row in summary["rows"]:
        print(
            row["log10_Rs"],
            *(round(row[k], 6) for k in ["tau_ms", "peak_gap_um", "peak_ms", "peak"]),
        )


if __name__ == "__main__":
    run()
