"""Rebuild public tables and machine drawings from this checkout. See README.md."""

import argparse
from hashlib import sha256
from pathlib import Path
import shutil
import subprocess
import sys

import numpy as np
from . import DATA, PHOTO, PLANS, ROOT


def compute(name, *args):
    subprocess.run([sys.executable, "-m", "workshop." + name, *map(str, args)], cwd=ROOT, check=True)


def contact(path):
    compute("releasetraces", path)
    compute("contactpath")
    compute("interface")
    compute("contactforce")
    compute("contactsignal")
    compute("contactprint")
    compute("icepail")
    compute("pailcircuit")
    compute("pailprint")


def geometry(path):
    compute("choose", path)
    compute("choose", path / "tilt", "--tilt")
    compute("compare", path)
    compute("design", path)
    compute("stack")
    compute("cell", path)
    compute("triple", path, "8")
    compute("crown", path)
    for name in ("push", "caliper", "sheets", "insert", "dotgrid"):
        compute(name)


def collision_tables(source, folder):
    # Read numeric literals with the pinned parser. Never run the input file.
    from sim.neon_data import CHECK, cross_sections

    if sha256(source.read_bytes()).hexdigest() != CHECK["nx-gassource.txt"]:
        raise ValueError("Expected the PyGasMix input in scripts/sources.json")
    folder.mkdir(exist_ok=True, parents=True)
    data, loss = cross_sections(source, np.arange(70001) * 0.01, True)
    data.tofile(folder / "wide.bin")
    loss.tofile(folder / "loss.bin")


def gas(path):
    folder = path / "gas"
    collision_tables(path / "nx-gassource.txt", folder)
    for task in (
        "build",
        "6",
        "9",
        "check",
        "stack69375",
        "stack04812",
        "spare6",
        "spare9",
        "third6",
        "third9",
        "confirm6",
        "confirm9",
        "refine",
        "trio6",
        "trio9",
    ):
        compute("response", folder, task)
    compute("fieldcheck", folder)
    guard = folder / "guard"
    guard.mkdir(exist_ok=True)
    for file in ("wide.bin", "loss.bin", "laplace.so", "avalanche.so"):
        shutil.copyfile(folder / file, guard / file)
    compute("frame", folder)
    from . import frame

    for test in (frame.fixed, frame.wide, frame.remaining, frame.twin, frame.threshold):
        test(folder)
    compute("gasreport", folder)


def column(path):
    for module in ("swirlcheck", "columnreport", "charge", "cradle", "witness", "pattern"):
        compute(module)
    from .cradle import mesh
    from .columnreport import film

    mesh(path)
    film(path)


def flow(path):
    compute("flowreport", path / "flow")


def optics(path):
    compute("ribbon", path)
    compute("optcheck", path)
    compute("optplate")


def waves(path):
    compute("ripplecheck")
    compute("ripplescan")


def beat(path):
    compute("pulsecheck", path / "beat")
    compute("pod")


def helium(path):
    folder = path / "helium"
    compute("hestudy", folder, path)
    compute("heflat", folder)
    compute("hereport", folder)
    compute("pickup")
    compute("glasscheck")


def vessel(path):
    compute("poleseek")
    compute("poleflow", path / "poleflow", 20, 32, 48, 64, 80, 96)
    compute("poleresult", path / "poleflow")
    compute("poleprobe")
    compute("poleparts", path)
    compute("poleplan")


def rock(path):
    compute("rockstudy", path)
    compute("lateral")
    compute("sideprint")


def orbit(path):
    compute("orbitstudy", path)
    compute("orbitfield")
    compute("tworows")
    compute("orbitpaths")
    compute("orbitpull", path)
    compute("bandprint")


def liner(path):
    compute("linedata", path)
    compute("lineprint")


def clearance(path):
    compute("clearance", path)


def bottle(path):
    compute("bore", path)
    compute("retune", path)
    compute("bottleprint")


def sole(path):
    compute("sole", path)
    compute("solefield", path)
    compute("solewire")
    compute("soleprint")


def single(path):
    compute("nozzle")
    for name in (
        "singlescan",
        "singleruns",
        "singlereport",
        "singleload",
        "singlelift",
        "singleq",
        "singletiming",
    ):
        compute(name, path)


def fiber(path):
    from concurrent.futures import ThreadPoolExecutor
    import os

    from sim.neon_data import CHECK
    from .helium import source, REF
    from .stemtrials import GROUPS
    from .wetcharge import TRACES

    source(path / "nx-gassource.txt", CHECK["nx-gassource.txt"])
    source(path / "he-ref.txt", REF)
    # Each group has distinct output files. Finish all motion runs before
    # reading the trajectories used by the surface-charge histories.
    with ThreadPoolExecutor(max_workers=int(os.environ.get("STEM_WORKERS", "3"))) as pool:
        for task, parts in (("stemtrials", GROUPS), ("wetcharge", TRACES)):
            jobs = [pool.submit(compute, task, path, part) for part in parts]
            for job in jobs:
                job.result()
    compute("stemvolume", path)
    compute("stemreport", path)
    compute("stemreport", path, "fields")
    compute("stemoptics")
    compute("stemgas", path)
    compute("stemavalanche", path)
    compute("stemchance", path)
    compute("fiberprint")


def sectors(path):
    compute("sectorstudy", path)
    compute("sectorcharge", path)


def cup(path):
    compute("worklimit", path)
    compute("basepulse", path)
    compute("cupcharge", path)


def gauge(path):
    compute("gauge", path)


def coin(path):
    compute("probeform", path)
    compute("coin")
    compute("coincases", path)
    compute("coinprint")


def probe(path):
    compute("probereport")
    compute("probetest", path)
    compute("probeform", path)
    compute("spirals")
    compute("probeprint")


def wall(path):
    compute("wallstudy")
    compute("wallplan")


def swing(path):
    compute("pendulum")
    compute("stand", path)
    compute("swingprint")


if __name__ == "__main__":
    stages = {
        fn.__name__: fn
        for fn in [
            contact,
            geometry,
            gas,
            column,
            flow,
            optics,
            waves,
            beat,
            swing,
            helium,
            wall,
            vessel,
            rock,
            orbit,
            liner,
            clearance,
            bottle,
            probe,
            coin,
            sole,
            single,
            gauge,
            cup,
            sectors,
            fiber,
        ]
    }
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=stages)
    parser.add_argument("work", type=Path, help="Scratch directory for this particular experiment")
    args = parser.parse_args()
    work = args.work.resolve()
    for directory in (work, PLANS, DATA, PHOTO):
        directory.mkdir(exist_ok=True, parents=True)
    stages[args.stage](work)
