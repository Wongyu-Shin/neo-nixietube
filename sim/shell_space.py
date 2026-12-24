"""Relaxed electromechanical upper limit for any *stationary neutral*
network supported on a concentric exterior. Rigid conducting sphere.
Only a centered axial fixed charge patch is varied in this file.
"""

from dataclasses import dataclass
import numpy as np
from scipy.linalg import solve_triangular
from .shell_field import Vessel, radial, shell, diffuse, optimum


@dataclass
class Boundary:
    vessel: Vessel
    order: int
    cut: int
    # blocks of the energy after a rotationally invariant initial whitening
    W: list
    L: list
    # up-step blocks of the derivative after final whitening
    B: list
    source: np.ndarray
    scale: np.ndarray
    degree: np.ndarray
    direct: np.ndarray

    def matvec(self, v):
        out = np.zeros_like(v)
        for i, t in enumerate(self.B):
            if v[i].any():
                out[i + 1] += t @ v[i]
            if v[i + 1].any():
                out[i] += t.T @ v[i + 1]
        return out

    def drive(self, sign, sd):
        """Return a, y with normalized response a + Bx, x in a ball
        centered on y/2 of radius norm(y)/2. The direct patch is stationary."""
        p = sign * diffuse(self.vessel, sd, self.cut)[1:]
        g = np.sqrt(self.degree * (self.degree + 1) / 2)
        induced = self.source + self.W[0] @ (p * self.scale)
        val = induced + self.direct * p
        diff = (g * induced - self.W[1] @ (g * p * self.scale)) / self.vessel.orbit
        y = np.zeros((len(self.L), self.cut))
        a = np.zeros_like(y)
        y[0] = -lower(self.L[0], val)
        a[1] = -lower(self.L[1], diff)
        return a, y


def lower(L, x):
    return solve_triangular(L, x, lower=True, check_finite=False)


def boundary(v, order, cut):
    """All real cosine orders on the drop through n=order. Higher
    exterior m channels have W=0. Sine channels begin at m=1, so
    their chain is a submatrix of the cosine one."""
    if order < 2 or cut < order + 1:
        raise ValueError("insufficient expansion")
    d = shell(v, cut)[2][1:]
    (y, b, *_), blocks = radial(v, order, cut, order, True)
    # Neutral exterior drops ell=0. It decouples from the floating metal.
    ell = np.arange(1, cut + 1, dtype=float)
    factor = b[1:] * np.sqrt(d)
    direct = factor / np.sqrt(v.unit)
    W = []
    L = []
    B = []
    eyes = np.eye(cut)
    for block in blocks:
        m = block.m
        u = np.zeros((len(block.t), cut))
        u[:, max(m - 1, 0) :] = block.t[:, int(not m) :]
        if m == 0:
            source = (block.drive @ u) * direct
        t = u * factor
        kernel = -t.T @ (block.inv @ t)
        W.append((kernel + kernel.T) * 0.5)
    W.append(np.zeros_like(W[0]))
    for m, h in enumerate(W):
        L.append(np.linalg.cholesky(eyes + h))
        if not m:
            continue
        g = np.sqrt(np.maximum(0.0, (ell - m + 1) * (ell + m))) * (
            0.5 if m > 1 else np.sqrt(0.5)
        )
        rhs = h * g - g[:, None] * W[m - 1]
        B.append(lower(L[-1], lower(L[-2], rhs.T).T) / v.orbit)
    return Boundary(
        v, order, cut, W, L, B, source, y[1:] / factor / np.sqrt(v.unit), ell, direct
    )


def operator_norm(B):
    # Each nonnegative entry bounds the spectral norm of an entire block.
    # A length-two walk gives tr[(Y^T Y)^2]^(1/4). Tridiagonal
    # comparison includes both the m=0 cosine sector and the sine sector.
    x = np.array([np.linalg.norm(m.T @ m) ** 0.5 for m in B])
    return np.linalg.eigvalsh(np.diag(x, -1) + np.diag(x, 1))[-1]


def comparison(B, limit):
    """Certify ||B|| < limit by block elimination on limit*I-B.
    Checkerboard parity changes B to -B, so the other end follows too."""
    d = np.eye(len(B[0])) * limit
    test = d
    for t in B:
        z = lower(np.linalg.cholesky(test), t.T)
        test = d - z.T @ z
    np.linalg.cholesky(test)
    return limit


def maximum(s, sign, sd, norm):
    a, y = s.drive(sign, sd)
    alpha = a + 0.5 * s.matvec(y)
    r = np.linalg.norm(y) * 0.5
    z = np.zeros_like(a)
    for i in range(2_000):
        p = alpha + s.matvec(z)
        raw = s.matvec(p)
        lam = np.linalg.norm(raw) / r
        residual = np.linalg.norm(raw - lam * z)
        if residual < 1.0e-11 * lam * r:
            break
        z = raw / lam
    else:
        raise ArithmeticError("maximum did not converge")
    x = y * 0.5 + z
    if abs(np.sum(x * (x - y))) > 1.0e-10 or abs(np.sum(x * p)) > 1.0e-11:
        raise ArithmeticError("wrong parity")
    k = np.sum(p * p)
    lower = k
    if lam <= norm**2:
        norm = comparison(s.B, np.sqrt(lam) * 0.99999)
    # Add the signed correction if z has not landed exactly on the sphere.
    upper = max(k, k + lam * (r * r - np.sum(z * z)) + residual**2 / (lam - norm**2))
    short = np.sum((a + s.matvec(y)) ** 2)
    return (
        dict(
            sign=sign,
            sd=sd,
            lower=lower,
            upper=upper,
            short=short,
            r=r,
            alpha=np.linalg.norm(alpha),
            multiplier=lam,
            norm=norm,
            fast=(np.linalg.norm(alpha) + norm * r) ** 2,
            step=np.linalg.norm(raw),
            residual=residual,
            iterations=i,
        ),
        x,
        p,
    )


def limits(s, sign, sd, norm, sample):
    from .shell_files import K

    d, x, p = maximum(s, sign, sd, norm)
    ref = optimum(s.vessel, sign, 0.0, sd, s.order, s.cut, 2).stiffness
    if abs(ref - d["short"]) > 1.0e-9:
        raise ArithmeticError("held boundary derivative disagreement")
    v = s.vessel
    d.update(
        wall=v.wall,
        gap=v.gap,
        n=s.order,
        cut=s.cut,
        ground=np.sqrt(0.1 * K / ref),
        q=np.sqrt(0.1 * K / d["upper"]),
        independent=ref,
    )
    curves = []
    if sample:
        _, y = s.drive(sign, sd)
        f = np.sqrt(shell(v, s.cut)[2][1:] * v.unit)
        # The port variation is odd. With the above energy normalization
        # its energy curvature is one. The absolute volt scale is arbitrary.
        port = p / np.linalg.norm(p)
        cols = np.zeros((4, len(x), s.cut))
        for m, L in enumerate(s.L):
            cols[0, m] = solve_triangular(L.T, x[m], lower=False) * f
            cols[1, m] = L @ (x[m] - y[m]) / f
            cols[2, m] = solve_triangular(L.T, port[m], lower=False) * f
            cols[3, m] = L @ port[m] / f
        cols[::2] /= 4 * np.pi * v.radius**2
        cols *= np.sqrt(2 * s.degree + 1)
        # Angular recurrence, batched over all signed viewing angles.
        from .shell_stress import basis

        angles = np.linspace(-90, 90, 361)
        t = basis(np.cos(np.deg2rad(angles)), s.cut, len(x) - 1)[:, 1:]
        t /= np.sqrt(2 * s.degree + 1)[:, None]
        t[1::2, :, angles < 0] *= -1
        curves = (cols.reshape(4, -1) @ t.reshape(-1, len(angles))).T
    return d, curves


def run():
    from .shell_files import save, table, K

    cases = []
    checks = []
    curves = []
    raw = []
    options = [(0, 0.4), (-1, 0.2), (-1, 0.4), (-1, 0.8), (-1, 1.25), (1, 0.4)]
    for v in [
        Vessel(),
        Vessel(wall=0.05, gap=0.042),
        Vessel(wall=0.145, gap=0.042),
        Vessel(wall=0.05, gap=0.10),
    ]:
        for n, cut in [(22, 95), (36, 155), (56, 246), (76, 348)]:
            s = boundary(v, n, cut)
            norm = operator_norm(s.B)
            for sign, width in options:
                final = n == 76
                item, trace = limits(
                    s,
                    sign,
                    width,
                    norm,
                    final and sign in [0, -1] and width in (0.4, 1.25),
                )
                checks.append(item)
                if final:
                    if len(trace):
                        for j, vals in enumerate(trace):
                            raw.append(
                                dict(
                                    i=len(cases),
                                    angle=0.5 * j - 90,
                                    **dict(
                                        zip(
                                            [
                                                "short_charge",
                                                "short_voltage",
                                                "read_charge",
                                                "read_voltage",
                                            ],
                                            vals,
                                        )
                                    ),
                                )
                            )
                        curves.append(dict(i=len(cases), trace=trace))
                    cases.append(item)
                print(len(checks), v.wall, v.gap, n, sign, width, item["q"], flush=True)
            del s
            radial.cache_clear()
    save("space", dict(cases=cases, steps=checks, curves=curves, K=K), digits=12)
    table("space", checks)
    table("surface", raw)


if __name__ == "__main__":
    run()
