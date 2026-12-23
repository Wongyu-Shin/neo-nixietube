"""Tolerance sweep for the passive rear buffer.

Compare open air through FEP with a 10 ppm nitrogen fill. Every candidate
is evaluated at neighbouring bore radii, without and with a small bypass.
One flow limit is reported per geometry, per degree per minute.
"""

from itertools import product
import json

from .loupe_breath import Path, trace
from .loupe_seal import SEATS, conduit, AIR, VM, BASE
from .loupe_grid import save
from .transit_run import WEB

RADII = tuple(i / 40 for i in range(11, 30))
SWING = (0.0, 2.5, 5.0)
DIFFUSION = (0.5, 1.0, 2.0, 4.0)
LIMIT = BASE * 0.28 * AIR / VM * 0.05
SCENES = (
    (True, 0.0, 0.0),
    (True, 0.01, 0.2),
    (False, 0.01, 0.2),
)


def row(r, layers, amplitude, diffusion, scene, cells=None, stages=144):
    air, sat, leak = SCENES[scene]
    cells = cells or (32 + 40 * layers)
    route = Path(
        SEATS[1],
        r,
        diffusion=diffusion,
        exposure=air,
        turns=layers,
        cells=cells,
        stages=stages,
        amplitude=amplitude,
        direct=leak,
    )

    def stock(d):
        v = trace(route, d, saturation=sat)
        assert abs(v["error"]) < 1e-5 and v["minimum"] > -1e-6
        return v

    stock30 = stock(30)
    stock365 = stock(365)
    tube, ends = conduit(radius=r, length=route.length)
    # This displacement uses the actual end contributions. The neck
    # itself contracts as the oil expands, so report its two ends.
    v = route.boundary(0.75) - route.boundary(0.25)
    return dict(
        scene=scene,
        air=int(air),
        saturation=sat,
        direct=leak,
        R=r,
        turns=layers,
        L=route.length,
        oil=route.port,
        amp=amplitude,
        D=diffusion,
        cells=cells,
        stages=stages,
        tube=tube,
        ends=ends,
        front=v[3],
        rear=-v[1],
        at30=stock30["stored"],
        at365=stock365["stored"],
        error=max(abs(stock30["error"]), abs(stock365["error"])),
    )


def main():
    rows = []
    for layers in (1, 2, 3):
        for scene in range(len(SCENES)):
            for r, a, d in product(RADII, SWING, DIFFUSION):
                rows.append(row(r, layers, a, d, scene))
            print(layers, scene, len(rows), flush=True)
    save("routes", rows)
    detail = []
    for r, layers, d in product((0.3, 0.45, 0.6), (2, 3), (0.5, 2.0, 4.0)):
        for cells in (96, 160, 224):
            detail.append(row(r, layers, 5.0, d, 0, cells=cells, stages=2 * cells))
        print(r, layers, d, flush=True)
    save("route-mesh", detail)

    def encode(d):
        return [
            float("%.8g" % d[k])
            for k in "scene turns R amp D at30 at365 tube ends front oil".split()
        ]

    inputs = dict(
        limit=LIMIT,
        radii=RADII,
        swing=SWING,
        D=DIFFUSION,
        series=[encode(d) for d in rows],
    )
    (WEB / "loupe-routes.json").write_text(
        json.dumps(inputs, separators=(",", ":"), allow_nan=False) + "\n"
    )


if __name__ == "__main__":
    main()
