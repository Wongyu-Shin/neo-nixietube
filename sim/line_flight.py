"""Photon escape after resonant reabsorption. No claims of a realised device."""

import argparse
import ctypes as ct
from dataclasses import dataclass, asdict
from pathlib import Path
import json
from functools import lru_cache, partial
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy import constants
from scipy.integrate import cumulative_trapezoid
from scipy.special import voigt_profile

from .gallium import profile
from .pulse_light import SPECTRUM, response

# λ in nm (vacuum), A in s^-1. Lines to the ground state from 1s2/1s4.
# https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable3.htm
LINES = {2: (73.58962, 6.12e8), 4: (74.37195, 4.86e7)}
T = 293.15


@dataclass(frozen=True)
class Chamber:
    x: float = 17.5
    y: float = 12.5
    lid: float = 9.0
    broadening: float = 1.0
    memory: float = 0.0
    diffusion: float = 0.0
    cylinder: float = 0.0
    bins: int = 524288
    cap: int = 120000


@lru_cache(maxsize=16)
def line(code, torr, multiplier=1.0, bins=524288):
    """NIST resonance width, natural line and thermal Doppler convolution.
    Quantile j averages the j-th stratum by its midpoint, not by a
    regularly spaced frequency grid. Emission and absorption share a profile.
    """
    wave, A = LINES[code]
    w = wave * 1.0e-9
    N = torr * 133.32236842105263 / (constants.k * T)
    r = constants.physical_constants["classical electron radius"][0]
    strength = 3 * A * w * w / (8 * np.pi**2 * r * constants.c)
    # NIST line shapes Eq.41. Å, cm^-3 and lower/upper degeneracies 1/3.
    dw = 8.6e-30 / np.sqrt(3.0) * (wave * 10) ** 3 * strength * N * 1.0e-6
    fwhm = dw * 1.0e-10 * constants.c / w**2
    half = A / (4 * np.pi) + multiplier * fwhm / 2.0
    sigma = np.sqrt(constants.k * T / (20.1797 * constants.u)) / w
    a = half / sigma
    integrated = np.pi * r * constants.c * strength
    core = voigt_profile(0.0, 1.0, a)
    # The integral is evaluated on both sides by reflection.
    x = np.expm1(np.linspace(0.0, np.log1p(1.0e10), 524289))
    y = voigt_profile(x, 1.0, a)
    integral = 2 * cumulative_trapezoid(y, x, initial=0.0)
    assert abs(integral[-1] - 1) < 1.0e-8
    u = (np.arange(bins) + 0.5) / bins
    sample = np.interp(u, integral, x)
    length = 1.0e3 * sigma / (integrated * N)
    steps = length / voigt_profile(sample, 1.0, a)
    assert np.isfinite(steps).all() and steps.min() > 0.0
    return dict(
        code=code,
        torr=torr,
        frequency_Hz=constants.c / w,
        nm=wave,
        rate=A,
        ns=1.0e9 / A,
        N=N,
        strength=strength,
        sigma_Hz=sigma,
        broadening_Hz=fwhm * multiplier,
        a=a,
        core_mm=length / core,
        mass_error=abs(integral[-1] - 1.0),
    ), steps


def coordinates(data, ids, subcell):
    """Decode the centre of each collision bin (10 bits per axis)."""
    sites = np.column_stack(
        np.unravel_index(ids, tuple(len(data[k]) for k in ("z", "y", "x")))[::-1]
    )
    h = float(np.diff(data["x"]).mean())
    p = (sites + subcell) * h + [data["x"][0], data["y"][0], 0.0]
    return np.ascontiguousarray(p)


def unpack(locations):
    return (((locations[:, None] >> np.arange(0, 30, 10)) & 1023) + 0.5) / 1024.0


def origins(data, s, code, n, seed, route, coarse=False):
    """Sample the initial excited atoms, using the recorded cascade branch
    to each lower term or the separately tracked direct 3s excitations."""
    c = json.loads(str(data["config"]))
    if route == "direct":
        raw = data["lower"]
        mask = raw[:, 0] % 4 == 5 - code
        ids = raw[mask, 0] // 4
        weight = raw[mask, 1].astype(float)
        where = raw[mask, 2]
    elif route == "cascade":
        levels = np.unique(
            [r["lower_eV"] for r in json.loads(SPECTRUM.read_text())["lines"]]
        )
        assert len(levels) == 4
        mask = [
            r["lower_eV"] == levels[5 - code]
            for r in json.loads(SPECTRUM.read_text())["lines"]
        ]
        strength = s.lines[:, mask].sum(1)
        raw = data["events"]
        ids = raw[:, 0] // 10
        weight = strength[raw[:, 0] % 10] * raw[:, 1]
        where = raw[:, 2]
    else:
        raise ValueError("unknown source")
    assert weight.sum() > 0.0
    rng = np.random.default_rng(seed)
    index = rng.choice(len(ids), size=n, p=weight / weight.sum())
    # Gas solver and revolved metal contour are independent geometries.
    # Sources below the contour are counted separately, never re-launched.
    subcell = rng.random((n, 3)) if coarse else unpack(where[index])
    return float(weight.sum() * c["weight"]), coordinates(data, ids[index], subcell)


@lru_cache(maxsize=2)
def meridian(planes=2049):
    r, z, *_ = profile(count=2501)
    r2 = np.interp(np.linspace(0, z[0], planes), z[::-1], r[::-1] ** 2)
    assert np.max(np.diff(r2, 2)) <= 0.0
    return z[0], r2


@lru_cache(maxsize=1)
def paired_meridian():
    from .bridge import bridge

    curve = bridge(3.0, points=2049)["points"]
    r2 = curve[:, 0] ** 2
    assert np.all(np.diff(r2, 2) <= 0)
    return 3.0, np.ascontiguousarray(r2)


def transport(folder, code, torr, p, seed, box=Chamber(), x=2.0, paired=False):
    f = ct.CDLL(str(folder.resolve() / "resonance.so")).neon_line_flights
    i, a = ct.c_int, ct.c_void_p
    f.argtypes = [i, ct.c_uint64, a, i, a, i, a, a, i, a]
    f.restype = i
    info, steps = line(code, torr, box.broadening, box.bins)
    top, curve = paired_meridian() if paired else meridian()
    cfg = np.array(
        [
            box.x,
            box.y,
            box.lid,
            x,
            top,
            info["ns"] * 0.001,
            box.memory,
            box.diffusion,
            box.cylinder,
        ],
        float,
    )
    assert box.lid >= top and box.y > np.sqrt(max(curve))
    points = np.ascontiguousarray(p, dtype=np.float64)
    if not (points.shape == (len(points), 3) and np.isfinite(points).all()):
        raise ValueError("origins")
    result = np.zeros((len(p), 6))
    status = f(
        len(p),
        seed,
        points.ctypes.data,
        len(steps),
        steps.ctypes.data,
        len(curve),
        curve.ctypes.data,
        cfg.ctypes.data,
        box.cap,
        result.ctypes.data,
    )
    if status:
        raise ArithmeticError(status)
    assert np.isfinite(result).all()
    return result


def settings():
    # All paths originate in a matched electron-transport run. Geometry
    # changes affect both fields and photons. Hold and broadening are
    # sensitivities, never inferred redistribution coefficients.
    out = {}
    for source in ("one0", "one1", "one2", "lifted", "lid", "sides", "tight", "middle"):
        out[source] = dict(
            source=source, n=65536 if source in ("one0", "lifted", "lid") else 24576
        )
    for tag, option in dict(
        memory50=dict(memory=0.5),
        memory90=dict(memory=0.9),
        narrow=dict(broadening=0.5),
        broad=dict(broadening=2.0),
        mobile=dict(diffusion=5.5e20 / line(4, 20)[0]["N"]),
        doubled=dict(bins=1048576),
        voxel=dict(coarse=True),
    ).items():
        out[tag] = dict(source="one0", n=8192 if tag == "memory90" else 16384, **option)
    return out


def reference(folder):
    rows = []
    for code in LINES:
        for torr in (20.0, 40.0, 80.0):
            box = Chamber(cylinder=4.5)
            p = np.zeros((24000, 3))
            info, _ = line(code, torr)
            history = transport(folder, code, torr, p, 44071 + code + int(torr), box)
            assert np.all(history[:, 0] == 3)
            t = info["ns"] * 0.001 / 0.205 * (box.cylinder * 1.0e6 / info["nm"]) ** 0.5
            med, high, tail = np.quantile(history[:, 2], [0.5, 0.9, 0.99])
            rows.append(
                dict(
                    code=code,
                    p=torr,
                    approx=t,
                    early=(high - med) / np.log(5),
                    late=(tail - high) / np.log(10),
                    n=len(history),
                )
            )
    (folder / "cylinder.json").write_text(json.dumps(rows))


def sample(folder, name, variant=None):
    options = settings()[name].copy() if variant is None else variant.copy()
    paired = options.pop("paired", False)
    prefix = "pair" if paired else "pulse"
    index = list(settings()).index(name) if variant is None else options.pop("stream")
    output = folder / f"uv-{name}.npz"
    if output.is_file():
        return
    source, n = options.pop("source"), options.pop("n")
    coarse = options.pop("coarse", False)
    boxpath = folder / f"{prefix}-{source}.npz"
    with np.load(boxpath) as loaded:
        keys = ["config", "x", "y", "z", "events", "lower", "stats"]
        data = {k: loaded[k] for k in keys}
    c = json.loads(str(data["config"]))
    box = Chamber(
        x=float(data["x"][-1]),
        y=float(data["y"][-1]),
        lid=float(data["z"][-1]),
        **options,
    )
    s = response(folder.parent / "inputs", c["p"])
    archive = dict(source=source, n=n, coarse=coarse, box=json.dumps(asdict(box)))
    totals = []
    for code in LINES:
        for step, route in enumerate(["direct", "cascade"]):
            seed = 353489 + 2961 * index + 101 * code + step
            count, p = origins(data, s, code, n, seed, route, coarse)
            assert (np.abs(p[:, :2]) < [box.x, box.y]).all() and (
                p[:, 2] <= box.lid
            ).all()
            result = transport(
                folder, code, c["p"], p, seed + 310057, box, x=c["x"], paired=paired
            )
            archive[f"{route}{code}"] = result
            totals.append(count)
    archive.update(totals=np.array(totals))
    assert sum(totals[0::2]) <= (data["stats"][:, 19].sum() * c["weight"] + 1.0e-5)
    assert sum(totals[1::2]) <= (data["stats"][:, 20].sum() * c["weight"] + 1.0e-5)
    np.savez_compressed(output, **archive)
    print(name, n, np.round(totals), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("tags", nargs="*")
    parser.add_argument("--jobs", type=int, default=2)
    args = parser.parse_args()
    if not args.tags or "cylinder" in args.tags:
        reference(args.folder)
    tags = [s for s in args.tags if s != "cylinder"] if args.tags else list(settings())
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        list(pool.map(partial(sample, args.folder), tags))
