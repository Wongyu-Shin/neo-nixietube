"""3-D field of a periodic monolayer under a sinusoidally charged dielectric.

One physical sphere per square cell, surrounded by FEP and tangent to each
face of the 25 µm layer. A Bloch phase accounts for an arbitrary period of the
charge wave along x. Exterior layers are represented by their exact spectral
Dirichlet-to-Neumann maps. Only the grain layer is voxelized. Positions in µm,
charge in µC/m², voltages in V and fields in V/µm = MV/m.
"""

import argparse
import csv
import json
from math import ceil
from pathlib import Path
import numpy as np
from scipy.fft import fft2, ifft2
from scipy.sparse.linalg import LinearOperator, cg

if __package__:
    from .layer import VAC, THICKNESS, ZNS, FEP, GLASS, MIX, FILL, ROOT, sheet, through
else:
    from layer import VAC, THICKNESS, ZNS, FEP, GLASS, MIX, FILL, ROOT, sheet, through


def solve(
    period=200.0,
    cover=12.5,
    gap=500.0,
    n=24,
    charge=100.0,
    uniform=False,
    fraction=FILL,
    permittivity=ZNS,
):
    """Solve for a complex wave exp(i k x), then put a crest at x=0.

    The returned field is the signed vertical component, averaged in the
    sphere. Also export the distribution over an x-z symmetry section.
    The homogeneous test reports the central field in the continuum limit.
    """
    if not (
        0 < fraction < np.pi / 6 and n >= 6 and gap > 0 and period >= 50 and cover >= 0
    ):
        raise ValueError("invalid monolayer")
    depth = THICKNESS
    pitch = depth * np.sqrt(np.pi / (6 * fraction))
    nz = n + 1
    nx = ny = ceil(pitch * n / depth)
    nx += 1 - nx % 2
    ny = nx
    dz, h = depth / n, pitch / nx
    x = h * (np.arange(nx) - nx // 2)
    z = dz * (np.arange(nz) - n / 2)
    # exp(i k x) is omitted from the stored envelope.
    k = 2 * np.pi / period
    phase = np.exp(1j * k * h)
    fx = 2 * np.pi * np.fft.fftfreq(nx, h)
    K = np.hypot(fx[None, :] + k, fx[:, None])
    up, trans = through(FEP, K * cover, 1 / np.tanh(K * gap))
    top = K * up
    bottom = K * GLASS
    # Interior links use the same discrete derivatives in the preconditioner.
    L = (4 / h**2) * (
        np.sin(0.5 * h * (fx[None, :] + k)) ** 2 + np.sin(0.5 * h * fx[:, None]) ** 2
    )
    zw = np.full((nz, 1, 1), dz)
    zw[[0, -1]] /= 2
    pivots = MIX * L * zw + 2 * MIX / dz
    pivots[0] += top - MIX / dz
    pivots[-1] += bottom - MIX / dz
    for i in range(n):
        pivots[i + 1] -= (MIX / dz) ** 2 / pivots[i]
    inv = 1 / pivots
    ratios = (MIX / dz) * inv[:-1]
    shape = (nz, ny, nx)
    size = nz * ny * nx

    def invert(v):
        q = fft2(v.reshape(shape), axes=(1, 2))
        for i in range(n):
            q[i + 1] += ratios[i] * q[i]
        q *= inv
        for i in range(n - 1, -1, -1):
            q[i] += ratios[i] * q[i + 1]
        return ifft2(q, axes=(1, 2), overwrite_x=True).ravel()

    r2 = x[None, None, :] ** 2 + x[None, :, None] ** 2 + z[:, None, None] ** 2
    sphere = r2 < (depth / 2) ** 2
    # Harmonic face coefficients for the piecewise dielectric.
    eps = np.full(shape, MIX) if uniform else np.where(sphere, permittivity, FEP)
    resist = 1 / eps
    ax = (2 * zw / h**2) / (resist + np.roll(resist, -1, axis=2))
    ay = (2 * zw / h**2) / (resist + np.roll(resist, -1, axis=1))
    az = (2 / dz) / (resist[:-1] + resist[1:])

    def apply(v):
        v = v.reshape(shape)
        f = ax * (v - phase * np.roll(v, -1, axis=2))
        r = f - phase.conjugate() * np.roll(f, 1, axis=2)
        f = ay * (v - np.roll(v, -1, axis=1))
        r += f - np.roll(f, 1, axis=1)
        f = az * (v[:-1] - v[1:])
        r[:-1] += f
        r[1:] -= f
        r[0] += ifft2(top * fft2(v[0]))
        r[-1] += ifft2(bottom * fft2(v[-1]))
        return r.ravel()

    rhs = np.zeros(shape, complex)
    rhs[0] = charge * trans[0, 0] / VAC
    a = LinearOperator((size, size), matvec=apply, dtype=complex)
    pre = LinearOperator((size, size), matvec=invert, dtype=complex)
    residuals = []
    sol, info = cg(
        a,
        rhs.ravel(),
        M=pre,
        atol=0.0,
        rtol=5e-9,
        maxiter=75,
        callback=lambda v: residuals.append(1),
    )
    if info:
        raise RuntimeError(f"conjugate gradients did not converge {info}")
    residual = np.linalg.norm(apply(sol) - rhs.ravel()) / np.linalg.norm(rhs)
    phi = sol.reshape(shape) * np.exp(1j * k * x)
    # Average the integrated vertical derivative for voxel segments wholly
    # inside the particle. An interface segment may contain two media.
    normal = (phi[:-1] - phi[1:]) / dz
    inside = sphere[1:] & sphere[:-1]
    mean = float(normal[inside].real.mean())
    imag = float(normal[inside].imag.mean())
    middle = slice(n // 2 - 1, n // 2 + 1)
    center = float(np.mean(normal[middle, ny // 2, nx // 2].real))
    approx = sheet(period, cover, gap, charge)
    analytic = approx["normal" if uniform else "grain"]
    area = float(np.sum(zw * sphere) * h * h / (pitch**2 * depth))
    section = normal.real[:, ny // 2, :]
    peak = float(np.abs(section).max())
    section = dict(peak=peak, field=np.rint(section / peak * 1000).astype(int).tolist())
    return dict(
        period_um=period,
        cover_um=cover,
        gap_um=gap,
        fill=fraction,
        pitch_um=float(pitch),
        n=n,
        nodes=size,
        discrete_fill=area,
        mean_MV_m=mean,
        center_MV_m=center,
        analytic_MV_m=float(analytic),
        imaginary=imag,
        iterations=len(residuals),
        residual=float(residual),
    ), section


def study(folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    rows = []
    sections = []
    for period in (50, 100, 200, 500, 2000):
        for cover in (0.0, 12.5, 25.0, 100.0):
            for n in (16, 32, 48):
                if n == 48 and period not in (50, 200, 2000):
                    continue
                dest = folder / f"{period}-{cover}-{n}.json"
                if dest.exists():
                    row, section = json.loads(dest.read_text())
                else:
                    row, section = solve(period, cover, n=n)
                    dest.write_text(json.dumps([row, section]))
                print(
                    period,
                    cover,
                    n,
                    round(row["mean_MV_m"], 6),
                    round(row["center_MV_m"], 6),
                    round(row["analytic_MV_m"], 6),
                    flush=True,
                )
                rows.append(row)
                if n == 32:
                    sections.append({**row, **section})
    with (ROOT / "web/public/lab/metal-grains.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    (ROOT / "web/app/gallium/layer/grains.json").write_text(
        json.dumps(dict(rows=rows, sections=sections), separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder")
    study(p.parse_args().folder)
