"""Can a patterned *sheet resistance* rescue local field despite lost area?

Same neutral 3-D/contact-front model as sliding.py. The pattern is a region
with an assumed surface sheet resistance times that of bare glass, posing
no geometric obstacle, unchanged permittivity, wettability and bulk leakage.
A severe control deliberately suppresses all new charge on the pattern.
"""

from dataclasses import dataclass, asdict
from pathlib import Path
import argparse
import csv
import json
import numpy as np
from scipy.sparse import coo_matrix

if __package__:
    from .sliding import Grid, Pose, screening, ROOT
else:
    from sliding import Grid, Pose, screening, ROOT

TIMES = np.array([0.0, 20.0, 50.0, 100.0, 200.0, 500.0, 2000.0])


@dataclass(frozen=True)
class Design:
    pitch: float = 0.0
    width: float = 0.0
    contrast: float = 1.0
    phase: float = 0.0
    along: bool = False
    length: float = 0.5
    yield_fraction: float = 0.0

    def cover(self, x, w):
        if self.pitch <= 0:
            return np.zeros_like(x, float)
        # Exact interval integral for a periodic band centred at phase*pitch.
        pitch = self.pitch

        def primitive(t):
            a = t - self.phase * pitch + self.width / 2
            return np.floor(a / pitch) * self.width + np.minimum(
                np.remainder(a, pitch), self.width
            )

        return np.clip((primitive(x + w / 2) - primitive(x - w / 2)) / w, 0, 1)

    def medium(self, g):
        x = g.xy[:, int(self.along)]
        fresh = 1 - self.cover(x, g.step) * (1 - self.yield_fraction)
        a, b = g.edges.T
        # Ohmic links across a stripe are in series. Within-row paths across
        # one cell width are in parallel, avoiding an arbitrary phase snap.
        mixed = self.cover((x[a] + x[b]) / 2, g.step)
        factor = np.where(
            abs(x[a] - x[b]) > g.step / 2,
            1 + (self.contrast - 1) * mixed,
            1 / (1 - mixed + mixed / self.contrast),
        )
        return fresh, factor


class PatternedPose(Pose):
    def conductance(self, contact):
        factor, length = contact
        ids = np.full(self.grid.size, -1, int)
        ids[self.free] = np.arange(len(self.free))
        a, b = ids[self.grid.edges.T]
        connected = (a >= 0) & (b >= 0)
        rim = (a >= 0) ^ (b >= 0)
        w = 1 / factor[connected]
        s = 1 / (factor[rim] + length / self.grid.step)
        e = np.maximum(a[rim], b[rim])
        r, c = a[connected], b[connected]
        n = len(self.free)
        return coo_matrix(
            (np.r_[w, w, -w, -w, s], (np.r_[r, c, r, c, e], np.r_[r, c, c, r, e])),
            shape=(n, n),
        ).tocsr()


def study(g, designs, times=TIMES, gas=False, save_maps=False):
    fields = np.zeros((len(designs), g.size, len(times)))
    cover = np.zeros(g.size, bool)
    initial = np.zeros(len(designs))
    previous = g.footprint(-g.duration_mm)
    bands = [d.medium(g) for d in designs]
    loss = np.zeros((len(designs), len(times)))
    for n in range(1, g.steps + 1):
        scene = PatternedPose(g, g.step * (n - g.steps))
        fresh = previous & ~scene.wet
        cover |= fresh
        previous = scene.wet
        dt = times / g.steps * (0.5 if n == g.steps else 1.0)
        fields[:, scene.wet] = 0.0
        for i, (d, (source, factor)) in enumerate(zip(designs, bands)):
            fields[i, fresh] -= (source[fresh] * g.step**2)[:, None]
            initial[i] += 2 * source[fresh].sum() * g.step**2
            q = fields[i, scene.free]
            modes = scene.modes((factor, d.length))
            end = scene.evolve(q, dt, modes)
            change = np.sum((scene.C.T @ q) ** 2, axis=0) - np.sum(
                (scene.C.T @ end) ** 2, axis=0
            )
            assert change.min() > -1.0e-7
            loss[i] += change
            fields[i, scene.free] = end
        print("step", n, g.steps, len(designs), flush=True)
    region = np.zeros_like(g.sites)
    region[g.indices] = cover
    area = float(cover.sum() * 2 * g.step**2)
    rows = []
    maps = []
    for i, d in enumerate(designs):
        sol = fields[i, scene.free]
        assert abs(-2 * sol[:, 0].sum() - initial[i]) < 1e-7
        V = scene.H @ sol
        for j, t in enumerate(times):
            q = sol[:, j]
            volts = V[:, j]
            record = dict(
                id=i,
                dx=g.step,
                **asdict(d),
                scaled_ms=t,
                area=area,
                active=initial[i] / area,
                net=-2 * q.sum() / area,
                wake=-2 * fields[i, cover, j].sum() / area,
                peakV=-volts.min(),
                energy_pJ=q @ volts,
                loss=loss[i, j],
                required=None,
                accepted=None,
            )
            if gas and t in (0.0, 20.0, 100.0, 200.0, 500.0):
                result = screening(
                    scene.solve_gas(q, region), nx=21, ny=13, pressures=(40.0,)
                )
                if result["rows"]:
                    record.update(
                        required=result["rows"][0]["threshold"],
                        accepted=result["rows"][0]["accepted"],
                    )
            rows.append(record)
            if save_maps and t in (0.0, 20.0, 200.0, 500.0):
                xi, yi = g.indices

                def picture(vals):
                    img = np.zeros_like(region, dtype=float)
                    img[xi[scene.free], yi[scene.free]] = vals
                    return np.round(
                        img[xi.min() : xi.max() + 1, yi.min() : yi.max() + 1].T, 4
                    ).tolist()

                maps.append(
                    dict(
                        id=i,
                        time=t,
                        density=picture(-q / g.step**2),
                        volts=picture(-volts),
                    )
                )
    return dict(rows=rows, maps=maps)


def coarse():
    # Fixed sheet charge transfer at the uncovered cells. Before seeing
    # the fine-mesh results rank by minimum energy at 100/200/500 ms
    # across four phases. Keep controls with no change in resistance.
    return [Design()] + [
        Design(p, w, m, s, o)
        for o in (False, True)
        for p in (0.8, 1.2, 1.6, 2.0, 2.4, 3.2, 4.0)
        for w in (0.2, 0.4)
        for m in (1.0, 10.0, 100.0)
        for s in ((0.0, 0.5) if o else (0.0, 0.25, 0.5, 0.75))
    ]


def write(path, rows):
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def rank(rows):
    ref = {r["scaled_ms"]: r["energy_pJ"] for r in rows if not r["id"]}
    groups = {}
    for r in rows:
        if r["id"] and r["scaled_ms"] in (100.0, 200.0, 500.0):
            key = tuple(r[k] for k in ("pitch", "width", "contrast", "along"))
            groups.setdefault(key, []).append(r["energy_pJ"] / ref[r["scaled_ms"]])
    best = sorted(((float(min(v)), k) for k, v in groups.items()), reverse=True)
    return best


def validate(folder, dx):
    # Compare both aligned and interleaved starts. Test a tenfold contrast,
    # a non-resistant dummy band and a 90° rotation. Change contact length
    # once without ever using these tests to pick stripe pitch.
    path = folder / "search.json"
    score, (pitch, width, contrast, along) = rank(json.loads(path.read_text())["rows"])[
        0
    ]
    assert not along
    shortlist = [Design()] + [
        Design(pitch, width, contrast, phase / 8) for phase in range(8)
    ]
    shortlist.extend(
        [
            Design(pitch, width, 1.0),
            Design(pitch, width, 10.0),
            Design(pitch, width, contrast, 0.0, True),
            Design(pitch, width, contrast, 0.0, False, 0.5, 1.0),
        ]
    )
    for resistance in (0.05, 5.0):
        shortlist.extend(
            [
                Design(length=resistance),
                Design(pitch, width, contrast, 0.0, False, resistance),
            ]
        )
    dest = folder / f"validation-{dx}.json"
    if not dest.exists():
        data = study(Grid(step=dx), shortlist, gas=True, save_maps=dx == 0.25)
        dest.write_text(json.dumps(data, separators=(",", ":")))
    return json.loads(dest.read_text())


def publish(folder):
    rows = json.loads((folder / "search.json").read_text())["rows"]
    values = rank(rows)
    a, b = validate(folder, 0.25), validate(folder, 0.2)
    all_rows = a["rows"] + b["rows"]
    write(ROOT / "web/public/lab/metal-bands-check.csv", all_rows)
    for label, r in (("regular", a), ("fine", b)):
        ref = {v["scaled_ms"]: v for v in r["rows"] if v["id"] == 0}
        for t in TIMES:
            group = [v for v in r["rows"] if 1 <= v["id"] <= 8 and v["scaled_ms"] == t]
            ratio = [v["energy_pJ"] / ref[t]["energy_pJ"] for v in group]
            print(
                label,
                t,
                "energy",
                min(ratio),
                max(ratio),
                "threshold",
                ref[t]["required"],
                [v["required"] for v in group],
            )
    summary = dict(
        count=len(coarse()),
        rank=values,
        regular=a["rows"],
        fine=b["rows"],
        maps=[v for v in a["maps"] if v["id"] in (0, 1, 2, 9, 10, 11, 12)],
    )
    (ROOT / "web/app/gallium/bands.json").write_text(
        json.dumps(summary, separators=(",", ":")) + "\n"
    )


def main(folder):
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "search.json"
    if not path.exists():
        result = study(Grid(step=0.4), coarse())
        path.write_text(json.dumps(result, separators=(",", ":")))
    rows = json.loads(path.read_text())["rows"]
    write(ROOT / "web/public/lab/metal-bands.csv", rows)
    result = rank(rows)
    print("screened", len(coarse()), "best", result[:8], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--check", type=float, choices=[0.25, 0.2])
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    if args.check:
        validate(args.directory, args.check)
    elif args.publish:
        publish(args.directory)
    else:
        main(args.directory)
