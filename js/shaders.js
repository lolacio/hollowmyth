// GLSL for the whole renderer. WebGL2 / GLSL ES 3.00.
export const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime; uniform vec3 uCam; uniform vec3 uSunDir; uniform vec3 uLightDir; uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uZen; uniform vec3 uHor;
uniform vec3 uGlow; uniform float uNight; uniform float uFogD; uniform float uDim; uniform vec4 uOly; uniform vec4 uOfl; uniform float uUnder; uniform float uCave; uniform sampler2D uNoise; uniform float uCloud; uniform float uAurora; uniform float uStorm; uniform float uWet; uniform float uSnow; uniform float uBlood;
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 safe(vec3 c){ return min(max(vec3(0.),c),vec3(400.)); }
float nz(vec2 p){ return texture(uNoise,p).r; }
float fbmN(vec2 p){ return nz(p)*.5+nz(p*2.03+.17)*.25+nz(p*4.1+.41)*.15+nz(p*8.3)*.1; }
// base sky without stars or clouds, also used for fog and reflections
vec3 skyBase(vec3 d){
  float y=max(d.y,0.); float s=max(dot(d,uSunDir),0.);
  float t=pow(max(1.-y,0.),3.2);
  vec3 c=mix(uZen,uHor,t);
  float low=exp(-abs(uSunDir.y)*4.5);
  c+=uGlow*pow(s,5.)*(.18+.9*low)*(.35+.65*t);
  c+=uSunCol*pow(s,90.)*.16;
  if(d.y<0.) c=mix(c,uHor*.72,smoothstep(0.,-.35,d.y));
  return c;
}
vec4 clouds(vec3 d){
  if(d.y<.03||uCloud<=0.) return vec4(0.);
  vec2 p=d.xz/(d.y+.09)*.055+uCam.xz*.00006+vec2(uTime*.0011,uTime*.0004);
  float n=fbmN(p); float dens=smoothstep(.5,.72,n+uCloud*.12+uStorm*.34);
  float n2=fbmN(p+uLightDir.xz*.02); float lit=clamp(.55+(n-n2)*4.5,0.,1.);
  float s=max(dot(d,uLightDir),0.);
  vec3 c=mix(uAmb*1.15+uHor*.25,uSunCol*.62+uHor*.35,lit)*(1.-uNight*.55)*(1.-uStorm*.45)+uSunCol*pow(s,14.)*.5*(1.-dens*.6)*(1.-uStorm*.8);
  float thick=smoothstep(.014,.024,uFogD)*min(1.,uStorm*2.5); c=mix(c,skyBase(d)*.93,thick*.85); // snow and sand hide the clouds as they hide the hills
  return vec4(c,dens*smoothstep(.03,.2,d.y)*.92);
}
vec3 fogCol(vec3 d){ vec3 f=skyBase(normalize(vec3(d.x,max(d.y*.5,.015),d.z))); return mix(f,vec3(.012,.014,.02)+uAmb*.02,uCave); }
vec3 applyFog(vec3 c,vec3 wp){
  vec3 v=wp-uCam; float l=length(v); vec3 d=v/max(l,.001);
  if(uUnder>1.5){ return mix(vec3(1.6,.36,.04),c,exp(-l*1.1)); }
  if(uUnder>.5){ float a=exp(-l*.055); vec3 w=vec3(.03,.16,.24)*(.12+max(uSunDir.y,0.)*1.4+.1*min(uDim,1.)); return mix(w,c*vec3(.62,.88,1.),a); }
  l=max(l,.001); float hgt=exp(-max(wp.y-58.,0.)*.03); float dn=uFogD*(.78+.75*hgt); if(uOly.y>.01){ vec2 q=(uCam.xz+v.xz*.55)*.0052-vec2(uTime*.052,uTime*.021)+vec2(0.,uCam.y*.004); float r=nz(q)*.62+nz(q*2.7+.3-vec2(uTime*.05,0.))*.38; dn*=1.+uOly.y*(smoothstep(.42,.70,r)*1.7-.35); } float f=1.-exp(-pow(l*dn,3.));
  return mix(c,fogCol(d),clamp(f,0.,1.));
}`;

export const SHADOW_FN = `
uniform sampler2DShadow uSh0; uniform sampler2DShadow uSh1; uniform mat4 uSM0; uniform mat4 uSM1; uniform float uShOn; uniform float uShTexel;
float pcf(sampler2DShadow m, vec3 p, float r, float rot){
  float s=0.; float c=cos(rot),q=sin(rot); mat2 R=mat2(c,q,-q,c);
  s+=texture(m,vec3(p.xy+R*vec2(-.94,-.40)*r,p.z)); s+=texture(m,vec3(p.xy+R*vec2(.95,-.77)*r,p.z)); s+=texture(m,vec3(p.xy+R*vec2(-.09,-.93)*r,p.z)); s+=texture(m,vec3(p.xy+R*vec2(.34,.29)*r,p.z));
  s+=texture(m,vec3(p.xy+R*vec2(-.91,.46)*r,p.z)); s+=texture(m,vec3(p.xy+R*vec2(-.38,.28)*r*.5,p.z)); s+=texture(m,vec3(p.xy+R*vec2(.79,.19)*r,p.z)); s+=texture(m,vec3(p.xy+R*vec2(.14,.98)*r,p.z));
  return s*.125;
}
float gPx=0.; // 1 on plain block faces: the shadow is worked out once per block pixel, so its edge is as crisp as the texture
float shadow(vec3 wp, vec3 n){
  if(uShOn<.5) return 1.;
  if(gPx>.5) wp=mix((floor(wp*16.)+.5)/16.,wp,step(.5,abs(n)));
  float nl=clamp(dot(n,uLightDir),0.,1.); float d=distance(wp,uCam);
  float rot=gPx>.5?.6:hash12(gl_FragCoord.xy)*6.283;
  vec3 o=n*(1.-nl*.6);
  vec4 a=uSM0*vec4(wp+o*.045,1.); vec3 p=a.xyz*.5+.5; vec2 e=abs(a.xy);
  if(max(e.x,e.y)<.97&&p.z<1.) return pcf(uSh0,vec3(p.xy,p.z-.0004),uShTexel*1.7,rot);
  a=uSM1*vec4(wp+o*.16,1.); p=a.xyz*.5+.5; e=abs(a.xy);
  if(max(e.x,e.y)<.97&&p.z<1.){ float s=pcf(uSh1,vec3(p.xy,p.z-.0009),uShTexel*1.3,rot); return mix(s,1.,smoothstep(.82,.97,max(e.x,e.y))); }
  return 1.;
}`;

const UNPACK = `
in uvec3 d; uniform mat4 modelMatrix;
#define uOrg modelMatrix[3].xyz
vec3 wpos(out uint fl, out uint wv, out uint nc){
  vec3 p=vec3(float(d.x&511u),float((d.x>>9)&4095u),float((d.x>>21)&511u))/16.;
  nc=(d.y>>10)&7u; wv=(d.y>>13)&3u; fl=(d.y>>15)&3u;
  vec3 w=p+uOrg;
  if(wv>0u){ float k=wv==1u?.11:.035; float t=uTime*1.7; float g=sin(t*.6+w.x*.13+w.z*.09)*.5+.8;
    w.x+=(sin(t+w.x*.9+w.z*.7+w.y*.6)+sin(t*2.3+w.z*1.7)*.4)*k*g; w.z+=(cos(t*.9+w.z*.8+w.x*.5)+sin(t*1.9+w.x*1.3)*.4)*k*g; if(wv==2u) w.y+=sin(t*1.1+w.x+w.z)*k*.6; }
  return w;
}`;

export const TERRAIN_VS = COMMON + UNPACK + `
uniform mat4 viewMatrix; uniform mat4 projectionMatrix;
out vec3 vW; out vec2 vUV; flat out int vL; flat out int vN; flat out int vF; out vec4 vLt; out float vAO;
void main(){
  uint fl,wv,nc; vec3 w=wpos(fl,wv,nc); vW=w; vN=int(nc); vF=int(fl); vL=int(d.y&1023u); if(wv==2u) vF|=8; if(nc==6u) vF|=16;
  vUV=vec2(float((d.z>>20)&31u),float((d.z>>25)&31u))/16.;
  vLt=vec4(float(d.z&31u),float((d.z>>5)&31u),float((d.z>>10)&31u),float((d.z>>15)&31u))/31.;
  vAO=float(d.x>>30)/3.;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

// shared surface lighting
const LIGHT = `
vec3 lit(vec3 alb, vec3 N, vec3 G, vec3 wp, vec4 lt, float ao, float em, float gloss, float sss){
  vec3 V=normalize(uCam-wp); float sh=0.; float nl=dot(N,uLightDir); float gnl=dot(G,uLightDir);
  float skyv=lt.a*lt.a;
  if(lt.a>.02&&(gnl>-.05||sss>0.)) sh=shadow(wp,G)*smoothstep(.0,.35,lt.a);
  float dif=max(nl,0.)*smoothstep(-.05,.1,gnl);
  if(sss>0.){ float back=pow(max(dot(-V,uLightDir),0.),4.); dif=mix(dif,.45+.35*max(G.y,0.),sss*.75)+back*sss*1.1; }
  vec3 amb=uAmb*(.62+.38*N.y)+uHor*.10*(1.-abs(N.y));
  float a=mix(.32,1.,ao);
  vec3 c=uSunCol*dif*sh+amb*skyv*a;
  vec3 bl=lt.rgb*lt.rgb; vec3 blk=bl*(1.+bl*1.6)*1.55; blk*=vec3(1.,.93,.86);
  c+=blk*a*(.75+.25*N.y);
  c+=vec3(.010,.012,.017)*(uDim<.5?1.:uDim<1.5?3.5:uDim<2.5?1.5:uDim<3.5?5.:uDim>5.5?6.:2.)*(1.+.9*uCave)*a;
  c+=vec3(.16,.13,.1)*uHeld*exp(-distance(wp,uCam)*.32)*a*6.*max(dot(N,V)*.6+.4,0.);
  vec3 o=alb*c;
  if(gloss>.02){ vec3 Hh=normalize(V+uLightDir); float sp=pow(max(dot(N,Hh),0.),mix(8.,120.,gloss)); float fr=pow(clamp(1.-dot(N,V),0.,1.),4.);
    o+=uSunCol*sp*gloss*sh*.9*(1.-uStorm); vec3 rf=skyBase(reflect(-V,N)); o+=rf*gloss*skyv*(.05+.45*fr)*a; o+=blk*gloss*.08; }
  return o+alb*em*(2.7+.25*sin(uTime*2.+wp.x+wp.z));
}`;

export const TERRAIN_FS = COMMON + SHADOW_FN + `uniform float uHeld;` + LIGHT + `
uniform sampler2DArray uTex; uniform sampler2DArray uMat;
in vec3 vW; in vec2 vUV; flat in int vL; flat in int vN; flat in int vF; in vec4 vLt; in float vAO; out vec4 oC;
const vec3 NN[7]=vec3[7](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,1,0));
const vec3 TT[7]=vec3[7](vec3(0,0,-1),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0),vec3(1,0,0));
const vec3 BT[7]=vec3[7](vec3(0,-1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,-1,0),vec3(0,-1,0),vec3(0,0,1));
void main(){
  int kind=vF&3; vec2 uv=vUV; 
  if(kind==1) uv=(vN==2||vN==3?vW.xz:vec2(vN<2?vW.z:vW.x,-vW.y))*.5+vec2(sin(uTime*.12+vW.x*.2)*.5,uTime*.05);
  if(kind==2) uv=vec2(vN<2?vW.z:vW.x,vW.y)*.5+vec2(sin(uTime*.5+vW.y)*.25,uTime*.2);
  if(kind==3) uv=vN==2||vN==3?vW.xz*.5+vec2(0.,uTime*.3):vec2(vN<2?vW.z:vW.x,-(vW.y+uTime*(5.+2.*hash12(floor(vec2(vN<2?vW.z:vW.x,3.))))))*vec2(1.,.45);
  vec4 t=texture(uTex,vec3(uv,float(vL)),-.7);
  if(t.a<.42) discard;
  vec3 alb=t.rgb/max(t.a,.5); alb=pow(alb,vec3(2.2));
  vec4 m=texture(uMat,vec3(uv,float(vL)),-.7);
  vec3 G=NN[vN]; float dist=distance(vW,uCam);
  vec3 nm=vec3((m.xy-.502)*2.,1.); nm.xy*=1.-smoothstep(28.,84.,dist); if((vF&16)!=0) nm=vec3(0,0,1);
  vec3 N=normalize(TT[vN]*nm.x+BT[vN]*nm.y+G);
  // slow colour drift so big fields never look tiled
  if(kind==0){ float v=nz(vW.xz*.0031)+nz(vW.xz*.013)*.5; alb*=.82+.26*v; }
  float gls=m.w; if(uWet+uSnow>.01&&kind==0&&vLt.a>.8){ // rain darkens and polishes open ground, snow settles on it pixel by pixel
    float open=smoothstep(.86,.97,vLt.a), up=step(.5,G.y); vec3 px=floor(vW*16.+G*-.5);
    if(uWet>.01){ float w=uWet*open*((vF&24)!=0?.35:1.), pd=((vF&24)!=0?0.:up)*smoothstep(.54,.62,nz(px.xz/16.*.023+.3)); alb*=1.-w*(.2+.18*up+.16*pd); gls=mix(gls,.78,w*((vF&24)!=0?0.:up)*(.22+.78*pd)); N=normalize(mix(N,G,w*pd*.9)); }
    if(uSnow>.01){ float s=uSnow*open, r=hash12(px.xz+px.y*7.), k=nz(px.xz/16.*.06)*.5+r*.5; float on=(vF&24)!=0?step(r,s*.55):up>.5?step(k,s*1.25-.12):step(r,s*.35)*step(fract(vW.y-.001),1.)*step(.8,fract(vW.y)); on*=kind==0?1.:0.; on=mix(on,(vF&24)!=0?s*.5:up>.5?clamp(s*1.6-.4,0.,1.):s*.12,smoothstep(26.,70.,dist)); if(m.z>.2) on=0.; alb=mix(alb,vec3(.78,.84,.93)*(.9+.12*r),on); gls=mix(gls,.12,on); } }
  float sss=((vF&8)!=0?.75:0.)+((vF&16)!=0?.9:0.);
  gPx=(vF&24)==0?1.:0.; vec3 c=lit(alb,N,G,vW,vLt,vAO,m.z,gls,sss);
  if(kind==1){ c=alb*(2.3+1.4*fbmN(vW.xz*.03+uTime*.006)); }
  if(kind==2){ c=alb*2.2+vec3(.35,.1,.8)*pow(max(1.-abs(sin(uTime+vW.y*3.)),0.),6.); }
  if(kind==3) c=lit(alb,vec3(0.,1.,0.),vec3(0.,1.,0.),vW,vec4(vLt.rgb,max(vLt.a,.75)),1.,0.,.35,.6)*.9;
  // caustics
  if(uUnder>.5&&uUnder<1.5&&vLt.a>.1){ float k=nz(vW.xz*.06+uTime*.015)*nz(vW.xz*.07-uTime*.012); c+=alb*uSunCol*smoothstep(.26,.42,k)*.9*max(G.y,0.)*vLt.a; }
  oC=vec4(safe(applyFog(c,vW)),1.);
}`;

export const TERRAIN_SH_VS = COMMON + UNPACK + `
uniform mat4 uLVP; out vec2 vUV; flat out int vL; flat out int vCut;
void main(){ uint fl,wv,nc; vec3 w=wpos(fl,wv,nc); vL=int(d.y&1023u); vUV=vec2(float((d.z>>20)&31u),float((d.z>>25)&31u))/16.; vCut=1; gl_Position=uLVP*vec4(w,1.); }`;
export const TERRAIN_SH_FS = `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTex; in vec2 vUV; flat in int vL; flat in int vCut; out vec4 o;
void main(){ if(textureLod(uTex,vec3(vUV,float(vL)),0.).a<.4) discard; o=vec4(1.); }`;

export const WATER_VS = COMMON + UNPACK + `
uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vW; flat out int vN; out vec4 vLt; out vec4 vC;
void main(){ uint fl,wv,nc; vec3 w=wpos(fl,wv,nc); vN=int(nc); vLt=vec4(float(d.z&31u),float((d.z>>5)&31u),float((d.z>>10)&31u),float((d.z>>15)&31u))/31.;
  if(fract(w.y)>.5) w.y+=(sin(uTime*1.1+w.x*.55+w.z*.3)+cos(uTime*.9+w.z*.62))*.035; vW=w; vC=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position=vC; }`;
export const WATER_FS = COMMON + SHADOW_FN + `
uniform sampler2D uScene; uniform sampler2D uDepth; uniform mat4 uInvVP; uniform mat4 uVP; uniform vec2 uRes; uniform float uSSR;
in vec3 vW; flat in int vN; in vec4 vLt; in vec4 vC; out vec4 oC;
vec3 wp(vec2 uv,float z){ vec4 p=uInvVP*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }
float wave(vec2 p){ p=floor(p*16.)/16.; return nz(p*.031+uTime*vec2(.010,.006))*1.1+nz(p*.071-uTime*vec2(.013,.009))*.55+nz(p*.17+uTime*.02)*.22; }
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z) discard;
  vec3 V=normalize(uCam-vW); vec3 N=vec3(0,1,0); float e=.0625;
  if(vN==2){ float h=wave(vW.xz); N=normalize(vec3((h-wave(vW.xz+vec2(e,0)))*1.5,1.,(h-wave(vW.xz+vec2(0,e)))*1.5)); }
  else if(vN<2) N=vec3(vN==0?1:-1,0,0); else if(vN>3) N=vec3(0,0,vN==4?1:-1);
  if(uUnder>.5) { N=-N; }
  float sky=vLt.a*vLt.a; float dist=distance(vW,uCam);
  vec2 off=N.xz*.05/(1.+dist*.05); vec2 ru=clamp(uv+off,.001,.999); float rz=texture(uDepth,ru).r; vec3 bp=wp(ru,rz);
  if(rz<gl_FragCoord.z||vN!=2){ ru=uv; bp=wp(uv,z); }
  vec3 refr=texture(uScene,ru).rgb; float thick=distance(bp,vW); 
  vec3 lightCol=uSunCol*.35*max(uLightDir.y,.1)+uAmb*1.1;
  vec3 deep=vec3(.012,.115,.17)*lightCol*(.25+sky)+vLt.rgb*vLt.rgb*vec3(.05,.12,.15);
  bool ink=uDim>3.5; if(ink) deep=vec3(.006,.006,.022)*lightCol+vLt.rgb*vLt.rgb*vec3(.03,.03,.09);
  vec3 ab=exp(-thick*(ink?vec3(1.7,1.6,1.15):vec3(.42,.13,.085))); vec3 c=refr*ab+deep*(1.-ab.g);
  if(uUnder<.5){
    float nv=clamp(dot(N,V),0.,1.); float fr=.03+.97*pow(1.-nv,5.);
    vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 rc=skyBase(R); vec4 cl=clouds(R); rc=mix(rc,cl.rgb,cl.a*.8); rc*=sky;
    if(uSSR>.5&&vN==2){ // march the depth buffer
      vec3 p=vW; float st=.35; bool hit=false; vec2 hu=vec2(0.);
      for(int i=0;i<26;i++){ p+=R*st; st*=1.17; vec4 q=uVP*vec4(p,1.); if(q.w<=0.) break; vec3 s=q.xyz/q.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) break;
        float sd=texture(uDepth,s.xy).r; if(sd<s.z&&sd<1.){ vec3 w=wp(s.xy,sd); if(distance(w,p)<st*2.2+.5){ hit=true; hu=s.xy; } break; } }
      if(hit){ vec2 b=smoothstep(vec2(0.),vec2(.12),hu)*(1.-smoothstep(vec2(.88),vec2(1.),hu)); rc=mix(rc,texture(uScene,hu).rgb,b.x*b.y); }
    }
    float sh=sky>.05?shadow(vW,vec3(0,1,0)):0.; vec3 Hh=normalize(V+uLightDir); 
    c=mix(c,rc,clamp(fr,0.,1.)); c+=uSunCol*pow(max(dot(N,Hh),0.),340.)*5.*sh*sky;
    float foam=vN==2?smoothstep(.55,.05,thick)*smoothstep(.35,.75,nz(floor(vW.xz*16.)/16.*.09+uTime*.012)+.25):0.; c=mix(c,(uSunCol*.5*sh+uAmb)*sky*.9,foam*.6);
  }
  oC=vec4(safe(applyFog(c,vW)),1.);
}`;

export const SKY_FS = COMMON + `
in vec2 vUV; uniform mat4 uInvVP; out vec4 oC;
// ---- Olympus: painted scenery that stands at a real distance, so it grows as you walk towards it
vec4 temple(vec2 p, float w, float h){ // p from the middle of the floor. rgb, a: 0 nothing, 1 stone. Negative blue marks gold
  float a=abs(p.x), y=p.y; if(a>w*1.12||y<0.||y>h*1.5) return vec4(0.);
  if(y<h*.12) return a<w*(1.1-floor(y/h*33.)*.02)?vec4(.95,.95,.95,1.):vec4(0.);
  if(y<h*.72){ if(a>w) return vec4(0.); float c=fract(p.x/w*4.5+.5); return abs(c-.5)<.23?vec4(vec3(1.05-.5*abs(c-.38)),1.):vec4(.34,.27,.22,1.); }
  if(y<h*.86) return a<w*1.04?(y>h*.79&&y<h*.82?vec4(1.,.72,.25,1.):vec4(.92,.92,.95,1.)):vec4(0.);
  float g=h*.86+(1.-a/(w*1.08))*h*.5; if(y<g) return y>g-h*.07?vec4(1.,.74,.28,1.):vec4(.42,.55,.82,1.); return vec4(0.);
}
float peak(float x){ float r=(nz(vec2(x*.0021,.37))-.5)*300.+(nz(vec2(x*.0071,.11))-.5)*70.+(nz(vec2(x*.022,.71))-.5)*18.; float a=abs(x);
  float h=1720.*exp(-pow(a/690.,1.12))+610.*exp(-pow(abs(x-980.)/360.,1.5))+720.*exp(-pow(abs(x+1130.)/400.,1.5))+430.*exp(-pow(abs(x-1950.)/520.,2.))+380.*exp(-pow(abs(x+2300.)/600.,2.))-150.+r*smoothstep(90.,420.,a); return a<175.?min(h,1330.):h; }
vec3 rock(vec2 p, float h, float hz, vec3 lit, vec3 shd, vec3 air){
  vec2 q=p*.00085; float e=.045; float n=fbmN(q*vec2(1.,.55)), nx=fbmN((q+vec2(e,.012))*vec2(1.,.55)); float sl=(nx-n)*9.*sign(uLightDir.x+.001)+.42+.30*sign(uLightDir.x)*clamp(p.x/500.,-1.,1.);
  float snow=smoothstep(-.12,.10,(p.y-560.)/900.+(n-.5)*1.5-.05), k=step(.34,sl)*.55+step(.62,sl)*.45; vec3 al=mix(vec3(.30,.27,.34),vec3(.94,.95,1.),step(.5,snow)); vec3 c=al*mix(shd,lit,k); return mix(c,air,hz); }
// the storm over the throne: a wheel of cloud as wide as the realm, that you see from the first step
void wheel(inout vec3 c, vec3 d){
  float s=uOly.x; if(d.y<.012||s<.01) return; float Hc=mix(1900.,760.,smoothstep(.35,1.,s))-uCam.y*.5; vec2 C=vec2(0.,mix(-3300.,-2350.,s)), w=uCam.xz+d.xz*(Hc/d.y), q=w-C; float r=length(q), R=mix(1250.,9500.,s*s); if(r>R*1.6) return;
  float a=1500./(r+330.)-uTime*.035, a2=1100./(r+260.)-uTime*.055; vec2 e=mat2(cos(a),sin(a),-sin(a),cos(a))*q, f=mat2(cos(a2),sin(a2),-sin(a2),cos(a2))*q; float n=fbmN(e*.00042), m=fbmN(f*.0012+.37), arm=.5+.5*sin(atan(e.y,e.x)*3.+r*.0011), k=n*.62+m*.38+arm*.13;
  float dn=smoothstep(.36,.60,k+.16*s)*smoothstep(R*1.5,R*.45,r)*smoothstep(110.,330.,r); float lit=clamp((k-.42)*3.2,0.,1.); vec3 g=mix(uAmb*.20+uZen*.25+vec3(.012,.014,.022),(uAmb*.62+uHor*.42+uSunCol*.06)*(1.-.45*s),lit*lit);
  float eye=exp(-abs(r-250.)/210.); g+=vec3(1.1,.85,.55)*eye*(.35+.5*s)*(.4+lit); float fl=uOfl.z*exp(-length(w-uOfl.xy)/mix(520.,900.,s))*(.25+1.6*lit*lit); g+=vec3(.75,.88,1.35)*fl*2.6; float far=1.-exp(-length(w-uCam.xz)/mix(9000.,5200.,s)); g=mix(g,uHor*.75,far*.8);
  c=mix(c,g,dn*smoothstep(.012,.07,d.y)*(.55+.45*s)); }
// a wall of sand as high as the mountains, rolling along the realm of Ares
void sandwall(inout vec3 c, vec3 d){
  float s=uOly.z; if(s<.01||abs(d.x)<.02) return; for(int i=0;i<2;i++){ float X=i==0?900.:430., t=(X-uCam.x*sign(d.x))/abs(d.x); vec2 p=vec2(uCam.z+d.z*t,uCam.y+d.y*t); float o=float(i)*.37+sign(d.x)*.21, e=smoothstep(-1150.,-690.,p.x)*smoothstep(-90.,-330.,p.x);
    vec2 u=p*.00062+vec2(uTime*.006+o,-uTime*.004); float n=fbmN(u), b=fbmN(u*2.6+vec2(uTime*.02,o)), h=(i==0?620.:360.)*e*(.55+.9*n); float body=smoothstep(h,h*.72,p.y+(b-.5)*190.)*step(1.,h); if(body<=0.) continue;
    float lit=clamp(.40+(b-fbmN(u*2.6+vec2(uTime*.02,o)+vec2(.03*sign(uLightDir.z),-.035)))*3.6,0.,1.); vec3 k=mix(vec3(.36,.17,.08)*(uAmb*.8+uSunCol*.10),vec3(1.05,.66,.34)*(uAmb*.5+uSunCol*.36),lit); c=mix(c,k,body*(i==0?.86:.72)*s*smoothstep(-.02,.02,d.y)); } }
void olympus(inout vec3 c, vec3 d){
  vec3 lt=uSunCol*.42+uAmb*.35, sh=uAmb*.62+uZen*.4, air=skyBase(normalize(vec3(d.x,.02,d.z))); float lamp=uNight*1.6+.25;
  if(d.z<-.02){
    float D=uCam.z+3300., t=D/-d.z; vec2 p=floor((uCam.xy+d.xy*t)/5.)*5.; p.y-=30.;
    float halo=exp(-length((p-vec2(0.,1520.))*vec2(1.,1.15))/420.); c+=(uSunCol*.10+vec3(1.,.62,.22)*(.5+uNight*.5))*halo*.85*(.85+.15*cos(atan(p.y-1480.,p.x)*18.+uTime*.05));
    float H=peak(p.x);
    vec4 T=temple(p-vec2(0.,1330.),140.,190.); if(T.a>.5) c=mix(T.rgb*(lt*1.15+sh*.4)+vec3(1.4,.8,.25)*lamp*(1.-step(.4,T.r))*.9,air,.10);
    for(int i=0;i<4;i++){ float s=i<2?-1.:1., f=float(i&1); vec2 o=vec2(s*(265.+f*190.),0.); o.y=peak(o.x)-14.; vec4 U=temple(p-o,62.-f*10.,96.-f*16.); if(U.a>.5) c=mix(U.rgb*(lt*1.1+sh*.4)+vec3(1.4,.8,.25)*lamp*(1.-step(.4,U.r))*.9,air,.13); }
    if(p.y<H){ c=rock(p,H,.13+.5*smoothstep(900.,60.,p.y),lt,sh,air);
      float w=0.; for(int i=0;i<4;i++){ float X=i==0?-150.:i==1?120.:i==2?330.:-420.; X+=(nz(vec2(p.y*.004,float(i)*.3))-.5)*70.; float top=i<2?1290.:peak(X)-120.; w=max(w,step(abs(p.x-X),6.+(top-p.y)*.006)*step(p.y,top)*(.6+.4*step(.4,nz(vec2(p.x*.05,p.y*.01+uTime*.05))))); } c=mix(c,(lt*.6+sh)*1.2,w*.8*smoothstep(100.,500.,p.y)+w*.1);
      float zz=abs(fract(p.y/210.)*2.-1.), rx=(zz-.5)*(1500.-p.y)*.62; if(abs(p.x-rx)<7.&&p.y<1310.) c+=vec3(1.5,.95,.35)*(.35+lamp)*(.55+.45*step(.5,fract(p.y*.05))); }
    if(uOfl.w>0.&&p.y>1500.&&p.y<3400.){ float o=0.; for(int i=0;i<4;i++){ float f=float(i); o+=(nz(vec2(p.y*(.0009+.0028*f*f),uOfl.w+f*.21))-.5)*(230./(1.+f*1.4)); } float w=abs(p.x-o*smoothstep(1520.,1900.,p.y)); c+=vec3(.8,.92,1.5)*(step(w,7.)*7.+exp(-w/60.)*.8)*uOfl.z; }
    if(uOly.x>.45) for(int i=0;i<2;i++){ float D3=uCam.z+2700.; if(D3<50.) break; vec2 f=(uCam.xy+d.xy*(D3/-d.z)); float X=(i==0?-1180.:1040.), y=clamp(f.y/1500.,0.,1.), wd=26.+y*y*y*420.+y*60., cx=X+sin(f.y*.0042+uTime*.35+float(i)*2.)*70.*(1.-y)+sin(f.y*.0013-uTime*.2)*60.; float u=(f.x-cx)/wd; if(abs(u)<1.25&&f.y>-20.){ float n=nz(vec2(u*.10+uTime*.11+f.y*.0008,f.y*.0011-uTime*.05+float(i)*.4)); float ed=1.-smoothstep(.72,1.2,abs(u)+(n-.5)*.7); vec3 k=mix(uAmb*.16+uZen*.2,uAmb*.75+uHor*.5,clamp((n-.38)*2.6+.25-.35*u,0.,1.)); k+=vec3(.7,.85,1.3)*uOfl.z*.6*n; c=mix(c,k,ed*.9*smoothstep(.45,.85,uOly.x)); } }
    // nearer hills with small sanctuaries
    float D2=uCam.z+2350.; t=D2/-d.z; p=floor((uCam.xy+d.xy*t)/4.)*4.; float a=abs(p.x), h2=smoothstep(170.,900.,a)*(190.+260.*nz(vec2(p.x*.0019,.83)))+(nz(vec2(p.x*.012,.4))-.5)*60.*smoothstep(150.,400.,a)-20.;
    float ci=floor(p.x/420.), cx=(ci+.5)*420.; float hc=smoothstep(170.,900.,abs(cx))*(190.+260.*nz(vec2(cx*.0019,.83)))+(nz(vec2(cx*.012,.4))-.5)*60.-26.; if(abs(cx)>300.){ vec4 V=temple(p-vec2(cx,hc),44.,62.); if(V.a>.5) c=mix(V.rgb*(lt+sh*.4)+vec3(1.4,.8,.25)*lamp*(1.-step(.4,V.r)),air,.18); }
    if(p.y<h2) c=rock(p*1.9+700.,h2,.24+.4*smoothstep(260.,0.,p.y),lt*vec3(.8,.92,.72),sh,air);
  }
  if(abs(d.x)>.06){ // the ranges behind the cliffs, left and right
    for(int i=0;i<2;i++){ float X=i==0?1700.:950., t=(X-uCam.x*sign(d.x))/abs(d.x); vec2 p=floor(vec2(uCam.z+d.z*t,uCam.y+d.y*t)/5.)*5.; float o=sign(d.x)*13.+float(i)*5., q=nz(vec2(p.x*.00016,o*.31)), h=(i==0?300.:40.)+(i==0?900.:560.)*(1.-abs(q-.5)*2.6)*(.55+.45*nz(vec2(p.x*.0005,o*.7)))+(nz(vec2(p.x*.0011,o))-.5)*(i==0?240.:150.)+(nz(vec2(p.x*.0055,o))-.5)*34.; if(p.y<h) c=rock(vec2(p.x*sign(d.x)+o*300.,p.y+(i==0?0.:150.)),h,(i==0?.42:.20)+.35*smoothstep(260.,0.,p.y),lt,sh,air); }
  }
  for(int i=0;i<2;i++){ // sanctuaries on pillars of rock, far out on both sides
    float X=i==0?1500.:820., t=(X-uCam.x*sign(d.x))/max(abs(d.x),.001); vec2 p=floor(vec2(uCam.z+d.z*t+float(i)*137.,uCam.y+d.y*t)/3.)*3.; float cw=i==0?520.:760., id=floor(p.x/cw)+sign(d.x)*31.+float(i)*7., r=hash12(vec2(id,3.)), r2=hash12(vec2(id,9.));
    if(abs(d.x)<.12||r<.22) continue; float u=mod(p.x,cw)-cw*(.35+.3*r2), top=90.+r*300., w=46.+r2*40.; float hz=i==0?.42:.24; vec2 q=vec2(u,p.y-top);
    if(p.y<top){ float ww=w*(1.12+.5*pow(clamp(1.-p.y/top,0.,1.),2.)-.30*smoothstep(0.,.35,1.-p.y/top)+(nz(vec2(p.y*.013,id*.17))-.5)*.5); if(abs(u)<ww){ c=rock(vec2(u*3.+id*97.,p.y*1.2+500.),top,hz,lt,sh,air); if(p.y>top-9.) c=mix(vec3(.36,.52,.24)*(lt+sh*.5),air,hz); } }
    else { vec4 V=temple(q,w*.86,w*1.15); if(V.a>.5) c=mix(V.rgb*(lt*1.05+sh*.4)+vec3(1.4,.8,.25)*lamp*(1.-step(.4,V.r))*.9,air,hz); }
  }
}
// ---- the Last Horizon: a sky that broke like a window. In some of the pieces the old skies still hang
uniform vec4 uHz;
void shattered(inout vec3 c, vec3 d){
  float dawn=uHz.y; vec3 Q=d*vec3(2.9,3.7,2.9)+vec3(7.3,2.1,4.4), g=floor(Q), f=fract(Q); float m1=9., m2=9.; vec3 id=vec3(0.), e1=vec3(0.);
  for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 k=vec3(x,y,z), h=g+k; vec3 o=vec3(hash13(h),hash13(h+17.3),hash13(h+41.7)); vec3 q=k+o-f; float l=dot(q,q); if(l<m1){ m2=m1; m1=l; id=h; e1=q; } else if(l<m2) m2=l; }
  float ed=sqrt(m2)-sqrt(m1), r=hash13(id+3.7), r2=hash13(id+9.1); vec3 v=normalize(d+(vec3(r,r2,hash13(id+5.))-.5)*.34); float up=smoothstep(-.42,-.12,d.y), keep=step(.44-.5*(nz(id.xz*.13+id.y*.07)-.5),r2)*up*(1.-smoothstep(.80,.97,dot(d,uSunDir)));
  // behind the glass: nothing, and a few stars that are left
  float n=fbmN(d.xz/(abs(d.y)+.4)*.055+uTime*.0005), w=fbmN(vec2(atan(d.z,d.x)*.42,d.y*.7)+.2); vec3 b=c+(vec3(.34,.07,.42)*smoothstep(.46,.78,n)+vec3(.05,.20,.42)*smoothstep(.5,.82,w)+vec3(.5,.2,.08)*smoothstep(.62,.9,w)*.7)*.62; vec3 sq=floor(d*150.); float s=hash13(sq); vec3 sf=fract(d*150.)-.5; b+=step(.9958,s)*step(max(abs(sf.x),max(abs(sf.y),abs(sf.z))),.40)*(.7+.5*sin(uTime*1.4+s*900.))*mix(vec3(.75,.85,1.),vec3(1.,.8,.55),fract(s*97.))*1.5;
  // in it: skies
  float y=clamp(v.y*.5+.5,0.,1.), cl=smoothstep(.50,.72,fbmN(v.xz/(abs(v.y)+.3)*.06+r*3.+uTime*.0012)); vec3 k; float t=r*6.;
  if(t<1.) k=mix(mix(vec3(.62,.80,.98),vec3(.13,.36,.86),y),vec3(1.),cl*.8); else if(t<2.) k=mix(vec3(1.25,.36,.10),vec3(.16,.03,.04),y)+vec3(1.4,.45,.1)*cl*.6; else if(t<3.) k=mix(mix(vec3(1.05,.74,.42),vec3(.26,.40,.85),y),vec3(1.1,.95,.8),cl*.8); else if(t<4.) k=mix(vec3(.34,.10,.46),vec3(.03,.02,.08),y)+vec3(.05,.42,.36)*cl*.7; else if(t<5.) k=mix(vec3(.95,.62,.72),vec3(.24,.18,.62),y)+vec3(.9,.6,.25)*cl*.5; else k=mix(vec3(1.15,.62,.26),vec3(.16,.20,.52),y)+vec3(.9,.7,.5)*cl*.5;
  float sh=.62+.5*r+.35*pow(max(dot(normalize(e1+.001),vec3(.3,.9,.2)),0.),2.); k*=sh*mix(.26,.62,smoothstep(.02,.30,ed+.12*r)); c=mix(b,k,keep*(.95-.18*smoothstep(.0,.6,ed)));
  // the breaks. Light gets in there
  float cl2=.25+.9*nz(d.xy*.9+d.zx*.7), cr=smoothstep(.06,.0,ed)*up*cl2, fine=smoothstep(.013,.0,ed)*cl2; c+=(vec3(1.7,1.1,.65)*fine*1.5+vec3(.62,.30,.55)*cr*.5)*(.55+.45*sin(uTime*.5+r*20.))*up; { vec3 X=normalize(vec3(r-.5,r2-.5,.35)); float st=dot(d,X)*9.+r*7.; c+=keep*vec3(.5,.55,.7)*.10*smoothstep(.62,.66,fract(st))*smoothstep(.90,.86,fract(st))*step(.5,hash12(vec2(floor(st),r*9.))); }
  // far below everything is running out
  if(d.y<-.03){ float H0=uCam.y+520.; vec2 q=uCam.xz+d.xz*(H0/-d.y); float R=length(q), a=atan(q.y,q.x); float sw=a*1.+5200./(R+420.)-uTime*.05; vec2 e=vec2(cos(sw),sin(sw))*R; float p=fbmN(e*.00034), p2=fbmN(e*.0011+.4), arm=.5+.5*sin(sw*3.+R*.0009); float dn=smoothstep(.42,.86,p*.6+p2*.3+arm*.26); vec3 z=mix(vec3(2.1,.85,.25),vec3(.36,.09,.52),smoothstep(260.,1700.,R)); z=mix(z,vec3(.05,.10,.36),smoothstep(1500.,4200.,R)); float hole=smoothstep(90.,330.,R); c=mix(c,vec3(.006,.004,.016),smoothstep(-.03,-.3,d.y)*.9); c+=z*dn*hole*smoothstep(-.03,-.22,d.y)*.95+vec3(2.6,1.5,.7)*exp(-abs(R-250.)/70.)*.8*smoothstep(-.03,-.3,d.y); }
  // when it is all over: one morning, over all of it
  if(dawn>.001){ vec3 S=normalize(vec3(0.,100.,0.)-uCam); float s2=max(dot(d,S),0.), h=1.-abs(d.y); vec3 a=mix(vec3(.16,.34,.78),vec3(1.25,.80,.46),pow(h,3.))+vec3(1.6,1.05,.55)*pow(s2,6.)*.6; float q=smoothstep(.48,.74,fbmN(d.xz/(abs(d.y)+.22)*.05+uTime*.0008)); a=mix(a,vec3(1.5,1.2,.98),q*.7); a+=vec3(1.3,1.,.7)*fine*.35; c=mix(c,a,dawn); }
}
void main(){
  vec4 p=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(p.xyz/p.w-uCam);
  vec3 c=skyBase(d);
  float up=smoothstep(-.02,.12,d.y);
  bool open=uDim<.5||(uDim>1.5&&uDim<2.5)||(uDim>4.5&&uDim<5.5);
  if(uNight>.01&&open){ // stars and moon, drawn on a pixel grid
    vec3 q=d; float a=uTime*.004; q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz; vec3 g=floor(q*150.); float s=hash13(g); vec3 f=fract(q*150.)-.5;
    float st=step(.9965,s)*step(max(abs(f.x),max(abs(f.y),abs(f.z))),.42); c+=st*uNight*up*(.6+.6*sin(uTime*2.+s*900.))*mix(vec3(.7,.8,1.),vec3(1.,.85,.6),fract(s*97.))*1.6;
    float mw=smoothstep(.45,.8,fbmN(q.xz/(abs(q.y)+.35)*.12+.3))*exp(-abs(dot(q,normalize(vec3(.5,.3,.8))))*3.5); c+=vec3(.13,.12,.24)*mw*uNight*up;
    vec3 M=-uSunDir, U=normalize(cross(M,vec3(0,0,1))), W=cross(U,M); vec2 mp=vec2(dot(d,U),dot(d,W))/(.055+.085*uBlood); if(dot(d,M)>0.&&max(abs(mp.x),abs(mp.y))<1.){ vec2 k=floor(mp*8.)/8.; float cr=nz(k*.21+.3); c=mix(c,mix(vec3(.95,.97,1.1),vec3(1.15,.1,.05),uBlood)*(1.05+.7*cr)*1.5,uNight*up*step(length(k+.06),.98)); }
    c+=mix(vec3(.35,.42,.6)*pow(max(dot(d,M),0.),60.)*.35,vec3(.95,.07,.03)*(pow(max(dot(d,M),0.),26.)*.55+pow(max(dot(d,M),0.),5.)*.09),uBlood)*uNight;
    if(uAurora>.01&&d.y>.1){ float acc=0.; vec3 ac=vec3(0.); for(int i=0;i<14;i++){ float h=1.+(float(i)+hash12(gl_FragCoord.xy))*.115; vec2 u=d.xz/d.y*h; float n=nz(u*.035+vec2(uTime*.002,0.)); float r=smoothstep(.07,0.,abs(n-.5)); ac+=mix(vec3(.05,.9,.45),vec3(.55,.15,.9),float(i)/14.)*r*(1.-float(i)/14.)*.7; } c+=ac*.16*uAurora*uNight*smoothstep(.12,.5,d.y); }
  }
  if(open){ vec3 S=uSunDir, U=normalize(cross(S,vec3(0,0,1))), W=cross(U,S); vec2 sp=vec2(dot(d,U),dot(d,W))/.05; if(dot(d,S)>0.) c+=uSunCol*(1.-smoothstep(.72,1.,max(abs(sp.x),abs(sp.y))))*7.*step(0.,d.y+.02); }
  else if(uDim>5.5) shattered(c,d);
  else if(uDim>3.5){ // The Unwritten: a broken halo around the first sun, and lines of a story nobody has read yet
    vec3 S=uSunDir, U=normalize(cross(S,vec3(0,1,0))), W=cross(U,S); vec2 e=vec2(dot(d,U),dot(d,W)); float r=length(e), an=atan(e.y,e.x), g=max(dot(d,S),0.), hi=smoothstep(.04,.5,d.y);
    float n=fbmN(d.xz/(abs(d.y)+.35)*.07+uTime*.0007), m=fbmN(d.xz/(abs(d.y)+.35)*.045-uTime*.0004+.3); c+=(vec3(.42,.12,.52)*smoothstep(.48,.8,n)+vec3(.08,.2,.55)*smoothstep(.5,.8,m))*hi*.55;
    vec3 q=floor(d*150.), f=fract(d*150.)-.5; float s=hash13(q); c+=step(.9955,s)*step(max(abs(f.x),max(abs(f.y),abs(f.z))),.42)*hi*(.7+.5*sin(uTime*1.7+s*900.))*mix(vec3(.75,.8,1.),vec3(1.,.82,.5),fract(s*97.))*1.5;
    { float la=atan(d.z,d.x)*46., lb=asin(clamp(d.y,-1.,1.))*62.+sin(atan(d.z,d.x)*3.)*2.2; vec2 cell=floor(vec2(la,lb)), u=fract(vec2(la,lb)); float row=mod(cell.y,3.), on=step(row,.5)*step(.3,hash12(floor(vec2(cell.x/5.,cell.y))+3.)); vec2 px=floor(u*vec2(4.,5.)); float ink=step(.5,hash12(cell*7.3+px*1.7))*step(px.x,2.5)*step(px.y,3.5)*step(.18,hash12(cell+9.)); float wv=.35+.65*smoothstep(-.2,1.,sin(uTime*.12-cell.x*.05+cell.y*.4)); c+=vec3(1.,.72,.3)*ink*on*wv*smoothstep(.16,.42,d.y)*(1.-smoothstep(.93,1.,d.y))*.30; }
    if(dot(d,S)>0.){ float sg=hash12(vec2(floor((an+3.1416)*3.5),2.)); float R1=smoothstep(.012,.0,abs(r-.40)-.006)*step(.2,sg), R2=smoothstep(.006,.0,abs(r-.46)-.001), T=step(.44,r)*step(r,.48)*step(.86,cos(an*36.)), R3=smoothstep(.02,.0,abs(r-.27)-.002)*step(-.3,sin(an*3.+uTime*.05)); c+=vec3(1.9,1.25,.45)*(R1*1.3+R2*.7+T*.9+R3*.6); vec2 k=floor(e*200.)/200.; float z=length(k); c+=vec3(3.4,2.5,1.4)*(1.-smoothstep(.062,.068,z))*2.2; c+=vec3(1.5,.95,.4)*step(z,.12)*step(.1,z)*1.1; float ray=pow(max(cos(an*8.),0.),40.); c+=vec3(1.3,.8,.3)*ray*smoothstep(.27,.1,r)*step(.12,r); }
    c+=vec3(1.1,.62,.25)*pow(g,9.)*.45; }
  else if(uDim>2.5){ // the Hollow: a black sun that never sets
    vec3 S=uSunDir, U=normalize(cross(S,vec3(0,0,1))), W=cross(U,S); vec2 e=vec2(dot(d,U),dot(d,W))/.13; float r=length(e), g=max(dot(d,S),0.);
    float n=fbmN(d.xz/(abs(d.y)+.3)*.09+uTime*.0009), m=fbmN(d.xz/(abs(d.y)+.3)*.05-uTime*.0006+.4); c+=(vec3(.42,.05,.5)*smoothstep(.45,.8,n)+vec3(.02,.4,.36)*smoothstep(.5,.82,m))*up*.75;
    float st=step(.9972,hash13(floor(d*140.))); c+=st*up*vec3(.8,.75,1.)*1.1;
    if(dot(d,S)>0.){ float an=atan(e.y,e.x), ray=.65+.35*sin(an*9.+uTime*.12)*sin(an*5.-uTime*.09); c+=vec3(1.5,.55,1.35)*exp(-max(r-1.,0.)*(3.2-1.4*ray))*1.5+vec3(1.,.9,.95)*exp(-abs(r-1.)*22.)*2.4; vec2 k=floor(e*10.)/10.; c=mix(c,vec3(.004,.002,.008),step(length(k+.05),.98)); }
    c+=vec3(.5,.12,.5)*pow(g,7.)*.28; }
  else { float n=fbmN(d.xz/(max(d.y,.02)+.2)*.06+uTime*.0008); c+=vec3(1.1,.28,.05)*smoothstep(.5,.75,n)*up*.55; float e=step(.9975,hash13(floor(d*110.+vec3(0.,-uTime*.35,0.)))); c+=vec3(1.6,.5,.12)*e*up; }
  bool oly=uDim>4.5&&uDim<5.5; if((uDim>1.5&&uDim<2.5||oly)&&d.y<.02){ // Skyreach: an ocean of cloud below you
    float h=-d.y; vec2 p=d.xz/(h+.05)*.05+uCam.xz*.0009+vec2(uTime*.0012,0.); float n=fbmN(p), n2=fbmN(p+uLightDir.xz*.03), lit=clamp(.6+(n-n2)*4.,0.,1.); vec3 f=mix(uAmb*.9+uHor*.2,uSunCol*.5+uHor*.42,lit); c=mix(c,f,smoothstep(-.02,.13,h)*smoothstep(.12,.45,n+.25)); }
  vec4 k=clouds(d); c=mix(c,k.rgb,k.a); if(oly){ wheel(c,d); vec3 c0=c; olympus(c,d); c=mix(c,skyBase(normalize(vec3(d.x,.02,d.z))),uOly.y*(.80-.45*smoothstep(.1,.6,d.y))); sandwall(c,d); float m=smoothstep(-.012,.006,d.y); c=mix(c0,c,m); float bk=fbmN(vec2(atan(d.x,-d.z)*1.3+uTime*.0012,d.y*5.)); c=mix(c,uSunCol*.34+uHor*.5+uAmb*.15,smoothstep(.46,.78,bk+.12-abs(d.y-.01)*5.)*.62*smoothstep(-.03,.0,d.y)); }
  if(uUnder>.5) c=uUnder>1.5?vec3(1.6,.36,.04):vec3(.03,.16,.24)*(.12+max(uSunDir.y,0.)*1.4);
  else c=mix(c,vec3(.012,.014,.02),uCave);
  oC=vec4(safe(c),1.);
}`;

// creatures, items, particles: boxes with procedural pixel patterns
export const ENT_VS = COMMON + `
in vec3 position; in vec3 normal; in vec3 lp; in vec4 cA; in vec4 cB; in vec4 mt;
uniform mat4 uBones[40]; uniform mat4 uModel; uniform mat4 uLVP; uniform float uShadowPass; uniform mat4 viewMatrix; uniform mat4 projectionMatrix;
out vec3 vW; out vec3 vN; out vec3 vP; out vec4 vA; out vec4 vB; flat out int vPat; flat out float vSeed; out vec3 vNL;
void main(){ mat4 m=uModel*uBones[int(mt.x)]; vec4 w=m*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(m)*normal); vNL=normal; vP=lp; vA=cA; vB=cB; vPat=int(mt.y); vSeed=mt.z;
  gl_Position=uShadowPass>.5?uLVP*w:projectionMatrix*viewMatrix*w; }`;
export const ENT_FS = COMMON + SHADOW_FN + `uniform float uHeld;` + LIGHT + `
uniform sampler2DArray uTex; uniform sampler2DArray uMat; uniform vec4 uLt; uniform vec4 uTint; uniform float uFade; uniform float uRim;
in vec3 vW; in vec3 vN; in vec3 vP; in vec4 vA; in vec4 vB; flat in int vPat; flat in float vSeed; in vec3 vNL; out vec4 oC;
void main(){
  vec3 g=floor(vP+vNL*-.02); float r=hash13(g+vSeed*7.13); float r2=hash13(floor(g*.5)+vSeed*3.7+9.);
  if(uFade>0.&&hash13(floor(vW*16.))<uFade) discard;
  vec3 a=vA.rgb,b=vB.rgb; float em=vA.a, gl=.05; vec3 c=a; float bump=1.;
  if(vPat==0){ c=mix(a,b,step(.72,r)); c*=.9+.2*r2; }                                         // speckle
  else if(vPat==1){ float s=hash13(vec3(g.x+g.z*3.,floor(g.y*.34+r*.8),vSeed)); c=mix(a,b,s); c*=.86+.24*r; }  // fur
  else if(vPat==2){ vec3 q=mod(g,4.); float e=step(q.y,.5)+step(mod(g.x+floor(g.y*.25)*2.+g.z,4.),.5); float tr=step(5.5,mod(g.y,7.)); c=mix(a,b,tr*.75); c*=1.-.16*clamp(e,0.,1.)*(1.-tr); c*=.92+.16*r; gl=.6; } // plate
  else if(vPat==3){ float s=hash13(vec3(g.x+g.z,vSeed,1.)); c=mix(a,b,step(.55,s*.6+r*.4)); c*=.85+.25*r; } // bark / hair strands
  else if(vPat==4){ float k=hash13(floor((g+vec3(0.,floor(g.x*.5),0.))*.34)+vSeed); float e=step(.8,k*.5+r*.5); c=mix(a,b,e); em=mix(0.,em,e); c*=.85+.25*r; } // glowing cracks
  else if(vPat==5){ c=mix(a,b,step(mod(g.y,3.),.5)); c*=.9+.18*r; }                               // rib / cloth bands
  else if(vPat==6){ c=mix(a,b,.5+.5*sin(g.x*1.3+g.y*.9+uTime*3.+g.z)); c*=.8+.4*r; }                // living glow
  else if(vPat==7){ float s=step(.5,fract((g.y+floor(g.x*.5))*.25)); c=mix(a,b,s); c*=.88+.22*r; gl=.35; } // scales
  else if(vPat==8){ c=a; gl=b.r; }                                                         // item pixel
  if(vPat==9){ vec4 t=texture(uTex,vec3(vP.xy,vP.z)); if(t.a<.4) discard; vec4 m=texture(uMat,vec3(vP.xy,vP.z)); c=t.rgb/max(t.a,.5); em=m.z; gl=m.w; }
  c=pow(c,vec3(2.2)); if(uTint.a<0.){ float q=dot(c,vec3(.4,.45,.15)); c=mix(c,uTint.rgb*(.015+q*sqrt(q)*.8),-uTint.a); } else c=mix(c,uTint.rgb,uTint.a); vec3 N=normalize(vN);
  if(vPat<8){ N=normalize(N+(vec3(r,r2,hash13(g+3.))-.5)*.28); }
  vec3 o=lit(c,N,normalize(vN),vW,uLt,1.,em,gl,0.);
  vec3 V=normalize(uCam-vW); o+=uTint.rgb*max(uTint.a,0.)*.7; if(uTint.a<0.) o+=uTint.rgb*(.015+.8*pow(clamp(1.-dot(N,V),0.,1.),3.5)); o+=(uAmb*.5*uLt.a+vec3(.04))*pow(clamp(1.-dot(N,V),0.,1.),3.)*uRim; if(vPat<8) o+=c*(uAmb*uNight*1.1*uLt.a+vec3(.016,.019,.026)*(uCave+uNight*.6))*(.7+.3*dot(N,V));
  oC=vec4(safe(applyFog(o,vW)),1.);
}`;
export const ENT_SH_FS = `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTex; in vec3 vP; flat in int vPat; out vec4 o; void main(){ if(vPat==9&&textureLod(uTex,vP,0.).a<.4) discard; o=vec4(1.); }`;

export const PART_VS = COMMON + `
in vec3 position; in vec3 normal; in vec4 iP; in vec4 iC; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vN; out vec4 vC; out vec3 vW;
void main(){ float a=iP.x*3.+uTime*2.; float c=cos(a),s=sin(a); vec3 p=position; p.xz=mat2(c,s,-s,c)*p.xz; vN=normal; vC=iC; vW=iP.xyz+p*iP.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const PART_FS = COMMON + `in vec3 vN; in vec4 vC; in vec3 vW; out vec4 oC;
void main(){ vec3 a=pow(vC.rgb,vec3(2.2)); vec3 c=vC.a>.5?a*(2.+vC.a*3.):a*(uAmb*(1.-uCave)+uSunCol*.5*max(dot(vN,uLightDir),0.)*(1.-uCave)+.12+vC.a*2.); oC=vec4(safe(applyFog(c,vW)),1.); }`;

// weapon trails: k.x along the streak (0 old, 1 fresh), k.y across the blade (0 hilt, 1 tip)
export const TRAIL_VS = COMMON + `in vec3 position; in vec2 k; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec2 vK; out vec3 vW; void main(){ vK=k; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const TRAIL_FS = COMMON + `uniform vec4 uCol; uniform float uFp; uniform sampler2D uDepth; in vec2 vK; in vec3 vW; out vec4 oC;
void main(){ if(uFp<.5){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z+.00002) discard; } vec2 q=floor(vK*vec2(26.,14.))/vec2(26.,14.); float n=hash12(q*91.+floor(uTime*24.)); float a=pow(q.x,1.6)*(.12+.88*smoothstep(.1,1.,q.y))*(.65+.35*n); a+=smoothstep(.86,.97,q.y)*q.x*.9; oC=vec4(uCol.rgb*(1.+q.x*1.6),a*uCol.a); }`;

// telegraph rings and shockwaves on the ground
export const RING_VS = COMMON + `in vec3 position; uniform mat4 uModel; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec2 vP; out vec3 vW; void main(){ vP=position.xz; vec4 w=uModel*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const RING_FS = COMMON + `uniform vec4 uCol; uniform float uT; uniform float uR; uniform float uMode; uniform sampler2D uDepth; in vec2 vP; in vec3 vW; out vec4 oC;
void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z+.00002) discard; vec2 q=(floor(vP*uR*16.)+.5)/(uR*16.); float l=length(q); if(l>1.) discard; float a;
  if(uMode<.5) a=smoothstep(.9,.98,l)+.22*step(l,uT)+.7*smoothstep(uT-.05,uT,l)*step(l,uT); else a=smoothstep(.72,.95,l)*(1.-uT);
  a*=.75+.25*hash12(floor(vP*uR*16.)); oC=vec4(uCol.rgb*uCol.a*3.,clamp(a,0.,1.)); }`;

export const FS_VS = `in vec3 position; out vec2 vUV; void main(){ vUV=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }`;
export const COPY_FS = `precision highp float; uniform sampler2D uA; in vec2 vUV; out vec4 o; void main(){ o=texture(uA,vUV); }`;

export const RAYS_FS = COMMON + SHADOW_FN + `
in vec2 vUV; uniform sampler2D uDepth; uniform mat4 uInvVP; uniform float uRayAmt; out vec4 oC;
void main(){
  float z=texture(uDepth,vUV).r; vec4 p=uInvVP*vec4(vec3(vUV,z)*2.-1.,1.); vec3 w=p.xyz/p.w; vec3 v=w-uCam; float l=min(length(v),72.); vec3 d=v/max(length(v),.0001);
  float j=hash12(gl_FragCoord.xy+fract(uTime)*61.); float acc=0.; const int N=14;
  for(int i=0;i<N;i++){ vec3 q=uCam+d*l*(float(i)+j)/float(N); vec4 a=uSM1*vec4(q,1.); vec3 s=a.xyz*.5+.5; float sh=max(abs(a.x),abs(a.y))<.98?texture(uSh1,vec3(s.xy,s.z-.001)):1.; acc+=sh*exp(-max(q.y-60.,0.)*.03); }
  float g=max(dot(d,uLightDir),0.); float ph=.012+.8*pow(g,9.);
  oC=vec4(safe(uSunCol*acc/float(N)*ph*l/72.*uRayAmt),1.);
}`;

export const DOWN_FS = `precision highp float; uniform sampler2D uA; uniform vec2 uPx; uniform float uTh; in vec2 vUV; out vec4 o;
vec3 S(vec2 u){ return min(max(vec3(0.),texture(uA,u).rgb),vec3(400.)); }
void main(){ vec3 c=S(vUV)*.25; c+=(S(vUV+uPx*vec2(1,1))+S(vUV+uPx*vec2(-1,1))+S(vUV+uPx*vec2(1,-1))+S(vUV+uPx*vec2(-1,-1)))*.1875;
  if(uTh>0.){ c=min(c,vec3(16.)); float l=max(c.r,max(c.g,c.b)),k=clamp(l-uTh*.75,0.,uTh*.5); k=k*k/(uTh+.001); c*=max(k,l-uTh)/max(l,.001); } o=vec4(c,1.); }`;
export const UP_FS = `precision highp float; uniform sampler2D uA; uniform sampler2D uB; uniform vec2 uPx; uniform float uK; in vec2 vUV; out vec4 o;
void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture(uA,vUV+uPx*vec2(i,j)).rgb*(i==0?2.:1.)*(j==0?2.:1.); o=vec4(texture(uB,vUV).rgb+c/16.*uK,1.); }`;

export const FINAL_FS = `precision highp float; uniform sampler2D uA; uniform sampler2D uBloom; uniform sampler2D uRays; uniform float uExp; uniform vec3 uFlash; uniform float uHurt; uniform float uDesat; uniform float uTime; uniform vec2 uRes; uniform float uWob; uniform float uGam; uniform float uGl; in vec2 vUV; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 uv=vUV; if(uWob>0.) uv+=vec2(sin(uv.y*22.+uTime*2.),cos(uv.x*18.+uTime*1.7))*.0025*uWob;
  vec3 c=max(vec3(0.),texture(uA,uv).rgb); vec2 p=1.5/uRes; vec3 r=(texture(uRays,uv+p*vec2(2,1)).rgb+texture(uRays,uv+p*vec2(-1,2)).rgb+texture(uRays,uv+p*vec2(-2,-1)).rgb+texture(uRays,uv+p*vec2(1,-2)).rgb)*.25;
  c+=r+texture(uBloom,uv).rgb*uGl; c*=uExp;
  c=aces(c*.52); c=pow(c,vec3(1./2.2));
  { float m=max(c.r,max(c.g,c.b)); c=min(vec3(1.),c*(pow(m+1e-4,1./uGam)/(m+1e-4))); }
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06*(1.-uDesat)); c=mix(c,c*c*(3.-2.*c),.35);
  vec2 q=vUV-.5; float vg=dot(q,q); c*=1.-vg*.26; c=mix(c,vec3(.55,.02,.02),uHurt*smoothstep(.06,.5,vg)); c+=uFlash;
  float dn=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); o=vec4(c+(dn-.5)/255.,l); }`;
// The last step: from the drawn picture to the real pixels of the screen.
// Only outlines (jumps in depth) are smoothed. Block pixels are left alone and then sharpened, more so when the picture has to be enlarged.
export const SHARP_FS = `precision highp float; uniform sampler2D uA; uniform highp sampler2D uDepth; uniform vec2 uPx; uniform vec2 uNF; uniform float uUp; in vec2 vUV; out vec4 o;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float D(ivec2 p){ float z=texelFetch(uDepth,p,0).r; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
vec3 T(vec2 u){ return texture(uA,u).rgb; }
void main(){ vec2 s=vUV/uPx; ivec2 hi=ivec2(1./uPx+.5)-1, p=clamp(ivec2(s),ivec2(0),hi);
  float m=D(p),dl=D(clamp(p-ivec2(1,0),ivec2(0),hi)),dr=D(clamp(p+ivec2(1,0),ivec2(0),hi)),dd=D(clamp(p-ivec2(0,1),ivec2(0),hi)),du=D(clamp(p+ivec2(0,1),ivec2(0),hi));
  vec3 c;
  if(uUp>1.01){ // enlarge with a sharp curve instead of a soft one
    vec2 q=floor(s-.5)+.5,f=s-q,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(q-1.)*uPx,b=(q+w2/w)*uPx,e=(q+2.)*uPx;
    vec3 t=T(vec2(b.x,a.y))*(w.x*w0.y)+T(vec2(a.x,b.y))*(w0.x*w.y)+T(b)*(w.x*w.y)+T(vec2(e.x,b.y))*(w3.x*w.y)+T(vec2(b.x,e.y))*(w.x*w3.y);
    c=clamp(t/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.,1.); }
  else c=T(vUV);
  vec3 l=T(vUV-vec2(uPx.x,0.)),r=T(vUV+vec2(uPx.x,0.)),d=T(vUV-vec2(0.,uPx.y)),u=T(vUV+vec2(0.,uPx.y));
  float e=max(abs(dl+dr-2.*m),abs(dd+du-2.*m));
  if(e>.06*min(m,min(min(dl,dr),min(dd,du)))+.02){ // an outline: smooth the steps
    float lm=L(c),a=L(T(vUV+vec2(-1,-1)*uPx)),b=L(T(vUV+vec2(1,-1)*uPx)),f=L(T(vUV+vec2(-1,1)*uPx)),g=L(T(vUV+uPx)); float mn=min(lm,min(min(a,b),min(f,g))),mx=max(lm,max(max(a,b),max(f,g)));
    if(mx-mn>max(.05,mx*.12)){ vec2 v=vec2(-((a+b)-(f+g)),(a+f)-(b+g)); float k=1./(min(abs(v.x),abs(v.y))+max((a+b+f+g)*.03125,.0078)); v=clamp(v*k,-6.,6.)*uPx;
      vec3 A=.5*(T(vUV-v/6.)+T(vUV+v/6.)),B=A*.5+.25*(T(vUV-v*.5)+T(vUV+v*.5)); float lb=L(B); o=vec4(lb<mn||lb>mx?A:B,1.); return; } }
  vec3 n=min(c,min(min(l,r),min(d,u))),x=max(c,max(max(l,r),max(d,u))); vec3 w=-sqrt(clamp(min(n,1.-x)/max(x,vec3(.004)),0.,1.))*(uUp>1.01?.17:.09);
  o=vec4(clamp((c+(l+r+d+u)*w)/(1.+4.*w),0.,1.),1.); }`;

// rain, snow, sand and embers. Every drop lives on the graphics chip: its place follows from uPo, and uRoof (the height of the highest thing in every column around you) stops it at roofs and leaves
export const PRE_VS = COMMON + `in vec3 position; in vec4 iB; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; uniform sampler2D uRoof; uniform vec3 uPo; uniform vec3 uPv; uniform vec4 uPs; uniform vec3 uPb; out vec2 vK; out vec3 vW; out float vA; flat out int vS;
float roof(vec2 p){ return texelFetch(uRoof,ivec2(mod(floor(p),64.)),0).r; }
void main(){
  vec3 p; vec3 ax; vec3 sd; float w=uPs.x,l=uPs.y; vS=0; vA=1.; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), Up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  if(uPs.w<.5&&uPv.y<-15.&&iB.w<.17){ // a drop bursting on whatever it hit
    float t=uTime*2.1+iB.y*9., c=floor(t), f=fract(t); vec2 q=fract(iB.xz*vec2(7.13,5.31)+vec2(c*.6180,c*.7548)); p.xz=uCam.xz+(q-.5)*26.; p.y=roof(p.xz)+.03; vS=1; if(abs(p.y-uCam.y)>16.) vA=0.; vA*=1.-f; w=.07+.12*f; l=.05+.07*sin(f*3.14); ax=vec3(0,1,0); sd=R; p.y+=l*.5; }
  else {
    float k=iB.w<.45?.75:iB.w<.75?1.:1.25; p=uCam+mod(iB.xyz*uPb+uPo*k-uCam,uPb)-uPb*.5; p.y+=uPb.y*.14; p.xz+=vec2(sin(uTime*1.3+iB.w*40.),cos(uTime*1.1+iB.x*50.))*uPs.z;
    if(p.y-l*.5<roof(p.xz)) vA=0.;
    if(l>w*1.3){ ax=normalize(uPv); sd=normalize(cross(ax,normalize(uCam-p)+vec3(1e-4))); } else { ax=Up; sd=R; w*=.6+.8*iB.w; l*=.6+.8*iB.w; }
  }
  float d=distance(p,uCam); vA*=smoothstep(.7,2.2,d)*(1.-smoothstep(uPb.x*.38,uPb.x*.5,d)); w*=1.+d*.035; vW=p+sd*position.x*w+ax*position.y*l; vK=position.xy+.5; gl_Position=vA<=.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const PRE_FS = COMMON + `uniform sampler2D uDepth; uniform vec4 uPc; uniform vec4 uPs; in vec2 vK; in vec3 vW; in float vA; flat in int vS; out vec4 oC;
void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z) discard; float a=uPc.a*vA; if(vS==1){ if(abs(vK.x-.5)<.26) discard; a*=1.25; } else if(uPs.w<.5) a*=.35+.65*vK.y;
  vec3 c=uPs.w>1.5?uPc.rgb:uPc.rgb*(uAmb*1.05+uHor*.45+uSunCol*.10+vec3(.02)); oC=vec4(safe(applyFog(c,vW)),clamp(a,0.,1.)); }`;
// a bolt of lightning: crossed strips that glow and die
export const BOLT_VS = COMMON + `in vec3 position; in vec2 k; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec2 vK; void main(){ vK=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const BOLT_FS = COMMON + `uniform sampler2D uDepth; uniform float uFade2; uniform vec3 uCol3; in vec2 vK; out vec4 oC; void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z+.00002) discard; float e=1.-abs(vK.x*2.-1.); float core=step(.72,e); oC=vec4(uCol3*(1.2+core*9.)*uFade2,(core+pow(max(e,0.),2.)*.3)*uFade2*vK.y); }`;
