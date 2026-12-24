"""Finite dark-sheet simulation with a second independent curved-surface solver."""

from dataclasses import replace
import numpy as np
from .bowl_aperture import Mirrors, disk
from .bowl_gloss import ANGLES, evaluate, search, stress, layout
from .bowl_flex import paper_series, sharpness
from .bowl_report import table, save


def primary(m, level=10):
    geom = layout(m, ANGLES, disk(level))
    result, meta, _, _ = evaluate(m, geom)
    spec = stress(m, level - 1)
    points = [
        dict(angle=a, **{k: h[i] for k, h in result.items()})
        for i, a in enumerate(ANGLES)
    ]
    return dict(spec=spec, points=points, **meta)


def centerlines(m, deg):
    ans = []
    geom = layout(m, [deg], np.zeros((1, 2)))
    vals, _, records, ok = evaluate(m, geom, detail=True)
    for j in range(6):
        segments = []
        for nums, faces, points, rem, incidence in records:
            if j in nums:
                i = list(nums).index(j)
                segments.append(
                    dict(
                        panel=int(faces[i]),
                        point=points[i],
                        axial=rem[i],
                        angle=incidence[i],
                    )
                )
        ans.append(
            dict(
                i=j,
                virtual=geom[1][j],
                final=geom[2][j],
                visible=ok[0, j, 0],
                fraction=vals["black"][0, j],
                segments=segments,
            )
        )
    return ans


def report():
    m = Mirrors()
    best, rows, nominees = search(m)
    table("aim", rows)
    table("corners", nominees)
    compare = []
    for name, item in [
        ("base", m),
        ("new", best),
        ("seam", replace(best, trim=0.3)),
        ("polish", replace(best, trim=0.025)),
    ]:
        p = primary(item)
        data = [
            dict(
                mode=name,
                angle=v["angle"],
                image=j,
                **{k: q[j] for k, q in v.items() if k != "angle"},
            )
            for v in p["points"]
            for j in range(6)
        ]
        compare.append(
            dict(
                mode=name,
                **p,
                center=[
                    dict(deg=deg, paths=centerlines(item, deg))
                    for deg in (-30, -15, 0, 15, 30)
                ],
            )
        )
        if name == "base":
            listing = []
        listing.extend(data)
    table("reflect", listing)
    check = []
    for level in (6, 7, 8, 9, 10, 11):
        check.append(dict(n=2**level, **stress(best, level)))
    panel = replace(best, cover=0.0)
    bends = list(paper_series(panel, 8))
    table("warp", bends)
    test = []
    for item in (
        panel,
        replace(panel, trim=0.30),
        replace(panel, long=210.0, dist=306.0, eye=9.0),
        replace(panel, long=148.0, dist=234.0, eye=8.0),
    ):
        source = layout(item, ANGLES, disk(10))
        for n in (1.45, 1.49, 1.55, 1.60):
            calculation = sharpness(item, source, 0.0, (0.0, 0.0), n)
            calculation.pop("profile")
            test.append(
                dict(
                    length=item.long,
                    center=item.eye,
                    dist=item.dist,
                    trim=item.trim,
                    n=n,
                    **calculation,
                )
            )
    fix = []
    for level in [7, 8, 9, 10, 11]:
        cfg = layout(panel, ANGLES, disk(level))
        for err, bow in [
            (0.0, (0.0, 0.0)),
            (0.5, (0.025, 0.0)),
            (0.0, (0.1, 0.0)),
            (1.0, (0.1, -0.1)),
            (0.0, (0.3, 0.0)),
        ]:
            r = sharpness(panel, cfg, err, bow)
            r.pop("profile")
            fix.append(dict(n=2**level, **r))
    save(
        "gloss",
        dict(
            screened=len(rows),
            tested=len(nominees),
            cases=compare,
            checked=check,
            materials=test,
            warpTest=fix,
        ),
    )
    save("warp", dict(rows=bends))
    print("Positions", len(rows), len(nominees), "preferred", best)
    print("Dark sheets", check[-1])
    print("Flat plate deviation", fix[-5])


if __name__ == "__main__":
    report()
