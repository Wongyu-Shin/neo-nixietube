"""Select a two-pad layout for separating charge carried in from fresh transfer.

The forward model is electrostatic. It neither assumes a material-specific
charge density nor predicts flash production. See pickup3d.py and gallium.py.
"""

from __future__ import annotations

from dataclasses import asdict
import csv
import json
import numpy as np

if __package__:
    from .gallium import ROOT, Stack, drop
    from .pickup3d import Window
else:
    from gallium import ROOT, Stack, drop
    from pickup3d import Window

DATA = ROOT / "web/app/gallium"
OUT = ROOT / "web/public/lab"


def design(rows):
    # Rows for the two measured pad charges A then B, in pC. Column 0
    # consists of +q0 on metal and -q0 at x=-16 mm. Column 1 adds a
    # uniformly generated charge as the rear contact line sweeps the floor.
    # Subtract the temporal mean of each channel to handle arbitrary offsets.
    d = np.c_[rows[:, 1] - rows[:, 2], rows[:, 7]]
    c = np.c_[rows[:, 4] - rows[:, 5], rows[:, 8]]
    signals = np.stack((d - c / 2, -d - c / 2))
    return signals - signals.mean(axis=1, keepdims=True)


def evaluate(stack, points, *, step=0.5, side=16.0, pitch=0.5):
    positions = np.arange(-10.0, 10.0 + 1e-8, pitch)
    rows = np.array(
        list(Window(step, side, stack).sweep(points, positions, track=True))
    )
    H = design(rows)
    flat = H.reshape(-1, 2)
    norms = np.linalg.norm(flat, axis=0)
    corr = flat[:, 0] @ flat[:, 1] / np.prod(norms)
    sd = np.sqrt(np.diag(np.linalg.inv(flat.T @ flat)))
    return dict(
        settings=asdict(stack),
        step=step,
        side=side,
        sd0=sd[0],
        sdNew=sd[1],
        corr=corr,
        worst=max(sd),
        swing=np.ptp(rows[:, 1] - rows[:, 2]),
        cap=rows[:, 3].max(),
        matrix=H.round(8).tolist(),
        rows=rows.round(8).tolist(),
    )


def fit(H, y):
    X = np.asarray(H).reshape(-1, 2)
    return np.linalg.lstsq(X, np.asarray(y).ravel(), rcond=None)[0]


def validate(model, alternatives):
    H = np.array(model["matrix"])
    scenarios = {}
    for key, other in alternatives.items():
        # Fit noiseless observations from different geometry to the nominal design.
        Y = np.array(other["matrix"])
        X = H[:, :: (H.shape[1] - 1) // (Y.shape[1] - 1), :]
        X = X - X.mean(axis=1, keepdims=True)
        scenarios[key] = (
            np.array([fit(X, Y[:, :, i]) for i in (0, 1)]).round(7).tolist()
        )
    # Draw independent errors per pad and position. This is a bench for
    # algorithm stability. Real current integration errors may be correlated.
    rng = np.random.default_rng(314159)
    noise = rng.normal(size=(10000, H.shape[0] * H.shape[1]))
    fitted = noise @ np.linalg.pinv(H.reshape(-1, 2)).T
    return dict(
        scenarios=scenarios,
        std=np.std(fitted, axis=0).round(6).tolist(),
        abs95=np.percentile(abs(fitted), 95, axis=0).round(6).tolist(),
    )


def generate():
    points = drop(0.5, "soda")["points"]
    survey = []
    for width in (2, 4, 6, 8, 12, 18):
        for distance in (1, 2, 3, 6):
            for extent in (3, 4, 5, 6, 8, 10, 14, 18):
                if 2 * extent - distance < 2:
                    continue
                row = evaluate(
                    Stack(width=width, separation=distance, extent=extent),
                    points,
                    pitch=1.0,
                )
                survey.append(
                    dict(
                        width=width,
                        gap=distance,
                        extent=extent,
                        **{
                            k: row[k]
                            for k in ("sd0", "sdNew", "worst", "corr", "swing", "cap")
                        },
                    )
                )
                print(width, distance, extent, row["worst"], row["swing"], flush=True)
    survey.sort(key=lambda r: r["worst"])
    best = survey[0]
    print("Selected", best, flush=True)
    stack = Stack(width=best["width"], separation=best["gap"], extent=best["extent"])
    nominal = evaluate(stack, points)

    def alter(**changes):
        return Stack(**(asdict(stack) | changes))

    alternatives = {
        "fine": evaluate(stack, points, step=0.25, pitch=1.0),
        "wall": evaluate(alter(trail=-13.0), points),
        "thick": evaluate(alter(glass=1.5), points),
        "far": evaluate(alter(half=48, above=24, below=16), points, side=24.0),
        "film": evaluate(alter(film=0.1), points),
        "af": evaluate(stack, drop(0.5, "af")["points"]),
        "light": evaluate(stack, drop(0.25, "soda")["points"]),
        "heavy": evaluate(stack, drop(1.0, "soda")["points"]),
    }
    checks = validate(nominal, alternatives)
    result = dict(
        survey=survey,
        nominal=nominal,
        checks=checks,
        alternatives={
            k: a["matrix"] for k, a in alternatives.items() if a["step"] == 0.5
        },
    )
    print(checks)
    with (OUT / "metal-design.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(best))
        writer.writeheader()
        writer.writerows(survey)
    with (OUT / "metal-response.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["x_mm", "A_per_initial", "A_per_new", "B_per_initial", "B_per_new"])
        for i, row in enumerate(nominal["rows"]):
            w.writerow([row[0], *nominal["matrix"][0][i], *nominal["matrix"][1][i]])
    (DATA / "identify.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    generate()
