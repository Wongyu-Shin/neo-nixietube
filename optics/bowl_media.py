"""Bundle independently decodable path-traced images for latency-free seeking."""

from pathlib import Path
import struct
import subprocess
import tempfile

CLOCK = (27, 123)


def frames(directory, tag):
    lo, hi = {"spin": (-30, 30), "roll": CLOCK, "past": (0, 150), "combined": (0, 150)}[
        tag
    ]
    return [directory / f"bowl-{j}-{tag}.png" for j in range(lo, hi + 1)]


def pack(files, dest):
    offsets = [0]
    bodies = []
    for image in files:
        data = subprocess.check_output(
            ["cwebp", "-quiet", "-q", "94", image, "-o", "-"]
        )
        assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        bodies.append(data)
        offsets.append(offsets[-1] + len(data))
    dest.write_bytes(
        b"NBL1"
        + struct.pack(f"<{len(offsets) + 1}I", len(files), *offsets)
        + b"".join(bodies)
    )


def ticks(n):
    return (5 * n + 1) // 4


def render(directory, dest):
    for tag in ["spin", "roll", "past", "combined"]:
        files = frames(directory, tag)
        if any(not f.is_file() for f in files):
            raise FileNotFoundError(f"Incomplete Cycles sequence {tag}")
        pack(files, dest / f"bowl-{tag}.bin")
    # Each 500 Hz exposure interval lasts 40 ms at 20x time expansion. Hold
    # the previous projection during skipped ticks. No motion interpolation.
    with tempfile.TemporaryDirectory() as tmp:
        k = 0
        for i, source in enumerate(frames(directory, "roll"), CLOCK[0]):
            for _ in range(ticks(i + 1) - ticks(i) if i < CLOCK[1] else 1):
                (Path(tmp) / f"{k:04d}.png").symlink_to(source.resolve())
                k += 1
        assert k == 121
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-y",
                "-loglevel",
                "error",
                "-framerate",
                "25",
                "-i",
                Path(tmp) / "%04d.png",
                "-frames:v",
                str(k),
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "slow",
                "-crf",
                "15",
                "-g",
                "10",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                dest / "bowl-roll.mp4",
            ],
            check=True,
        )

    # Same states as the data viewer. Each input was calculated independently.
    for tag in ["past", "combined"]:
        for k in (75, 150):
            subprocess.run(
                [
                    "cwebp",
                    "-quiet",
                    "-q",
                    "95",
                    directory / f"bowl-{k}-{tag}.png",
                    "-o",
                    dest / f"bowl-{tag}-{k}.webp",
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
            "50",
            "-i",
            directory / "bowl-%d-past.png",
            "-framerate",
            "50",
            "-i",
            directory / "bowl-%d-combined.png",
            "-filter_complex",
            "hstack=inputs=2",
            "-frames:v",
            "151",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "15",
            "-g",
            "12",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            dest / "bowl-drive.mp4",
        ],
        check=True,
    )
