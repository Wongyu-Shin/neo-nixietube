"""Prepare a low-energy neon scattering model and photon weights.

Download inputs listed in REPRODUCE.md separately. Treat external sources
only as numeric text. Do not import or run any downloaded Python/pickle.
No third-party cross-section table is published with the viewer.
"""

from pathlib import Path
import argparse
import csv
import hashlib
import json
import re
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web/app/planar"
LAB = ROOT / "web/public/lab"
CHECK = {
    "nx-gassource.txt": "8409a85e1c20e0a00a343b4f1282fa4625b1163b9259f038721254aca5928db9",
    "nx-cie.csv": "ee5d5d17922ae645d4af52cacf6a50bdb9385749f9d2181ca312eb2b08febac2",
    "nx-lines.tsv": "6c55f5fed27cacced9c7c11c1032cd9246b34fea995536877e1c8dfe43e5abef",
}
# Higher resonant channels without direct tabulations in PyGasMix NEON.pyx.
# Their Born/Bethe approximation is a sensitivity parameter near threshold.
OSC = {
    15: 0.0128,
    17: 0.0166,
    19: 0.0048,
    23: 0.0146,
    29: 0.00676,
    33: 0.00635,
    34: 0.0044,
    35: 0.00705,
    36: 0.00235,
    37: 0.00435,
    38: 0.00325,
    39: 0.00383,
    40: 0.00127,
    41: 0.00165,
    42: 0.0025,
    43: 0.00962,
    44: 0.01695,
}
EL = 1.602176634e-19
EVNM = 1239.841984332
EION = 21.56454


def hashes(folder):
    checks = {}
    for key, want in CHECK.items():
        got = hashlib.sha256((folder / key).read_bytes()).hexdigest()
        if got != want:
            if key == "nx-lines.tsv":
                print("Review changed NIST data before comparison", got)
            else:
                raise ValueError(f"Source changed: {key}")
        checks[key] = got
    return checks


def get_arrays(path):
    source = path.read_text()

    def array(name):
        text = re.search(r"^" + name + r"G5\s*=\s*\[([^]]*)\]", source, re.M)[1]
        clean = re.sub(r"np.float32\(\s*([\dEe.+-]+)\s*\)", r"\1", text)
        numbers = [value.strip() for value in clean.split(",") if value.strip()]
        return np.array(numbers, float)

    levels = array("EnergyLevels")[:45]
    assert len(levels) == 45 and min(np.diff(levels)) > 0
    names = [
        k[1:]
        for k in re.findall(r"^(X\w+)G5 =", source, re.M)
        if k.startswith(("X1S", "X2P", "X2S", "X3"))
    ]
    direct = [(name, array("X" + name), array("Y" + name)) for name in names]
    keys = [j for j in range(45) if j not in OSC]
    assert len(names) == len(keys)
    table = {}
    for index, (name, x, y) in zip(keys, direct):
        assert abs(x[0] - levels[index]) < 0.002 and x[-1] >= 32.0, (
            index,
            name,
            x[0],
            levels[index],
        )
        # Drop an out-of-sequence abscissa in 2p7, not a new observation.
        if index == 7:
            assert tuple(x[32:35]) == (19.68, 18.70, 19.8)
            x, y = np.delete(x, 33), np.delete(y, 33)
        table[index] = (x, y)
    return levels, table, array


def photometry(folder, levels):
    weights = np.loadtxt(folder / "nx-cie.csv", delimiter=",")
    lines = []
    with (folder / "nx-lines.tsv").open() as file:
        for r in csv.DictReader(file, delimiter="\t"):
            if not (r["conf_i"].endswith(".3s") and r["conf_k"].endswith(".3p")):
                continue
            ei, ek = float(r["Ei(eV)"]), float(r["Ek(eV)"])
            i = np.argmin(abs(levels[4:14] - ek))
            assert (
                abs(levels[4 + i] - ek) < 1.0e-4
                and np.min(abs(levels[:4] - ei)) < 1.0e-4
            )
            wavelength = float(r["ritz_wl_air(nm)"])
            a = float(r["Aki(s^-1)"])
            v = float(np.interp(wavelength, *weights.T))
            lines.append(
                dict(
                    level=int(i),
                    air_nm=wavelength,
                    upper_eV=ek,
                    lower_eV=ei,
                    per_s=a,
                    V=v,
                    quality=r["Acc"],
                    ref=r["tp_ref"],
                )
            )
    assert len(lines) == 30
    out = []
    for i in range(10):
        group = [l for l in lines if l["level"] == i]
        rate = sum(v["per_s"] for v in group)
        for d in group:
            d["prob"] = d["per_s"] / rate
            # Integrated photopic output per ampere entering this level,
            # assuming isotropic radiation, no reabsorption or quenching.
            d["lm_A"] = 683 * d["prob"] * (d["upper_eV"] - d["lower_eV"]) * d["V"]
        out.append(
            dict(
                level=i,
                ev=group[0]["upper_eV"],
                ns=1e9 / rate,
                transitions=len(group),
                lm_A=sum(l["lm_A"] for l in group),
                best=max(group, key=lambda d: d["prob"])["air_nm"],
            )
        )
    return dict(levels=out, lines=lines)


def subev(energy):
    # Modified effective range expansion for the 0–1 eV region.
    # Partial-wave elastic sum and momentum-transfer sum in 1e-20 m².
    k = np.sqrt(np.maximum(energy, 1.0e-15) / 13.60569)
    a = 2.672
    d0 = (
        -0.2135 * k * (1 + 4 * a * k * k * np.log(k) / 3)
        - np.pi * a * k * k / 3
        + 3.86 * k**3
        - 2.656 * k**4
    )
    d1 = (np.pi * a * k * k / 15 - 1.846 * k**3) / (1 + 3.29 * k * k)
    d2 = np.pi * a * k * k / 105 + 0.037 * k**5
    phase = [d0, d1, d2]
    for i in range(3, 33):
        phase.append(np.pi * a * k * k / ((2 * i - 1) * (2 * i + 1) * (2 * i + 3)))
    total = sum((2 * i + 1) * np.sin(d) ** 2 for i, d in enumerate(phase))
    mt = sum(
        (i + 1) * np.sin(d - g) ** 2 for i, (d, g) in enumerate(zip(phase, phase[1:]))
    )
    coeff = 4 * np.pi * 0.52917721**2 / (k * k)
    return total * coeff, mt * coeff


def cross_sections(path, energy, complete=False):
    levels, table, array = get_arrays(path)

    def pair(x, y, falloff=None):
        j = min(len(x), int((x <= energy.max()).sum()) + 1)
        assert len(x) == len(y) and np.all(np.diff(x[:j]) > 0)
        out = np.interp(energy, x[:j], y[:j], left=0.0)
        if x[-1] < energy.max():
            assert falloff is not None
            hi = energy > x[-1]
            out[hi] *= (x[-1] / energy[hi]) ** falloff
        return out

    elastic = pair(array("XEL"), array("YEL"))
    mt = pair(array("XEN"), array("YXSEC"))
    low = energy < 1.0
    elastic[low], mt[low] = subev(energy[low])
    ion = pair(array("XION"), array("YIN1"))
    channels = np.zeros((45, len(energy)))
    powers = {0: 3, 2: 3, 6: 1, 8: 1, 10: 1, 11: 1, 13: 1, 30: 1.5, 31: 1.5, 32: 1}
    for j, (x, y) in table.items():
        channels[j] = pair(x, y, powers.get(j, 2)) * 0.01
    for j, f in (OSC | {1: 0.0118, 3: 0.159}).items():
        level = levels[j]
        active = energy > (table[j][0][-1] if j in table else level)
        e = energy[active]
        beta2 = 1 - 1 / (1 + e / 510998.902) ** 2
        factor = 16 * np.pi * 0.52917721**2 * 13.60569**2 / 1021997.804
        channels[j, active] = abs(
            factor
            * f
            / (level * beta2)
            * (np.log(beta2 * 1021997.804 / ((1 - beta2) * 4 * level)) - beta2)
            * e
            / (e + level + EION)
        )
    if complete:
        ion2 = pair(array("XIN2"), array("YIN2"))
        ion3 = pair(array("XIN3"), array("YIN3"))
        grouped = np.vstack([elastic, mt, channels, ion, ion2, ion3])
        thresholds = np.r_[levels, EION, 62.5275, 125.9508]
        # Numerical grids are coarser here. Enforce each excitation energy.
        grouped[2:][thresholds[:, None] > energy] = 0
        assert (
            np.min(grouped) >= 0
            and np.all(np.isfinite(grouped))
            and np.max(mt / elastic) < 2
        )
        return grouped.T.copy(), thresholds
    # Elastic total; transport; non-visible 3s; direct 3p resolved by
    # level; all higher excitations; first ionisation. Values in 1e-20 m².
    grouped = np.vstack(
        [elastic, mt, channels[:4].sum(0), channels[4:14], channels[14:].sum(0), ion]
    )
    assert (
        np.all(np.isfinite(grouped))
        and np.min(grouped) >= 0
        and np.max(mt / elastic) < 2
    )
    return grouped.T.copy(), levels


def produce(source, target):
    target.mkdir(exist_ok=True, parents=True)
    info = hashes(source)
    energy = np.arange(32001) * 0.001
    data, levels = cross_sections(source / "nx-gassource.txt", energy)
    print("samples", data.shape, subev(np.array([1.0])))
    for i in [0, 1000, 18000, 20000, 21500, 24000, 30000]:
        print(
            energy[i],
            np.round(data[i, [0, 1, 2, 13, 14]], 6),
            round(data[i, 3:13].sum(), 6),
        )
    result = photometry(source, levels)
    print("efficacy", np.round([l["lm_A"] for l in result["levels"]], 1))
    data.tofile(target / "neon.bin")
    complete, thresholds = cross_sections(
        source / "nx-gassource.txt", np.arange(70001) * 0.01, True
    )
    complete.tofile(target / "wide.bin")
    thresholds.tofile(target / "loss.bin")
    result["hashes"] = info
    (WEB / "spectrum.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
    with (LAB / "p10-lines.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(result["lines"][0]))
        w.writeheader()
        w.writerows(result["lines"])


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("source", type=Path)
    p.add_argument("target", type=Path)
    arg = p.parse_args()
    produce(arg.source, arg.target)
