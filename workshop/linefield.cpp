// Field H in A/m for one ampere. Finite straight segments in SI units.
// Input is an array of pairs of endpoints (six doubles per row), then
// target points (three doubles per row). No near-singular self terms.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

struct Vec { double x, y, z; };
struct Segment { Vec a, b; };
static_assert(sizeof(Segment)==6*sizeof(double));
static_assert(sizeof(Vec)==3*sizeof(double));
constexpr double factor = 0.07957747154594766788;

int main(int argc, char** argv) {
  if(argc!=3) return 2;
  const int lines=std::atoi(argv[1]);
  const int points=std::atoi(argv[2]);
  if(lines<1||points<1||lines>1000000||points>1000000) return 2;
  std::vector<Segment> pieces(lines);
  if(std::fread(pieces.data(),sizeof(Segment),lines,stdin)!=static_cast<std::size_t>(lines)) return 3;
  for(int j=0;j<points;++j){
    Vec p,h{};
    if(std::fread(&p,sizeof(p),1,stdin)!=1) return 4;
    for(const auto& s:pieces){
      const double x=p.x-s.a.x,y=p.y-s.a.y,z=p.z-s.a.z;
      const double u=p.x-s.b.x,v=p.y-s.b.y,w=p.z-s.b.z;
      const double a=std::sqrt(x*x+y*y+z*z),b=std::sqrt(u*u+v*v+w*w);
      const double ab=a*b;
      const double c=(a+b)/(ab*(ab+x*u+y*v+z*w));
      h.x+=c*(y*w-z*v);
      h.y+=c*(z*u-x*w);
      h.z+=c*(x*v-y*u);
    }
    h.x*=factor; h.y*=factor; h.z*=factor;
    if(!std::isfinite(h.x+h.y+h.z)) return 5;
    if(std::fwrite(&h,sizeof(h),1,stdout)!=1) return 6;
  }
  return 0;
}
