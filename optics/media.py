"""Encode ray-traced images for the static site. Requires cwebp and ffmpeg."""

import json
from pathlib import Path
import subprocess
import sys


def assets(directory, kind):
    dest = Path("web/public/optics")
    dest.mkdir(parents=True, exist_ok=True)
    main = "8" if kind == "p10" else "1"
    if kind == "bubble":
        photos = [
            ("40", view)
            for view in (
                "room",
                "open",
                "front",
                "slot",
                "macro",
                "white",
                "bands",
                "metal",
                "edge",
                "reflect",
            )
        ]
    elif kind in ("quiet","coin"):
        photos=[("0",v) for v in (("whole","open","macro","bare") if kind=="quiet" else ("bare","copper","rear"))]
    elif kind in ("loupe", "head", "tilt", "rail", "core", "stagger", "peel", "cups", "bowl", "shell"):
        photos = [
            (n,v) for row in Path("optics/views.txt").read_text().splitlines()
            if row.startswith(kind + " ")
            for _,_,_,n,v in [row.split()] if v not in ("glb","movie","probe","film")
        ]
    elif kind == "transit":
        photos=[("1430","whole"),("5800","detail")]+[(str(x),"face") for x in (0,900,1430,5800)]
    elif kind == "turn":
        photos=[("3400","whole"),("5600","detail")]+[(str(x),"face") for x in (0,1713,5000,5633)]
    elif kind == "vane":
        photos = [("0", v) for v in ("whole","copper","rear","open","macro")]+[("30",v) for v in ("whole","bare")]
    elif kind == "through":
        photos = [("45", "whole"), ("45","open")]+[(z,"profile") for z in ("25","45","65")]
    elif kind == "memory":
        photos = [("28800", v) for v in ("open","face","whole")]
    elif kind == "settled":
        photos = [
            ("0", "profile"),
            ("60", "profile"),
            ("28800", "profile"),
            ("28800", "whole"),
            ("28800", "detail"),
        ]
    elif kind == "oildrum":
        photos = [("1200", v) for v in ("front", "face", "pair")]
    elif kind == "orbitpair":
        photos = [("120", v) for v in ("pair", "open", "vent", "front", "face")]
    elif kind == "orbit":
        photos = [("105", v) for v in ("front", "open", "macro", "face", "side", "air")]
    elif kind == "annular":
        photos = [("20", v) for v in ("front", "open", "macro", "copper", "rear")]
    elif kind == "sleeve":
        photos = [("20", v) for v in ("front", "open", "macro")]
        photos += [("140", "aperture"), ("320", "side")]
    elif kind == "bounce":
        photos = [("20", v) for v in ("front", "open", "macro", "near", "inside")]
        photos += [("320", "side")]
    elif kind == "split":
        photos = [("28", v) for v in ("front", "open", "macro", "side", "posts")]
        photos += [(str(v), "track") for v in (0, 12, 20, 28)]
    elif kind == "board":
        photos = [("108", v) for v in ("front", "open", "side", "macro", "rear")]
        photos += [(str(i), "rim") for i in range(4)]
    elif kind == "rings":
        photos = [("30", "front"), ("30", "open"), ("30", "macro")] + [
            (str(n), "side") for n in (20, 25, 30)
        ]
    elif kind == "bridge":
        photos = [
            ("3", "front"),
            ("3", "open"),
            ("3", "macro"),
            ("9", "macro"),
            ("3", "side"),
            ("3", "mask"),
            ("3", "rest"),
            ("3", "bare"),
            ("3", "blank"),
            ("3", "noise"),
            ("3", "target"),
            ("3", "zero"),
            ("3", "faint"),
            ("3", "resting"),
        ]
    elif kind == "pulse":
        photos = [(str(i), "macro") for i in range(16)] + [("5", "side"), ("5", "long")]
    elif kind == "patch":
        photos = [
            ("0", "front"),
            ("0", "dark"),
            ("0", "macro"),
            ("6", "macro"),
            ("7", "macro"),
            ("6", "side"),
            ("10", "long"),
            ("14", "long"),
        ]
    elif kind == "flare":
        photos = [(str(n), "macro") for n in (1, 6, 11, 16)]
        photos.extend(
            [
                ("6", "front"),
                ("6", "open"),
                ("6", "dark"),
                ("6", "side"),
                ("16", "side"),
            ]
        )
    elif kind == "comb":
        photos = [("6","desk"),("3","night"),("4","face"),("8","detail"),("-1","open"),("-1","spring")]
    elif kind == "emitter":
        photos = [(str(n), "macro") for n in (1, 3, 4, 6, 20, 30)] + [
            ("4", v) for v in ("front", "close", "room")
        ]
    elif kind == "pressure":
        photos = [("1", v) for v in ("open", "front", "macro", "side", "slot")]
    elif kind == "reader":
        photos = [("1", v) for v in ("open", "front", "macro", "pads")]
    elif kind == "mirror":
        photos = [("1", v) for v in ("open", "front", "macro", "side")]
    elif kind == "bench":
        photos = [("1", v) for v in ("front", "side", "macro", "room")]
    elif kind == "fixture":
        photos = [(str(i), "front") for i in range(7)] + [("4", "macro")]
    elif kind == "single":
        photos = [("6", v) for v in ("front", "side", "dry")]
        photos.extend(
            (str(v), view) for v in range(0, 19, 3) for view in ("macro", "plain")
        )
    elif kind == "prism":
        photos = [("78", "front"), ("-1", "front"), ("125", "macro"), ("112", "side")]
    else:
        photos = [(main, v) for v in ("front", "side", "macro", "open")] + [
            ("-1", "front")
        ]
        if kind == "p10":
            photos.extend((str(i), "front") for i in range(10) if str(i) != main)
        if kind == "gallium":
            photos.append(("12", "join"))
    if kind in ("p10", "prism", "gallium"):
        photos.extend(
            [
                ("78" if kind == "prism" else main, "room"),
                ("125" if kind == "prism" else main, "close"),
            ]
        )
    for num, view in photos:
        src = directory / f"{kind}-{num}-{view}.png"
        name = (
            kind
            + "-"
            + (
                num
                if view == "front" and num != "-1"
                else "off"
                if num == "-1"
                else view
            )
        )
        if kind in ("bubble","comb"):
            name = kind + "-" + view
        if kind == "emitter":
            name = kind + "-" + (num if view == "macro" else view)
        if kind in (
            "patch",
            "bridge",
            "pulse",
            "rings",
            "board",
            "split",
            "bounce",
            "sleeve",
            "annular",
            "orbit",
            "orbitpair",
            "oildrum",
            "settled",
            "through",
            "memory",
            "vane",
            "quiet",
            "coin",
            "turn",
            "transit",
            "loupe",
            "head",
            "tilt",
            "rail",
            "core",
            "stagger",
            "peel",
            "cups",
            "bowl",
            "shell",
        ):
            name = f"{kind}-{view}-{num}"
        if kind == "flare":
            name = "flare-" + view + ("-" + num if view in ("macro", "side") else "")
        if kind == "single":
            name = "single-" + view + ("-" + num if view in ("macro", "plain") else "")
        subprocess.run(
            [
                "cwebp",
                "-quiet",
                *(
                    ["-lossless"]
                    if kind == "loupe" and view in {"mask","sideeye"}
                    or kind == "bridge"
                    and view in {"blank", "noise", "target", "zero", "faint", "resting"}
                    else []
                ),
                "-q",
                "95",
                "-alpha_q",
                "100",
                src,
                "-o",
                dest / (name + ".webp"),
            ],
            check=True,
        )
    if kind == "shell":
        from shell_media import render
        render(directory, dest)
    if kind == "bowl":
        from bowl_media import render
        render(directory, dest)
    if kind == "loupe":
        frames = directory / "loupe-stroke"
        if not all((frames / f"{i:03d}.png").is_file() for i in range(149)):
            raise FileNotFoundError(frames)
        subprocess.run(["ffmpeg","-hide_banner","-y","-loglevel","error",
            "-framerate","25","-i",frames/"%03d.png","-frames:v","149",
            "-an","-c:v","libx264","-preset","slow","-crf","14","-g","5","-pix_fmt","yuv420p",
            "-movflags","+faststart",dest/"loupe-stroke.mp4"],check=True)
    if kind=="transit":
        info=json.loads(Path("web/app/gallium/transit-poses.json").read_text())
        for tag in ("held","free"):
            frames=directory/("transit-"+tag)
            n=info[tag]["frames"]
            if not all((frames/f"{i:03d}.png").is_file() for i in range(n)):
                raise FileNotFoundError(frames)
            subprocess.run(["ffmpeg","-hide_banner","-y","-loglevel","error",
                "-framerate","25","-i",frames/"%03d.png","-frames:v",str(n),
                "-an","-c:v","libx264","-preset","slow","-crf","14","-g","5","-pix_fmt","yuv420p",
                "-movflags","+faststart",dest/("transit-"+tag+".mp4")],check=True)
    if kind in ("orbit", "oildrum", "turn", "rail"):
        frames = directory / {"orbit":"wheel","oildrum":"oil","turn":"turn","rail":"rail-stroke"}[kind]
        expected = 121 if kind == "rail" else 166 if kind == "turn" else (
            147
            if kind == "orbit"
            else len(
                json.loads(Path("web/app/gallium/orbit-oil-view.json").read_text())[
                    "poses"
                ]
            )
        )
        assert all((frames / f"{i:03d}.png").is_file() for i in range(expected))
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-y",
                "-loglevel",
                "error",
                "-framerate",
                "25" if kind in ("turn","rail") else "20",
                "-i",
                frames / "%03d.png",
                "-frames:v",
                str(expected),
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "slow",
                "-crf",
                "15",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                dest / (kind + "-flow.mp4"),
            ],
            check=True,
        )
        subprocess.run(
            [
                "cwebp",
                "-quiet",
                "-q",
                "95",
                frames / "000.png",
                "-o",
                dest / (kind + "-start.webp"),
            ],
            check=True,
        )
    if kind in ("gallium", "prism", "bubble"):
        metal = kind == "gallium"
        src = directory / (
            "motion" if metal else "rise" if kind == "bubble" else "frames"
        )
        filename = (
            "gallium/fusion"
            if metal
            else "prism/bubble"
            if kind == "bubble"
            else "prism/flow"
        )
        table = json.loads(Path("web/app/" + filename + ".json").read_text())
        rate = 20 if metal else 12 if kind == "bubble" else int(table["fps"])
        expected = 91 if kind == "bubble" else len(table["frames"])
        assert all((src / f"{i:03d}.png").is_file() for i in range(expected))
        subprocess.run(
            [
                "cwebp",
                "-quiet",
                *(
                    ["-lossless"]
                    if kind == "loupe" and view in {"mask","sideeye"}
                    or kind == "bridge"
                    and view in {"blank", "noise", "target", "zero", "faint", "resting"}
                    else []
                ),
                "-q",
                "94",
                src / "000.png",
                "-o",
                dest / (kind + "-start.webp"),
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-y",
                "-loglevel",
                "error",
                "-framerate",
                str(rate),
                "-i",
                src / "%03d.png",
                "-frames:v",
                str(expected),
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "slow",
                "-crf",
                "16",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                dest / (kind + "-flow.mp4"),
            ],
            check=True,
        )


if __name__ == "__main__":
    for k in sys.argv[2:] or ("p10", "prism", "gallium"):
        assets(Path(sys.argv[1]), k)
