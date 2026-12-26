"""Rock a connected pool with one fixed coil displaced from the axis.

The coil is in air. A single ferrite post couples all azimuthal harmonics.
Positive-frequency tones are RMS, with exp(-i omega t). Force and heat retain
the entire slow envelope. The fast carrier sum terms are averaged away.
"""

from math import comb, pi
from types import SimpleNamespace
import gc
import numpy as np
from scipy.linalg import null_space

from .rockstudy import metrics, setup as surface
from .liner import FOIL, PAIRS, edge
from .meniscus import Glass
from .polebeat import domain, spectrum
from .polereaction import Feedback, incident
from .poles import Winding, MU0, dot, norm
from .proximity import locations, neighbouring, factors
from .rim import grid

COARSE = (12, 16, 52, 18, 144)
MID = (16, 20, 72, 26, 192)
FINE = (24, 28, 96, 36, 288)
HIGH = (32, 34, 120, 48, 384)


def field_transfer(branch, samples):
    """H = h0 + B j in the reduced current coordinates at each wire centre.

    The offset coil has no replicas. Use the nonuniform post response to
    the current in the metal plus the direct field of that current.
    """
    xyz, tangent, lengths = locations(branch.c, samples)
    h0 = neighbouring(xyz, branch.c, 0, ring=False)
    B = np.empty((*xyz.shape, len(branch.input)), complex)
    g = branch.g
    pole_basis = branch.response @ branch.normal
    for i in range(0, len(xyz), 48):
        sl = slice(i, i + 48)
        p = xyz[sl]
        d = p[:, None, :] - g.xyz
        M = (d * (g.area / (4 * pi * norm(d) ** 3))[:, :, None]).transpose(0, 2, 1)
        h0[sl] += M @ branch.charge
        B[sl] = M @ pole_basis
        view = SimpleNamespace(
            xyz=np.repeat(p, 3, axis=0), N=np.tile(np.eye(3), (len(p), 1)), area=np.ones(len(p) * 3)
        )
        for mat, part, basis in zip(incident(branch.b, view, branch.orders), branch.part, branch.basis):
            B[sl, :, part] += (mat @ basis).reshape(len(p), 3, -1)
    return h0, B, tangent, lengths


def winding_loss(q, f):
    c = q.base.c
    h0, B, tangent, lengths = q.wire_field
    field = MU0 * (h0 + B @ q.base.match(f)["j"])
    axial = abs(dot(field, tangent)) ** 2
    cross = (
        abs(field @ np.array([0.0, 0.0, 1.0])) ** 2
        + abs(field[:, 0] * tangent[:, 1] - field[:, 1] * tangent[:, 0]) ** 2
    )
    skin, c0 = factors(0.0005 * c.wire, f)
    return np.array([c.R, (skin - 1) * c.R, c0 * (lengths @ cross), 0.5 * c0 * (lengths @ axial)])


def setup(
    path, wall, mesh=MID, coil=Winding(), cut=9, nt=48, samples=8, res=(12, 14, 3), bore=23, grams=16
):
    gc.collect()
    a, r = PAIRS[wall] if isinstance(wall, str) else wall
    g = Glass(radius=bore / 2 - FOIL * int(wall == "muscovite"), advance=a, recede=r)
    q = surface(path, mesh, g, grams)
    q.name = wall
    q.mesh = mesh
    b = domain(q.ref, mesh[-2])
    modes = list(range(-cut, cut + 1)) if coil.offset else [0]
    branch = Feedback(b, coil, orders=modes, nt=nt, res=res, ring=False)
    q.attach(branch)
    q.wire_field = field_transfer(branch, samples)
    q.samples = samples
    q.cut = cut
    q.panels = res
    q.bore = bore
    q.grams = grams
    a = null_space(q.ref.trace[None, : q.l])
    q.frequency = np.sqrt(np.linalg.eigvalsh(a.T @ ((q.ref.freq[: q.l] ** 2)[:, None] * a))[0]) / (
        2 * pi
    )
    return q


def pulse(order):
    """cos(x/2)**order as RMS-normalised current tones."""
    assert isinstance(order, int) and 1 <= order <= 16
    k = np.arange(order + 1) - order / 2
    a = np.array([comb(order, j) for j in range(order + 1)], float)
    return k, a / np.linalg.norm(a)


def field_bands(q, speed, carrier, order):
    k, amp = pulse(order)
    hz = carrier + speed * k
    assert 0 < speed < hz.min()
    z = []
    heat = []
    pool = []
    fields = []
    b = q.base
    for f in hz:
        w = winding_loss(q, f)
        u = b.match(f)
        z.append(w.sum() - 2j * pi * f * b.L + u["added"])
        heat.append(w)
        pool.append(u["watts"].sum())
        fields.append(spectrum(b, f))
    z = np.array(z)
    breakdown = amp**2 @ np.array(heat)
    alloy = amp**2 @ np.array(pool)
    watts = breakdown.sum() + alloy
    assert abs(abs(amp) ** 2 @ z.real - watts) < 1e-9
    return (k, amp, hz, z, fields), breakdown, alloy, watts


def slow_force(q, bands):
    """Exact for the retained temporal and azimuthal series at rest.

    The wire is symmetric about y=0. Integrate cosine and sine modes
    by a half-circle midpoint rule, then recover every difference tone.
    """
    k, amp, hz, z, fields = bands
    order = len(k) - 1
    n = 2 * order + 1
    highest = max(abs(j) for j in fields[0])
    count = max(2 * highest + 1, q.n)
    angles = grid(count)
    phi = np.outer(np.arange(q.n), angles)
    basis = np.stack((np.cos(phi), np.sin(phi), np.cos(phi)), axis=-1) * 2 / count
    basis[0] *= 0.5
    modes = list(fields[0])
    matrix = np.exp(1j * np.outer(angles, modes))
    stack = np.stack([[field[m] for m in modes] for field in fields])
    wave = (matrix @ stack.reshape(len(k), len(modes), -1)).reshape(len(k), count, 2, -1, 3)
    W = wave.reshape(len(k), -1)
    # Dropping a common phase leaves the bilinear force unchanged.
    envelope = amp * np.exp(-2j * pi * np.outer(np.arange(n) / n, k - k[0]))
    history = np.empty((n, q.n, q.l))
    for start in range(0, n, 3):
        sl = slice(start, start + 3)
        v = (envelope[sl] @ W).reshape(-1, *wave.shape[1:])
        f = np.cross(v[:, :, 0], v[:, :, 1].conj()).real
        coeff = np.einsum("mkd,tkjd->tmdj", basis, f, optimize=True)
        for m, op in enumerate(q.projection):
            history[sl, m] = coeff[:, m].reshape(len(v), -1) @ op.reshape(-1, q.l)
    C = np.fft.ifft(history, axis=0)[: order + 1]
    C[1:] *= 2
    return C


def tip(branch, hz):
    # Average normal flux density over the machined *face* only.
    # sigma_m = M.n = (mu_r-1) H_inside.n. Avoid the discontinuous
    # mu_r=1 limit by reporting no core signal in the air control.
    if branch.c.mu == 1:
        return 0j
    g = branch.g
    mask = g.N[:, 2] > 0.99
    w = g.area[mask]
    density = branch.charge + branch.response @ (branch.normal @ branch.match(hz)["j"])
    return MU0 * branch.c.mu / (branch.c.mu - 1) * (w @ density[mask]) / w.sum()


def signal(q, speed, carrier=4500, order=4, power=1.25):
    bands, w, alloy, total = field_bands(q, speed, carrier, order)
    k, amp, hz, z, fields = bands
    i2 = power / total
    amps = np.sqrt(i2)
    voltage = amps * np.linalg.norm(z * amp)
    u, v, b, c = w * i2
    end = np.array([tip(q.base, f) for f in hz]) * amp * amps * 1e3
    record = dict(
        face0=np.sqrt(2) * abs(end.real.sum()),
        faceBound=np.sqrt(2) * abs(end).sum(),
        speed=speed,
        carrier=carrier,
        order=order,
        power=power,
        amps=amps,
        volts=voltage,
        va=voltage * amps,
        peakA=np.sqrt(2) * amps * amp.sum(),
        boundV=np.sqrt(2) * amps * (amp @ abs(z)),
        metal=alloy * i2,
        copper=u,
        skin=v,
        cross=b,
        axial=c,
        L=q.base.L * 1e6,
    )
    return slow_force(q, bands) * i2, record


def seams(q, where, width=2):
    # Resolve a half circumference with even n. Two opposite patches.
    if where == "none":
        return edge(q, 0)
    if q.n % 2 or width % 2 or width < 2 or width > q.n:
        raise ValueError("seams must use whole pairs of reflected arcs")
    if where == "quiet":
        return edge(q, 1, width, phase=q.n // 2)
    if where == "ends":
        return edge(q, 1, width)
    raise ValueError(where)


def drive(q, C, speed, where, cycles=24, loss=0.005, window=1.0, width=2, per=None):
    per = per or q.mesh[-1]
    phase = np.outer(2 * grid(per), np.arange(len(C)))
    f = (np.exp(-1j * phase) @ C.reshape(len(C), -1)).real.reshape(per, q.n, q.l)
    rig, active, scale = seams(q, where, width)
    out = rig.advance(1 / (speed * per), np.tile(f, (cycles, 1, 1)), speed, loss, True, window)
    stat = metrics(q, out, per)
    t = q.trace(out[0])
    move = np.ptp(t[-5 * per :].reshape(5, per, q.n), axis=1)
    limits = move[-2:].min(0)
    work = out[1] * scale
    slip = np.diff(t, axis=0, prepend=0) * 0.001
    residual = abs(work * slip - window * scale * q.limit * abs(slip)).sum()
    assert residual < 1e-10
    stat.update(
        drift=np.ptp(move, axis=0).max(),
        above01=np.mean(limits >= 0.1),
        above05=np.mean(limits >= 0.5),
        above1=np.mean(limits >= 1.0),
        edgeMin=(q.top[-1] * 1000 + t[-2 * per :]).min(),
        stationary=limits[active].max(initial=0),
        width=int(active.sum()),
        patch=2 * pi * q.metal.radius * active.sum() / (2 * q.n),
        cycles=cycles,
        loss=loss,
        window=window,
        seam=where,
    )
    return stat, out, limits
