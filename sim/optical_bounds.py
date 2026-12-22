"""Which area bounds survive two polarisation exposures and spatial averaging?

The weighted areas at <=5 nm and <25 nm are different quantities. Use
min/max projections of a finite dry model cloud at both angles. The
bounds are conditional on that model, shared nonnegative blur and bounded
detector errors. No assumption of a two-point gap distribution is needed.
"""

import json
from dataclasses import replace
import numpy as np

if __package__:
    from .interface import sample, Experiment, ROOT, PSEUDO
    from .porro import signal, Fold, write
else:
    from interface import sample, Experiment, ROOT, PSEUDO
    from porro import signal, Fold, write

LAB = ROOT / "web/app/gallium"


def cloud(count, seed, full=False):
    gaps = np.unique(
        np.r_[
            0:5.001:0.25,
            5:25:0.5,
            25.0:100.0:0.5,
            100.0:301.0:2.0,
            310:1001:10,
            1200.0,
            1600.0,
            2000.0,
            3000.0,
        ]
    )

    def read(e, opt, alpha):
        ab, ref = signal(gaps, 72, alpha, e, opt, nodes=7)
        return np.column_stack([ab / ref, ab.sum(axis=1) / ref.sum()])

    rng = np.random.default_rng(seed)
    trials = [read(Experiment(), Fold(), np.array([56.0, 146.0]))]
    for i, e in enumerate(sample(False, count)):
        # Use different draws for the held-out material and optics rather
        # than pairing them with the same perturbations a second time.
        u = rng.uniform
        if not full:
            e = replace(
                e,
                glass=u(1.51, 1.52),
                oxide=u(1.75, 1.90),
                thickness=u(1, 5),
                plasma=u(0.98, 1.02) * 13.5,
                scattering=u(0.88, 1.12) * 1.05,
                zero=u(-0.2, 0.2),
                wavelength_spread=u(7.0, 13.0),
                angle_spread=u(0.07, 0.20),
            )
        shift = u(-0.5, 0.5)
        phase = u(-5.0, 5.0)
        n = u(1.485, 1.495)
        src = u(-1, 1)
        alpha = u(-1, 1)
        leak = u(0.0, 0.002)
        params = Fold(
            index=n,
            tilt=shift,
            source_error=src,
            analyzer_error=alpha,
            stress=phase,
            extinction=leak,
        )
        trials.append(read(e, params, np.array([56.0, 146.0 + 0.5 * np.sin(i * 1.57)])))
    return gaps, np.array(trials)


def vectors(samples=72):
    u = np.arange(samples) * 2 * np.pi / samples
    k = np.column_stack([np.cos(u), np.sin(u)])
    k[abs(k) < 1e-10] = 0.0
    return k / np.abs(k).sum(axis=1)[:, None]


def envelopes(gaps, points):
    directions = vectors()
    out = []
    for j, (x, y, z) in enumerate(
        [*((x, y, 0.0) for x, y in directions), (0.0, 0.0, 1.0), (0.0, 0.0, -1.0)]
    ):
        proj = points[:, :, 0] * x + points[:, :, 1] * y + points[:, :, 2] * z
        out.append(
            dict(
                k=j,
                x=x,
                y=y,
                z=z,
                low=proj.min(),
                high=proj.max(),
                near=proj[:, gaps <= 5].min(),
                far=proj[:, gaps >= 25].min(),
            )
        )
    return out


def limits(r, s, total, planes, delta=0.02):
    lo, hi = np.zeros_like(r), np.ones_like(r)
    bad = np.zeros_like(r, bool)
    for k in planes:
        a, b, n, f = (k[v] for v in ("low", "high", "near", "far"))
        score = r * k["x"] + s * k["y"] + total * k["z"]
        bad |= (score > b + delta) | (score < a - delta)
        if f - a > 1.0e-8:
            lo = np.maximum(lo, 1.0 - (score - a + delta) / (f - a))
        if n - a > 1.0e-8:
            hi = np.minimum(hi, (score - a + delta) / (n - a))
    return np.where(bad, 0.0, lo), np.where(bad, 1.0, hi), bad


def validate():
    gaps, points = cloud(384, PSEUDO + 91, True)
    planes = envelopes(gaps, points)
    _, other = cloud(191, PSEUDO + 2189)
    cross = envelopes(gaps, other)
    margin = max(
        old[key] - test[key]
        for old, test in zip(planes, cross)
        for key in ("low", "near", "far")
    )
    # Immutable primary validation, then independent outside-envelope test.
    lo, hi, bad = limits(*np.moveaxis(other, -1, 0), planes, 0.02)
    violation = max(lo[:, gaps >= 25].max(), 1 - hi[:, gaps <= 5].min())
    print("independent projection correction", margin, bad.mean(), violation)
    allplanes = envelopes(gaps, np.vstack([points, other]))
    write("polar-bounds", allplanes)
    (LAB / "bounds.json").write_text(
        json.dumps(
            dict(
                planes=allplanes,
                check=margin,
                bad=int(bad.sum()),
                violation=violation,
                n=other.shape[0] - 1,
                size=len(gaps),
            ),
            separators=(",", ":"),
        )
        + "\n"
    )


if __name__ == "__main__":
    validate()
