"""Couple an elastic contact line to gravity-capillary modes of the open cup."""

from math import pi, cos, radians
from pathlib import Path
from ctypes import CDLL, c_int, c_double
from hashlib import sha256
import os
import subprocess
from functools import lru_cache
import numpy as np
from .contact import GAMMA, A, R
from .localcap import couple
from .annulus import Section
from .rim import grid


@lru_cache(None)
def compile_stem(folder):
    src = Path(__file__).with_name("patchstep.cpp")
    digest = sha256(src.read_bytes() + src.with_name("rimstick.cpp").read_bytes()).hexdigest()
    lib = folder / ("patch-" + digest[:14] + ".so")
    if not lib.exists():
        tmp = lib.with_suffix("." + str(os.getpid()) + ".so")
        subprocess.run(
            ["c++", "-std=c++17", "-O3", "-fPIC", "-shared", str(src), "-o", str(tmp)], check=True
        )
        tmp.replace(lib)
    module = CDLL(str(lib.resolve()))
    real = np.ctypeslib.ndpointer(dtype=np.float64, flags="C_CONTIGUOUS")
    module.patch_step.argtypes = [c_int] * 7 + [c_double] * 4 + [real] * 17
    module.patch_step.restype = c_int
    return module.patch_step


@lru_cache(12)
def geometry(x, a, level, lower):
    return Section(x, a, level, lower)


def advance(
    path,
    q,
    drive,
    hz,
    cycles,
    per,
    x=6.0,
    a=0.15,
    loss=0.005,
    nonlinear=True,
    wall=1.0,
    factor=1.0,
    stiff=1.0,
    count=6,
    level=2.0,
    theta=0.5,
    match=True,
    lower=2.0,
):
    step = compile_stem(path)
    section = geometry(x, a, level, lower)
    op, C, H, b, sol = couple(q, section, count, match)
    C = C * stiff
    f = pi * a * GAMMA * (cos(radians(R)) - cos(radians(A))) * 0.001 * factor / count
    n, modes = q.n, q.l
    dt = 1.0 / (hz * per)
    length = cycles * per
    phase = np.outer(2 * grid(per), np.arange(len(drive)))
    signal = (np.exp(-1j * phase) @ drive.reshape(len(drive), -1)).real.reshape(per, n, modes)
    samples = np.tile(signal, (cycles, 1, 1))
    drag = np.array([g.drag(2 * pi * hz, loss)[:modes, :modes] for g in q.waves])
    inv = np.linalg.inv(drag + np.array([np.diag(2.0 / dt + 0.5 * dt * omega**2) for omega in q.freq]))
    E = np.vstack((q.E, op))
    dual = (inv @ E.T.reshape(n, modes, n + count)).reshape(n * modes, n + count)
    K = E @ dual
    K[n:, n:] += C / (theta * dt)
    assert np.linalg.eigvalsh(K).min() > 0.0
    args = [C, q.freq**2, inv, E, dual, K, drag, *q.area, samples]
    hist = np.empty((length, n, modes))
    reaction = np.empty((length, n + count))
    stats = np.empty((length, 11))
    status = step(
        n,
        modes,
        q.r,
        q.t,
        length,
        int(nonlinear),
        count,
        dt,
        q.limit * wall,
        theta,
        f,
        *(np.ascontiguousarray(t, dtype=float) for t in args),
        hist,
        reaction,
        stats,
    )
    if status:
        raise ArithmeticError(status)
    z = hist.reshape(length, -1) @ op.T
    force = reaction[:, n:]
    line = z - force @ C.T
    assert np.max(abs(force)) <= f + 1e-12
    delta = np.diff(line, axis=0, prepend=0.0)
    np.testing.assert_allclose(f * abs(delta).sum(axis=1), stats[:, 9], atol=1.0e-15)
    assert abs(delta * force - f * abs(delta)).sum() < 1.0e-11
    return dict(h=hist, y=reaction, s=stats, z=z, d=line, c=C, H=H, m=section, mode=b, sol=sol, f=f)


def summary(q, t, per):
    h, y, s, z, d = (t[k] for k in ("h", "y", "s", "z", "d"))
    section = t["m"]
    select = s[-per * 2 :]
    work, heat, allfr, e, err = s[:, 1:6].sum(0) * 1.0e6
    pinloss = select[:, 9].sum() * 1.0e6 / 2
    outer = q.trace(h[-per * 2 :])
    wall = np.ptp(outer.reshape(2, per, -1), axis=1).min(0)
    line = np.ptp(d[-per * 5 :].reshape(5, per, -1), axis=1) * 1.0e3
    travel = np.ptp(z[-per * 5 :].reshape(5, per, -1), axis=1) * 1.0e3
    span = line[-2:].min(0)
    return dict(
        x=section.x,
        a=section.a,
        count=d.shape[1],
        compliance=t["H"].mean(),
        near=t["c"].mean(),
        drive=travel[-2:].min(0).mean(),
        line=span.mean(),
        minimum=span.min(),
        maximum=span.max(),
        drift=np.ptp(line, axis=0).max(),
        share=wall.mean(),
        swept=wall.mean() * 23 * pi,
        area=2 * pi * section.a * span.mean(),
        pin=pinloss,
        budget=select[:, 1].sum() * 5.0e5,
        outer=select[:, 3].sum() * 5.0e5 - pinloss,
        work=work,
        heat=heat,
        friction=allfr,
        energy=s[-1, 0] * 1.0e6,
        balance=e,
        err=err,
        correction=abs(s[:, 10]).sum() * 1e6,
        change=s[:, 10].sum() * 1e6,
        error=abs(s[:, 4]).sum() / max(work * 1.0e-6, 1.0e-20),
    )
