"""Transfer, loading and energy of axial electrostatic pickups.
The prescribed trail is 1 pC/mm², i.e. 1 microcoulomb/m². The moving
metal receives the opposite charge. All pickup electrodes are held at zero.
"""

import argparse
from dataclasses import asdict, replace
from functools import lru_cache
from importlib.metadata import version
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

from .core_mesh import Sample
from .core_field import Solver, Trail
from .gallium import EPS0
from .core_sign import probes, probe, variants, past_limits

LEADS = ("wire", "left", "right")
SPAN = range(-30, 31)
OPENINGS = (4, 8, *range(12, 58, 2))
KINDS = ("soda", "af")
PROBES = ("empty", "whole", "split", "window")


def coax(p):
    """Mutual capacitances of the two truncated pairs of guarded tails.
    Only continue to the faces of the cell. Additional leads are external.
    """
    if p.sensor != "window":
        return np.zeros(2)
    a, b, d = p.wire, p.inner, p.core_z
    ratio = np.arccosh((a * a + b * b - d * d) / (2 * a * b))
    lengths = 49.5 - p.opening * 0.5 - p.depth + np.array([p.centre, -p.centre])
    return 4 * np.pi * EPS0 * lengths / ratio


def volume_errors(p, s):
    # Compare the faceted half-domain against its ideal circular cross sections.
    cavity = (99 - 2 * p.box) * (18 - 2 * p.box) * (17 - 2 * p.box) / 2
    outer = np.pi * (99 - 2 * p.box)
    bore = 99 * np.pi * 0.25
    solid = 99 * 18 * 17 / 2 - cavity + outer - bore
    gas = cavity - outer - 0.22 / 6.44 * 1000 / 2
    air = bore
    if p.sensor != "empty":
        air -= 99 * np.pi * p.shield**2
        if p.sensor == "split":
            air += np.pi * p.shield**2 * p.opening
        if p.sensor == "window":
            air += np.pi * (
                (p.shield**2 - p.wire**2) * p.opening
                + (p.inner**2 - p.wire**2) * 2 * p.depth
            )
    error = s.vol[1:] / np.array([air, solid, gas]) - 1
    if np.any(abs(error) > [0.05, 0.002, 0.002]):
        raise ArithmeticError(("volumes", error))
    return error.tolist()


def execute(p, pitch=0.125, n=24, profiles=False):
    s = Solver(p)
    t = Trail(s, lead=max(30.0, -p.x), pitch=pitch, n=n)
    r = t.rhs()
    total = r.sum()
    d = s.unit("drop")
    i = s.k @ d
    cap = d @ i
    B = np.array(
        [-i[s.nodes[key]].sum() / cap if key in s.nodes else 0.0 for key in LEADS]
    )
    sol, q, energy = s.replay(r, -total)
    potential = sol[s.nodes["drop"][0]]
    signed = -np.array([q.get(key, 0.0) for key in LEADS])
    wall = signed + total * B
    err = max(abs(sum(q.values()) + total), abs(q["drop"] + total))
    if err > 5e-5 or cap < 0.2 or cap > 2 or np.max(abs(B)) > 1.0:
        raise ArithmeticError((p, err, cap, B))
    # Coefficients of U(sigma,q0) in pJ. The cross term is the potential of
    # the floating body for unit deposition and zero initial charge.
    audit = abs(energy - 0.5 * (r @ sol - potential * total))
    if audit > 1e-4:
        raise ArithmeticError((p, audit))
    out = dict(
        sample=asdict(p),
        volume=volume_errors(p, s),
        nodes=len(s.v),
        elements=s.size,
        cap=cap,
        area=total,
        energy=energy,
        volt=potential,
        width=t.width,
        chargeBalance=err,
        energyBalance=audit,
        body=B.tolist(),
        surface=wall.tolist(),
        signal=signed.tolist(),
    )
    if p.sensor == "window" and abs(p.x) >= 28:
        # Region with possible wall charge. Do not assume that a discrete
        # maximum principle holds for a general tetrahedral mesh.
        if p.x > 0:
            w, _ = s.weight("wire")
            out["arrival"] = past_limits(s, w, p.x)
    if profiles:
        adjoint = 0.0
        empty = 0.0
        bykey = {}
        projected = {}
        for j, key in enumerate(LEADS):
            if key not in s.nodes:
                continue
            w, a = s.weight(key)
            adjoint = max(
                adjoint, abs(a - B[j]), abs(w @ r - wall[j]), abs(s.balance(w)["drop"])
            )
            empty = max(empty, max(0.0, float(-w.min()), float(w.max() - 1)))
            bykey[key] = w
            if profiles == "probe":
                # Probe poses only require the
                # piecewise-linear extremum on the past part of the rails.
                continue
            if p.x > -30:
                val = t.values(w)
                projected[key] = (
                    (val @ (t.da / t.da.sum()))
                    .reshape(-1, round(1 / pitch))
                    .mean(axis=1)
                    .tolist()
                )
            else:
                projected[key] = []
        if adjoint > 5.0e-5 or empty > 0.025:
            raise ArithmeticError((p, adjoint, empty))
        if profiles == "probe":
            out["probe"] = probe(s, bykey)
        out.update(reciprocity=adjoint, overshoot=empty, bands=projected)
        if "wire" in bykey:
            w = bykey["wire"]
            out["input"] = s.balance(w)["wire"] + sum(coax(p))
    out["residual"] = max(s.errors)
    return out


def carrier(kind, sensor, x, **kw):
    return replace(
        Sample(
            kind=kind,
            sensor=sensor,
            x=float(x),
            opening=1.0 if sensor == "split" else 20.0,
        ),
        **kw,
    )


def movement():
    for kind in KINDS:
        for sensor in PROBES:
            for x in SPAN:
                yield carrier(kind, sensor, x), True


def refined():
    for kind in KINDS:
        for x in SPAN:
            yield carrier(kind, "window", x, h=0.17, ratio=1.6), True


def windows():
    for w in OPENINGS:
        for x in (-30.0, 30.0, -28.0, 28.0, -32.0, 32.0):
            yield Sample(x=x, opening=float(w)), False


def resolution():
    for kind in KINDS:
        for x in (30.0, 0.0, 10.0, -10.0):
            for kw in (
                dict(h=0.3),
                {},
                dict(h=0.17, ratio=1.6),
                dict(h=0.12, ratio=1.55),
                dict(h=0.19, ratio=1.5),
                dict(depth=0.6),
                dict(depth=2.0),
            ):
                yield Sample(kind=kind, x=x, **kw), True


def corner():
    # End placement is independent of sleeve position. Start and arrival
    # weights are needed separately even if the drawing is symmetric.
    for kind in KINDS:
        for x in (-30.0, 30.0, -28.0, 28.0):
            for kw in (
                dict(moving=False),
                dict(wall=4.6),
                dict(wall=9.0),
                dict(core_z=-0.08),
                dict(core_z=0.08),
                dict(eccentric=0.07),
                dict(eccentric=-0.07),
                dict(centre=-0.5),
                dict(centre=0.5),
                dict(opening=19.0),
                dict(opening=21.0),
                dict(box=1.15),
                dict(box=1.35),
            ):
                yield Sample(kind=kind, x=x, **kw), False


def combined():
    for kind in KINDS:
        for group, p in variants(kind):
            if group == "stack":
                for x in (-28.0, 28.0, -30.0, 30.0):
                    yield replace(p, x=x, ratio=1.9), False


STAGES = dict(
    combined=combined,
    probes=probes,
    movement=movement,
    refined=refined,
    windows=windows,
    resolution=resolution,
    corner=corner,
)


@lru_cache(maxsize=1)
def revision():
    here = Path(__file__).parent
    h = hashlib.sha256()
    for name in (
        "core_runs",
        "core_mesh",
        "core_field",
        "core_sign",
        "rail_cap",
        "rail_law",
        "rail_shape",
        "gallium",
    ):
        h.update((here / (name + ".py")).read_bytes())
    for package in ("tetgen", "numpy", "scipy", "pyamg", "matplotlib"):
        h.update(version(package).encode())
    return h.hexdigest()


def cache(work, p, profiles):
    key = json.dumps((asdict(p), profiles, revision()), sort_keys=True)
    return work / (hashlib.sha256(key.encode()).hexdigest()[:24] + ".json")


def read(work, p, profiles):
    obj = json.loads(cache(work, p, profiles).read_text())
    if (
        obj["sample"] != asdict(p)
        or ("bands" in obj) != bool(profiles)
        or ("probe" in obj) != (profiles == "probe")
    ):
        raise ValueError("wrong case")
    return obj


def run_case(job):
    work, p, profiles = job
    path = cache(work, p, profiles)
    if path.exists():
        read(work, p, profiles)
        return
    # Bound the cost of native tetrahedralisation. Keep other cases if one
    # configuration fails. The caller must resolve every missing input.
    subprocess.run(
        [
            sys.executable,
            "-m",
            "sim.core_runs",
            str(work),
            "--case",
            json.dumps([asdict(p), profiles]),
        ],
        check=True,
        timeout=160,
    )


def sweep(work, steps, jobs):
    work.mkdir(exist_ok=True, parents=True)
    cases = list(dict.fromkeys((work, *c) for k in steps for c in STAGES[k]()))
    errors = []
    with ThreadPoolExecutor(max_workers=jobs) as ex:
        tasks = [ex.submit(run_case, job) for job in cases]
        for n, (job, t) in enumerate(zip(cases, tasks), 1):
            try:
                t.result()
            except (subprocess.SubprocessError, ValueError) as e:
                errors.append(job[1])
                print("failed", job[1], e, flush=True)
            if n % 10 == 0 or n == len(tasks):
                print(n, len(tasks), "errors", len(errors), flush=True)
    if errors:
        raise RuntimeError(errors)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dir", type=Path)
    parser.add_argument("stages", nargs="*")
    parser.add_argument("--jobs", type=int, default=1)
    parser.add_argument("--case", help=argparse.SUPPRESS)
    opts = parser.parse_args()
    if opts.case:
        values, profiles = json.loads(opts.case)
        p = Sample(**values)
        obj = execute(p, profiles=profiles)
        dest = cache(opts.dir, p, profiles)
        temp = dest.with_suffix(".tmp")
        temp.write_text(json.dumps(obj, separators=(",", ":"), allow_nan=False))
        temp.replace(dest)
    else:
        sweep(opts.dir, opts.stages or STAGES, opts.jobs)
