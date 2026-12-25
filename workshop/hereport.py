"""Publish numerical observables, never synthetic light, for the atmospheric comparison."""

from pathlib import Path
import csv
import numpy as np

from . import save, PLANS
from .charge import case, study
from .hebridge import launch
from .hepressure import storage
from .hestudy import collect, readmesh, schedule
from .swirlcheck import sheet


def rho(m):
    return float(np.max(np.abs(np.linalg.eigvals(m))))


def check_flux(work):
    out = []
    results = []
    for m in (28, 19, 14):
        d = readmesh(work, m)
        st = case(2)
        _, lines, _, _ = study(st, scale=m * 0.01, n=89, steps=720)
        start = 1000 * (np.array([line["xy"][0, 1] for line in lines]) - st.low)
        end = 1000 * (9 - np.array([line["xy"][-1, 0] for line in lines]))
        a = d["surface"]
        a = a[: a[:, 1].argmax() + 1]
        a = a[np.r_[True, np.diff(np.maximum.accumulate(a[:, 1])) > 0]]
        pred = np.interp(np.interp(start, *d["glass"].T), *a[:, ::-1].T)
        err = pred - end
        assert len(end) == 89 and max(abs(err)) < 1.0
        for row in np.c_[start, end, pred, err]:
            out.append([m, len(d["pts"]), float(d["ratio"]), *row])
        results.append(
            dict(
                mesh=m,
                nodes=len(d["pts"]),
                fit=float(d["ratio"]),
                count=len(end),
                worst=max(abs(err)),
                median=np.median(abs(err)),
            )
        )
    sheet("he-flux", "mesh nodes relative_L2 glass_z_um path_x_um flux_x_um difference_um", out)
    return results


def model(d):
    r = np.linspace(0.0, 9.0, 121)
    height = launch(d, 1000 * (9.0 - r))[:, 1] / 1000 + float(d["low"]) - 21.0
    x = np.linspace(0.0, 1200.0, 97)
    edge = launch(d, x)[:, 1]
    return dict(radii=r.round(4).tolist(), line=height.round(6).tolist(), edge=edge.round(3).tolist())


def export(work):
    key = []
    matrices = []
    moments = []
    photos = []
    rows = []
    surfaces = {}
    maximum = 0
    cond = schedule()
    for idx, c in enumerate(cond):
        raw = collect(work, c)
        d = readmesh(work, c.mesh)
        edges = raw["edges"][0]
        row_size = len(edges) - 1
        assert np.array_equal(raw["edges"], np.tile(edges, (c.blocks, 1)))
        matrix = raw["matrix"]
        total = np.rint(matrix * c.n).astype(int)
        np.testing.assert_allclose(matrix * c.n, total, atol=1.0e-6, rtol=0)
        count = c.n * row_size * c.blocks
        info = raw["info"]
        gain = rho(matrix.mean(0)[:, :-1])
        sample = [rho(m[:, :-1]) for m in matrix]
        lost = float(matrix[:, :, -1].sum() / matrix.sum())
        assert abs(info[:, :, 10]).max() < 1.0e-5
        np.testing.assert_allclose(matrix.sum(2), info[:, :, 0])
        np.testing.assert_allclose(info[:, :, 4:8].sum(2), info[:, :, 0] + 1)
        for j in range(c.blocks):
            for i, (a, b) in enumerate(zip(edges, edges[1:])):
                fb = total[j, i, :-1]
                matrices.append([idx, j, i, a, b, c.n, total[j, i, -1], *fb])
                moments.append([idx, j, i, *info[j, i]])
        maximum = max(maximum, row_size)
        ion = float(info[:, :, 0].mean())
        mask = c.blocks == 4
        frame = -1
        mappable = 0
        if mask:
            frame = len(photos)
            counts = np.rint(raw["density"].sum(0).T * c.n)
            np.testing.assert_allclose(raw["density"].sum(0).T * c.n, counts, rtol=0, atol=1.0e-6)
            assert counts.min() >= 0 and counts.max() < 2**32 and counts.sum() <= total.sum()
            mappable = int(counts.sum())
            photos.append(counts.astype("<u4"))
            if str(c.mesh) not in surfaces:
                surfaces[str(c.mesh)] = model(d)
        fields = dict(
            index=idx,
            atom=c.atom,
            sign=c.sign,
            q=c.q,
            mesh=c.mesh,
            bins=row_size,
            perBin=c.n,
            blocks=c.blocks,
            mode=c.mode,
            energy=c.energy,
            split=c.split,
            grid=c.grid,
            excitation=c.excitation,
            primaries=count,
            width=float(d["delta"]),
            nC=float(d["pC"]) * c.q / 1000.0,
            V=float(d["phi"].max()) * c.q,
            uJ=float(d["joules"]) * 1.0e6 * c.q**2,
            rho=gain,
            low=min(sample),
            high=max(sample),
            unassigned=lost,
            ions=ion,
            ionChance=float(info[:, :, 11].mean()),
            maxError=float(info[:, :, 10].max()),
            side=float(info[:, :, 6].sum() / np.sum(info[:, :, 0] + 1)),
            frame=frame,
            counted=mappable,
        )
        key.append(list(fields.values()))
        rows.append(fields)
        print(idx, c.sign, c.q, c.mesh, round(gain, 3), round(lost, 6), flush=True)
    sheet("he-cases", " ".join(rows[0].keys()), key)
    sheet(
        "he-return",
        "run block origin low_um high_um primaries unassigned "
        + " ".join(f"destination{i}" for i in range(maximum)),
        [line + [""] * (7 + maximum - len(line)) for line in matrices],
    )
    sheet(
        "he-events",
        "run block origin ions excitations elastic extra_ions metal glass outside cold metastable peak_eV max_error_eV ion_probability mean_squared_ions",
        moments,
    )
    np.stack(photos).tofile(PLANS / "he-births.bin")
    with (PLANS / "he-slope.csv").open() as stream:
        data = list(csv.reader(stream))[1:]
        check = [[float(x) if x else None for x in r] for r in data]
    with (PLANS / "swarm-check.csv").open() as stream:
        swarm = [
            dict(
                atom=row[0],
                field=float(row[1]),
                low=float(row[2]),
                high=float(row[3]),
                value=float(row[4]),
                first=float(row[5]),
                last=float(row[6]),
            )
            for row in list(csv.reader(stream))[1:]
        ]
    checks = check_flux(work)
    save(
        "helium",
        dict(
            pressure=storage(),
            slope=check,
            swarm=swarm,
            flux=checks,
            cases=rows,
            surfaces=surfaces,
            primaries=sum(r["primaries"] for r in rows),
        ),
    )


if __name__ == "__main__":
    import sys

    export(Path(sys.argv[1]))
