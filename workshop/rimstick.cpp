// Midpoint integration for multiple azimuthal modes. The graph area uses a
// secant in two horizontal directions. The contact law is imposed separately
// at the DCT nodes, with one bounded reaction per equal sector of the rim.
#include <algorithm>
#include <cmath>
#include <vector>

namespace {
using D = std::vector<double>;
using Data = const double*;

double dot(Data a, Data b, int n) {
    double v=0.;
    for(int i=0; i<n; ++i) v += a[i]*b[i];
    return v;
}

struct Surface {
    int n, l, r, t;  // angular orders, modal count per order, radial cells, angle samples
    Data slope, arc, angle, sine, base, weight;

    // Expand gradients at radial midpoints and angular quadrature points.
    void expand(Data x, D& rad, D& tan) const {
        D u(r*n), v(r*n);
        for(int j=0;j<r;++j) for(int m=0;m<n;++m){
            int k=n*j+m;
            u[k]=dot(slope+k*l,x+m*l,l);
            v[k]=dot(arc+k*l,x+m*l,l);
        }
        for(int j=0;j<r;++j) for(int h=0;h<t;++h){
            rad[t*j+h]=dot(angle+h*n,u.data()+j*n,n);
            tan[t*j+h]=dot(sine+h*n,v.data()+j*n,n);
        }
    }

    void residual(Data x, Data vm, double dt, D& out, double& energy) const {
        D a(r*t), b(r*t), c(r*t), d(r*t), y(n*l);
        for(int i=0;i<n*l;++i) y[i]=x[i]+vm[i]*dt;
        expand(x,a,b);
        expand(y.data(),c,d);
        energy=0.;
        for(int j=0;j<r;++j) {
            const double s=base[j], g=std::sqrt(1+s*s), k=1./g, k3=k*k*k;
            for(int h=0;h<t;++h){
                int i=t*j+h;
                double x0=a[i]+s, x1=c[i]+s, ap=std::sqrt(1+x1*x1+d[i]*d[i]);
                double w=1./(ap+std::sqrt(1+x0*x0+b[i]*b[i]));
                // Correction relative to the linearized surface stiffness.
                energy+=weight[j]*(ap-g-s*k*c[i]-.5*(k3*c[i]*c[i]+k*d[i]*d[i]));
                a[i]=weight[j]*((x0+x1)*w-s*k-.5*k3*(a[i]+c[i]));
                b[i]=weight[j]*(b[i]+d[i])*(w-.5*k);
            }
        }
        std::fill(out.begin(),out.end(),0.);
        D u(n*r), v(n*r);
        for(int j=0;j<r;++j) for(int h=0;h<t;++h)
            for(int m=0;m<n;++m){
                u[j*n+m]+=angle[h*n+m]*a[j*t+h];
                v[j*n+m]+=sine[h*n+m]*b[j*t+h];
            }
        for(int j=0;j<r;++j) for(int m=0;m<n;++m) {
            int k=j*n+m;
            for(int i=0;i<l;++i) out[m*l+i]+=slope[k*l+i]*u[k]+arc[k*l+i]*v[k];
        }
    }
};

// Solve the strictly convex dual contact problem. K=E L^-1 E^T is SPD,
// and each row of E is the displacement of the corresponding arc.
int contacts(int n, Data K, Data drive, double bound,D& multiplier) {
    for(int it=0;it<300;++it) {
        double d=0.;
        for(int i=0;i<n;++i){
            double fix=drive[i]-dot(K+i*n,multiplier.data(),n);
            double z=std::clamp(multiplier[i]+fix/K[i*n+i],-bound,bound);
            d=std::max(d,std::abs(z-multiplier[i]));
            multiplier[i]=z;
        }
        if(d<bound*2.e-12) return it+1;
    }
    return -1;
}
}

extern "C" int rock_step(int n,int l,int r,int t,int steps,int nonlinear,
    double dt,double limit,
    Data K, Data inv, Data tr, Data dual, Data contact, Data damping,
    Data slope, Data arc, Data angle, Data sine, Data base, Data wt, Data force,
    double* history, double* reaction,double* stats) {
    const int size=n*l;
    const Surface surface{n,l,r,t,slope,arc,angle,sine,base,wt};
    D x(size),v(size),mid(size),candidate(size),rhs(size),correction(size),freev(size);
    D drive(n),lambda(n);
    double previous=0.;
    for(int step=0;step<steps;++step){
        Data f=force+step*size;
        for(int i=0;i<size;++i) rhs[i]=2./dt*v[i]+f[i]-K[i]*x[i];
        int it, iterations=0;
        double cap=0.;
        for(it=0;it<55;++it){
            if(nonlinear) surface.residual(x.data(),mid.data(),dt,correction,cap);
            for(int i=0;i<size;++i) candidate[i]=rhs[i]-correction[i];
            for(int i=0;i<size;++i) freev[i]=dot(inv+i*l,candidate.data()+i/l*l,l);
            for(int i=0;i<n;++i) drive[i]=dot(tr+i*size,freev.data(),size);
            int count=contacts(n,contact,drive.data(),limit,lambda);
            if(count<0) return -(step+1);
            iterations=std::max(iterations,count);
            double d=0.;
            for(int i=0;i<size;++i){
                double z=freev[i]-dot(dual+i*n,lambda.data(),n);
                d=std::max(d,std::abs(z-mid[i]));
                mid[i]=z;
            }
            if(!nonlinear || d<1.e-12) break;
        }
        if(it==55) return step+1;
        double W=dt*dot(f,mid.data(),size), heat=0.,friction=0.,res=0.;
        double energy=cap;
        for(int i=0;i<size;++i) {
            x[i]+=dt*mid[i];
            v[i]=2.*mid[i]-v[i];
            heat+=dt*mid[i]*dot(damping+i*l,mid.data()+i/l*l,l);
            energy+=.5*(v[i]*v[i]+K[i]*x[i]*x[i]);
            history[step*size+i]=x[i];
        }
        for(int i=0;i<n;++i){
            double slip=dt*dot(tr+i*size,mid.data(),size);
            reaction[step*n+i]=lambda[i];
            friction+=lambda[i]*slip;
            res+=limit*std::abs(slip)-lambda[i]*slip;
        }
        double* p=stats+8*step;
        p[0]=energy;
        p[1]=W;
        p[2]=heat;
        p[3]=friction;
        p[4]=energy-previous-W+heat+friction;
        p[5]=res;
        p[6]=iterations;
        p[7]=it+1;
        if(!std::isfinite(energy)) return step+1;
        previous=energy;
    }
    return 0;
}
