"""Test the slow peel with a reset charge integrator and a multiplexed ADC.

No deliberate feedback resistor. The effectiveR parameter models unwanted
paths across the integrating capacitor. Input bias currents can drift. Units
are seconds, pC, pF, V and pA. Voltages are relative to a common reference.
"""

from dataclasses import dataclass, replace
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess

import numpy as np
from scipy.linalg import expm
from scipy.integrate import cumulative_trapezoid

from .peel_read import readout, reject
from .peel_hold import signature


@dataclass(frozen=True)
class Amp:
    capacitance: float = 100.0
    resistance: float = 10.0  # TΩ, open switch leakage included
    cable: float = 55.0
    gain: float = 1.0e6
    gbw: float = 1.4e6
    range_v: float = 0.256
    rate: float = 600.0  # total, 3 channels interleaved
    bias: float = 2.0  # fA into each input, constant
    drift: float = 0.0  # linear change in fA over the record
    cal_c: float = 1.0
    cal_g: float = 1.0


def trace(p, density=1.0, tau=20.0):
    # A test voltage that changes during the motion and during the hold.
    v = 0.10 * np.sin(0.03 * p.time) + 0.012 * np.cos(0.61 * p.time)
    return signature(p, tau)[0] * density + p.c * v[:, None]


def currents(p, y, a):
    dt = np.diff(p.time)
    mid = (p.time[1:] + p.time[:-1]) / (2 * p.time[-1])
    bias = (a.bias + mid[:, None] * a.drift * np.array([1.0, -1.0, 0.5])) * 0.001
    return -np.diff(y, axis=0) / dt[:, None] + bias


def response(p, y, a=Amp(), sub=32):
    """State [q,z,i], z=-Vout, q=(K+Cc+Cf) Vin + Cf z.
    q'=Ibias - Y' - (Vin+z)/R, z'=2*pi*GBW*(Vin-z/A).
    K frozen at the interval midpoint, charge continuous between intervals.
    """
    if not np.all(np.diff(p.time) > 0) or sub < 1:
        raise ValueError("Need positive frame intervals")
    m = np.eye(3)
    cf = a.capacitance
    omega = 2 * np.pi * a.gbw
    g = 1 / a.resistance
    state = np.zeros(9)
    t = [0.0]
    voltage = [state[3:6].copy()]
    last = None
    for j, i in enumerate(currents(p, y, a)):
        state[6:] = i
        step = (p.time[j + 1] - p.time[j]) / sub
        k = (p.K[j] + p.K[j + 1]) / 2
        key = (k.tobytes(), step)
        if last != key:
            inv = np.linalg.inv(k + (cf + a.cable) * m)
            mat = np.zeros((9, 9))
            mat[:3, :3] = -g * inv
            mat[:3, 3:6] = -g * (m - cf * inv)
            mat[:3, 6:] = m
            mat[3:6, :3] = omega * inv
            mat[3:6, 3:6] = -omega * (cf * inv + m / a.gain)
            trans = expm(mat * step)
            last = key
        for s in range(sub):
            state = trans @ state
            t.append(p.time[j] + (s + 1) * step)
            voltage.append(-state[3:6])
    return np.array(t), np.array(voltage)


def quantize(time, v, observe, a, phase=0.0):
    """Instantaneous staggered samples. Linear interpolation to the common clock.

    Pad endpoints by clamping the first and last ADC result. Quantisation
    and clipping are explicit; the delta-sigma digital filter is not emulated.
    """
    step = a.range_v / 32768
    recovered = []
    clip = 0
    for j in range(3):
        instant = np.arange((j + phase) / a.rate, time[-1], 3 / a.rate)
        raw = np.rint(np.interp(instant, time, v[:, j]) / step)
        clip += int(np.sum((raw > 32767) | (raw < -32768)))
        volts = np.clip(raw, -32768, 32767) * step
        # Include both endpoint rectangles in the charge integral.
        t = np.r_[0.0, instant, time[-1]]
        z = np.r_[volts[0], volts, volts[-1]]
        integral = cumulative_trapezoid(z, t, initial=0)
        signal = (
            a.capacitance * a.cal_c * (z - z[0]) + integral * a.cal_g / a.resistance
        )
        recovered.append(np.interp(observe, t, signal))
    return np.column_stack(recovered), clip


def experiment(sample, full):
    base = trace(full)
    target = signature(sample, 20.0)[0]
    w = readout(target, sample.c, sample.time)[1]
    default = Amp()
    scenarios = dict(
        default=default,
        step2=replace(default, drift=0.2),
        step10=replace(default, drift=1.0),
        dc20=replace(default, bias=20.0),
        dc200=replace(default, bias=200.0),
        limit=replace(default, bias=2000.0),
        leaky=replace(default, resistance=0.1),
        misread=replace(default, cal_g=0.0),
        cHigh=replace(default, cal_c=1.05),
        rare=replace(default, rate=6.0),
        large=replace(default, range_v=2.048),
    )
    rows = []
    for name, a in scenarios.items():
        t, v = response(full, base, a)
        estimates = []
        residual = []
        errors = []
        count = 0
        for q in np.arange(8) / 8:
            y, clipped = quantize(t, v, sample.time, a, q)
            count = max(count, clipped)
            value = np.sum(w * y)
            estimates.append(value)
            residual.append(
                np.linalg.norm(reject(y - value * target, sample.c, sample.time))
            )
            expected = trace(sample)
            # Error beyond a constant integration reference and the nominal bias.
            d = y - (expected - expected[0] - sample.time[:, None] * a.bias * 0.001)
            errors.append(np.max(abs(d)) * 1e3)
        rows.append(
            dict(
                test=name,
                bias=a.bias,
                drift=a.drift,
                r=a.resistance,
                adc=a.range_v,
                rate=a.rate,
                c_cal=a.cal_c,
                g_cal=a.cal_g,
                peak=np.max(abs(v)),
                clips=count,
                low=min(estimates) if not count else None,
                high=max(estimates) if not count else None,
                error_fc=max(errors) if not count else None,
                residual=max(residual) if not count else None,
            )
        )
    return rows


def circuit(p, a, signal):
    """Independent ngspice check of the amplifier model at one frozen K."""
    k = p.K[0]
    lines = [
        "Three-pad charge integrator after reset",
        "* Sampled peel geometry. Current drives fixed input capacitances.",
        "* Potentials relative to reference, y=Vout.",
        "* Integrator charge in pC is Cf*y + int(y/R) plus bias.",
        "* Zero current at DC so that the integration starts at zero.",
    ]
    drive = currents(p, signal, a)
    for i in range(3):
        for j in range(i):
            lines.append(f"C{i}{j} n{i} n{j} {-k[i, j]:.13g}p")
        lines.append(f"I{i} 0 n{i} PWL(0 0")
        for t, u, cur in zip(p.time, p.time[1:], drive[:, i]):
            lines.append(f"+ {t + 1.0e-7:.13g} {cur:.13g}p {u:.13g} {cur:.13g}p")
        lines.extend(
            [
                "+ )",
                f"Cin{i} n{i} 0 {a.cable + k[i].sum():.13g}p",
                f"Cf{i} n{i} y{i} {a.capacitance:.13g}p",
                f"Rf{i} n{i} y{i} {a.resistance * 1.0e12:.13g}",
                f"G{i} 0 u{i} 0 n{i} 1",
                f"R{i} u{i} 0 {a.gain:.13g}",
                f"Cp{i} u{i} 0 {1 / (2 * np.pi * a.gbw):.13g}",
                f"E{i} y{i} 0 u{i} 0 1",
            ]
        )
    lines.extend(
        [
            ".options method=gear maxord=2 reltol=1e-8 abstol=1e-20 vntol=1e-13 chgtol=1e-20",
            f".tran .02 {p.time[-1]:.13g} 0 .02",
            ".control",
            "set wr_singlescale",
            "set numdgt=15",
            "run",
            "wrdata trace.dat v(y0) v(y1) v(y2)",
            "quit",
            ".endc",
            ".end",
        ]
    )
    return "\n".join(lines) + "\n"


def spice(p, exe=None):
    a = Amp()
    y = trace(p)
    frozen = replace(p, K=np.broadcast_to(p.K[0], p.K.shape))
    net = circuit(frozen, a, y)
    if not exe:
        return net, None
    with TemporaryDirectory(prefix="peel-ng-") as temp:
        d = Path(temp)
        (d / "peel.cir").write_text(net)
        cmd = subprocess.run(
            [str(exe), "-n", "-b", "peel.cir"],
            cwd=d,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            timeout=120,
        )
        if cmd.returncode or not (d / "trace.dat").exists():
            raise ValueError(cmd.stdout[-500:])
        z = np.loadtxt(d / "trace.dat")
    if z[-1, 0] < p.time[-1] - 1.0e-6:
        raise ArithmeticError("SPICE ended early")
    t, v = response(frozen, y, a)
    diff = np.array([np.interp(t, z[:, 0], z[:, i + 1]) for i in range(3)]).T - v
    return net, dict(
        points=len(z),
        peak=np.max(abs(v)),
        volts=np.max(abs(diff)),
        fc=1000 * a.capacitance * np.max(abs(diff)),
    )
