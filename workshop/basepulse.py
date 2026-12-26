"""Compare a bounded 3.75 kHz drive at several *open* separations.

Carrier harmonics are RMS phasors. Band frequencies are positive; a negative
coefficient means a phase reversal. The sign-sensitive envelope peaks are
bounded using a nearest-grid derivative estimate, not a triangle sum.
"""

from dataclasses import dataclass, replace
from pathlib import Path
from math import pi
import json
import sys
import numpy as np
from .single import setup, COARSE, MID, FINE, HIGH, field_bands, slow_force, winding_loss, drive, tip
from .poles import Winding
from .singleload import WIRE, resultant
from .rockstudy import numbers
from .swirlcheck import sheet
from . import save, PLANS

BANDS = 4096
SPEED = np.arange(8000, 8351, 25)
CARRIER = 3750.0
GAPS = [4, 5, 6, 8]
GRIDS = {
    "rough": (COARSE, dict(cut=6, samples=6)),
    "mid": (MID, {}),
    "fine": (FINE, dict(samples=12)),
    "high": (HIGH, dict(samples=16, cut=11, nt=64, res=(16, 18, 4))),
}


def pulse(label):
    if label == "soft":
        # 1/2 + (9 cos phase - cos(3 phase))/16
        return np.array([-1.0, 0.0, 9.0, 16.0, 9.0, 0.0, -1.0]) / 32
    if label == "original":
        return np.array([1.0, 4.0, 6.0, 4.0, 1.0]) / 16
    if label == "cosine":
        return np.array([1.0, 2.0, 1.0]) / 4
    raise KeyError(label)


def ceiling(k, u, count=BANDS):
    # For every phase the distance to the nearest sample is <= pi/count.
    mat = np.exp(-2j * pi * np.arange(count)[:, None] * k / count)
    mx = np.abs(mat @ u).max()
    return np.sqrt(2) * np.array([mx, mx + pi / count * np.sum(abs(k * u))])


@dataclass(frozen=True)
class Trial:
    speed: float = 8.15
    carrier: float = CARRIER
    pulse: str = "soft"
    cycles: int = 72
    loss: float = 0.005
    volts: float = 12.0
    peak: float = 3.0
    extra: float = 0.0
    watts: float = 1.25
    factor: float = 1.0
    double: bool = False


def source(q, t):
    p = pulse(t.pulse)
    amp = p / np.linalg.norm(p)
    bands, _, _, _ = field_bands(q, t.speed, t.carrier, len(p) - 1)
    k, _, hz, z, fields = bands
    assert np.all(k == k.astype(int))
    c = q.base.c
    ends = c.R * (WIRE / c.copper - 1)
    imped = z + ends + t.extra
    i, v = ceiling(k, amp), ceiling(k, amp * imped)
    loss = (amp**2) @ imped.real
    rms = min(t.peak / i[1], t.volts / v[1], np.sqrt(t.watts / loss))
    heat = (amp**2) @ np.array([winding_loss(q, f).sum() + ends for f in hz])
    pool = (amp**2) @ np.array([q.base.match(f)["watts"].sum() for f in hz])
    np.testing.assert_allclose(heat + pool + t.extra, loss, atol=1e-10)
    field = np.array([tip(q.base, f) for f in hz])
    drive_bands = (k, amp, hz, z, fields)
    C = slow_force(q, drive_bands) * rms**2
    coeff = resultant(q, drive_bands) * rms**2
    angle = 2 * pi * np.arange(BANDS) / BANDS
    F = (np.exp(-1j * np.outer(angle, np.arange(len(coeff)))) @ coeff).real
    return C, dict(
        gap=c.gap,
        offset=c.offset,
        mu=c.mu,
        speed=t.speed,
        carrier=t.carrier,
        shape=t.pulse,
        limitV=t.volts,
        limitA=t.peak,
        ohm=t.extra,
        cycles=t.cycles,
        loss=t.loss,
        factor=t.factor,
        rms=rms,
        volts=np.linalg.norm(imped * amp) * rms,
        peakA=i[0] * rms,
        boundA=i[1] * rms,
        peakV=v[0] * rms,
        boundV=v[1] * rms,
        copper=heat * rms**2,
        pool=pool * rms**2,
        total=loss * rms**2,
        flux=ceiling(k, amp * field)[1] * rms * 1000,
        peakZ=F[:, 1].max() * 1000,
        peakX=abs(F[:, 0]).max() * 1000,
        hinge=q.frequency,
    )


def one(q, t, keep=False):
    C, el = source(q, t)
    per = q.mesh[-1] * (2 if t.double else 1)
    try:
        st, out, span = drive(
            q, C, t.speed, "none", cycles=t.cycles, per=per, loss=t.loss, window=t.factor
        )
    except ArithmeticError:
        if t.double:
            raise
        per *= 2
        st, out, span = drive(
            q, C, t.speed, "none", cycles=t.cycles, per=per, loss=t.loss, window=t.factor
        )
    hist = out[0][-2 * per :]
    wall = q.trace(hist)
    scan = np.ptp(wall.reshape(2, per, -1), axis=1)
    assert np.max(abs(span - np.min(scan, axis=0))) < 1e-10
    info = numbers(
        dict(
            **el,
            steps=per,
            mean=st["mean"],
            peak=st["peak"],
            minimum=st["whole"],
            area=st["area"],
            surface=st["surface"],
            peakAgain=span.max(),
            meanAgain=span.mean(),
            moving=np.mean(span >= 0.01),
            drift=st["drift"],
            work=st["work"],
            heat=st["heat"],
            friction=st["friction"],
            stored=st["energy"],
            balance=st["err"],
            low=st["edgeMin"],
        )
    )
    if not keep:
        return info, None
    idx = np.arange(0, len(hist), per // 48)
    a = np.einsum("tnk,nrk->tnr", hist[idx], q.modes) * 1000
    a[:, 0] += q.top * 1000
    np.testing.assert_allclose(a[:, :, -1] @ q.phase.T - q.top[-1] * 1000, wall[idx], atol=1e-10)
    return info, dict(
        a=a,
        x=q.x * 1000,
        span=span,
        line=wall[idx],
        height=q.top[-1] * 1000,
        idx=idx,
        start=(t.cycles - 2 + 1 / per) / t.speed,
    )


MAIN = Trial()


def jobs(group):
    if group == "scan":
        for g in GAPS:
            yield (
                "mid",
                Winding(gap=g),
                {"d" + str(g) + "f" + str(s): replace(MAIN, speed=s / 1000, cycles=48) for s in SPEED},
            )
    elif group == "fit":
        for g in [4, 8]:
            yield (
                "fine",
                Winding(gap=g),
                {
                    ("near" if g == 4 else "outer") + str(s): replace(MAIN, speed=s / 1000)
                    for s in range(8050, 8276, 25)
                },
            )
    elif group == "tracks":
        yield "fine", Winding(gap=4), dict(main=MAIN)
        yield (
            "fine",
            Winding(gap=8),
            dict(far=MAIN, before=replace(MAIN, carrier=4500.0, pulse="original", speed=8.10)),
        )
    elif group == "matched":
        yield (
            "fine",
            Winding(gap=4),
            {"matched" + k: replace(MAIN, watts=0.32, pulse=k) for k in ["original", "cosine", "soft"]},
        )
    elif group == "sensitivity":
        for g in [4, 8]:
            seq = [
                ("old", dict(pulse="original")),
                ("slow", dict(pulse="cosine")),
                ("12V2A", dict(peak=2.0)),
                ("5V3A", dict(volts=5.0)),
                ("warm", dict(extra=0.1)),
                ("loss", dict(loss=0.020)),
                ("stick", dict(factor=2.0)),
                ("weak", dict(factor=0.5)),
                ("highHz", dict(carrier=4500.0)),
                ("lowHz", dict(carrier=3000.0)),
            ]
            yield "fine", Winding(gap=g), {"g" + str(g) + k: replace(MAIN, **x) for k, x in seq}
        for name, c in [
            ("air", Winding(gap=4, mu=1)),
            ("mu30", Winding(gap=4, mu=30)),
            ("east8", Winding(gap=4, shift=8)),
            ("east12", Winding(gap=4, shift=12)),
            ("lift05", Winding(gap=4.5)),
            ("lift1", Winding(gap=5)),
        ]:
            yield "fine", c, {name: MAIN}
    elif group == "convergence":
        for grade in ["rough", "mid", "fine", "high"]:
            v = (
                dict(
                    clock=replace(MAIN, double=True),
                    early=replace(MAIN, cycles=24),
                    late=replace(MAIN, cycles=144),
                )
                if grade == "fine"
                else {grade: MAIN}
            )
            yield grade, Winding(gap=4), v
    else:
        raise KeyError(group)


def process(path, group):
    target = path / "pulses"
    target.mkdir(parents=True, exist_ok=True)
    rows = {}
    for level, c, tasks in jobs(group):
        mesh, opts = GRIDS[level]
        q = setup(path, "glass", mesh, c, **opts)
        for key, t in tasks.items():
            info, video = one(q, t, key == "main")
            print(
                group,
                key,
                level,
                *(
                    round(info[k], 7)
                    for k in ["speed", "boundA", "boundV", "total", "mean", "peak", "surface", "drift"]
                ),
                flush=True,
            )
            rows[key] = dict(mesh=level, **info)
            if video:
                np.savez(target / (key + ".npz"), **video)
        del q
    (target / (group + ".json")).write_text(json.dumps(rows, allow_nan=False), encoding="utf-8")


GROUPS = ["scan", "fit", "tracks", "sensitivity", "convergence", "matched"]


def export_surface(path):
    d = path / "pulses"
    rows = []
    with np.load(d / "main.npz") as q:
        h = q["a"]
        assert h.shape == (96, 24, 97)
        h.astype("<f4").tofile(PLANS / "cup-surface.f32")
        for j in range(96):
            base = float(q["start"]) + j / (48 * MAIN.speed)
            rows.append([j, base, *(q["line"][j] + q["height"])])
        curve = dict(start=float(q["start"]), height=float(q["height"]), line=q["line"], span=q["span"])
    sheet("cup-wall", "frame time_s " + " ".join(f"h{i}_mm" for i in range(24)), rows)
    return numbers(curve)


def pack(path):
    d = path / "pulses"
    records = {}
    values = []
    track = export_surface(path)
    fields = """mesh gap_mm shift_mm mu_r slosh_Hz carrier_Hz waveform V_limit A_limit extra_ohm cycles added_damping wall_factor
      I_rms_A V_rms_V I_sample_A I_bound_A V_sample_V V_bound_V wire_W alloy_W total_W B_face_bound_mT Fz_sample_mN Fx_abs_sample_mN pinned_Hz
      steps_two_pi mean_mm max_mm min_both_mm area_mm2 surface_mm max_both_mm mean_both_mm share_ge10um drift_mm
      input_uJ damping_uJ contact_uJ remaining_uJ error min_wall_height_mm""".split()
    for group in GROUPS:
        block = json.loads((d / (group + ".json")).read_text())
        for key, row in block.items():
            assert key not in records and len(row) == len(fields)
            records[key] = row
            values.append([group, key, *row.values()])
    assert records["near8150"] == records["main"]
    assert records["outer8150"] == records["far"]
    sheet(
        "cup-drive",
        "group id heat_cap_W " + " ".join(fields),
        ([g, key, 0.32 if g == "matched" else 1.25, *vals] for g, key, *vals in values),
    )
    save("cup", dict(track=track, records=records, speed=SPEED.tolist(), gap=GAPS))
    print("Pulse and gap trials", len(values))


def publish(path, groups):
    for key in groups or [*GROUPS, "pack"]:
        if key == "pack":
            pack(path)
        elif key == "surface":
            export_surface(path)
        else:
            process(path, key)


if __name__ == "__main__":
    publish(Path(sys.argv[1]), sys.argv[2:])
