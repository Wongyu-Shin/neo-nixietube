"""Calculate external pad charge during the same dynamic discharge two ways.

Grounded pads partition the *existing* zero-potential outer boundary. There
is no change of conductor placement or dielectric in this comparison. The
upper wall in the one-face trial directly bounds the gas, so only the four
lower pads are evaluated there. No current flows through either glass sheet.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import json
from pathlib import Path
import numpy as np
from scipy.linalg import cho_solve
from .gallium import EPS0
from .contact3d import solve_box
from .pulse import Trial, Faces, run


def plates(b):
    m = b.m
    for face, node, interval in [(0, 1, 0), (1, -2, -1)] if b.double else [(0, 1, 0)]:
        coef = m.step**2 * m.interval_epsilon[interval] / np.diff(m.z)[interval]
        for x in (-9, -3, 3, 9):
            pad = (abs(m.x[:, None] - x) < 3.0 - 1e-8) & (
                abs(m.y[None, :]) < 5.0 - 1e-8
            )
            assert np.isclose(m.step**2 * pad.sum(), 60.0)
            yield node, pad * coef


def weight(box, pad):
    """Solve at +1 V on the selected pad, zero on all other fixed walls.
    The metal droplet floats with zero net physical charge in this problem.
    """
    k, a = pad
    m = box.m
    source = box.ground.copy()
    source[k] += a
    phi = solve_box(m, source)
    i, j, z = box.nodes
    correction = box.ground.copy()
    induced = cho_solve(box.factor, -phi[z, i, j])
    vm = -induced.sum() / box.unit.sum()
    correction[z, i, j] = induced + box.unit * vm
    assert abs(correction.sum()) < 1e-9
    phi += solve_box(m, correction)
    assert abs(phi[z, i, j] - vm).max() < 1.0e-8
    return vm, np.ascontiguousarray(phi[box.volume_slice].transpose(0, 2, 1))


class Observer:
    def __init__(self):
        self.geometry = None
        self.output = []
        self.next = 0.0

    def flux(self, b, volume):
        if self.geometry is None:
            self.geometry = list(plates(b))
        self.charge = np.array(
            [-EPS0 * np.einsum("ij,ij->", a, volume[k]) for k, a in self.geometry]
        )

    def start(self, b, wall, q):
        self.box = b
        result = [weight(b, p) for p in self.geometry]
        self.vm = np.array([k for k, _ in result])
        self.phi = np.stack([v for _, v in result])
        self.sheets = self.phi[:, [0, -1]] if b.double else self.phi[:, 0]
        self.direct = self.charge.copy()
        self.tick(0.0, wall, q, np.zeros(b.size), np.zeros(48))

    def tick(self, clock, wall, liquid, gas, a):
        if clock + 1.0e-7 < self.next and a[33] + a[34] > 0:
            return
        self.next += 1000.0
        part = -np.einsum(
            "ij,j->i", self.sheets.reshape(len(self.vm), -1), wall.ravel()
        )
        airborne = -np.einsum("ijkl,jkl->i", self.phi, gas)
        conductor = -self.vm * liquid
        err = abs(self.charge - part - airborne - conductor)
        assert err.max() < 1.0e-7, (clock, err)
        self.output.append(
            (clock, self.charge.copy(), part, airborne, conductor, float(err.max()))
        )

    def archive(self):
        return {
            k: np.array(z)
            for k, z in zip(
                ("time", "signal", "surface", "gas", "liquid", "error"),
                zip(*self.output),
            )
        }


CASES = [
    "pair-pair-0",
    "pair-thin14-0",
    "pair-pair-1",
    "pulse-one0",
    "pulse-one1",
    "pair-pair-2",
]


def record(folder, key):
    path = folder / f"induction-{key}.npz"
    if path.exists():
        return
    prior = np.load(folder / f"{key}.npz")
    t = (Faces if key.startswith("pair") else Trial)(**json.loads(str(prior["config"])))
    assert t.record and t.feedback == "full" and t.weight == 1
    sensor = Observer()
    print("replay", key, flush=True)
    stats = run(folder, t, verbose=1000, observer=sensor)
    assert np.allclose(stats, prior["stats"], rtol=1e-10, atol=1e-9)
    data = sensor.archive()
    frames = prior["frames"]
    assert np.allclose(data["time"], frames[:, 1])
    ix = frames[:, 0].astype(int)
    light = np.cumsum(np.r_[0, stats[:, 20]])[ix]
    born = np.cumsum(np.r_[0, stats[:, 18]])[ix]
    print(
        "matched",
        key,
        len(light),
        round(light[-1]),
        np.round(data["signal"][0], 3),
        np.round(data["signal"][-1] - data["signal"][0], 5),
        np.max(data["error"]),
        flush=True,
    )
    np.savez_compressed(
        path,
        **data,
        light=light,
        born=born,
        vm=sensor.vm,
        traces=prior["frame_wall"].sum(axis=(-1, -2), dtype=float),
        metal=np.r_[
            t.q * (1 - t.ratio if isinstance(t, Faces) else 1.0), stats[ix[1:] - 1, 3]
        ],
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    p.add_argument("cases", nargs="*")
    p.add_argument("--jobs", type=int, default=2)
    a = p.parse_args()
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        list(pool.map(partial(record, a.folder), a.cases or CASES))
