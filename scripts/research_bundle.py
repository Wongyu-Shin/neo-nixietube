"""Create the small reproducibility download from an explicit source allowlist."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
INCLUDE = [
    "LICENSE",
    "REPRODUCE.md",
    "scripts/research_bundle.py",
    "scripts/rebuild.py",
    "scripts/sources.json",
    "scripts/filters.json",
    "web/public/fonts/PretendardVariable.woff2",
    "web/public/fonts/LICENSE.txt",
    "web/public/lab/p10-comb-request.txt",
    "tests/web/comb.test.ts",
    "scripts/track.mjs",
    "scripts/transit_check.mjs",
    "scripts/transit_paper.mjs",
    "web/public/lab/metal-transit-*.pdf",
    "web/public/optics/transit-*.mp4",
    "tests/web/transit.test.ts",
    "web/public/lab/metal-tilt-basis.csv",
    "tests/web/tilt.test.ts",
    "tests/web/rail.test.ts",
    "tests/web/core.test.ts",
    "web/public/lab/metal-core-*.cir",
    "web/public/lab/metal-core-spice.csv",
    "web/public/lab/metal-core-raw-*.csv",
    "web/public/lab/metal-core-witness.json.gz",
    "web/public/lab/metal-core-examples.csv",
    "web/public/lab/metal-core-sections.csv",
    "web/public/optics/core-*.bin",
    "web/public/optics/core-*.glb",
    "web/public/lab/metal-rail-*.pdf",
    "web/public/lab/metal-rail-probe.csv",
    "web/public/optics/rail-flow.mp4",
    "tests/web/head.test.ts",
    "tests/web/force.test.ts",
    "tests/web/loupe.test.ts",
    "web/public/optics/transit.bin",
    "web/public/optics/loupe-mask-*.webp",
    "web/public/optics/loupe-sideeye-*.webp",
    "web/public/lab/metal-loupe-*.pdf",
    "tests/web/orbit.test.ts",
    "tests/web/settled.test.ts",
    "tests/web/oilview.test.ts",
    "tests/web/memory.test.ts",
    "tests/web/vane.test.ts",
    "tests/web/current.test.ts",
    "tests/web/turn.test.ts",
    "tests/web/oxygen.test.ts",
    "web/public/lab/metal-oxygen.bin",
    "web/public/optics/turn.bin",
    "web/public/optics/comb.bin",
    "web/public/lab/metal-vane-*.cir",
    "web/public/lab/metal-orbit-rest-film.csv",
    "web/public/lab/metal-orbit-rest-shape.csv",
    "web/public/optics/orbit-flow.mp4",
    "web/public/optics/oildrum-flow.mp4",
    "sim/*.py",
    "sim/*.cpp",
    "sim/*.hpp",
    "sim/FINDINGS.md",
    "cad/*.py",
    "web/app/gallium/**/*.json",
    "web/app/gallium/**/*.ts",
    "web/app/planar/**/*.json",
    "web/app/planar/**/*.ts",
    "web/app/prism/**/*.json",
    "web/app/prism/**/*.ts",
    "web/app/study/*.ts",
    "web/app/action-plan/kits.ts",
    "web/public/lab/metal-protocol.txt",
    "web/public/lab/metal-timing.csv",
    "web/public/lab/p10-request.txt",
    "tests/web/experiments.test.ts",
    "tests/web/transient.test.ts",
    "tests/web/rings.test.ts",
    "tests/web/rim.test.ts",
    "tests/web/board.test.ts",
    "tests/web/edge.test.ts",
    "tests/web/ratio.test.ts",
    "tests/web/split.test.ts",
    "web/public/lab/metal-split-input-*.csv",
    "web/public/lab/metal-split-*.cir",
    "tests/web/bounce.test.ts",
    "tests/web/sleeve.test.ts",
    "web/public/lab/metal-bounce-input-*.csv",
    "web/public/lab/metal-bounce-*.cir",
    "web/public/optics/ratio-load.bin",
    "web/public/optics/edge-*.bin",
    "tests/sim/native.cpp",
    "web/app/discharge/model.ts",
    "web/app/barometric/pulse.ts",
    "web/app/barometric/flashes.ts",
    "web/app/action-plan/trials.ts",
    "web/app/nixie/spacing.ts",
    "web/app/viewer/*.ts",
    "tests/web/action-plan.test.ts",
    "tests/web/barometric.test.ts",
    "tests/web/discharge.test.ts",
    "tests/web/starter.test.ts",
    "tests/web/lab.test.ts",
    "cad/path-2-room-temp/parameters.py",
    "cad/path-2-room-temp/cathode_stack.py",
    "cad/path-2-room-temp/anode_mesh.py",
    "cad/path-2-room-temp/bom.yaml",
    "optics/*.py",
    "optics/views.txt",
    "web/app/lab/*.json",
    "web/app/lab/model.ts",
    "web/public/lab/*.svg",
    "web/public/lab/electrodes-*.csv",
    "web/public/lab/electrodes-r4*.stl",
    "web/public/lab/request.txt",
    "web/public/lab/afterglow.py",
    "tests/sim/test_*.py",
]


def bundle():
    path = ROOT / "web/public/lab/research.zip"
    path.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(path, "w") as z:
        for pattern in INCLUDE:
            files = sorted(ROOT.glob(pattern))
            if not files:
                raise FileNotFoundError(pattern)
            for file in files:
                info = ZipInfo(file.relative_to(ROOT).as_posix())
                info.external_attr = 0o100644 << 16
                z.writestr(info, file.read_bytes(), compress_type=ZIP_DEFLATED)
    print(path)


if __name__ == "__main__":
    bundle()
