"""A conditional pulse, not an ignition probability. Use after the neon stage."""

from __future__ import annotations
from dataclasses import asdict, dataclass
import ctypes as ct
import json
import time
from functools import lru_cache

import numpy as np

from .patch import Board
from .pulse_field import FAST, Box, PairBox, field_error

E = 1.602176634e-7  # pC per charge, also pJ per eV


@dataclass(frozen=True)
class Trial:
    q: float = 95.0
    p: float = 20.0
    x: float = 2.0
    gamma: float = 0.03
    kt: float = 0.5
    cut: float = 0.995
    mobility: float = 1.0
    diffusion: float = 0.0
    mode: int = 0
    share: int = 0
    count: int = 200
    weight: int = 128
    seed: int = 21733
    dt: float = 10.0
    until: float = 50000.0
    box: str = "fast"
    feedback: str = "full"
    record: bool = False
    cluster: int = 1
    merge_at: int = 30000
    first: float = 0.0
    onset: int = 1000

    def board(self):
        return {
            "fast": FAST,
            "sides": Board(half=17.4, side=4.0),
            "lid": Board(half=17.4, side=12.4, above=4.8),
            "tight": Board(half=17.4, side=4.0, above=4.8),
            "middle": Board(half=17.4, side=6.4, above=6.0),
            "base": Board(),
            "large": Board(half=22.4, side=16.8, above=12.0, below=8.0),
            "fine": Board(step=0.125, half=15.5, side=10.5),
            "mesh": Board(step=0.125, half=17.125, side=12.125),
        }[self.box]

    def domain(self):
        return Box(self.board(), self.x), self.q


@dataclass(frozen=True)
class Faces(Trial):
    ratio: float = 1.0
    variant: str = "base"

    def domain(self):
        from dataclasses import replace
        from .facing import models

        m = next(m for m in models() if m.name == self.variant)
        return PairBox(replace(m, x=self.x), self.ratio), self.q * (1 - self.ratio)


@lru_cache(maxsize=2)
def native(folder):
    lib = ct.CDLL(str(folder.resolve() / "pulse.so"))
    i, d, a = ct.c_int, ct.c_double, ct.c_void_p
    lib.pulse_new.argtypes = [i, i, i, d, a, a, a, a, a, ct.c_uint64, i, a]
    lib.pulse_new.restype = a
    lib.pulse_step.argtypes = [a, d, d, a, a, a, a, a]
    lib.pulse_step.restype = i
    lib.pulse_scan.argtypes = [a, d, d, a, a, a, i]
    lib.pulse_scan.restype = i
    lib.pulse_light.argtypes = [a]
    lib.pulse_light.restype = ct.POINTER(ct.c_uint32)
    lib.pulse_lower.argtypes = [a, ct.POINTER(i)]
    lib.pulse_lower.restype = ct.POINTER(ct.c_uint32)
    lib.pulse_free.argtypes = [a]
    lib.pulse_free.restype = None
    sigma = np.fromfile(folder / "wide.bin").reshape(70001, 50)
    loss = np.fromfile(folder / "loss.bin").reshape(48)
    return lib, sigma, loss


class Carriers:
    def __init__(self, folder, b, t, initial=None):
        assert (
            t.mode in (0, 1) and t.share in (0, 1, 2) and t.count > 0 and t.weight > 0
        )
        assert t.dt > 0 and t.until > 0 and t.q >= 0 and t.seed > 0
        assert t.feedback in ("full", "frozen", "surface")
        self.lib, self.sigma, self.loss = native(folder)
        self.box = b
        self.trial = t
        a = np.array(
            [t.p, t.kt, t.cut, t.gamma, t.mobility, t.diffusion, t.mode, t.share],
            dtype=np.float64,
        )
        assert 1 <= t.cluster <= 1000 and t.merge_at >= 0
        a = np.r_[a, t.cluster, t.merge_at, int(b.double)]
        assert np.isfinite(a).all()
        if initial is None:
            sites = b.sites
            blocks = int(np.ceil(t.count / len(sites)))
            rng = np.random.default_rng(t.seed)
            initial = np.vstack([rng.permutation(sites) for i in range(blocks)])[
                : t.count
            ]
        pos = np.ascontiguousarray(initial, dtype=np.float64)
        assert pos.shape == (t.count, 3) and (pos[:, 2] == 0).all()
        assert (pos[:, :2] > 0).all() and (
            pos[:, :2] < (np.array(b.size[::-1][:2]) - 1) * b.h
        ).all()
        self.state = self.lib.pulse_new(
            *b.size[::-1],
            b.h,
            a.ctypes.data,
            self.sigma.ctypes.data,
            self.loss.ctypes.data,
            b.body.ctypes.data,
            b.patch.ctypes.data,
            t.seed,
            t.count,
            pos.ctypes.data,
        )
        if not self.state:
            raise ArithmeticError("pulse allocation")
        if t.record:
            self.lib.pulse_light(self.state)

    def photons(self, n):
        if not n:
            return np.empty((0, 3), dtype=np.uint32)
        return np.ctypeslib.as_array(
            self.lib.pulse_light(self.state), shape=(int(n), 3)
        ).copy()

    def lower(self):
        n = ct.c_int()
        ptr = self.lib.pulse_lower(self.state, ct.byref(n))
        if not n.value:
            return np.empty((0, 3), dtype=np.uint32)
        return np.ctypeslib.as_array(ptr, shape=(n.value, 3)).copy()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.lib.pulse_free(self.state)
        self.state = None

    def scan(self, field):
        assert self.trial.gamma == 0.0
        n = self.trial.count
        out = np.zeros((n, 48))
        events = np.empty((n * 160 + 1024, 3))
        m = self.lib.pulse_scan(
            self.state,
            self.trial.until,
            field.liquid,
            field.phi.ctypes.data,
            out.ctypes.data,
            events.ctypes.data,
            len(events),
        )
        if m < 0:
            raise ArithmeticError(f"scan error {m}")
        assert m == out[:, 11].sum()
        assert np.all(out[:, 33] + out[:, :3].sum(1) == out[:, 3] + 1)
        assert np.all(out[:, 34] + out[:, 8:11].sum(1) == out[:, 3])
        return out, events[:m].copy()

    def push(self, field, dt):
        b = self.box
        q = E * self.trial.weight
        wall = np.zeros(b.patch.shape)
        gas = np.zeros(b.size)
        out = np.zeros(48)
        image = np.zeros((b.size[0], b.size[2]))
        phi = field.phi
        assert (
            phi.shape == gas.shape
            and phi.dtype == np.float64
            and phi.flags.c_contiguous
        )
        ret = self.lib.pulse_step(
            self.state,
            dt,
            field.liquid,
            phi.ctypes.data,
            wall.ctypes.data,
            gas.ctypes.data,
            out.ctypes.data,
            image.ctypes.data,
        )
        if ret:
            raise ArithmeticError(f"pulse step {ret}")
        assert (
            out[3] == out[13] + 2 * out[14] + 3 * out[15]
            and out[5] == out[16:26].sum() == image.sum()
        )
        assert abs(gas.sum() - out[34] + out[33]) < 1.0e-6
        assert abs(wall.sum() - out[9] + out[1] - out[12]) < 1.0e-6
        wall *= q
        gas *= q
        return wall, gas, out, image


def run(folder, t, verbose=0, save=None, limit=0, observer=None):
    start = time.perf_counter()
    box, q0 = t.domain()
    m = box.m
    macro = t.weight * E
    initial = box.surface(t.q)
    if observer is not None:
        box.observe = observer.flux
    field = box.solve(initial, q0)
    energy0 = field.energy
    wall, liquid, escaped = initial, q0, 0.0
    gas = np.zeros(box.size)
    if observer is not None:
        observer.start(box, initial, q0)
    stats = []
    frames = []
    frame_ticks = []
    atoms = []
    lower = []
    dt_record = 1000.0
    mid = len(m.y) // 2
    first_field = field.surface
    next_record = dt_record

    def mean(phi):
        return 0.5 * (phi[:, mid, :] + phi[:, mid - 1, :])

    def snapshot(s, wall, liquid, gas, step, clock):
        reduced = box.solve(wall, liquid) if step else s
        # Diagnostics compare the same free surface at this instant,
        # with and without the contribution of gas charges.
        delta = s.phi - reduced.phi
        frames.append(
            dict(
                wall=wall.copy(),
                projected=gas.sum(axis=1),
                volts=mean(s.phi) - s.liquid,
                space=mean(delta) - (s.liquid - reduced.liquid),
            )
        )
        frame_ticks.append(
            (
                step,
                clock,
                s.surface,
                reduced.surface,
                abs(delta - (s.liquid - reduced.liquid)).max(),
                s.liquid,
                reduced.liquid,
            )
        )

    if t.record:
        snapshot(field, wall, liquid, gas, 0, 0.0)
    credit = 0.0
    previous = np.zeros(48)
    starting = t.first > 0.0
    tick = 0
    clock = 0.0
    if verbose:
        print("start", t, round(field.surface, 4), round(field.energy, 4), flush=True)
    with Carriers(folder, box, t) as state:
        while clock < t.until - 1e-7 and (limit <= 0 or tick < limit):
            dt = min(t.first if starting else t.dt, t.until - clock)
            if t.record:
                dt = min(dt, next_record - clock)
            dw, new_gas, a, _ = state.push(field, dt)
            clock += dt
            new_wall = wall + dw
            new_liquid = liquid + (a[8] - a[0]) * macro
            escaped += (a[10] - a[2]) * macro
            tick += 1
            assert previous[33] + a[12] + a[3] == a[:3].sum() + a[33]
            assert previous[34] + a[3] == a[8:11].sum() + a[34]
            assert np.isfinite(a).all() and a[42] < 1.0e-6
            if a[34] >= t.onset:
                starting = False
            balance = new_wall.sum() + new_liquid + escaped + (a[34] - a[33]) * macro
            assert abs(balance) < 1e-7
            free_energy = (
                a[26] + a[31] + previous[32] - a[30] - a[29] - a[32] - a[41]
            ) * macro
            assert abs(free_energy) < 1.0e-6, free_energy
            error = 0.0
            defect = 0.0
            if t.feedback != "frozen":
                updated = box.solve(
                    new_wall, new_liquid, new_gas if t.feedback == "full" else None
                )
                if t.feedback == "full":
                    defect = field_error(
                        field, updated, wall, new_wall, liquid, new_liquid, gas, new_gas
                    )
                    assert defect >= -1.0e-8
                    error = (
                        (a[26] + a[28]) * macro - defect + updated.energy - field.energy
                    )
                    if abs(error) > 1.0e-5:
                        raise ArithmeticError((tick, error, defect))
                    credit += defect
                field = updated
            if observer is not None:
                observer.tick(clock, new_wall, new_liquid, new_gas, a)
            previous = a
            gas, wall, liquid = new_gas, new_wall, new_liquid
            stats.append(
                np.r_[
                    clock,
                    dt,
                    wall.sum(),
                    liquid,
                    escaped,
                    field.energy,
                    field.surface,
                    field.liquid,
                    defect,
                    error,
                    balance,
                    free_energy,
                    field.residual,
                    (wall * box.patch).sum(),
                    (new_gas * field.phi).sum(),
                    a,
                ]
            )
            if t.record:
                atoms.append(state.photons(a[43]))
                lower.append(state.lower())
                assert lower[-1][:, 1].sum() == a[4]
                if (
                    clock >= next_record - 1.0e-8
                    or clock >= t.until - 1.0e-8
                    or a[33] + a[34] == 0
                ):
                    snapshot(field, wall, liquid, gas, tick, clock)
                    next_record += dt_record
            if verbose and (tick % verbose == 0 or tick <= 3):
                print(
                    tick,
                    clock,
                    round(time.perf_counter() - start, 2),
                    round(field.surface, 3),
                    round(energy0 - field.energy, 4),
                    round(credit, 5),
                    *map(int, a[[3, 5, 11, 12, 33, 34]]),
                    flush=True,
                )
            if (a[33] + a[34]) == 0:
                break
    data = np.array(stats)
    print(
        "end",
        tick,
        round(time.perf_counter() - start, 1),
        clock,
        round(energy0 - field.energy, 4),
        round(credit, 4),
        data[:, [18, 20, 27]].sum(0),
        previous[33:35],
        flush=True,
    )
    if save:
        archive = {}
        if t.record:
            lights = np.concatenate(atoms)
            assert (
                len(lights) == data[:, 58].sum()
                and lights[:, 1].sum() == data[:, 20].sum()
            )
            assert np.array_equal(
                np.bincount(lights[:, 0] % 10, weights=lights[:, 1], minlength=10),
                data[:, 31:41].sum(axis=0),
            )
            archive.update(
                events=lights,
                frames=np.array(frame_ticks),
                lower=np.concatenate(lower),
                lower_steps=np.array(list(map(len, lower)), dtype=np.int32),
            )
            for k in frames[0]:
                archive["frame_" + k] = np.array(
                    [s[k] for s in frames], dtype=np.float32
                )
        np.savez_compressed(
            save,
            config=json.dumps(asdict(t)),
            stats=data,
            volts0=first_field,
            **archive,
            wall=wall,
            patch=box.patch,
            x=m.x,
            y=m.y,
            z=m.z[box.volume_slice],
            energy0=energy0,
        )
    return data
