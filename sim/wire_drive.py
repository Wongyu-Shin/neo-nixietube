"""Parallel filaments. The observer sees one current and one voltage.

The inverse equilibrium solve requires a light or emission calibration for
a group; a resistance measurement alone cannot recover three temperatures.
All voltages in hold are RMS values over the entire alternating cycle.
"""

from dataclasses import dataclass, replace
from functools import cached_property
from math import pi
import numpy as np
from scipy.optimize import root

from .filament import Wire, REF, emission, KE
from .filament_time import advance, stable


@dataclass(frozen=True)
class Bundle:
    nominal: Wire
    # Relative per-wire diameter and gas heat-loss perturbations.
    core: tuple = (0.0, 0.0, 0.0)
    alpha: tuple = (0.0, 0.0, 0.0)
    barrier: tuple = (0.0, 0.0, 0.0)
    series: tuple = (0.4, 0.4, 0.4)
    shared: float = 0.16

    @cached_property
    def wires(self):
        if (
            min(self.series) < 0
            or self.shared < 0
            or not 1 <= len(self.core) <= 5
            or any(
                len(x) != len(self.core)
                for x in (self.core, self.alpha, self.barrier, self.series)
            )
        ):
            raise ValueError("branch parameters")
        return tuple(
            replace(
                self.nominal,
                core_um=self.nominal.core_um * (1 + d),
                alpha=self.nominal.alpha * (1 + a),
            )
            for d, a in zip(self.core, self.alpha)
        )

    @cached_property
    def x(self):
        return np.linspace(0.0014, 0.0158, 180)

    @cached_property
    def target(self):
        w = self.nominal
        t = w.steady()[0]
        return emission(np.interp(self.x, w.x, t)).mean()

    def gains(self, t):
        # Same Richardson prefactor assumed, including for altered barriers.
        return np.array(
            [
                w.diameter
                / self.nominal.diameter
                * np.mean(emission(ti) * np.exp(-e / (KE * ti)))
                / self.target
                for w, T, e in zip(self.wires, t, self.barrier)
                for ti in [np.interp(self.x, w.x, T)]
            ]
        )

    def currents(self, t):
        return np.array(
            [1 / (w.resistance(ti) + r) for w, ti, r in zip(self.wires, t, self.series)]
        )

    def resistance(self, t):
        return self.shared + 1 / self.currents(t).sum()

    def intrinsic(self, t):
        return [w.resistance(tt) for w, tt in zip(self.wires, t)]

    @cached_property
    def hot(self):
        def solve(centers):
            parts = [w.steady(c) for w, c in zip(self.wires, centers)]
            ts = [t for t, _ in parts]
            volts = np.array([i for _, i in parts]) / self.currents(ts)
            return ts, volts, self.gains(ts)

        def obj(centers):
            _, v, g = solve(centers)
            return np.r_[np.diff(v), g.mean() - 1]

        ans = root(obj, np.full(len(self.wires), REF))
        if not ans.success or abs(obj(ans.x)).max() > 1.0e-7:
            raise ArithmeticError("parallel temperature calibration")
        return solve(ans.x)[0]

    @cached_property
    def rms(self):
        t = self.hot
        current = self.wires[0].steady(t[0][len(t[0]) // 2])[1]
        g = self.currents(t)
        return current / g[0] * (1 + self.shared * g.sum())

    def run(
        self,
        reference=None,
        dt=0.00004,
        last=0.18,
        trim=1.0,
        mode="current",
        offset=0.033,
        sensor=0.0,
        profile=False,
    ):
        if dt <= 0 or last < dt or mode not in ("current", "plain", "voltage", "track"):
            raise ValueError("drive")
        ref = self if reference is None else reference
        boost = ref.rms * 2**0.5
        hot_r = ref.resistance(ref.hot)
        t = [w.cold + w.x * 0 for w in self.wires]
        old = self.nominal.steady()[0]
        time = switch = energy = 0.0
        rows = []
        profiles = []
        while True:
            g = self.currents(t)
            r = self.shared + 1 / g.sum()
            if switch == 0 and mode != "plain" and (r + sensor) >= (1 + offset) * hot_r:
                switch = time
            if switch == 0 and mode != "plain":
                v = boost
            elif mode == "current":
                v = ref.rms * (r + sensor) / hot_r * trim
            elif mode == "track":
                v = ref.rms * (1 + 0.033 * np.exp(-(time - switch) / 0.030)) * trim
            else:
                v = ref.rms * trim
            internal = v / (1 + self.shared * g.sum())
            gain = self.gains(t)
            past = emission(np.interp(self.x, self.nominal.x, old)).mean() / self.target
            rows.append(
                dict(
                    ms=1000 * time,
                    peak=np.max(t),
                    pin=v * v / r,
                    joule=energy,
                    v=v,
                    r=r,
                    current=v / r,
                    on=gain.mean(),
                    off=past,
                    parts=gain,
                )
            )
            if profile:
                profiles.append(np.array(t))
            if time >= last - 1.0e-12:
                break
            # The sampled controller sees total resistance at the beginning
            # of each step; branch currents inside advance are fully implicit.
            step = min(last - time, dt if time < 0.015 else dt * 5)
            t = [
                advance(w, ti, internal, step, rs)
                for w, ti, rs in zip(self.wires, t, self.series)
            ]
            if old.max() > self.nominal.cold + 0.0001:
                old = advance(self.nominal, old, 0.0, step)
            time += step
            energy += step * v * v / r
            if np.max(t) > 1200 or (not switch and mode != "plain" and time >= 0.016):
                raise ArithmeticError("boost or temperature beyond study")
        limit = stable(rows)
        return (
            dict(
                switch=switch * 1e3,
                ready=limit["ms"] if limit else None,
                peak=max(l["peak"] for l in rows),
                top=max(l["on"] for l in rows),
                ratio=rows[-1]["parts"].max() / rows[-1]["parts"].min(),
            ),
            rows,
            profiles,
        )


def support(x=-26.4, thick=0.05, width=0.4, length=8.0, pre=0.3, seat=2.5):
    """A rectangular spring and a centre-fed return rail. Dimensions mm."""
    if min(thick, width, length, pre, seat) <= 0:
        raise ValueError("spring")
    modulus = 193000.0  # MPa
    resist = 0.00072  # ohm mm
    k = modulus * width * thick**3 / (4 * length**3)  # N/mm
    return dict(
        n_mm=k,
        stress=1.5 * modulus * thick * pre / length**2,
        force=k * pre,
        finger=resist * length / (thick * width),
        bus=resist * abs(x) / (thick * seat),
    )


def tension(w, pre=0.3, **params):
    from .filament import strain

    s = support(pre=pre, **params)
    t = w.steady()[0]
    elongation = np.trapezoid(strain(t) - strain(w.cold), x=w.x) * 1e3
    k = s["n_mm"]
    taut = k * (pre - elongation)
    # Self-weight of core plus coating; coating density is a test input.
    mass = 19250 * w.metal + 5500 * (pi * w.diameter**2 / 4 - w.metal)
    sag = (mass * 9.80665 * w.length**2 / (8 * taut)) * 1e3 if taut > 0 else None
    return dict(**s, extra=elongation, hot=taut, sag=sag)
