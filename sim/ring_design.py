"""Worst-case static errors and the useful travel of a floating ring reader."""

from __future__ import annotations
from dataclasses import dataclass, replace
from itertools import product
import numpy as np
from scipy.optimize import brentq

from .gallium import ANGLES
from .rings import Mask, Cell, Readout, _collapse
from .feedback_report import csvfile
from .pulse_report import write

ADV, REC = ANGLES["soda"]
PATH = Cell(angle=REC, top_angle=REC, start_angles=(ADV, ADV))
# Reference mask positions for this 0.5 g profile only. A different measured
# footprint does not silently move a physical mask.
RADII = np.round(PATH.state(2.0)["points"][[0, -1], 0], 2)
HEIGHTS = np.round(np.arange(2.3, 3.21, 0.1), 4)


def design(t=0.10, slot=0.04, margin=0.20, width=0.30, level=1.0, k=4.6):
    rings = [
        Mask(inner=round(r - margin - width, 6), outer=round(r - margin, 6), slot=slot)
        for r in RADII
    ]
    return replace(PATH, thickness=t, lower=rings[0], upper=rings[1], level=level, k=k)


def departure(cell=PATH):
    """The two initially fixed footprints can unlock at different heights."""
    if cell.start_angles is None:
        return np.full(2, cell.start)
    start = cell.start
    rad = cell.state(start)["points"][[0, -1], 0]

    def shift(h, i):
        return rad[i] - cell.state(h)["points"][i * -1, 0]

    return np.array(
        [brentq(lambda h: shift(h, i) - 1.0e-6, start, 3.0) for i in range(2)]
    )


@dataclass(frozen=True)
class Budget:
    sheet: float = 6.0  # pC/mm² either sign, uniform on each exposed track
    precharge: float = 30.0  # pC either sign
    q: float = 0.05  # pC per electrode, after subtraction
    f: float = 0.5  # fF per capacitance reading, including parasitics
    gain: float = 0.01  # fractional uncertainty of the areal capacitance


def sheet_matrix(d):
    return np.column_stack([d.observed - np.outer(d.coupling, d.areas), d.coupling])


def wet(d):
    c = np.zeros((6, 2))
    c[:3, 0] = d.full[:3]
    c[3:, 1] = d.full[3:]
    return c


def static_error(d, b=Budget(), separate=False):
    """Componentwise worst-case bound, conditional on this field and footprint.

    Nominal -Q = L [s0,s1,p], where p is net precharge. The compensated
    residual is T (L - [H,0]) x. Bound perturbations of both T and H *before*
    inverting, keeping their shared alpha in the numerator. For nonnegative
    B = |D^-1| DeltaD and rho(B)<1 the componentwise bound on |error| uses
    (I-B)^(-1). This is an enclosure, not a confidence interval.
    """
    T, D = d.T, d.D
    ec = b.f * 0.001
    ref = abs(d.F[0, 3])
    if ref <= ec or abs(np.linalg.det(D)) < 1.0e-12:
        return np.full(2, np.inf)
    U = np.zeros_like(T)
    U[0, 0] = ec * (1 + abs(T[0, 0])) / (ref - ec)
    U[1, 3] = ec * (1 + abs(T[1, 3])) / (ref - ec)
    H = (wet(d) - _collapse(d.F)) / d.kappa
    E = (ec / d.kappa) * np.array([[2, 1]] * 3 + [[1, 2]] * 3)
    J = abs(T) + U
    change = U @ abs(H) + J @ E
    inv = abs(np.linalg.inv(D))
    B = inv @ change
    if np.max(np.abs(np.linalg.eigvals(B))) >= 1.0:
        return np.full(2, np.inf)
    Z = sheet_matrix(d) - np.column_stack([H, np.zeros(6)])
    lo = np.full(2, b.sheet)
    mismatch = abs(T @ Z)
    if separate:
        # Do not reward cancellation between untouched glass and the slots.
        mismatch[:, :2] = (
            abs(T @ (d.observed - d.whole))
            + abs(T @ (d.whole - H))
            + np.outer(abs(T @ d.coupling), d.areas)
        )
    residual = (mismatch + U @ abs(Z)) @ np.r_[lo, b.precharge] + J @ (b.q + E @ lo)
    # A separate relative scale factor on kappa multiplies the recovered densities.
    return (1.0 + b.gain) * np.linalg.solve(np.eye(2) - B, inv @ residual) + b.gain * lo


def nominal(d):
    T, D = d.T, d.D
    if abs(np.linalg.det(D)) < 1.0e-12:
        return np.full((2, 3), np.nan)
    return np.linalg.solve(D, T @ sheet_matrix(d))


def summarize(d, b=Budget()):
    bounds = static_error(d, b)
    transfer = nominal(d)
    real = d.exact.diagonal()
    gap = d.mesh.cell.height
    s = d.mesh.state
    p = d.mesh.cell
    return dict(
        height=gap,
        angle_lo=s["theta"],
        angle_hi=s["top"],
        contact_lo=d.mesh.cur[0],
        contact_hi=d.mesh.cur[1],
        dry_lo=d.areas[0],
        dry_hi=d.areas[1],
        reference_fF=abs(d.F[0, 3]) * 1000,
        alpha_lo=-d.T[0, 0],
        alpha_hi=-d.T[1, 3],
        real_lo=real[0],
        real_hi=real[1],
        estimate_lo=d.D[0, 0],
        estimate_hi=d.D[1, 1],
        response_lo=transfer[0, 0],
        response_hi=transfer[1, 1],
        spill_lo=transfer[0, 1],
        spill_hi=transfer[1, 0],
        offset_lo=transfer[0, 2],
        offset_hi=transfer[1, 2],
        error_lo=bounds[0],
        error_hi=bounds[1],
        max_error=bounds.max(),
        separate_max=static_error(d, b, True).max(),
        zero_max=static_error(d, replace(b, sheet=0.0)).max(),
        identity_mm2=abs(d.identity - d.whole).max(),
        nodes=len(d.W),
        k=p.k,
    )


def scan(job):
    t, slot, margin, width, level, k = job
    c = design(*job)
    key = dict(t=t, slot=slot, margin=margin, width=width, level=level)
    result = []
    for h in HEIGHTS:
        d = Readout(replace(c, height=h))
        result.append(dict(**key, **summarize(d)))
    return result


def sweep(jobs=1, k=4.6):
    from multiprocessing import get_context

    cases = list(
        product(
            [0.05, 0.1, 0.17, 0.5, 1.0],
            [0.02, 0.04, 0.08],
            [0.05, 0.10, 0.15, 0.2, 0.25, 0.30],
            [0.15, 0.30, 0.45],
            [1.5],
            [k],
        )
    )
    with get_context("spawn").Pool(jobs) as pool:
        data = []
        for i, rows in enumerate(pool.imap(scan, cases)):
            data.extend(rows)
            if i % 20 == 0:
                print(i, len(cases), flush=True)
    csvfile("rings-design" if k == 4.6 else "rings-design-67", data)
    return data


MASKS = {
    "fast": (0.05, 0.02, 0.10, 0.45),
    "thin": (0.1, 0.02, 0.20, 0.30),
    "wide": (0.1, 0.08, 0.20, 0.45),
    "cover": (0.17, 0.04, 0.25, 0.30),
    "plate": (1.0, 0.04, 0.2, 0.30),
}
FIRST = dict(fast=2.5, thin=2.7, wide=3.1, cover=3.2, plate=3.0)


def finite(x):
    return float(x) if np.isfinite(x) else None


def screen(data, key="separate_max", limit=0.60):
    """Select earliest position after which *all sampled larger gaps* pass.
    Break ties using the mean of the last four bounds, then input order.
    """
    from collections import defaultdict

    groups = defaultdict(list)
    for row in data:
        key0 = tuple(row[z] for z in ("t", "slot", "margin", "width"))
        groups[key0].append(row)
    scores = []
    for name, rows in groups.items():
        e = np.array([v[key] for v in rows])
        good = np.maximum.accumulate(e[::-1])[::-1] <= limit
        scores.append(
            dict(
                mask=name,
                first=next((r["height"] for r, g in zip(rows, good) if g), None),
                late=finite(np.mean(e[-4:])),
                values=[finite(v) for v in e],
            )
        )
    return scores


def compare():
    import csv
    from .distribution import PUBLIC

    results = []
    for fname in ("rings-design", "rings-design-67"):
        with (PUBLIC / f"metal-{fname}.csv").open() as f:
            table = [{k: float(v) for k, v in r.items()} for r in csv.DictReader(f)]
        assert len(table) == 2700
        positions = screen(table)
        plain = screen(table, "max_error")
        results.append(
            dict(
                k=table[0]["k"],
                by_mask=[dict(p, joined=q["values"]) for p, q in zip(positions, plain)],
            )
        )
    write("rings-sweep", dict(h=HEIGHTS, sets=results))


def solution(d):
    """Data exposed to the browser. No state variable enters the field-free inverse."""
    k = d.mesh.cell
    response = sheet_matrix(d)
    # Store only one side's common-drive response; the cell is insulated laterally.
    coeff = _collapse(d.F)
    lead = np.r_[d.F[0, 3], d.F[1, 3], d.F[4, 0]]
    radius = np.arange(180, 352, 2) / 100
    influence = []
    for i, r in enumerate(d.mesh.r):
        influence.append(np.interp(radius, r, d.field[d.mesh.faces[i], :6] @ d.T[i]))
    return dict(
        h=k.height,
        R=d.mesh.cur,
        dry=d.areas,
        measured=lead,
        common=coeff[[0, 1, 3, 4], 0],
        full=d.full[[0, 1, 3, 4]],
        sheets=-response[[0, 1, 3, 4]],
        D=d.D,
        truth=d.exact,
        field=influence,
        kappa=d.kappa,
        pre=d.coupling[[0, 1, 3, 4]],
        C=d.c,
        error=[finite(v) for v in static_error(d, separate=True)],
        zero=[finite(v) for v in static_error(d, Budget(sheet=0.0))],
    )


def series(job):
    label, h = job
    c = replace(design(*MASKS[label], level=3.0), height=h)
    d = Readout(c)
    measure = solution(d)
    readings = []
    s = d.mesh.state
    meta = dict(
        h=h,
        angles=[s["theta"], s["top"]],
        area=[s["bottom"], s["upper"]],
        profile=s["points"][::10],
    )
    for x, y, p in [
        (-6.0, 3.0, 20.0),
        (-6.0, 0.0, 0.0),
        (-6.0, 6.0, 0.0),
        (0.0, 0.0, 30.0),
        (-0.25, 0.1, -20.0),
    ]:
        q = d.charge((x, y), p)
        vals = nominal(d) @ np.array([x, y, p])
        readings.append(
            dict(
                candidate=label,
                h=h,
                s0=x,
                s1=y,
                pre=p,
                ref0=q[0],
                ring0=q[1],
                ref1=q[3],
                ring1=q[4],
                recovered0=finite(vals[0]) if measure["error"][0] is not None else None,
                recovered1=finite(vals[1]) if measure["error"][1] is not None else None,
                bound0=measure["error"][0],
                bound1=measure["error"][1],
            )
        )
    matrices = [
        dict(
            candidate=label,
            h=h,
            e=i,
            calibration=d.full[i],
            **{f"F_{j}": v for j, v in enumerate(row)},
        )
        for i, row in enumerate(d.F)
    ]
    return measure, meta, readings, matrices


def audit(job):
    name, h, level, flip = job
    c = replace(design(*MASKS[name], level=level), height=h)
    d = Readout(c, flip=flip)
    q = d.charge((-6, 3), 20)
    error = abs(q - d.direct((-6, 3), 20)).max()
    return dict(
        mask=name,
        level=level,
        flip=int(flip),
        direct_pC=error,
        reciprocity_pF=abs(d.F - d.F.T).max(),
        conservation_pC=abs(q.sum() + 20),
        metal=max(abs(d.neutral)),
        **summarize(d),
    )


def stress(job):
    label, h, variation = job
    c = replace(design(*MASKS[label], level=2.5), height=h)
    cfg = dict(
        clean={},
        wet2nm=dict(wet_um=0.002),
        wet20nm=dict(wet_um=0.02),
        wet200nm=dict(wet_um=0.2),
        wet1um=dict(wet_um=1.0),
        far=dict(wall=16.0),
        shifted=dict(start_angles=(134.15, 134.15)),
        heavy=dict(mass=0.55),
        light=dict(mass=0.45),
        early=dict(angle=134.15, top_angle=134.15),
        offsetLo=dict(start_angles=(146.8, 134.15)),
        offsetHi=dict(start_angles=(134.15, 146.8)),
        micro=dict(gravity=0.0),
        glass67=dict(k=6.7),
        largeRef=dict(
            upper=replace(c.upper, ref=1.91), lower=replace(c.lower, ref=1.91)
        ),
    )
    d = Readout(replace(c, **cfg[variation]))
    values = {k: finite(v) for k, v in summarize(d).items()}
    return dict(
        mask=label,
        condition=variation,
        r0=d.mesh.old[0],
        r1=d.mesh.old[1],
        bounded=values["max_error"] is not None,
        **values,
    )


def report(jobs=1):
    from multiprocessing import get_context

    compare()
    frames = np.unique(np.r_[np.round(np.arange(2, 3.201, 0.05), 4), 2.21, 2.22])
    items = []
    examples = []
    matrices = []
    states = []
    with get_context("spawn").Pool(jobs) as pool:
        for i, name in enumerate(MASKS):
            series0 = []
            for data, meta, read, mat in pool.imap(series, [(name, x) for x in frames]):
                series0.append(data)
                if not i:
                    states.append(meta)
                examples.extend(read)
                matrices.extend(mat)
            items.append(dict(label=name, params=MASKS[name], rows=series0))
            print(name, len(frames), flush=True)
        checks = list(
            pool.imap(
                audit,
                [
                    (nm, FIRST[nm], lv, fl)
                    for nm in MASKS
                    for lv in (1.0, 1.5, 2.0, 3.0, 4.0, 5.0)
                    for fl in (False, True)
                ],
            )
        )
        for item in checks:
            assert (
                max(
                    item[k]
                    for k in (
                        "identity_mm2",
                        "direct_pC",
                        "conservation_pC",
                        "reciprocity_pF",
                    )
                )
                < 1.0e-6
            )
        tests = list(
            pool.imap(
                stress,
                [
                    (label, h, variant)
                    for label in ("fast", "thin")
                    for h in (FIRST[label], 3.0)
                    for variant in "clean wet2nm wet20nm wet200nm wet1um far shifted heavy light early offsetLo offsetHi micro glass67 largeRef".split()
                ],
            )
        )
    csvfile("rings-poses", examples)
    csvfile("rings-matrix", matrices)
    csvfile("rings-convergence", checks)
    csvfile("rings-stress", tests)
    from .distribution import PUBLIC

    np.asarray([s["profile"] for s in states], dtype="<f4").tofile(
        PUBLIC.parent / "optics/rings.bin"
    )
    write(
        "rings",
        dict(
            clock=departure(),
            r0=PATH.state(2.0)["points"][[0, -1], 0],
            fields=items,
            shapes=states,
            first=FIRST,
            convergence=checks,
            stress=tests,
        ),
    )


if __name__ == "__main__":
    import sys
    from . import ring_bend, ring_clock

    jobs = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    if jobs < 1:
        raise ValueError("positive job count")
    for permittivity in (4.6, 6.7):
        sweep(jobs, permittivity)
    report(jobs)
    ring_bend.report(jobs)
    ring_clock.report(jobs)
