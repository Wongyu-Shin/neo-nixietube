"""Fourier-modal cross-check for the total-reflection readout.

Phasors use exp(-i omega t). Harmonics are retained while all propagate in
the internal glass. Surface transmission from below critical diffracted
orders is kept. Different counts of reflections at the outer glass face
are mutually incoherent. Coherence is retained within each count.
"""

import numpy as np
from scipy import linalg
from .tilt_static import indices
from .tilt_prism import Prism, reflect, exit_shift
from .tilt_light import blur, spectrum


def jump(block, h, k0):
    return linalg.expm(1j * h * k0 * block)


class Grating:
    def __init__(
        self,
        g,
        a,
        nm,
        cam=Prism(),
        h=20,
        nito=1.888 + 0.00238j,
        ito=20e-9,
        aperture=0.025,
    ):
        self.g = g
        self.cam = cam
        self.a = a
        self.nm = nm
        self.k0 = 2 * np.pi * 1.0e9 / nm
        self.no, self.ne = indices(nm)
        self.h = h
        self.size = 2 * h + 1
        self.m = np.arange(-h, h + 1)
        self.disp = self.m[:, None] - self.m[None, :]
        self.u0 = cam.base * np.sin(np.deg2rad(a))
        self.U = self.u0 + self.m * nm * 1e-9 / (g.c.pitch * g.periods)
        self.aperture = aperture
        self.w = np.sqrt(cam.ng**2 - self.U**2)
        if not np.all(np.isfinite(self.w)):
            raise ValueError("Evanescent mode inside glass.")
        self.I = np.eye(self.size)
        self.O = np.zeros_like(self.I)
        self.ito = ito
        self.nito = nito
        self.samples = max(8 * h + 8, g.n * 2)
        self.x = np.arange(self.samples) / self.samples * g.c.pitch * g.periods
        # analytic Fourier mask for 2 * periods fingers, present at the origin
        div = 2 * g.periods
        self.mask = np.where(
            self.disp % div == 0, g.c.fill * np.sinc(g.c.fill * self.disp / div), 0.0
        )
        phase = (
            g.x + exit_shift(g.c, cam) + ito * self.u0 / (cam.ng**2 - self.u0**2) ** 0.5
        )
        self.project = np.exp(
            2j * np.pi * phase[:, None] * self.m / (g.c.pitch * g.periods)
        )

    def film(self, n, d, p):
        w = np.sqrt(n * n - self.U**2 + 0j)
        y = n**2 / w if p else w
        a = self.k0 * d * w
        cs = np.diag(np.cos(a))
        sn = 1j * np.sin(a)
        return np.block([[cs, np.diag(sn / y)], [np.diag(sn * y), cs]])

    def fingers(self, p):
        ng = self.cam.ng
        eps = ng**2 * self.I + (self.nito**2 - ng**2) * self.mask
        if p:
            # 1-D material jumps normal to x. D_x and E_z are continuous.
            inv = self.I / ng**2 + (self.nito**-2 - ng**-2) * self.mask
            a = self.I - self.U[:, None] * linalg.inv(eps) * self.U
            b = linalg.inv(inv)
        else:
            a = self.I
            b = eps - np.diag(self.U**2)
        return jump(np.block([[self.O, a], [b, self.O]]), self.ito, self.k0)

    def nematic(self, theta, dz):
        s = np.sin(theta)
        c = np.cos(theta)
        x = 1 / (self.no**2 * c * c + self.ne**2 * s * s)
        corr = (self.ne**2 - self.no**2) * s * c * x
        # smooth uniaxial tensor, eliminating E_z inside each horizontal slice
        r, y = np.fft.fft([x, corr]) / self.samples
        r, y = r[self.disp], y[self.disp]
        u = self.U
        a = self.I - u[:, None] * r * u
        b = (self.no * self.ne) ** 2 * r
        v = -u[:, None] * y
        return jump(np.block([[v, a], [b, -y * u]]), dz, self.k0)

    def slab(self, theta, p):
        pi = self.film(1.65, self.cam.film, p)
        mat = pi @ self.fingers(p)
        if p:
            for ang, dz in zip(0.5 * (theta[:-1] + theta[1:]), self.g.dz[:, 0]):
                level = np.interp(
                    self.x, self.g.x, ang, period=self.g.c.pitch * self.g.periods
                )
                mat = self.nematic(level, dz) @ mat
        else:
            mat = self.film(self.no, self.g.c.d, False) @ mat
        return pi @ mat

    def reflect_orders(self, mat, p, passes=6):
        y = self.cam.ng**2 / self.w if p else self.w
        ymat = np.diag(y)
        u = np.block([[self.I, self.I], [ymat, -ymat]])
        transfer = linalg.solve(u, mat @ u)
        s = self.size
        inv = linalg.inv(transfer[s:, s:])
        b0 = -inv @ transfer[s:, self.h]
        f = transfer[:s, self.h] + transfer[:s, s:] @ b0
        tt = transfer[:s, s:] @ inv
        r = reflect(self.U, self.cam.ng)[0 if p else 1]
        # Omit the carrier phase shared by p and s at a fixed reflection count.
        r = r * np.exp(2j * self.k0 * self.g.c.front * (self.w - self.w[self.h]))
        terms = [b0]
        for _ in range(passes):
            rev = f * r
            terms.append(inv @ rev)
            f = tt @ rev
        result = np.array(terms) * np.sqrt(y / y[self.h])[None, :]
        return result, float(np.sum(abs(f) ** 2 * y / y[self.h]))

    def observe(self, theta, passes=6):
        p, ep = self.reflect_orders(self.slab(theta, True), True, passes)
        s, es = self.reflect_orders(self.slab(theta, False), False, passes)
        stop = (
            abs(self.U - self.cam.base * np.sin(np.deg2rad(self.cam.angle)))
            <= self.aperture
        )
        # +45 at the entrance, -45 in the reflected tangential convention.
        fields = self.project[:, stop] @ (p[:, stop] - s[:, stop]).T * 0.5
        powers = np.sum(abs(fields) ** 2, axis=0) / self.g.n
        return dict(
            line=blur(self.g, np.sum(abs(fields) ** 2, axis=1), self.cam.blur),
            primary=blur(self.g, abs(fields[:, 1]) ** 2, self.cam.blur),
            zero=powers[0],
            first=powers[1],
            echo=powers[2:].sum(),
            p=np.sum(abs(p) ** 2),
            s=np.sum(abs(s) ** 2),
            tail=max(ep, es),
        )


def resolved(g, theta, cam=Prism(), orders=(5, 1), **kw):
    total = {}
    for a, nm, weight in zip(*spectrum(cam, orders)):
        row = Grating(g, a, nm, cam, **kw).observe(theta)
        for key, value in row.items():
            total[key] = total.get(key, 0.0) + weight * value
    return total
