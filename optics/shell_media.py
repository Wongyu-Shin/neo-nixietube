"""Two independently traced elevation sequences and their preview images."""

from bowl_media import pack
import subprocess


def render(directory, dest):
    for tag in ["bowl", "sheet"]:
        frames = [directory / f"shell-{i}-{tag}.png" for i in range(-40, 41)]
        if not all(p.is_file() for p in frames):
            raise FileNotFoundError(f"Missing angular view for {tag}")
        pack(frames, dest / f"shell-{tag}.bin")
        subprocess.run(
            [
                "cwebp",
                "-quiet",
                "-q",
                "95",
                frames[52],
                "-o",
                dest / f"shell-{tag}-12.webp",
            ],
            check=True,
        )
