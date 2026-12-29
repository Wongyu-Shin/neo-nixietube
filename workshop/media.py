"""Regenerate the published Cycles stills, GLBs and silent engineering movies."""

from pathlib import Path
from argparse import ArgumentParser
import subprocess
import shutil
from PIL import Image
from . import PHOTO, PLANS

# Object, view, image height, sample ceiling, and optional states
PLATES = [
    ("pail", "hero", 1280, 224),
    ("pail", "open", 1012, 208),
    ("coupon", "hero", 1232, 256),
    ("coupon", "aperture", 1040, 192),
    ("coupon", "open", 1120, 224),
    ("coupon", "gap", 1060, 256),
    ("coupon", "pressed", 872, 224),
    ("coupon", "leaving", 872, 224),
    ("fiber", "hero", 1620, 256, [0]),
    ("fiber", "mount", 1000, 224, [0]),
    ("fiber", "side", 1020, 256, [75]),
    ("fiber", "studio", 512, 256, [0]),
    ("fiber", "film", 780, 208, [0]),
    *[("fiber", f"check{a}", 840, 32, [25, 73]) for a in (8, 24, 42, 62)],
    *[("fiber", f"scope{a}", 840, 224, [25, 73]) for a in (8, 24, 42, 62)],
    ("gauge", "hero", 1380, 224, [1]),
    ("gauge", "front", 840, 192, [0, 1, 2]),
    ("gauge", "probe", 960, 176),
    ("gauge", "mark", 920, 192),
    ("cup", "hero", 1480, 224, [0]),
    ("cup", "rim", 1000, 208, [12]),
    ("cup", "aperture", 1160, 208, [24]),
    ("sectors", "film", 800, 224, [0]),
    ("sectors", "dark0", 800, 224, [12, 24, 36]),
    ("single", "studio", 512, 256, [0]),
    ("cup", "studio", 512, 256, [0]),
    ("single", "hero", 1640, 264, [12]),
    ("single", "glass", 1176, 224, [21]),
    ("single", "side", 920, 224, [8]),
    ("single", "dark0", 800, 224, [12, 24, 36]),
    *[("single", f"film{i}", 800, 224, [0]) for i in range(4)],
    ("sole", "paper", 1290, 156),
    ("sole", "inside", 1150, 148),
    ("sole", "detail", 1100, 184),
    ("sole", "slot", 982, 152),
    ("sole", "back", 990, 128),
    ("sole", "stack", 1190, 144),
    ("sole", "seat", 985, 144),
    ("coin", "main", 1216, 144),
    ("coin", "mark", 828, 160),
    ("coin", "raised", 990, 148),
    ("probe", "main", 1320, 172),
    ("probe", "solo", 1130, 128),
    ("probe", "edge", 1050, 168),
    ("probe", "raised", 1100, 144),
    ("probe", "former", 1000, 128),
    ("probe", "spiral", 1170, 204),
    ("probe", "turns", 1140, 192),
    ("three", "glass", 1190, 110),
    ("three", "pilot", 1220, 118, [6, 9]),
    ("bank", "hero", 1260, 104, range(-1, 10)),
    ("bank", "ends", 1080, 128),
    ("bank", "glass", 1320, 120),
    ("cards", "tilt", 1152, 100),
    ("pair", "wide", 1240, 100),
    ("pair", "pilot", 1160, 104, [6]),
    ("jig", "form", 1180, 100, [1, 5]),
    ("jig", "press", 1280, 96, [0, 15, 30]),
    ("jig", "press", 760, 36, [i for i in range(31) if i % 15]),
    ("scan", "zero", 1400, 40, range(10)),
    ("scan", "coupon", 1400, 40, [10, 14, 18]),
    ("scan", "shift", 1400, 40, [5]),
    ("scan", "bent", 1400, 40, [4]),
    ("scan", "strong", 1400, 40, [3]),
    ("matrix", "array", 1110, 120),
    ("matrix", "layers", 990, 96),
    ("matrix", "sheet", 980, 108),
    ("rim", "glass", 1080, 112),
    ("rim", "pilot", 960, 110, [3]),
    ("column", "front", 1664, 104),
    ("column", "wall", 1344, 88),
    ("column", "open", 992, 96),
    ("column", "macro", 1024, 96, [0]),
    ("column", "macro", 992, 96, [24]),
    ("rig", "rig", 1192, 96),
    ("rig", "lift", 906, 96, [0, 4, 8, 12]),
    ("rig", "parts", 1010, 96, [1]),
    ("rig", "loop", 992, 96),
    ("rig", "measure", 1100, 88, [0, 10]),
    ("rock", "dusk", 1120, 220, [66, 42]),
    ("rock", "night", 1520, 220, [66]),
    ("rock", "study", 1120, 220, [66]),
    ("rock", "film", 800, 192, [0]),
    ("orbit", "night", 1520, 220, [18]),
    ("orbit", "edge", 1120, 220, [18, 42]),
    ("orbit", "film", 800, 224, [0]),
    ("bottle", "full", 1460, 176),
    ("bottle", "through", 1110, 160),
    ("liner", "full", 1380, 144),
    ("liner", "seam", 1100, 156),
    ("lateral", "wide", 1050, 156),
    ("lateral", "track", 1280, 120, [0, 85, -85]),
    ("rod", "front", 1536, 176),
    ("rod", "silver", 1180, 220),
    ("rod", "bare", 1180, 136),
    ("rod", "pack", 1230, 124),
    ("rod", "test", 1350, 134),
    ("rod", "eye", 1100, 132, [0, 650]),
    ("scope", "wide", 1380, 102),
    ("scope", "front", 1430, 110),
    ("scope", "close", 1080, 120),
    ("scope", "eye", 912, 152, [0, 1060, 81, -420]),
    ("swing", "wide", 1600, 116),
    ("swing", "pack", 1100, 108),
    ("swing", "rig", 1240, 110),
    ("swing", "side", 920, 96, [0, 384]),
    ("swing", "mirror", 920, 96, [0, -384]),
    ("mock", "parts", 1060, 88),
    ("mock", "roll", 1060, 96),
    ("beat", "front", 1544, 128, [48, 108, 168]),
    ("beat", "section", 1092, 108, [48, 168]),
    ("beat", "macro", 966, 128, [14, 48, 134, 166]),
    ("wave", "section", 1176, 88, [0]),
    ("wave", "spread", 906, 88, [0]),
    ("wave", "macro", 724, 68, [0, 180]),
    ("paper", "parts", 960, 67, [0]),
    ("paper", "view", 840, 56, [0, 1]),
    ("paper", "source", 784, 48, [0]),
    ("relay", "portrait", 1472, 104, [96]),
    ("relay", "crop", 900, 88, [0, 72, 96]),
    ("column", "film", 832, 56, [0]),
    ("relay", "film", 864, 64, [0]),
]
MODELS = [
    "pail",
    "coupon",
    "fiber",
    "gauge",
    "cup",
    "sectors",
    "single",
    "sole",
    "coin",
    "probe",
    "pair",
    "bank",
    "cards",
    "three",
    "matrix",
    "rim",
    "column",
    "rig",
    "paper",
    "relay",
    "wave",
    "beat",
    "mock",
    "swing",
    "scope",
    "rod",
    "rock",
    "orbit",
    "lateral",
    "liner",
    "bottle",
]


def jobs(selection):
    for kind, view, h, samples, *states in PLATES:
        if selection and kind not in selection:
            continue
        for i in states[0] if states else [-1]:
            yield kind, view, i, h, samples
    for kind in MODELS:
        if not selection or kind in selection:
            yield kind, "glb", -1, 900, 0


def convert(path, names, models):
    PHOTO.mkdir(parents=True, exist_ok=True)
    for stem in names:
        with Image.open(path / (stem + ".png")) as img:
            target = PHOTO / (stem.replace("--1", "") + ".webp")
            q = (
                96
                if stem.startswith(("scan-", "scope-eye", "rod-eye", "lateral-track", "fiber-check"))
                else (85 if stem.startswith("jig-press") else 91)
            )
            img.convert("RGB").save(target, quality=q, method=6)
    for name in models:
        shutil.copyfile(path / (name + ".glb"), PHOTO / (name + ".glb"))


def movie(path, kind="column", target="vortex"):
    count = 96 if kind in ("rock", "orbit", "sectors", "fiber") or kind.startswith("single") else 216
    frames = [path / f"{kind}-film-{i}.png" for i in range(count)]
    for frame in frames:
        with Image.open(frame) as img:
            img.verify()
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-framerate",
            "24",
            "-i",
            str(path / f"{kind}-film-%d.png"),
            "-frames:v",
            str(count),
            "-an",
            "-vcodec",
            "libx264",
            "-crf",
            "15",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "slow",
            "-movflags",
            "+faststart",
            str(PHOTO / f"{target}.mp4"),
        ],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-framerate",
            "24",
            "-i",
            str(path / f"{kind}-film-%d.png"),
            "-frames:v",
            str(count),
            "-an",
            "-c:v",
            "libvpx-vp9",
            "-row-mt",
            "1",
            "-tile-columns",
            "2",
            "-threads",
            "6",
            "-g",
            "48",
            "-b:v",
            "0",
            "-crf",
            "21",
            "-pix_fmt",
            "yuv420p",
            str(PHOTO / f"{target}.webm"),
        ],
        check=True,
    )


def commands(path, selection, blender):
    # Bitmap textures are obtained from the exact A4 sheets used in the camera tool.
    path.mkdir(parents=True, exist_ok=True)
    for kind, sheet in (
        ("jig", "bend"),
        ("scan", "photo"),
        ("mock", "pod"),
        ("gauge", "gauge"),
        ("probe", "probe"),
        ("coin", "coin"),
    ):
        if not selection or kind in selection:
            subprocess.run(
                [
                    "pdftoppm",
                    "-singlefile",
                    "-scale-to",
                    "5000",
                    "-png",
                    PLANS / f"{sheet}.pdf",
                    path / f"sheet-{sheet}",
                ],
                check=True,
            )
    for kind in sorted({q[0] for q in jobs(selection)}):
        tasks = [":".join(map(str, job)) for job in jobs([kind])]
        subprocess.run(
            [
                blender,
                "-b",
                "--factory-startup",
                "-t",
                "7",
                "--python-exit-code",
                "1",
                "-P",
                Path(__file__).with_name("studio.py"),
                "--",
                path,
                *tasks,
            ],
            check=True,
        )


def publish(path, selection=()):
    tasks = list(jobs(selection))
    names = [
        f"{k}{v[-1]}-film-{i}" if k == "single" and v.startswith("film") else f"{k}-{v}-{i}"
        for k, v, i, h, n in tasks
        if v not in ("glb", "studio")
    ]
    models = [k for k, v, *_ in tasks if v == "glb"]
    if "single" in models:
        from .singlelight import CONTROL, publish as track

        names.extend(f"single0-film-{j}" for j in CONTROL)
        track(path)
    if "sectors" in models:
        from .sectorlight import CONTROL, publish as measure_sectors

        names.extend(f"sectors-film-{j}" for j in CONTROL)
        measure_sectors(path)
    if "fiber" in models:
        names.extend(f"fiber-film-{j}" for j in (25, 73))
    convert(path, names, models)
    if "fiber" in models:
        from .stemoptics import calibrate

        calibrate(path)
    for k, v, *_ in tasks:
        if v == "studio":
            name = k + "-studio.hdr"
            shutil.copyfile(path / name, PHOTO / name)
        if k == "single" and v.startswith("film"):
            movie(path, k + v[-1], k + v[-1])
        if v == "film":
            movie(path, k, "vortex" if k == "column" else k)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["render", "publish"])
    parser.add_argument("folder", type=Path)
    parser.add_argument("--blender", default="blender")
    parser.add_argument("--only", nargs="+", choices=sorted({q[0] for q in PLATES}))
    opts = parser.parse_args()
    if opts.action == "render":
        commands(opts.folder.resolve(), opts.only, opts.blender)
    else:
        publish(opts.folder.resolve(), opts.only)
