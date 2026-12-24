"""Compact browser data and higher precision downloadable tables."""

from pathlib import Path
import json
import csv
from dataclasses import is_dataclass, asdict
import numpy as np
from .shell_field import VOLUME, LENGTH

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "web/app/gallium/shell"
LAB = ROOT / "web/public/lab"
K = 2.742936094 * (6400 * VOLUME * 1e-9) * 9.80665 / (LENGTH * 1e-3) * 1e6  # micro-N/m
MASS = VOLUME * 6.4
MG = MASS * 9.80665  # micro-N


def clean(a, digits=10):
    if is_dataclass(a):
        return clean(asdict(a), digits)
    if isinstance(a, dict):
        return {k: clean(v, digits) for k, v in a.items()}
    if isinstance(a, (list, tuple)):
        return [clean(v, digits) for v in a]
    if isinstance(a, np.ndarray):
        return clean(a.tolist(), digits)
    if isinstance(a, (np.floating, float)):
        return round(float(a), digits)
    if isinstance(a, np.generic):
        return a.item()
    return a


def save(label, record, digits=10):
    APP.mkdir(exist_ok=True, parents=True)
    data = json.dumps(
        clean(record, digits),
        allow_nan=False,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    (APP / (label + ".json")).write_text(data + "\n")
    print(label, len(data), flush=True)


def table(label, items, keys=None):
    LAB.mkdir(exist_ok=True, parents=True)
    data = clean(items, 13)
    fields = (
        list(dict.fromkeys(k for row in data for k in row)) if keys is None else keys
    )
    with (LAB / ("metal-shell-" + label + ".csv")).open("w", newline="") as f:
        t = csv.DictWriter(
            f, fieldnames=fields, lineterminator="\n", extrasaction="ignore"
        )
        t.writeheader()
        t.writerows(data)
