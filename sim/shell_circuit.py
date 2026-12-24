"""Check the response of the projected physical system with ngspice.
Analogue units: x mm, force nN, voltage V, charge pC, frequency Hz.
The independent AC source injects prescribed motion. This scaled deck
has no physical bias source or hardware component ratings.
"""

from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import argparse
from dataclasses import dataclass
import numpy as np
from scipy.linalg import eigh, solve_triangular
from .shell_modes import TYPES, FINE, fixed, linearise, FREQUENCIES
from .shell_files import LAB, save, table


@dataclass
class Model:
    omega: np.ndarray
    loss: np.ndarray
    force: np.ndarray
    drive: np.ndarray
    slope: float
    stiffness: float
    cap: float


def projection(sys):
    # K-orthonormal projected basis. Include two static loads,
    # the five lowest eigenvectors and low-frequency response moments.
    L = np.linalg.cholesky(sys.k)

    def lower(a):
        return solve_triangular(L, a, lower=True)

    def two(a):
        return lower(lower(a).T).T

    g = lower(np.column_stack([sys.force, sys.pick]))
    m = two(sys.m)
    d = two(np.diag(sys.loss))
    v = eigh(m)[1][:, -5:]

    # A second block gives exact static displacement sensitivity even
    # if weak damping is increased, without fitting any frequency samples.
    def standard(x):
        return x / np.linalg.norm(x, axis=0)

    z = [
        v,
        standard(g),
        standard(m @ g),
        standard(d @ g),
        standard(m @ m @ g),
        standard(d @ d @ g),
        standard(d @ v),
    ]
    left, s, _ = np.linalg.svd(np.column_stack(z), full_matrices=False)
    h = left[:, s > s[0] * 1.0e-10]
    inertia, V = eigh(h.T @ m @ h)
    Z = h @ V[:, ::-1]
    assert min(inertia) > 0
    return Model(
        1.0 / np.sqrt(inertia[::-1]),
        Z.T @ d @ Z,
        Z.T @ g[:, 0],
        Z.T @ g[:, 1],
        sys.slope,
        sys.fixed_force,
        sys.cap,
    )


def deck(name, r, extra=0.05, ps=10.0):
    lines = [
        f"AC check {name} / x=0.001 mm peak, port V, restraint force nN",
        "* Scaled state equations only. V(z) are modal coordinates, V(w) their derivatives.",
        "* Numeric 1 F represents 1 pF on port, 1 siemens represents 1 pS.",
        ".param mu=1",
        "Vcmd motion 0 dc 0 ac 1m",
        "Vsense motion mon 0",
        "Cvelocity mon 0 1",
        f"Fm port 0 Vsense {r.slope:.16g}",
        f"Cbase port 0 {r.cap:.16g}",
        f"Cload port 0 {extra:.16g}",
        f"Rbleed port 0 {1.0 / ps:.16g}",
        "Rread restraint 0 1",
        f"Gk 0 restraint motion 0 {r.stiffness:.16g}",
        f"Gg restraint 0 port 0 {r.slope:.16g}",
    ]
    for j, w in enumerate(r.omega):
        lines.extend(
            [
                f"Cz{j} z{j} 0 1",
                f"Gz{j} 0 z{j} w{j} 0 1",
                f"Cw{j} w{j} 0 {1.0 / w**2:.16g}",
                f"Gs{j} w{j} 0 z{j} 0 1",
                f"Gu{j} w{j} 0 motion 0 {r.force[j]:.16g}",
                f"Gf{j} 0 restraint z{j} 0 {r.force[j]:.16g}",
                f"Gp{j} 0 w{j} port 0 {r.drive[j]:.16g}",
                f"Gi{j} port 0 w{j} 0 {r.drive[j]:.16g}",
            ]
        )
        for k, x in enumerate(r.loss[j]):
            lines.append(f"Gd{j}_{k} w{j} 0 w{k} 0 {{mu*({x:.16g})}}")
    lines.extend(
        [
            ".options gmin=1e-18 reltol=1e-10",
            ".control",
            "set wr_singlescale",
            "set numdgt=16",
            "foreach damp 1 4 16",
            "alterparam mu = $damp",
            "reset",
            "ac lin 1600 0.125 200",
            "wrdata band-$damp v(port) v(restraint)",
            "ac lin 1 0.1 0.1",
            "wrdata low-$damp v(port) v(restraint)",
            "end",
            "quit",
            ".endc",
            ".end",
        ]
    )
    return "\n".join(lines) + "\n"


def simulate(exe, src):
    with TemporaryDirectory() as work:
        p = Path(work)
        (p / "test.cir").write_text(src)
        proc = subprocess.run(
            [str(exe), "-b", "test.cir"],
            cwd=p,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            timeout=120,
            text=True,
        )
        if proc.returncode or "Error" in proc.stdout or not (p / "low-16").exists():
            raise RuntimeError(proc.stdout[-2400:])
        return {
            mu: np.vstack([np.loadtxt(p / (k + str(mu))) for k in ["low-", "band-"]])
            for mu in [1, 4, 16]
        }


def check(name, sys, exe):
    model = projection(sys)
    src = deck(name, model)
    data = simulate(exe, src)
    records = []
    for mu, block in data.items():
        assert block.shape == (1601, 5) and np.all(np.diff(block[:, 0]) > 0)
        for hz in FREQUENCIES[1:]:
            i = round(8 * hz) if hz >= 0.125 else 0
            f, a, b, c, d = block[i]
            assert abs(f - hz) < 1.0e-8
            expected = sys.response(hz, damping=mu, conductance=10.0, parallel=0.05)
            port = a + 1j * b
            force = c + 1j * d
            reference = expected["volts"] * 1.0e-3
            target = expected["k"] * 1.0e-3
            records.append(
                dict(
                    name=name,
                    mu=mu,
                    hz=hz,
                    vr=a,
                    vi=b,
                    fr=c,
                    fi=d,
                    dV=abs(port - reference),
                    dF=abs(force - target),
                    relV=abs(port / reference - 1),
                    relF=abs(force / target - 1),
                )
            )
    summary = dict(
        name=name,
        initial=len(sys.k),
        reduced=len(model.omega),
        n=len(records),
        **{k: max(z[k] for z in records) for k in ["dV", "dF", "relV", "relF"]},
    )
    if max(summary["relF"], summary["relV"]) > 2.0e-7:
        raise ArithmeticError(summary)
    print(summary, flush=True)
    (LAB / ("metal-shell-" + name + ".cir")).write_text(src)
    return summary, records


def run(exe):
    all_rows = []
    meta = []
    for name, cls, v, pair, sd, q in TYPES:
        f = cls(v, pair, sd, -1.0, FINE)
        system = linearise(f, fixed(f, q, xtol=2.0e-13), 0.00016)
        row, records = check(name, system, exe)
        all_rows.extend(records)
        meta.append(row)
    save("circuit", meta, 18)
    table("circuit", all_rows)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--spice", default="ngspice")
    run(p.parse_args().spice)
