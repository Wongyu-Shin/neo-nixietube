"""Direct Ne(3p -> 3s) volume for the switched pair and Planck light budget."""

import argparse
import json
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.constants import c, h, k
from .wire_runs import resolve, instrument
from .wire_charge import native
from .wire_trials import serial
from .radiance import RGB, WEB, OUT, visual
from pathlib import Path

Y = np.linalg.inv(RGB)[1]


def radiator(cmf, temp):
    wavelength = cmf[:, 0] * 1.0e-9
    # Per unit projected area, W / (m^2 sr m)
    B = (
        2
        * h
        * c
        * c
        / wavelength[:, None] ** 5
        / np.expm1(h * c / (k * wavelength[:, None] * temp))
    )
    return (
        683
        * np.array(
            [np.trapezoid(C[:, None] * B, x=wavelength, axis=0) for C in cmf[:, 1:].T]
        ).T
    )


def rgb(xyz):
    # Project to the RGB gamut, preserving CIE photopic Y.
    u = np.maximum(xyz @ RGB.T, 0.0)
    return u * (xyz[..., 1] / np.maximum(u @ Y, 1.0e-35))[..., None]


def compute(folder, geometry, inputs, d):
    b, rec, cloud = resolve(folder, f"cross-{d}")
    a = b.layout
    xyz = visual(inputs)
    cmf = np.loadtxt(inputs / "nx-xyz.csv", delimiter=",")
    centres = np.array([a.groups[d % 5], 8.6 if d < 5 else -8.6])
    spectra = native(folder)[1][:3200, 6:16] @ xyz
    norm = spectra / np.maximum(spectra[:, 1, None], 1.0e-35)
    bins = np.minimum((100 * cloud.events[:, 3]).astype(int), 3199)
    # Float32 cached energy may round to an adjacent 10-meV bin. Use
    # the original cached photopic weight even on this boundary.
    norm[norm[:, 1] == 0] = spectra.sum(0) / spectra[:, 1].sum()
    weights = norm[bins] * cloud.weight[:, None]
    weights *= b.current * 0.45 / (4 * np.pi)
    xx, yy, zz = cloud.positions
    x = np.floor((xx - centres[0] + 14.4) * 10).astype(int)
    y = np.floor((yy - centres[1] + 9) * 10).astype(int)
    z = np.floor((zz + 0.6) * 20).astype(int)
    valid = (x >= 0) & (x < 288) & (y >= 0) & (y < 180) & (z >= 0) & (z < 38)
    address = ((z * 180 + y) * 288 + x)[valid]
    value = np.stack(
        [np.bincount(address, j[valid], minlength=38 * 180 * 288) for j in weights.T],
        axis=1,
    )
    value = value.reshape(38, 180, 288, 3) / 0.0005
    # The three axes are all independent of the spectral coordinate.
    value = gaussian_filter(value, (0.8, 1.0, 1.0, 0.0), mode="reflect")
    light = rgb(value)
    w = b.wire
    hot = w.steady()[0]
    planck = radiator(cmf, hot) * w.epsilon
    filament = a.count * a.width * np.trapezoid(planck[:, 1], w.x * 1.0e3)
    np.savez_compressed(
        geometry / f"comb-{d}.npz",
        rgb=light.astype("f"),
        position=centres,
        temperature=hot,
        wire=rgb(planck),
    )
    small = light.reshape(19, 2, 90, 2, 144, 2, 3).mean(axis=(1, 3, 5))
    chroma = small.sum(axis=(0, 1, 2))
    chroma /= chroma @ Y
    level = small @ Y
    peak = level.max()
    payload = np.round(np.sqrt(level / peak) * 255).astype("u1")
    total = weights[:, 1].sum()
    report = dict(
        digit=d,
        center=centres,
        peak=peak,
        tint=chroma,
        neon=total,
        wire=filament,
        retained=1 - weights[~valid, 1].sum() / total,
        filamentCd=planck[:, 1].max(),
        peakCd=value[:, :, :, 1].sum(0).max() * 0.05,
        byteError=np.sum(abs(peak * (payload / 255.0) ** 2 - level)) / level.sum(),
    )
    return report, payload


def main():
    p = argparse.ArgumentParser()
    for name in ["gas", "geometry", "inputs"]:
        p.add_argument(name, type=Path)
    p.add_argument("digits", nargs="*", type=int)
    args = p.parse_args()
    reports = []
    chunks = []
    for d in args.digits or range(10):
        entry, m = compute(args.gas, args.geometry, args.inputs, d)
        print(
            d,
            *(
                round(entry[k], 5)
                for k in ["neon", "wire", "peakCd", "retained", "byteError"]
            ),
            flush=True,
        )
        reports.append(entry)
        chunks.append(m)
    if not args.digits:
        from cad.hot_panel import guard, rows
        import shapely

        array = instrument()
        x = (np.arange(500)[None, :] + 0.5) * 0.1 - 25.0
        y = (np.arange(440)[:, None] + 0.5) * 0.1 - 22.0
        masks = np.zeros((440, 500), dtype="u1")
        for g in rows(array.spacing):
            masks[shapely.intersects_xy(g, x, y)] |= 1
        masks[shapely.intersects_xy(guard(array), x, y)] |= 2
        with (OUT / "comb.bin").open("wb") as out:
            np.stack(chunks).tofile(out)
            masks.tofile(out)
        (WEB / "comb-light.json").write_text(
            json.dumps(reports, default=serial, separators=(",", ":")) + "\n"
        )


if __name__ == "__main__":
    main()
