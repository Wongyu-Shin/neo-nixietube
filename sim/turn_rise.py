"""Release from an unbroken oil film under a reversed normal load.

A scalar exterior resistance opposes centre-of-volume velocity. Use
a uniform counterforce in the cap, alongside the oil film pressure.
This is a reduced model of exterior motion, not a full two-fluid solve.
"""

from __future__ import annotations
import numpy as np
from scipy.interpolate import CubicSpline

from .orbit_rest import Seat, solve, lateral
from .turn_cap import Moving, drag


class Release:
    def __init__(
        self, seat=Seat(), dwell=28800.0, n=360, b=None, setup=0.024, L=17, N=33
    ):
        self.seat = seat
        self.sc = seat.scales()
        self.dwell = dwell
        self.B = 1.5 * self.sc["load"]
        self.f, data = solve(
            seat, n, b=b, times=[dwell], fraction=setup, catalog_size=49
        )
        self.record, self.h, self.p = data[0]
        f = self.f
        # The planar predictor is only a seed. Every residual uses the moving cap.
        f.k = 1.0
        f.cap = Moving(self.B, f.b, f.dr, L, N)
        self.start = f.cap.centre(self.h, f.v)
        base = np.linspace(np.log(5.0e-6), np.log(0.27), 60)
        self.factor = CubicSpline(base, [drag(np.exp(x), f.b) for x in base])

    def exterior(self, h, model):
        if isinstance(model, float) or isinstance(model, int):
            if model <= 0:
                raise ValueError("resistance")
            return model
        if model != "sphere":
            raise ValueError("resistance law")
        return float(self.factor(np.log(np.clip(lateral(self.f, h)[0], 5.0e-6, 0.27))))

    def advance(self, h, p, old, last, T, step, alpha, model, applied, stress):
        f = self.f
        sc = self.sc
        t0 = sc["clock"]
        previous = f.cap.bo
        laststep = None if last is None else last / t0

        def probe(bo):
            f.cap.bo = bo
            a, b, num = f.step(h, p, step / t0, bo / 1.5, old, laststep, stress)
            z = f.cap.centre(a, f.v)
            velocity = (alpha * z - T) * sc["a"] / step
            k = self.exterior(a, model)
            force = bo - applied - self.B * k * velocity / sc["speed"]
            return force, (a, b, z, velocity, k, num)

        x = previous
        try:
            e, res = probe(x)
            if abs(e) < 1.0e-8:
                return *res, 1, e
            y = x + (-1 if e > 0 else 1) * 1.0e-4
            for i in range(22):
                d, res = probe(y)
                if abs(d) < 1.0e-8:
                    return *res, i + 2, d
                if d == e:
                    break
                z = y - d * (y - x) / (d - e)
                x, e = y, d
                y = np.clip(z, -0.449, 0.449)
            raise ArithmeticError(("load", x, e, d, step))
        except Exception:
            f.cap.bo = previous
            raise

    def run(
        self,
        model="sphere",
        fraction=0.03,
        last=30.0,
        maxgap=100.0,
        factor=1.0,
        ramp=0.0,
        monitor=None,
        source=None,
        lower=0.0,
    ):
        f = self.f
        f.cap.bo = self.B
        sc = self.sc
        mm = sc["a"] * 1e3
        t = 0.0
        prev = old = oz = None
        h, p, z = self.h.copy(), self.p.copy(), self.start
        rows = []

        def save(velocity=0.0, R=0.0, num=0, tries=0, err=0.0):
            minimum, pos = lateral(f, h)
            K, out, _, _, v, curv, top, hb = f.cap.boundary(h, f.v)
            row = dict(
                t=t,
                gap=minimum * mm * 1000,
                r=pos * mm,
                core=h[0] * mm * 1000,
                cm=z * mm,
                apex=top * mm,
                speed=velocity * 1.0e3,
                lambdaOut=R,
                load=f.cap.bo / self.B,
                balance=(f.v @ p) / sc["load"] - f.cap.bo / self.B,
                closure=err / self.B,
                volume=v + f.b * f.b * hb - 2 * f.v @ h - 4.0 / 3,
                suction=-p.min() * sc["scale"],
                peak=p.max() * sc["scale"],
                iterations=num,
                probes=tries,
            )
            if source is not None:
                attraction = source(t)(h)[0]
                row["electric"] = (f.v @ attraction) / sc["load"]
                row["maxElectric"] = attraction.max() * sc["scale"]
                # At t=0 record the uncharged oil state and the instantaneous
                # driving stress. The first step solves the pressure jump.
                if t:
                    row["balance"] -= row["electric"]
            rows.append(row)
            if monitor is not None:
                monitor(row, f, h, p)

        save()
        while t < last and lower < rows[-1]["gap"] < maxgap:
            step = min(fraction * (t + 0.01), last - t, 0.05 * fraction / 0.03)
            if prev:
                step = min(step, prev * 1.28)
            if last - t < 1.0e-11:
                break
            for retry in range(27):
                alpha = 1.0
                T = z
                if prev:
                    r = step / prev
                    alpha = (1.0 + 2 * r) / (1.0 + r)
                    T = (1.0 + r) * z - r * r / (1.0 + r) * oz
                beta = -self.B * factor
                if ramp > 0:
                    beta = self.B + (beta - self.B) * min((t + step) / ramp, 1.0)
                try:
                    a, b, zz, velocity, R, num, tries, err = self.advance(
                        h,
                        p,
                        old,
                        prev,
                        T,
                        step,
                        alpha,
                        model,
                        beta,
                        None if source is None else source(t + step),
                    )
                    if np.max(abs(a / h - 1.0)) > 0.13 and step > 5.0e-7:
                        f.cap.bo = self.B * rows[-1]["load"]
                        step *= 0.5
                        continue
                    break
                except (ArithmeticError, ValueError):
                    if step < 5.0e-9:
                        raise
                    step *= 0.5
            else:
                raise ArithmeticError("adaptive")
            old, h, p, oz, z = h, a, b, z, zz
            t += step
            prev = step
            save(velocity, R, num, tries, err)
            if len(rows) > 16000:
                raise ArithmeticError("stalled")
        return rows
