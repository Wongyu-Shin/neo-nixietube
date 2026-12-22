// Backward radiative transfer in a gas cell. Isotropic optically thin
// voxels, opaque liquid body of revolution, one specular return. Units mm.
// Each pixel is an integral over a ray, not the brightness of a point sprite.
#include "transport.hpp"

namespace {
using namespace neon;
constexpr int colors = 6;
constexpr int bins = 256;
inline double dot(Vec a, Vec b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
inline Vec unit(Vec a) { return a * (1. / std::sqrt(norm2(a))); }
struct Rays {
  int n[3];
  Vec low;
  double h;
  const double *emission, *weights, *profile;
  int levels;
  double x, radius, pane;

  // Intersect the revolved piecewise-linear meridian, including the
  // overhanging section. All incident rays approach from above the plate.
  double hit(Vec p, Vec d, Vec &normal) const {
    if (!levels)
      return inf;
    p[0] -= x;
    const double maximum = profile[1];
    if (d[2] >= 0. || p[2] < maximum)
      return inf;
    double start = (maximum - p[2]) / d[2], finish = -p[2] / d[2];
    Vec begin = p + d * start, end = p + d * finish;
    for (int k = 0; k < 2; ++k)
      if (std::min(begin[k], end[k]) > radius ||
          std::max(begin[k], end[k]) < -radius)
        return inf;
    // Nonzero radius at the uppermost level denotes the disk where
    // the liquid touches the top sheet. It occludes the gas from above.
    if (profile[0] > 0. && std::hypot(begin[0], begin[1]) < profile[0]) {
      normal = {0., 0., 1.};
      return start;
    }
    double best = inf;
    for (int j = 0; j < levels - 1; ++j) {
      double r0 = profile[2 * j], z0 = profile[2 * j + 1],
             r1 = profile[2 * j + 2], z1 = profile[2 * j + 3];
      const double a = (z0 - p[2]) / d[2], b = (z1 - p[2]) / d[2];
      if (a > best)
        break;
      // Work in local coordinates to avoid cancellation for distant cameras.
      Vec u = p + d * a;
      double slope = (r1 - r0) / (z1 - z0), speed = slope * d[2];
      const double A = d[0] * d[0] + d[1] * d[1] - speed * speed;
      const double B = u[0] * d[0] + u[1] * d[1] - r0 * speed;
      const double C = u[0] * u[0] + u[1] * u[1] - r0 * r0;
      const double D = B * B - A * C;
      if (D < 0.)
        continue;
      const double q = -B - std::copysign(std::sqrt(D), B);
      const double candidates[] = {A ? q / A : inf, q ? C / q : inf};
      for (double t : candidates) {
        if (t < -1.e-9 || t > b - a + 1.e-9 || a + t >= best)
          continue;
        Vec point = u + d * t;
        const double r = std::hypot(point[0], point[1]);
        Vec n = r < 1.e-12 ? Vec{0, 0, 1}
                           : unit({point[0] / r, point[1] / r, -slope});
        if (dot(n, d) > 1.e-8)
          continue;
        normal = n;
        best = a + t;
      }
    }
    return best;
  }

  // Exact length in every piecewise-constant cell. For a reflected ray
  // integrate the outward segment only. A second hit is impossible for
  // this convex shape. The lower glass and distant walls absorb.
  void integrate(Vec p, Vec d, double t0, double t1, double *s) const {
    double near = t0, far = t1;
    for (int k = 0; k < 3; ++k) {
      const double l = low[k] - p[k], r = l + n[k] * h;
      if (std::abs(d[k]) < 1.e-14) {
        if (l > 0 || r <= 0)
          return;
      } else {
        near = std::max(near, std::min(l / d[k], r / d[k]));
        far = std::min(far, std::max(l / d[k], r / d[k]));
      }
    }
    if (!(near < far))
      return;
    const int stride[] = {1, n[0], n[0] * n[1]};
    double next[3], step[3];
    int idx[3], sign[3], index = 0;
    for (int k = 0; k < 3; ++k) {
      sign[k] = d[k] > 0 ? 1 : -1;
      const double c = (p[k] + near * d[k] - low[k]) / h;
      idx[k] = std::clamp(int(std::floor(c + sign[k] * 1.e-10)), 0, n[k] - 1);
      index += idx[k] * stride[k];
      double delta = low[k] + h * (idx[k] + (d[k] > 0.)) - p[k];
      if (std::abs(d[k]) < 1.e-14) {
        next[k] = step[k] = inf;
      } else {
        next[k] = delta / d[k];
        step[k] = h / std::abs(d[k]);
      }
    }
    while (near < far) {
      int k = next[0] < next[1] ? 0 : 1;
      if (next[2] < next[k])
        k = 2;
      const double stop = std::min(far, next[k]);
      if (stop > near) {
        const double *cell = emission + 10 * index;
        for (int a = 0; a < 10; ++a)
          s[a] += cell[a] * (stop - near);
      }
      if (stop >= far)
        break;
      idx[k] += sign[k];
      if (idx[k] < 0 || idx[k] >= n[k])
        break;
      index += sign[k] * stride[k];
      next[k] += step[k];
      near = std::max(near, stop);
    }
  }

  void convert(int block, double scale, const double *s, double *out) const {
    const double *w = weights + block * 10 * colors;
    for (int i = 0; i < 10; ++i)
      if (s[i])
        for (int a = 0; a < colors; ++a)
          out[a] += scale * s[i] * w[colors * i + a];
  }

  void cast(Vec pupil, Vec screen, Vec axis, double pixel, double *out) const {
    Vec shift = screen + pupil * (-1.);
    Vec d = unit(shift), normal{};
    const double cosine = std::abs(dot(axis, d));
    // Projected pupil area per mm² and solid angle of the screen sample.
    double scale = cosine * cosine * pixel * pixel / (4 * pi * norm2(shift));
    out[3 * colors] = -1.;
    if (pane > 0.) {
      // Aperture with a plane-parallel lossless window, first transmitted
      // beam only. External and internal gas have unit index so the ray
      // after exit is parallel to the incident ray. Trace the lateral shift.
      const double ng = 1.5255, height = low[2] + n[2] * h;
      if (d[2] >= 0 || pupil[2] <= height + pane)
        return;
      const double c = -d[2], inside = std::sqrt(ng * ng - 1. + c * c);
      const double back = (height + pane - pupil[2]) / d[2];
      const Vec front = pupil + d * back;
      Vec base = {front[0] + pane * d[0] / inside,
                  front[1] + pane * d[1] / inside, height};
      for (int k = 0; k < 2; ++k) {
        const double a = low[k], b = a + n[k] * h;
        if (front[k] < a || front[k] > b || base[k] < a || base[k] > b)
          return;
      }
      const auto rs = (c - inside) / (c + inside);
      const auto rp = (ng * ng * c - inside) / (ng * ng * c + inside);
      const double ts = 1. - rs * rs, tp = 1. - rp * rp;
      scale *= .5 * (ts * ts + tp * tp);
      // Continue backwards outside the gas so hit() sees the true cap.
      pupil = base + d * (-1.);
    }
    double front[10]{}, after[10]{}, mirror[10]{};
    const double t = hit(pupil, d, normal);
    integrate(pupil, d, 0., t, front);
    convert(0, scale, front, out);
    if (t < inf) {
      integrate(pupil, d, t, inf, after);
      const auto c = std::clamp(-dot(normal, d), 0., 1.);
      const Vec r = d + normal * (2 * c);
      integrate(pupil + d * t, r, 0., inf, mirror);
      convert(1 + int(std::round(c * (bins - 1))), scale, mirror, out + colors);
      convert(0, scale, after, out + 2 * colors);
      out[3 * colors] = c;
    } else
      out[3 * colors] = -1.;
  }
};
} // namespace

extern "C" int pulse_ray(int nx, int ny, int nz, double h, const Vec *origin,
                         const double *emission, const double *weights, int m,
                         const double *profile, double x, double radius,
                         const Vec *camera, int width, int height, double pixel,
                         double *out, double pane) {
  if (!origin || !camera || !emission || !out || !weights || !profile ||
      nx < 1 || ny < 1 || nz < 1 || m < 0 || h <= 0 || pixel <= 0 ||
      width < 1 || height < 1)
    return -1;
  const Rays scene{{nx, ny, nz}, *origin, h, emission, weights,
                   profile,      m,       x, radius,   pane};
  for (int j = 0; j < height; ++j)
    for (int i = 0; i < width; ++i) {
      Vec screen = camera[0] + camera[2] * ((i + .5 - width * .5) * pixel) +
                   camera[3] * ((height * .5 - j - .5) * pixel);
      scene.cast(camera[1], screen, camera[4], pixel,
                 out + (3 * colors + 1) * (i + j * width));
    }
  return 0;
}
