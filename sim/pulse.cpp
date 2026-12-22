// Time-dependent electron MCC and positive-ion drift in a common field.
// Python updates the floating conductor and Poisson solution after each push.
// Signed particle counts. The caller applies the common macroparticle weight.
#include "collisions.hpp"
#include <algorithm>
#include <new>
#include <unordered_map>
#include <utility>

namespace {
using namespace neon;
constexpr double seconds_per_unit = 1.e-3 / 593096.9580731296;
constexpr double ns = 1.e9 * seconds_per_unit;
constexpr double density0 = 101325. / (1.380649e-23 * 273.15);

struct Carrier {
  Particle p;
  bool ion;
  double left;
  int copies = 1;
};

// Same tetrahedral basis for deposition and voltage interpolation as
// Field::cell. Electric work then has a direct, independent check against 1/2
// q.V.
struct Stencil {
  int id[4]{};
  double w[4]{};

  Stencil(const Field &f, Vec r) {
    const int stride[] = {1, f.nx, f.nx * f.ny};
    const int size[] = {f.nx, f.ny, f.nz};
    double u[3]{};
    for (int i = 0; i < 3; ++i) {
      double p = std::clamp(r[i] / f.h, 0., double(size[i] - 1));
      int base = std::min(int(p), size[i] - 2);
      u[i] = p - base;
      id[0] += stride[i] * base;
    }
    int order[] = {0, 1, 2};
    auto swap = [&](int &a, int &b) {
      if (u[a] < u[b])
        std::swap(a, b);
    };
    swap(order[0], order[1]);
    swap(order[1], order[2]);
    swap(order[0], order[1]);
    double prev = 1.;
    for (int j = 0; j < 3; ++j) {
      int k = order[j];
      id[j + 1] = id[j] + stride[k];
      w[j] = prev - u[k];
      prev = u[k];
    }
    w[3] = prev;
  }

  template <class T> double sample(const T *values) const {
    double sum = 0;
    for (int k = 0; k < 4; ++k)
      sum += w[k] * values[id[k]];
    return sum;
  }

  void deposit(double *grid, double sign) const {
    for (int k = 0; k < 4; ++k)
      if (w[k] > 0.)
        grid[id[k]] += sign * w[k];
  }
};

struct Pulse {
  Field field;
  Gas gas;
  const std::uint8_t *active;
  Random rng;
  double kt, cut, gamma, mobility, diffusion;
  double td_scale, mu_scale;
  std::vector<Carrier> pending, live;
  std::vector<Vec> starts;
  Buffer b{};
  double *out, *wall, *image;

  double *charge;
  int copies = 1;
  int max_cluster = 1;
  std::size_t threshold = 0, minimum = 0;
  std::vector<std::uint32_t> light, lower;
  bool capture = false, facing = false;

  struct Event {
    double primary, target, time;
  };
  Event *events = nullptr;
  int remaining = 0, primary = 0;
  double horizon = 0;

  Pulse(Field f, Gas g, const std::uint8_t *patch, std::uint64_t seed,
        const double *knobs, int count, const Vec *positions)
      : field(f), gas(g), active(patch), rng{seed}, kt(knobs[1]), cut(knobs[2]),
        gamma(knobs[3]), mobility(knobs[4]), diffusion(knobs[5]),
        td_scale(10. / g.density),
        mu_scale(1.e-4 * density0 * 1.e-23 / g.density),
        starts(positions, positions + count) {
    facing = knobs[10] == 1.;
    max_cluster = int(knobs[8]);
    minimum = threshold = std::size_t(knobs[9]);
    gas.bound();
  }

  // E/N in Td, reduced mobility in cm²/(V s). Fit to Dielis Fig 5.3.
  double mu(double td) const {
    return mobility * mu_scale * 4.07 *
           std::pow(1. + std::pow(td / 70.43216181, 1.32524814),
                    -.5 / 1.32524814);
  }

  // Interpolate centred nodal slopes for the drift closure. One-sided at walls.
  Vec gradient(Vec r) const {
    int size[] = {field.nx, field.ny, field.nz},
        stride[] = {1, field.nx, field.nx * field.ny};
    double u[3];
    int idx[3], origin = 0;
    for (int k = 0; k < 3; ++k) {
      double p = std::clamp(r[k] / field.h, 0., double(size[k] - 1));
      idx[k] = std::min(int(p), size[k] - 2);
      origin += idx[k] * stride[k];
      u[k] = p - idx[k];
    }
    Vec result{};
    for (int corner = 0; corner < 8; ++corner) {
      int i = origin;
      double w = 1.;
      for (int k = 0; k < 3; ++k) {
        int b = corner >> k & 1;
        i += b * stride[k];
        w *= b ? u[k] : 1. - u[k];
      }
      for (int k = 0; k < 3; ++k) {
        int j = idx[k] + (corner >> k & 1);
        int plus = j < size[k] - 1, minus = j > 0;
        result[k] += w *
                     (field.potential[i + stride[k] * plus] -
                      field.potential[i - stride[k] * minus]) /
                     (plus + minus);
      }
    }
    return result * (1. / field.h);
  }

  int face_index(Vec r) const {
    return facing && r[2] > .5 * field.gap ? field.nx * field.ny : 0;
  }
  // The first and last triangles of the tetrahedral mesh have
  // identical lateral weights. Surface storage contains one or two xy planes.
  void deposit_face(Vec r, double copies_here) {
    const int offset = face_index(r);
    r[2] = 0.;
    Stencil(field, r).deposit(wall + offset, copies_here);
  }
  void emit(Vec r, double left) {
    r[2] = face_index(r) ? field.gap : 0.;
    Vec v = launch(rng, kt, true);
    if (r[2] != 0.)
      v[2] = -v[2];
    deposit_face(r, copies);
    out[12] += copies;
    out[31] += norm2(v) * copies;
    pending.push_back({{r, v}, false, left, copies});
  }

  bool outside(Vec r) const {
    return r[0] <= 0 || r[1] <= 0 || r[0] >= field.h * (field.nx - 1) ||
           r[1] >= field.h * (field.ny - 1) || (!facing && r[2] >= field.gap);
  }

  void absorb(Vec r, bool ion, int kind, double left, double energy) {
    const auto stencil = Stencil(field, r);
    const double sign = ion ? copies : -copies;
    out[kind + (ion ? 8 : 0)] += copies;
    const double ve = stencil.sample(field.potential);
    double vn = ve;
    if (kind == 0)
      vn = out[47]; // Charge shared across the floating liquid.
    if (kind == 2)
      vn = 0.;
    out[ion ? 28 : 26] += sign * (ve - vn);
    if (!ion) {
      out[29] += energy * copies;
      // Electrical work across the last fraction of a material cell,
      // accounted for separately from the incoming kinetic energy.
      out[41] += sign * (ve - vn);
    }
    if (kind != 1)
      return;
    deposit_face(r, sign);
    if (!ion)
      return;
    const int index = face_index(r) + int(r[0] / field.h + .5) +
                      field.nx * int(r[1] / field.h + .5);
    if (!active[index])
      return;
    out[11] += copies;
    if (events) {
      if (remaining <= 0) {
        remaining = -1;
        return;
      }
      *events++ = {double(primary), double(index), horizon - left};
      --remaining;
    }
    if (rng.u() < gamma)
      emit(r, left);
  }

  // Sub-voxel position. Store 10 bits per axis; no extra RNG draws.
  // The centre of the corresponding bin has <0.10 µm error per axis at h=.2 mm.
  std::uint32_t fraction(Vec r) const {
    std::uint32_t f = 0;
    for (int i = 0; i < 3; ++i) {
      double n = r[i] / field.h;
      auto digit = std::uint32_t(1024 * (n - std::floor(n)));
      f |= std::min(1023u, digit) << (10 * i);
    }
    return f;
  }

  void keep(Particle p, bool ion) {
    live.push_back({p, ion, 0., copies});
    Stencil(field, p.pos).deposit(charge, ion ? copies : -copies);
    out[ion ? 34 : 33] += copies;
    if (!ion)
      out[32] += norm2(p.vel) * copies;
    out[ion ? 39 : 40] += p.pos[2] * copies;
  }

  // Drift step in ns. Optional diffusion is a sensitivity calculation with
  // D/μ expressed in multiples of the room-temperature Einstein relation.
  void drift(Vec r, double left) {
    const double initial = Stencil(field, r).sample(field.potential);
    int end = -1;
    while (left > 1.e-10) {
      Vec g = gradient(r);
      const double norm = std::sqrt(norm2(g)), td = td_scale * norm;
      out[35] = std::max(td, out[35]);
      const Vec v = g * (-1.e-3 * mu(td));
      const double dt =
          std::min({left, 20., .2 * field.h / std::sqrt(norm2(v) + 1.e-32)});
      Vec mid = gradient(r + v * (dt * .5));
      const double local = mu(td_scale * std::sqrt(norm2(mid)));
      Vec d = mid * (-1.e-3 * local * dt);
      if (diffusion > 0) {
        const double s = std::sqrt(2.e-3 * local * .0252617 * diffusion * dt);
        const double a = s * std::sqrt(-2 * std::log(rng.u())),
                     b = 2 * pi * rng.u();
        d = d + Vec{a * std::cos(b), a * std::sin(b),
                    s * std::sqrt(-2 * std::log(rng.u())) *
                        std::cos(2 * pi * rng.u())};
      }
      double ratio = 1.;
      if (d[2] < 0. && r[2] <= -d[2]) {
        ratio = -r[2] / d[2];
        end = 1;
      }
      if (facing && d[2] > 0. && r[2] + d[2] >= field.gap) {
        ratio = (field.gap - r[2]) / d[2];
        end = 1;
      }
      double distance = ratio * std::sqrt(norm2(d));
      if (td > 900)
        out[36] += distance * copies;
      if (td < 20)
        out[37] += distance * copies;
      out[38] += distance * copies;
      r = r + d * ratio;
      if (end == 1)
        r[2] = d[2] < 0 ? 0. : field.gap;
      left -= dt * ratio;
      if (outside(r))
        end = 2;
      else if (Stencil(field, r).sample(field.material) >= cut - 1.e-8)
        end = 0;
      if (end != -1)
        break;
    }
    out[28] += (initial - Stencil(field, r).sample(field.potential)) * copies;
    if (end == -1)
      keep({r, {}}, true);
    else
      absorb(r, true, end, left, 0.);
  }

  // No 'unable to excite' cutoff. Cold electrons continue to carry charge.
  int electron(Particle p, double left) {
    Vec r = p.pos, v = p.vel;
    double wait = -std::log(rng.u()) / gas.global;
    double t = left / ns;
    for (int loops = 0; loops < 4000000; ++loops) {
      if (facing && r[2] > field.gap - 1.e-10 && v[2] > 0) {
        r[2] = field.gap;
        int idx =
            int(r[0] / field.h + .5) +
            field.nx * (int(r[1] / field.h + .5) + field.ny * (field.nz - 1));
        absorb(r, false, field.material[idx] ? 0 : 1, t * ns, norm2(v));
        return 0;
      }
      if (r[2] < 1.e-10 && v[2] < 0) {
        r[2] = 0.;
        int idx =
            int(r[0] / field.h + .5) + field.nx * int(r[1] / field.h + .5);
        absorb(r, false, field.material[idx] ? 0 : 1, t * ns, norm2(v));
        return 0;
      }
      Region piece;
      if (!field.cell(r, v, piece)) {
        absorb(r, false, 2, t * ns, norm2(v));
        return 0;
      }
      if (piece.occupation >= cut - 1.e-8) {
        absorb(r, false, 0, t * ns, norm2(v));
        return 0;
      }
      if (t <= 1.e-13) {
        keep({r, v}, false);
        return 0;
      }
      const Vec u = piece.occupancy_gradient;
      auto dot = [&](Vec w) { return u[0] * w[0] + u[1] * w[1] + u[2] * w[2]; };
      const double material =
          exit_time(cut - piece.occupation, -dot(v), -.25 * dot(piece.force));
      const double dt = std::min({t, piece.exit, wait, material});
      if (!(dt > 0.))
        return -1;
      const double kinetic = norm2(v);
      r = r + (v + piece.force * (.25 * dt)) * dt;
      v = v + piece.force * (.5 * dt);
      out[26] += (norm2(v) - kinetic) * copies;
      t -= dt;
      wait -= dt;
      if (wait > 0.)
        continue;
      double loss = 0.;
      const double before = out[5], direct = out[4];
      const int added = gas.collision(v, r, rng, b, loss);
      if (added < 0)
        return -2;
      if (capture && out[4] != direct) {
        int i = int(r[0] / field.h), j = int(r[1] / field.h),
            k = int(r[2] / field.h);
        if (i < 0 || i >= field.nx || j < 0 || j >= field.ny || k < 0 ||
            k >= field.nz)
          return -3;
        auto flat = i + field.nx * (j + field.ny * k);
        lower.push_back(4u * flat + unsigned(b.lower));
        lower.push_back(copies);
        lower.push_back(fraction(r));
      }
      if (out[5] != before) {
        const int i = int(r[0] / field.h), k = int(r[2] / field.h);
        if (i < 0 || i >= field.nx || k < 0 || k >= field.nz)
          return -3;
        image[i + field.nx * k] += copies;
        if (capture) {
          const int j = int(r[1] / field.h);
          if (j < 0 || j >= field.ny)
            return -3;
          const auto flat = i + field.nx * (j + field.ny * k);
          light.push_back(10u * flat + unsigned(out[27]));
          light.push_back(copies);
          light.push_back(fraction(r));
        }
      }
      while (!b.stack.empty()) {
        Particle child = b.stack.back();
        b.stack.pop_back();
        loss -= norm2(child.vel);
        pending.push_back({child, false, t * ns, copies});
        pending.push_back({{r, {}}, true, t * ns, copies});
      }
      out[30] += loss * copies;
      wait = -std::log(rng.u()) / gas.global;
    }
    return -4;
  }

  // A particular tetrahedron has four linear basis functions. The
  // weighted centroid of ions in it preserves all four deposited charges.
  // No velocities are averaged: this operation is only for drift ions.
  // Future collisions within one packet are correlated. Check sensitivity
  // to both the packet limit and independent random streams.
  void merge() {
    std::unordered_map<std::uint64_t, std::size_t> slots;
    std::size_t used = 0;
    auto axis = [](int stride, int nx) {
      return stride == 1 ? 0 : stride == nx ? 1 : 2;
    };
    for (const auto &p : live) {
      if (p.ion && p.copies < max_cluster) {
        const Stencil s(field, p.p.pos);
        auto k = std::uint64_t(s.id[0]) * 9 +
                 3 * axis(s.id[1] - s.id[0], field.nx) +
                 axis(s.id[2] - s.id[1], field.nx);
        auto here = slots.emplace(k, used);
        if (!here.second) {
          auto &dest = live[here.first->second];
          int n = p.copies + dest.copies;
          if (n <= max_cluster) {
            const Stencil before(field, dest.p.pos);
            const Vec mean = (p.p.pos * double(p.copies) +
                              dest.p.pos * double(dest.copies)) *
                             (1. / n);
            const Stencil test(field, mean);
            bool same = true;
            for (int i = 0; i < 4; ++i)
              same &= test.id[i] == s.id[i] && before.id[i] == s.id[i];
            if (same) {
              for (int i = 0; i < 4; ++i) {
                const double error =
                    std::abs(test.w[i] * n - p.copies * s.w[i] -
                             dest.copies * before.w[i]);
                out[42] = std::max(out[42], error);
              }
              dest.copies = n;
              dest.p.pos = mean;
              ++out[45];
              out[46] = std::max(out[46], double(n));
              continue;
            }
          }
          here.first->second = used;
        }
      }
      live[used++] = p;
    }
    live.resize(used);
    threshold = std::max(minimum, used + used / 4 + 1);
  }

  int push(double dt, double vm, const double *phi, double *surface,
           double *volume, double *result, double *photons) {
    out = result;
    light.clear();
    lower.clear();
    out[47] = vm;
    field.potential = phi;
    b.record = out;
    image = photons;
    charge = volume;
    wall = surface;
    pending.swap(live);
    for (auto &p : pending)
      p.left = dt;
    copies = 1;
    for (auto point : starts)
      emit(point, dt);
    starts.clear();
    while (!pending.empty()) {
      auto task = pending.back();
      pending.pop_back();
      b.weight = copies = task.copies;
      if (task.ion)
        drift(task.p.pos, task.left);
      else {
        int err = electron(task.p, task.left);
        if (err)
          return err;
      }
      if (live.size() + pending.size() > 2000000)
        return -5;
    }
    out[43] = light.size() / 3;
    if (max_cluster > 1 && live.size() >= threshold)
      merge();
    out[44] = double(live.size());
    return 0;
  }
};
} // namespace

extern "C" Pulse *pulse_new(int nx, int ny, int nz, double h,
                            const double *knobs, const double *sigma,
                            const double *energies, const std::uint8_t *metal,
                            const std::uint8_t *patch, std::uint64_t seed,
                            int count, const Vec *starts) {
  if (!sigma || !energies || !knobs || !metal || !patch || !starts ||
      count < 1 || nx < 3 || ny < 3 || nz < 3 || !(h > 0.) || knobs[0] <= 0. ||
      knobs[1] <= 0. || knobs[1] > 5. || knobs[2] <= 0. || knobs[2] > 1. ||
      knobs[3] < 0. || knobs[3] > 1. || knobs[4] <= 0. || knobs[5] < 0.)
    return nullptr;
  try {
    return new Pulse({nx, ny, nz, h, h, (nz - 1) * h, 0., nullptr, metal},
                     {sigma, energies, dens_per_torr * knobs[0], int(knobs[6]),
                      int(knobs[7])},
                     patch, seed, knobs, count, starts);
  } catch (...) {
    return nullptr;
  }
}

extern "C" int pulse_step(Pulse *p, double dt, double vm, const double *phi,
                          double *wall, double *gas, double *out,
                          double *image) {
  if (!p || !phi || !wall || !gas || !out || !image || !(dt > 0.))
    return -6;
  try {
    return p->push(dt, vm, phi, wall, gas, out, image);
  } catch (...) {
    return -7;
  }
}
// Record first-generation return times for independent ancestors under
// the same fixed field. No wall re-emission or inter-family propagation.
extern "C" int pulse_scan(Pulse *p, double dt, double vm, const double *phi,
                          double *out, Pulse::Event *events, int capacity) {
  if (!p || !events || !out || !phi || dt <= 0 || p->gamma != 0. ||
      capacity <= 0 || !p->live.empty() || p->starts.empty())
    return -8;
  try {
    const int plane = p->field.nx * p->field.ny;
    std::vector<double> wall(plane * (1 + p->facing)), gas(plane * p->field.nz),
        image(p->field.nx * p->field.nz);
    std::vector<Vec> points;
    points.swap(p->starts);
    p->events = events;
    p->horizon = dt;
    p->remaining = capacity;
    for (const auto &r : points) {
      p->starts.push_back(r);
      const int err =
          p->push(dt, vm, phi, wall.data(), gas.data(), out, image.data());
      if (err)
        return err;
      if (p->remaining < 0)
        return -9;
      p->live.clear();
      p->primary++;
      out += 48;
    }
    return capacity - p->remaining;
  } catch (...) {
    return -10;
  }
}
// The event buffer remains valid only until the next step.
extern "C" const std::uint32_t *pulse_light(Pulse *state) {
  state->capture = true;
  return state->light.data();
}

extern "C" const std::uint32_t *pulse_lower(Pulse *state, int *count) {
  *count = int(state->lower.size() / 3);
  return state->lower.data();
}
extern "C" void pulse_free(Pulse *state) { delete state; }
