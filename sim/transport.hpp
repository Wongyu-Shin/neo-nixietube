#pragma once
// Common geometry, random sampling and two-body elastic scattering.
// C++17. No imported third-party tables. Units mm, eV, sqrt(eV) for speed.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <limits>

namespace neon {
constexpr double inf = std::numeric_limits<double>::infinity();
constexpr double pi = 3.14159265358979323846;
constexpr double mass_ratio = 5.48579909065e-4 / 20.1797;

struct Vec {
  double d[3]{};
  double &operator[](int i) { return d[i]; }
  double operator[](int i) const { return d[i]; }
};
inline Vec operator+(Vec a, Vec b) {
  return {a[0] + b[0], a[1] + b[1], a[2] + b[2]};
}
inline Vec operator*(Vec a, double b) { return {a[0] * b, a[1] * b, a[2] * b}; }
inline double norm2(Vec a) { return a[0] * a[0] + a[1] * a[1] + a[2] * a[2]; }
inline Vec cross(Vec a, Vec b) {
  return {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0]};
}
struct Random {
  std::uint64_t state;
  double u() {
    auto x = (state += 0x9e3779b97f4a7c15ULL);
    x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9ULL;
    x = (x ^ (x >> 27)) * 0x94d049bb133111ebULL;
    return ((x ^ (x >> 31)) >> 12) * 0x1p-52 + 0x1p-53;
  }
};

// Downward zero of c+b*t+a*t*t, given c>=0, using the stable root.
inline double exit_time(double c, double b, double a) {
  if (b >= 0 && a >= 0)
    return inf;
  c = std::max(c, 0.);
  const double disc = b * b - 4 * a * c;
  if (disc <= 0)
    return inf;
  const double s = std::sqrt(disc);
  return b < 0 ? 2 * c / (s - b) : (-s - b) / (2 * a);
}

struct Region {
  Vec force; // gradient of electric potential
  Vec occupancy_gradient;
  double phi = 0, exit = inf, occupation = 0;
};

struct Field {
  int nx, ny, nz;
  double h, dz, gap, volts;
  const double *potential;
  const std::uint8_t *material = nullptr;

  // Split each brick into six tetrahedra by ordering fractional
  // coordinates. Potential is C0, affine in each tetrahedron.
  // Exact parabolas lead from face to face, with no time-step drift.
  bool cell(Vec r, Vec v, Region &out) const {
    if (!potential) {
      out.phi = volts * (1 - r[2] / gap);
      out.force = {0, 0, -volts / gap};
      out.exit = std::min(exit_time(gap - r[2], -v[2], volts / (4 * gap)),
                          exit_time(r[2], v[2], -volts / (4 * gap)));
      return true;
    }
    const int sizes[] = {nx, ny, nz}, stride[] = {1, nx, nx * ny};
    const double inv[] = {1 / h, 1 / h, 1 / dz};
    int index = 0;
    double f[3], b[3];
    for (int k = 0; k < 3; ++k) {
      b[k] = v[k] * inv[k];
      const double q = r[k] * inv[k];
      const double nearest = std::nearbyint(q);
      const int n = std::abs(q - nearest) < 1.e-11 ? int(nearest) - (b[k] < 0)
                                                   : int(std::floor(q));
      if (n < 0 || n >= sizes[k] - 1)
        return false;
      index += stride[k] * n;
      f[k] = q - n;
    }
    int ord[] = {0, 1, 2};
    auto order = [&](int &i, int &j) {
      if (std::abs(f[i] - f[j]) < 1.e-11 ? b[i] < b[j] : f[i] < f[j])
        std::swap(i, j);
    };
    order(ord[0], ord[1]);
    order(ord[1], ord[2]);
    order(ord[0], ord[1]);
    double prev = potential[index], a[3];
    out.phi = prev;
    double metal = material ? material[index] : 0.;
    out.occupation = metal;
    for (int k : ord) {
      index += stride[k];
      const double next = potential[index], delta = next - prev;
      out.phi += delta * f[k];
      out.force[k] = delta * inv[k];
      a[k] = .25 * out.force[k] * inv[k];
      prev = next;
      if (material) {
        const double level = material[index];
        out.occupancy_gradient[k] = (level - metal) * inv[k];
        out.occupation += (level - metal) * f[k];
        metal = level;
      }
    }
    double c = 1., d = 0., e = 0.;
    for (int k : ord) {
      const double time = exit_time(c - f[k], d - b[k], e - a[k]);
      out.exit = std::min(out.exit, time);
      c = f[k];
      d = b[k];
      e = a[k];
    }
    out.exit = std::min(out.exit, exit_time(c, d, e));
    return true;
  }
};

inline void scatter(Vec &v, double g, Random &rng) {
  // Henyey-Greenstein moment closure or isotropic in the centre of mass.
  const double u = 2 * rng.u() - 1;
  const double t = (1 - g * g) / (1 + g * u);
  const double mu = std::clamp(
      std::abs(g) < 1.e-7 ? u : (1 + g * g - t * t) / (2 * g), -1., 1.);
  const double beta = 2 * pi * rng.u();
  const double speed = std::sqrt(norm2(v));
  const Vec axis = v * (1 / speed);
  Vec n = cross(axis, std::abs(axis[2]) > .9 ? Vec{0, 1, 0} : Vec{0, 0, 1});
  n = n * (1 / std::sqrt(norm2(n)));
  const Vec tangent = n * std::cos(beta) + cross(axis, n) * std::sin(beta);
  v = (axis * (mu + mass_ratio) + tangent * std::sqrt(1 - mu * mu)) *
      (speed / (1 + mass_ratio));
}

} // namespace neon
