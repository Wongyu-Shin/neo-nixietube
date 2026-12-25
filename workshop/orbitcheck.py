"""Cross-check the complex projections with direct angle/time quadrature."""

from dataclasses import replace
from math import pi
import numpy as np

from .orbit import Orbit, currents, projection, cycle
from .polebeat import Base, project
from .rockcheck import exterior
from .rock import Slosh
from .swirlcheck import sheet


def direct(q, s):
    fields, _ = currents(q.base, s)
    coeff, m = projection(q, s)
    az = 2 * max(abs(v) for a in fields for v in a) + q.harm.max() + 1
    theta = 2 * pi * (np.arange(az) + 0.312) / az
    times = np.arange(11) * 2 * pi / 11
    bulk = np.zeros((3, az, 2, q.base.b.n, 3), complex)
    for i, band in enumerate(fields):
        for k, a in band.items():
            bulk[i] += np.exp(1j * k * theta)[:, None, None, None] * a
    test = np.outer(q.harm, theta) - q.delta[:, None]
    weight = np.stack([np.cos(test), np.sin(test), np.cos(test)], -1) / az
    weight[1:] *= 2.0
    forces = []
    torques = []
    for t in times:
        C = (np.exp(-1j * np.arange(-1, 2) * t) @ bulk.reshape(3, -1)).reshape(bulk.shape[1:])
        f = np.cross(C[:, 0], C[:, 1].conj()).real
        torque = (q.base.b.vol * q.base.b.rc) @ f[:, :, 1].mean(0)
        torques.append(torque)
        Q = np.einsum("tcd,itd->idc", f, weight)
        forces.append(np.einsum("idc,idcj->ij", Q, q.projection))
    measured = np.array(forces)
    reconstructed = (np.exp(-1j * np.outer(times, np.arange(3))) @ coeff.reshape(3, -1)).real.reshape(
        measured.shape
    )
    return abs(reconstructed - measured).max() / abs(measured).max(), abs(np.mean(torques) - m["torque"])


def checks(q, s, p):
    error, moment = direct(q, s)
    a = cycle(q, s, p)
    b = cycle(q, replace(s, reverse=-s.reverse), p)
    front = q.trace(a[0])
    back = q.trace(b[0])
    mirror = abs(front - back[:, ::-1]).max()
    assert mirror < 1.0e-6 and error < 1.0e-10 and moment < 1.0e-14
    unequal, _ = direct(q, replace(s, east=0.9))
    assert unequal < 1.0e-10
    return dict(mirror=mirror, direct=error, imbalance=unequal, torque=moment)


def input_check(base, signal, az=12):
    """All three bands. Test the integrated oscillatory lateral force with
    independent external B. The liquid's magnetic self-force must integrate
    to zero. Compare the complex phasor, not just its magnitude."""
    freq, _ = signal.bands()
    theta = (np.arange(az) + 0.5) * 0.5 * pi / az
    raw, _ = currents(base, signal)
    ext = []
    residual = []
    for j, f in enumerate(freq):
        c = base.circuits[abs(j - 1)]
        B = exterior(c, f, theta)
        residual.append(c.residual(f))
        if j == 0:
            B = {-m: v * np.array([1, -1, 1]) for m, v in B.items()}
        ext.append({m: np.stack([v[0], signal.bands()[1][j, 0] * B[m]]) for m, v in raw[j].items()})

    def fx(data):
        f = project(data[2], data[1]) + project(data[1], data[0])
        return 0.5 * base.b.vol @ (f[:, 0] - f[:, 1])

    total, outside = fx(raw), fx(ext)
    return [
        total.real,
        total.imag,
        outside.real,
        outside.imag,
        abs(total / outside - 1),
        *np.max(np.abs(residual), axis=0),
    ]


def force_audit():
    wave = Slosh(120)
    rows = []
    for n in (12, 24, 36, 48, 60):
        values = input_check(Base(wave, 5, n), Orbit())
        print("field", n, values[-3:], flush=True)
        rows.append([n, *values])
    sheet(
        "orbit-force",
        "radial total_Re_N total_Im_N external_Re_N external_Im_N relative_error current_residual power_residual_W_at_1A",
        rows,
    )
    return rows
