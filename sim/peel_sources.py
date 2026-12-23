"""Source verification and group-wise validation of the oxide bending law.

Jung et al., Nat Commun (2025), doi:10.1038/s41467-025-66383-7.
Only fetch the authors' originals on explicit request. No movies or workbook
are embedded in this project. Use movie numbers 1...6 throughout.
"""

import argparse
from pathlib import Path
import hashlib
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import numpy as np

MEDIA = "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM"
CHECK = {
    1: "0e52a6ec6c65458f5ab5ad5a3a433c631e01c48c813851d6fc49d9c3e98c0c3d",
    2: "331a98a69253362a546feb7a860ce2b3197857be5b274c1cae60a40ba1630801",
    3: "9cd9f858267e710debb4ddaa3783fc670a5d2d1f64be87e023d88a69cef5f571",
    4: "5b1e1ceab33d92a302a7e281e414e27e74a61f402b9b9de47065ab9cca69c415",
    5: "6c5cce49d2d3401ccc39b8e9f6eb502105a8dae72637fa5462d20543365c4f3d",
    6: "48938d7ac5445d30a36458f7c00f2ea6caab74e0e7e75e7eab14f54264528956",
    "book": "b45cdd687b587d871c99cce07c506546b988c3b1f8bd9ceeab5f7c537de32919",
}


def source(root, key, download=False):
    number, ext = (10, "xlsx") if key == "book" else (key + 2, "avi")
    url = f"{MEDIA}{number}_ESM.{ext}"
    file = Path(root) / f"nx-jung-{number}.{ext}"
    original = file.with_name(url.rsplit("/", 1)[1])
    if original.exists() and not file.exists():
        file = original
    if download and not file.exists():
        file.parent.mkdir(exist_ok=True, parents=True)
        subprocess.run(
            ["curl", "--fail", "--location", "--retry", "2", url, "-o", str(file)],
            check=True,
        )
    with file.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != CHECK[key]:
            raise ValueError(
                f"Unexpected bytes for {url}. Check for a revised supplement."
            )
    return file


def dataset(book):
    with ZipFile(book) as z:

        def xml(name):
            return ET.fromstring(z.read("xl/" + name + ".xml"))

        shared = ["".join(k.itertext()) for k in xml("sharedStrings")]

        def tab(j):
            d = {}
            for c in xml(f"worksheets/sheet{j}").iterfind(".//{*}c"):
                v = c.find("{*}v")
                if v is not None:
                    d[c.get("r")] = (
                        shared[int(v.text)] if c.get("t") == "s" else float(v.text)
                    )
            return d

        radii, speed = tab(5), tab(6)
    groups = []
    for row, n in ((1, 3), (7, 3), (13, 2), (18, 2), (23, 2)):
        for k in range(row + 2, row + 2 + n):
            a = np.array([radii[f"{col}{k}"] for col in "BCDEF"])
            if not np.isclose(a.mean(), radii[f"G{k}"]) or not np.isclose(
                a.std(ddof=1), radii[f"H{k}"]
            ):
                raise ValueError(f"Recheck radius group in row {k}")
            groups.append((radii[f"A{row}"], radii[f"A{k}"], a.mean(), a.std(ddof=1)))
    rates = [(speed[f"A{k}"], speed[f"B{k}"] == "o") for k in range(2, 14)]
    return groups, rates


def bend(deg):
    """Angular dependence in Eq. 3, never extend the fit through 90 degrees."""
    a = np.radians(deg)
    if np.any((a < 0) | (a >= np.pi / 2)):
        raise ValueError("Only use the acute-angle branch.")
    return np.sqrt((1 + np.cos(a)) / (1 - np.sin(a)))


def validate(groups, rates):
    """Predict each entire substrate from the other four. Every group has n=5.

    Compare to no angle dependence and to a two-parameter straight line.
    Training on visible bends tests radius prediction only, not fracture.
    """
    material = np.array([r[0] for r in groups])
    theta, y, sd = np.array([r[1:] for r in groups]).T
    x = bend(theta)
    pred = np.zeros((len(y), 3))
    params = []
    for name in dict.fromkeys(material):
        train = material != name
        u, v = x[train], y[train]
        q = u @ v / (u @ u)
        params.append(q)
        pred[~train, 0] = q * x[~train]
        pred[~train, 1] = np.mean(v)
        pred[~train, 2] = np.polyval(np.polyfit(theta[train], v, 1), theta[~train])
    k = x @ y / (x @ x)
    table = [
        dict(
            material=g[0],
            angle=g[1],
            radius=g[2],
            sample_sd=g[3],
            factor=x[i],
            scale_nm=y[i] / x[i],
            model_nm=k * x[i],
            held_nm=pred[i, 0],
            flat_nm=pred[i, 1],
            linear_nm=pred[i, 2],
        )
        for i, g in enumerate(groups)
    ]
    good = [v for v, ok in rates if ok]
    bad = [v for v, ok in rates if not ok]
    return dict(
        scale=k,
        folds=params,
        mae=np.abs(y[:, None] - pred).mean(axis=0),
        rmse=np.mean((y[:, None] - pred) ** 2, axis=0) ** 0.5,
        rows=table,
        fastest=max(good),
        slowest=min(bad),
        counts=[len(good), len(bad)],
    )


def verify_clock(root, movie):
    """Compare ffprobe's decoded timestamps against the adopted video clock."""
    import json
    from .peel_frames import elapsed, COUNTS

    command = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=r_frame_rate,avg_frame_rate,nb_frames:frame=best_effort_timestamp_time",
        "-of",
        "json",
        str(source(root, movie)),
    ]
    data = json.loads(subprocess.check_output(command))
    rows = data["frames"]
    if len(rows) != COUNTS[movie]:
        raise ValueError("Unexpected frame count")
    times = [x.get("best_effort_timestamp_time") for x in rows]
    missing = [i for i, v in enumerate(times) if v is None]
    if missing != ([len(rows) - 2, len(rows) - 1] if movie == 3 else []):
        raise ValueError(f"Inspect timestamps, missing {missing}")
    first = float(times[0])
    acceleration = {2: 20, 3: 20, 6: 3}.get(movie, 1)
    err = max(
        abs(float(z) - first - elapsed(movie, i) / acceleration)
        for i, z in enumerate(times)
        if z is not None
    )
    if err > 1.2e-6:
        raise ValueError(f"Timestamp discrepancy {err} s")
    return dict(
        movie=movie,
        decoded=len(times),
        missing=len(missing),
        first=first,
        max_error_s=err,
        **data["streams"][0],
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("directory", type=Path)
    p.add_argument(
        "--download",
        action="store_true",
        help="Retrieve the 6 AVIs and workbook from Springer Nature",
    )
    p.add_argument(
        "--verify-clock",
        action="store_true",
        help="Check every available frame timestamp using ffprobe",
    )
    args = p.parse_args()
    for key in CHECK:
        print(source(args.directory, key, args.download))
    if args.verify_clock:
        for i in range(1, 7):
            print(verify_clock(args.directory, i))
