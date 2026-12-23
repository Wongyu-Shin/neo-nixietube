"""Independent full-cell solves, checkpointed by geometry, material and code revision."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, replace
from functools import lru_cache
from pathlib import Path
import hashlib
import json
import subprocess
import sys
from .core_mesh import Sample
from .core_runs import SPAN, KINDS, revision
from .stagger_field import pair, inspect


@lru_cache(maxsize=1)
def solver_id():
    return hashlib.sha256(
        Path(__file__).with_name("stagger_field.py").read_bytes() + revision().encode()
    ).hexdigest()


def geometry():
    for d in range(4, 21, 2):
        for c in range(13):
            for x in (-30.0, 30.0):
                yield pair(c, d, x)


def motion():
    for kind in KINDS:
        for x in SPAN:
            yield pair(x=x, kind=kind)


def audit():
    for kind in KINDS:
        for x in (-30.0, 30.0):
            for p in [
                dict(h=0.3),
                dict(h=0.17, ratio=1.6),
                dict(h=0.12, ratio=1.55),
                dict(h=0.19, ratio=1.5),
                dict(depth=0.6),
                dict(depth=2.0),
                dict(wall=4.6),
                dict(wall=9.0),
                dict(box=1.15),
                dict(box=1.35),
                dict(moving=False),
            ]:
                yield pair(x=x, kind=kind, **p)
            yield pair(c=-5, x=x, kind=kind)
            for c in (0, 5):
                for d in (10, 20):
                    yield pair(c, d, x, kind=kind)
            for s in (-1, 1):
                for t in (-1, 1):
                    for key, amp in [
                        ("core_z", 0.08),
                        ("eccentric", 0.07),
                        ("centre", 0.50),
                        ("opening", 1.0),
                    ]:
                        a, b = pair(x=x, kind=kind)
                        yield (
                            replace(a, **{key: getattr(a, key) + s * amp}),
                            replace(b, **{key: getattr(b, key) + t * amp}),
                        )
            for n in (28, 29, 31, 32):
                yield pair(x=n if x > 0 else -n, kind=kind)


STAGES = dict(geometry=geometry, motion=motion, audit=audit)


def replay(a, b):
    return a.x in (0.0, 7.0, 30.0) and (a, b) == pair(x=a.x, kind=a.kind)


def request(a, b):
    return [asdict(a), asdict(b), replay(a, b)]


def path(root, a, b):
    key = json.dumps([solver_id(), *request(a, b)], sort_keys=True)
    return root / (hashlib.sha256(key.encode()).hexdigest()[:24] + ".json")


def read(root, a, b):
    entry = json.loads(path(root, a, b).read_text())
    if entry.pop("request") != request(a, b) or ("direct" in entry) != replay(a, b):
        raise ValueError("wrong solve")
    return entry


def case(root, a, b):
    if path(root, a, b).exists():
        read(root, a, b)
        return
    subprocess.run(
        [
            sys.executable,
            "-m",
            "sim.stagger_runs",
            str(root),
            "--case",
            json.dumps(request(a, b)),
        ],
        check=True,
        timeout=320,
    )


def sweep(root, stages, jobs):
    root.mkdir(parents=True, exist_ok=True)
    items = list(dict.fromkeys(p for k in stages for p in STAGES[k]()))
    failed = []
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        tasks = [pool.submit(case, root, a, b) for a, b in items]
        for n, (p, t) in enumerate(zip(items, tasks), 1):
            try:
                t.result()
            except (ValueError, subprocess.SubprocessError) as e:
                failed.append(p)
                print("failed", p, e, flush=True)
            if n % 10 == 0 or n == len(tasks):
                print(n, len(tasks), "errors", len(failed), flush=True)
    if failed:
        raise RuntimeError(failed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("work", type=Path)
    parser.add_argument("stages", nargs="*")
    parser.add_argument("--jobs", type=int, default=1)
    parser.add_argument("--case", help=argparse.SUPPRESS)
    opts = parser.parse_args()
    if opts.case:
        spec = json.loads(opts.case)
        a, b = map(lambda p: Sample(**p), spec[:2])
        r = inspect(a, b, spec[2])
        dest = path(opts.work, a, b)
        temp = dest.with_suffix(".tmp")
        temp.write_text(
            json.dumps(dict(request=spec, **r), separators=(",", ":"), allow_nan=False)
        )
        temp.replace(dest)
    else:
        sweep(opts.work, opts.stages or list(STAGES), opts.jobs)
