"""Reduced transient plate, stretching energy and annular squeeze film.

Lengths m, force N. Positive q points toward the glass. The centre of the
stiff disk moves by q[0]. All other modes are zero there. The front film
is vented at the sample radius and the rear gap at the boss perimeter.
"""

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy import linalg, fft
from scipy.integrate import cumulative_simpson, solve_ivp
from scipy.interpolate import CubicSpline
from .head_plate import Device, basis, mat, MG, MU, TAU, gauss
from .force_map import CONFIG, source
from .force_plate import kernel, CF


@lru_cache(maxsize=8)
def electric(mode="wide"):
    # Parseval in the padded numerical domain. Interpolate the pressure
    # integral with the exterior air gap in metres, before any decay.
    p = source(mode, 1 / 16)
    spec = fft.rfft2(np.pad(p, 192))
    k = (
        np.hypot(fft.fftfreq(512, 1 / 16)[:, None], fft.rfftfreq(512, 1 / 16)[None, :])
        * TAU
    )
    energy = abs(spec) ** 2 / (CF * 512**2 * 16**2)
    energy[:, 1:-1] *= 2
    keep = energy > 1.0e-13
    v = k[keep]
    strength = energy[keep]
    x = np.linspace(10, 520, 256)
    values = [float(np.dot(strength, kernel(v, u * 1e-3, *CONFIG[2]) ** 2)) for u in x]
    return CubicSpline(x * 1e-6, np.array(values) * MG, extrapolate=False)


def stretching(d, grad, r, w, n):
    """Eliminate a piecewise-linear, radially clamped in-plane displacement."""
    size = (d.b - d.a) / n
    x = np.clip((r - d.a) / size, 0, n)
    idx = x.astype(int).clip(0, n - 1)
    xi = x - idx
    line = np.zeros((len(x), n + 1))
    slope = np.zeros_like(line)
    row = np.arange(len(x))[:, None]
    col = idx[:, None] + np.arange(2)
    line[row, col] = np.c_[1 - xi, xi]
    slope[row, col] = np.array([-1.0, 1.0]) / size
    radial = slope[:, 1:-1]
    hoop = line[:, 1:-1] / r[:, None]
    nonlinear = (0.5 * grad[:, :, None] * grad[:, None, :]).reshape((len(x), -1))
    k = radial.T @ (w[:, None] * (radial + d.nu * hoop)) + hoop.T @ (
        w[:, None] * (hoop + d.nu * radial)
    )
    u = -linalg.solve(
        k, (radial + d.nu * hoop).T @ (w[:, None] * nonlinear), assume_a="pos"
    )
    e = radial @ u + nonlinear
    f = hoop @ u
    q = e.T @ (w[:, None] * (e + d.nu * f)) + f.T @ (w[:, None] * (f + d.nu * e))
    return 2 * d.young * d.t / (1 - d.nu**2) * q


@dataclass
class Model:
    d: Device
    mass: np.ndarray
    elastic: np.ndarray
    nonlinear: np.ndarray
    form: np.ndarray
    radial: np.ndarray
    gradients: np.ndarray
    integrals: np.ndarray
    weight: np.ndarray

    def damping(self, h, q):
        gap = h - self.form @ q
        if gap.min() <= 1e-6 or self.d.gap + q[0] <= 1e-6:
            raise ValueError("Electrode contact")
        b = self.weight / gap**3
        matrix = self.integrals.T @ (b[:, None] * self.integrals)
        push = self.integrals.T @ (b * self.radial**2 / 2)
        matrix[0, 0] += 1.5 * np.pi * MU * self.d.a**4 / (self.d.gap + q[0]) ** 3
        return matrix, push

    def restore(self, q):
        xy = np.outer(q, q).ravel()
        return self.elastic @ q + (self.nonlinear @ xy).reshape(len(q), len(q)) @ q


@lru_cache(maxsize=64)
def model(d=Device(), modes=1, n=36, points=320):
    k, g, mass, m = mat(d, n)
    stiff = k + d.tension * g
    trial = np.zeros((len(k), modes))
    trial[0, 0] = 1
    trial[1:, 0] = -linalg.solve(stiff[1:, 1:], stiff[1:, 0], assume_a="pos")
    if modes > 1:
        _, vectors = linalg.eigh(
            stiff[1:, 1:], mass[1:, 1:], subset_by_index=[0, modes - 2]
        )
        trial[1:, 1:] = vectors / np.max(abs(vectors[::2]), axis=0)
    trans = m @ trial
    x, w = gauss()
    s = 2 * n
    r = d.a + ((np.arange(s)[:, None] + x) * (d.b - d.a) / s).ravel()
    v = TAU * r * np.tile(w, s) * (d.b - d.a) / s
    slope = basis(d, n, r)[1] @ trans
    cubic = stretching(d, slope, r, v, s)
    rr = np.linspace(0, d.rim, points + 1)
    form, grad = [h @ trans for h in basis(d, n, rr)[:2]]
    integrals = cumulative_simpson(form * rr[:, None], x=rr, axis=0, initial=0)
    weights = np.ones_like(rr)
    weights[1::2] = 4
    weights[2:-1:2] = 2
    weights *= 24 * np.pi * MU * (rr[1] / 3) / np.where(rr == 0, 1, rr)
    return Model(
        d,
        trial.T @ mass @ trial,
        trial.T @ stiff @ trial,
        cubic,
        form,
        rr,
        grad,
        integrals,
        weights,
    )


def path(t, duration, power=0, far=150e-6, near=50e-6):
    """C² motion in gap (0), or in inverse gap to a chosen power."""
    x = np.clip(t / duration, 0, 1)
    u = x**3 * (10 - 15 * x + 6 * x**2)
    rate = 30 * x**2 * (1 - x) ** 2 / duration
    if not power:
        return far + (near - far) * u, (near - far) * rate
    if power < 0:
        # Uniform travel per increment of h - h0³/(2h²), including the
        # mixed regime where neither the external speed nor the squeeze
        # pressure should become too large. Start from a lower bound,
        # monotone Newton steps for this concave increasing function.
        c = (-power * 1e-6) ** 3
        start = far - c / (2 * far**2)
        diff = near - c / (2 * near**2) - start
        target = start + diff * u
        h = np.maximum(near, target)
        for _ in range(9):
            h -= (h - c / (2 * h * h) - target) / (1 + c / h**3)
        return h, rate * diff / (1 + c / h**3)
    a = (near / far) ** (-power) - 1
    h = far * (1 + a * u) ** (-1 / power)
    return h, -rate * a * h / (power * (1 + a * u))


def sweep(
    plate,
    duration=0.35,
    power=0,
    step=0.001,
    end=1.25,
    tau=np.inf,
    mode=None,
    tol=2.0e-7,
    rear=1.0,
    fixed=False,
    far=150e-6,
    near=50e-6,
):
    """Implicit integration of squeeze-flow work, inertia and elastic force."""
    m = len(plate.mass)
    mi = np.linalg.inv(plate.mass)
    signal = electric(mode) if mode else None
    q0 = np.zeros(m)
    if signal:
        for _ in range(5):
            q0[0] = signal(far - q0[0]) / plate.elastic[0, 0]

    def drive(t, z):
        q = z[:m]
        v = z[m:]
        h, speed = path(t, duration, power, far, near)
        g, p = plate.damping(h, q * 0 if fixed else q)
        if hasattr(rear, "matrix"):
            g[0, 0] -= 1.5 * np.pi * MU * plate.d.a**4 / (plate.d.gap + q[0]) ** 3
            g += rear.matrix(q[0])
        elif rear != 1:
            factor = rear(plate.d.gap + q[0]) if callable(rear) else rear
            g[0, 0] += (
                (factor - 1)
                * 1.5
                * np.pi
                * MU
                * plate.d.a**4
                / (plate.d.gap + q[0]) ** 3
            )
        f = p * speed - g @ v - plate.restore(q)
        if signal:
            f[0] += signal(h - q[0]) * np.exp(-2 * t / tau)
        return np.concatenate((v, mi @ f))

    times = np.arange(0, end + step / 2, step)
    run = solve_ivp(
        drive,
        (0, times[-1]),
        np.r_[q0, q0 * 0],
        t_eval=times,
        rtol=tol,
        atol=tol * np.r_[np.full(m, 1.0e-10), np.full(m, 1.0e-7)],
        method="Radau",
        max_step=0.02,
    )
    if not run.success:
        raise RuntimeError(run.message)
    h, speed = path(times, duration, power, far, near)
    displacement = run.y[:m]
    weights = plate.form @ displacement
    peak = np.max(abs(weights), axis=0)
    k = plate.elastic[0, 0]
    equivalent = k / MG * displacement[0]
    return dict(
        time=times,
        h=h * 1e6,
        speed=speed * 1.0e3,
        q=displacement[0] * 1e6,
        peak=peak * 1e6,
        min_gap=(h - weights.max(axis=0)) * 1e6,
        rear=(plate.d.gap + displacement[0]) * 1e6,
        mg=equivalent,
    )


def settle(run, threshold=0.01):
    idx = np.flatnonzero(abs(run["mg"]) > threshold)
    return (
        0
        if not len(idx)
        else float(run["time"][idx[-1] + 1])
        if idx[-1] + 1 < len(run["time"])
        else None
    )
