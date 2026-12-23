"""Heating, blanking and thermal memory of a parallel wire group."""

from dataclasses import dataclass
import numpy as np
from scipy.linalg import solve_banded
from .filament import Wire, REF, rho, emission


def primitive(t):
    return (
        t
        * (
            21.868372
            + t * (0.008068661 / 2 + t * (-3.756196e-6 / 3 + t * 1.075862e-9 / 4))
        )
        - 1.406637e4 / t
    ) / 0.18384


def enthalpy(w, t):
    return 19250 * w.metal * (primitive(t) - primitive(w.cold)) + (
        np.pi / 4 * w.diameter**2 - w.metal
    ) * w.coat_cap * (t - w.cold)


def advance(w, old, v, dt, lead=0.0):
    """Backward Euler in enthalpy. Fixed voltage adds one dense outer product
    to the otherwise tridiagonal Jacobian. Lead is per-wire series resistance.
    """
    t = old.copy()
    H = enthalpy(w, old[1:-1])
    for i in range(12):
        a = t[1:-1]
        rb = w.resistance(t) + lead
        amps2 = (v / rb) ** 2
        f = enthalpy(w, a) - H - dt * w.residual(t, amps2)
        if np.max(abs(f)) < 1.0e-11:
            return t
        dr = w.step * (rho(a + 0.001) - rho(a - 0.001)) / (0.002 * w.metal)
        u = dt * 2 * amps2 / rb * rho(a) / w.metal
        jac = -dt * w.jacobian(t, amps2)
        jac[1] += w.capacity(a)
        b, c = solve_banded((1, 1), jac, np.stack([f, u], axis=1), check_finite=False).T
        a -= b - c * (dr @ b) / (1 + dr @ c)
    raise ArithmeticError("filament time step")


@dataclass(frozen=True)
class Drive:
    wire: Wire
    count: int = 3
    barrier: float = 0.9
    goal: float = REF
    trim: float = 1.0

    def __post_init__(self):
        if self.count < 1 or not self.wire.cold < self.goal < 1200:
            raise ValueError("group")
        t, i = self.wire.steady(self.goal)
        w = self.wire
        object.__setattr__(self, "hot", t)
        object.__setattr__(self, "amp", i)
        object.__setattr__(self, "rms", i * w.resistance(t) * self.trim)

    def light(self, t):
        # The active area of one group covers two 14.4 mm-high numerals.
        # Its intersection with a digit is independent of the wire count.
        w = self.wire
        r = (
            np.linspace(0.0014, 0.0158, 180)
            if w.length_mm == 44
            else np.linspace(0, 0.030, 240)
        )
        return emission(np.interp(r, w.x, t), self.barrier).mean()

    def change(
        self,
        boost=0.0,
        dt=0.0001,
        last=0.08,
        profiles=False,
        mode="voltage",
        offset=0.0,
    ):
        if mode not in ("voltage", "current", "sensor"):
            raise ValueError("drive law")
        w = self.wire
        t = self.hot * 0 + w.cold
        old = self.hot.copy()
        target = self.light(self.hot)
        rb = w.resistance(self.hot)
        boosting = boost > self.rms
        switched = 0.0
        energy = 0.0
        rows = []
        history = []
        for j in range(round(last / dt) + 1):
            time = j * dt
            on = self.light(t) / target
            cutoff = (
                on >= 0.99
                if mode == "current"
                else w.resistance(t) >= rb * (1 + offset)
            )
            if boosting and cutoff:
                boosting = False
                switched = time
            hold = (
                self.rms
                if mode == "voltage"
                else self.amp * w.resistance(t) * self.trim
            )
            voltage = boost if boosting else hold
            off = self.light(old) / target
            rows.append(
                dict(
                    ms=time * 1000,
                    r=w.resistance(t),
                    v=voltage,
                    pin=voltage**2 * self.count / w.resistance(t),
                    joule=energy,
                    center=t[len(t) // 2],
                    peak=t.max(),
                    before=old.max(),
                    on=on,
                    off=off,
                )
            )
            if profiles:
                history.append((t.copy(), old.copy()))
            if j == round(last / dt):
                break
            step = dt
            if boosting and mode == "current":
                trial = advance(w, t, voltage, dt)
                if self.light(trial) / target > 0.99:
                    # Resolve the handoff even if it falls inside the sample.
                    lo, hi = 0.0, dt
                    for _ in range(17):
                        sub = (lo + hi) * 0.5
                        tm = advance(w, t, voltage, sub)
                        if self.light(tm) / target > 0.99:
                            hi = sub
                        else:
                            lo = sub
                    t = tm
                    energy += voltage**2 * self.count / w.resistance(t) * sub
                    step -= sub
                    switched = time + sub
                    boosting = False
                    voltage = self.amp * w.resistance(t) * self.trim
            t = advance(w, t, voltage, step)
            if old.max() > w.cold + 0.0001:
                old = advance(w, old, 0.0, dt)
            energy += voltage**2 * self.count / w.resistance(t) * step
        return rows, switched, history

    def ripple(self, hz=25000.0, duty=0.5, parts=8):
        if not (0 < duty < 1 and hz > 0 and parts > 0):
            raise ValueError("heater frequency")
        v = self.rms / np.sqrt(duty)
        t = self.hot.copy()
        table = []
        # Centre the periodic orbit by entering midway through a heating
        # pulse. Check closure separately from the amplitude.
        clock = 0.0
        for p, V, n in [
            (duty / 2, v, parts),
            (1 - duty, 0.0, 2 * parts),
            (duty / 2, v, parts),
        ]:
            dt = p / hz / n
            for _ in range(n):
                t = advance(self.wire, t, V, dt)
                clock += dt
                table.append([clock * 1.0e6, V, t.max(), self.light(t)])
        a = np.array(table)
        return dict(
            peak=v,
            ripple=np.ptp(a[:, 2]),
            variation=np.ptp(a[:, 3]) / a[:, 3].mean(),
            closure=np.max(abs(t - self.hot)),
            cycle=a,
        )


def stable(rows, low=0.95, high=1.05, ghost=0.01):
    """First sample that meets all limits through the end of the window."""
    for j in reversed(range(len(rows))):
        if not (
            low <= rows[j]["on"] <= high and rows[j]["off"] <= ghost * rows[j]["on"]
        ):
            return None if j + 1 == len(rows) else rows[j + 1]
    return rows[0]
