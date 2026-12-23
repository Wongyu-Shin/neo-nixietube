"""Initial slope of a one-sided nematic surface-charge microscope.

SI throughout except the explicitly named optics and reporting interfaces.
The x axis is across the ITO fingers. z increases towards the charged face.
A Bloch envelope lets a single period resolve arbitrary incident wavevectors.
"""

from dataclasses import dataclass, replace
import numpy as np
from scipy.linalg import circulant, solve
from scipy.constants import epsilon_0 as EPS, elementary_charge as EC, Boltzmann


@dataclass(frozen=True)
class Cell:
    # Reference scenario. Electrical and mechanical values at 20 C (Instec E7).
    pitch: float = 200e-6
    fill: float = 0.5
    front: float = 100e-6
    back: float = 700e-6
    gap: float = 6e-3
    glass: float = 6.0
    d: float = 10e-6
    parallel: float = 19.0
    normal: float = 5.2
    drag: float = 0.23555
    splay: float = 11.5e-12
    bend: float = 19.1e-12
    pretilt: float = 0.0
    flex: float = 0.0
    # Equal populations of positive and negative monovalent ions.
    conc: float = 1.42e21
    sigx: float = 5.7e-8
    sigz: float = 2.6e-8
    temp: float = 293.15
    bias: float = 5.0

    def resized(self, **kw):
        return replace(self, **kw)

    @property
    def delta(self):
        return self.parallel - self.normal

    @property
    def vt(self):
        return Boltzmann * self.temp / EC

    @property
    def screening(self):
        return EPS * self.normal / self.sigz

    @property
    def debye(self):
        return (EPS * self.normal * self.vt / (2 * EC * self.conc)) ** 0.5

    def grid(self, n):
        if n % 4 or not 0 < self.fill < 1:
            raise ValueError("Two translated arrays require n a multiple of 4.")
        x = (np.arange(n) + 0.5) * self.pitch / n
        u = np.abs(x / self.pitch - 0.5)
        return x, np.where(
            u < self.fill / 4, -1, np.where(u > 0.5 - self.fill / 4, 1, 0)
        )


def layer(k, thickness, ex, ez=None):
    """Diagonal and positive magnitude of the off-diagonal of planar DtN / eps0."""
    if ez is None:
        ez = ex
    a = np.abs(k) * np.sqrt(ex / ez) * thickness
    scale = ez / thickness
    h = np.where(a == 0, 1.0, a)
    u = scale * np.where(a == 0, 1.0, h / np.tanh(h))
    v = scale * np.where(a == 0, 1.0, 2 * h * np.exp(-h) / (-np.expm1(-2 * h)))
    return u, v


def load_front(c, k, gap=None):
    """Eliminate the charged interface. gap=0 clamps the glass to a metal plate."""
    g, h = layer(k, c.front, c.glass)
    gap = c.gap if gap is None else gap
    if gap == 0:
        return g, 0 * h, h
    a, b = layer(k, gap, 1.0)
    return g - h * h / (g + a), h / (g + a), h * b / (g + a)


def shape(k, z, d, ratio):
    """Normalized potential rising from 0 to 1 and its derivative, stable at k=0."""
    a = np.abs(k) * np.sqrt(ratio)
    h = np.where(a == 0, 1.0, a)
    e = np.exp(-h * (d - z)) / (-np.expm1(-2 * h * d))
    f = np.where(a == 0, z / d, e * (-np.expm1(-2 * h * z)))
    df = np.where(a == 0, 1 / d, e * h * (1 + np.exp(-2 * h * z)))
    return f, df


def response(c, n, z, wave=0.0, charge=0.0, bias=0.0, plate=0.0):
    """Complex envelope of field for surface sigma=charge exp(i wave x).

    The real-space pilot exists only at wave=0. Half-mesh collocation on the
    carrier-periodic trace coupled to exact vertical layer solutions.
    """
    if c.pretilt or (bias and wave):
        raise ValueError("Flat initial director and periodic bias only.")
    x, comb = c.grid(n)
    k = 2 * np.pi * np.fft.fftfreq(n, c.pitch / n) + wave
    self_term, m = layer(k, c.d, c.parallel, c.normal)
    g, f, b = load_front(c, k)
    y = layer(k, c.back, c.glass)[0] + self_term - m**2 / (self_term + g)
    src = f[0] * charge / EPS + b[0] * plate
    # K0 V0 - m S/(self_term+g) = 0 on nonmetal slots.
    phi = comb * bias / 2 + 0j
    holes = comb == 0
    kernel = circulant(np.fft.ifft(y))
    rhs = m[0] * src / (self_term[0] + g[0]) - kernel[holes] @ phi
    phi[holes] = solve(kernel[np.ix_(holes, holes)], rhs, assume_a="pos")
    low = np.fft.fft(phi)
    high = low * m / (self_term + g)
    high[0] += n * src / (self_term[0] + g[0])
    z = np.asarray(z)[:, None]
    a, b = shape(k, z, c.d, c.parallel / c.normal)
    d, e = shape(k, c.d - z, c.d, c.parallel / c.normal)
    ex = np.fft.ifft(-1j * k * (a * high + d * low))
    ez = np.fft.ifft(e * low - b * high)
    return x, ex, ez


def cauchy(nm):
    """Ordinary, extraordinary indices. Li et al. 2005, 25 C dispersion."""
    if np.any((np.asarray(nm) < 450) | (np.asarray(nm) > 656)):
        raise ValueError("Wavelength outside optical fit.")
    r = (1000 / np.asarray(nm)) ** 2
    return 1.4990 + 0.0072 * r + 0.0003 * r * r, 1.6933 + 0.0078 * r + 0.0028 * r * r


def indices(nm):
    """20 C, 589 nm centre. Borrow only the spectral variation from Li."""
    no, ne = cauchy(nm)
    a, b = cauchy(589.0)
    return no - a + 1.5217, ne - b + 1.7472


def optics(angle, nm, theta=0.0):
    """Extraordinary minus ordinary axial wavenumber in units of k0, and dx/dz."""
    return axial(np.sin(np.deg2rad(angle)), nm, theta)


def axial(u, nm, theta):
    no, ne = indices(nm)
    a = np.sin(theta) ** 2 / no**2 + np.cos(theta) ** 2 / ne**2
    b = np.sin(theta) * np.cos(theta) * (1 / no**2 - 1 / ne**2)
    p = 1 / (no * ne) ** 2
    root = np.sqrt(a - u * u * p)
    return (root - u * b) / a - np.sqrt(no**2 - u * u), (b + u * p / root) / a


def optics_derivative(angle, nm):
    no, ne = indices(nm)
    return -np.sin(np.deg2rad(angle)) * ((ne / no) ** 2 - 1)


def desk(c=Cell(), n=256, m=40, angle=45.0, nm=589.0):
    """Pilot, optical gain and angular transfer for any surface Fourier mode.

    Use the ray midpoint as the object coordinate. The Fourier phase ramp
    implements ray shear. Derivatives are normalized to unit transmission.
    """
    a, b = np.polynomial.legendre.leggauss(m)
    z = (1 + a) * c.d / 2
    x, px, pz = response(c, n, z, bias=c.bias)
    delay, slope = optics(angle, nm)
    phi = np.pi / (nm * 1e-9) * c.d
    gain = phi * np.sin(2 * phi * delay) * optics_derivative(angle, nm)

    def analyse(wave=0.0, charge=1.0e-6, plate=0.0):
        _, qx, qz = response(c, n, z, wave=wave, charge=charge, plate=plate)
        rate = EPS * c.delta / c.drag * (px.real * qz + pz.real * qx)
        k = 2 * np.pi * np.fft.fftfreq(n, c.pitch / n) + wave
        phase = np.exp(1j * (z - c.d / 2)[:, None] * slope * k)
        path = np.fft.ifft((b / 2) @ (np.fft.fft(rate) * phase))
        return path * gain

    return x, analyse
