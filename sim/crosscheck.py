"""Resolve the 200 µm stripes and compare equivalent homogeneous films.

Independent time propagator for the same moving electrostatic boundary.
Only the sheet current is altered. Uniform changes do not modify the
dimensional contact resistance, source, wetting or capacitance here.
"""

from dataclasses import dataclass, asdict
from pathlib import Path
from time import perf_counter
import argparse
import json
import numpy as np
from scipy.special import ive

if __package__:
    from .sliding import Grid, ROOT, screening, EPS0
    from .striped import Design, PatternedPose, write
else:
    from sliding import Grid, ROOT, screening, EPS0
    from striped import Design, PatternedPose, write

TIMES = np.asarray([0.0, 20.0, 100.0, 200.0, 500.0])


@dataclass(frozen=True)
class Trial:
    label: str
    design: Design = Design()
    uniform: float = 1.0


def plans():
    cases = [Trial("bare")]
    cases.extend(Trial(f"band-{i}", Design(1.6, 0.2, 100, i / 8)) for i in range(8))
    cases.extend(
        [
            Trial("sham", Design(1.6, 0.2, 1)),
            Trial("weak", Design(1.6, 0.2, 10)),
            Trial("parallel", Design(1.6, 0.2, 100, 0.0, True)),
            Trial("active", Design(1.6, 0.2, 100, 0.0, False, 0.5, 1.0)),
            Trial("low-rim", Design(length=0.05)),
            Trial("low-band", Design(1.6, 0.2, 100, 0.0, False, 0.05)),
            Trial("high-rim", Design(length=5.0)),
            Trial("high-band", Design(1.6, 0.2, 100, 0.0, False, 5.0)),
        ]
    )
    for factor in (1.125, 1.25, 1.5, 2.0, 4.0, 13.375):
        cases.append(Trial(f"film-{factor:g}", uniform=factor))
    return cases


def rate_bound(m):
    # q^T H L H q <= q^T H q / c for L <= full nearest-neighbour
    # conductance (all edge weights <= 1). Each dry-dry or dry-wet
    # squared voltage drop already has coefficient c in the full
    # three-dimensional Poisson energy. The other terms are positive.
    d = m.wall
    eps = m.stack.film_eps if m.stack.film > 0 else m.stack.eps
    c = EPS0 * (m.z[d + 1] - m.z[d] + eps * (m.z[d] - m.z[d - 1])) / 2
    return 0.001 / c


def coefficients(top, time, tol=1.0e-13):
    # For x in [-1,1], exp(-z+zx) uses scaled Bessel coefficients.
    # Positive tail equals the scalar error at x=1, where T_n(1)=1.
    z = top * time / 2
    c = [ive(0, z)]
    for k in range(1, 1025):
        c.append(2 * ive(k, z))
        if np.max(1.0 - np.sum(c, axis=0)) < tol:
            return np.array(c)
    raise ValueError("Time step too long")


def advance(H, links, top, q, dt):
    n, trials, nt = q.shape
    coef = coefficients(top, dt)[:, None, None, :]

    def step(x):
        v = (H @ x.reshape((n, -1))).reshape(x.shape)
        for i, lap in enumerate(links):
            v[:, i] = lap @ v[:, i]
        return x - (0.002 / top) * v

    a = q
    b = step(a)
    out = coef[0] * a + coef[1] * b
    for c in coef[2:]:
        a, b = b, 2 * step(b) - a
        out += c * b
    return out


def run(g, cases, times=TIMES, gas=True):
    start = perf_counter()
    k = len(cases)
    weight = []
    fresh = []
    for p in cases:
        source, factor = p.design.medium(g)
        assert p.uniform >= 1.0 and np.min(factor) >= 1.0 and p.design.length >= 0.0
        fresh.append(source)
        weight.append((factor * p.uniform, p.design.length))
    source = np.array(fresh).T * g.step**2
    covered = np.zeros(g.size, bool)
    fields = np.zeros((g.size, k, len(times)))
    initial = np.zeros(k)
    top = rate_bound(g.model)
    prev = g.footprint(-g.duration_mm)
    for n in range(1, g.steps + 1):
        scene = PatternedPose(g, g.step * (n - g.steps), factor=False)
        links = [scene.conductance(p) for p in weight]
        deposit = prev & ~scene.wet
        prev = scene.wet
        assert not np.any(covered & deposit)
        covered |= deposit
        fields[prev] = 0.0
        fields[deposit] -= source[deposit, :, None]
        initial += 2 * source[deposit].sum(axis=0)
        dt = times / g.steps * (0.5 if n == g.steps else 1.0)
        q = fields[scene.free]
        end = advance(scene.H, links, top, q, dt)

        def energy(t):
            return np.sum(
                t * (scene.H @ t.reshape((len(t), -1))).reshape(t.shape), axis=0
            )

        assert np.max(energy(end) - energy(q)) < 1.0e-6
        fields[scene.free] = end
        print(g.step, n, g.steps, round(perf_counter() - start, 1), flush=True)
        if n != g.steps:
            del scene
    region = np.zeros_like(g.sites)
    region[g.indices] = covered
    area = 2 * covered.sum() * g.step**2
    result = []
    for i, p in enumerate(cases):
        sol = fields[scene.free, i]
        V = scene.H @ sol
        assert abs(-2 * sol[:, 0].sum() - initial[i]) < 1e-8
        for j, t in enumerate(times):
            q = sol[:, j]
            r = dict(
                id=i,
                label=p.label,
                dx=g.step,
                uniform=p.uniform,
                **asdict(p.design),
                scaled_ms=t,
                area=area,
                active=initial[i] / area,
                net=-2 * q.sum() / area,
                wake=-2 * fields[covered, i, j].sum() / area,
                peakV=-V[:, j].min(),
                energy_pJ=q @ V[:, j],
                required=None,
                accepted=None,
            )
            if gas and t in (100.0, 200.0, 500.0):
                calc = scene.solve_gas(q, region)
                res = screening(calc, nx=21, ny=13, pressures=(40.0,))
                if res["rows"]:
                    r.update(
                        required=res["rows"][0]["threshold"],
                        accepted=res["rows"][0]["accepted"],
                    )
            result.append(r)
        print(p.label, round(perf_counter() - start, 1), flush=True)
    return result


def publish(path):
    table = []
    for h in (0.2, 0.125, 0.1):
        table += json.loads((path / f"extra-{h}.json").read_text())
    checked = json.loads((path / "validation-0.2.json").read_text())["rows"]
    reference = {(r["id"], r["scaled_ms"]): r for r in checked}
    errors = {}
    for r in table:
        if r["dx"] == 0.2 and r["id"] < 17:
            old = reference[r["id"], r["scaled_ms"]]
            for key in ("peakV", "energy_pJ", "net", "wake", "required"):
                if r[key] is not None:
                    errors[key] = max(errors.get(key, 0.0), abs(r[key] - old[key]))
    print(errors)
    assert max(errors.values()) < 1.0e-6
    write(ROOT / "web/public/lab/metal-crosscheck.csv", table)
    (ROOT / "web/app/gallium/crosscheck.json").write_text(
        json.dumps(
            dict(
                errors=errors,
                rows=[
                    {
                        k: r[k]
                        for k in (
                            "id",
                            "label",
                            "dx",
                            "scaled_ms",
                            "area",
                            "net",
                            "energy_pJ",
                            "required",
                            "phase",
                        )
                    }
                    for r in table
                ],
            ),
            separators=(",", ":"),
        )
        + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--step", type=float, choices=[0.2, 0.125, 0.1])
    args = parser.parse_args()
    if args.step:
        args.directory.mkdir(exist_ok=True, parents=True)
        data = run(Grid(step=args.step), plans())
        (args.directory / f"extra-{args.step}.json").write_text(
            json.dumps(data, separators=(",", ":"))
        )
    else:
        publish(args.directory)
