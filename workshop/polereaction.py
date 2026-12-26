"""Magnetic feedback from the current in the liquid through one or four rods.

Project the vacuum response onto a small orthonormal basis for each
azimuthal harmonic. The ferrite breaks continuous rotational symmetry.
For four rods, only orders with the same residue mod 4 are coupled.
One off-centre rod couples all orders.
"""

from math import pi
import numpy as np
from .swirl import MU0, ring
from .poles import normal_drive, panels, response, potentials, cloud, pair_L, linkage


def gradient(r, z, a, m, base):
    """Field-radius and height derivatives of <cos(m theta)/distance>."""
    u = (r * r + a * a + z * z) / (2 * r * a)
    F = base[abs(m)]
    d = (abs(m) - 0.5) * (u * F - base[abs(abs(m) - 1)]) / (u**2 - 1)
    return d * (1 / a - u / r) - 0.5 * F / r, d * z / (a * r)


def incident(b, geometry, orders):
    """Map volume-weighted currents to H dot n on the first core.

    Take the curl at the target of the same ring potential used for the
    liquid. All targets are exterior. The azimuthal factors rotate the
    cylindrical basis to the local face normal.
    """
    g = geometry
    result = [[] for _ in orders]
    for k in range(0, len(g.area), 64):
        sl = slice(k, k + 64)
        x, y, t = g.xyz[sl].T[:, :, None]
        i, j, w = g.N[sl].T[:, :, None]
        r = np.hypot(x, y)
        z = t - b.zc
        a = b.rc
        u = (i * x + j * y) / r
        v = (-i * y + j * x) / r
        az = (x + 1j * y) / r
        needed = {abs(m + delta) for m in orders for delta in (-1, 0, 1)}
        base = {m: ring(m, r, a, z) for m in sorted(needed | {abs(m - 1) for m in needed})}
        grad = {m: gradient(r, z, a, m, base) for m in sorted(needed)}
        for output, m in zip(result, orders):

            def combine(n):
                d, h = grad[abs(n)]
                # Coefficients multiplying A_r,A_z,A_phi in n dot curl A
                return np.array(
                    [v * h - w * 1j * m * base[abs(n)] / r, -u * h + w * (d + base[abs(n)] / r)]
                )

            low, high = combine(m - 1), combine(m + 1)
            even = (low + high) * 0.5
            odd = (low - high) * 0.5
            pr = even[0] + 1j * odd[1]
            pz = u * 1j * m * base[abs(m)] / r - v * grad[abs(m)][0]
            pp = even[1] - 1j * odd[0]
            center = np.concatenate([f * b.vol * (az**m / (4 * pi)) for f in (pr, pz, pp)], axis=1)
            output.append((b.T.T @ center.T).T)
    return [np.vstack(out) for out in result]


def return_map(b, g, modes, nt=40, *, ring=True):
    """Map rod pole densities to face potentials. Strings run away from liquid."""
    x, y, z = g.xyz.T
    phi = (np.arange(nt) + 0.5) * 2 * pi / nt
    w = np.cos(phi)[:, None]
    h = np.sin(phi)[:, None]
    weights = np.exp(-1j * np.outer(modes, phi)) * (4 if ring else 1) / nt
    A = np.zeros((len(b.r), len(modes), len(z)), complex)
    ru = x * w + y * h
    rv = -x * h + y * w
    # pot along r is rv, along phi is r - ru. Integrate in small tiles.
    for j in (0, 2):
        for k in range(b.cut[j], b.cut[j + 1], 16):
            sl = slice(k, min(k + 16, b.cut[j + 1]))
            r = b.r[sl, None, None]
            dz = b.z[sl, None, None] - z
            delta = r - ru
            length = np.sqrt(delta * delta + rv * rv + dz * dz)
            d = (rv if j == 0 else delta) / (length * (length + dz))
            A[sl] = (
                (weights.real @ d + 1j * (weights.imag @ d))
                * g.area
                * (MU0 / (4 * pi))
                * b.sq[sl, None, None]
            )
    return list(np.moveaxis(A, 1, 0))


class DrivenMode:
    def __init__(self, model, idx):
        self.model = model
        self.idx = idx
        self.m = model.orders[idx]

    def current_density(self, f, current=1.0, speed=0.0):
        vector = self.model.match(f, speed)["j"][self.model.part[self.idx]]
        return (self.model.basis[self.idx] @ vector) * current

    def power(self, f, current=1.0, speed=0.0):
        vals = self.model.match(f, speed)
        return (vals["torque"][self.idx] * current**2, vals["watts"][self.idx] * current**2)


class Feedback:
    def __init__(self, b, c, orders=(1, -3, 5, -7, 9), res=(12, 12, 3), nt=48, steps=8, *, ring=True):
        self.c = c
        self.b = b
        self.orders = orders
        g = self.g = panels(c, *res)
        self.ring = ring
        # Four-coil impedances are expressed for two coils in series.
        self.series = 2 if ring else 1
        self.phase = orders[0] % 4 if ring else 0
        # At unit relative permeability there is no interface and the
        # induced pole density vanishes, including the reaction to eddy currents.
        R = (
            np.zeros((len(g.area) + 1, len(g.area)), complex)
            if c.mu == 1
            else response(g, c.mu, ring=ring, phase=self.phase)
        )
        drive = normal_drive(g, c, ring=ring, phase=self.phase)
        x = R @ drive
        self.bias = abs(x[-1]) / abs(drive).max()
        self.charge = x[:-1]
        self.bare, _ = potentials(b, c, orders, nt=nt, ring=ring)
        self.P = [b.projection(m) for m in orders]
        self.direct = [b.inductance(m) for m in orders]
        self.G = return_map(b, g, orders, nt, ring=ring)
        self.H = incident(b, g, orders)
        self.response = R[:-1]
        self.source = [p(a + d @ self.charge) for p, a, d in zip(self.P, self.bare.T, self.G)]
        self.reduce(steps)
        self.modes = [DrivenMode(self, i) for i in range(len(orders))]
        self._key = None
        self._L = None

    def poles(self, basis):
        return self.response @ sum(h @ v for h, v in zip(self.H, basis))

    def reduce(self, steps=8):
        # Block-diagonal basis preserves the separate angular slip rates.
        basis = [[] for _ in self.orders]
        op = [[] for _ in self.orders]

        def ortho(seq, y):
            for _ in range(2):
                for col in seq:
                    y = y - col * np.vdot(col, y)
            return y / np.linalg.norm(y)

        v = [ortho([], val) for val in self.source]
        for k in range(steps):
            q = self.poles(v)
            update = []
            for i, seq in enumerate(basis):
                z = self.direct[i](v[i])
                seq.append(v[i])
                op[i].append(z)
                if k + 1 < steps:
                    update.append(ortho(seq, self.P[i](z + self.G[i] @ q)))
            v = update
        self.basis = [np.column_stack(seq) for seq in basis]
        self.part = [slice(i * steps, (i + 1) * steps) for i in range(len(self.orders))]
        self.m = np.repeat(self.orders, steps)
        self.normal = np.column_stack([h @ v for h, v in zip(self.H, self.basis)])
        d = np.vstack([v.conj().T @ g for v, g in zip(self.basis, self.G)]) @ self.response @ self.normal
        self.external = d
        self.reciprocity = np.linalg.norm(d - d.T.conj()) / np.linalg.norm(d) if self.c.mu != 1 else 0.0
        self.input = np.concatenate([v.conj().T @ a for v, a in zip(self.basis, self.source)])
        h = np.zeros_like(d)
        for part, seq, y in zip(self.part, self.basis, op):
            h[part, part] = seq.conj().T @ np.column_stack(y)
        # Restore the reciprocal part of the low-rank boundary response.
        self.tensor = (d + d.conj().T + h + h.conj().T) * 0.5 * self.b.c.sigma
        self.perturbation = np.linalg.norm(d, 2) / np.linalg.norm(h, 2)
        self._key = None

    def match(self, f, speed=0.0):
        u = np.asarray(speed)
        if u.ndim:
            z = [self.match(f, s) for s in u]
            return {k: np.stack([o[k] for o in z], axis=-1) for k in z[0]}
        key = (float(f), float(speed))
        if key == self._key:
            return self._vals
        slip = 2 * pi * f - self.m * speed
        # (I - i * slip * sigma * L) J = i * slip * sigma * A
        X = 1j * slip
        M = np.eye(len(slip)) - X[:, None] * self.tensor
        j = np.linalg.solve(M, X * self.input * self.b.c.sigma)
        weights = abs(j) ** 2 / self.b.c.sigma
        watts = np.add.reduceat(weights, [p.start for p in self.part])
        torque = np.array(self.orders) * watts / (2 * pi * f - np.array(self.orders) * speed)
        dZ = -1j * pi * f * np.vdot(self.input, j) * (2 / self.series)
        self._key = key
        self._vals = dict(j=j, torque=torque, watts=watts, added=dZ)
        return self._vals

    def residual(self, f, speed=0.0):
        u = self.match(f, speed)
        v = [m.current_density(f, 1.0, speed) for m in self.modes]
        q = self.poles(v)
        error = 0.0
        sum2 = 0.0
        for i, (a, m) in enumerate(zip(self.source, self.orders)):
            slip = 2 * pi * f - m * speed
            expected = 1j * slip * self.b.c.sigma * (a + self.P[i](self.direct[i](v[i]) + self.G[i] @ q))
            error += np.linalg.norm(expected - v[i]) ** 2
            sum2 += np.linalg.norm(v[i]) ** 2
        energy = self.series * u["added"].real - u["watts"].sum() - speed * u["torque"].sum()
        return np.sqrt(error / sum2), energy

    @property
    def L(self):
        if self._L is None:
            src = cloud(self.g, self.charge)
            if self.ring:
                self._L = pair_L(self.c, src, phase=self.phase)
            else:
                self._L = linkage(
                    self.c, *self.c.wind(), offset=self.c.offset * 0.001, core=src, ring=False
                )
        return self._L

    def supply(self, f, watts, speed=0.0):
        q = self.match(f, speed)
        A = np.sqrt(watts / (self.series**2 * self.c.R))
        voltage = A * abs(self.series * self.c.R - 2j * pi * f * self.L + q["added"])
        return A, voltage, self.series * A * voltage
