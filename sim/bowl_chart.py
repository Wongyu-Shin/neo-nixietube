"""Ray traced test chart with a fixed focus at the virtual paper plane.

Linear RGB radiances are illustrative. All 6 images are reflections of
one mark. Use an ideal camera, a finite pupil, and a 0.09 mm line half-width.
"""

from dataclasses import replace
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.stats import qmc
from .bowl_flex import paper
from .bowl_clear import PHONE
from .bowl_anchor import TAGS, RADIUS
from .bowl_aperture import position
from .bowl_centres import projected
from .bowl_report import save, LAB

WIDTH = 640
HEIGHT = 560
PPM = 49.0
INK = np.array([0.004, 0.060, 0.604])
PALE = np.array([0.90, 0.89, 0.88])
TESTS = {
    "cross": (30.0, 17.4, PHONE, 0.0, (0.0, 0.0)),
    "stay": (30.0, 30.0, PHONE, 0.0, (0.0, 0.0)),
    "free": (30.0, 0.0, PHONE, 0.0, (0.0, 0.0)),
    "apex": (
        30.0,
        30.0,
        replace(PHONE, side=0.0, eye=8.0, dist=256.0, gap=6.0, trim=0.16),
        0.0,
        (0.0, 0.0),
    ),
    "bent": (30.0, 17.4, PHONE, 0.0, (0.12, 0.0)),
    "wide": (30.0, 17.4, PHONE, 2.0, (0.0, 0.0)),
    "offset": (30.0, 17.4, PHONE, 0.0, (0.0, 0.0)),
}


def pigment(color):
    c = np.array(list(bytes.fromhex(color[1:]))) / 255.0
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear(a):
    return np.where(
        a <= 0.0031308, 12.92 * a, 1.055 * np.maximum(a, 0) ** (1 / 2.4) - 0.055
    )


def chart(deg, beta, m, err, bow, offset=0.0, power=3):
    nominal = position(m, deg, lag=beta)[1]
    point = nominal + np.array([offset, 0.0])
    # Cast independent rays per subpixel through a disk of radius 0.65 mm.
    samples = qmc.Sobol(4, scramble=True, seed=652531).random_base2(power)
    image = np.zeros((HEIGHT, WIDTH, 3))
    for u, v, r, t in samples:
        ax = 0.65 * np.sqrt(r) * np.exp(2j * np.pi * t)
        lens = replace(m, side=m.side + ax.real, eye=m.eye + ax.imag)
        for k in range(0, HEIGHT, 32):
            rows = image[k : k + 32]
            a, b = np.meshgrid(
                np.arange(WIDTH) + u - WIDTH / 2,
                HEIGHT / 2 - v - k - np.arange(len(rows)),
            )
            dest = np.stack([a.ravel(), b.ravel()], -1) / PPM
            p, hits, ok, scale = paper(lens, dest, err, bow)
            dx, dz = (p - point).T
            # Two rectangular strokes from the A4 pattern.
            stroke = (abs(abs(dx) - abs(dz)) <= 0.09 * np.sqrt(2)) & (
                abs(dx) + abs(dz) <= 0.68
            )
            pixels = np.where(stroke[:, None], INK, PALE) * scale[:, None]
            for xx, zz, color in TAGS:
                local = (p[:, 0] - xx - offset) ** 2 + (p[:, 1] - zz) ** 2 < RADIUS**2
                pixels[local] = scale[local, None] * pigment(color)
            pixels[~ok] = np.array([0.006, 0.008, 0.010])
            rows += pixels.reshape(rows.shape)
    image /= len(samples)
    # Fixed, isotropic camera blur. No post-hoc movement of marks.
    rgb = linear(gaussian_filter(image, (0.88, 0.88, 0)))
    corners = projected(nominal) * [PPM, -PPM] + [WIDTH / 2, HEIGHT / 2]
    return np.rint(255 * np.clip(rgb, 0.0, 1.0)).astype(np.uint8), corners


def main():
    cases = []
    for key, (theta, beta, m, err, bow) in TESTS.items():
        offset = 0.20 if key == "offset" else 0.0
        data, corners = chart(theta, beta, m, err, bow, offset)
        path = LAB.parent / "optics" / f"bowl-chart-{key}.webp"
        path.parent.mkdir(exist_ok=True, parents=True)
        Image.fromarray(data).save(path, lossless=True, method=5)
        assert np.array_equal(np.asarray(Image.open(path)), data)
        cases.append(
            dict(
                case=key,
                theta=theta,
                phase=beta,
                ideal=corners,
                eye=[m.side, m.eye, m.dist],
                gap=m.gap,
                trim=m.trim,
                error=err,
                bend=bow,
                offset=offset,
            )
        )
        print(key, path.stat().st_size, flush=True)
    save("charts", dict(cases=cases, size=[WIDTH, HEIGHT], pxmm=PPM))


if __name__ == "__main__":
    main()
