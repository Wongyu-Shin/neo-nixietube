"""Finite-pixel pinhole view of the printed silhouette sheet.
The printable drawing supplies a diffuse reflectance. Rays intersect
an inclined plate or a smooth raised centre, with illumination, shot
noise and lens blur held independent of the profile reader.
"""

from dataclasses import dataclass
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial.transform import Rotation
import numpy as np
from .shell_files import LAB, save

OPT = LAB.parent / "optics"


@dataclass(frozen=True)
class Lens:
    angle: tuple = (13, -10, 7)
    origin: tuple = (5.0, 0.0, 366.0)
    width: int = 1280
    height: int = 1630
    focal: float = 1560.0
    curl: float = 0.0
    blur: float = 0.70
    light: tuple = (-220.0, -135.0, 348.0)
    quanta: int = 5400
    samples: int = 2
    seed: int = 31219


def shoot(texture, p):
    H, W = p.height, p.width
    frame = np.zeros((H, W, 3), np.float32)
    axis = Rotation.from_euler("xyz", p.angle, degrees=True).as_matrix()
    # Coordinates are fixed in the page with +y down. The camera aims
    # from positive depth toward its target, along the rotated -z axis.
    centre = np.array(p.origin)[:2]
    x0, y0, z0 = axis[:, 2] * p.origin[2] + np.r_[centre, 0.0]
    extrema = [np.inf, -np.inf, 0.0]
    for k in range(0, H, 56):
        for i in range(p.samples):
            for j in range(p.samples):
                x, y = np.meshgrid(
                    np.arange(W) + (i + 0.5) / p.samples - W * 0.5,
                    np.arange(k, min(k + 56, H)) + (j + 0.5) / p.samples - H * 0.5,
                )
                tx, ty, tz = (
                    ax[0] * x / p.focal + ax[1] * y / p.focal - ax[2] for ax in axis
                )
                z = 0.0
                for _ in range(10 if p.curl else 1):
                    u = x0 + (z - z0) * tx / tz
                    v = y0 + (z - z0) * ty / tz
                    prev = z
                    z = p.curl * np.cos(u * np.pi / 210.0) ** 2
                extrema[2] = max(extrema[2], abs(z - prev).max())
                inside = (abs(u) < 105.0) & (abs(v) < 148.5)
                # A cylindrical bend across the short dimension.
                tilt = -p.curl * np.pi / 210.0 * np.sin(2 * np.pi * u / 210.0)
                a, b, c = p.light[0] - u, p.light[1] - v, p.light[2] - z
                r2 = a * a + b * b + c * c
                cos = (c - a * tilt) / np.sqrt(r2 * (1.0 + tilt * tilt))
                flux = (0.22 + 0.72 * cos * float(np.dot(p.light, p.light)) / r2) / (
                    1.0 + (x * x + y * y) / p.focal**2
                ) ** 2
                extrema[0] = min(extrema[0], flux[inside].min(initial=3.0))
                extrema[1] = max(extrema[1], flux[inside].max(initial=0.0))
                coords = [
                    (v + 148.5) * texture.shape[0] / 297.0 - 0.5,
                    (u + 105) * texture.shape[1] / 210.0 - 0.5,
                ]
                for n, t in enumerate([0.91, 0.97, 1.02]):
                    value = map_coordinates(
                        texture[:, :, n], coords, order=1, mode="nearest"
                    )
                    frame[k : k + len(x), :, n] += (
                        flux
                        * np.where(inside, value * t, [0.042, 0.028, 0.022][n])
                        / p.samples**2
                    )
    if extrema[-1] > 1.0e-4:
        raise ArithmeticError(extrema[-1])
    rgb = gaussian_filter(frame, (p.blur, p.blur, 0.0))
    rgb = (
        np.random.default_rng(p.seed).poisson(np.maximum(0.0, rgb) * p.quanta)
        / p.quanta
    )
    srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - 0.055)
    return Image.fromarray(
        np.clip(np.rint(srgb * 255), 0, 255).astype("uint8")
    ), extrema


def main():
    texture = (
        np.asarray(Image.open(OPT / "shell-card-print.webp").convert("RGB"), float)
        / 255.0
    )
    texture = np.where(
        texture <= 0.04045, texture / 12.92, ((texture + 0.055) / 1.055) ** 2.4
    )
    cases = {
        "tilt": Lens(),
        "bow": Lens(curl=13.0),
        "small": Lens(width=632, height=808, focal=775.0, blur=0.8),
        "dusk": Lens(
            angle=(-5, 5, -3), light=(121.0, 131.0, 374.0), blur=1.35, quanta=160
        ),
    }
    rows = {}
    for k, model in cases.items():
        im, trace = shoot(texture, model)
        im.save(OPT / f"shell-card-{k}.webp", quality=87)
        rows[k] = dict(model=model, flux=trace[:2], error=trace[2])
        print(k, trace, flush=True)
    save("camera", rows)


if __name__ == "__main__":
    main()
