// First-generation electron avalanche with fixed neutral density.
// All primaries and ionisation descendants are transported independently.
// No photon, metastable or cathode feedback is propagated here.
#include "collisions.hpp"

namespace {
using namespace neon;
struct Domain {
  Field field;
  const Vec *gradient;
  const int *wall;
  int categories;
  double cutoff;
  bool reverse;
  double spacing;
  bool exact;
  bool double_wall;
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
      if (double_wall && d[2] > 0 && field.gap - r[2] <= d[2] * ds) {
        int index = flat(r + d * ((field.gap - r[2]) / d[2]));
        if (index >= 0)
          category = wall[index + field.nx * field.ny];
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
    // All supplied volume fields are shifted to have maximum zero.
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
    const Vec *normals, double spacing, int flags) {
  static_assert(sizeof(Vec) == 3 * sizeof(double));
  if (mode < 0 || mode > 1 || share < 0 || share > 2 || torr <= 0 || kt <= 0 ||
      kt > 5. || !sigma || (potential && (!metal || !starts || !size)))
    return -1;
  if ((flags & 2) && (normals || !potential || !wall || !gradient))
    return -3;
  Domain domain{{nx, ny, nz, h, gap / (nz - 1), gap, volts, potential, metal},
                gradient,
                wall,
                groups,
                cutoff,
                normals != nullptr,
                spacing,
                (flags & 1) != 0,
                (flags & 2) != 0};
  Gas gas{sigma, energies, dens_per_torr * torr, mode, share};
  gas.bound();
  Random rng{seed};
  Buffer b{{}, nullptr, nullptr, glow, ions, nx, nz, ny, cube};
  for (int i = 0; i < n; ++i) {
    b.record = output + 28 * i;
    b.returns = back ? back + groups * i : nullptr;
    const Vec pos = potential ? starts[i % size] : Vec{0., 0., gap};
    Vec vel = launch(rng, kt, potential != nullptr);
    if (domain.double_wall && pos[2] > .5 * gap)
      vel[2] = -vel[2];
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
