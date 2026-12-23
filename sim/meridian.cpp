// Monte Carlo electron families in a surface-fitted meridional mesh.
// Extrude each triangle in a regular polygonal sector. The radial coordinate
// in the current sector is the distance along its bisector. Its value agrees
// on the common planes of adjacent sectors. Displacements are in mm.
#include "collisions.hpp"

namespace {
using namespace neon;
struct Point {
  double x, z;
  Point operator+(Point b) const { return {x + b.x, z + b.z}; }
  Point operator*(double w) const { return {x * w, z * w}; }
  double dot(Point b) const { return x * b.x + z * b.z; }
};
struct Line {
  Point n;
  double c;
  double at(Point a) const { return n.dot(a) + c; }
};
struct Element {
  Line side[3];    // affine barycentric coordinates, positive inside
  Line value;      // potential, max over gas is zero
  Point slopes[3]; // recovered gradient at the three nodes
};
struct Boundary {
  const Element *cell;
  const int *next; // triangle id, or -1 base, -2 drop, -3 side, -4 lid
  double alpha, cosine, sine;
  double height, radius;
  const double *cuts; // edges of the glass launch and return intervals
  double ds;
  int groups;
  bool from_metal;

  int locate(int id, Point r, Line &crossed) const {
    for (int j = 0; j < 80; ++j) {
      double low = -1.e-10;
      int face = -1;
      for (int k = 0; k < 3; ++k) {
        const double d = cell[id].side[k].at(r);
        if (d < low) {
          low = d;
          face = k;
        }
      }
      if (face < 0)
        return id;
      crossed = cell[id].side[face];
      id = next[3 * id + face];
      if (id < 0)
        return id;
    }
    return -5;
  }
  Point direction(int id, Point r) const {
    const Element &e = cell[id];
    Point g{};
    for (int i = 0; i < 3; ++i)
      g = g + e.slopes[i] * e.side[i].at(r);
    const double p = g.dot(g);
    return p < 1.e-24 ? Point{} : g * (-1. / std::sqrt(p));
  }
  int bin(int id, Point a, Point b, Line line) const {
    if (id == -5)
      return -2;
    if (id != (from_metal ? -2 : -1))
      return -1;
    const double d = line.at(a), h = d - line.at(b);
    const double u = h > 0 ? std::clamp(d / h, 0., 1.) : 1.;
    Point r = a * (1 - u) + b * u;
    if (from_metal) {
      double x = .5 * (1. + (r.z - height) / radius);
      return std::clamp(int(x * groups), 0, groups - 1);
    }
    if (r.x < cuts[0] || r.x > cuts[groups])
      return -1;
    return int(std::upper_bound(cuts + 1, cuts + groups, r.x) - (cuts + 1));
  }
  // Axisymmetric positive-ion drift from the collision site. No diffusion.
  // Stop at the first solid reached and keep off-patch and unresolved
  // returns separate. Electron orbits use the unsmoothed affine field.
  int drift(int id, Vec pos, double step, int budget) const {
    Point r{pos[0], pos[2]};
    Line edge{};
    for (int k = 0; k < budget; ++k) {
      const Point d = direction(id, r);
      if (d.dot(d) < .5)
        return -2;
      Point mid = r + d * (.5 * step);
      mid.x = std::abs(mid.x);
      int j = locate(id, mid, edge);
      if (j < 0)
        return bin(j, r, mid, edge);
      Point q = r + direction(j, mid) * step;
      q.x = std::abs(q.x);
      j = locate(id, q, edge);
      if (j < 0)
        return bin(j, r, q, edge);
      id = j;
      r = q;
    }
    return -2;
  }
  int ion(int id, Vec pos) const {
    // An ion may pass extremely close to a field null. Retry its entire
    // path at smaller steps. A recovered path must still hit a real face.
    int k = drift(id, pos, ds, 5000);
    for (double factor : {.25, .0625, .015625}) {
      if (k != -2)
        break;
      double dt = ds * factor;
      k = drift(id, pos, dt, int(std::ceil(100. / dt)));
    }
    return k;
  }
  void rotate(Vec &v, int sign) const {
    const double x = cosine * v[0] + sign * sine * v[1];
    v[1] = cosine * v[1] - sign * sine * v[0];
    v[0] = x;
  }
};

// Per-primary result: 0 metal, 1 bottom, 2 other collection, 3 positive
// charge units made, 4..7 as in collisions.hpp, 8 timeout, 9 failure,
// 10 residual energy, 11 longest leg, 12 unable to excite, 13..25 channels,
// 26 max available energy at timeout, 27 last 3p state, 28 lost ion units,
// 29 unresolved ion units, 30..31 photon precursor height/radius sums.
int path(const Boundary &b, const Gas &gas, Particle e, int id, Random &rng,
         Buffer &family, std::vector<int> &birth, double stop) {
  Vec r = e.pos, v = e.vel;
  double *log = family.record;
  double left = -std::log(rng.u()) / gas.global;
  double time = 0., loss = 0.;
  const double E = norm2(v) - b.cell[id].value.at({r[0], r[2]});
  for (int step = 0; step < 10000000; ++step) {
    const auto &el = b.cell[id];
    const Point x{r[0], r[2]}, w{v[0], v[2]}, g = el.value.n;
    log[10] = std::max(log[10], std::abs(norm2(v) + loss - E - el.value.at(x)));
    if (E - loss < gas.energies[0] - 1.e-7)
      return 12;
    double dt = left;
    int face = -1;
    auto try_face = [&](int k, double c, double p, double a) {
      const double t = exit_time(c, p, a * .25);
      if (t < dt) {
        face = k;
        dt = t;
      }
    };
    for (int k = 0; k < 3; ++k) {
      const auto &s = el.side[k];
      // The meridional axis is not a physical wall. It is covered by the
      // two sector planes except for orbits exactly coincident with it.
      if (b.next[id * 3 + k] != -6)
        try_face(k, s.at(x), s.n.dot(w), s.n.dot(g));
    }
    for (int i : {-1, 1})
      try_face(i < 0 ? 3 : 4, b.alpha * r[0] - i * r[1],
               b.alpha * v[0] - i * v[1], b.alpha * g.x);
    if (!(dt >= 0) || !std::isfinite(dt))
      return 9;
    const Vec force{g.x, 0., g.z};
    r = r + (v + force * (.25 * dt)) * dt;
    v = v + force * (.5 * dt);
    time += dt;
    log[11] = std::max(log[11], time);
    if (time > stop) {
      log[26] = std::max(log[26], E - loss);
      return 8;
    }
    if (face != -1) {
      left -= dt;
      if (face >= 3) {
        const int turn = face == 3 ? -1 : 1;
        b.rotate(r, turn);
        b.rotate(v, turn);
      } else {
        id = b.next[3 * id + face];
        if (id < 0)
          return id == -1 ? 1 : (id == -2 ? 0 : 2);
      }
      continue;
    }
    double before = log[5];
    int n = gas.collision(v, r, rng, family, loss);
    if (n < 0 || log[3] > 50000)
      return 9;
    if (log[5] > before) {
      family.image(family.light, Vec{r[0] * 40., 0., r[2] * 40.}, 1.);
      log[30] += r[2];
      log[31] += r[0];
    }
    if (n) {
      family.image(family.ion, Vec{r[0] * 40., 0., r[2] * 40.}, n);
      for (int i = 0; i < n; ++i)
        birth.push_back(id);
      int k = b.ion(id, r);
      if (k >= 0)
        family.returns[k] += n;
      else
        log[k == -2 ? 29 : 28] += n;
    }
    left = -std::log(rng.u()) / gas.global;
  }
  return 8;
}
} // namespace

extern "C" int neon_meridian(int count, std::uint64_t seed, int mode, int share,
                             double pressure, double kt, double stop,
                             const double *sigma, const double *loss,
                             const Element *cells, const int *adj, int slices,
                             double height, double radius, const double *cuts,
                             double drift, int sign, int groups,
                             const double *starts, double *output,
                             double *returns, double *image, int nr, int nz) {
  static_assert(sizeof(Element) == 18 * sizeof(double));
  if (!cuts || !sigma || !loss || !cells || !adj || !starts || !output ||
      !returns || count <= 0 || pressure <= 0 || mode < 0 || mode > 1 ||
      share < 0 || share > 2 || !(kt > 0 && kt <= 5) || slices < 8 ||
      groups <= 0)
    return -1;
  const double angle = 2 * pi / slices;
  Boundary field{cells,
                 adj,
                 std::tan(.5 * angle),
                 std::cos(angle),
                 std::sin(angle),
                 height,
                 radius,
                 cuts,
                 drift,
                 groups,
                 sign < 0};
  Gas gas{sigma, loss, dens_per_torr * pressure, mode, share};
  gas.bound();
  Random rng{seed};
  Buffer family{{}, nullptr, nullptr, image,  image ? image + nr * nz : nullptr,
                nr, nz,      0,       nullptr};
  std::vector<int> birth;
  for (int k = 0; k < count; ++k) {
    family.record = output + 32 * k;
    family.returns = returns + groups * k;
    const double *p = starts + k * 5;
    const Vec r{p[0], p[0] * field.alpha * (2 * rng.u() - 1), p[1]};
    Vec v = launch(rng, kt, true);
    const Vec vel{p[3] * v[0] + p[2] * v[2], v[1], -p[2] * v[0] + p[3] * v[2]};
    family.stack.push_back({r, vel});
    birth.push_back(int(p[4]));
    while (!family.stack.empty()) {
      Particle e = family.stack.back();
      family.stack.pop_back();
      int id = birth.back();
      birth.pop_back();
      int fate = path(field, gas, e, id, rng, family, birth, stop);
      ++family.record[fate];
      if (family.record[3] > 50000 || family.stack.size() != birth.size())
        return -2;
    }
  }
  return 0;
}
