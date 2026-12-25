"""Room-temperature, ground-state helium and neon. Read only numerical constants from
the pinned PyGasMix inputs, not the distribution's code, functions or pickle.
Cross sections are never copied to the public website. Energies in eV,
cross sections in units of 10^-20 m², temperatures in kelvin.
"""

import re
from hashlib import sha256
import numpy as np
from sim.neon_data import CHECK

ATM = 101325.0
TEMPERATURE = 298.15
DENSITY = ATM / (1.380649e-23 * TEMPERATURE)
REF = "78e4befcb1601173ca2e1c6a51682ee24c1a7c2fafe03ece38039d1963ceaade"
EXC = ("23S 21S 23P 21P 33S 31S 33P 33D 31D 31P 43S 41S 43P 43D 41D 43F 41F 41P").split()
ION = 24.58739
DOUBLE = 79.00515


def source(path, signature):
    if sha256(path.read_bytes()).hexdigest() != signature:
        raise ValueError("Unexpected cross section source: " + path.name)
    return path.read_text()


def numbers(s):
    vals = re.sub(r"np.float32\(\s*([eE0-9.+-]+)\s*\)", r"\1", s)
    return np.array([float(v) for v in vals.split(",") if v.strip()])


def tables(work):
    data = source(work / "nx-gassource.txt", CHECK["nx-gassource.txt"])
    other = source(work / "he-ref.txt", REF)

    def read(label):
        return numbers(re.search(r"^" + label + r"G3\s*=\s*\[([^]]*)\]", data, re.M)[1])

    levels = numbers(re.search(r"EnergyLevels\[0:50\]\s*=\s*\[([^]]*)\]", other)[1])[:-1]
    assert len(levels) == 49
    raw = {name: (read("X" + name), read("Y" + name)) for name in ["ION", *EXC]}
    for k, label in enumerate(EXC):
        assert abs(raw[label][0][0] - levels[k]) < 0.001
    raw.update({name: (read("XEN"), read("Y" + name)) for name in ["EL", "EM"]})
    raw["INC"] = (raw["ION"][0], read("YINC"))
    for label, (x, y) in raw.items():
        assert x.size == y.size and np.all(np.diff(x) > 0) and np.min(y) >= 0, (
            label,
            len(x),
            len(y),
            x[:-1][np.diff(x) <= 0],
        )
    return levels, raw


def channel(k):
    if k < 18:
        return k, 1.0
    if k < 26:
        return 10 + k - 18, (0.512 if k != 25 else 0.01504 / 0.02986)
    if k < 43:
        block, col = divmod(k - 26, 6)
        if col == 5:
            return 17, [0.00863, 0.00540][block] / 0.02986
        return 10 + col, [0.296, 0.187, 0.553][block]
    return 17, [0.00362, 0.00253, 0.00184, 0.00138, 0.00106, 0.00440][k - 43] / 0.02986


def cross(work, energy):
    levels, raw = tables(work)

    def sample(label, x):
        a, b = raw[label]
        out = np.interp(x, a, b, left=0.0)
        if np.max(x) > a[-1]:
            tail = {"43S": 3, "43F": 4}[label]
            take = x > a[-1]
            out[take] *= (a[-1] / x[take]) ** tail
        return out

    elas = sample("EL", energy)
    mom = sample("EM", energy)
    charge = sample("ION", energy)
    ion = sample("INC", energy)
    double = np.where(energy >= DOUBLE, np.maximum(0.0, charge - ion), 0.0)
    first = ion - double
    assert np.min(first) >= 0
    parts = []
    for k, threshold in enumerate(levels):
        idx, weight = channel(k)
        term = 0.01 * weight * sample(EXC[idx], energy * (levels[idx] / threshold))
        parts.append(np.where(energy > threshold, term, 0.0))
    assert np.max(np.abs(1 - mom / elas)) < 1.0
    return levels, np.column_stack([elas, mom, first, double, *parts])


def write(work, dest, de=0.025, emax=700.0):
    from sim.neon_data import cross_sections

    energies = np.arange(round(emax / de) + 1) * de
    levels, data = cross(work, energies)

    # Common layout. Total & momentum-transfer elastic, single / double /
    # triple ionization, then 49 excitation channels. Pad unavailable
    # channels with zero rates. The two metastables are 0 and meta.
    def export(name, ion, mass, meta, levels, rates):
        assert len(levels) == 49 and rates.shape == (len(energies), 54)
        assert np.min(rates) >= 0
        for j, loss in enumerate([*ion, *levels]):
            assert np.max(rates[energies < loss, j + 2], initial=0) == 0
        with (dest / f"{name}.bin").open("wb") as f:
            np.array(
                [de, len(energies), DENSITY * 1.0e-26, *ion, mass, meta, *levels], dtype="<f8"
            ).tofile(f)
            rates.astype("<f8").tofile(f)

    export("he", [ION, DOUBLE, 0.0], 4.00260, 1, levels, np.insert(data, 4, 0.0, axis=1))
    rates, losses = cross_sections(work / "nx-gassource.txt", energies, True)
    export(
        "ne",
        losses[45:],
        20.1797,
        2,
        np.r_[losses[:45], np.zeros(4)],
        np.c_[rates[:, :2], rates[:, 47:], rates[:, 2:47], np.zeros((len(energies), 4))],
    )
