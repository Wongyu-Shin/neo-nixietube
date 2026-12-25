"""Ballistic reading of the same hanging loop over four removable rods.

Only the benchtop winding is considered: no glass, no fluid, no pressure
load, no permanent magnets and no drive channel connected to the rotor.
"""

from functools import lru_cache
from math import pi
import numpy as np
from scipy.integrate import solve_ivp
from .witness import Loop, HZ
from .poleflow import COIL
from .poles import MU0, panels, response, normal_drive, cloud, pair_L, rotate, coil_A
from .pendulum import CLOCK, DUTY, TAKE, PER, SUPPLY, BRIDGE, SHUNT, DURATION

GAPS = (3.0, 5.0, 8.0, 12.0)
END = PER * TAKE / CLOCK


def rotor(loop, theta, n, gap):
    p, d = loop.ring(n)
    p = np.repeat(p, loop.turns, axis=0)
    p[:, 0] = np.tile(np.arange(loop.turns) - 0.5 * (loop.turns - 1), len(d)) * 0.001 * loop.spacing
    d = np.repeat(d, loop.turns, axis=0)
    p[:, 2] += (0.5 * loop.h + gap - COIL.gap) * 0.001
    c, s = np.cos(theta), np.sin(theta)
    rot = np.array([[c, -s, 0.0], [s, c, 0.0], [0, 0, 1.0]])
    return p @ rot.T, d @ rot.T


def charge_flux(p, d, source, phase=1):
    """Coulomb contribution to flux through all turns. All above the poles."""
    pos, q = source
    total = 0j
    for j in range(4):
        x, y, t = rotate(pos, j).T
        X, Y, Z = p[:, 0, None] - x, p[:, 1, None] - y, p[:, 2, None] - t
        R = np.sqrt(X * X + Y * Y + Z * Z)
        total += (
            1j ** (j * phase)
            * (MU0 / (4 * pi))
            * (((X * d[:, 1, None] - Y * d[:, 0, None]) / (R * (R + Z))).sum(0) @ q)
        )
    return total


def mutual(p, d, c, source, phase=1):
    """Flux linkage per ampere through the two orthogonal pairs."""
    h = p[:, 2, None]
    total = 0j
    for j in range(4):
        center = rotate(np.array([0.001 * c.offset, 0.0, 0.0]), j)
        dx, dy = p[:, :2].T - center[:2, None]
        r = np.hypot(dx, dy)
        a, z = c.wind()
        U = coil_A(r[:, None], h - z, a).sum(1)
        total += 1j ** (j * phase) * ((dx * d[:, 1] - dy * d[:, 0]) @ U)
    if source is not None:
        total += charge_flux(p, d, source, phase)
    return total


def ring_response(p, d, g, R):
    """Change in self-inductance with rotor orientation.

    The centred loop changes sign under a half turn. Its real incident
    field on the 4 rods is Re[i^j (H0-i H1)] in local coordinates.
    """
    H = np.zeros(len(g.area), complex)
    for j in [0, 1]:
        loc = rotate(g.xyz, j)
        normal = rotate(g.N, j)
        v = loc[:, None, :] - p
        a = np.einsum("ijk,ik->ij", np.cross(d, v), normal)
        H += (-1j) ** j * (a / np.linalg.norm(v, axis=2) ** 3).sum(1) / (4 * pi)
    return charge_flux(p, d, cloud(g, R @ H)).real


def trig(a, theta):
    k = np.arange(1, len(a))
    return a[0] + np.cos(theta * k) @ a[1:], -np.sin(theta * k) @ (k * a[1:])


@lru_cache(maxsize=4)
def winding(res=(12, 16, 3)):
    g = panels(COIL, *res)
    R = response(g, COIL.mu)[:-1]
    source = cloud(g, R @ normal_drive(g, COIL))
    return g, R, source, pair_L(COIL, source)


@lru_cache(maxsize=1)
def loop_inductance():
    return Loop().self_L(224)


class Coupling:
    def __init__(self, gap=3.0, ferrite=True, res=(12, 16, 3), n=7, samples=32):
        assert samples % 8 == 0
        self.gap, self.ferrite = gap, ferrite
        if ferrite:
            g, R, source, L = winding(res)
        else:
            source = None
            L = pair_L(COIL)
        self.primary = L
        values = []
        correction = []
        for theta in np.arange(samples // 4 + 1) * 2 * pi / samples:
            p, d = rotor(Loop(), theta, n, gap)
            values.append(mutual(p, d, COIL, source))
            correction.append(ring_response(p, d, g, R) if ferrite else 0.0)
        values = np.array(values)
        np.testing.assert_allclose(values.real, values.imag[::-1], atol=2.0e-13)
        np.testing.assert_allclose(correction, correction[::-1], atol=1.0e-13)
        a = values.real
        full = np.r_[a, -a[-2:0:-1]]
        v = np.r_[full, -full]

        def coeff(w):
            result = (np.fft.rfft(w) / len(w)).real
            result[1:-1] *= 2.0
            return result

        self.M = coeff(v)
        self.L = coeff(loop_inductance() + np.tile(correction[:-1], 4))

    def matrix(self, theta):
        a, p = trig(self.M, theta)
        b, q = trig(self.M, theta - pi / 2)
        c, r = trig(self.L, theta)
        h = self.primary
        return np.array([[h, 0.0, a], [0.0, h, b], [a, b, c]]), np.array([p, q, 0.5 * r])


def waveform(level=2, mode="f"):
    """Exact subintervals of the dual slow-decay PWM command, in seconds."""
    assert level in (1, 2)
    t = np.array(DUTY)
    shift = {"f": 8, "r": -8, "s": 0, "a": 0, "b": 0}[mode]
    both = np.stack((t * (mode != "b"), np.roll(t, shift) * (mode != "a")), axis=1)
    ticks = (abs(both) * 50 * level + 64) // 128
    for j in range(32):
        for k, up in ((j - 1, True), (j, False)):
            cuts = sorted({0, 255, *ticks[k]}, reverse=up)
            for left, right in zip(cuts, cuts[1:]):
                live = ticks[k] > min(left, right)
                yield SUPPLY * np.sign(both[k]) * live, abs(right - left) / CLOCK


def clamped(pair, theta=0.0, contact=0.01, level=2, mode="f", order=7):
    """Periodic solution at a clamped angle. Return mean, ripple and dissipation."""
    L, grad = pair.matrix(theta)
    R = np.array([4.7 + BRIDGE + 2 * COIL.R] * 2 + [Loop().R + contact])
    nodes, wt = np.polynomial.legendre.leggauss(order)
    ops = {}
    B = np.eye(4)
    parts = []
    for u, dt in waveform(level, mode):
        key = (*u, dt)
        if key not in ops:
            ohm = R + np.r_[(u != 0) * SHUNT, 0.0]
            values, T = np.linalg.eig(np.linalg.solve(L, np.diag(ohm)))
            assert np.all(values.real > 0) and np.all(values.imag == 0)
            time = np.r_[dt, 0.5 * dt * (1 + nodes)]
            W = T @ (np.exp(-time[:, None, None] * values[None, :, None]) * np.linalg.inv(T))
            steady = np.r_[u, 0] / ohm
            P = np.concatenate([W, (steady - W @ steady)[:, :, None]], axis=2)
            ops[key] = (np.vstack([P[0], [0.0, 0.0, 0.0, 1.0]]), P[1:])
        A, C = ops[key]
        parts.append((C @ B, dt, u))
        B = A @ B
    init = np.linalg.solve(np.eye(3) - B[:3, :3], B[:3, 3])
    phi, duration, U = zip(*parts)
    total = sum(duration)
    assert abs(total * HZ - 1) < 1.0e-12
    w = 0.5 * np.outer(duration, wt) / total
    drive = np.array(U)[:, None, :]

    def evaluate(y):
        currents = np.array(phi) @ np.r_[y, 1.0]
        return currents, currents[:, :, 2] * (currents @ grad)

    current, moment = evaluate(init)
    watt = np.sum(w[:, :, None] * drive * current[:, :, :2])
    heat = np.sum((w[:, :, None] * current**2), axis=(0, 1)) * R
    heat[:2] += np.sum(w[:, :, None] * (drive != 0) * current[:, :, :2] ** 2, axis=(0, 1)) * SHUNT
    assert abs(watt - heat.sum()) < 1.0e-8
    # The first 3 cycles start from zero current; quantify the startup deficit.
    trans = np.zeros(3)
    delta = 0.0
    for _ in range(3):
        delta += np.sum(w * (evaluate(trans)[1] - moment))
        trans = B[:3, :3] @ trans + B[:3, 3]
    assert np.max(abs(init - trans)) < 1.0e-9
    return dict(
        torque=float(np.sum(w * moment)),
        energy=watt,
        loss=heat,
        rms=np.sqrt(np.sum(w[:, :, None] * current**2, axis=(0, 1))),
        peak=np.max(abs(current), axis=(0, 1)),
        change=delta / 245,
    )


def coast(coeff, period=3.0, remain=0.7, inertia=1.0, theta=0.0, drive=END):
    """First turning point after release, including the restoring thread."""
    decay = -np.log(remain) / period
    k = (2 * pi / period) ** 2 + decay**2
    J = Loop().inertia * inertia

    def acc(_, s):
        x, v = s
        return [v, coeff(theta + x) / J - 2 * decay * v - k * x]

    q = solve_ivp(acc, [0.0, drive], [0.0, 0.0], rtol=1e-9, atol=1e-12, dense_output=True)
    x, v = q.y[:, -1]
    assert q.success
    w = 2 * pi / period
    dt = (np.arctan2(w * v, decay * v + k * x) % pi) / w
    end = np.exp(-decay * dt) * (x * np.cos(w * dt) + (v + decay * x) / w * np.sin(w * dt))
    return [np.rad2deg(q.sol(DURATION)[0]), np.rad2deg(x), np.rad2deg(end), drive + dt]


def profile(pair, level, contact, mode, count=16):
    # Toroid has half-turn symmetry; sine and cosine coefficients retain PWM ripple.
    theta = np.arange(count) * pi / count
    rows = [clamped(pair, t, contact, level, mode) for t in theta]
    v = np.array([r["torque"] for r in rows])
    x = np.fft.rfft(v) / count
    x[1:-1] *= 2.0

    def sample(t):
        return np.real(x @ np.exp(2j * t * np.arange(len(x))))

    test = 0.48 * pi / count
    other = clamped(pair, test, contact, level, mode, order=12)
    discrepancy = abs(other["torque"] - sample(test)) / max(abs(v))
    return rows[0], sample, x, discrepancy


def firmware():
    """Standalone download; inherit stop logic and PWM from the tested Uno sketch."""
    from .pendulum import PATTERN

    start = PATTERN.index("// Use just one")
    end = PATTERN.index("// No output")
    changes = (
        (
            PATTERN[start:end],
            """// RodLoop: four vertical poles. Look down on all four when marking starts.
// Each winding has 64 turns. Each phase needs its own series 4.7 ohm 5 W.
// AOUT1 -- R -- east start ... east finish -- west finish ... west start -- AOUT2
// Pick ONE B connection, with supply and USB disconnected.
// Rotation (one string): BOUT1 -- R -- north start ... north finish -- south finish ... south start -- BOUT2
// Lateral (two strings): BOUT1 -- R -- north start ... north finish -- south start ... south finish -- BOUT2
// No supply on the suspended loop. Test only levels 1 and 2, never 4.
// Standalone build from workshop/poleprobe.py and SpinLoop.ino.
""",
        ),
        ("1/2/4 = PWM", "1/2 = PWM"),
        (" || c=='4'", ""),
    )
    text = PATTERN
    for old, new in changes:
        if text.count(old) != 1:
            raise RuntimeError("Check RodLoop against SpinLoop.")
        text = text.replace(old, new)
    return text


def generate():
    from . import PLANS

    (PLANS / "RodLoop.ino").write_text(firmware())

    from . import save
    from .swirlcheck import sheet

    probed = []
    output = []
    check = []
    static = []
    for gap in GAPS:
        for ferrite in [True, False]:
            pair = Coupling(gap, ferrite, res=(20, 26, 5), n=9)
            matrix, _ = pair.matrix(0.0)
            for contact in (0.01, 0.05, 0.1):
                for level in (1, 2):
                    angles = []
                    for mode in ("f", "r"):
                        row, torque, coeff, err = profile(pair, level, contact, mode)
                        assert err < 1.0e-4
                        j = coast(torque)
                        angles.append(j[2])
                        probe = [gap, int(ferrite), contact, level, mode]
                        output.append(
                            [
                                *probe,
                                *row["rms"],
                                *row["peak"],
                                row["energy"],
                                *row["loss"],
                                row["torque"] * 1e9,
                                row["change"] / row["torque"],
                                err,
                                *j,
                            ]
                        )
                        for period, rem, inertia in (
                            (1.0, 0.5, 1.0),
                            (2.0, 0.8, 1.4),
                            (3.0, 0.7, 1.0),
                            (4.0, 0.9, 1.0),
                        ):
                            check.append(
                                [*probe, period, rem, inertia, *coast(torque, period, rem, inertia)]
                            )
                        probed.append(
                            dict(
                                gap=gap,
                                filled=ferrite,
                                contact=contact,
                                level=level,
                                mode=mode,
                                inductance=matrix[0, 0] * 1.0e6,
                                mutual=matrix[0, 2] * 1.0e6,
                                loop=matrix[2, 2] * 1.0e6,
                                amplitude=row["rms"].tolist(),
                                loss=row["loss"].tolist(),
                                watts=float(row["energy"]),
                                cosine=(coeff.real * 1e9).tolist(),
                                sine=(-coeff.imag * 1.0e9).tolist(),
                            )
                        )
                    assert abs(sum(angles)) < 0.003
            print(gap, ferrite, "done", len(probed), flush=True)
    for res in [(10, 12, 3), (12, 16, 3), (16, 20, 4), (20, 26, 5), (24, 32, 6)]:
        p = Coupling(3.0, True, res=res, n=10)
        q = clamped(p)
        static.append(
            [*res, p.primary * 1e6, p.M[1] * 1e6, p.L[0] * 1e6, q["rms"][0], q["torque"] * 1e9]
        )
    group = "gap_mm core joint_ohm level command "
    end = "angle_frame_deg angle_end_deg angle_peak_deg peak_s"
    sheet(
        "rod-loop",
        group
        + "phaseA_rms_A phaseB_rms_A loop_rms_A sampled_peak_A sampled_peak_B sampled_peak_loop input_W lossA_W lossB_W loop_W torque_nNm startup_fraction holdout_fraction "
        + end,
        output,
    )
    sheet("rod-coast", group + "period_s retained inertia_factor " + end, check)
    sheet(
        "rod-probe-check",
        "segments heights end_bands primary_uH first_harmonic_uH loop_mean_uH primary_rms_A torque_nNm",
        static,
    )
    loop = Loop()
    save(
        "coast",
        dict(
            gaps=GAPS,
            J=loop.inertia,
            resistance=loop.R,
            mass=loop.mass * 1e3,
            pulse=END,
            mark=DURATION,
            Hz=HZ,
            series=probed,
            grid=static,
        ),
    )


if __name__ == "__main__":
    generate()
