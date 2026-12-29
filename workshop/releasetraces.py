"""Re-read two publications' supplementary data without republishing their images.

Usage: python -m workshop.releasetraces path/to/input
Needs Poppler's pdfimages and the two unaltered author files below.
"""

from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import numpy as np
from PIL import Image
from . import save
from .swirlcheck import sheet

ROOT = "https://pmc-oa-opendata.s3.amazonaws.com/"
INPUTS = {
    "S5.pdf": (
        "PMC13509053.1/SMLL-22-e74609-s001.pdf",
        "9fe6b26440ae1b2e90a74cc62fe627b1e1fc9e38f26c4814925db2af4b700478",
    ),
    "angles.xlsx": (
        "PMC12749640.1/41467_2025_66383_MOESM10_ESM.xlsx",
        "b45cdd687b587d871c99cce07c506546b988c3b1f8bd9ceeab5f7c537de32919",
    ),
}


def read_speed(path):
    """Rows in Supplementary Figure 1, speed-controlled retraction."""
    with ZipFile(path) as book:

        def xml(k):
            return ET.fromstring(book.read("xl/" + k + ".xml"))

        names = [i.attrib["name"] for i in xml("workbook").iterfind(".//{*}sheet")]
        page = names.index("Supplementary Figure 1") + 1
        data = xml(f"worksheets/sheet{page}")
        strings = ["".join(t.itertext()) for t in xml("sharedStrings").iterfind(".//{*}si")]
        values = []
        for row in data.iterfind(".//{*}row"):
            cells = row.findall("{*}c")
            if int(row.attrib["r"]) == 1 or not cells or cells[0].findtext("{*}v") is None:
                continue
            speed = float(cells[0].findtext("{*}v"))
            code = strings[int(cells[1].findtext("{*}v"))]
            assert code in ("o", "x")
            values.append([speed, int(code == "o")])
    assert len(values) == 12
    return sorted(values)


def contrast(path):
    """105 scan lines per panel. Descriptive contrast only; no coverage calibration."""
    with TemporaryDirectory() as tmp:
        prefix = Path(tmp) / "photo"
        subprocess.run(["pdfimages", "-j", "-f", "6", "-l", "6", str(path), str(prefix)], check=True)
        with Image.open(str(prefix) + "-000.jpg") as im:
            assert im.size == (1442, 1018)
            image = np.asarray(im.convert("L"))
    rows = []
    for label, x in zip("abcd", (310, 596, 948, 1307)):
        for w in [25, 35, 45]:
            band = image[730:835, x - w : x + w]
            low, high = np.percentile(band, [5, 95], axis=1)
            values = high - low
            rows.append(
                [
                    label,
                    x,
                    2 * w,
                    730,
                    834,
                    round(float(np.median(values)), 2),
                    *[int((values > v).sum()) for v in (15, 20, 25, 30, 40, 50)],
                ]
            )
    return rows


def export(folder):
    for key, (link, digest) in INPUTS.items():
        p = folder / key
        if not p.is_file() or sha256(p.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Expected {ROOT + link} at {p} (SHA256 {digest})")
    scores = contrast(folder / "S5.pdf")
    events = read_speed(folder / "angles.xlsx")
    sheet(
        "contact-tracks",
        "S5 x_px width_px y_first y_last median_P95_minus_P05 rows_gt15 rows_gt20 rows_gt25 rows_gt30 rows_gt40 rows_gt50",
        scores,
    )
    sheet("contact-speed", "speed_mm_s residue_free", events)
    save("contactEvidence", dict(speed=events, lines=[r[2:] for r in scores]))


if __name__ == "__main__":
    export(Path(sys.argv[1]))
