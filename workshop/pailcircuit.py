"""Transient sensitivity examples. Run with ngspice 47, without its startup files.

These predictions apply only to the stated model, not to a built instrument.
The calibration path and signal path both enter the collector. Feedback and
calibration capacitors can have independent leakage.
"""

import os
import re
import subprocess
import tempfile
from pathlib import Path
from . import PLANS, save
from .swirlcheck import sheet

CIRCUIT = PLANS / "pail.cir"
PARAMS = dict(
    action=0, qin=100e-12, bat=4.5, cf=1e-9, ck=1e-9, leak=1e12, rck=1e12, ib=1e-12, parasitic=80e-12
)
MEAS = "v0 half v1 v2 z0 z1 vcc head peak".split()


def run(**p):
    if p.keys() - PARAMS.keys():
        raise ValueError(p)
    args = " ".join(f"{k}={v:g}" for k, v in (PARAMS | p).items())
    circuit, n = re.subn(r"(?m)^\.param action=.*$", ".param " + args, CIRCUIT.read_text())
    assert n == 1
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / "bench.cir"
        src.write_text(circuit)
        process = subprocess.run(
            [os.environ.get("NGSPICE", "ngspice"), "-b", "-n", str(src)],
            cwd=d,
            text=True,
            capture_output=True,
            check=True,
        )
    v = {k: float(re.search(r"(?m)^" + k + r"\s+=\s+(\S+)", process.stdout).group(1)) * 1e3 for k in MEAS}
    v["S"] = (v["v0"] + v["v2"]) / 2 - v["v1"]
    v["step"] = v["z1"] - v["z0"]
    v["rail"] = min(v["head"], v["vcc"] - v["peak"])
    return v


def reading(q):
    return [round(q[k], 4) for k in ("v0", "half", "v1", "v2")]


def examine(key, **p):
    pos, neg, blank, sample, inverse = [
        run(**p, action=action, qin=q * 1.0e-12)
        for action, q in ((1, 0), (-1, 0), (0, 0), (0, 100), (0, -100))
    ]
    kp = pos["S"] / pos["step"]
    kn = neg["S"] / neg["step"]
    k = (kp + kn) / 2

    def recover(q):
        return (q["S"] - blank["S"]) / k

    # The tester only knows nominal Ccal unless it is independently measured.
    return dict(
        key=key,
        high=reading(pos),
        low=reading(neg),
        blank=reading(blank),
        sample=reading(sample),
        opposite=reading(inverse),
        up=round(pos["step"], 4),
        down=round(neg["step"], 4),
        gain=round(k, 6),
        read=round(recover(sample), 5),
        reverse=round(recover(inverse), 5),
        rail=round(min(q["rail"] for q in (pos, neg, blank, sample, inverse)), 1),
    )


SCENARIOS = {
    "nominal": {},
    "low_battery": dict(bat=3.5),
    "high_battery": dict(bat=4.8),
    "large_foil": dict(parasitic=500e-12),
    "small_foil": dict(parasitic=20e-12),
    "high_bias": dict(ib=20e-12),
    "low_bias": dict(ib=-20e-12),
    "small_cf": dict(cf=0.95e-9),
    "large_cf": dict(cf=1.05e-9),
    "small_ck": dict(ck=0.95e-9),
    "large_ck": dict(ck=1.05e-9),
    "both_100G": dict(leak=1e11, rck=1e11),
    "cf_10G": dict(leak=1e10),
    "ck_10G": dict(rck=1e10),
    "both_10G": dict(leak=1.0e10, rck=1.0e10),
    "board_1G": dict(leak=1e9),
}


def report():
    data = []
    rows = []
    for key, extra in SCENARIOS.items():
        settings = PARAMS | extra
        v = examine(key, **extra)
        data.append(v)
        rows.append(
            [
                key,
                *[settings[k] for k in ("bat", "cf", "ck", "leak", "rck", "ib", "parasitic")],
                v["up"],
                v["down"],
                *[x for case in ("high", "low", "blank", "sample", "opposite") for x in v[case]],
                v["gain"],
                v["read"],
                v["reverse"],
                v["rail"],
            ]
        )
    columns = " ".join(
        f"{trial}_{time}_mV"
        for trial in ("high", "low", "blank", "sample", "inverse")
        for time in ("0p5", "1p5", "2p5", "4p5")
    )
    sheet(
        "pail-spice",
        "case battery_V Cf_F Ccal_F Rf_ohm Rcal_ohm bias_A stray_F step_up_mV step_down_mV "
        + columns
        + " gain_mV_pC indicated_plus_pC indicated_minus_pC margin_mV",
        rows,
    )
    save("pailCircuit", data)


if __name__ == "__main__":
    report()
