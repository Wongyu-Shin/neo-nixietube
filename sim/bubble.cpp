// Inverse, incoherent ray transport through a square cell with one bubble.
// All distances in mm. Bin 0..49 is a printable strip 2 mm wide on one side.
// The optically broad open ends of the column are an assumed grey environment.
#include "transport.hpp"
#include <complex>

namespace {
using namespace neon;
using C = std::complex<double>;
constexpr int channels = 55;
constexpr double wall = 17.5, paper = 25., height = 80.;
struct Ray {
  Vec p, d;
};
inline double dot(Vec a, Vec b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
inline double sq(double x) { return x * x; }
inline Vec unit(Vec a) { return a * (1. / std::sqrt(dot(a, a))); }

// The normal points into the incident medium.
struct Interface {
  double s, p;
  Vec outgoing{};
};
Interface boundary(Vec d, Vec n, double n1, double n2) {
  const double u = std::clamp(-dot(d, n), 0., 1.), k = n1 / n2,
               v2 = 1. - k * k * (1 - u * u);
  if (v2 <= 0)
    return {1., 1., {}};
  const double v = std::sqrt(v2);
  return {sq((n1 * u - n2 * v) / (n1 * u + n2 * v)),
          sq((n2 * u - n1 * v) / (n2 * u + n1 * v)), d * k + n * (k * u - v)};
}
Vec reflected(Vec d, Vec n) { return d + n * (-2 * dot(d, n)); }
double metal(double c, double n) {
  // EGaIn Drude proxy sampled at 633 nm, surrounded by the same liquid.
  const C m = C(1.6, 6.19) / n, z = std::sqrt(m * m - (1. - c * c));
  return .5 * (std::norm((c - z) / (c + z)) +
               std::norm((m * m * c - z) / (m * m * c + z)));
}
struct Cell {
  Vec centre, radii;
  double index, pet, half, tilt;
  int mode;
  double *pixel;

  // A smooth spheroid. Return the next strictly forward crossing.
  double root(Ray r, bool inside) const {
    Vec a = r.p + centre * (-1), b = r.d;
    for (int i = 0; i < 3; i++) {
      a[i] /= radii[i];
      b[i] /= radii[i];
    }
    double A = norm2(b), B = dot(a, b), C0 = norm2(a) - 1,
           disc = B * B - A * C0;
    if (disc <= 0.)
      return inf;
    double s = std::sqrt(disc);
    double t = inside ? (s - B) / A : (B < 0. ? C0 / (s - B) : (-B - s) / A);
    return t > 1.e-8 ? t : inf;
  }
  Vec normal(Vec p) const {
    Vec u = p + centre * (-1);
    for (int i = 0; i < 3; ++i)
      u[i] /= sq(radii[i]);
    return unit(u);
  }

  void card(Vec p, Vec d, double amount) const {
    // First exterior sleeve wall encountered by the escaping ray.
    double dist = inf;
    int hit = 0;
    for (int j = 0; j < 2; j++)
      if (std::abs(d[j]) > 1.e-14) {
        double v = (std::copysign(paper, d[j]) - p[j]) / d[j];
        if (v < dist) {
          dist = v;
          hit = j;
        }
      }
    if (!std::isfinite(dist)) {
      pixel[51] += amount;
      return;
    }
    const Vec q = p + d * dist;
    if (q[2] < 0 || q[2] > 90) {
      pixel[51] += amount;
      return;
    }
    if (hit == 1) {
      // Front aperture and otherwise matte black walls.
      pixel[q[1] < 0 && std::abs(q[0]) < 12 ? 51 : 50] += amount;
      return;
    }
    const double y = q[1] + tilt * (q[2] - 40);
    int k = int(std::floor((y + paper) / 2.));
    pixel[k >= 0 && k < 25 ? (q[0] > 0 ? 25 + k : k) : 50] += amount;
  }

  void follow(Ray r, bool inside, int remaining, double amount,
              bool first) const {
    if (amount < 1.e-8 || remaining == 0) {
      pixel[53] += amount;
      return;
    }
    double dist = inf;
    int side = 2;
    for (int i = 0; i < 3; ++i) {
      if (std::abs(r.d[i]) < 1.e-13)
        continue;
      const double face =
          i == 2 ? (r.d[2] > 0 ? height : 0) : std::copysign(half, r.d[i]);
      double candidate = (face - r.p[i]) / r.d[i];
      if (candidate < dist) {
        dist = candidate;
        side = i;
      }
    }
    if (mode != 0) {
      double t = root(r, inside);
      if (t < dist) {
        Vec q = r.p + r.d * t;
        Vec n = normal(q) * (inside ? -1. : 1.);
        double reflect;
        if (mode == 2) {
          reflect = metal(std::clamp(-dot(r.d, n), 0., 1.), index);
          pixel[52] += amount * (1. - reflect);
        } else {
          auto f = boundary(r.d, n, inside ? 1. : index, inside ? index : 1.);
          reflect = (f.s + f.p) * .5;
          if (first && reflect == 1.)
            pixel[54] = 1.;
          if (reflect < 1)
            follow({q, f.outgoing}, !inside, remaining - 1,
                   amount * (1. - reflect), false);
        }
        follow({q, reflected(r.d, n)}, inside, remaining - 1, amount * reflect,
               false);
        return;
      }
    }
    if (inside || dist < -1.e-8) {
      pixel[53] += amount;
      return;
    }
    Vec q = r.p + r.d * dist;
    if (side == 2) {
      pixel[51] += amount;
      return;
    }
    Vec n;
    n[side] = -std::copysign(1., r.d[side]);
    auto a = boundary(r.d, n, index, pet);
    auto b = boundary(a.outgoing, n, pet, 1.);
    // Sum multiply-reflected intensities within the plane-parallel wall.
    // Use the first transmitted location for all these nearly coincident paths.
    auto tau = [](double x, double y) {
      return x == 1. || y == 1. ? 0. : (1 - x) * (1 - y) / (1 - x * y);
    };
    const double trans = .5 * (tau(a.s, b.s) + tau(a.p, b.p));
    if (trans > 0) {
      Vec outer = q + a.outgoing * ((wall - half) / std::abs(a.outgoing[side]));
      if (std::abs(outer[1 - side]) > wall)
        pixel[53] += amount * trans;
      else
        card(outer, b.outgoing, amount * trans);
    }
    follow({q, reflected(r.d, n)}, false, remaining - 1, amount * (1. - trans),
           false);
  }
};
} // namespace

extern "C" int bubble(int n, int visits, double radius, double aspect, double x,
                      double y, double z, double yaw, double pitch,
                      double index, double pet, double thickness, double tilt,
                      double *output) {
  if (n < 1 || radius <= 0 || aspect <= 0 || index <= 1 || index > pet ||
      !output || visits > 48)
    return -1;
  const double a = radius * std::pow(aspect, 1. / 3), c = a / aspect;
  const double sy = std::sin(yaw), sp = std::sin(pitch), cp = std::cos(pitch);
  const Vec d =
      boundary({sy * cp, std::cos(yaw) * cp, sp}, {0, -1, 0}, 1., index)
          .outgoing;
  const Vec u = unit(cross(d, {0, 0, 1})), w = cross(u, d);
  Cell env{{x, y, z},        {a, a, c}, index, pet,
           wall - thickness, tilt,      0,     nullptr};
  for (int j = 0; j < n; j++)
    for (int i = 0; i < n; i++) {
      const double dx = 2.5 * radius * ((i + .5) / n - .5),
                   dz = 2.5 * radius * (.5 - (j + .5) / n);
      Vec q = env.centre + u * dx + w * dz;
      q = q + d * ((-env.half - q[1]) / d[1]);
      if (std::abs(q[0]) >= env.half || q[2] <= 0 || q[2] >= height)
        return -2;
      for (int mask = 0; mask < 3; mask++) {
        env.mode = mask;
        env.pixel = output + channels * ((mask * n + j) * n + i);
        env.follow({q, d}, false, visits, 1., true);
      }
    }
  return 0;
}
