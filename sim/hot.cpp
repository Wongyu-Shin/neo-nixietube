// The steady read slot of the hot-wire panel. Follow all electrons down
// to an electrode, exit or timeout. Deposit time, before multiplying by
// injected current in wire_charge.py. Lengths in mm, ion time in ns.
#include "collisions.hpp"

namespace {
using namespace neon;
const double ns = 1.e6 / std::sqrt(2 * 1.602176634e-19 / 9.1093837139e-31);
constexpr double standard = 101325. / (1.380649e-23 * 273.15);

struct Slab {
  Field field;
  int base; // -0.2 .. 0 mm, only the metal inside this layer is absorbing
  double *residence, *positive;
  double density, mobility, diffusion, age, resolution;
  int repeats;
  Random drift;
  double *scores;
  int capacity, used=0, primary=0;

  // Test the part of the tab in a tetrahedron. Avoid artificial thickening
  // of the slab in z by limiting the contour to the actual metal layer.
  double contact(const Region &cell, const Basis &basis, Vec v) const {
    if (basis.node[0] / (field.nx * field.ny) != base)
      return inf;
    if (cell.occupation >= .5)
      return 0.;
    const auto &g = cell.occupancy_gradient;
    auto dot = [&g](Vec v) {
      return g[0]*v[0]+g[1]*v[1]+g[2]*v[2];
    };
    return exit_time(.5 - cell.occupation, -dot(v), -.25*dot(cell.force));
  }

  // Positive-ion drift closure as in pulse.cpp. Sample the same linear
  // potential as electrons. Diffusion breaks ties on tetrahedron faces.
  double ion(Vec r, double delay, double weight, double *log) {
    const double end = std::max(0., age - delay);
    double elapsed = 0.;
    Vec direction{0.,0.,1.};
    for (int j=0;j<60000 && elapsed < end-1.e-10; ++j) {
      Region cell;
      Basis shape;
      if (!field.cell(r,direction,cell,&shape) || cell.wire || cell.shield ||
          contact(cell,shape,direction) == 0.) break;
      const Vec g=cell.force;
      const double E=std::sqrt(norm2(g)), td=10*E/density;
      const double mu=mobility*1.e-4*standard*1.e-23/density*4.07*
        std::pow(1+std::pow(td/70.43216181,1.32524814),-.5/1.32524814);
      const double D=1.e-3*mu*.0252617*diffusion;
      // At a cathode narrow the integration band to resolve a 12-um wire.
      const double gap=field.zs[field.layer];
      const double width=field.zs[field.layer+1]-gap;
      const double delta=std::max(0.,std::abs(r[2]-gap-.5*width)-.5*width);
      const double scale=resolution*std::min(.034,.002+.22*delta);
      const double dt=std::min({end-elapsed,15.,scale/(.001*mu*E+1e-16),
                                 scale*scale/(2*D+1.e-16)});
      direction=g*(-.001*mu*dt);
      if (D>0.) {
        const double s=std::sqrt(2*D*dt);
        const double a=s*std::sqrt(-2*std::log(drift.u())), b=2*pi*drift.u();
        const double c=s*std::sqrt(-2*std::log(drift.u()))*std::cos(2*pi*drift.u());
        direction=direction+Vec{a*std::cos(b),a*std::sin(b),c};
      }
      for (int k=0;k<4;++k)
        positive[shape.node[k]]+=weight*dt*shape.coeff[k][0];
      elapsed+=dt;
      r=r+direction;
    }
    if (elapsed>=end-1.e-10) log[20]+=weight;
    return weight*elapsed;
  }

  bool family(Vec r, Vec v, double stop, Gas &gas, Random &rng, double *log,
              Buffer &buffer) {
    double aux[32]{};
    buffer.record=aux;
    buffer.stack.clear();
    buffer.stack.push_back({r,v});
    log[7]=r[0];
    log[8]=r[1];
    log[9]=norm2(v);
    double clock=0., first=0.;
    for (int branch=0;!buffer.stack.empty();++branch) {
      if (branch>1) return false;  // E<32 eV, no second ionisation possible
      const auto particle=buffer.stack.back();
      buffer.stack.pop_back();
      r=particle.pos;
      v=particle.vel;
      double energy=0.,loss=0.,dt=-std::log(rng.u())/gas.global;
      double time=branch?first:0.;
      int status=-1;
      for (int step=0;step<350000;++step) {
        Region c;
        Basis shape;
        if (!field.cell(r,v,c,&shape)) {
          status=2;
          if (r[2] <= field.zs[0]+1.e-8) log[21]+=1.;
          else if(r[2] >= field.zs[field.nz-1]-1.e-8) log[22]+=1.;
          else log[23]+=1.;
          break;
        }
        if (c.wire||c.shield) {
          if (!step && !branch) return false;
          status=c.wire?1:4;
          break;
        }
        if (!step) energy=norm2(v)-c.phi;
        log[11]=std::max(log[11],std::abs(norm2(v)+loss-energy-c.phi));
        const double hit=contact(c,shape,v);
        const double t=std::min({c.exit,dt,hit,stop-time});
        if (t<0 || !std::isfinite(t)) return false;
        shape.add(residence,t,ns);
        r=r+(v+c.force*(.25*t))*t;
        v=v+c.force*(.5*t);
        clock+=t;
        time+=t;
        log[12]+=1.;
        if (t==hit) {
          status=0;
          break;
        }
        if (time>=stop-1.e-11) {
          status=3;
          break;
        }
        if (!(t>0.)) return false;
        if (t==dt) {
          if (norm2(v)>=32.) return false;
          // Score the conditional expectation at each candidate collision,
          // before the physical draw. The sampled collision still propagates
          // the correct velocity, excitation loss and actual secondaries.
          if (norm2(v)>gas.energies[4]) {
            if (used==capacity) return false;
            auto s=scores+7*used++;
            s[0]=r[0]; s[1]=r[1]; s[2]=r[2]; s[3]=norm2(v);
            s[4]=log[7]; s[5]=log[8]; s[6]=primary;
            const double prob=gas.sigma[int(100*s[3])*channels+47]*
                              density*std::sqrt(s[3])/gas.global;
            if (prob>0. && repeats>0) {
              // Split rare ion births without changing the electron sample.
              // Expected multiplicity is repeats*P, each history weighs 1/repeats.
              const int births=int(repeats*prob+drift.u());
              log[24]+=prob;
              log[25]+=double(births)/repeats;
              for (int i=0;i<births;++i)
                log[19]+=ion(r,time*ns,1./repeats,log);
            }
          }
          const double before=aux[3]+aux[4]+aux[5]+aux[6];
          const int extra=gas.collision(v,r,rng,buffer,loss);
          if (extra<0||extra>1) return false;
          if (aux[3]+aux[4]+aux[5]+aux[6]>before) {
            if (before>0 || branch) return false;
            // At most one inelastic event with a static <32 eV source.
            log[6]=extra?17:aux[4]?5:aux[5]?6+aux[27]:16;
            log[0]=r[0]; log[1]=r[1]; log[2]=r[2];
            first=time;
            log[13]=time*ns;

          }
          dt=-std::log(rng.u())/gas.global;
        } else dt-=t;
      }
      if (status<0) return false;
      log[14+status]+=1.;
      log[10]+=loss;
      if (!branch) log[3]=norm2(v);
    }
    log[4]=clock*ns;
    log[5]=aux[7];
    return true;
  }
};
} // namespace

extern "C" int steady_paths(int n,std::uint64_t seed,const int *shape,
          const double *params,const double *xs,const double *zs,
          const std::uint8_t *wires,const std::uint8_t *metal,const double *phi,
          const int *starts,const double *cdf,const double *temp,
          const double *sigma,const double *loss,double *grid,double *ions,double *log,double *scores,double *rate,const std::uint8_t *bars) {
  const int nx=shape[0],ny=shape[1],nz=shape[2],layer=shape[3],count=std::abs(shape[7]);
  const bool pair=shape[7]<0;
  const double dy=params[0],p=params[1],stop=params[2]/ns;
  if (n<=0 || layer<1 || layer+1>=nz || count<1 || p<=0 || stop<=0 ||
      nx<2 || ny<2 || !metal || !phi || !log || !grid || !ions)
    return -1;
  const Field f{nx,ny,nz,dy,1.,zs[nz-1],0.,phi,metal,xs,zs,wires,
                layer,shape[4],shape[5],bars};
  Gas gas{sigma,loss,p*dens_per_torr,shape[9],0};
  for (int j=0;j<3200;++j) {
    auto table=sigma+j*channels;
    double s=table[gas.mode];
    for (int k=2;k<channels;++k) s+=table[k];
    gas.global=std::max(gas.global,s*std::sqrt(.01*(j+1))*gas.density);
  }
  gas.global*=1.00001;
  Random rng{seed};
  Slab slab{f,shape[6],grid,ions,gas.density,params[3],params[4],params[5],
            params[6],shape[8],{seed^0x7c2b81d352952cc1ULL},scores,shape[10]};
  rate[0]=gas.global;
  Buffer buffer{};
  for (int i=0;i<n;++i) {
    const int id=pair ? int(rng.u()>=params[7]) : int(rng.u()*count);
    const int a=starts[id];
    const auto profile=cdf+(pair?id*ny:0);
    const auto kelvin=temp+(pair?id*ny:0);
    const double u=rng.u();
    const int b=int(std::lower_bound(profile,profile+ny,u)-profile)-1;
    if (b<0 || b>=ny-1 || !wires[a]) return -2;
    const double f=(u-profile[b])/(profile[b+1]-profile[b]);
    const int normal=rng.u()<.5?0:2;
    const int side=rng.u()<.5;
    Vec r{xs[a],(b+f)*dy,zs[layer]},v{};
    r[0]+=(normal==0?double(side):rng.u())*(xs[a+1]-xs[a]);
    r[2]+=(normal==2?double(side):rng.u())*(zs[layer+1]-zs[layer]);
    const double kt=((1.-f)*kelvin[b]+f*kelvin[b+1])*8.617333262145e-5;
    double e;
    do {
      e=-kt*std::log(rng.u()*rng.u());
    } while (e>1.);
    const double angle=rng.u(),az=2*pi*rng.u(),s=std::sqrt(e*angle);
    v[1]=s*std::sin(az);
    v[2-normal]=s*std::cos(az);
    v[normal]=(2*side-1)*std::sqrt(e*(1-angle));
    slab.primary=i;
    if (!slab.family(r,v,stop,gas,rng,log+26*i,buffer)) return i+1;
    rate[1]=slab.used;
  }
  return 0;
}
