"""A removable pressure-free sleeve in a straight 26 mm bore.

Angles are the pairs from Liu et al. (2012), table IV. They bound a dry
contact-line model, not a mechanical law for a pre-oxidised sheet.
Power is the calculated copper and metal Joule loss at the reference
temperature. It excludes the supply, stray fields, and magnetic losses.
"""

from copy import copy
from dataclasses import replace
from math import pi
import numpy as np
from .orbit import Complete, Orbit, cycle, projection
from .orbitstudy import attach
from .rockstudy import metrics
from .poleflow import COIL
from .meniscus import Glass

PAIRS = {
    "glass": (146.8, 121.5),
    "nitride": (147.0, 126.1),
    "parylene": (146.3, 112.6),
    "af": (161.2, 144.4),
    "phlogopite": (148.0, 124.5),
    "muscovite": (163.6, 148.1),
}
RADIUS = 13.0
FOIL = 0.025
R = RADIUS - FOIL
LOW = (8, 12, 44, 20, 120)
MID = (15, 20, 72, 36, 192)
FINE = (23, 28, 96, 48, 288)
TOP = (31, 34, 120, 60, 480)
FREQ = tuple(v / 10 for v in range(56, 72))
LONG = replace(COIL, layers=32)


def apparatus(folder, kind="muscovite", mesh=LOW, gap=5, coil=COIL, radius=R, mass=20, angles=None):
    a, b = PAIRS[kind] if angles is None else angles
    metal = Glass(radius=radius, advance=a, recede=b)
    depth = mass * 1e6 / (pi * radius**2 * metal.rho)
    q = Complete(folder, *mesh[:3], metal, depth)
    q.name = kind
    q.mesh = mesh
    attach(q, mesh, gap, c=coil)
    return q


def edge(q, count, width=1, phase=0, multiplier=20.0):
    """One or more very sticky arcs at specified centres.

    Scaling the i'th row of E by s>0 is equivalent to bounding the
    physical multiplier at s times the original limit. This changes
    neither the rest meniscus nor the measured height. Keep the original
    E for all displacements. Return support locations for each run.
    """
    if count < 0 or width < 1 or count * width > q.n or multiplier <= 0:
        raise ValueError("invalid seam")
    active = np.zeros(q.n, bool)
    for j in range(count):
        i = (int(np.floor(j * q.n / count)) + phase + np.arange(width) - width // 2) % q.n
        active[i] = True
    if active.sum() != count * width:
        raise ValueError("overlap")
    scale = np.where(active, multiplier, 1.0)
    rig = copy(q)
    rig.E = scale[:, None] * q.E
    return rig, active, scale


def observe(
    q,
    watts=4.0,
    speed=6.0,
    count=0,
    width=1,
    phase=0,
    multiplier=20.0,
    loss=0.005,
    window=1.0,
    carrier=4000.0,
    cycles=24,
    reverse=1,
):
    rate = q.mesh[-1]
    signal = Orbit(speed=speed, carrier=carrier, current=1.0, reverse=reverse)
    c, power = projection(q, signal)
    amps = np.sqrt(watts / (power["copper"] + power["metal"]))
    sig = replace(signal, current=amps)
    rig, active, scale = edge(q, count, width, phase, multiplier)
    out = cycle(rig, sig, rate, cycles, loss, window, coeff=c * amps**2)
    for k in ("volts", "peakV", "amps", "peakA"):
        power[k] *= amps
    for k in ("metal", "copper", "integral", "torque", "va"):
        power[k] *= amps**2
    assert abs(power["metal"] + power["copper"] - watts) < 1.0e-8
    assert abs(power["metal"] - power["integral"]) < 1.0e-5
    stat = metrics(q, out, rate)
    del stat["farthest"]
    trace = q.trace(out[0])
    y = trace[-2 * rate :]
    work = out[1] * scale
    widths = np.ptp(y.reshape(2, rate, -1), axis=1).min(0)
    recent = np.ptp(trace[-5 * rate :].reshape(5, rate, -1), axis=1)
    moment = y @ np.exp(1j * q.angles)
    angle = np.unwrap(np.angle(moment))
    turns = (angle[-1] - angle[0]) / (2 * pi) if np.min(abs(moment)) > 1e-5 else 0.0
    pressure = abs(work).max(0) / q.limit / window
    slip = np.diff(trace, axis=0, prepend=0) * 0.001
    err = np.abs(slip * work - abs(slip) * window * scale * q.limit).sum()
    assert err < 1.0e-10
    a = q.base.c
    r = q.metal.radius
    stat.update(
        material=q.name,
        radius=r,
        advance=q.metal.advance,
        recede=q.metal.recede,
        free=q.ref.freq[0] / (2 * pi),
        pinned=q.ref.pinned[0] / (2 * pi),
        edge=q.top[-1] * 1e3,
        limit=q.limit * q.n * 1.0e6 / (2 * pi * r),
        mesh=q.mesh,
        power=watts,
        gap=a.gap,
        windings=a.turns,
        wire=a.copper * 4,
        ohm=a.R,
        rate=rate,
        arcs=q.n,
        cycles=cycles,
        speed=speed,
        carrier=carrier,
        reverse=reverse,
        count=count,
        width=width,
        arcLength=2 * pi * r / q.n,
        phase=phase,
        loss=loss,
        window=window,
        multiple=multiplier,
        pinnedPeak=pressure[active].max(initial=0),
        pinMotion=widths[active].max(initial=0),
        fraction05=np.mean(widths >= 0.5),
        fraction1=np.mean(widths >= 1.0),
        repeat=np.ptp(recent, axis=0).max(),
        rotations=turns,
        minimumHeight=(q.top[-1] * 1e3 + y).min(),
        maximumHeight=(q.top[-1] * 1e3 + y).max(),
        **power,
    )
    return stat, (out[0], work, out[2]), widths


def profiles(q, result, widths):
    # Last two oscillations. Keep first moment from all steps, not the peak bin.
    p = q.mesh[-1]
    k = np.arange(96) * (2 * p) // 96 - 1
    assert 2 * p % 96 == 0
    y = q.trace(result[0][-2 * p - 1 :])[k + 1] + q.top[-1] * 1e3
    phi = np.unwrap(np.angle(y @ np.exp(1j * q.angles)))
    return dict(
        wall=y,
        origin=q.top[-1] * 1e3,
        centres=np.rad2deg(q.angles),
        widths=widths,
        headings=np.rad2deg(phi),
        pressure=result[1][-2 * p - 1 :][k + 1] / q.limit,
    )
