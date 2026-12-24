"""Tolerance to registration error under opposite handle positions, on one plate."""

import numpy as np
from dataclasses import replace
from scipy.optimize import differential_evolution
from scipy.stats import qmc
from .bowl_aperture import Mirrors, disk
from .bowl_spots import artwork, metal, trace, score, spin
from .bowl_drive import drive
from .bowl_report import save, table


def landmarks(choices, pts, rx=0.2, rz=0.7, center=-0.20):
    central = pts * [rx, rz] + [0, center]
    _, right = artwork(choices, pts)
    left = right * [-1, 1]
    return np.array([central, right, left])


def both(m, marks, eps, shift, near, far, form, alpha, y=0.0, tilt=0.0, size=1.0):
    # Local coords are relative to the same fixed rotation axis.
    slots = spin(marks * size, tilt) + shift
    result = []
    for i, sign in enumerate((1, -1)):
        active = slots[[0, i + 1]].reshape(-1, 2)
        tr = trace(m, active, sign * (30 + eps[i]))
        values = []
        for beta in [near[i], far[i]]:
            shape = score(tr, form, sign * beta, y, alpha)
            clear = (shape.reshape(6, 2, -1) == 0).mean(-1)
            values.append([*(clear.mean(0)), np.mean(clear[:, 0] - clear[:, 1])])
        result.append(values)
    return np.array(result)


def mechanics():
    output = []
    f = metal("drive")
    for mode, params in [
        ("path", f["fits"][5]["pars"]),
        (
            "relax",
            next(
                x["pars"]
                for x in metal("model")["variants"]
                if x["law"] == "both" and x["case"] == "main" and x["until"] == 69
            ),
        ),
    ]:
        for speed in [0.5, 1.0, 2.0, 4.0]:
            a = drive(params, "reverse", speed)
            output.append(dict(name=mode, rate=speed, plus=a[150, 2], minus=a[300, 2]))
    return output


def worst(form, sides, arc, case, reg):
    dt, dx, dz, dist, turna, turnb, yaw, ba, bb, za, zb, sz, printsize, index, x, z = (
        case
    )
    plate = replace(
        Mirrors(),
        side=0.8 + 1.5 * dx,
        eye=11 + 1.5 * dz,
        dist=235 + 5 * dist,
        trim=0.15 + 0.12 * dt,
    )
    j = min(123, 96 + int(14 * (index + 1))) - 27
    shape = {**form[j], "depth": form[j]["depth"] * (1 + 0.06 * sz)}
    dots = spin(sides * (1 + 0.01 * printsize), yaw) + np.array([x, z]) * reg
    readings = []
    for h, (sign, eps, angle, offset) in enumerate(
        ((1, turna, ba, za), (-1, turnb, bb, zb))
    ):
        points = dots[[0, h + 1]].reshape(-1, 2)
        tr = trace(plate, points, sign * (30 + eps))
        pair = []
        for beta in (angle * 0.5, 14.48 + angle * 2.17):
            code = score(tr, shape, sign * beta, 0.15 * offset, arc[j]["deg"]).reshape(
                6, 2, -1
            )
            F = (code == 0).mean(2)
            pair.append(np.mean(F[:, 0] - F[:, 1]))
        readings.append(pair)
    return np.array(readings) * [1, -1]


def test(reg, mode, shapes, arc, field, paired=True):
    def score(r, L=6):
        z = worst(shapes, field[L], arc, r, reg)
        return z[:, mode].mean() if paired else z[0, mode]

    fit = differential_evolution(
        score,
        [(-1, 1)] * 16,
        popsize=5,
        maxiter=13,
        polish=False,
        tol=0,
        atol=0,
        init="sobol",
        seed=198476 + mode,
    )
    pts = fit.population[fit.population_energies.argsort()[:10]]
    z = min([*pts, *np.sign(pts)], key=lambda p: score(p, 9))
    values = [score(z, power) for power in [6, 9, 11, 13]]
    replay = worst(shapes, field[13], arc, z, reg)[:, mode]
    return dict(
        reg=reg,
        side=mode,
        paired=paired,
        first=replay[0],
        second=replay[1],
        mean=replay.mean(),
        params=z,
        n=int(fit.nfev),
        power=values,
        margin=values[-1],
    )


def map_plate(choices, form):
    markers = landmarks(choices, disk(8))
    bound = np.arange(-12, 13) / 50
    out = []
    for x in bound:
        for y in bound:
            q = both(
                Mirrors(),
                markers,
                (0.0, 0.0),
                [x, y],
                [0.5, 0.5],
                [12.31, 12.31],
                form,
                -5.726031395,
            )
            out.append(
                dict(
                    dx=x,
                    dz=y,
                    ar=q[0, 0, 2],
                    ap=-q[0, 1, 2],
                    br=q[1, 0, 2],
                    bp=-q[1, 1, 2],
                )
            )
    return out


def main():
    choices = metal("inks")["choices"]
    forms = metal("shapes")["forms"]
    arc = metal("arc")["points"]
    variants = mechanics()
    fields = {p: landmarks(choices, disk(p)) for p in (6, 7, 9, 11, 13)}
    stats = []
    fail = []
    tests = 2 * qmc.Sobol(16, scramble=True, seed=89205).random_base2(9) - 1
    for reg in (0.1, 0.15, 0.2, 0.25):
        data = np.array([worst(forms, fields[7], arc, r, reg) for r in tests])
        first = data[:, 0, :].min(1)
        both = data.mean(1).min(1)
        stats.append(
            dict(
                reg=reg,
                n=len(data),
                first=int(np.sum(first <= 0)),
                firstMin=first.min(),
                lost=int(np.sum(both <= 0)),
                low=both.min(),
                q=np.quantile(both, 0.05),
            )
        )
        for s in range(2):
            for paired in [True, False]:
                r = test(reg, s, forms, arc, fields, paired)
                fail.append(r)
                print(reg, s, paired, r["margin"], r["mean"], flush=True)
    tests = map_plate(choices, forms[99 - 27])
    table("paired", tests)
    out = []
    for a in fail:
        out.append(
            dict(
                reg=a["reg"],
                side=a["side"],
                paired=a["paired"],
                first=a["first"],
                second=a["second"],
                average=a["mean"],
                margin=a["margin"],
                **{
                    k: v
                    for k, v in zip(
                        "edge x z distance turn_a turn_b tilt angle_a angle_b depth_a depth_b scale print frame offset_x offset_z".split(),
                        a["params"],
                        strict=True,
                    )
                },
            )
        )
    table("double", out)
    save(
        "paired",
        dict(
            marks=landmarks(choices, disk(0))[:, 0, :],
            mechanics=variants,
            stats=stats,
            fail=fail,
            sweep=tests,
        ),
    )


if __name__ == "__main__":
    main()
