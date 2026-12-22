"""Time-resolved free charge, Poisson response and volumetric light of one pulse.

The browser files carry two independent diagnostics. The voltage and net
charge cuts are instantaneous; the light is averaged over the preceding bin.
"""

from pathlib import Path
import argparse, json

import numpy as np
from scipy.ndimage import gaussian_filter
from .pulse_light import response, EV
from .pulse_report import write
from .distribution import PUBLIC
from .radiance import RGB


def clock(folder, key="one0"):
    with np.load(folder / f"pulse-{key}.npz") as data:
        config = json.loads(str(data["config"]))
        x, y, z, stats, records, events, wall = (
            data["x"],
            data["y"],
            data["z"],
            data["stats"],
            data["frames"],
            data["events"],
            data["frame_wall"],
        )
        frames = data["frame_volts"]
        space = data["frame_space"]
        projection = data["frame_projected"]
        original = float(data["energy0"])
    h = 0.2
    assert config["record"] and config["weight"] == 1
    assert config["p"] == 20 and config["x"] == 2 and config["q"] == 95
    assert np.allclose([np.diff(v).mean() for v in (x, y, z)], h)
    i0 = int(np.argmin(abs(x + 9.91)))
    j0 = int(np.argmin(abs(y + 5.91)))
    assert np.allclose([x[i0], y[j0]], [-9.9, -5.9])
    xcut = slice(i0, i0 + 110)
    ycut = slice(j0, j0 + 60)
    zcut = slice(0, 30)
    cut = slice(0, 31)
    shape = len(z), len(y), len(x), 10
    source = response(folder.parent / "inputs", 20)
    positions = np.r_[0, np.cumsum(stats[:, 58].astype(int))]
    assert positions[-1] == len(events)
    period = 20
    gates = np.arange(0, 321, period)
    assert np.allclose(records[gates, 1], 1000 * gates)
    grids = []
    bins = []
    field = []
    for i, (begin, end) in enumerate(zip(gates, gates[1:])):
        lo, hi = int(records[begin, 0]), int(records[end, 0])
        assert abs(stats[hi - 1, 0] - end * 1000) < 1e-6
        ids, copies, _ = events[positions[lo] : positions[hi]].T
        total = np.bincount(ids % 10, weights=copies, minlength=10)
        assert np.array_equal(total, stats[lo:hi, 31:41].sum(0))
        k, j, l, ch = np.unravel_index(ids, shape)
        inner = (k < 30) & (j >= j0) & (j < j0 + 60) & (l >= i0) & (l < i0 + 110)
        coords = (
            k[inner].astype(int),
            j[inner].astype(int) - j0,
            l[inner].astype(int) - i0,
            ch[inner],
        )
        sample = np.zeros((30, 60, 110, 10))
        np.add.at(sample, coords, copies[inner])
        lm = EV * 1.0e6 / (period * 1.0e-6)
        # Source XYZ in eV·lm/W, multiplied by eV in joules and divided
        # by the 20 µs exposure. Values in the atlas are µlm per mm³.
        xyz = gaussian_filter(
            sample @ source.xyz * lm, (0.115 / h, 0.18 / h, 0.18 / h, 0), mode="reflect"
        )
        rgb = np.maximum(0.0, xyz @ RGB.T) / h**3
        assert rgb[:, :, :, 2].max() < 1.0e-8
        all_um = (total @ source.xyz)[1] * lm
        captured = xyz[:, :, :, 1].sum()
        assert 0 <= captured <= all_um * (1 + 1.0e-8)
        grids.append(rgb.astype("<f4"))
        row = dict(
            name="pulse-" + key,
            id=i,
            x=2,
            p=20,
            start=begin,
            end=end,
            events=int(total.sum()),
            inside=int(sample.sum()),
            lower=[x[i0], y[j0]],
            extent=[22.0, 12.0, 6.0],
            depth=30,
            offset=i * 30,
            peak=float(rgb.max()),
            micro_lm=all_um,
            cropped=captured,
        )
        bins.append(row)
    for end in gates:
        v = frames[end, cut, xcut].astype(float)
        delta = space[end, cut, xcut].astype(float)
        q = projection[end, cut, xcut].astype(float)
        total = float(projection[end].sum(dtype=float))
        event = int(records[end, 0])
        if event:
            tick = stats[event - 1]
            assert abs(float(wall[end].sum(dtype=float)) - tick[2]) < 1.0e-4
            assert abs(tick[3] + tick[4] + tick[2] + total) < 1e-6
        field.append(
            dict(
                us=end,
                volts=records[end, 2],
                alone=records[end, 3],
                maximum=records[end, 4],
                Vm=records[end, 5],
                energy=stats[event - 1, 5] if event else original,
                gas=total,
                net=wall[end].sum(dtype=float),
                potential=np.rint(10 * v).astype(int),
                diff=np.rint(100 * delta).astype(int),
                projected=np.rint(1.0e6 * q).astype(int),
                trail=wall[end, :, xcut].sum(0, dtype=float),
            )
        )
    scale = max(item["peak"] for item in bins)
    print("peak", scale, "µlm/mm³ equivalent channel")
    with (PUBLIC.parent / "optics/pulse.bin").open("wb") as f:
        for item, rgb in zip(bins, grids):
            item["scale"] = item["peak"]
            item["gain"] = 2.4 / scale
            cast = np.rint(255 * np.sqrt(rgb[:, :, :, :2] / item["scale"])).astype("u1")
            item["error"] = float(
                abs(
                    (cast.astype(float) / 255) ** 2 * item["scale"] - rgb[:, :, :, :2]
                ).sum()
                / rgb.sum()
            )
            f.write(cast.tobytes())
            np.savez_compressed(
                folder / f"pulse-map-{item['id']}.npz",
                rgb=rgb,
                metadata=json.dumps(item, default=int),
            )
    write("pulse-light", bins)
    write("pulse-field", field)
    print(max(i["error"] for i in bins), sum(i["events"] for i in bins))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    clock(cli.parse_args().folder)
