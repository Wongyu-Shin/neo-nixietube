#pragma once
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <vector>
using namespace std;
using Word=uint64_t;
struct V{double x,y;};
V operator+(V a,V b){return {a.x+b.x,a.y+b.y};}
V operator-(V a,V b){return {a.x-b.x,a.y-b.y};}
V operator*(V a,double n){return {a.x*n,a.y*n};}
double dot(V a,V b){return a.x*b.x+a.y*b.y;}
constexpr int nx=40, ny=52;
int ix(double x){return int(floor(x))+20;}
int iy(double y){return int(floor(y))+26;}
struct Line{V a,d;};
struct Wire{
 V shape;
 vector<Line> cell[nx][ny];
 V rays[128];
 void insert(V a,V b){        for(int x=ix(min(a.x,b.x)-.4);x<=ix(max(a.x,b.x)+.4);x++)
          for(int y=iy(min(a.y,b.y)-.4);y<=iy(max(a.y,b.y)+.4);y++)
            cell[x][y].push_back({a,b-a});
 }
 void load(){
    int k;cin>>shape.x>>shape.y>>k;
    V a,b;cin>>a.x>>a.y;
    for(int i=1;i<k;i++){
        cin>>b.x>>b.y;
        insert(a,b);
        a=b;
    }
    for(auto &p:rays)cin>>p.x>>p.y;
 }
 double square(V p,V s,double k) const {
    int x=ix(p.x),y=iy(p.y);double low=1;
    if(x<0||x>=nx||y<0||y>=ny)return low;
    for(auto line:cell[x][y]){
        auto q=p-line.a;auto d=line.d;
        auto m=d-s*(dot(d,s)*k);
        double denom=dot(d,m),u=denom>0?clamp(dot(q,m)/denom,0.,1.):0;
        auto v=q-d*u;
        low=min(low,dot(v,v)-dot(v,s)*dot(v,s)*k);
    }
    return low;
 }
};
