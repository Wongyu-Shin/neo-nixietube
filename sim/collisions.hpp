#pragma once
// Shared Ne null-collision sampler and launch distribution. Speeds in
// sqrt(eV), distances in mm. No space-charge approximation is made here.
#include "transport.hpp"
#include <vector>

namespace neon {
constexpr int channels = 50, max_bin = 70000;
constexpr double dens_per_torr =
    133.32236842105263 * 1.e-23 / (1.380649e-23 * 293.15);

struct Particle {
  Vec pos, vel;
};

inline Vec isotropic(Random &rng, double energy) {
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
  double weight = 1.;
  int lower = 0;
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
      family.record[7] += family.weight;
      return 0;
    }
    int ch = 2;
    while (ch < channels && (residual -= row[ch]) > 0)
      ++ch;
    if (ch >= channels)
      return 0;
    const double spare = std::max(0., E - energies[ch - 2]);
    if (ch < 47) {
      if (ch < 6) {
        family.record[4] += family.weight;
        family.lower = ch - 2;
      } else if (ch < 16) {
        family.record[5] += family.weight;
        family.record[16 + ch - 6] += family.weight;
        family.record[27] = ch - 6;
      } else
        family.record[6] += family.weight;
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
    family.record[3] += extra * family.weight;
    family.record[12 + extra] += family.weight;
    loss += E - norm2(v);
    return extra;
  }
};

inline Vec launch(Random &rng, double kt, bool up) {
  double e;
  do {
    e = -kt * std::log(rng.u() * rng.u());
  } while (e > 5.);
  const double u = rng.u(), tr = std::sqrt(e * u), az = 2 * pi * rng.u();
  Vec vel = {tr * std::cos(az), tr * std::sin(az),
             (up ? 1. : -1.) * std::sqrt(e * (1 - u))};
  return vel;
}
} // namespace neon
