"""Write the browser data and numerical tables with the same unit conventions."""

import csv
import json
from .rail_cases import LAB, APP as RAIL

APP = RAIL.with_name("stagger")


def save(name, data):
    APP.mkdir(exist_ok=True, parents=True)
    (APP / (name + ".json")).write_text(
        json.dumps(data, allow_nan=False, separators=(",", ":")) + "\n"
    )


def table(name, data):
    LAB.mkdir(exist_ok=True, parents=True)
    with (LAB / ("metal-stagger-" + name + ".csv")).open("w", newline="") as out:
        w = csv.DictWriter(out, fieldnames=list(data[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(data)
