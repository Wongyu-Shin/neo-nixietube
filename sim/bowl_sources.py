"""Read the published movies directly from local files. Keep originals outside the site.

81..83 are Joshipura et al. 10.1021/acsami.8b13099 S1, S2 and SI.
91..94 are Chen & Lee 10.1021/acsami.9b12493 S1..4.
An index i always refers to presentation order starting at 0.
"""

from pathlib import Path
import hashlib
import subprocess

import numpy as np

FILES = {
    81: (
        "am8b13099_si_001.avi",
        7449251,
        13788287,
        "72cf2b48677f3458eaf5d603efedbf744acf92d90702a96a6ff7b662a0ff1ca1",
    ),
    82: (
        "am8b13099_si_002.avi",
        7449248,
        13788284,
        "5822dba3ac23b9a0c606aefc1f9721188e6cd3468f2e353661d5aedc5510cc23",
    ),
    83: (
        "am8b13099_si_003.pdf",
        7449245,
        13788281,
        "df5ed43bb0dae791791dea2bd2d45db9c1e8a098b1df9d14ae6679a1b691a860",
    ),
    91: (
        "am9b12493_si_001.mp4",
        9817172,
        17610566,
        "6586e8ec2ad58f85ac13a790f5b8e5d34f71191d28edd8479667c431f868b485",
    ),
    92: (
        "am9b12493_si_002.mp4",
        9817175,
        17610569,
        "7a7da33abb8ba900543b70f7cec8ae99de9fb6fad74e139242964d80e6a11ff3",
    ),
    93: (
        "am9b12493_si_003.mp4",
        9817178,
        17610572,
        "35f8e704e3bed917db2e9c084026c302387db39293a3a603405bb1e1be4d6075",
    ),
    94: (
        "am9b12493_si_004.mp4",
        9817181,
        17610575,
        "30df73fe3747ef91d1c180bf99d5c65665b55fe3e45fdeab480ed5c4de811139",
    ),
}
SIZES = {
    81: (347, 720, 1280),
    82: (305, 1080, 1920),
    91: (330, 480, 656),
    92: (195, 1072, 960),
    93: (124, 1072, 960),
    94: (51, 1080, 1440),
}
CLOCK = {92: (3080, 3600), 93: (418, 500)}


def fetch(root, k, download=False):
    name, _, handle, digest = FILES[k]
    path = Path(root) / name
    if download and not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        subprocess.run(
            [
                "curl",
                "--fail",
                "--location",
                "--retry",
                "2",
                f"https://ndownloader.figshare.com/files/{handle}",
                "-o",
                str(path),
            ],
            check=True,
        )
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError(
                f"Unexpected content for {name}, check for a revised supplement"
            )
    return path


def frames(root, k):
    import cv2

    cv2.setNumThreads(1)
    cap = cv2.VideoCapture(str(fetch(root, k)))
    count, h, w = SIZES[k]
    n = 0
    try:
        while True:
            ok, f = cap.read()
            if not ok:
                break
            if f.shape != (h, w, 3):
                raise ValueError(f"Unexpected dimensions on clip {k}")
            yield f
            n += 1
    finally:
        cap.release()
    if n != count:
        raise ValueError(f"Expected {count} frames in clip {k}, got {n}")


def steps(i):
    # Photron overlay: camera advances 1,1,2,1 original ticks every four output frames.
    return (np.asarray(i) * 5 + 1) // 4


def time_ms(k, i):
    return steps(i) * (1000 / CLOCK[k][1])


def check_clock(green, k):
    """Check all digits of all 319 counters with template matching.

    First occurrence per digit per column is the anchor. Each other glyph must
    be closer to its anchor than to any other. The two endpoint times and the
    initial glyph sequence were checked on the title bars. Do not substitute
    MP4 presentation timestamps.
    """
    num = CLOCK[k][0] - steps(np.arange(len(green)))
    corners = [(456, 465), (465, 474), (474, 482), (482, 491)]
    within = 0.0
    between = np.inf
    for j, bounds in enumerate(corners[: len(str(num[0]))]):
        mask = num // 10 ** (len(str(num[0])) - 1 - j) % 10
        pix = green[:, 45:61, slice(*bounds)].astype(float)
        labels, first = np.unique(mask, return_index=True)
        d = np.sqrt(np.mean((pix[:, None] - pix[first][None]) ** 2, axis=(2, 3)))
        within = max(within, float(d.min(1).max()))
        between = min(between, float(np.sort(d, axis=1)[:, 1].min()))
        if not np.array_equal(labels[d.argmin(1)], mask):
            raise ValueError("Counter mismatch in Photron overlay")
    return dict(
        first=-int(num[0]),
        last=-int(num[-1]),
        hz=CLOCK[k][1],
        within=round(within, 3),
        between=round(between, 3),
        skips=int(num[0] - num[-1] + 1 - len(num)),
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--download", action="store_true")
    options = parser.parse_args()
    for key in FILES:
        print(fetch(options.folder, key, options.download))
