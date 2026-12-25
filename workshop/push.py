"""Test access by the tip of a second round tool, including overtravel.
The vertical shaft remains perpendicular to the forming board. Only pins
already placed, not the future ones, can hit its tip.
"""

import json
import csv
import numpy as np
from shapely import LineString, linestrings, points, distance
from . import DATA, PLANS, save
from .wire import standard


def pose(row, k, opening=0, r=0.75, offset=2.1, n=720):
    peg = row["pegs"][k]
    pin, start = np.array(peg["pin"]), np.array(peg["start"])
    old = np.array(row["blank"])
    idx = np.argmin(np.linalg.norm(old - start, axis=1))
    assert np.linalg.norm(old[idx] - start) < 0.00001
    previous = LineString(old[: idx + 1])
    # Model: fraction of the formed angle lost when unloaded.
    final = np.deg2rad(peg["angle"] / (1.0 - opening / 90.0))
    t = np.linspace(0, final, n + 1)[:, None]
    delta = start - pin
    radial = np.cos(t) * delta + np.sin(t) * np.array([-delta[1], delta[0]])
    normal = radial / 1.7
    u = np.sign(final) * np.stack([-normal[:, 1], normal[:, 0]], axis=-1)
    arc = pin + radial
    ahead = arc + normal * (r + 0.2) + u * offset
    length = row["length"] - peg["at"] - np.abs(t) * 1.7
    tail = linestrings(np.stack([arc + u, arc + u * length], axis=1))
    # Lower bound between two adjacent samples, using maximum angular speed.
    pad = abs(final) / (2 * n)
    tool = distance(points(ahead), previous) - 0.2 - r
    wire = distance(tail, previous) - 0.4
    if k:
        pegs = points([q["pin"] for q in row["pegs"][:k]])
        wire = np.minimum(wire, distance(tail[:, None], pegs[None, :]).min(1) - 1.7)
        tool = np.minimum(tool, distance(points(ahead)[:, None], pegs[None, :]).min(1) - 1.5 - r)
    pmin = tool.min() - pad * np.hypot(offset, 1.9 + r) - 0.001
    tmin = wire.min() - pad * max(length.max(), 2.7) - 0.001
    end = length.min() - offset
    return np.array([pmin, tmin, end])


def test():
    modes = ["bank", "wire"]
    data = [json.loads((DATA / f"{k}.json").read_text())["rows"] for k in modes]
    with (PLANS / "tool.csv").open("w", newline="") as fp:
        w = csv.writer(fp)
        w.writerow(
            [
                "fixture",
                "digit",
                "bend",
                "rebound_deg90",
                "tip_diameter_mm",
                "contact_offset_mm",
                "tool_clearance_mm",
                "tail_clearance_mm",
                "length_after_tool_mm",
            ]
        )
        out = {}
        for key, rows in zip(modes, data):
            out[key] = []
            for correction in (0, 2, 4, 6, 8):
                best = []
                for i, row in enumerate(rows):
                    for k in range(len(row["pegs"])):
                        v = pose(row, k, correction)
                        w.writerow([key, i, k + 1, correction, 1.5, 2.1, *v.round(6)])
                        best.append((float(min(v)), i, k + 1, v))
                ordered = sorted(best, key=lambda q: q[0])
                worst = ordered[0]
                fail = [(q[1], q[2]) for q in ordered if q[0] <= 0.0]
                print(key, correction, worst[1:], len(fail))
                out[key].append(
                    dict(
                        correction=correction,
                        tip=min(q[3][0] for q in best),
                        wire=min(q[3][1] for q in best),
                        end=min(q[3][2] for q in best),
                        fail=fail,
                    )
                )
        save("tool", standard(out))


if __name__ == "__main__":
    test()
