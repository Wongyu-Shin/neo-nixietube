"""Extract closed optical surfaces and compare the integrated phase volumes.

Use the same material, floor and lighting as the static metal model.
vtk FlyingEdges samples the free interface. The floor is clipped at z=0.
"""

import csv
import json
from pathlib import Path
import sys

import numpy as np
import vtk
from vtk.util.numpy_support import numpy_to_vtk, vtk_to_numpy

ROOT = Path(__file__).resolve().parents[1]


def iso(u, dx, target):
    values = np.concatenate([u[::-1], u])
    values = np.concatenate([values[:, ::-1], values], axis=1)
    plane = np.maximum(1.5 * values[:, :, :1] - 0.5 * values[:, :, 1:2], 0)
    # Add one extra slice to close the bottom, then project it to the wall.
    values = np.concatenate([plane * 0, plane, values], axis=2)
    data = vtk.vtkImageData()
    data.SetDimensions(*values.shape)
    data.SetSpacing(dx, dx, dx)
    data.SetOrigin(*((1 - np.array(values.shape[:2])) * dx / 2), -1.5 * dx)
    a = numpy_to_vtk(np.ascontiguousarray(values.transpose(2, 1, 0)).reshape(-1))
    data.GetPointData().SetScalars(a)
    alg = vtk.vtkFlyingEdges3D()
    alg.SetInputData(data)
    alg.ComputeNormalsOff()
    alg.SetValue(0, 0.5)
    alg.Update()
    obj = alg.GetOutput()
    # Remove grid-scale normal noise only. The original phase field is
    # kept for validation; changes in volume are reported independently.
    clean = vtk.vtkWindowedSincPolyDataFilter()
    clean.SetInputData(obj)
    clean.SetNumberOfIterations(18)
    clean.SetPassBand(0.16)
    clean.NormalizeCoordinatesOn()
    clean.Update()
    obj = clean.GetOutput()
    v = vtk_to_numpy(obj.GetPoints().GetData()).astype(float)
    v[:, 2] = np.maximum(v[:, 2], 0.0)
    faces = vtk_to_numpy(obj.GetPolys().GetConnectivityArray()).reshape(-1, 3)
    a, b, c = v[faces].transpose((1, 0, 2))
    volume = (np.cross(a, b) * c).sum() / 6
    assert volume > 0 and abs(volume / target - 1) < 0.025
    scale = (target / volume) ** (1 / 3)
    # Isotropic correction centred at the floor. No interpolation of phase
    # states and no photographic textures are applied to this surface.
    return (
        (v * scale).astype(np.float32),
        faces.astype(np.int32),
        float(volume),
        float(scale),
    )


def extract(folder, runs):
    folder.mkdir(parents=True, exist_ok=True)
    models = [json.loads((p / "run.json").read_text()) for p in runs]
    selected = models[0]
    checks = []
    for model in models:
        last = model["frames"][-1]
        first = model["frames"][0]
        checks.append(
            dict(
                dx=model["dx"],
                steps=model["steps"],
                drift=model["drift"],
                eps=model["eps"],
                initial=first["energy"],
                **last,
            )
        )
        assert all(
            x["energy"] >= y["energy"]
            for x, y in zip(model["frames"], model["frames"][1:])
        )
    for frame in selected["frames"]:
        filename = f"{frame['i']:03d}.npy"
        u = np.load(runs[0] / ("u-" + filename))
        vs, fs, v, s = iso(u, selected["dx"], frame["volume"])
        frame["meshVolume"] = round(v, 6)
        frame["scale"] = round(s, 8)
        np.save(folder / ("vertices-" + filename), vs)
        np.save(folder / ("faces-" + filename), fs)
    selected["checks"] = checks
    (ROOT / "web/app/gallium/fusion.json").write_text(
        json.dumps(selected, separators=(",", ":")) + "\n"
    )
    with (ROOT / "web/public/lab/metal-fusion.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "index",
                "iteration",
                "volume_uL",
                "energy_uJ",
                "length_mm",
                "width_mm",
                "height_mm",
                "neck_mm",
                "iso_volume_uL",
                "optical_scale",
            ]
        )
        for r in selected["frames"]:
            w.writerow(
                [
                    r[k]
                    for k in (
                        "i",
                        "step",
                        "volume",
                        "energy",
                        "length",
                        "width",
                        "height",
                        "neck",
                        "meshVolume",
                        "scale",
                    )
                ]
            )
    scale = [r["scale"] for r in selected["frames"]]
    print("Scale range", min(scale), max(scale))
    print("Final state", checks[0])


if __name__ == "__main__":
    extract(Path(sys.argv[1]), [Path(path) for path in sys.argv[2:]])
