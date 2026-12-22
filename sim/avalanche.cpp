// First-generation electron avalanche with fixed neutral density.
// All primaries and ionisation descendants are transported independently.
// No photon, metastable or cathode feedback is propagated here.
#include "transport.hpp"
#include <vector>

namespace {
using namespace neon;
constexpr int channels = 50, max_bin = 70000;
constexpr double dens_per_torr =
    133.32236842105263 * 1.e-23 / (1.380649e-23 * 293.15);

struct Particle {
  Vec pos, vel;
};

Vec isotropic(Random &rng, double energy) {
  const double mu = 2 * rng.u() - 1, phi = 2 * pi * rng.u();
  const double tr = std::sqrt(energy * (1 - mu * mu));
  return {tr * std::cos(phi), tr * std::sin(phi), mu * std::sqrt(energy)};
}

struct Buffer {
  std::vector<Particle> stack;
  // Per-primary totals. Each ion or excitation belongs to one such family.
  double *record;
  double *returns;
  double *light;
  double *ion;
  int nx, nz, ny;
  std::uint32_t *cube;
  void image(double *map, const Vec &pos, double inc) const {
    if (!map)
      return;
    const int i = int(pos[0]), k = int(pos[2]);
    if (i >= 0 && i < nx && k >= 0 && k < nz)
      map[k * nx + i] += inc;
  }
};

struct Gas {
  const double *sigma;
  const double *energies;
  double density;
  int mode;
  int share;
  double global = 0;
  void bound() {
    for (int j = 0; j <= max_bin; ++j) {
      auto table = sigma + j * channels;
      double s = table[mode];
      for (int k = 2; k < channels; ++k)
        s += table[k];
      global = std::max(global, s * std::sqrt(.01 * (1 + j)) * density);
    }
    global *= 1.00001;
  }

  // Returned integer is the number of extra electrons. Zero includes
  // elastic scattering, null collisions and all nonionising excitations.
  int collision(Vec &v, const Vec &r, Random &rng, Buffer &family,
                double &loss) const {
    const double E = norm2(v);
    if (!(E >= 0 && E < 700.))
      return -1;
    if (E <= 1.e-16)
      return 0;
    const auto row = sigma + channels * int(100 * E);
    double residual = rng.u() * global / (density * std::sqrt(E));
    if ((residual -= row[mode]) < 0) {
      scatter(v, mode ? 0. : 1. - row[1] / row[0], rng);
      loss += E - norm2(v);
      ++family.record[7];
      return 0;
    }
    int ch = 2;
    while (ch < channels && (residual -= row[ch]) > 0)
      ++ch;
    if (ch >= channels)
      return 0;
    const double spare = std::max(0., E - energies[ch - 2]);
    if (ch < 47) {
      if (ch < 6)
        ++family.record[4];
      else if (ch < 16) {
        ++family.record[5];
        ++family.record[16 + ch - 6];
        if (family.cube)
          family.record[27] = ch - 6;
      } else
        ++family.record[6];
      v = isotropic(rng, spare);
      loss += E - norm2(v);
      return 0;
    }
    // Ion charge states +1 to +3. Test an Opal-shaped energy split,
    // equipartition or nearly cold secondaries. The rare multi-electron
    // events share the available kinetic energy equally.
    const int extra = ch - 46;
    double child = spare / (extra + 1);
    if (extra == 1) {
      if (share == 0)
        child = 17.4 * std::tan(rng.u() * std::atan(child / 17.4));
      if (share == 2)
        child = std::min(.1, child);
    }
    v = isotropic(rng, spare - extra * child);
    for (int k = 0; k < extra; ++k)
      family.stack.push_back({r, isotropic(rng, child)});
    family.record[3] += extra;
    ++family.record[12 + extra];
    loss += E - norm2(v);
    return extra;
  }
};

struct Domain {
  Field field;
  const Vec *gradient;
  const int *wall;
  int categories;
  double cutoff;
  bool reverse;
  double spacing;
  bool exact;
  int flat(Vec r) const {
    const int i = int(std::floor(r[0] / field.h + .5)),
              j = int(std::floor(r[1] / field.h + .5));
    return i >= 0 && j >= 0 && i < field.nx && j < field.ny ? i + field.nx * j
                                                            : -1;
  }
  // Ions follow the opposite field direction. Interpolate a smooth
  // centred difference gradient for this auxiliary drift calculation.
  Vec drift(Vec r) const {
    const double x = r[0] / field.h, y = r[1] / field.h, z = r[2] / field.dz;
    const int i = int(x), j = int(y), k = int(z);
    if (x < 0 || y < 0 || z < 0 || i >= field.nx - 1 || j >= field.ny - 1 ||
        k >= field.nz - 1)
      return {};
    const int sy = field.nx, sz = field.nx * field.ny;
    const Vec *p = gradient + i + sy * j + sz * k;
    const double u = x - i, v = y - j, w = z - k;
    auto plane = [&](int idx) {
      return (p[idx] * (1 - u) + p[idx + 1] * u) * (1 - v) +
             (p[idx + sy] * (1 - u) + p[idx + sy + 1] * u) * v;
    };
    Vec g = plane(0) * (1 - w) + plane(sz) * w;
    return g * (-1. / std::sqrt(norm2(g) + 1.e-28));
  }
  int shell(Vec r) const {
    const int ij = flat(r), k = int(std::floor(r[2] / field.dz + .5));
    if (ij < 0 || k < 0 || k >= field.nz)
      return -1;
    return wall[ij + field.nx * field.ny * k];
  }
  void collect(Vec r, Buffer &family, int count) const {
    if (!gradient)
      return;
    const double ds = spacing * std::min(field.dz, field.h);
    Vec d = drift(r);
    int category = -1;
    for (int j = 0; j < 1000; ++j) {
      if (reverse) {
        Region hit;
        if (!field.cell(r, d, hit))
          break;
        if (hit.occupation >= cutoff - 1.e-8) {
          category = shell(r);
          break;
        }
      }
      if (d[2] < 0 && r[2] <= -d[2] * ds) {
        if (reverse)
          break;
        int index = flat(r + d * (-r[2] / d[2]));
        if (index >= 0)
          category = wall[index];
        break;
      }
      if (norm2(d) < .5)
        break;
      r = r + d * ds;
      d = drift(r);
    }
    if (category >= 0 && category < categories)
      family.returns[category] += count;
  }
};

// 0 collector, 1 support or cathode, 2 lost to sides, 8 timeout,
// 9 numeric failure, 12 energetically unable to excite another atom.
int transport(const Domain &domain, const Gas &gas, Particle electron,
              Random &rng, Buffer &family, double stop) {
  Vec r = electron.pos, v = electron.vel;
  const auto &f = domain.field;
  double remaining = -std::log(rng.u()) / gas.global;
  double duration = 0., energy = norm2(v), loss = 0.;
  const bool plane = !f.potential;
  auto &result = family.record;
  for (int step = 0; step < 500000; ++step) {
    if (r[2] < 1.e-10 && v[2] < 0) {
      if (plane)
        return 0;
      const int k = domain.flat(r);
      return k >= 0 && f.material[k] ? 0 : 1;
    }
    if (r[2] > f.gap - 1.e-10 && v[2] > 0)
      return plane ? 1 : 2;
    Region piece;
    if (!f.cell(r, v, piece))
      return 2;
    if (!plane && piece.occupation >= domain.cutoff - 1.e-8)
      return 0;
    if (domain.exact && !plane) {
      // Analytically intersect the isosurface inside this tetrahedron.
      const Vec u = piece.occupancy_gradient;
      auto dot = [&](Vec vec) {
        return u[0] * vec[0] + u[1] * vec[1] + u[2] * vec[2];
      };
      const double hit = exit_time(domain.cutoff - piece.occupation, -dot(v),
                                   -.25 * dot(piece.force));
      piece.exit = std::min(piece.exit, hit);
    }
    if (!step)
      energy -= piece.phi;
    // The maximum gas potential in the neutral drop geometry is zero.
    // At stationary neutrals the total mechanical energy only decreases.
    if (!plane && energy - loss < gas.energies[0] - 1.e-7)
      return 12;
    result[10] =
        std::max(result[10], std::abs(norm2(v) + loss - energy - piece.phi));
    const double dt = std::min(piece.exit, remaining);
    if (!(dt > 0))
      return 9;
    r = r + (v + piece.force * (.25 * dt)) * dt;
    v = v + piece.force * (.5 * dt);
    duration += dt;
    result[11] = std::max(duration, result[11]);
    if (duration > stop) {
      result[26] = std::max(result[26], energy - loss);
      return 8;
    }
    if (remaining > dt) {
      remaining -= dt;
      continue;
    }
    const double before = result[5];
    const int extra = gas.collision(v, r, rng, family, loss);
    if (extra < 0)
      return 9;
    if (!plane) {
      const Vec pixel = {r[0] / f.h, 0, r[2] / f.dz};
      if (result[5] != before) {
        family.image(family.light, pixel, 1.);
        if (family.cube) {
          int i = int(pixel[0]), j = int(r[1] / f.h), k = int(pixel[2]);
          if (i >= 0 && i < family.nx && j >= 0 && j < family.ny && k >= 0 &&
              k < family.nz)
            ++family.cube[10 * (i + family.nx * (j + family.ny * k)) +
                          int(result[27])];
        }
      }
      if (extra) {
        family.image(family.ion, pixel, extra);
        domain.collect(r, family, extra);
      }
    }
    if (result[3] > 50000)
      return 9;
    remaining = -std::log(rng.u()) / gas.global;
  }
  return 8;
}
} // namespace

extern "C" int neon_avalanche_v2(
    int n, std::uint64_t seed, int mode, int share, double torr, double kt,
    double stop, const double *sigma, const double *energies,
    const double *potential, const std::uint8_t *metal, const Vec *gradient,
    const int *wall, int groups, int nx, int ny, int nz, double h, double gap,
    double volts, const Vec *starts, int size, double cutoff, double *output,
    double *back, double *glow, double *ions, std::uint32_t *cube,
    const Vec *normals, double spacing, int exact) {
  static_assert(sizeof(Vec) == 3 * sizeof(double));
  if (mode < 0 || mode > 1 || share < 0 || share > 2 || torr <= 0 || kt <= 0 ||
      kt > 5. || !sigma || (potential && (!metal || !starts || !size)))
    return -1;
  Domain domain{{nx, ny, nz, h, gap / (nz - 1), gap, volts, potential, metal},
                gradient,
                wall,
                groups,
                cutoff,
                normals != nullptr,
                spacing,
                exact != 0};
  Gas gas{sigma, energies, dens_per_torr * torr, mode, share};
  gas.bound();
  Random rng{seed};
  Buffer b{{}, nullptr, nullptr, glow, ions, nx, nz, ny, cube};
  for (int i = 0; i < n; ++i) {
    b.record = output + 28 * i;
    b.returns = back ? back + groups * i : nullptr;
    const Vec pos = potential ? starts[i % size] : Vec{0., 0., gap};
    double e;
    do {
      e = -kt * std::log(rng.u() * rng.u());
    } while (e > 5.);
    const double u = rng.u(), tr = std::sqrt(e * u), az = 2 * pi * rng.u();
    Vec vel = {tr * std::cos(az), tr * std::sin(az),
               (potential ? 1. : -1.) * std::sqrt(e * (1 - u))};
    if (normals) {
      const Vec n = normals[i % size];
      auto a = cross(n, std::abs(n[2]) > .85 ? Vec{0, 1, 0} : Vec{0, 0, 1});
      a = a * (1. / std::sqrt(norm2(a)));
      vel = a * vel[0] + cross(n, a) * vel[1] + n * vel[2];
    }
    b.stack.push_back({pos, vel});
    while (!b.stack.empty()) {
      Particle electron = b.stack.back();
      b.stack.pop_back();
      int fate = transport(domain, gas, electron, rng, b, stop);
      ++b.record[fate];
      if (b.record[3] > 50000)
        return -2;
    }
  }
  return 0;
}
