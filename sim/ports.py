"""Test whether the first minimum moves to the edge of an interior vent."""

from .squeeze import Circular, model, load, trail, store, DATA
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
import json


@lru_cache
def gas_load(n, key):
    row = next(
        v["row"]
        for v in json.loads((DATA / "analysis.json").read_text())["cases"]
        if v["row"]["key"] == key
    )
    plate = Circular(model(row), n)
    return plate, plate.gravity(load())


def one(task):
    k, n, t, port, version = task
    c, force = gas_load(n, k)
    show = n == 88 and version == "normal" and port in [0, 50, 75, 100, 150]
    opts = {
        "normal": {},
        "slip": dict(slip=0.000066),
        "fast": dict(ramp=0.005),
        "slow": dict(ramp=0.08),
        "side": dict(throttle=10.0),
    }
    result = trail(c, force, port=0.001 * port, limit=t, frames=show, **opts[version])
    y = result.pop("samples")
    frames = result.pop("frames")
    first = next(i for i, s in enumerate(y) if s[1] <= 1.0)
    pitch = y[first]
    row = dict(
        key=k,
        n=n,
        step=t,
        version=version,
        port_um=port,
        **result,
        observed=pitch[0],
        r1=pitch[2],
        middle=pitch[6],
        area2=pitch[7],
        area1_2=pitch[10],
        nanoliters=pitch[8],
        center_pa=pitch[3],
    )
    images = {}
    if show:
        pick = sorted(set([round(i * (len(y) - 1) / 47) for i in range(48)] + [first]))
        images = dict(
            series=[[round(e, 5) for e in y[i]] for i in pick],
            frames=[frames[i] for i in pick],
            first=pick.index(first),
            port=port,
        )
    return row, images


def run():
    cases = [
        (220, n, t, p, "normal")
        for n, t in [(48, 0.06), (88, 0.025), (128, 0.015)]
        for p in [
            0,
            25,
            50,
            55,
            60,
            62.5,
            65,
            67.5,
            70,
            72.5,
            75,
            80,
            85,
            87.5,
            100,
            125,
            150,
            175,
            200,
            250,
        ]
    ]
    cases.extend(
        (220, 80, 0.04, p, v)
        for p in [0, 50, 75, 100, 150]
        for v in ["slip", "fast", "slow", "side"]
    )
    with ProcessPoolExecutor(max_workers=3) as pool:
        items = list(pool.map(one, cases))
    rows = [v for v, _ in items]
    hist = [v for _, v in items if v]
    store("vents", rows)
    for r in rows:
        if r["n"] == 88:
            print(
                *[
                    round(r[k], 4)
                    for k in [
                        "port_um",
                        "um1",
                        "middle",
                        "r1",
                        "area1_2",
                        "area2",
                        "nanoliters",
                        "balance",
                    ]
                ]
            )
    (DATA / "port.json").write_text(
        json.dumps(dict(rows=rows, profiles=hist), separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    run()
