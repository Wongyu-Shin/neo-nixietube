// Analytic limits use synthetic cross sections. No downloaded data needed.
#include "bubble.cpp"
#include <cassert>
#include <vector>
extern "C" int sample(int, std::uint64_t, int, double, double, double,
                      const double *, const double *, int, int, int, double,
                      double, double, const double *, int, double *);
int main() {
  using namespace neon;
  const auto close = [](double x, double y) {
    return std::abs(x - y) < 1.e-10;
  };
  const auto air = boundary(Vec{0, 0, -1}, Vec{0, 0, 1}, 1., 1.5);
  assert(close(air.s, .04) && close(air.p, .04) && close(air.outgoing[2], -1.));
  const auto tir = boundary(Vec{.8, 0, -.6}, Vec{0, 0, 1}, 1.5, 1.);
  assert(tir.s == 1 && tir.p == 1);
  assert(close(exit_time(1, 0, -4), .5));
  assert(close(exit_time(1, -2, 0), .5));
  assert(std::isinf(exit_time(1, 2, 0)));
  // Each tetrahedron must reconstruct the same affine field.
  double u[]{0, 2, 3, 5, 5, 7, 8, 10};
  const Field field{2, 2, 2, 1., 1., 1., 1., u};
  Random rng{98};
  for (int i = 0; i < 512; i++) {
    Vec r{rng.u(), rng.u(), rng.u()};
    Region here;
    assert(field.cell(r, Vec{.2, .1, -.1}, here));
    assert(close(here.phi, 2 * r[0] + 3 * r[1] + 5 * r[2]));
    assert(close(here.force[0], 2) && close(here.force[1], 3) &&
           close(here.force[2], 5));
    assert(here.exit > 0);
    Vec v{1, 3, 2};
    scatter(v, .7, rng);
    assert(norm2(v) <= 14.0000000001 &&
           norm2(v) >= 14 * std::pow((1 - mass_ratio) / (1 + mass_ratio), 2));
  }
  // W=24 eV with zero cross sections; z(t)=gap-V*t²/(4*gap).
  std::vector<double> sigma(15 * 32001, 0.);
  constexpr int n = 25000;
  std::vector<double> out(14 * n);
  auto run = [&]() {
    return sample(n, 194, 2, 40, 0., 9., sigma.data(), nullptr, 2, 2, 2, 1.,
                  1.5, 24., nullptr, 0, out.data());
  };
  assert(run() == 0);
  assert(out[6] == 0 && close(out[2], 0.) && close(out[3], 24.) &&
         close(out[4], 3. / std::sqrt(24.)));
  // Thresholded fictitious inelastic process with a calculable survival
  // fraction.
  for (int j = 12000; j < 32001; j++)
    sigma[15 * j + 2] = .06;
  assert(run() == 0);
  int count = 0;
  for (int j = 0; j < n; j++) {
    auto o = out.data() + 14 * j;
    assert(o[6] == 0 || o[6] == 5);
    if (o[6] == 5) {
      assert(o[3] >= 12. && o[3] < 24.);
      count++;
    }
  }
  const double density = 40 * 133.32236842105263 / (1.380649 * 293.15);
  const double expected = n * (1 - std::exp(-density * .06 * .75));
  assert(std::abs(count - expected) < .02 * n);
}
