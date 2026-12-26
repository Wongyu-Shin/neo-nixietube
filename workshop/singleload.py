"""Voltage peaks, extra lead resistance and volume-integrated induction forces.

This is a consistency test at the rest shape, with RMS carrier bands. The
integrated force compared with the weight of the entire sample is neither
a detachment criterion nor a bound on the local pressure at an outlet.
"""

from math import pi
from pathlib import Path
import sys
import numpy as np
from .swirl import G
from .polebeat import product, project
from .rockstudy import numbers
from . import save, DATA
from .swirlcheck import sheet
from .single import setup, FINE, HIGH, field_bands, drive, slow_force, tip
import json

WIRE = 6.30


def resultant(q, bands):
    k, amp, hz, z, fields = bands
    vol = q.base.b.vol
    out = np.zeros((len(k), 2), complex)
    for i, hi in enumerate(fields):
        for j, lo in enumerate(fields[: i + 1]):
            p = i - j
            A = product(hi, lo, 0, both=p > 0)
            # A centred coil has no first harmonic. project() then gives
            # one zero vector shared by all volume elements.
            B = np.broadcast_to(project(hi, lo, 1, both=p > 0), A.shape)
            out[p] += amp[i] * amp[j] * np.array([0.5 * vol @ (B[:, 0] - B[:, 1]), vol @ A[:, 2]])
    out[0] = out[0].real
    return out


def independent(q, bands, phase):
    # Explicit angular and frequency synthesis, independent of modal products.
    k, amp, hz, z, fields = bands
    orders = list(fields[0])
    waves = np.stack([[f[m] for m in orders] for f in fields])
    n = 4 * max(abs(m) for m in orders) + 7
    a = (np.arange(n) + 0.254) * 2 * pi / n
    excite = (amp * np.exp(-1j * phase * k)) @ waves.reshape(len(k), -1)
    v = (np.exp(1j * np.outer(a, orders)) @ excite.reshape(len(orders), -1)).reshape(n, 2, -1, 3)
    force = np.cross(v[:, 0], v[:, 1].conj()).real.transpose(0, 2, 1) @ q.base.b.vol
    x, y, z = force.T
    return np.array(
        [np.mean(x * np.cos(a) - y * np.sin(a)), np.mean(x * np.sin(a) + y * np.cos(a)), np.mean(z)]
    )


def as_built(q, speed, power, order=4, reserve=0.0, peaks=False, length=WIRE):
    bands, _, _, R = field_bands(q, speed, 4500, order)
    k, amp, hz, z, _ = bands
    c = q.base.c
    extra = c.R * (length / c.copper - 1)
    assert extra >= 0 and power > reserve >= 0
    v = np.sqrt(2) * (amp @ abs(z + extra))
    a = np.sqrt(2) * amp.sum()
    current = np.sqrt((power - reserve) / (R + extra))
    if peaks:
        current = min(current, 3.0 / a, 12.0 / v)
    F = slow_force(q, bands) * current**2
    flux = np.array([tip(q.base, f) for f in hz])
    return F, dict(
        length=length,
        extra=extra,
        reserve=reserve,
        watts=current * current * R,
        lead=current * current * extra,
        total=current * current * (R + extra) + reserve,
        amps=current,
        volts=current * np.linalg.norm((z + extra) * amp),
        peakA=a * current,
        boundV=v * current,
        boundB=np.sqrt(2) * current * 1.0e3 * (amp @ abs(flux)),
    )


def run(q, report):
    m = report["main"]
    base = q.base
    hz = m["speed"]
    pw = m["power"]
    bands = field_bands(q, hz, 4500, 4)[0]
    T = resultant(q, bands)
    idx = np.arange(len(T))
    for theta in [0.123, 1.25, 4.964]:
        h = (np.exp(-1j * theta * idx) @ T).real
        a = independent(q, bands, theta)
        np.testing.assert_allclose(a, [h[0], 0.0, h[1]], rtol=1.0e-8, atol=1.0e-13)
    phase = 2 * pi * np.arange(4096) / 4096.0
    force = (np.exp(-1j * np.outer(phase, idx)) @ T).real
    result = []
    for key, opts in [
        ("rings", dict(length=base.c.copper)),
        ("wire", {}),
        ("reserve", dict(reserve=0.25)),
        ("peak", dict(peaks=True)),
    ]:
        F, t = as_built(q, hz, pw, **opts)
        if key == "rings" and q.mesh == FINE:
            for field in ("amps", "volts", "peakA", "boundV"):
                np.testing.assert_allclose(t[field], m[field], rtol=1.0e-6)
        mean = 1000 * T[0].real * t["amps"] ** 2
        fx, fz = 1000 * force.T * t["amps"] ** 2
        # Bound between phase samples by the maximum derivative times one half step.
        delta = (idx @ abs(T)) * pi / len(phase) * t["amps"] ** 2 * 1000
        weight = 16 * G
        if q.mesh == FINE:
            data, _, _ = drive(q, F, hz, m["seam"])
            if key == "rings":
                for field in ("peak", "mean", "surface", "above01"):
                    np.testing.assert_allclose(data[field], m[field], rtol=2.0e-6)
            lim = [data[x] for x in ("mean", "peak", "surface", "above01", "whole")]
        else:
            lim = None
        result.append(
            dict(
                key=key,
                hz=hz,
                name=q.name,
                fine=q.mesh == FINE,
                limit=pw,
                weight=weight,
                mass=base.b.mass * 1.0e3,
                meanX=mean[0],
                meanZ=mean[1],
                maxX=abs(fx).max(),
                maxZ=fz.max(),
                floorZ=fz.min(),
                deltaZ=delta[1],
                upperZ=abs(T[:, 1]).sum() * 1000 * t["amps"] ** 2,
                motion=lim,
                **t,
            )
        )
        print(key, q.name, pw, t["watts"], lim, mean, fz.max(), flush=True)
    return result


def publish(path):
    out = []
    cases = json.loads((DATA / "single.json").read_text())["cases"]
    for name in ("glass", "muscovite"):
        for mesh, kwargs in [
            (FINE, dict(samples=12)),
            (HIGH, dict(cut=11, samples=16, nt=64, res=(16, 18, 4))),
        ]:
            q = setup(path, name, mesh, **kwargs)
            for trial in cases:
                if trial["main"]["material"] == name:
                    out.extend(run(q, trial))
            del q
    data = numbers(out)
    save("singleLoad", data)
    header = "case frequency_Hz wall fine target_W weight_mN mesh_mass_g mean_x_mN mean_z_mN abs_x_mN max_z_mN min_z_mN max_z_sampling_mN max_z_triangle_mN wire_m extra_ohm reserve_W loop_W leads_W total_W rms_A rms_V peak_A voltage_bound_V tip_bound_mT avg_mm peak_mm surface_mm above01 minimum_mm"
    sheet(
        "single-load",
        header,
        ([*[v for k, v in d.items() if k != "motion"], *(d["motion"] or [""] * 5)] for d in data),
    )


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
