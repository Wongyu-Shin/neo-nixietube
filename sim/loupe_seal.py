"""Equilibrium and material balances for a passive metal-in-oil ornament.

Pressure is kPa, length mm, volume µL, time days, temperature °C unless
otherwise specified. Length unit of the oil path is mm. No bubble,
headspace in the viewing cell, oil swelling into solids or phase change.
The back gas pocket is a separate compartment beyond the diaphragm.
"""

from dataclasses import dataclass, replace
from math import exp, pi
import numpy as np
from scipy.linalg import expm

from .loupe_film import Film
from .loupe_vertical import deformation, HEAD

P_ATM = 101.325
REF = 298.15
AIR = 0.2095
VM = 22.414  # µL/µmol at 0 C and 1 atm
GA = 4 * pi * 2**3 / 3
VIEW = 20.0 * 14 * 9
BASE = VIEW - GA
BETA = 0.00094
GLASS = 3.25e-6
RING = 16e-6
FEP = 94e-6
OXY = 11600.0
NIT = 5000.0
HOLE = 0.60
WALL = 2.0
DECK = 1.35
DEPTH = 0.65


@dataclass(frozen=True)
class Seat:
    label: str
    film: Film
    copies: int = 1
    alpha: float = FEP
    headspace: float = 3000.0
    turns: int = 0

    @property
    def extra(self):
        return self.turns * (2.5 + 6.0 * np.deg2rad(330.0))

    @property
    def area(self):
        return pi * self.film.radius**2 * self.copies

    @property
    def ports(self):
        # Each of the two 8 mm wells has a port. The single wider
        # well is fed through one off-centre port.
        return pi * HOLE**2 * self.copies

    @property
    def oil(self):
        return BASE + self.area * DEPTH + self.ports * (WALL + DECK + self.extra)

    def increase(self, alloy=1.0e-4):
        # First derivatives at 25 °C. The small in-plane change of
        # diaphragm radius is dropped in the mechanical solve.
        glass = VIEW + self.ports * WALL
        seat = self.area * DEPTH + self.ports * (DECK + self.extra)
        return self.oil * BETA + GA * alloy - 3 * (glass * GLASS + seat * RING)

    def tension(self, temp):
        f = self.film
        return f.initial + f.E / (1 - f.nu) * (RING - self.alpha) * (temp - 25.0)


SEATS = [
    Seat("pair", Film(4.0, initial=0.8), 2),
    Seat("wide", Film(8.0, initial=0.8)),
    Seat("steel", Film(12.0, 0.025, 200000.0, 0.30, 10.0), alpha=RING),
    Seat("loop", Film(8.0, initial=0.8), turns=2),
]


def load_case(seat, temp, modes=18, m=4, head=HEAD, fill=0.0, alloy=1.0e-4):
    inc = seat.increase(alloy)
    v = fill + inc * (temp - 25)
    f = replace(seat.film, modes=modes, initial=seat.tension(temp))
    if f.initial < 0:
        raise ValueError("unresolved compression")
    d = deformation(f, v / seat.copies, m=m, head=head)
    # Sealed reference volume, rigid except for diaphragm motion.
    gas = P_ATM * (1 + (temp - 25.0) / REF) / (1 - v / seat.headspace)
    centre = gas + d["pressure"]
    return dict(
        kind=seat.label,
        T=temp,
        R=f.radius,
        thickness=f.thick,
        n=seat.copies,
        oil=seat.oil,
        slopeV=inc,
        total=v,
        initial=f.initial,
        gas=gas,
        absolute=centre,
        wall=DEPTH + d["low"],
        **d,
    )


def conduit(rate=1.0, radius=HOLE, viscosity=9.75, length=WALL + DECK):
    # The port passes only the oil displaced from the viewing cell.
    # Poiseuille tube resistance plus Sampson's zero-length approximation.
    q = (BASE * BETA + GA * 0.0001 - 3 * VIEW * GLASS) * rate / 60 * 1.0e-9
    a = radius * 1.0e-3
    tube = 8 * viscosity * length * 0.001 * q / (pi * a**4)
    ends = 3 * viscosity * q / a**3
    return tube, ends  # Pa


def species(
    days,
    oil,
    head,
    perm,
    liquid,
    gas,
    air,
    leak=0.0,
    sink=False,
    open_air=False,
    b=0.28,
):
    """Isothermal binary approximation, quantities in equivalent µL(STP).

    perm and leak are in µL(STP)/atm/day. With sink the liquid pressure
    is pinned to zero from t=0+ and capture includes the initial inventory.
    """
    if min(days, perm, liquid, gas, air, leak) < 0 or min(oil, head, b) <= 0:
        raise ValueError("physical nonnegative inputs")
    vl = oil * b
    vg = head * 273.15 / REF
    start = liquid * vl
    if open_air:
        pg = air
        pl = 0.0 if sink else air + (liquid - air) * exp(-perm * days / vl)
        consumed = start + perm * air * days if sink else 0.0
        gained = pl * vl + consumed - start
    elif sink:
        # dp_g/dt=(leak*air-(perm+leak)*pg)/vg
        r = (perm + leak) / vg
        eq = air * leak / (perm + leak) if r > 0 else gas
        pg = eq + (gas - eq) * exp(-r * days)
        acc = days * eq - (gas - eq) * np.expm1(-r * days) / r if r > 0 else days * gas
        consumed = start + acc * perm
        pl = 0.0
        gained = leak * (air * days - acc)
    else:
        # Add net external inflow to the linear system for a mass check.
        A = np.array(
            [
                [-perm / vl, perm / vl, 0.0, 0.0],
                [perm / vg, -(perm + leak) / vg, leak * air / vg, 0.0],
                [0.0, 0.0, 0.0, 0.0],
                [0.0, -leak, leak * air, 0.0],
            ]
        )
        pl, pg, _, gained = expm(A * days) @ [liquid, gas, 1.0, 0.0]
        consumed = 0.0
    err = pl * vl + consumed - start - gained + (0.0 if open_air else (pg - gas) * vg)
    return dict(
        inside=pl * vl / VM,
        outside=pg * vg / VM,
        consumed=consumed / VM,
        net=gained / VM,
        gas=pg,
        liquid=pl,
        error=err,
    )


def inventory(
    seat,
    days,
    sat=0.0,
    ppm=10.0,
    ambient=False,
    leak=0.0,
    factor=1.0,
    n2=1.0,
    sink=False,
):
    k = seat.area * 0.001 * factor if seat.alpha == FEP else 0.0
    p = ppm * 1.0e-6
    o = species(
        days, seat.oil, seat.headspace, k * OXY, sat * AIR, p, AIR, leak, sink, ambient
    )
    n = species(
        days,
        seat.oil,
        seat.headspace,
        k * NIT,
        n2,
        1 - p,
        1 - AIR,
        leak,
        False,
        ambient,
        0.16,
    )
    return dict(
        oxygen=o["inside"],
        nitrogen=n["inside"],
        consumed=o["consumed"],
        external=o["net"],
        eq=(o["liquid"] + n["liquid"]) * P_ATM,
        gas=(o["gas"] + n["gas"]) * P_ATM,
        headO=o["gas"],
        oilO=o["liquid"],
        error=max(abs(o["error"]), abs(n["error"])),
    )
