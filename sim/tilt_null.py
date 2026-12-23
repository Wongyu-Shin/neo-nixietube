"""Substitution with a synchronously receding, segmented voltage plane.

The ideal Fourier voltage on a continuous boundary is
sigma_k*sinh(|k|h)/(epsilon0 |k|). On the test plate, the potentials in
the gaps between nine voltage strips are unknown. Both sides of each gap
are included. The substitution is for a flat, insulating specimen only.
"""

from argparse import ArgumentParser
import json
from dataclasses import replace
import numpy as np
from scipy.linalg import solve, lstsq
from .tilt_static import layer, EPS
from .tilt_cell import Section
from .tilt_light import buckets, signal
from .tilt_prism import pair_image
from .tilt_paths import TIMES, READERS
from .tilt_runs import APP, map_order, write, store, integrate
from .tilt_decode import N, CODES, TRAIN, interpolate, metrics

DOSE = 0.1


def ideal(k, h, q=DOSE):
    k = np.abs(np.asarray(k))
    z = np.where(k == 0, 1.0, k)
    return q * 1e-6 / EPS * np.where(k == 0, h, np.sinh(z * h) / z)


def cascade(a, b):
    """Eliminate the common potential of two planar DtN operators."""
    diag, m, r = a
    p, q, s = b
    return diag - m * m / (r + p), m * q / (r + p), s - q * q / (r + p)


class Plate(Section):
    density = 1
    slot = 50.0e-6

    def top(self, gap):
        if self.return_length:
            raise ValueError("A voltage standard must have a return.")
        diag, m = self.film
        a, b = layer(self.k, self.c.front, self.c.glass)
        pair = cascade((diag, m, diag), (a, b, a))
        if gap > 0:
            a, b = layer(self.k, gap, 1.0)
            pair = cascade(pair, (a, b, a))
        a, b, d = pair
        w = self.trace(d + layer(self.k, self.c.back, self.c.glass)[0])
        h = self.trace(b)
        y = self.trace(a)
        pitch = self.c.pitch / self.density
        j = np.floor(self.x / pitch).astype(int)
        dist = abs(self.x / pitch - j - 0.5) * pitch
        free = dist > (pitch - self.slot) / 2
        fixed = np.eye(self.periods * self.density)[j] * (~free)[:, None]
        if free.any():
            inv = solve(w[np.ix_(free, free)], h[free], assume_a="pos")
            y -= h[:, free] @ inv
            origin = h @ fixed - inv.T @ (w[free] @ fixed)
        else:
            origin = h @ fixed
        return y, np.zeros_like(self.k), origin

    def voltages(self, gap, target, correct):
        raw = np.fft.fft(target) * ideal(
            2 * np.pi * np.fft.fftfreq(self.periods, self.c.pitch), gap, q=1.0
        )
        if not correct:
            return interpolate(
                np.fft.ifft(raw).real,
                (np.arange(self.periods * self.density) + 0.5) / self.density - 0.5,
            )
        self.prepare(gap)
        _, _, _, basis = self._fixed
        _, f, _ = super().top(gap)
        density = interpolate(target, self.x / self.c.pitch - 0.5)
        goal = np.fft.irfft(f * np.fft.rfft(density), n=self.n) * 1e-6 / EPS
        return lstsq(basis, goal, lapack_driver="gelsy")[0]


def scope(g, h):
    target = CODES * DOSE
    _, fac, _ = Section.top(g, h)
    density = interpolate(target, g.x / g.c.pitch - 0.5)
    goal = fac * np.fft.rfft(density) * 1.0e-6 / EPS
    g.prepare(h)
    data = []
    for correct in [False, True]:
        voltage = g.voltages(h, target, correct)
        applied = g._fixed[3] @ voltage
        f = np.fft.rfft(applied)
        for i in range(N // 2 + 1):
            ratio = f[i] / goal[i]
            v = np.fft.rfft(voltage)[i]
            aliases = f[N // 2 + 1 :]
            data.append(
                dict(
                    h=h * 1e6,
                    correct=int(correct),
                    mode=i,
                    amplitude=abs(v),
                    peak=max(abs(voltage)),
                    ideal=ideal(2 * np.pi * i / (N * g.c.pitch), h),
                    gain=ratio.real,
                    phase=ratio.imag,
                    leak=np.linalg.norm(aliases) / np.linalg.norm(goal),
                )
            )
    return data


def simulate(args):
    adjustment, dose, nx, offset, delay, density = args
    p = replace(TRAIN, nx=nx)
    g = Plate(p.build()[0].c, n=p.nx, m=p.nz, periods=N)
    g.density = density
    state = g.state()
    voltages = []
    observed = []
    for i in range(14 * 8):
        t = (i + 0.5) * 0.125
        gap = max(0.0, t * 10 + offset) * 1.0e-6
        intended = max(0.0, (t - delay) * 10) * 1.0e-6
        cmd = g.voltages(intended, dose * CODES, adjustment)
        state = g.step(state, 0.000125, 0.0, p.bias, plate=cmd, gap=gap)
        voltages.append([t, *cmd])
        if (i + 1) % 8 == 0 and i + 1 >= 48:
            lines = [pair_image(g, state[0], cam) for cam in READERS]
            observed.append(
                np.stack([buckets(g, r, cam) for r, cam in zip(lines, READERS)])
            )
    pair = integrate(TIMES, observed)
    return dict(
        half=100 * signal(pair),
        voltage=np.asarray(voltages),
        mass=max(abs(g.inventory(state[1]) - 1)),
    )


def study(jobs):
    source = json.loads((APP / "inverse.json").read_text())
    true = np.asarray(source["kernel"])
    h = np.fft.rfft(true)
    variants = [
        ("raw", 0, 40, 0.0, 0.0, 1),
        ("matched", 1, 40, 0.0, 0.0, 1),
        ("twice", 1, 40, 0.0, 0.0, 2),
        ("fine", 1, 56, 0.0, 0.0, 2),
        ("clearance", 1, 40, 3.0, 0.0, 2),
        ("clock", 1, 40, 0.0, 0.25, 2),
    ]
    pairs = [
        (adj, sign * DOSE, nx, d, t, j)
        for _, adj, nx, d, t, j in variants
        for sign in (1, -1)
    ]
    rows = map_order(simulate, pairs, jobs)
    summary = []
    scripts = []
    blind = []
    results = {}
    for (key, adj, nx, d, t, j), plus, minus in zip(variants, rows[::2], rows[1::2]):
        kernel = (plus["half"] - minus["half"]) / (2 * DOSE)
        gain = np.fft.rfft(kernel)
        for i in range(N // 2 + 1):
            a, b = gain[:, i]
            c, e = h[:, i]
            vect = abs(gain[:, i] - h[:, i])
            error = np.linalg.norm(vect) / np.linalg.norm(h[:, i])
            summary.append(
                dict(
                    key=key,
                    nx=nx,
                    delta=d,
                    delay=t,
                    mode=i,
                    A=abs(a),
                    B=abs(b),
                    Aref=abs(c),
                    Bref=abs(e),
                    realA=a.real,
                    imagA=a.imag,
                    realB=b.real,
                    imagB=b.imag,
                    error=error,
                )
            )
        table = metrics(source["data"], kernel)
        blind.extend(dict(cal=key, **row) for row in table)
        vs = plus["voltage"]
        if key in ("raw", "matched", "twice"):
            for v in vs:
                scripts.append(
                    dict(
                        cal=key,
                        ms=v[0],
                        **{
                            f"V{i}": v[i + 1] if i + 1 < len(v) else None
                            for i in range(2 * N)
                        },
                    )
                )
        results[key] = dict(
            kernel=kernel.tolist(),
            maxV=abs(vs[:, 1:]).max(),
            worst=max(r["error"] for r in summary if r["key"] == key),
            rmse=next(
                r["rmse"] for r in table if r["key"] == "truth" and r["arms"] == "AB"
            ),
        )
    g = Plate(TRAIN.build()[0].c, n=64, m=28, periods=N)
    flux = [
        r
        for t in (1.0, 5.0, 10.0, 20.0, 40.0, 60.0, 80.0, 100.0, 120.0, 140.0)
        for r in scope(g, t * 1.0e-6)
    ]
    write("drive", scripts)
    write("substitute", summary)
    write("standard", blind)
    write("upper", flux)
    store(
        "voltages",
        dict(results=results, summary=summary, flux=flux, script=scripts, dose=DOSE),
    )


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    study(parser.parse_args().jobs)
