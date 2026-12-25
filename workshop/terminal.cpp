// Nine wires below, one above. No empty spacer for 6 if it is first or last.
// Maximise the worst projected centre-line view on a discrete grid. Exact
// enumeration with monotone pruning, then tie break on total blockage.
#include "wire.hpp"
constexpr int A=105;
struct View { Word lo=0,hi=0; };
struct Rays { View at[A]; };
Rays cache[10][10][10], stop[10][10];
long long factorial[11]={1,1,2,6,24,120,720,5040,40320,362880,3628800};
struct Search{
  array<int,10> value,win;
  bool paired;
  int front,back;
  int limit=129,total=10000000;
  long long count=0;
  int fixed[10];
  void find(int k,unsigned int used,int worst,int sum){
    if(k==10){
      count++;
      if(worst<limit||(worst==limit&&sum<total)){
        limit=worst;total=sum;win=value;
      }
      return;
    }
    for (int i=0;i<10;i++){
      if((used>>i)&1)continue;
      if(fixed[k]>=0&&i!=fixed[k])continue;
      if((i==6||(paired&&i==9))&&fixed[k]!=i)continue;
      int peak=worst,add=sum;
      auto r=stop[i][k];
      value[k]=i;
      for(int j=0;j<k;j++){
        auto &u=cache[i][value[j]][k-j];
        for(int z=0;z<A;z++){r.at[z].lo|=u.at[z].lo;r.at[z].hi|=u.at[z].hi;}
      }
      for(auto a:r.at){
        int d=__builtin_popcountll(a.lo)+__builtin_popcountll(a.hi);
        peak=max(peak,d);add+=d;
        if(peak>limit)break;
      }
      if(peak>limit||(peak==limit&&add>=total)){
        int left=0;
        for(int m=k+1;m<10;m++)left+=(fixed[m]<0);
        count+=factorial[left];
      }else find(k+1,used|(1<<i),peak,add);
    }
  }
  void solve(bool pair,bool first){
    paired=pair;
    fill(fixed,fixed+10,-1);
    fixed[first?0:9]=6;
    if(pair)fixed[first?1:8]=9;
    find(0,0,0,0);
    assert(count==factorial[pair?8:9]);
    cout<<pair<<" "<<first<<" "<<count<<" "<<limit<<" "<<total<<" ";
    for(auto i:win)cout<<i;cout<<"\n";
  }
};
int main(){
  vector<Wire> wires(10);
  for(auto &v:wires)v.load();
  assert(cin);
  int z=0;
  for(double pitch:{1.4,1.5,1.6})for(double yaw:{-12.,-8.,-4.,0.,4.,8.,12.})for(double tilt:{-6.,-3.,0.,3.,6.}){
    V s={tan(yaw*acos(-1.)/180),tan(tilt*acos(-1.)/180)};
    double k=1/(1+dot(s,s));
    for(int i=0;i<10;i++)for(int gap=0;gap<10;gap++)for(int a=0;a<128;a++){
        auto p=wires[i].rays[a]+s*(pitch*gap);
        auto mark=[a,z](Rays& r){(a<64?r.at[z].lo:r.at[z].hi)|=Word(1)<<(a%64);};
        auto eye=p+s;
        if(abs(eye.x)>=15||abs(eye.y)>=20)mark(stop[i][gap]);
        if(gap)for(int j=0;j<10;j++)if(i!=j&&wires[j].square(p,s,k)<.04)mark(cache[i][j][gap]);
    }
    z++;
  }
  for(bool paired:{false,true})for(bool front:{false,true})Search().solve(paired,front);
}
