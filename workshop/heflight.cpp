// Ground-state helium or neon in a fixed electrostatic field after the coil
// pulse. Kinetic energy = |v|^2 (eV). Distance in micrometres and time in
// micrometres / sqrt(2 e/m_e). Two spatial and three velocity components.
// Gas collision tables are read from a local, pinned numerical source.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>

using std::sqrt;
namespace {
constexpr int NEX = 49, CHANNELS = 5 + NEX, OUT = 11;
struct RNG {
  uint64_t x;
  double u() {
    x += 0x9E3779B97F4A7C15ULL;
    uint64_t q = x;
    q = (q ^ (q >> 30)) * 0xBF58476D1CE4E5B9ULL;
    q = (q ^ (q >> 27)) * 0x94D049BB133111EBULL;
    return ((q ^ (q >> 31)) >> 12) * 0x1.0p-52 + 0x1.0p-53;
  }
};
struct V {
  double x, y, z;
  double k() const { return x * x + y * y + z * z; }
  V times(double a) const { return {a * x, a * y, a * z}; }
  V plus(V r) const { return {x + r.x, y + r.y, z + r.z}; }
};
inline V directed(RNG &rng, double a, double b, double E) {
  double t = std::sqrt(rng.u()), r = std::sqrt(E * (1 - t * t)),
         p = 6.283185307179586 * rng.u();
  double u = r * std::cos(p);
  return {a * t * sqrt(E) - b * u, b * t * sqrt(E) + a * u, r * std::sin(p)};
}
inline V iso(RNG &rng, double E) {
  double t = 2 * rng.u() - 1, r = sqrt(E * (1 - t * t)),
         p = 6.283185307179586 * rng.u();
  return {t * sqrt(E), r * std::cos(p), r * std::sin(p)};
}
inline V scatter(RNG &rng, V v, double E, double g, double mass_ratio) {
  double r = 2 * rng.u() - 1, mu = r;
  if (std::abs(g) > 1.e-6) {
    double a = (1. - g * g) / (1. + g * r);
    mu = std::clamp((1. + g * g - a * a) / (2. * g), -1., 1.);
  }
  double final = E * (1 - 2 * mass_ratio * (1 - mu));
  V n = v.times(1 / sqrt(E));
  double h = sqrt(n.x * n.x + n.y * n.y);
  V t = h < 1.e-14 ? V{1, 0, 0} : V{-n.y / h, n.x / h, 0};
  V b = {-n.z * t.y, n.z * t.x, n.x * t.y - n.y * t.x};
  double p = 6.283185307179586 * rng.u(), d = sqrt(final * (1. - mu * mu));
  return n.times(mu * sqrt(final))
      .plus(t.times(d * std::cos(p)))
      .plus(b.times(d * std::sin(p)));
}
// First time a + bt + ct² leaves the positive half-space. The outgoing
// root has non-positive derivative. Do not subtract nearly equal roots.
inline double exitTime(double a, double b, double c) {
  if (b >= 0 && c >= 0)
    return 1e90;
  a = std::max(0., a);
  double q = b * b - 4 * c * a;
  if (q <= 0)
    return 1e90;
  if (b >= 0)
    return (-b - sqrt(q)) / (2 * c);
  return 2 * a / (-b + sqrt(q));
}
struct Face {
  double x, y, c;
  int next;
};
struct Cell {
  double fx, fy, offset;
  Face f[3];
  double phi(double x, double y) const { return x * fx + y * fy + offset; }
};
struct Electron {
  double x, y;
  int cell;
  V v;
};
struct Gas {
  struct Rate {
    double el, g, ion, doub, triple, ex;
    const double *partial;
  };
  double step, inv, rho, ion, doub, triple, threshold, mass_ratio, maxRate = 0;
  int meta;
  const double *losses;
  std::vector<Rate> rates;
  Gas(const double *u, int mode, double density_scale, double excite) {
    step = u[0];
    inv = 1 / step;
    int nb = int(u[1]);
    rho = u[2] * density_scale;
    ion = u[3];
    doub = u[4];
    triple = u[5];
    mass_ratio = 5.4857991e-4 / u[6];
    meta = int(u[7]);
    losses = u + 8;
    threshold = losses[0];
    for (int k = 0; k < nb; k++) {
      const double *p = losses + NEX + k * CHANNELS;
      double el = p[mode], ex = 0.;
      for (int j = 0; j < NEX; j++)
        ex += p[5 + j];
      ex *= excite;
      rates.push_back(
          {el, mode ? 0 : 1 - p[1] / el, p[2], p[3], p[4], ex, p + 5});
      maxRate = std::max(maxRate, rho * (el + p[2] + p[3] + p[4] + ex) *
                                      sqrt(step * (k + 1)));
    }
    maxRate *= 1.0000001;
  }
};
struct Field {
  double ceiling;
  std::vector<Cell> cells;
  void plane(double d, double field) {
    ceiling = d * field;
    cells.push_back(
        {field, 0, 0, {{1, 0, 0, -1}, {-1, 0, d, -2}, {0, 0, 1, -3}}});
  }
  void wedge(const double *u, int count, double k) {
    ceiling = 0;
    cells.reserve(count);
    for (int i = 0; i < count; i++, u += 16) {
      Cell s{};
      s.fx = u[0] * k;
      s.fy = u[1] * k;
      s.offset = u[2] * k;
      ceiling = std::max(ceiling, u[3] * k);
      for (int j = 0; j < 3; j++) {
        auto w = u + 4 + 4 * j;
        s.f[j] = Face{w[0], w[1], w[2], int(w[3])};
      }
      cells.push_back(s);
    }
  }
};
// One primary and its complete electron family. A positive-ion collision
// writes to the spatial triangle in which it occurred. Later ion drift is
// a separate transport calculation. No feedback energy is added here.
struct Trial {
  const Gas &gas;
  const Field &field;
  RNG rng;
  double excitation;
  int unequal;
  double *sites;
  std::vector<Electron> stack{};
  double globalError = 0;
  bool step(Electron w, double *score) {
    const double original = w.v.k() - field.cells[w.cell].phi(w.x, w.y);
    double freeTime = -std::log(rng.u()) / gas.maxRate, loss = 0.;
    for (int loop = 0; loop < 10000000; loop++) {
      const auto &c = field.cells[w.cell];
      if (field.cells.size() > 1 &&
          original - loss + field.ceiling < gas.threshold) {
        score[7]++;
        return true;
      }
      double dt = freeTime;
      int next = w.cell;
      for (const Face &edge : c.f) {
        double t = exitTime(edge.x * w.x + edge.y * w.y + edge.c,
                            edge.x * w.v.x + edge.y * w.v.y,
                            .25 * (edge.x * c.fx + edge.y * c.fy));
        if (t < dt) {
          dt = t;
          next = edge.next;
        }
      }
      w.x += dt * (w.v.x + .25 * c.fx * dt);
      w.y += dt * (w.v.y + .25 * c.fy * dt);
      w.v.x += .5 * dt * c.fx;
      w.v.y += .5 * dt * c.fy;
      double en = w.v.k();
      double err = std::abs(en - c.phi(w.x, w.y) + loss - original);
      globalError = std::max(globalError, err);
      score[9] = std::max(score[9], en);
      if (err > 1.e-5 || !std::isfinite(en))
        return false;
      if (field.cells.size() > 1 && (w.x > 3000. || w.y > 3000.)) {
        // Drop flights outside the locally planar 3 mm neighbourhood.
        score[6]++;
        return true;
      }
      if (next < 0) {
        score[3 - next]++;
        return true;
      }
      if (next != w.cell) {
        w.cell = next;
        freeTime -= dt;
        continue;
      }
      freeTime = -std::log(rng.u()) / gas.maxRate;
      int bin = int(en * gas.inv);
      if (bin < 0 || bin >= int(gas.rates.size()))
        return false;
      const auto &r = gas.rates[bin];
      double x = rng.u() * gas.maxRate;
      const double f = gas.rho * sqrt(en);
      if (x >= f * (r.el + r.ion + r.doub + r.triple + r.ex))
        continue;
      x = x / f - r.el;
      if (x < 0) {
        w.v = scatter(rng, w.v, en, r.g, gas.mass_ratio);
        loss += en - w.v.k();
        score[2]++;
        continue;
      }
      if (x < r.ion + r.doub + r.triple) {
        int count = x < r.ion ? 1 : x < r.ion + r.doub ? 2 : 3;
        double available = en - (count == 1   ? gas.ion
                                 : count == 2 ? gas.doub
                                              : gas.triple);
        if (available < -1.e-7)
          return false;
        available = std::max(0., available);
        score[0] += count;
        score[3] += count - 1;
        sites[w.cell] += count;
        if (score[0] > 2.e5)
          return false;
        while (count > 0) {
          double daughter = available / (count + 1);
          if (unequal)
            daughter *= rng.u();
          stack.push_back({w.x, w.y, w.cell, iso(rng, daughter)});
          available -= daughter;
          count--;
        }
        w.v = iso(rng, available);
        loss += en - available;
        continue;
      }
      x = (x - r.ion - r.doub - r.triple) / excitation;
      int j = 0;
      while (j < NEX - 1 && x > r.partial[j]) {
        x -= r.partial[j];
        j++;
      }
      const double de = gas.losses[j];
      if (de > en + 1.e-7)
        return false;
      w.v = iso(rng, std::max(0., en - de));
      loss += de;
      score[1]++;
      if (j == 0 || j == gas.meta)
        score[8]++;
    }
    return false;
  }
  bool family(const double *seed, double start, double *result) {
    stack.clear();
    globalError = 0;
    V v = directed(rng, seed[2], seed[3], start);
    stack.push_back({seed[0], seed[1], int(seed[4]), v});
    while (!stack.empty()) {
      Electron next = stack.back();
      stack.pop_back();
      if (!step(next, result))
        return false;
    }
    result[10] = globalError;
    return true;
  }
};
} // namespace
// seed rows: x, y, normal x, normal y, triangle. Plane distance zero
// selects a mesh. Counts in cells are summed over this launch bin only.
extern "C" int families(const double *data, const double *mesh, int size,
                        const double *seeds, int npts, double energy, int mode,
                        int split, double exScale, double density, double gap,
                        double strength, int n, uint64_t random,
                        double *results, double *sites) {
  Gas gas(data, mode, density, exScale);
  Field field;
  if (gap > 0)
    field.plane(gap, strength);
  else
    field.wedge(mesh, size, strength);
  Trial sample{gas, field, RNG{random}, exScale, split, sites};
  for (int j = 0; j < n; j++) {
    double *r = results + OUT * j;
    const double *seed = seeds + 5 * (j % npts);
    if (!sample.family(seed, energy, r))
      return 1 + j;
    if (r[4] + r[5] + r[6] + r[7] != r[0] + 1)
      return 1 + j;
  }
  return 0;
}
