"""Sweep the two inserted wires. Independent seed families by starting bin."""

import sys
import json
from pathlib import Path
from time import perf_counter
import numpy as np
from .electro import field, setup, trial, compile_native
from .wire import standard
from scipy.ndimage import label

PRESSURES = (1, 2, 4, 6, 9, 12, 16)
VOLTAGES = (24, 90, 120, 160, 190, 220)
SAMPLES = 512
BINS = 12
WORK = "neon-pair"


def radius(k):
    return np.max(np.abs(np.linalg.eigvals(k)), axis=-1)


def evaluate(r, returns, bins, seed):
    # K[a,b] is the mean number of unit positive charges returned to
    # bin b for one emitted electron drawn from the surface of bin a.
    # No unmeasured secondary yield is baked into this matrix.
    grouped = returns.reshape(bins, -1, bins)
    n = grouped.shape[1]
    k = grouped.mean(1)
    rng = np.random.default_rng(seed)
    batches = np.arange(bins)[None, :, None]
    samples = grouped[batches, rng.integers(0, n, size=(160, bins, n)), :].mean(2)
    out = radius(samples)
    assert np.all(r[:, 9] == 0)
    assert np.all(returns.sum(1) <= r[:, 3])
    y = returns.sum(1)
    return standard(
        dict(
            n=len(r),
            ions=r[:, 3].mean(),
            excited=r[:, 5].mean(),
            returned=y.mean(),
            lost=(r[:, 3] - y).mean(),
            timeout=r[:, 8].mean(),
            unresolved=(r[:, 26] > 21.56).mean(),
            error=float(r[:, 10].max() * 1.0e12),
            prob=float((y > 0).mean()),
            dev=y.std(ddof=1) / len(r) ** 0.5,
            perBin=k.sum(-1),
            back=k.sum(0),
            rho=radius(k),
            bounds=np.percentile(out, [2.5, 97.5]),
            kernel=k,
        )
    )


def run(
    folder,
    digit,
    h=0.125,
    probe="main",
    edge=None,
    bias=0.35,
    order=(9, 6),
    depth=12,
    conditions=None,
    per=SAMPLES,
    seed=37852,
    bins=BINS,
    curves=None,
    offset=0.0,
    **kw,
):
    output = folder / WORK
    output.mkdir(exist_ok=True)
    file = output / f"{probe}-{digit}.json"
    pending = [(p, v) for p in PRESSURES for v in VOLTAGES] if conditions is None else conditions
    data = []
    if file.exists():
        old = json.loads(file.read_text())
        data = old["cases"]
        pending = [pair for pair in pending if list(pair) not in [[r["torr"], r["V"]] for r in data]]
        if not pending:
            return old
    t = perf_counter()
    model = setup(order=order, h=h, bias=bias, depth=depth, curves=curves, offset=offset)
    info = []
    for i in order:
        s = model[0] == i
        # A wire may follow a diagonal in a tetrahedron. Count the
        # stricter six-face connectivity as a separate sanity check.
        info.append(label(s)[1])
    state = field(folder, model, digit, h, bins, per, seed, edge=edge)
    print(probe, digit, h, "connected", info, "field s", round(perf_counter() - t, 2), flush=True)
    entry = dict(
        digit=digit,
        spacing=h,
        order=order,
        bias=bias,
        depth=depth,
        edge=edge,
        seed=seed,
        per=per,
        parameters={**kw, "z_mm": offset},
        steps=len(state["error"]),
        residual=state["error"][-1] * 1.0e9,
        surface=state["areas"],
        connected=info,
        cases=data,
    )
    for p, v in pending:
        t = perf_counter()
        code = seed * 101071 + p * 1009 + v
        cube = None
        if probe in ("main", "trio"):
            cube = np.zeros((*state["phi"].shape, 10), dtype=np.uint32)
        r, y = trial(folder, state, p, v, seed=code, cube=cube, **kw)
        result = evaluate(r, y, bins, code ^ 639)
        if cube is not None:
            projection = cube.sum((0, 3), dtype=np.uint32)
            del cube
            assert int(projection.sum()) == int(r[:, 5].sum())
            file2 = output / f"{'light' if probe == 'main' else 'trio'}-{digit}-{p}-{v}.npz"
            np.savez_compressed(file2, c=projection)
        data.append(dict(torr=p, V=v, **result))
        file.write_text(json.dumps(standard(entry)))
        print(
            probe,
            digit,
            h,
            p,
            v,
            tuple(result[k] for k in ("returned", "rho", "timeout")),
            round(perf_counter() - t, 2),
            flush=True,
        )
    return standard(entry)


def compare(folder):
    key = [(4, 160), (6, 190), (12, 190), (6, 24)]
    for tag, h, kw in [
        ("lo", 0.25, {}),
        ("mid", 1 / 6, {}),
        ("fine", 0.1, {}),
        ("small", 0.125, dict(bias=0.06)),
        ("large", 0.125, dict(bias=0.65)),
        ("steps", 0.125, dict(spacing=0.2)),
        ("outside", 0.125, dict(depth=20)),
        ("ground", 0.125, dict(edge=1.0)),
        ("hot", 0.125, dict(kT=2.0)),
        ("isotropic", 0.125, dict(mode=1)),
        ("coldshare", 0.125, dict(share=2)),
        ("repeat", 0.125, dict(seed=77852)),
        ("twice", 0.125, dict(bins=24, per=384)),
        ("long", 0.125, dict(stop=1250)),
    ]:
        run(folder, 6, h, tag, conditions=key, **kw)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    task = sys.argv[2]
    if task.startswith("stack"):
        order = (3, 7, 2, 1, 5, 0, 4, 8, 9, 6)
        key = [(6, 24), (4, 160), (6, 190), (12, 190), (9, 220)]
        for d in map(int, task[5:]):
            run(folder, d, probe="stack", order=order, depth=24, conditions=key)
    elif task.startswith("trio"):
        run(folder, int(task[-1]), probe="trio", order=(8, 9, 6))
    elif task == "refine":
        for h in [0.0625, 0.1]:
            for o in [(8, 9, 6), (9, 6), (0, 9, 6)]:
                for d in [6, 9]:
                    run(
                        folder,
                        d,
                        probe=f"grid{round(1 / h)}" + "".join(map(str, o)),
                        h=h,
                        order=o,
                        conditions=[(6, 190), (12, 190), (6, 24)],
                        per=1024,
                        seed=8436,
                    )
    elif task.startswith("confirm"):
        d = int(task[-1])
        for digit in [8, 0, None]:
            o = (digit, 9, 6) if digit is not None else (9, 6)
            run(
                folder,
                d,
                probe="rep" + "".join(map(str, o)),
                order=o,
                conditions=[(6, 190), (12, 190)],
                per=2048,
                seed=78017,
            )
    elif task.startswith("third"):
        d = int(task[-1])
        for i in (0, 1, 2, 3, 4, 5, 7, 8):
            o = (i, 9, 6)
            run(
                folder,
                d,
                probe="".join(map(str, o)),
                order=o,
                conditions=[(6, 190), (12, 190), (4, 160), (9, 220), (6, 24)],
            )
    elif task.startswith("spare"):
        d = int(task[-1])
        for o in [(0, 9, 6), (1, 9, 6), (9, 1, 6), (9, 6, 0), (9, 6, 1), (0, 9, 6, 8), (8, 9, 6, 0)]:
            run(folder, d, probe="".join(map(str, o)), order=o, conditions=[(6, 190), (12, 190)])
    elif task == "build":
        compile_native(folder)
    elif task == "check":
        compare(folder)
    else:
        run(folder, int(task))
