// Re-evaluate any number of poses, centre-line samples and tolerances.
#include "wire.hpp"
extern "C" void measure(int n, int frames, const V *probe, const V *contour, const int* cuts,
                        const int *order, const double *depth, const V *pose, float *r2) {
  vector<Wire> object(10);
  for (int j=0; j<10; j++) for(int a=cuts[j]+1; a<cuts[j+1]; ++a)
    object[j].insert(contour[a-1],contour[a]);
  for(int u=0;u<frames;u++){
    auto s=pose[u];double k=1./(1.+dot(s,s));
    for(int rank=0;rank<10;rank++){
       int i=order[rank];float *score=r2+(u*10+i)*n;
       for(int p=0;p<n;p++){
          auto eye=probe[i*n+p]+s*(depth[rank]+1.);
          score[p]=(abs(eye.x)<15&&abs(eye.y)<20)?1:-1;
       }
       for(int occ=rank-1;occ>=0;occ--){
          auto &target=object[order[occ]];
          auto d=s*(depth[rank]-depth[occ]);
          for(int p=0;p<n;p++){
             if(score[p]<=0)continue;
             double dist=target.square(probe[i*n+p]+d,s,k);
             if(dist<score[p])score[p]=float(dist);
          }
       }
    }
  }
}

// A non-numeric front electrode occludes all ten digits.
extern "C" void frame(int n,int frames,int size,const V* contour,const V* probe,
                       const int* order,const V* pose,const double* depth,float* r2){
  Wire rim;
  for(int i=1;i<size;++i)rim.insert(contour[i-1],contour[i]);
  for(int j=0;j<frames;++j){
    auto s=pose[j];
    double k=1./(1.+dot(s,s));
    for(int layer=0;layer<10;layer++){
      int i=order[layer];
      float* values=r2+(j*10+i)*n;
      for(int p=0;p<n;p++){
        auto eye=probe[i*n+p]+s*(depth[layer]+1.5);
        double d=rim.square(eye,s,k);
        if(d<values[p])values[p]=float(d);
      }
    }
  }
}
