// Same gravity, capillarity and drive as the open cup. Add compliant,
// individually pinned patches on the inside cylindrical boundary.
#include "rimstick.cpp"

namespace {
int multipliers(int n, int m, Data K, Data rhs, double bound, double tip_limit,
                double theta, Data before, D &f) {
  const int cols = n + m;
  const double tol =
      std::min(bound, tip_limit > 0 ? tip_limit : bound) * 5.e-12;
  for (int it = 0; it < 500; ++it) {
    double change = 0.;
    for (int i = 0; i < cols; ++i) {
      Data row = K + i * cols;
      const double dx = (rhs[i] - dot(row, f.data(), cols)) / row[i];
      const double half = i < n ? bound : theta * tip_limit;
      const double ref = i < n ? 0. : (1. - theta) * before[i - n];
      const double y = std::clamp(f[i] + dx, ref - half, ref + half);
      change = std::max(change, std::abs(y - f[i]));
      f[i] = y;
    }
    if (change < tol)
      return it + 1;
  }
  return -1;
}
} // namespace
extern "C" int patch_step(int n, int l, int r, int t, int steps, int nonlinear,
                          int m, double dt, double limit, double theta,
                          double tip_limit, Data C, Data K, Data inv, Data tr,
                          Data dual, Data contact, Data damping, Data slope,
                          Data arc, Data angle, Data sine, Data base, Data wt,
                          Data force, double *history, double *reaction,
                          double *stats) {
  const int size = n * l;
  const Surface surface{n, l, r, t, slope, arc, angle, sine, base, wt};
  D x(size), v(size), mid(size), candidate(size), rhs(size), correction(size),
      freev(size);
  const int cols = n + m;
  D drive(cols), lambda(cols), prior(m), prev(m), diff(m);
  double previous = 0.;
  for (int step = 0; step < steps; ++step) {
    Data f = force + step * size;
    for (int i = 0; i < m; ++i)
      prior[i] = dot(C + i * m, prev.data(), m) / (theta * dt);

    for (int i = 0; i < size; ++i)
      rhs[i] = 2. / dt * v[i] + f[i] - K[i] * x[i];
    int it, iterations = 0;
    double cap = 0.;
    for (it = 0; it < 55; ++it) {
      if (nonlinear)
        surface.residual(x.data(), mid.data(), dt, correction, cap);
      for (int i = 0; i < size; ++i)
        candidate[i] = rhs[i] - correction[i];
      for (int i = 0; i < size; ++i)
        freev[i] = dot(inv + i * l, candidate.data() + i / l * l, l);
      for (int i = 0; i < cols; ++i)
        drive[i] = dot(tr + i * size, freev.data(), size);
      for (int i = 0; i < m; ++i)
        drive[n + i] += prior[i];
      int count = multipliers(n, m, contact, drive.data(), limit, tip_limit,
                              theta, prev.data(), lambda);
      if (count < 0)
        return -(step + 1);
      iterations = std::max(iterations, count);
      double d = 0.;
      for (int i = 0; i < size; ++i) {
        double z = freev[i] - dot(dual + i * cols, lambda.data(), cols);
        d = std::max(d, std::abs(z - mid[i]));
        mid[i] = z;
      }
      if (!nonlinear || d < 1.e-12)
        break;
    }
    if (it == 55)
      return step + 1;
    double W = dt * dot(f, mid.data(), size), heat = 0., friction = 0.,
           res = 0.;
    double energy = cap;
    for (int i = 0; i < size; ++i) {
      x[i] += dt * mid[i];
      v[i] = 2. * mid[i] - v[i];
      heat += dt * mid[i] * dot(damping + i * l, mid.data() + i / l * l, l);
      energy += .5 * (v[i] * v[i] + K[i] * x[i] * x[i]);
      history[step * size + i] = x[i];
    }
    for (int i = 0; i < n; ++i) {
      double slip = dt * dot(tr + i * size, mid.data(), size);
      reaction[step * cols + i] = lambda[i];
      friction += lambda[i] * slip;
      res += limit * std::abs(slip) - lambda[i] * slip;
    }
    double *post = reaction + step * cols + n;
    for (int i = 0; i < m; ++i) {
      diff[i] = (lambda[n + i] - prev[i]) / theta;
      post[i] = prev[i] + diff[i];
    }
    // Elastic energy changes even during sticking. Keep the small
    // quadrature defect at an onset of slip separate from dissipation.
    double extra = 0., elastic = 0., pin = 0.;
    for (int i = 0; i < m; ++i) {
      const double a = dot(C + i * m, post, m);
      const double b = dot(C + i * m, diff.data(), m);
      const double dz = dt * dot(tr + (n + i) * size, mid.data(), size) - b;
      elastic += .5 * post[i] * a;
      pin += tip_limit * std::abs(dz);
      extra += lambda[n + i] * dz - tip_limit * std::abs(dz) +
               (theta - .5) * diff[i] * b;
      prev[i] = post[i];
    }
    energy += elastic;
    friction += pin;
    double *p = stats + 11 * step;
    p[8] = elastic;
    p[9] = pin;
    p[10] = extra;
    p[0] = energy;
    p[1] = W;
    p[2] = heat;
    p[3] = friction;
    p[4] = energy - previous - W + heat + friction + extra;
    p[5] = res;
    p[6] = iterations;
    p[7] = it + 1;
    if (!std::isfinite(energy))
      return step + 1;
    previous = energy;
  }
  return 0;
}
