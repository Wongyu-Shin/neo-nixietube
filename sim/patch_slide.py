"""Deposit a finite square while translating and letting its charge escape.

A thin resistive sheet carries the surface charge, with no conductive return
at its outer boundary. The drop has a finite interfacial resistance at its rim.
Total system charge is zero. Deposits on the continuation are a separate
linear solution. They can therefore be added or subtracted after integration.
"""

import argparse
import json
from pathlib import Path

import numpy as np

from .crosscheck import advance, rate_bound
from .patch import key
from .shutter import save_field
from .sliding import Grid, Pose

TIMES = np.array([0.0, 0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0, 25.0, 50.0])
CONTACTS = (0.0, 0.5, np.inf)
SELECTED = (0.0, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0)
FRACTIONS = (0.0, 0.05, 0.10, 0.15, 0.2, 0.25, 0.30, 0.5, 1.0)
SCALE = 100.0 / 16


def dyn(t):
    return "moving" + str(round(t * 1000))


def spread(t, f, whole):
    return f"spread{int(t * 1000)}_{int(f * 100)}_{int(whole)}"


def trial(folder, label="moving", save=True):
    step, start, extent, border = {
        "moving": (0.2, -5.6, 14, 6),
        "expanded": (0.2, -5.6, 18, 8),
        "refined": (0.125, -5.5, 14, 6),
    }[label]
    times = TIMES if label == "moving" else TIMES[[0, 2, 4, 6, 8, 10]]
    contacts = CONTACTS if label == "moving" else (0.5,)
    g = Grid(
        step=step,
        duration_mm=4 - start,
        length=4 + border,
        right=2 + border,
        width=border,
        radius=extent,
    )
    x, y = g.xy.T
    square = (x < -2.6) & (x > -6.6) & (y > -2.0)
    runway = (x >= -2.6) & (y > -2.0)
    area = square.sum() * step**2 * 2
    assert abs(area - 16) < 1.0e-7
    mask = np.zeros_like(g.sites)
    mask[g.indices] = square
    top = rate_bound(g.model)
    # Two independent sources for each contact and each sheet resistance.
    q = np.zeros((g.size, len(contacts), 2 * len(times)))
    previous = g.footprint(start)
    swept = np.zeros(g.size, bool)
    pos = []
    for n in range(1, g.steps + 1):
        centre = round(start + n * step, 6)
        scene = Pose(g, centre, factor=False)
        fresh = previous & ~scene.wet
        assert not (swept & fresh).any()
        swept |= fresh
        q[scene.wet] = 0.0
        q[fresh & square, :, ::2] -= step**2
        q[fresh & runway, :, 1::2] -= step**2
        previous = scene.wet
        free = scene.free
        links = [scene.conductance(c) for c in contacts]
        dt = np.repeat(times, 2) * step
        if centre not in [0, 1, 2, 3, 4]:
            q[free] = advance(scene.H, links, top, q[free], dt)
            continue
        # Uncovering occurs half a step before the reported pose.
        z = advance(scene.H, links, top, q[free], dt * 0.5)
        assert np.all(swept[square]) and not scene.wet[square].any()
        continuation = 2 * step**2 * (swept & runway).sum()
        assert abs((-2 * z[:, :, 0].sum(0) - area)).max() < 1.0e-7
        assert abs((-2 * z[:, :, 1].sum(0) - continuation)).max() < 1.0e-7
        potential = (scene.H @ z.reshape(len(free), -1)).reshape(z.shape)
        for i, contact in enumerate(contacts):
            for j, ms in enumerate(times):
                # The same spatial weights apply to both signs by linearity.
                sl = slice(2 * j, 2 * j + 2)
                qr = z[:, i, sl] * SCALE
                v = potential[:, i, sl] * SCALE
                C = qr.T @ v * 0.001
                assert (
                    np.max(abs(C.T - C)) < 1.0e-6
                    and np.linalg.eigvalsh(C).min() > -1.0e-6
                )
                remaining = -2 * qr.sum(0)
                local = -2 * qr[square[free]].sum(0)
                pos.append(
                    dict(
                        x=centre,
                        contact=CONTACTS.index(contact),
                        t=float(ms),
                        Q=remaining.tolist(),
                        local=local.tolist(),
                        energy=[float(C[0, 0]), float(2 * C[0, 1]), float(C[1, 1])],
                        extra=continuation,
                        peaks=[
                            float(-(v[:, 0] + f * v[:, 1]).min())
                            for f in (-0.2, -0.05, 0, 0.05, 0.2, 1)
                        ],
                    )
                )
                if (
                    save
                    and label == "moving"
                    and contact == 0.5
                    and ms in SELECTED
                    and centre in (0, 2, 4)
                ):
                    file = folder / ("drop-" + key(dyn(ms), centre) + ".npz")
                    save_field(scene, mask, z[:, i, 2 * j], file)
                    with np.load(file) as data:
                        assert not (data["metal"][0] & data["free"]).any()
                        assert (
                            abs(data["gas"].min() * SCALE - v[:, 0].min()) < 1e-6
                            and data["gas"].max() < 1.0e-7
                        )
                if (
                    save
                    and label == "moving"
                    and contact == 0.5
                    and ms in (0.0, 1.0)
                    and centre in (0, 2)
                ):
                    for f, whole in [(-0.2, False), (0.2, False)] + [
                        (ratio, True)
                        for ratio in FRACTIONS
                        if centre == 2 or ratio in (0.2, 1.0)
                    ]:
                        starts = mask.copy()
                        if whole:
                            starts[g.indices] |= swept & runway
                        file = folder / (
                            "drop-" + key(spread(ms, f, whole), centre) + ".npz"
                        )
                        save_field(
                            scene, starts, z[:, i, 2 * j] + f * z[:, i, 2 * j + 1], file
                        )
                        with np.load(file) as data:
                            assert not (data["metal"][0] & data["free"]).any()
                            print(
                                file.name,
                                float(data["gas"].max()),
                                float(data["free"].sum() * step**2),
                                flush=True,
                            )
        print(label, centre, continuation, "mm2", flush=True)
        if n != g.steps:
            q[free] = advance(scene.H, links, top, z, dt * 0.5)
    (folder / ("patch-" + label + ".json")).write_text(json.dumps(pos, allow_nan=False))
    return pos


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("labels", nargs="+", choices=("moving", "expanded", "refined"))
    args = parser.parse_args()
    for label in args.labels:
        trial(args.folder, label)
