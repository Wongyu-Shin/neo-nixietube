// Radiation trapping of two Ne I resonance lines. Simulate conservative
// paths, then integrate the competing loss hazards in post-processing.
// Distances mm, times us, frequencies sampled by Voigt quantiles.
#include "transport.hpp"

namespace {
using namespace neon;
struct Box {
  double x, y, z, centre, top;
  const double *r2;
  int levels;
  double cylinder;

  // Squared radius of the Young-Laplace meridian, linear between planes.
  // Concavity of r²(z) makes F=(x-centre)²+y²-r² convex on every ray.
  bool inside(Vec p) const {
    if (cylinder > 0.)
      return false;
    if (p[2] < 0 || p[2] > top)
      return false;
    double u = p[2] / top * (levels - 1);
    int j = std::min(int(u), levels - 2);
    double s = p[0] - centre;
    return s * s + p[1] * p[1] <= r2[j] + (u - j) * (r2[j + 1] - r2[j]);
  }
  bool crosses(Vec p, Vec d) const {
    double a = 0, b = 1;
    if (p[2] > top) {
      if (p[2] + d[2] > top)
        return false;
      a = (top - p[2]) / d[2];
    } else if (p[2] + d[2] > top)
      b = (top - p[2]) / d[2];
    if (a > b)
      return false;
    double k = (levels - 1) / top;
    for (int it = 0; it < 32; ++it) {
      double t = it == 0 ? a : (a + b) * .5;
      double u = std::clamp((p[2] + t * d[2]) * k, 0., double(levels - 1));
      int i = std::min(int(u), levels - 2);
      double X = p[0] + t * d[0] - centre, Y = p[1] + t * d[1];
      double dr = r2[i + 1] - r2[i];
      double gap = X * X + Y * Y - r2[i] - (u - i) * dr;
      if (gap <= 0.)
        return true;
      double derivative = 2 * (X * d[0] + Y * d[1]) - dr * k * d[2];
      if (derivative >= 0.) {
        if (gap + derivative * (a - t) > 0.)
          return false;
        b = t;
      } else {
        if (gap + derivative * (b - t) > 0.)
          return false;
        a = t;
      }
    }
    return false;
  }
  // 1 floor, 2 lid, 3 side, 4 end, 5 metal.
  int flight(Vec &p, Vec d) const {
    if (cylinder > 0.) {
      p = p + d;
      return p[0] * p[0] + p[1] * p[1] >= cylinder * cylinder ? 3 : 0;
    }
    int end = 0;
    double t = 1.;
    auto wall = [&](double u, int code) {
      if (u < t) {
        t = u;
        end = code;
      }
    };
    if (d[2] < -p[2])
      wall(-p[2] / d[2], 1);
    if (d[2] > z - p[2])
      wall((z - p[2]) / d[2], 2);
    if (std::abs(p[1] + d[1]) > y)
      wall((std::copysign(y, d[1]) - p[1]) / d[1], 3);
    if (std::abs(p[0] + d[0]) > x)
      wall((std::copysign(x, d[0]) - p[0]) / d[0], 4);
    d = d * t;
    if (crosses(p, d))
      return 5;
    p = p + d;
    return end;
  }
};

Vec axis(Random &random) {
  // Marsaglia's rejection algorithm for an isotropic unit vector.
  for (;;) {
    double x = 2. * random.u() - 1., y = 2. * random.u() - 1.;
    double r = x * x + y * y;
    if (r >= 1.)
      continue;
    double s = 2. * std::sqrt(1. - r);
    return {s * x, s * y, 1. - 2. * r};
  }
}
Vec brownian(Random &rng, double width) {
  double a = width * std::sqrt(-2 * std::log(rng.u())), phi = 2 * pi * rng.u();
  return {a * std::cos(phi), a * std::sin(phi),
          width * std::sqrt(-2 * std::log(rng.u())) *
              std::cos(2 * pi * rng.u())};
}

struct Line {
  const double *mfp;
  int bins;
  double lifetime, hold, diffusivity;
  int cutoff;

  void path(const Box &box, Vec p, Random &rng, double *result) const {
    int end = 0, draws = 0;
    double t = 0., length = 0.;
    if (box.inside(p))
      end = 6;
    for (int step = 0; !end && step < cutoff; ++step) {
      double dt = -std::log(rng.u()) * lifetime;
      t += dt;
      if (diffusivity > 0.) {
        int arrival =
            box.flight(p, brownian(rng, std::sqrt(2 * diffusivity * dt)));
        if (arrival) {
          end = 10 + arrival;
          break;
        }
      }
      if (step == 0 || hold <= 0 || rng.u() >= hold)
        length = mfp[int(bins * rng.u())];
      ++draws;
      end = box.flight(p, axis(rng) * (-std::log(rng.u()) * length));
    }
    result[0] = end;
    result[1] = draws;
    result[2] = t;
    result[3] = p[0];
    result[4] = p[1];
    result[5] = p[2];
  }
};
} // namespace
extern "C" int neon_line_flights(int n, std::uint64_t seed, const Vec *sources,
                                 int bins, const double *mfp, int planes,
                                 const double *r2, const double *cfg,
                                 int cutoff, double *hits) {
  if (!sources || !mfp || !r2 || !cfg || !hits || n < 1 || bins < 1 ||
      planes < 2 || cutoff < 1 || cfg[4] <= 0 || cfg[5] <= 0 || cfg[6] < 0 ||
      cfg[6] > 1 || cfg[7] < 0)
    return -1;
  Box box{cfg[0], cfg[1], cfg[2], cfg[3], cfg[4], r2, planes, cfg[8]};
  Line line{mfp, bins, cfg[5], cfg[6], cfg[7], cutoff};
  Random rng{seed};
  for (int i = 0; i < n; ++i)
    line.path(box, sources[i], rng, hits + 6 * i);
  return 0;
}
