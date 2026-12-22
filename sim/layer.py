"""What a zero-mean contact-charge texture can do.

Linear, flat, insulating layers. One spatial Fourier mode at a time. Distances
in micrometres. E in MV/m = V/µm. Charge amplitude in µC/m². No gas discharge,
grain light curve, roughness or assumed chemistry. A separate one-dimensional
finite-element solve checks the dielectric transmission for the same mode.
"""

from pathlib import Path
import csv
import json
import numpy as np
from scipy.linalg import solve_banded

ROOT = Path(__file__).resolve().parents[1]
VAC = 8.8541878188
FEP = 2.0
GLASS = 4.6
ZNS = 8.5
FILL = 0.20
THICKNESS = 25.0
LOCAL = 3 * FEP / (2 * FEP + ZNS - FILL * (ZNS - FEP))
MIX = (
    FEP
    * (ZNS + 2 * FEP + 2 * FILL * (ZNS - FEP))
    / (ZNS + 2 * FEP - FILL * (ZNS - FEP))
)


def through(eps, kd, load):
    """Input normal D/(eps0*k*phi), and bottom / top potential."""
    tangent = np.tanh(kd)
    sech = 2 * np.exp(-kd) / (1 + np.exp(-2 * kd))
    return eps * (load + eps * tangent) / (eps + load * tangent), sech / (
        1 + load / eps * tangent
    )


def sheet(period, cover, gap, charge, eps=FEP):
    if min(period, gap) <= 0 or cover < 0:
        raise ValueError("non-positive scale")
    k = 2 * np.pi / period
    lower, _ = through(MIX, k * THICKNESS / 2, GLASS)
    stack, half = through(MIX, k * THICKNESS / 2, lower)
    y, passage = through(eps, k * cover, stack)
    voltage = charge / (VAC * k * (1 / np.tanh(k * gap) + y))
    mid = voltage * passage * half
    normal = mid * k * lower / MIX
    return dict(
        surface=voltage,
        midplane=mid,
        normal=normal,
        tangential=mid * k,
        grain=normal * LOCAL,
        volts=normal * LOCAL * THICKNESS,
    )


def pickup(period, wall, width, eps=GLASS):
    """Induced amplitude per unit area of an ideal grounded plane behind
    the wall, then integrated across one readout window. Air above.
    """
    k = 2 * np.pi / period
    x = k * wall
    field = 2 * eps * np.exp(-x) / ((eps + 1) + (eps - 1) * np.exp(-2 * x))
    return dict(plane=field, average=field * np.sinc(width / period))


def grid(period, cover, gap, charge, eps, refine=1):
    """Independent P1 solve for the z dependence of a cosine mode.

    Use a fixed-potential upper metal and a truncated deep substrate.
    Recover the normal field at the central node by a centred derivative.
    """
    k = 2 * np.pi / period
    count = max(6, int(np.ceil(THICKNESS * 12 / period))) * refine
    n_air = max(10, int(np.ceil(gap * 22 / period))) * refine
    n_top = 0 if not cover else max(10, int(np.ceil(cover * 22 / period))) * refine
    parts = [
        (gap, n_air, 1.0),
        (cover, n_top, eps),
        (THICKNESS, 2 * count, MIX),
        (5 * period, 120 * refine, GLASS),
    ]
    dx = np.concatenate([np.full(n, z / n) for z, n, e in parts if n])
    e = np.concatenate([np.full(n, e) for z, n, e in parts if n])
    d = e * (1 / dx + k * k * dx / 3)
    off = e * (-1 / dx + k * k * dx / 6)
    rhs = np.zeros(len(dx) - 1)
    rhs[n_air - 1] = charge / VAC
    band = np.stack([np.r_[0.0, off[1:-1]], d[:-1] + d[1:], np.r_[off[1:-1], 0.0]])
    phi = solve_banded((1, 1), band, rhs)
    center = n_air + n_top + count - 1
    normal = (phi[center - 1] - phi[center + 1]) * count / THICKNESS
    return dict(
        surface=phi[n_air - 1],
        midplane=phi[center],
        normal=normal,
        grain=normal * LOCAL,
    )


def study():
    checks = []
    rows = []
    for period in [50, 100, 200, 500, 1000, 2000, 5000, 10000]:
        for cover in [0.0, 12.5, 25.0, 50.0, 100.0, 1000.0]:
            for gap in [0.1, 1.0, 10.0, 100.0, 500.0, 2000.0]:
                eps = GLASS if cover == 1000.0 else FEP
                args = (period, cover, gap, 100.0, eps)
                a = sheet(*args)
                values = dict(
                    period_um=period,
                    cover_um=cover,
                    gap_um=gap,
                    epsilon=eps,
                    sigma_uC_m2=100.0,
                    **a,
                    **pickup(period, 1000, 4500),
                )
                rows.append(values)
                if (
                    period in [100, 500, 2000]
                    and cover in [12.5, 100.0, 1000.0]
                    and gap in [0.1, 100.0, 500.0]
                ):
                    attempt = []
                    for refine in [1, 4, 12]:
                        b = grid(*args, refine=refine)
                        attempt.append(float(abs(b["grain"] / a["grain"] - 1)))
                    checks.append(
                        dict(period=period, cover=cover, gap=gap, relative=attempt)
                    )
    values = [max(c["relative"][i] for c in checks) for i in range(3)]
    print(values)
    (ROOT / "web/app/gallium/layer.json").write_text(
        json.dumps(
            dict(
                check=values,
                rows=len(rows),
                verification=len(checks),
                epsF=FEP,
                epsG=GLASS,
                epsZ=ZNS,
                fraction=FILL,
                depth=THICKNESS,
                eps0=VAC,
                mix=MIX,
                local=LOCAL,
                ref=[r for r in rows if r["period_um"] == 200 and r["gap_um"] == 500],
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    for what, table in [
        ("modes", rows),
        (
            "layer-check",
            [
                dict(
                    period_um=q["period"],
                    cover_um=q["cover"],
                    gap_um=q["gap"],
                    coarse=q["relative"][0],
                    medium=q["relative"][1],
                    fine=q["relative"][2],
                )
                for q in checks
            ],
        ),
    ]:
        with (ROOT / f"web/public/lab/metal-{what}.csv").open("w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(table[0]))
            writer.writeheader()
            writer.writerows(table)


if __name__ == "__main__":
    study()
