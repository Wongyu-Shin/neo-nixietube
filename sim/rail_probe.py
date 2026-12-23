"""Integrate linear green-channel ray samples with no room illumination."""

from pathlib import Path
import sys
import numpy as np
from .rail_cases import table, save


def evaluate(a):
    h, w = a.shape
    assert w == 2 * h and np.all(np.isfinite(a)) and np.min(a) >= 0
    y, x = np.ogrid[:h, :w]
    x = (x + 0.5 - w * 0.5) * 8 / h
    y = (y + 0.5 - h * 0.5) * 8 / h + np.cos(np.deg2rad(20))
    top = (abs(x) < 2.4) & (y > 1.8) & (y < 4.2)
    tracks = (abs(x) > 2.6) & (abs(y) < 1.8)

    def measure(mask):
        return float(a[mask].sum(dtype=np.float64) * (8 / h) ** 2)

    return dict(
        width=w,
        height=h,
        top=measure(top),
        rails=measure(tracks),
        all=measure(...),
        maxTop=float(a[top].max()),
        maxRails=float(a[tracks].max()),
    )


def run(folder):
    rows = []
    bins = []
    sums = []
    for i in range(6):
        p = np.load(folder / f"sample{i}.npy")
        h = p.shape[0]
        info = evaluate(p)
        rows.append(
            dict(
                id=i,
                shield=int(i % 2),
                bead=int(i < 4),
                samples=128 if i < 2 else 256,
                **info,
            )
        )
        if i >= 2:
            # Integrated output by row, plus log-encoded local means for
            # the browser inspection tool. The reported integrals use raw data.
            down = p.reshape(108, h // 108, 216, h // 108).mean(axis=(1, 3))
            bins.append(
                np.rint(255 * np.log1p(4095 * down) / np.log(4096)).astype(int).tolist()
            )
            for j, s in enumerate(p.sum(axis=1, dtype=np.float64)):
                sums.append(
                    dict(
                        id=i,
                        row=j,
                        y=((j + 0.5) / h - 0.5) * 8 + np.cos(np.deg2rad(20)),
                        integral=s * (8 / h) ** 2,
                    )
                )
    table("probe", rows)
    table("scan", sums)
    save("probe", dict(rows=rows, maps=bins))
    print(
        "top fraction after empty subtraction",
        (rows[3]["top"] - rows[5]["top"]) / (rows[2]["top"] - rows[4]["top"]),
    )
    print("rail fraction", rows[3]["rails"] / rows[2]["rails"])


if __name__ == "__main__":
    run(Path(sys.argv[1]))
