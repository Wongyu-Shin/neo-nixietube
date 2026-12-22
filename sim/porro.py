"""Single-exposure reflection measurement through a second right-angle prism.

Incident and analysed axes measure from the common transverse s direction.
The p direction has the same laboratory sign above and below the return
beam. One minus sign is therefore needed after two internal reflections.
All lengths for Fresnel calculations are nm and all arguments in degrees.
"""

from dataclasses import dataclass, replace, asdict
import csv, json
import numpy as np

if __package__:
    from .interface import amplitude, Experiment, sample, ROOT, read, PSEUDO
else:
    from interface import amplitude, Experiment, sample, ROOT, read, PSEUDO


@dataclass(frozen=True)
class Fold:
    index: float = 1.49
    tilt: float = 0.0  # angular offset in air
    source: float = 45.0
    source_error: float = 0.0
    analyzer_error: float = 0.0
    stress: float = 0.0  # extra net phase in degrees between s and p
    extinction: float = 0.0  # power leakage through each polarizer
    porro: bool = True


def transmission(n, internal):
    v = np.cos(internal)
    u = np.sqrt(1.0 - (n * np.sin(internal)) ** 2)
    return 4 * n * u * v / (u + n * v) ** 2, 4 * n * u * v / (n * u + v) ** 2


def tir(n, internal):
    c = np.cos(internal) * n
    air = np.sqrt(1 - (np.sin(internal) * n) ** 2 + 0j)
    return (c - air) / (c + air), (n**2 * air - c) / (n**2 * air + c)


def folded(n, tilt_air):
    beta = np.arcsin(np.sin(tilt_air) / n)
    a, b = (tir(n, np.pi / 4 + sign * beta) for sign in [-1, 1])
    s, p = transmission(n, beta)
    return a[0] * b[0] * s, -a[1] * b[1] * p


def response(gap, angles, exp=Experiment(), opt=Fold(), nodes=5):
    """Intensity quadratic form in the analyser axis at each angle and gap.
    Returns the coefficients I0, Icos, Isin, where
    I(phi) = I0 + Icos*cos(2*phi) + Isin*sin(2*phi).
    Units relative to light just after the ideal first polarizer.
    """
    a, w = np.polynomial.hermite.hermgauss(nodes)
    l = exp.led + a * np.sqrt(2) * exp.wavelength_spread
    g = np.asarray(gap)[:, None, None, None]
    t = (
        np.asarray(angles)[None, :, None, None]
        + exp.zero
        + a[:, None] * np.sqrt(2) * exp.angle_spread
    )
    s, p = (amplitude(g, t, axis, l, exp) for axis in ("s", "p"))
    d = np.deg2rad(t - 45.0)
    ts, tp = transmission(exp.glass, d)
    if opt.porro:
        direction = np.arcsin(exp.glass * np.sin(d))
        reference = np.arcsin(
            1.515 * np.sin(np.deg2rad(np.asarray(angles)[None, :, None, None] - 45))
        )
        fs, fp = folded(opt.index, np.deg2rad(opt.tilt) + direction - reference)
    else:
        fs, fp = 1.0, 1.0
    rs = ts * s * fs
    rp = tp * p * fp * np.exp(1j * np.deg2rad(opt.stress))
    psi = np.deg2rad(opt.source + opt.source_error)
    c, f = np.cos(psi), np.sin(psi)
    leak = opt.extinction

    def mean(v):
        return np.sum(v * np.outer(w, w), axis=(-1, -2)) / np.pi

    S = mean(abs(rs) ** 2) * (c * c + leak * f * f)
    P = mean(abs(rp) ** 2) * (f * f + leak * c * c)
    D = mean(np.real(rs * np.conjugate(rp))) * f * c * (1 - leak)
    return np.stack(
        [(S + P) / 2 * (1 + leak), (S - P) / 2 * (1 - leak), D * (1 - leak)], axis=-1
    )


def polarizer(angles):
    x = 2 * np.deg2rad(angles)
    return np.array([np.ones_like(x), np.cos(x), np.sin(x)])


def signal(gaps, theta, alpha, exp=Experiment(), opt=Fold(), nodes=5):
    # Reference plate has no metal, a semi-infinite dry gap. At the design
    # angles the effect of a metal 30 µm away is below floating precision.
    coef = response([*gaps, 30000], [theta], exp, opt, nodes)[:, 0]
    ref = response([30000], [theta], replace(exp, medium=1.0), opt, nodes)[0, 0]
    pol = polarizer(alpha + opt.analyzer_error)
    return coef[:-1] @ pol, ref @ pol


def tune():
    angles = np.arange(49.0, 78.0, 1)
    evals = np.arange(0.0, 179.9, 1.0)
    options = np.array([-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0])
    analyzers = polarizer(evals)
    test_gaps = np.r_[
        0:5.01:0.5, 25:71:1.0, 75:201:5.0, 210:501:10.0, 600.0, 1000.0, 3000.0, 30000.0
    ]
    index = test_gaps <= 5.0
    out = []
    # Inspect nominal glass, nominal blockers, then read a completely separate
    # batch for holdout. Require >=25% reference and compare equal exposure.
    for f in [Fold(porro=False)] + [Fold(tilt=tilt) for tilt in options]:
        optical = response(test_gaps, angles, opt=f)
        for i, angle in enumerate(angles):
            m = optical[:, i] @ analyzers
            worst = m[index].max(axis=0)
            best = m[~index].min(axis=0)
            delta = best - worst
            ok = m[-1] >= 0.25
            k = np.argmax(np.where(ok, delta, -np.inf))
            if ok[k]:
                out.append(
                    dict(
                        porro=f.porro,
                        theta=angle,
                        tilt=f.tilt,
                        alpha=evals[k],
                        near=worst[k],
                        far=best[k],
                        blank=m[-1, k],
                        gap=delta[k],
                    )
                )
    return out, len(angles) * len(evals) * (1 + len(options))


# Four frozen configurations. Compare two meridional alignments with a
# linear-only channel and the unconstrained dry maximum for reference.
SETUPS = [
    (72.0, 56.0, Fold()),
    (75.0, 52.0, Fold(tilt=-3.0)),
    (76.0, 155.0, Fold(porro=False)),
    (76.0, 53.0, Fold()),
]


def verify_settings(count=384, seed=PSEUDO + 91, wet=1.0):
    rng = np.random.default_rng(seed)
    angles = np.r_[
        0.0:6.0:0.2,
        6.0:25.0:0.5,
        25.0:100.0:0.5,
        100.0:501.0:5.0,
        550.0:1001.0:50.0,
        1200.0,
        2000.0,
        3000.0,
    ]
    rows = []
    for i, e in enumerate(sample(train=False, count=count)):
        u = rng.uniform
        shift = u(-0.5, 0.5)
        stress = u(-5.0, 5.0)
        index = u(1.485, 1.495)
        source = u(-1.0, 1.0)
        analyzer = u(-1.0, 1.0)
        leak = u(0.0, 0.002)
        v = replace(e, medium=wet)
        for j, (theta, alpha, fold) in enumerate(SETUPS):
            opt = replace(
                fold,
                index=index,
                tilt=fold.tilt + shift,
                extinction=leak,
                stress=stress if fold.porro else 0.0,
                source_error=source,
                analyzer_error=analyzer,
            )
            raw, blank = signal(angles, theta, alpha, v, opt, 7)
            ratio = raw / blank
            a, b = angles <= 5.0, angles >= 25.0
            rows.append(
                dict(
                    setting=j,
                    index=i,
                    **asdict(v),
                    **{"fold_" + k: t for k, t in asdict(opt).items()},
                    blank=blank,
                    raw_near=raw[a].max(),
                    raw_far=raw[b].min(),
                    minimum=ratio.min(),
                    maximum=ratio.max(),
                    near=ratio[a].max(),
                    far=ratio[b].min(),
                    mean5=ratio[np.argmin(abs(angles - 5.0))],
                    mean25=ratio[np.argmin(abs(angles - 25.0))],
                )
            )
    return rows


def envelope(rows):
    def run(records):
        if not records:
            return {}
        return dict(
            n=len(records),
            near=max(r["near"] for r in records),
            far=min(r["far"] for r in records),
            low=min(r["minimum"] for r in records),
            high=max(r["maximum"] for r in records),
            nearRaw=max(r["raw_near"] for r in records),
            farRaw=min(r["raw_far"] for r in records),
            blankMin=min(r["blank"] for r in records),
            blankMax=max(r["blank"] for r in records),
        )

    return [run([r for r in rows if r["setting"] == i]) for i in range(len(SETUPS))]


def write(name, rows):
    with (ROOT / "web/public/lab" / ("metal-" + name + ".csv")).open(
        "w", newline=""
    ) as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def produce():
    search, count = tune()
    print("nominal", count, max(search, key=lambda r: r["gap"]), flush=True)
    dry = verify_settings()
    water = verify_settings(count=128, wet=1.333)
    print("domains", envelope(dry), envelope(water)[0], flush=True)
    grid = np.r_[0.0:101.0, 105.0:301.0:5.0, 310.0:1001.0:10.0]
    signals = []
    bare = []
    for wet in (1.0, 1.333):
        e = Experiment(medium=wet)
        for theta in (42.0, 42.5, 43.0, 45.0, 51.0, 60.0, 66.0, 70.0, 72.0, 75.0):
            s, p = [read(grid, theta, pol, e, 9) for pol in ("s", "p")]
            bare.extend(
                dict(medium=wet, angle=theta, nm=gap, s=a, p=b)
                for gap, a, b in zip(grid, s, p)
            )
        for i, (theta, alpha, fold) in enumerate(SETUPS):
            for skew in [0.0, 15.0, 30.0, 45.0] if not i else [0.0]:
                intensity, air = signal(
                    grid, theta, alpha, e, replace(fold, stress=skew), 9
                )
                signals.extend(
                    dict(
                        medium=wet,
                        setting=i,
                        stress=skew,
                        nm=gap,
                        signal=x,
                        blank=air,
                        ratio=x / air,
                    )
                    for gap, x in zip(grid, intensity)
                )
    print("raw", np.array([s["signal"] for s in signals])[:4], flush=True)
    write("porro", signals)
    write("porro-check", dry + water)
    write("porro-search", search)
    write("reflectance", bare)
    # Quadrature sensitivity at the design settings.
    refs = []
    for j, (t, a, f) in enumerate(SETUPS):
        x, b = signal(grid, t, a, Experiment(), f, 9)
        for n in (5, 7, 13, 17):
            y, c = signal(grid, t, a, Experiment(), f, n)
            refs.append(dict(setting=j, n=n, diff=np.max(abs(y / c - x / b))))
    fixed = [
        next(
            r
            for r in search
            if r["theta"] == t and f.tilt == r["tilt"] and f.porro == r["porro"]
        )
        for t, a, f in SETUPS
    ]
    assert [d["alpha"] for d in fixed] == [a for t, a, f in SETUPS]
    output = dict(
        dry=envelope(dry),
        water=envelope(water),
        fixed=fixed,
        total=count,
        cover=refs,
        gaps=grid.tolist(),
        raw=[
            dict(
                w=q,
                angle=t,
                s=lines[:, 0].round(6).tolist(),
                p=lines[:, 1].round(6).tolist(),
            )
            for q, t in sorted(set((r["medium"], r["angle"]) for r in bare))
            for lines in [
                np.array(
                    [
                        [r["s"], r["p"]]
                        for r in bare
                        if r["medium"] == q and r["angle"] == t
                    ]
                )
            ]
        ],
        cases=[
            dict(
                w=q,
                setting=i,
                stress=a,
                curve=np.round(
                    [
                        v["ratio"]
                        for v in signals
                        if v["medium"] == q and v["setting"] == i and v["stress"] == a
                    ],
                    6,
                ).tolist(),
            )
            for q, i, a in sorted(
                set((r["medium"], r["setting"], r["stress"]) for r in signals)
            )
        ],
    )
    (ROOT / "web/app/gallium/porro.json").write_text(
        json.dumps(output, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    produce()
