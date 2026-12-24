"""Response to a small translation of the constrained centre.

Potentials, Maxwell pressure and the energy curvature are three different
computations. A positive k corresponds to a restoring force. External
mechanical support, when given, is an additional spring. Lengths in mm,
time in seconds, charge in pC, energy in pJ unless converted explicitly.
"""

from dataclasses import replace, dataclass
import numpy as np
from scipy.linalg import eigh, solve
from .shell_files import MASS, MG, K, table, save
from .shell_relay import transfer, reflection, fixed
from .shell_trials import (
    Cell,
    Plane,
    WIDE,
    EYES,
    Vessel,
    Pair,
    COARSE,
    STEP,
    THIN,
    FINE,
    reaction,
    entry,
)

RHO = 6400.0  # kg/m³
MU = 0.0024  # Pa s


def inertia(f, s):
    """Ritz kinetic energy inside the equilibrium surface, pJ s².
    Trial potentials a² u^l Y_lm, normalized shape speeds per second.
    Translate-free boundary data have zero moment against all l=1 modes.
    Keep these modes among the test functions on a deformed domain.
    """
    ell = f.q[1:, None]
    u = s.radius
    r = u**ell
    a = r * f.h[1:]
    b = a * (ell * u) - r * (s.dt * f.dt[1:] + s.dp * f.dp[1:])
    kinetic = (a * f.w) @ b.T
    load = (a * (u * u * f.w)) @ (s.change.T @ f.h).T
    mass = 4 * np.pi * RHO * 1e-3 * f.v.a**5
    m = mass * load.T @ solve((kinetic + kinetic.T) * 0.5, load, assume_a="pos")
    n = f.q[f.free]
    # Lamb's weak damping in a quiescent gas as the reference loss.
    beta = (n - 1) * (2 * n + 1) * MU / (RHO * f.v.a**2 * 1e-6)
    loss = 2 * beta * mass / n
    return (m + m.T) * 0.5, loss


def tangential(f, z, rotate=False):
    s, e = f.residual(z, 0.0, True)
    q2 = z[-1] * 1e4
    # outward vector area divided by local dOmega times a²
    c = f.h[1] / np.sqrt(3)
    u = np.sqrt(1 - c * c)
    phi = np.pi * (np.arange(f.mesh.phi) + 0.5) / f.mesh.phi
    # S phi derivative normalized by sin theta
    x = np.tile(np.cos(phi), f.mesh.nodes)
    y = np.tile(np.sin(phi), f.mesh.nodes)
    norm = s.radius * (s.radius * u * x - s.dt * c * x + s.dp * y)
    if rotate and not isinstance(f, Plane):
        # When the local frame travels along a spherical wall, a frozen
        # shape rotates in addition to its translation. Include the torque.
        norm += f.v.a / f.v.orbit * s.radius**2 * (-x * s.dt + c * y * s.dp)
    return 4 * np.pi * f.v.a**2 * np.dot(e.pressure * f.w, norm) * q2


def total(row):
    return row["energy"] + row["extra"]


def wall_distance(cls, v, shift):
    return replace(
        v, gap=v.gap - shift, orbit=v.orbit if cls is Plane else v.orbit + shift
    )


def shift_charge(base, z, d, open_pair=False):
    """Finite arc length d in mm. Solve again in fixed laboratory coordinates."""
    v = base.v
    b = reflection(base, d / v.orbit)
    initial = transfer(base, b, z)
    q = np.sqrt(z[-1]) * 100
    if open_pair:
        # Isolated caps, initially neutral. Eliminate V through Q_R=0.
        b.hessian = b.hessian + v.unit * np.outer(b.pick, b.pick) / b.port
    r = fixed(b, q, initial, 2.0e-13)
    e = b.field(b.shape(r[:-1]))
    # In the fixed charge problem pick@m corresponds to the short-circuit
    # charge at the *same moments*. Only column zero enters this calculation.
    induced = e.charge[0] * q
    potential = -induced / b.port if open_pair else 0.0
    return dict(
        **reaction(b, r), tangent=tangential(b, r), short=induced, volts=potential
    )


@dataclass
class System:
    k: np.ndarray
    m: np.ndarray
    loss: np.ndarray
    force: np.ndarray
    pick: np.ndarray
    slope: float
    cap: float
    fixed_force: float
    xi: float

    def response(self, hz, damping=1.0, parallel=0.0, conductance=0.0, short=False):
        """Force / displacement and signs under exp(i omega t).
        conductance in pS, capacitance in pF. The real power drawn from
        a prescribed motion is speed times the in-phase external force.
        """
        s = 2j * np.pi * hz
        a = self.k + s * s * self.m
        a[np.diag_indices_from(a)] += s * damping * self.loss
        tangent = solve(a, np.column_stack((-self.force, self.pick)), assume_a="sym")
        gamma = self.slope + self.pick @ tangent[:, 0]
        c = self.cap + parallel + self.pick @ tangent[:, 1]
        k = self.fixed_force + self.force @ tangent[:, 0]
        v = (
            0.0
            if short or (hz == 0 and conductance > 0)
            else (
                -gamma / c if conductance == 0 else -s * gamma / (s * c + conductance)
            )
        )
        sensitivity = tangent[:, 0] + tangent[:, 1] * v
        force = k - gamma * v
        # Twice power per mm² of displacement amplitude. W scaled by 1e12.
        visc = abs(s) ** 2 * damping * np.dot(self.loss, abs(sensitivity) ** 2)
        joule = conductance * abs(v) ** 2
        input_power = s.imag * force.imag
        return dict(
            c=c,
            g=gamma,
            ground=k,
            k=force,
            volts=v,
            visc=visc,
            joule=joule,
            power=input_power,
        )


def linearise(base, z, ds=0.00010):
    v = base.v
    q = 100 * np.sqrt(z[-1])
    b = reflection(base)
    main = transfer(base, b, z)
    s, e = b.residual(main, 0.0, True)
    odd = (b.mesh.columns(b.mesh.degree, b.mesh.side)[0][b.free] % 2) == 1
    j, dz = b.variation(s, e, q * q)
    mass, loss = inertia(b, s)
    k = 0.5 * (j + j.T) * b.energy
    a = reflection(base, -ds / v.orbit)
    c = reflection(base, ds / v.orbit)
    low, high = a.field(s), c.field(s)
    force = (high.gradient - low.gradient) * q * q / (2 * ds)
    slope = (high.charge[0] - low.charge[0]) * q / (2 * ds)
    # Tangential projection, including the change in the local radial axis.
    fixed_force = -tangential(c, main, True) * 1e3 / ds
    if not isinstance(base, Plane):
        # Write the mechanical and electrical blocks in nonrotating
        # axes. Otherwise shape rotation is counted as a fluid velocity.
        from .shell_field import grad

        p, ell = b.mesh.columns(b.mesh.degree, b.mesh.side)
        values = np.zeros((b.mesh.side + 1, b.mesh.degree + 1))
        values[p, ell] = s.coeff
        moving = grad(values)[p, ell][b.free] / v.orbit
        fixed_force += moving @ (k @ moving - 2 * force)
        force = force - k @ moving
        slope -= q * dz @ moving
    section = np.ix_(odd, odd)
    return System(
        k[section],
        mass[section],
        loss[odd],
        force[odd],
        dz[odd] * q,
        slope,
        e.charge[1],
        fixed_force,
        ds,
    )


def match(name, cls, v, pair, sd, q, mesh, dx):
    base = cls(v, pair, sd, -1.0, mesh)
    z = fixed(base, q, xtol=2e-13)
    centre = entry(base, z)
    sys = linearise(base, z, dx)
    short, open_pair = [shift_charge(base, z, dx, op) for op in [False, True]]

    def wall(s):
        b = cls(wall_distance(cls, v, s), pair, sd, -1.0, mesh)
        r = fixed(b, q, z, 2.0e-13)
        return reaction(b, r)

    a, b = wall(-dx), wall(dx)
    force = (total(a) - total(b)) / (2 * dx)
    kt = -short["tangent"] * 1e3 / dx
    ku = -open_pair["tangent"] * 1e3 / dx
    kn = (a["traction"] - b["traction"]) * 500 / dx
    ktE = 2.0e3 / dx**2 * (total(short) - total(centre))
    kuE = 2.0e3 / dx**2 * (total(open_pair) - total(centre))
    knE = 1.0e3 / dx**2 * (total(b) + total(a) - 2 * total(centre))
    low = sys.response(0.0, short=True)
    full = sys.response(0.0)
    freqs = eigh(sys.k, sys.m, eigvals_only=True)
    isol = eigh(
        sys.k + np.outer(sys.pick, sys.pick) / sys.cap, sys.m, eigvals_only=True
    )
    flight = np.sqrt((2 * centre["room"] * MASS) / (MG + centre["traction"]))
    result = dict(
        name=name,
        order=mesh.degree,
        shift=dx,
        q=q,
        kt=kt,
        ku=ku,
        kn=kn,
        ktE=ktE,
        kuE=kuE,
        knE=knE,
        kt0=low["k"].real,
        ku0=full["k"].real,
        g=short["short"] / dx,
        g0=low["g"].real,
        c=low["c"].real,
        delta=centre["kSlow"],
        critical=centre["relaxed"] ** 2 / (-kt) - centre["slow"] if kt < 0 else None,
        force=force,
        traction=centre["traction"],
        f0=np.sqrt(freqs[0]) / (2 * np.pi),
        f1=np.sqrt(isol[0]) / (2 * np.pi),
        flight=flight,
        room=centre["room"],
        stiff=sys.fixed_force,
    )
    print(
        name,
        mesh.degree,
        dx,
        kt,
        ktE,
        result["kt0"],
        ku,
        kuE,
        result["ku0"],
        kn,
        result["critical"],
        result["f0"],
        flush=True,
    )
    return result, sys


TYPES = (
    ("point", Cell, Vessel(), Pair(), 0.4, 60.0),
    ("wide", Cell, WIDE, EYES, 1.25, 100.0),
    ("sheet", Plane, replace(WIDE, wall=0.145), EYES, 1.25, 100.0),
)
FREQUENCIES = np.unique(
    np.r_[
        0.0,
        0.1,
        0.5,
        1.0,
        2.0,
        3.0,
        4.0,
        5.0,
        7.0,
        8.0,
        10.0,
        12.0,
        15.0,
        18.0,
        20.0,
        25.0,
        30.0,
        35.0,
        40.0,
        45.0,
        50.0,
        55.0,
        60.0,
        65.0,
        70.0,
        75.0,
        80.0,
        85.0,
        90.0,
        95.0,
        100.0,
        105.0,
        110.0,
        np.arange(111.0, 119.001, 0.125),
        120.0,
        125.0,
        130.0,
        140.0,
        150.0,
        160.0,
        180.0,
        200.0,
    ]
)


def spectra(system, kind):
    data = []
    for visc in [1.0, 4.0, 16.0]:
        for hz in FREQUENCIES:
            x = system.response(hz, damping=visc, conductance=10.0, parallel=0.05)
            diff = x["power"] - x["joule"] - x["visc"]
            if (
                abs(diff) > 1.0e-7 + 1.0e-10 * x["power"]
                or min(x["visc"], x["joule"]) < 0
            ):
                raise ArithmeticError("Power balance")
            data.append(
                dict(
                    name=kind,
                    mu=visc,
                    hz=hz,
                    short=x["ground"].real,
                    loss=x["ground"].imag,
                    g=x["g"].real,
                    gi=x["g"].imag,
                    c=x["c"].real - 0.05,
                    ci=x["c"].imag,
                    kr=x["k"].real,
                    ki=x["k"].imag,
                    joule=x["joule"],
                    visc=x["visc"],
                    draw=x["power"],
                    error=diff,
                )
            )
    return data


def modes():
    data = []
    bands = []
    all_rows = []
    for params in TYPES:
        for mesh, step in [
            (COARSE, 0.00016),
            (STEP, 0.00016),
            (THIN, 0.0004),
            (THIN, 0.00016),
            (FINE, 0.00016),
        ]:
            item, system = match(*params, mesh, step)
            data.append(item)
            if mesh in (THIN, FINE) and step == 0.00016:
                rows = spectra(system, item["name"])
                all_rows.extend([dict(order=mesh.degree, **r) for r in rows])
                if mesh == FINE:
                    bands.extend(
                        [
                            [
                                r[k]
                                for k in (
                                    "name",
                                    "mu",
                                    "hz",
                                    "short",
                                    "loss",
                                    "g",
                                    "gi",
                                    "c",
                                    "ci",
                                )
                            ]
                            for r in rows
                        ]
                    )
    save(
        "modes",
        dict(cases=data, signals=bands, rho=RHO, mu=MU, K=K, gravity=MG, mass=MASS),
        11,
    )
    table("spring", data)
    table("frequency", all_rows)


if __name__ == "__main__":
    modes()
