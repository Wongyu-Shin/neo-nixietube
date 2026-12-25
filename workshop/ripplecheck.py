"""Independent wave, field, winding, power and loss comparisons."""

from dataclasses import asdict, replace
from math import pi
import numpy as np
from .counter import (
    DISK,
    BASE,
    PRIMARY,
    UPPER,
    LOWER,
    centers,
    pack,
    flux,
    recoil,
    mismatch,
    HEAD,
    OFFSETS,
    screen,
    worst,
)
from .ripple import MU0, Glass, Basin, Harmonic, reference_root, loop
from .swirlcheck import sheet
from .wire import standard
from . import save


def validate():
    water = Glass(radius=27.66, rho=998.0, sigma=0.0724, advance=90.0, recede=90.0)
    molten = replace(Glass(), advance=90.0, recede=90.0)
    rows = []
    for name, metal, height, bottom in [
        ("water", water, 38.0, False),
        ("flat", molten, 21.0, False),
        ("round", Glass(), 21.0, True),
    ]:
        check = (
            reference_root(metal.radius * 0.001, height * 0.001, metal.rho, metal.sigma)
            if not bottom
            else None
        )
        for n in [12, 24, 36, 48, 64, 80]:
            b = Basin(n, metal, height, round_end=bottom)
            f = b.pinned[0] / (2 * pi)
            free = b.freq[0] / (2 * pi)
            exact = b.theoretical(height * 0.001)[0] / (2 * pi) if not bottom else None
            g = pack(UPPER, LOWER, b) if bottom else None
            out = g.lower_peak(loss=0.005) if g else {}
            rows.append(
                [
                    name,
                    n,
                    len(b.pos),
                    b.dv.sum() * 1.0e6,
                    free,
                    exact,
                    f,
                    check,
                    6.84 if name == "water" else None,
                    out.get("ratio"),
                    out.get("middle"),
                    b.err,
                    b.mass_error,
                ]
            )
    sheet(
        "modes",
        "case nr triangles mL free_Hz exact_free_Hz held_Hz exact_held_Hz observed_Hz ratio_per_A center_mm_per_A potential_residual mass_error",
        rows,
    )
    print("water, flat and round", rows[5], rows[11], rows[-1], flush=True)
    return [rows[i] for i in (5, 11, 17)]


def inductance(c, d, sign):
    # Low-frequency self of a round wire (uniform current) and mutual
    # flux through each turn. The wire cross section is small vs its radius.
    if d:
        coord = np.vstack([centers(c), centers(d)])
        u = np.r_[np.ones(c.turns * c.layers), np.full(d.turns * d.layers, sign)]
    else:
        coord = centers(c)
        u = np.ones(len(coord))
    r, z = coord.T
    i, j = np.triu_indices(len(r), 1)
    mutual = 2 * pi * r[i] * loop(r[i], z[i], r[j], z[j])[0]
    own = MU0 * r * (np.log(8 * r / (c.strand * 0.0005)) - 1.75)
    return own.sum() + 2 * (u[i] * u[j]) @ mutual


def arm(g, hz, rms, loss):
    """Completion of the square. Necessary cycle-average bounds only."""
    b = g.b
    C = b.drag(2 * pi * hz, loss) + g.drag
    raw = 0.25 * (2 * pi * hz * rms) ** 2 / hz
    unbound = raw * g.input
    mode = raw * g.force @ np.linalg.solve(C, g.force)
    assert 0 <= mode <= unbound * (1.0 + 1.0e-8)
    return (unbound * 1e6, unbound / b.load.sum() * 1.0e3, mode * 1.0e6, mode / b.load.sum() * 1.0e3)


def standard_run(b):
    turns = {c: flux(c, b.pos, True) for c in [UPPER, LOWER, BASE, PRIMARY]}
    field = DISK.field(b.pos, 24)
    f = b.pinned[0] / (2 * pi)
    drives = []
    compare = []
    bounds = []
    for label, c, d, sign in [
        ("initial", BASE, None, 0),
        ("power", PRIMARY, None, 0),
        ("top", UPPER, None, 0),
        ("aiding", UPPER, LOWER, 1),
        ("opposed", UPPER, LOWER, -1),
    ]:
        p = c.length + (d.length if d else 0)
        R = c.R + (d.R if d else 0)
        L = inductance(c, d, sign)
        a = turns[c] + turns[d] * sign if d else turns[c]
        g = Harmonic(b, a, field)
        k = mismatch()[0]
        F = k[8] + k[9] * sign if c == UPPER else recoil(c)
        pe = []
        for delta in [0.0, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05]:
            r = g.lower_peak(loss=delta)
            z = r["ratio"]
            vv = abs(g.force @ r["modal"]) * (2 * pi * r["hz"]) ** 2
            un, hs, m, dk = arm(g, f, 1.2, delta)
            pe.append(
                dict(
                    loss=delta,
                    hz=r["hz"],
                    center=r["middle"],
                    ratio=z,
                    I=1 / z,
                    power=R / z**2,
                    work=m,
                    limit=dk * 1e3,
                    raw=un,
                    cap=hs,
                )
            )
            bounds.append(
                [
                    label,
                    delta,
                    un,
                    hs,
                    m,
                    dk * 1e3,
                    r["slope"] / z,
                    r["joule"] * 1.0e3,
                    r["loss"] * 1e6,
                    vv * 1e6,
                ]
            )
            compare.append(
                [
                    label,
                    c.turns * c.layers,
                    d.turns * d.layers if d else 0,
                    sign,
                    p,
                    R,
                    L * 1.0e3,
                    np.hypot(R, 2 * pi * f * L),
                    F,
                    delta,
                    r["hz"],
                    r["middle"],
                    z,
                    1 / z,
                    R / z**2,
                ]
            )
        drives.append(dict(name=label, R=R, m=p, L=L * 1e3, force=F, peaks=pe))
    sheet(
        "winding",
        "case turns_1 turns_2 series length_m R20_ohms L_mH Z_ohm Fz_N_per_A extra_damping Hz mid_peak_mm_per_A hold_ratio_per_A linear_limit_A Cu_at_limit_W",
        compare,
    )
    sheet(
        "wave-work",
        "case extra_damping upper_uJ_at_1.2A uniform_mm modal_uJ modal_um slope_at_limit heat_mW_per_A2 loss_uW_per_A2 motion_uV_per_A",
        bounds,
    )
    return drives


def select():
    # The 0.125 N/A limit defines one point on the tradeoff curve.
    # It is not a safety specification or a measured value.
    initial = screen(13)
    allrows = worst(initial)
    result = []
    for cap in [0.075, 0.09, 0.10, 0.12, 0.125, 0.15, 0.20, 0.25, 0.5]:
        best = min((r for r in allrows if r[3] <= cap), key=lambda r: r[1])
        c, d = best[-2:]
        result.append([cap, *best[:4], c.layers, c.turns, d.layers, d.turns, d.top, c.length + d.length])
        if cap == 0.125:
            assert (c, d) == (UPPER, LOWER)
            assert abs(np.max(abs(np.array(mismatch())[:, 10])) - best[3]) < 1.0e-8
    sheet(
        "winding-search",
        "cap_N_per_A factor watts_coarse ideal_ratio corners_N_per_A upper_layers upper_turns lower_layers lower_turns top_lower length_m",
        result,
    )
    return len(allrows)


def envelope():
    rows = mismatch()
    sheet("magnet", HEAD + " F_top F_lower F_opposed F_aiding relative_to_top", rows)
    a = np.array(rows)
    return dict(
        n=len(a) - 1,
        ideal=a[0, 10],
        single=a[0, 8],
        maximum=max(abs(a[:, 10])),
        ratio=max(a[:, -1]),
        offsets=OFFSETS,
    )


def check_field(b):
    c, d = UPPER, LOWER
    a = flux(c, b.pos, True) - flux(d, b.pos, True)
    field = DISK.field(b.pos, 32)
    g = Harmonic(b, a, field)
    trial = pack(c, d, b)
    x = trial.lower_peak(loss=0.005)
    r = g.lower_peak(loss=0.005)
    test = abs(x["middle"] / r["middle"] - 1.0)
    assert test < 0.002

    # Independent finite difference of flux linkage of the magnet.
    def reaction(c):
        p = centers(c)
        q, w = np.polynomial.legendre.leggauss(40)

        def energy(dz):
            z = DISK.top * 0.001 - (1 + q) * 0.0005 * DISK.height
            A = loop(p[:, 0:1], p[:, 1:2] + dz, DISK.outer * 0.001, z[None, :])[0]
            return DISK.strength / MU0 * 0.0005 * DISK.height * 2 * pi * (p[:, 0] @ A @ w)

        return (energy(0.000001) - energy(-0.000001)) / 0.000002

    err = max(abs(reaction(u) / recoil(u) - 1) for u in (c, d))
    assert err < 0.00005
    # Check the low induction number approximation at the application frequency.
    return dict(
        difference=test,
        reaction=err,
        skin=g.unit_Hz * r["hz"],
        field=DISK.field(np.array([[0.000001, 0.021]]))[1][0] * 1.0e3,
    )


def response(b):
    g = pack(UPPER, LOWER, b)
    base = b.pinned[0] / (2 * pi)
    freq = []
    for loss_fraction in (0.0, 0.002, 0.005, 0.01, 0.02):
        q = []
        for df in np.linspace(-1, 1, 101):
            v = g.solve(base + df, current=0.2, loss=loss_fraction)
            q.append(v["middle"])
        freq.append(dict(loss=loss_fraction, peak=max(q), curve=q))
    # Display a small, pinned mode only. Geometry and light are distinct.
    r = g.solve(base, current=0.2, loss=0.005)
    x = r["line"] * np.exp(-1j * np.angle(r["line"][0]))
    assert abs(x[-1]) < 1.0e-10 and r["ratio"] < 0.3
    return dict(base=base, curves=freq, r=b.x * 1.0e3, rest=b.top * 1.0e3, re=x.real, im=x.imag)


def main():
    b = Basin(64)
    record = dict(
        check=validate(),
        coils=standard_run(b),
        rise=response(b),
        release=b.limits * 1.0e3,
        coil1=asdict(UPPER),
        coil2=asdict(LOWER),
        mag=asdict(DISK),
        bounds=envelope(),
        verify=check_field(b),
        screened=select(),
    )
    save("ripple", standard(record))
    print("field", record["verify"], flush=True)


if __name__ == "__main__":
    main()
