// Orthographic centre-line visibility through a stack of round wires.
// Cache 128 longitudinal samples as two words per layer pair and angle.
// The final design is re-evaluated independently on a denser grid.
#include "wire.hpp"
#ifdef DENSE
constexpr int A=35;
#else
constexpr int A=15;
#endif
array<V,A> slope;
struct Mask {Word bits[2][2]={};};
struct Pair{Mask angle[A];};
vector<Pair> cached,frame;
vector<Wire> glyph(280);
int first[11],N;
inline const Pair& pairAt(int a,int b,int gap){
 return cached[(a*N+b)*9+gap-1];
}
void precompute(){
 int u=0;
 #ifdef DENSE
 for(double dx:{-12.,-8.,-4.,0.,4.,8.,12.})for(double dy:{-6.,-3.,0.,3.,6.})
 #else
 for(double dx:{-12.,-6.,0.,6.,12.})for(double dy:{-6.,0.,6.})
 #endif
    slope[u++]={tan(dx*acos(-1.)/180),tan(dy*acos(-1.)/180)};
 for(int i=0;i<10;i++){
    int k;cin>>k;first[i]=N;
    for(int j=0;j<k;j++)glyph.at(N++).load();
 }
 first[10]=N;
 assert(cin&&N>9&&first[10]-first[9]==first[7]-first[6]);
 cached.resize(N*N*9);
 frame.resize(N*10);
 for(int a=0;a<N;a++)for(int gap=0;gap<=9;gap++)for(int z=0;z<A;z++){
  V s=slope[z];
  for(int i=0;i<128;i++){
    V p=glyph[a].rays[i]+s*(gap*2.+1.);
    if(abs(p.x)>=15||abs(p.y)>=20)for(int b=0;b<2;b++)
      frame[a*10+gap].angle[z].bits[b][i/64]|=Word(1)<<(i%64);
  }
 }
 for(int a=0;a<N;a++){
  const auto &g=glyph[a];
  for(int b=0;b<N;b++)for(int gap=1;gap<=9;gap++){
    auto &data=cached[(a*N+b)*9+gap-1];
    for(int z=0;z<A;z++){
      V s=slope[z];double k=1./(1.+dot(s,s));
      for(int i=0;i<128;i++){
        double d=glyph[b].square(g.rays[i]+s*(gap*2.),s,k);
        if(d<.32*.32)data.angle[z].bits[1][i/64]|=Word(1)<<(i%64);
        if(d<.2*.2)data.angle[z].bits[0][i/64]|=Word(1)<<(i%64);
      }
    }
  }
 }
}
struct Trial{
 array<int,10> order={0,1,2,3,4,5,6,7,8,9},style={};
 double cost=0;
 void evaluate(){
    double sum=0,square=0,penalty=0,peak[2]={},front=0;
    for(int n=0;n<10;n++){
      int a=style[order[n]]+first[order[n]];
      V size=glyph[a].shape-V{8.8,15.};
      penalty+=dot(size,size);
      Pair mask=frame[a*10+n];
      for(int j=0;j<n;j++){
        const Pair& prev=pairAt(a,style[order[j]]+first[order[j]],n-j);
        for(int z=0;z<A;z++)for(int t=0;t<2;t++)for(int k=0;k<2;k++)
            mask.angle[z].bits[t][k]|=prev.angle[z].bits[t][k];
      }
      for(int z=0;z<A;z++)for(int t=0;t<2;t++){
        auto &p=mask.angle[z].bits[t];
        double k=__builtin_popcountll(p[0])+__builtin_popcountll(p[1]);
        sum+=k;square+=k*k;
        peak[t]=max(peak[t],k);
        if(t==0&&z==A/2)front=max(front,k);
      }
    }
    cost=peak[0]+peak[1]*.6+front*.7+sum/(10*A*2)+sqrt(square/(10*A*2))+penalty*.075;
 }
};
uint64_t state=1539891;
unsigned draw(unsigned n){state=state*6364136223846793005ULL+1442695040888963407ULL;return (state>>32)%n;}
void run(ofstream& file,int seed,int steps,bool resize){
 Trial q;
 for(int i=9;i>0;i--)swap(q.order[i],q.order[draw(i+1)]);
 q.evaluate();Trial best=q;
 for(int i=0;i<steps;i++){
    Trial t=q;
    if(!resize||draw(100)<45){
      int a=draw(10),b=draw(10);
      if(a==b)continue;
      if(draw(2))swap(t.order[a],t.order[b]);
      else reverse(t.order.begin()+min(a,b),t.order.begin()+max(a,b)+1);
    }else{
      int a=draw(10);
      if(a==8)continue;
      int k=draw(first[a+1]-first[a]);
      t.style[a]=k;if(a==6||a==9)t.style[15-a]=k;
    }
    t.evaluate();
    double temp=6*exp(-5.7*i/steps);
    if(t.cost<q.cost||draw(1000000)<1e6*exp((q.cost-t.cost)/temp))q=t;
    if(q.cost<best.cost)best=q;
 }
 file<<resize<<" "<<seed<<" "<<best.cost;
 for(int a:best.order)file<<" "<<a;
 for(int b:best.style)file<<" "<<b;
 file<<endl;
}
int main(){
 precompute();ofstream file("sight.out");
 for(int i=0;i<12;i++)run(file,i,8000,false);
 for(int i=0;i<64;i++)run(file,i,24000,true);
}
