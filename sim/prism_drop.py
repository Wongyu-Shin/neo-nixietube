"""Single-prism droplet lens on the 45 degree face.

The contact line is a pinned circle. Minimise area and gravitational energy
at fixed volume with P1 triangles. Do not predict motion after depinning.
Coordinates in mm are s downhill, t across, h outward. Volume in uL.
Contact angles on a reference PMMA from Sartori et al. 2015, Table 1.
"""

from argparse import ArgumentParser
import csv
import json
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

ROOT = Path(__file__).resolve().parents[1]
RHO = 997.0
SURFACE = 0.072
G = 9.80665
WATER = 1.333
PLASTIC = 1.49


def cap_mass(radius, angle):
    height = radius * np.tan(np.radians(angle) / 2)
    return np.pi * height * (3 * radius**2 + height**2) / 6


def grid(n):
    # Cluster points near the steep rim. Successive rings use the same
    # angles. Integrating on both diagonals with half weight preserves
    # mirror symmetry without preferring a direction at the quadrant seams.
    count = 4 * n
    radii = 1 - (1 - np.linspace(0, 1, n + 1)[1:]) ** 1.55
    angle = 2 * np.pi * np.arange(count) / count
    vertices = np.vstack(
        (
            [0.0, 0.0],
            (
                radii[:, None, None] * np.stack([np.cos(angle), np.sin(angle)], axis=1)
            ).reshape(-1, 2),
        )
    )
    j = np.arange(count)
    first = np.column_stack([0 * j, 1 + j, 1 + (j + 1) % count])
    faces = [first]
    other = [first]
    for layer in range(1, n):
        k = 1 + count * (layer - 1)
        a, b = k + j, k + (j + 1) % count
        c, d = a + count, b + count
        faces.extend([np.column_stack([a, c, d]), np.column_stack([a, d, b])])
        other.extend([np.column_stack([a, c, b]), np.column_stack([c, d, b])])
    return vertices, np.vstack(faces + other), count, radii


class Pinned:
    def __init__(self, radius, n=32):
        nodes, self.tris, self.ring, self.radii = grid(n)
        self.radius = radius
        self.xy = nodes * radius
        self.free = len(nodes) - self.ring
        xy = self.xy[self.tris]
        a = xy[:, 1] - xy[:, 0]
        b = xy[:, 2] - xy[:, 0]
        self.area = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) * 0.5
        assert self.area.min() > 0
        # Per-element basis gradients and the consistent mass matrix.
        diff = np.roll(xy, -1, axis=1) - np.roll(xy, 1, axis=1)
        self.B = diff[:, :, [1, 0]] * [1, -1] / (2 * self.area[:, None, None])
        self.area *= 0.5
        self.I = np.eye(2)
        self.mass = self.area[:, None, None] * (np.ones((3, 3)) + np.eye(3)) / 12
        self.v = self.sum(np.repeat(self.area[:, None] / 3, 3, axis=1))
        self.rows = np.repeat(self.tris, 3, axis=1).ravel()
        self.cols = np.tile(self.tris, (1, 3)).ravel()
        self.load = self.mdot(self.xy[:, 0])
        self.r = np.linalg.norm(self.xy, axis=1)

    def sum(self, local):
        return np.bincount(self.tris.ravel(), local.ravel(), minlength=len(self.xy))

    def mdot(self, x):
        return self.sum(np.einsum("fij,fj->fi", self.mass, x[self.tris]))

    def solve(self, volume, *, incline=45.0, rho=RHO, surface=SURFACE, gravity=G):
        if volume <= 0 or volume >= cap_mass(self.radius, 90):
            raise ValueError("use a single-valued height field, below a hemisphere")
        beta = rho * gravity * 1.0e-6 / surface
        bx = beta * np.sin(np.radians(incline))
        bz = beta * np.cos(np.radians(incline))
        # Initial spherical cap, projected to the required volume.
        lo, hi = 0.0, self.radius
        for _ in range(52):
            h = 0.5 * (lo + hi)
            if np.pi * h * (3 * self.radius**2 + h**2) < 6 * volume:
                lo = h
            else:
                hi = h
        R = (self.radius**2 + h * h) / (2 * h)
        z = np.maximum(0.0, np.sqrt(np.maximum(R**2 - self.r**2, 0)) - (R - h))
        z[self.free :] = 0
        z *= volume / (z @ self.v)

        def state(z):
            grad = np.einsum("fia,fi->fa", self.B, z[self.tris])
            factor = np.sqrt(1 + (grad**2).sum(axis=1))
            mz = self.mdot(z)
            energy = self.area @ (factor - 1) + z @ (bz * mz * 0.5 - bx * self.load)
            flow = np.einsum("fia,fa->fi", self.B, grad) * (self.area / factor)[:, None]
            g = self.sum(flow) + bz * mz - bx * self.load
            return energy, g, grad, factor

        m = self.free
        curve = []
        w = self.v[:m]
        for it in range(36):
            energy, g, grad, fac = state(z)
            curve.append(energy)
            pressure = (g[:m] @ w) / (w @ w)
            residual = max(abs(g[:m] - pressure * w))
            if residual < 1.0e-10:
                break
            metric = (
                self.I - grad[:, :, None] * grad[:, None, :] / fac[:, None, None] ** 2
            )
            K = (
                np.einsum("fia,fab,fjb->fij", self.B, metric, self.B)
                * (self.area / fac)[:, None, None]
                + bz * self.mass
            )
            H = coo_matrix(
                (K.ravel(), (self.rows, self.cols)), shape=(len(z), len(z))
            ).tocsc()[:m, :m]
            sol = spsolve(H, np.column_stack([-g[:m], w]), permc_spec="MMD_AT_PLUS_A")
            correction = (volume - z @ self.v - w @ sol[:, 0]) / (w @ sol[:, 1])
            step = sol[:, 0] + correction * sol[:, 1]
            if not np.isfinite(step).all():
                raise ArithmeticError("singular tangent")
            line = 1.0
            while line > 1.0e-6:
                other = z.copy()
                other[:m] += line * step
                if state(other)[0] <= energy + 1.0e-12 and min(other) >= -1.0e-8:
                    break
                line *= 0.5
            if line <= 1.0e-6:
                raise ArithmeticError("pinned surface lost stability")
            z = other
        if residual > 1.0e-7 or abs(z @ self.v - volume) > 1.0e-7:
            raise ArithmeticError("no convergence")
        # Recover the normal traction sin(theta) from the constrained
        # degrees of freedom. Each vertex collects halves of two boundary
        # edges, whose outward directions differ by 2 pi / ring.
        edge = 2 * self.radius * np.sin(np.pi / self.ring)
        force = (pressure * self.v[m:] - g[m:]) / edge
        if force.max() >= 1.0001:
            raise ArithmeticError("contact angle at the graph limit")
        angles = np.arcsin(np.clip(force, 0, 1))
        phase = 2 * np.pi * np.arange(self.ring) / self.ring
        rim = -2 * np.pi * self.radius * np.mean(np.cos(angles) * np.cos(phase))
        downslope = bx * volume
        self.z = z
        self.profile = np.vstack(
            [np.full(self.ring, z[0]), z[1:].reshape(-1, self.ring)]
        )
        self.radial = np.r_[0.0, self.radii * self.radius]
        self.history = curve
        return dict(
            diameter=2 * self.radius,
            volume=volume,
            mesh=len(z),
            height=float(z.max()),
            low=float(np.degrees(angles.min())),
            high=float(np.degrees(angles.max())),
            downhill=float(np.degrees(angles[0])),
            uphill=float(np.degrees(angles[self.ring // 2])),
            slope_mN=float(surface * downslope),
            rim_mN=float(surface * rim),
            residual=float(residual),
            volumeError=float(abs(z @ self.v - volume)),
            pressurePa=float(pressure * surface * 1.0e3),
        )

    def height(self, s, t):
        r = np.hypot(s, t)
        phi = np.arctan2(t, s) * self.ring / (2 * np.pi)
        k = np.floor(phi).astype(int)
        w = phi - k
        i = np.searchsorted(self.radial, r, side="right").clip(1, len(self.radial) - 1)
        u = (r - self.radial[i - 1]) / (self.radial[i] - self.radial[i - 1])

        def at(m):
            return (1 - w) * self.profile[m, k % self.ring] + w * self.profile[
                m, (k + 1) % self.ring
            ]

        return np.where(r < self.radius, (1 - u) * at(i - 1) + u * at(i), 0.0)


def transmission(n1, n2, mu):
    """Power coefficient, unpolarized input, lossless dielectric interface."""
    x = (n1 / n2) ** 2 * (1 - mu**2)
    cosine = np.sqrt(np.maximum(1 - x, 0))
    s = ((n1 * mu - n2 * cosine) / np.maximum(n1 * mu + n2 * cosine, 1.0e-15)) ** 2
    p = ((n2 * mu - n1 * cosine) / np.maximum(n2 * mu + n1 * cosine, 1.0e-15)) ** 2
    return np.where((x < 1) & (mu > 0), 1 - 0.5 * (s + p), 0.0)


def rays(body, observer=0.0, resolution=140, distance=30.0, span=84.0, height=64.0):
    """First transmitted branch to a standing print beyond the droplet.
    Positions where the entering ray meets the prism-water boundary are
    uniformly sampled within the footprint. No repeated internal bounces.
    """
    u = (np.arange(resolution) + 0.5) * 2 / resolution - 1
    S, T = np.meshgrid(u * body.radius, u * body.radius)
    inside = np.hypot(S, T) < body.radius
    s, t = S[inside], T[inside]
    alpha = np.radians(observer)
    incidence = np.pi / 4 + np.arcsin(np.sin(alpha) / PLASTIC)
    theta = np.arcsin(np.sin(incidence) * PLASTIC / WATER)
    tangent = np.tan(theta)
    # One positive intersection for the convex caps considered here.
    lo, hi = np.zeros_like(s), np.full_like(s, body.z.max() + 0.001)
    for _ in range(25):
        mid = (lo + hi) / 2
        inside_cap = body.height(s + tangent * mid, t) > mid
        lo = np.where(inside_cap, mid, lo)
        hi = np.where(inside_cap, hi, mid)
    h = (lo + hi) / 2
    a = s + tangent * h
    # Evaluate a unit normal using an inward step near the pinned circle.
    eps = np.minimum(
        0.012 * body.radius, np.maximum(1.0e-7, body.radius - np.hypot(a, t)) * 0.4
    )
    ds = (body.height(a + eps, t) - body.height(a - eps, t)) / (2 * eps)
    dt = (body.height(a, t + eps) - body.height(a, t - eps)) / (2 * eps)
    normal = np.stack([-ds, -dt, np.ones_like(h)])
    normal /= np.linalg.norm(normal, axis=0)
    initial = np.array([np.sin(theta), 0.0, np.cos(theta)])
    dot = initial @ normal
    delta = 1 - WATER**2 * (1 - dot**2)
    valid = (delta >= 0) & (dot > 0)
    out = initial[:, None] * WATER + normal * (
        np.sqrt(np.maximum(delta, 0)) - WATER * dot
    )
    Y = (a + h) / np.sqrt(2)
    Z = (h - a) / np.sqrt(2)
    dy = (out[2] + out[0]) / np.sqrt(2)
    dz = (out[2] - out[0]) / np.sqrt(2)
    step = (distance - Y) / np.maximum(dy, 1.0e-10)
    stop_t = t + step * out[1]
    stop_z = 25 + Z + step * dz
    card = (
        valid
        & (dy > 0)
        & (abs(stop_t) < span * 0.5)
        & (stop_z >= 0)
        & (stop_z <= height)
    )
    power = (
        transmission(1, PLASTIC, np.cos(alpha))
        * transmission(PLASTIC, WATER, np.cos(incidence))
        * transmission(WATER, 1, dot)
    )
    return dict(
        count=len(h),
        exit=float(valid.mean()),
        hit=float(card.mean()),
        power=float((power * card).mean()),
        dry=bool(np.sin(incidence) * PLASTIC > 1),
        s=s,
        t=t,
        endS=a,
        h=h,
        X=stop_t,
        Z=stop_z,
        escape=valid,
        card=card,
        energy=power,
        tangent=float(tangent),
    )


def export(folder):
    folder.mkdir(parents=True, exist_ok=True)
    path = ROOT / "web/app/prism"

    def calc(diameter, volume, n):
        body = Pinned(diameter / 2, n)
        record = body.solve(volume)
        return body, record

    checks = []
    for n in [20, 40, 72]:
        body, q = calc(2.8, 4.0, n)
        r = rays(body, resolution=2 * n)
        checks.append(
            dict(n=n, **q, **{k: r[k] for k in ("exit", "hit", "power", "count")})
        )
        print(checks[-1], flush=True)
    vertices = np.column_stack([body.xy, body.z])
    # A single diagonal per quad for the optical scene.
    np.savez_compressed(
        folder / "single.npz",
        coordinates=vertices,
        faces=body.tris[: len(body.tris) // 2],
        rim=body.ring,
    )
    rows = []
    beyond = []
    for diameter in [2.0, 2.4, 2.8, 3.2, 3.6, 4.0, 4.4, 4.8]:
        for angle in [64.0, 68.0, 72.0, 76.0, 80.0]:
            volume = float(cap_mass(diameter / 2, angle))
            try:
                _, q = calc(diameter, volume, 30)
            except ArithmeticError as issue:
                beyond.append(
                    dict(
                        start=angle, diameter=diameter, volume=volume, reason=str(issue)
                    )
                )
                continue
            rows.append(dict(start=angle, **q))
    pass_by_angle = []
    for degree in range(-9, 25, 3):
        opt = rays(body, degree, resolution=144)
        key = ["count", "exit", "hit", "power", "dry", "tangent"]
        pass_by_angle.append(dict(angle=degree, **{k: opt[k] for k in key}))
    s = np.linspace(-body.radius, body.radius, 201)
    shape = np.stack([s, body.height(s, s * 0)], axis=1).round(5).tolist()
    print([(a["angle"], a["exit"], a["hit"]) for a in pass_by_angle])
    (path / "single.json").write_text(
        json.dumps(
            dict(
                checks=checks,
                table=rows,
                omitted=beyond,
                section=shape,
                angles=pass_by_angle,
            ),
            separators=(",", ":"),
        )
        + "\n"
    )
    for label, records in [("lens", rows), ("rays", pass_by_angle)]:
        with (ROOT / f"web/public/lab/prism-{label}.csv").open("w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(records[0]))
            w.writeheader()
            w.writerows(records)


if __name__ == "__main__":
    p = ArgumentParser()
    p.add_argument("folder", type=Path)
    export(**vars(p.parse_args()))
