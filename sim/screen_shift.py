"""Registered A/B mask test for the R4 plate set. Fit seven angles, retain six."""

from itertools import product
import json
from refraction import measure, ROOT
from insert_r4 import order, plates, public, SPARSE, grid

angles = [-22.5, -15, -7.5, 0, 7.5, 15, 22.5]
test_angles = [-18.75, -11.25, -3.75, 3.75, 11.25, 18.75]
positions = list(product((0, -0.4, 0.4, -0.8, 0.8), repeat=2))


def search():
    # Cache the two screen shadows independently, with all other blockers fixed.
    # The fast search counts geometric rays. Re-test with Fresnel weighting.
    masks = [
        measure(30, angles, 1.4714, (pos, pos), export_masks=True) for pos in positions
    ]
    score = (-1.0, -1.0)
    for a, b in product(range(len(positions)), repeat=2):
        ratios = []
        for k, (free, _) in enumerate(masks[0]):
            front = masks[a][k][1][0]
            rear = masks[b][k][1][1]
            for i, (seen, total) in enumerate(free):
                slot = order.index(i)
                blocked = (front if slot > 2 else 0) | (rear if slot > 10 else 0)
                ratios.append((seen & ~blocked).bit_count() / total)
        rank = (min(ratios), sum(ratios) / len(ratios))
        if rank > score:
            score = rank
            best = (positions[a], positions[b])
    print("selected", best, score, flush=True)
    return best


def sheet(shifts, label_b):
    def panel(slot, name, poly, k):
        x, y = 38 + k % 3 * 64, 53 + k // 3 * 51
        lines = []
        for ring in [poly.exterior, *poly.interiors]:
            lines.append(
                "M"
                + "L".join(f"{u:.3f},{-v:.3f}" for u, v in list(ring.coords)[:-1])
                + "Z"
            )
        return f'<g transform="translate({x} {y})"><text x="-22" y="-16">{slot + 1:02d} / {name}</text><path d="M-24 -14H24V14H-24Z M-20 0h4m-2-2v4m32-2h4m-2-2v4" fill="none" stroke="#111" stroke-width=".14"/><path fill-rule="evenodd" d="{" ".join(lines)}"/></g>'

    blocks = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297"><style>text{font:3.5px monospace}</style>',
        f'<text x="14" y="14">R4 / A + {label_b}   Print at 100%. Viewer at 01. Replace grids 03 + 11 together.</text>',
        '<path d="M14 28v-4m0 2h50m0-2v4" fill="none" stroke="black" stroke-width=".2"/><text x="68" y="27">50 mm</text>',
    ]
    for j, (_, _, poly) in enumerate(plates()):
        label = str(order[j]) + (" / A" if isinstance(order[j], str) else "")
        blocks.append(panel(j, label, poly, j))
    for j, (_, _, poly) in enumerate(plates(shifts)):
        if j in (2, 10):
            blocks.append(panel(j, order[j] + " / " + label_b, poly, 12 + int(j == 10)))
    blocks.append("</svg>")
    return "\n".join(blocks)


if __name__ == "__main__":
    best = search()
    result = dict(shifts=best, fit=angles, holdout=test_angles)
    for name, view in [("fit", angles), ("test", test_angles)]:
        for key, shifts in [("A", ((0, 0), (0, 0))), ("B", best), ("C", SPARSE)]:
            rows = measure(100, view, 1.4714, shifts)
            result[name + key] = rows
            print(
                name, key, [min(row) for row in rows], min(map(min, rows)), flush=True
            )
    result["outOfSample"] = [-20.625 + i * 3.75 for i in range(12)]
    result["checkA"] = measure(100, result["outOfSample"], 1.4714)
    result["checkC"] = measure(100, result["outOfSample"], 1.4714, SPARSE)
    result["open"] = [1 - grid(0, 0, k).area / (14.3 * 16.3) for k in (False, True)]
    print(
        "extra A/C",
        min(map(min, result["checkA"])),
        min(map(min, result["checkC"])),
        result["open"],
    )
    (ROOT / "web/app/lab/comparison.json").write_text(
        json.dumps(result, indent=2) + "\n"
    )
    (public / "r4-ab.svg").write_text(sheet(best, "B") + "\n")
    (public / "r4-ac.svg").write_text(sheet(SPARSE, "C") + "\n")
