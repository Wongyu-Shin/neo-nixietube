"""Create the small reproducibility download from an explicit source allowlist."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
INCLUDE = [
    "LICENSE",
    "REPRODUCE.md",
    "scripts/research_bundle.py",
    "sim/*.py",
    "sim/FINDINGS.md",
    "cad/electrodes.py",
    "cad/insert_r4.py",
    "cad/mesh_groups.py",
    "cad/starter.py",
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
    "optics/studio.py",
    "web/app/lab/*.json",
    "web/app/lab/model.ts",
    "web/public/lab/*.svg",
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
