// Electron trajectories up to the first inelastic event or boundary.
#include "transport.hpp"

namespace {
using namespace neon;
constexpr int columns = 15;
constexpr int max_index = 32000;
struct Gas {
  // mode 0 anisotropic, 1 isotropic + transport xs, 2 no elastic.
  const double *sigma;
  int mode;
  double density, rate = 0;
  double elastic(const double *row) const { return mode == 2 ? 0. : row[mode]; }
  void bound() {
    for (int j = 0; j <= max_index; ++j) {
      const auto row = sigma + j * columns;
      double s = elastic(row);
      for (int i = 2; i < columns; ++i)
        s += row[i];
      rate = std::max(rate, s * std::sqrt(.001 * (1 + j)) * density);
    }
    rate *= 1.000001;
  }
  double flight(Random &rng) const {
    return rate > 0 ? -std::log(rng.u()) / rate : inf;
  }
  int event(Vec &v, Random &rng, double &recoil, int &count) const {
    const double E = norm2(v);
    if (!(E >= 0 && E < 32.))
      return 4;
    if (E <= 1.e-16)
      return 0;
    // Piecewise constant table in 1 meV bins. Lower endpoint avoids
    // events when a threshold is just above the current energy.
    const auto row = sigma + columns * int(1000 * E);
    double u = rng.u() * rate / (density * std::sqrt(E));
    if ((u -= elastic(row)) < 0) {
      scatter(v, mode == 1 ? 0. : 1. - row[1] / row[0], rng);
      recoil += E - norm2(v);
      ++count;
    } else {
      for (int i = 2; i < columns; ++i)
        if ((u -= row[i]) < 0)
          return i + 3;
    }
    return 0;
  }
};

void track(const Field &field, const Gas &gas, Vec r, Vec v, Random &rng,
           double stop, double *log) {
  const double initial = norm2(v);
  int collisions = 0, status = 3, step = 0;
  double recoil = 0., dt = gas.flight(rng), clock = 0., error = 0.;
  log[7] = r[0];
  log[8] = r[1];
  log[9] = initial;
  double energy = initial;
  double integrated = 0.;
  for (; step < 300000; ++step) {
    if (r[2] < 1.e-10 && v[2] < 0) {
      status = 0;
      break;
    }
    if (step && r[2] > field.gap - 1.e-10 && v[2] > 0) {
      status = 1;
      break;
    }
    Region cell;
    if (!field.cell(r, v, cell)) {
      status = 2;
      break;
    }
    if (cell.shield) {
      status = 18;
      break;
    }
    if (cell.wire) {
      status = step ? 1 : 4;
      break;
    }
    if (!step)
      energy -= cell.phi;
    error = std::max(error, std::abs(norm2(v) + recoil - energy - cell.phi));
    const double t = std::min({cell.exit, dt, stop - clock});
    if (!(t > 0)) {
      status = 4;
      break;
    }
    const double middle = r[2] + (v[2] + cell.force[2] * (.125 * t)) * (.5 * t);
    integrated += .5 * std::min(middle, field.gap - middle) * t;
    r = r + (v + cell.force * (.25 * t)) * t;
    v = v + cell.force * (.5 * t);
    clock += t;
    if (clock >= stop - 1.e-12)
      break;
    if (t == dt) {
      const int event = gas.event(v, rng, recoil, collisions);
      if (event) {
        status = event;
        break;
      }
      dt = gas.flight(rng);
    } else
      dt -= t;
  }
  log[0] = r[0];
  log[1] = r[1];
  log[2] = r[2];
  log[3] = norm2(v);
  log[4] = clock;
  log[5] = collisions;
  log[6] = status;
  log[10] = recoil;
  log[11] = error;
  log[12] = step;
  log[13] = integrated;
}
} // namespace

extern "C" int sample(int n, std::uint64_t seed, int mode, double torr,
                      double kt, double stop, const double *sigma,
                      const double *potential, int nx, int ny, int nz, double h,
                      double gap, double volts, const double *sites, int size,
                      double *out) {
  if (mode < 0 || mode > 2 || torr < 0 || kt < 0 || kt > 1 || stop <= 0 ||
      !sigma || (potential && (!sites || !size || kt == 0)))
    return -1;
  Gas gas{sigma, mode,
          torr * 133.32236842105263 * 1.e-23 / (1.380649e-23 * 293.15)};
  gas.bound();
  const Field field{nx, ny, nz, h, gap / (nz - 1), gap, volts, potential};
  Random rng{seed};
  for (int j = 0; j < n; ++j) {
    Vec r = {0, 0, gap}, v{};
    if (potential) {
      auto p = sites + 2 * int(rng.u() * size);
      r[0] = p[0];
      r[1] = p[1];
    }
    if (kt > 0) {
      double e;
      do {
        e = -kt * std::log(rng.u() * rng.u());
      } while (e > 1.);
      double u = rng.u(), trans = std::sqrt(e * u), az = 2 * pi * rng.u();
      v = {trans * std::cos(az), trans * std::sin(az), -std::sqrt(e * (1 - u))};
    }
    track(field, gas, r, v, rng, stop, out + 14 * j);
  }
  return 0;
}

/* The launch surface is a square wire of specified width. Sample each
   side by its area. The supplied CDF is the integrated local emission
   along a full span, including the cold supports. */
extern "C" int wire_paths(
    int n, std::uint64_t seed, double torr, double stop, const double *sigma,
    const double *potential, int nx, int ny, int nz, double dy, const double *xs,
    const double *zs, const std::uint8_t *wires, int layer, const int *starts,
    int count, const double *cdf, const double *temperature, double *out, int side, int roof) {
  if (!potential || !sigma || !xs || !zs || !wires || !starts || !cdf ||
      !temperature || dy <= 0 || torr < 0 || stop <= 0 || layer < 1 ||
      layer + 1 >= nz || count <= 0 || ny < 2 || n < 1)
    return -1;
  Gas gas{sigma, 0, torr * 133.32236842105263 * 1.e-23 / (1.380649e-23 * 293.15)};
  gas.bound();
  const Field field{nx, ny, nz, dy, 1., zs[nz - 1], 0, potential, nullptr,
                    xs, zs, wires, layer, side, roof};
  Random rng{seed};
  for (int j = 0; j < n; ++j) {
    const int index = int(rng.u() * count);
    const auto a = starts[index];
    const double u = rng.u();
    const int b = int(std::lower_bound(cdf, cdf + ny, u) - cdf) - 1;
    if (b < 0 || b >= ny - 1 || !wires[a])
      return -2;
    const double f = (u - cdf[b]) / (cdf[b + 1] - cdf[b]);
    const int normal = rng.u() < .5 ? 0 : 2;
    const int side = rng.u() < .5;
    Vec r = {xs[a], (b + f) * dy, zs[layer]}, v{};
    r[0] += (normal == 0 ? double(side) : rng.u()) * (xs[a + 1] - xs[a]);
    r[2] += (normal == 2 ? double(side) : rng.u()) * (zs[layer + 1] - zs[layer]);
    const double kt = ((1. - f) * temperature[b] + f * temperature[b + 1]) *
                      8.617333262145e-5;
    double e;
    do {
      e = -kt * std::log(rng.u() * rng.u());
    } while (e > 1.);
    const double angle = rng.u(), az = 2 * pi * rng.u(), s = std::sqrt(e * angle);
    v[1] = s * std::sin(az);
    v[2 - normal] = s * std::cos(az);
    v[normal] = (2 * side - 1) * std::sqrt(e * (1 - angle));
    track(field, gas, r, v, rng, stop, out + 14 * j);
  }
  return 0;
}
