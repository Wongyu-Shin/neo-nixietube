"""Blocking-ion test of a one-sided IPS microscope, periodic transverse section.

The thermodynamic potential at fixed potentials is Frank elasticity minus
dielectric energy + P_flex.grad(V) + rho*V. Stationarity in V gives Poisson,
steepest descent in the planar director angle gives the rotational equation.
All fields stored at nodes. Each rectangle averages both triangular splits.
z is graded into both diffuse layers. Amounts are per unit projected area.
"""

import numpy as np
from scipy import linalg, sparse
from .tilt_static import Cell, EPS, EC, layer, load_front


def mid(a):
    return (a[..., 1:, :] + a[..., :-1, :]) * 0.5


def across(a):
    return (a + np.roll(a, -1, axis=-1)) * 0.5


def average(a):
    return across(mid(a))


def scatter(a):
    v = 0.25 * (a + np.roll(a, 1, axis=1))
    t = np.zeros((v.shape[0] + 1, v.shape[1]))
    t[1:] = v
    t[:-1] += v
    return t


def tensor(theta, along, normal):
    base = (along + normal) / 2
    amp = (along - normal) / 2
    a = amp * np.cos(2 * theta)
    b = amp * np.sin(2 * theta)
    return base + a, base - a, b


def bernoulli(x):
    """Scharfetter-Gummel B(x), including the B(0) limit and large drops."""
    small = np.abs(x) < 1.0e-4
    y = np.where(small, 1.0, x)
    return np.where(small, 1 - x * 0.5 + x * x / 12, y / np.expm1(np.minimum(y, 709.0)))


def thomas(lower, diag, upper, rhs):
    """One independent tridiagonal problem per vertical column per species."""

    def link(v):
        return np.pad(v.transpose(0, 2, 1), ((0, 0), (0, 0), (0, 1))).ravel()[:-1]

    a, b, c, x, info = linalg.lapack.dgtsv(
        link(lower),
        diag.transpose(0, 2, 1).reshape(-1),
        link(upper),
        rhs.transpose(0, 2, 1).reshape(-1, 1),
    )
    if info:
        raise ArithmeticError(info)
    j, m, n = rhs.shape
    return x.reshape(j, n, m).transpose(0, 2, 1)


def transport(c, ions, v, theta, dx, dz, w, dt):
    """Conservative Nernst-Planck step. Unit concentration is the initial bath.

    In a link's drift add the transverse electrochemical force from the old
    solution. This preserves discrete Boltzmann equilibria even when D_xz != 0.
    Implicit normal fluxes and explicit transverse fluxes. No external links.
    """
    if c.sigx == c.sigz == 0:
        return ions
    if min(c.sigx, c.sigz, c.conc) <= 0:
        raise ValueError("Inconsistent mobility and density.")
    f = c.vt / (2 * EC * c.conc)
    dxx, dzz, dxz = tensor(theta, f * c.sigx, f * c.sigz)
    a = across(dxx)
    b = mid(dzz)
    p = np.array([1, -1])[:, None, None] * v[None, :, :] / c.vt
    h = np.log(ions) + p
    hz = np.diff(h, axis=1) / dz
    gz = np.empty_like(h)
    gz[:, 0, :] = hz[:, 0, :]
    gz[:, -1, :] = hz[:, -1, :]
    weight = dz[1:] / (dz[:-1] + dz[1:])
    gz[:, 1:-1, :] = weight * hz[:, :-1, :] + (1 - weight) * hz[:, 1:, :]
    gx = (np.roll(h, -1, -1) - np.roll(h, 1, -1)) / (2 * dx)
    ex = np.roll(p, -1, -1) - p + dx * across(dxz) * across(gz) / a
    ez = np.diff(p, axis=1) + dz * mid(dxz) * mid(gx) / b
    # Link from a to b has normalized flux B(dp)*na - B(-dp)*nb.
    fx = (dt * a / dx**2) * (
        bernoulli(ex) * ions - bernoulli(-ex) * np.roll(ions, -1, -1)
    )
    rhs = w * (ions + np.roll(fx, 1, -1) - fx)
    up = dt * b / dz * bernoulli(ez)
    down = dt * b / dz * bernoulli(-ez)
    diag = np.broadcast_to(w, ions.shape).copy()
    diag[:, :-1, :] += up
    diag[:, 1:, :] += down
    stepped = thomas(-up, diag, -down, rhs)
    if not (np.all(np.isfinite(stepped)) and np.min(stepped) > 0):
        raise ArithmeticError("Ion drift step too large.")
    return stepped


class Section:
    def __init__(
        self,
        c=Cell(),
        n=64,
        m=32,
        film=50e-9,
        pi=3.2,
        grading=3.0,
        periods=1,
        return_length=0.0,
    ):
        """n samples per +/- pair, m intervals across the active layer."""
        self.c = c
        self.m = m
        self.dx = c.pitch / n
        self.periods = periods
        self.return_length = return_length
        self.per = n
        x, f = c.grid(n)
        self.x = (x[None, :] + np.arange(periods)[:, None] * c.pitch).ravel()
        self.fingers = np.tile(f, periods)
        n = self.n = periods * n
        r = np.linspace(-1, 1, m + 1)
        self.z = (1 + (np.tanh(r * grading) / np.tanh(grading) if grading else r)) * (
            c.d / 2
        )
        self.dz = np.diff(self.z)[:, None]
        self.w = (np.diff(np.r_[0.0, (self.z[1:] + self.z[:-1]) / 2, c.d]))[:, None]
        self.k = 2 * np.pi * np.fft.rfftfreq(n, self.dx)
        self.film = layer(self.k, film, pi)
        self._bottom()
        self._forms()
        self._fixed = None
        self._time = None

    def trace(self, symbol):
        return linalg.circulant(np.fft.irfft(symbol, n=self.n))

    def _bottom(self):
        # Eliminate the dielectric spacers and the nonmetal gaps. Both
        # alignment films are charge-free, sigma is on the other glass face.
        self_term, m = self.film
        y = layer(self.k, self.c.back, self.c.glass)[0]
        s = self.trace(self_term + y)
        t = self.trace(m)
        z = self.fingers == 0
        ext = np.zeros_like(t)
        ext[z] = linalg.solve(s[np.ix_(z, z)], t[z], assume_a="pos")
        self.bot = self.trace(self_term) - t @ ext
        self.drive = (t - ext.T @ s) @ (self.fingers * 0.5)

    def top(self, gap):
        g, f, b = load_front(self.c, self.k, gap)
        # The floating conductor carries the exact opposite net charge.
        # Its uniform potential affects k=0 only. Return capacitance per
        # area is eps0/L. For finite L k=0 sees h+L and sigma*h/(h+L).
        length = self.return_length
        if np.isinf(length):
            g[0] = f[0] = b[0] = 0.0
        elif length > 0.0:
            adm, fac, _ = load_front(self.c, self.k[:1], gap + length)
            g[0], f[0], b[0] = adm[0], fac[0] * gap / (gap + length), 0.0
        self_term, m = self.film
        a = m / (self_term + g)
        return self.trace(self_term - a * m), a * f, a * b

    def _forms(self):
        # Sum of area-integrated gradient products divided by dx.
        gx = np.array([[-1.0, 1, 0, 0], [0.0, 0, -1, 1]])
        gz = np.array([[-1.0, 0, 1, 0], [0.0, -1, 0, 1]])
        cross = np.outer(gx.mean(0), gz.mean(0))
        self.xx = (gx.T @ gx / 2) * (self.dz / self.dx**2)[:, :, None, None]
        self.zz = (gz.T @ gz / 2) / self.dz[:, :, None, None]
        self.xz = (cross + cross.T) / self.dx
        n = self.n
        ids = np.arange((self.m + 1) * n).reshape(-1, n)
        nxt = np.roll(ids, -1, 1)
        cells = np.stack((ids[:-1], nxt[:-1], ids[1:], nxt[1:]), -1)
        row, col = np.broadcast_arrays(cells[:, :, :, None], cells[:, :, None, :])
        self.entries = row.ravel(), col.ravel()
        self.sz = (ids.size, ids.size)
        self.ii = np.repeat(np.arange(n), n)
        self.jj = np.tile(np.arange(n), n)
        self.diff = self.form(1.0, -1.0, 0.0)
        self.mix = self.form(0.0, 0.0, 1.0)
        self.base = self.form(1.0, 1.0, 0.0)
        self.inner = self.base[n:-n, n:-n].tocsc()
        self.mass = np.repeat(self.w[1:-1], n)

    def form(self, a, b, k):
        q = (
            self.xx * np.asarray(a)[..., None, None]
            + self.zz * np.asarray(b)[..., None, None]
            + self.xz * np.asarray(k)[..., None, None]
        )
        data = np.broadcast_to(q, (self.m, self.n, 4, 4)).ravel()
        return sparse.csr_matrix((data, self.entries), shape=self.sz)

    def contraction(self, u):
        # Cellwise d(grad u . tensor(theta) . grad u)/d theta, excluding
        # the anisotropy, contracted with the same quadrature as form().
        hx = (np.roll(u, -1, axis=1) - u) / self.dx
        vz = np.diff(u, axis=0) / self.dz
        return (across(vz**2) - mid(hx**2)) * self.dz, 2 * mid(hx) * across(
            vz
        ) * self.dz

    def polarization(self, theta):
        # In 2D the other linear combination of splay/bend polarization
        # is divergence free with zero normal component at uniformly fixed walls.
        t = theta.ravel()
        return (self.c.flex / 4) * (
            self.diff @ np.cos(2 * t) + self.mix @ np.sin(2 * t)
        )

    def state(self):
        return np.full((self.m + 1, self.n), float(self.c.pretilt)), np.ones(
            (2, self.m + 1, self.n)
        )

    def prepare(self, gap):
        n = self.n
        if self._fixed is None or self._fixed[0] != gap:
            top, fac, metal = self.top(gap)
            end = self.sz[0] - n
            add = sparse.csr_matrix(
                (
                    np.r_[self.bot.ravel(), top.ravel()],
                    (np.r_[self.ii, end + self.ii], np.r_[self.jj, end + self.jj]),
                ),
                shape=self.sz,
            )
            self._fixed = gap, add, fac, metal

    def field(self, theta, ions, charge, bias, plate=0.0, gap=None):
        c = self.c
        n = self.n
        if self.return_length and np.any(plate):
            raise ValueError("Specify a fixed potential or a floating return.")
        if gap is None:
            gap = c.gap
        self.prepare(gap)
        _, add, fac, metal = self._fixed
        rhs = EC * c.conc / EPS * self.w * (ions[0] - ions[1])
        rhs[0] += self.drive * bias
        if np.ndim(charge):
            rhs[-1] += np.fft.irfft(fac * np.fft.rfft(charge), n=n) / EPS
        else:
            rhs[-1] += fac[0] * charge / EPS
        if np.ndim(plate):
            if metal.ndim == 1:
                rhs[-1] += np.fft.irfft(metal * np.fft.rfft(plate), n=n)
            else:
                rhs[-1] += metal @ plate
        elif metal.ndim == 1:
            rhs[-1] += metal[0] * plate
        else:
            rhs[-1] += metal.sum(axis=1) * plate
        if c.flex:
            rhs += self.polarization(theta).reshape(theta.shape) / EPS
        a = self.form(*tensor(average(theta), c.parallel, c.normal)) + add
        return sparse.linalg.spsolve(a, rhs.ravel()).reshape(theta.shape)

    def torque(self, theta, v):
        c = self.c
        av = average(theta)
        a, b = self.contraction(v)
        p, q = self.contraction(theta)
        amp = c.bend - c.splay
        u = np.sin(2 * av) * (EPS * c.delta * a - amp * p) + np.cos(2 * av) * (
            EPS * c.delta * b - amp * q
        )
        elastic = self.form(*tensor(av, c.bend, c.splay))
        tau = 0.5 * scatter(u).ravel() - elastic @ theta.ravel()
        if c.flex:
            t = theta.ravel()
            tau += (
                0.5
                * c.flex
                * (
                    np.sin(2 * t) * (self.diff @ v.ravel())
                    - np.cos(2 * t) * (self.mix @ v.ravel())
                )
            )
        return tau.reshape(theta.shape)

    def rotate(self, theta, v, dt):
        c = self.c
        # Implicit isotropic part damps high-frequency elastic modes. The
        # correction to the actual splay and bend operator is in torque().
        if self._time is None or dt != self._time[0]:
            op = (
                sparse.diags(self.mass * c.drag / dt, format="csc")
                + max(c.splay, c.bend) * self.inner
            )
            self._time = dt, sparse.linalg.factorized(op)
        d = self._time[1](self.torque(theta, v)[1:-1].ravel())
        updated = theta.copy()
        updated[1:-1] += d.reshape(self.m - 1, self.n)
        return updated

    def step(self, state, dt, charge, bias, plate=0.0, gap=None):
        theta, ions = state
        v = self.field(theta, ions, charge, bias, plate, gap)
        moved = transport(self.c, ions, v, theta, self.dx, self.dz, self.w, dt)
        return self.rotate(theta, v, dt), moved

    def inventory(self, ions):
        return (np.mean(ions, axis=-1) @ self.w).ravel() / self.c.d
