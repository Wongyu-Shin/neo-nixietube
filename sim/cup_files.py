"""Serialize JSON for the cup pages and SI-labelled tables for independent checks."""

import csv
import json
import numpy as np
from .cup_shape import APP, LAB


def plain(value):
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, np.generic):
        return value.item()
    raise TypeError(type(value))


def save(name, data):
    APP.mkdir(exist_ok=True, parents=True)
    (APP / (name + ".json")).write_text(
        json.dumps(data, default=plain, allow_nan=False, separators=(",", ":")) + "\n"
    )


def table(name, data):
    LAB.mkdir(exist_ok=True, parents=True)
    with (LAB / ("metal-cups-" + name + ".csv")).open("w", newline="") as out:
        w = csv.DictWriter(out, fieldnames=list(data[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(data)
