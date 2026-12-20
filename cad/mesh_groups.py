"""Index the R4 STL by connected component for the browser's exploded view."""

from pathlib import Path
import csv, json, struct

ROOT = Path(__file__).resolve().parents[1]
public = ROOT / "web/public/lab"


def groups(path):
    data = path.read_bytes()
    count = struct.unpack_from("<I", data, 80)[0]
    parents = list(range(count))

    def find(i):
        while i != parents[i]:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    seen = {}
    high = {}
    for i, triangle in enumerate(struct.iter_unpack("<12fH", data[84:])):
        for j in (3, 6, 9):
            point = triangle[j : j + 3]
            if point[2] > 24:
                high[i] = round(point[1] / 1.5 + 5.5)
            parents[find(i)] = find(seen.setdefault(point, i))
    layers = {find(i): slot for i, slot in high.items()}
    assert len(layers) == 12 and set(layers.values()) == set(range(12))
    with path.with_suffix(".csv").open() as f:
        rows = list(csv.DictReader(f))
    result = []
    for i in range(count):
        slot = layers[find(i)]
        if not result or slot != result[-1]["slot"]:
            row = rows[slot]
            result.append(
                dict(
                    slot=slot,
                    name=row["electrode"],
                    pin=int(row["pin_index"]),
                    first=i * 3,
                    count=0,
                )
            )
        result[-1]["count"] += 3
    assert len(result) == 12
    return sorted(result, key=lambda g: g["slot"])


if __name__ == "__main__":
    for revision, key in (("r4", "parts"), ("r4c", "sparse")):
        parts = groups(public / f"electrodes-{revision}.stl")
        (ROOT / f"web/app/lab/{key}.json").write_text(
            json.dumps(parts, indent=2) + "\n"
        )
