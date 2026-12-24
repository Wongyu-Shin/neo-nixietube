"""Check the coupled dynamics in SI units in an independent circuit simulator."""

from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import numpy as np

from .bowl_energy import G
from .bowl_switch import run, scales, TAU_MS


def deck(s, par, eta, pf, at, tau=TAU_MS):
    if not 0 < eta <= 1 or pf <= 0 or tau <= 0:
        raise ValueError("Invalid circuit")
    b, k, lam, mu = par
    gamma = scales(s, par, eta, pf)["pCmm"] * 1e-9
    return f"""Kinematic discrimination test / analogue equations in SI units, no bias
* Numeric analog x=m, v=m/s, h=m. Only port is in physical V.
* A reciprocal controlled current and force enforce energy balance.
.param mass={s.mass:.15g} grav={G} ell={s.length:.15g} fac={s.inertia:.15g}
.param cap={pf * 1e-12:.13g} gamma={gamma:.15g}
.param spring={(1 - eta) * s.mass * G * k / s.length:.15g} drag={s.mass * b / s.clock:.15g}
.param stationary={lam / s.clock:.15g} per_m={mu / s.length:.15g}
Cx x 0 1 IC={s.length * np.radians(s.first - s.ref):.15g}
Bdx 0 x I=V(v)
Cv v 0 {{mass*fac}} IC=0
Bforce v 0 I=mass*grav*sin(V(x)/ell)+drag*V(v)+spring*V(h)+gamma*V(port)
Ch h 0 1 IC={s.initial * s.length:.15g}
Bdh 0 h I=V(v)-(stationary+per_m*abs(V(v)))*V(h)
Cport port 0 {{cap}} IC={gamma * s.length * s.initial / (pf * 1e-12):.14g}
Gind 0 port v 0 {{gamma}}
Bloss port 0 I=cap*(stationary+per_m*abs(V(v)))*V(port)
Vgate gate 0 PWL(0 0 {at:.9f}m 0 {at + 1e-5:.9f}m 1 112m 1)
Bshunt port 0 I=cap*V(gate)*V(port)/{tau * 1e-3:.13g}
.option reltol=1e-8 abstol=1e-18 vntol=1e-10 gmin=1e-18 numdgt=15
.control
set wr_singlescale
set numdgt=15
tran 5u 112m 0 5u uic
wrdata check.dat V(x) V(v) V(h) V(port)
quit
.endc
.end
"""


def probe(s, par, eta, pf, at, path):
    with TemporaryDirectory() as temp:
        net = Path(temp) / "twin.cir"
        net.write_text(deck(s, par, eta, pf, at))
        log = subprocess.run(
            [str(path), "-b", str(net)],
            cwd=temp,
            capture_output=True,
            text=True,
            timeout=80,
        )
        if log.returncode or not (Path(temp) / "check.dat").exists():
            raise RuntimeError((log.stdout + log.stderr)[-1300:])
        t, x, v, h, port = np.loadtxt(Path(temp) / "check.dat").T
        if t[-1] < 0.11199 or not np.all(np.diff(t) > 0):
            raise ArithmeticError("incomplete transient")
        y, _, _ = run(s, par, eta, t * 1e3, at)
        amp = scales(s, par, eta, pf)["volt"]
        dx = (x - s.length * y[0]) * 1e6
        dv = (v - y[1] * s.length / s.clock) * 1000
        dh = (h - y[2] * s.length) * 1e6
        error = port - y[3] * amp
        ans = dict(
            eta=eta,
            cap=pf,
            at=at,
            n=len(t),
            um=max(abs(dx)),
            mm_s=max(abs(dv)),
            internal_um=max(abs(dh)),
            mV=1000 * max(abs(error)),
            maxV=max(abs(port)),
        )
        if ans["um"] > 0.05 or ans["mV"] > 30:
            raise ArithmeticError(ans)
        return ans
