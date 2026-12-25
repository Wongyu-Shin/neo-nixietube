// Nodal 3-D Poisson solve on a masked box. Second differences, mirrored
// neighbours at the six free faces. Only the fine stencil defines the
// solution. Coarse grids damp error, including near the embedded wires.
#include <algorithm>
#include <cstdint>
#include <cmath>
#include <memory>
#include <vector>
using namespace std;

struct Grid{
  int x,y,z,row,plane,size;
  vector<double> u,f,res;
  vector<uint8_t> fixed;
  unique_ptr<Grid> c;
  Grid(int X,int Y,int Z):x(X),y(Y),z(Z),row(X+1),plane(row*(Y+1)),size(plane*(Z+1)),u(size),f(size),res(size),fixed(size){}
  int id(int i,int j,int k)const{return k*plane+j*row+i;}
  void make(){
    if(min({x,y,z})<12||x%2||y%2||z%2)return;
    c=make_unique<Grid>(x/2,y/2,z/2);
    for(int k=0;k<=z;k+=2)for(int j=0;j<=y;j+=2)for(int i=0;i<=x;i+=2)
    {
       // Nearest-grid aggregation preserves even sub-grid conducting wires.
       bool solid=false;
       for(int w=max(0,k-1);w<=min(z,k+1);w++)
       for(int v=max(0,j-1);v<=min(y,j+1);v++)
       for(int a=max(0,i-1);a<=min(x,i+1);a++)solid|=fixed[id(a,v,w)]!=0;
       c->fixed[c->id(i/2,j/2,k/2)]=solid;
    }
    if(find(c->fixed.begin(),c->fixed.end(),uint8_t(1))==c->fixed.end())c.reset();
    else c->make();
  }
  template<bool residual> double smooth(int rounds){
    double peak=0;
    for(int r=0;r<rounds;r++)for(int color=0;color<(residual?1:2);color++){
      for(int k=0;k<=z;k++)for(int j=0;j<=y;j++){
        const int a=k? -plane:plane,b=k<z?plane:-plane,d=j?-row:row,e=j<y?row:-row;
        for(int i=residual?0:((k+j+color)&1);i<=x;i+=(residual?1:2)){
          int m=id(i,j,k);
          if(fixed[m])continue;
          double dif=f[m] - 6*u[m]+u[m+a]+u[m+b]+u[m+d]+u[m+e]+u[m+(i?-1:1)]+u[m+(i<x?1:-1)];
          if constexpr(residual){res[m]=dif;peak=max(peak,abs(dif));}
          else u[m]+=dif*(1.04/6);
        }
      }
    }
    return peak;
  }
  void restrictResidual(){
    fill(c->u.begin(),c->u.end(),0.);
    for(int k=0;k<=z;k+=2)for(int j=0;j<=y;j+=2)for(int i=0;i<=x;i+=2){
      int m=c->id(i/2,j/2,k/2);
      if(c->fixed[m])continue;
      double sum=0;
      for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
         int q=id(i,min(y,abs(j+b)),min(z,abs(k+a)));
         // Reflect the upper endpoint, too.
         if(k+a>z)q-=plane;
         if(j+b>y)q-=row;
         double s=2*res[q]+res[q+(i?-1:1)]+res[q+(i<x?1:-1)];
         sum+=s*(a?1:2)*(b?1:2);
      }
      c->f[m]=sum*(4./64.);
    }
  }
  void prolong(){
    for(int k=0;k<=z;k++)for(int j=0;j<=y;j++){
      int dy=(j&1)*c->row,dz=(k&1)*c->plane;
      const double *p=c->u.data()+c->id(0,j/2,k/2);
      auto value=[=](int j){return .25*(p[j]+p[j+dy]+p[j+dz]+p[j+dy+dz]);};
      int a=id(0,j,k);
      double prev=value(0);
      if(!fixed[a])u[a]+=prev;
      for(int i=2;i<=x;i+=2){
        double cur=value(i/2);
        if(!fixed[a+i])u[a+i]+=cur;
        if(!fixed[a+i-1])u[a+i-1]+=.5*(prev+cur);
        prev=cur;
      }
    }
  }
  void cycle(){
    if(!c){smooth<false>(80);return;}
    smooth<false>(2);
    smooth<true>(1);
    restrictResidual();
    c->cycle();
    prolong();
    smooth<false>(2);
  }
};
extern "C" int solve(int x,int y,int z,const uint8_t* fixed,double* voltage,double tolerance,int steps,double* error){
 Grid g(x-1,y-1,z-1);
 copy(fixed,fixed+g.size,g.fixed.begin());
 copy(voltage,voltage+g.size,g.u.begin());
 g.make();
 int t=0;
 for(;t<steps;t++){
    g.cycle();
    double r=g.smooth<true>(1);
    error[t]=r;
    if(r<tolerance||r>1e3||!isfinite(r)){t++;break;}
 }
 copy(g.u.begin(),g.u.end(),voltage);
 return t;
}
