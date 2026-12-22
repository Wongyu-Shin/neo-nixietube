// Transport of re-emitted visible photons within a coated planar guide.
// Dimensions in mm. Emit at the lower face towards the clear interior.
// Plane crossings use an unfolded coordinate, so grazing rays need no
// sub-stepping. Absorption lengths and survival per surface are inputs.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>
namespace {
constexpr double pi = 3.141592653589793238;
double fresnel(double n, double c) {
  double k = 1 - n * n * (1 - c * c);
  if (k <= 0.)
    return 1.;
  double b = std::sqrt(k);
  double s = (n * c - b) / (n * c + b), p = (n * b - c) / (n * b + c);
  return .5 * (s * s + p * p);
}
double power(double x, long long hits) {
  if (hits == 0 || x == 1.)
    return 1.;
  if (x == 0.)
    return 0.;
  if (hits == 1)
    return x;
  return std::pow(x, double(hits));
}
double along(double v, double limit, double speed) {
  return speed > 0. ? (limit - v) / speed
                    : (speed < 0. ? -v / speed
                                  : std::numeric_limits<double>::infinity());
}
} // namespace
extern "C" int guide(int n, const double *rays, const double *data, int limit,
                     int mixed, int polished, double *output, double *demo) {
  // rays = x,y,cos zenith,azimuth uniform. x,y relative to left/lower corner.
  // output = window,bulk,broad_faces,perimeter,residual,mean path of extracted,
  //          number of side encounters for extraction,broad encounters,stem
  //          loss.
  const double W = data[0], H = data[1], h = data[2], index = data[3],
               absorption = data[4], edge = data[5], top = data[6],
               bottom = data[7], center = data[8], opening = data[9],
               height = data[10], stem = data[11], finish = data[12],
               jacket = data[13];
  if (!(W > 0 && H > 0 && h > 0 && index > 1 && absorption >= 0 && edge >= 0 &&
        edge <= 1 && top >= 0 && top <= 1 && bottom >= 0 && bottom <= 1 &&
        center >= opening * .5 && center <= W - opening * .5 && height > 0 &&
        height <= h && opening > 0 && limit > 0 && stem >= 0 && finish >= 0 &&
        finish <= 1 && jacket >= 0 && jacket <= 1 && !(polished && stem > 0.)))
    return 1;
  for (int i = 0; i < n; i++) {
    const double *a = rays + 4 * i;
    double x = a[0], y = a[1], mu = a[2], az = 2 * pi * a[3];
    if (!(x >= 0 && x <= W && y >= 0 && y <= H && mu >= 0 && mu <= 1))
      return 2;
    const double lateral = std::sqrt(1. - mu * mu);
    double dx = lateral * std::cos(az), dy = lateral * std::sin(az);
    double R = fresnel(index, mu);
    double *o = output + 9 * i;
    std::fill(o, o + 9, 0.);
    double weight = 1., length = 0.;
    long long count = 0;
    if (demo && i == 0) {
      demo[0] = x;
      demo[1] = y;
      demo[2] = 0.;
      demo[3] = 1.;
    }
    for (int j = 0; j < limit && weight > 1e-10; j++) {
      const double tx = along(x, W, dx), ty = along(y, H, dy);
      const bool atX = tx < ty;
      const double t = atX ? tx : ty;
      if (!std::isfinite(t) || mu * t / h > 1e10)
        return 3;
      if (t < 0)
        return 4;
      x = std::clamp(x + t * dx, 0., W);
      y = std::clamp(y + t * dy, 0., H);
      length += t;
      double z = mu * length / h;
      const long long hits = static_cast<long long>(z);
      long long b = hits / 2 - count / 2, up = hits - count - b;
      const double survive = power(R * top, up) * power(R * bottom, b);
      count = hits;
      // Assign bulk loss before coating loss within each segment. The
      // useful product is exact; split loss attribution is conventional.
      const double pass = absorption > 0. ? std::exp(-t / absorption) : 1.;
      o[1] += weight * (1. - pass);
      weight *= pass;
      o[2] += weight * (1. - survive);
      weight *= survive;
      if (demo && i == 0) {
        demo[4 * j + 4] = x;
        demo[4 * j + 5] = y;
        demo[4 * j + 6] = ((hits & 1) ? (1 - (z - hits)) : (z - hits)) * h;
        demo[4 * j + 7] = weight;
      }
      const bool port = !atX && dy < 0. &&
                        std::abs(x - center) <= .5 * opening &&
                        std::abs((z - hits) - .5) * h <= .5 * height;
      if (port) {
        double fraction = polished ? 1. - fresnel(index, std::abs(dy)) : 1.;
        double lost = weight * fraction;
        double reach = 0.;
        if (stem > 0.) {
          // Perfectly joined rectangular extension, same refractive index.
          // No re-entry. A nonreflecting diffuse terminal absorbs the ray.
          double X = x - center + opening * .5;
          double Z =
              ((hits & 1) ? 1. - (z - hits) : z - hits) * h - .5 * (h - height);
          reach = stem / std::abs(dy);
          double dz = (hits & 1) ? -mu : mu;
          if (reach > 1e10)
            return 6;
          auto reflections = [](double v, double d, double span) {
            return (long long)std::abs(std::floor((v + d) / span));
          };
          long long xhits = reflections(X, reach * dx, opening);
          long long zhits = reflections(Z, reach * dz, height);
          double tx = std::max(jacket, fresnel(index, std::abs(dx)) * finish);
          double tz = std::max(jacket, fresnel(index, mu) * finish);
          double eta = power(tx, xhits) * power(tz, zhits) *
                       (absorption > 0. ? std::exp(-reach / absorption) : 1.);
          o[8] += lost * (1. - eta);
          lost *= eta;
        }
        o[0] += lost;
        o[5] += lost * (length + reach);
        o[6] += lost * (j + 1);
        o[7] += lost * count;
        weight *= 1. - fraction;
      } else {
        o[3] += weight * (1. - edge);
        weight *= edge;
      }
      if (atX) {
        x = dx > 0. ? W : 0.;
        dx = -dx;
      } else {
        y = dy > 0. ? H : 0.;
        dy = -dy;
      }
      if (mixed && weight > 1.e-10) {
        // An optional rough side randomises the horizontal azimuth only.
        // Reversible 2-D Lambert distribution. The polar angle is untouched.
        std::uint64_t v = std::uint64_t(i + 1) * 0x9E3779B97F4A7C15ULL +
                          std::uint64_t(j + 1) * 0xD2B74407B1CE6E93ULL;
        v = (v ^ (v >> 30)) * 0xBF58476D1CE4E5B9ULL;
        v = (v ^ (v >> 27)) * 0x94D049BB133111EBULL;
        v ^= v >> 31;
        double sine = 2 * ((double(v >> 12) + .5) / 4503599627370496.) - 1.;
        double cosine = std::sqrt(1. - sine * sine);
        if (atX) {
          dx = (x == 0. ? 1. : -1.) * lateral * cosine;
          dy = lateral * sine;
        } else {
          dy = (y == 0. ? 1. : -1.) * lateral * cosine;
          dx = lateral * sine;
        }
      }
    }
    o[4] = weight;
    if (std::abs(o[0] + o[1] + o[2] + o[3] + o[4] + o[8] - 1.) > 1.e-8)
      return 5;
  }
  return 0;
}
extern "C" double interface_loss(double n, double c) { return fresnel(n, c); }
