"""Separate uniform-field comparison with a BOLSIG+ curve and swarm measurements.

Count collected electrons including descendants. The comparison uses a
slope with three distances, not log(gain) divided by one distance. That
allows an unknown intercept for injection and cathode backscatter.
"""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from .hebridge import Transport
from .helium import TEMPERATURE, DENSITY
from .swirlcheck import sheet

RANGES = {
    8: (400.0, 700.0, 1000.0),
    10: (220.0, 370.0, 520.0),
    12: (140.0, 240.0, 340.0),
    14: (100.0, 180.0, 260.0),
    16: (80.0, 150.0, 220.0),
    18: (70.0, 120.0, 170.0),
}
N = 4096
BLOCKS = 4


def collect(task):
    work, field, j = task
    he = Transport(work)
    data = []
    for i, gap in enumerate(RANGES[field]):
        a, _ = he.run(
            field * 0.1, n=N, seed=7217623 + field * 512 + 37 * j + i, gap=gap, density=TEMPERATURE / 300
        )
        assert np.max(a[:, 10]) < 1.0e-5 and a[:, 6:8].sum() == 0
        data.append([field, j, gap, N, a[:, 0].sum(), a[:, 4].sum(), a[:, 5].sum()])
    return data


def flat(work):
    with ThreadPoolExecutor(2) as pool:
        rows = list(pool.map(collect, [(work, f, j) for f in RANGES for j in range(BLOCKS)]))
    sheet("he-plane", "kV_cm block gap_um primaries ions hit_cathode hit_anode", np.vstack(rows))
    out = []
    for i, f in enumerate(RANGES):
        sampled = np.array(rows[i * BLOCKS : (i + 1) * BLOCKS])[:, :, 6] / N

        def estimate(g):
            return np.polyfit(RANGES[f], np.log(g), 1)[0] * 1.0e4

        alpha = estimate(sampled.mean(axis=0))
        series = [estimate(g) for g in sampled]
        ref = 700 * np.exp(-26 / f)
        EP = f * 1.0e3 / 760
        broad = 3 * 760 * np.exp(-34 / EP) if 20 <= EP <= 150 else None
        out.append([f, alpha, min(series), max(series), ref, broad])
        print(out[-1], flush=True)
    sheet(
        "he-slope",
        "kV_cm slope_cm-1 low_block_cm-1 high_block_cm-1 Sretenovic_cm-1 Raizer_in_range_cm-1",
        out,
    )
    return out


# Dutton (1975), tables 7.1 and 7.2. E/N in Td, α/N in 10^-18 cm².
# Include all experiments tabulated at each selected reduced field.
# These values are for testing, not fitted parameters.
SWARM = [
    ("He", 26.01, 1.05, 1.05, (750, 1300, 1850)),
    ("He", 35.8, 2.26, 2.26, (350, 570, 790)),
    ("He", 42.6, 2.67, 2.67, (220, 360, 500)),
    ("He", 57.1, 4.0, 4.0, (100, 185, 270)),
    ("He", 71.2, 5.9, 5.9, (70, 125, 180)),
    ("He", 85.3, 7.4, 7.4, (55, 100, 145)),
    ("Ne", 28.25, 1.31, 1.53, (390, 630, 870)),
    ("Ne", 33.9, 2.11, 2.12, (240, 385, 530)),
    ("Ne", 39.6, 2.74, 2.87, (160, 270, 380)),
    ("Ne", 50.9, 4.5, 5.1, (98, 168, 238)),
    ("Ne", 62.2, 6.4, 6.8, (70, 115, 160)),
    ("Ne", 79.1, 9.3, 9.3, (52, 85, 118)),
]


def measured(task):
    work, i, j = task
    atom, td, low, high, gaps = SWARM[i]
    gas = Transport(work, atom=atom)
    v = td * 1.0e-27 * DENSITY
    data = []
    n = 2048
    for k, gap in enumerate(gaps):
        e, _ = gas.run(v, n=n, gap=gap, seed=44821699 + 401 * i + 37 * j + k)
        assert np.max(e[:, 10]) < 1.0e-5 and e[:, 6:8].sum() == 0
        data.append([atom, td, v, j, gap, n, e[:, 0].sum(), e[:, 4].sum(), e[:, 5].sum()])
    return data


def swarm(work):
    with ThreadPoolExecutor(2) as pool:
        rows = list(pool.map(measured, [(work, i, j) for i in range(len(SWARM)) for j in range(BLOCKS)]))
    sheet(
        "swarm-arrivals",
        "gas Td V_um block gap_um primaries ions cathode anode",
        [row for block in rows for row in block],
    )
    report = []
    for i, (atom, td, low, high, gaps) in enumerate(SWARM):
        samples = np.array(
            [[row[-1] / row[5] for row in block] for block in rows[i * BLOCKS : (i + 1) * BLOCKS]]
        )

        def estimate(column):
            return np.polyfit(gaps, np.log(column), 1)[0] * 1.0e28 / DENSITY

        value = estimate(samples.mean(0))
        trials = [estimate(x) for x in samples]
        report.append([atom, td, low, high, value, min(trials), max(trials)])
        print(atom, td, low, high, round(value, 3), flush=True)
    sheet(
        "swarm-check", "gas Td low_measured high_measured alpha_N_1e-18cm2 min_block max_block", report
    )


if __name__ == "__main__":
    import sys

    swarm(Path(sys.argv[1]))
    flat(Path(sys.argv[1]))
