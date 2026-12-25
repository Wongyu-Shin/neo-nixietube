// Axisymmetric MAC, with azimuthal angular momentum r*v in pressure cells.
// Coordinates in m; no fluid, pressure or vacuum hardware is controlled.
#include <algorithm>
#include <array>
#include <cmath>

namespace {
// Monotonized-central reconstruction. A stencil crossing a solid face is
// reduced to first order. Both cells see the very same transported value.
inline double transported(const double *x, const int *wet, int a, int s, double F,
                          double limiting) {
    const int l = F < 0 ? a + s : a;
    const int step = F < 0 ? -s : s;
    const double c = x[l];
    const double b = x[l + step];
    double value = c;
    if (wet[l - step]) {
        const double m = c - x[l - step], p = b - c;
        if (m * p > 0) {
            const double d = std::min(std::min(std::abs(m), std::abs(p)), 0.25 * std::abs(m + p));
            value += std::copysign(d, m);
        }
    }
    return F * (value + (1.0 - limiting) * (0.5 * (b + c) - value));
}

// Smooth stationary wall. Tabulation avoids a nonlinear solve inside the stencil.
// u+=U/u_tau, y+=y*u_tau/nu, Re=u+*y+, tau/tau_laminar=Re/u+^2.
inline double factor(double U, double h, double nu) {
    if (nu <= 0 || U == 0.) return 1.;
    static const auto table = []() {
        std::array<double, 12001> values{};
        values[0]=1.;
        for(size_t i=1;i<values.size();++i) {
            const double Re=i*.5;
            double lo=0,hi=std::sqrt(Re);
            for(int j=0;j<36;++j){
                double x=.5*(lo+hi), t=.41*x;
                double y=x+(std::expm1(t)-t-t*t*(.5+t/6.))/9.8;
                if(x*y>Re) hi=x;
                else lo=x;
            }
            values[i]=Re/(hi*hi);
        }
        return values;
    }();
    double index=std::min(11999.,std::abs(U)*h/nu);
    int i=static_cast<int>(index);
    return table[i]+(index-i)*(table[i+1]-table[i]);
}

inline double cube(double x) { return x * x * x; }

inline double advect(const double *x, const int *wet, int k, int S, double east,
                     double west, double up, double down, double r, double dx, double dz,
                     double limiter) {
    return -((transported(x, wet, k, 1, east, limiter) -
              transported(x, wet, k - 1, 1, west, limiter)) / dx +
             (transported(x, wet, k, S, up, limiter) -
              transported(x, wet, k - S, S, down, limiter)) / dz) / r;
}
}

// Flag arrays use the same padding as velocity components. Cell k=(j,i)
// owns its left u and lower w face. Two ghost rows and columns in each direction.
// rhs has the external acceleration, in u, w, angular momentum units respectively.
extern "C" double axis_rhs(int N, int S, int count, const int *cell, const int *wet,
                            const double *r, double dx, double dz, double nu,
                            int lid, int wall, double limit, const double *state, const double *rhs,
                            double *acc, double *poisson) {
    const int *hu = wet, *hw = wet + N, *hq = wet + 2 * N;
    const double *u = state, *w = state + N, *q = state + 2 * N;
    double *du = acc, *dw = acc + N, *dq = acc + 2 * N;
    const double ix = nu / (dx * dx), iz = nu / (dz * dz);
    const double top = lid ? 2.0 : 0.0;  // no slip lid vs shear-free cap
    double cfl = 0;
    for (int l = 0; l < count; ++l) {
        int k = cell[l];
        const double rr = r[k], b = rr - .5 * dx, a = rr + .5 * dx;
        const double omega = q[k] / (rr * rr);
        const double west = b * u[k], east = a * u[k + 1];
        const double lower = rr * w[k], upper = rr * w[k + S];
        double plus = hq[k + 1] ? q[k + 1] / (r[k + 1] * r[k + 1]) - omega : -2 * omega;
        double minus = hq[k - 1] ? q[k - 1] / (r[k - 1] * r[k - 1]) - omega : -2 * omega;
        double above = hq[k + S] ? q[k + S] - q[k] : -top * q[k];
        double below = hq[k - S] ? q[k - S] - q[k] : -2 * q[k];
        if(wall) {
            if(!hq[k+1]) plus*=factor(rr*omega,dx,nu);
            if(!hq[k-1] && b>0) minus*=factor(rr*omega,dx,nu);
            if(!hq[k+S] && lid) above*=factor(rr*omega,dz,nu);
            if(!hq[k-S]) below*=factor(rr*omega,dz,nu);
        }
        dq[k] = rhs[k + 2 * N] +
                advect(q, hq, k, S, east, west, upper, lower, rr, dx, dz, limit) +
                ix / rr * (cube(a) * plus + cube(b) * minus) + iz * (above + below);
        // u control volume lies between neighboring pressure nodes.
        if (hu[k]) {
            double v = u[k];
            double D = (rr * (u[k + 1] - v) + r[k - 1] * (u[k - 1] - v)) / b;
            double U = hu[k + S] ? u[k + S] - v : -top * v;
            double L = hu[k - S] ? u[k - S] - v : -2 * v;
            if(wall) {
                if(!hu[k+S] && lid) U*=factor(v,dz,nu);
                if(!hu[k-S]) L*=factor(v,dz,nu);
            }
            double A = .5 * (upper + r[k - 1] * w[k + S - 1]);
            double B = .5 * (lower + r[k - 1] * w[k - 1]);
            double C = .5 * (east + west);
            double E = .5 * (west + (b - dx) * u[k - 1]);
            // This pair product exchanges energy exactly with the centred
            // angular momentum flux. A rigid swirl has dp/dr = rho*r*Omega^2.
            double rad = b * omega * q[k - 1] / (r[k - 1] * r[k - 1]);
            du[k] = rhs[k] + rad +
                    advect(u, hu, k, S, C, E, A, B, b, dx, dz, limit) +
                    ix * D + iz * (U + L) - nu * v / (b * b);
        }
        if (hw[k]) {
            double v = w[k];
            double E = hw[k + 1] ? w[k + 1] - v : -2 * v;
            double W = hw[k - 1] ? w[k - 1] - v : -2 * v;
            if(wall) {
                if(!hw[k+1]) E*=factor(v,dx,nu);
                if(!hw[k-1] && b>0) W*=factor(v,dx,nu);
            }
            double A = .5 * (upper + lower);
            double B = .5 * (lower + rr * w[k - S]);
            double C = .5 * (east + a * u[k - S + 1]);
            double D = .5 * (west + b * u[k - S]);
            dw[k] = rhs[k + N] +
                    advect(w, hw, k, S, C, D, A, B, rr, dx, dz, limit) +
                    ix / rr * (a * E + b * W) + iz * (w[k + S] + w[k - S] - 2 * v);
        }
        cfl = std::max(cfl, std::abs(u[k]) / dx + std::abs(w[k]) / dz + 1.5 * std::abs(omega));
    }
    for (int l = 0; l < count; ++l) {
        int k = cell[l];
        poisson[l] = ((r[k] - dx * .5) * du[k] - (r[k] + dx * .5) * du[k + 1]) / dx +
                     r[k] * (dw[k] - dw[k + S]) / dz;
    }
    return cfl;
}
