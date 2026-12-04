// Toy models as signed distance functions. y is up, one unit is roughly one cow tall.
// uP[] are per-render parameters (poses and variants).

const COW = `
// uP[0] head drop (0 up, 1 grazing)  uP[1] breed (0 hereford, 1 angus, 2 spotted longhorn)  uP[2] leg swing  uP[3] tail swing
vec3 headPos(){return mix(vec3(1.00,1.36,0.),vec3(1.06,.46,0.),uP[0]);}
vec2 map(vec3 p){
  float breed=uP[1];
  vec3 q=p;
  float d=sdEll(q-vec3(0.,.84,0.),vec3(.74,.41,.38));
  d=smin(d,sdEll(q-vec3(.46,.90,0.),vec3(.36,.42,.36)),.18);
  d=smin(d,sdEll(q-vec3(-.48,.90,0.),vec3(.34,.40,.36)),.18);
  vec3 hp=headPos();
  d=smin(d,sdCone(q,vec3(.52,.96,0.),hp+vec3(-.10,.0,0.),.30,.19),.14);
  float legs=1e3,hoof=1e3;
  for(int i=0;i<2;i++){
    float sd=i==0?1.:-1.;vec3 a=q;a.z*=sd;float sw=uP[2]*sd;
    legs=min(legs,sdCone(a,vec3(.50,.72,.19),vec3(.50+sw*.16,.10,.20),.17,.115));
    legs=min(legs,sdCone(a,vec3(-.52,.72,.19),vec3(-.54-sw*.16,.10,.20),.185,.115));
    hoof=min(hoof,sdCone(a,vec3(.50+sw*.16,.14,.20),vec3(.51+sw*.16,.05,.20),.134,.142));
    hoof=min(hoof,sdCone(a,vec3(-.54-sw*.16,.14,.20),vec3(-.53-sw*.16,.05,.20),.134,.142));
  }
  d=smin(d,legs,.10);
  d=max(d,-q.y);
  float an=mix(-.42,-1.12,uP[0]);
  vec3 h=rz(q-hp,-an);
  float hd=sdEll(h-vec3(.10,0.,0.),vec3(.30,.205,.195));
  hd=smin(hd,sdEll(h-vec3(.31,-.02,0.),vec3(.17,.145,.16)),.10);
  d=smin(d,hd,.05);
  vec3 e=h;e.z=abs(e.z);
  float ear=sdEll(rx(rz(e-vec3(-.10,.09,.28),.2),.35),vec3(.06,.05,.16));
  d=smin(d,ear,.03);
  vec2 r=vec2(d,1.);
  float mz=sdEll(h-vec3(.40,-.035,0.),vec3(.09,.115,.14));
  r=U(r,vec2(mz,2.));
  r=U(r,vec2(sdSph(e-vec3(.15,.08,.170),.040),3.));
  r=U(r,vec2(sdSph(e-vec3(.482,-.01,.06),.023),3.));
  float hl=breed>1.5?1.:.34;
  vec3 hb=e-vec3(-.06,.16,.11);
  float horn=sdCone(hb,vec3(0.),vec3(-.02,.07,.26*hl+.06),.05,.042);
  horn=min(horn,sdCone(hb,vec3(-.02,.07,.26*hl+.06),vec3(.0,.20*hl+.07,.50*hl+.10),.042,.018));
  if(breed>1.5)r=U(r,vec2(horn,4.));
  hoof=max(hoof,-(q.y-.004));
  hoof=max(hoof,q.y-.15);
  r=U(r,vec2(hoof,5.));
  float ts=uP[3];
  float tail=sdCone(q,vec3(-.78,1.04,0.),vec3(-.94,.86,ts*.1),.05,.034);
  tail=min(tail,sdCone(q,vec3(-.94,.86,ts*.1),vec3(-.96,.52,ts*.22),.034,.03));
  r=U(r,vec2(tail,1.));
  r=U(r,vec2(sdEll(q-vec3(-.965,.42,ts*.25),vec3(.06,.14,.06)),6.));
  r=U(r,vec2(sdEll(q-vec3(-.36,.48,0.),vec3(.17,.10,.15)),2.));
  return r;
}
Mat material(vec3 p,vec3 n,float id){
  float breed=uP[1];
  vec3 hp=headPos();float an=mix(-.42,-1.12,uP[0]);vec3 h=rz(p-hp,-an);
  Mat m=Mat(vec3(.5),.5,0.,.55,vec3(0));
  if(id<1.5){
    vec3 bone=lin(vec3(.86,.81,.735)),ink=lin(vec3(.175,.17,.185)),ox=lin(vec3(.315,.20,.165));
    m.base=breed<.5?ox:breed<1.5?ink:bone;
    if(breed<.5){
      float face=smoothstep(-.13,-.03,h.x)*smoothstep(.56,.40,length(h.yz))*smoothstep(.70,.86,p.x)*(1.-smoothstep(.215,.235,abs(h.z))*step(h.x,.03));
      float dew=smoothstep(.56,.74,p.x)*smoothstep(.20,.11,abs(p.z))*smoothstep(1.08,.92,p.y)*smoothstep(.34,.46,p.y);
      m.base=mix(m.base,bone,max(face,dew));
    }
    m.base*=.94+.10*fbm(p*5.);
    m.coat=.30;m.rough=.55;
  }else if(id<2.5)m.base=breed>.5&&breed<1.5?lin(vec3(.24,.235,.27)):lin(vec3(.74,.63,.56));
  else if(id<3.5){m.base=lin(vec3(.04,.035,.04));m.rough=.1;m.coat=1.;}
  else if(id<4.5){float k=clamp(abs(rz(p-hp,-an).z)*1.6,0.,1.);m.base=mix(lin(vec3(.90,.83,.71)),lin(vec3(.22,.19,.18)),smoothstep(.72,1.,k));m.coat=.7;}
  else if(id<5.5)m.base=breed>.5&&breed<1.5?lin(vec3(.08,.08,.09)):lin(vec3(.27,.22,.19));
  else m.base=breed>.5&&breed<1.5?lin(vec3(.13,.125,.14)):breed<.5?lin(vec3(.80,.74,.66)):lin(vec3(.80,.74,.66));
  return m;
}
`;

const WOODMAT = `
vec3 wood(vec3 p,vec3 a,vec3 b){float g=fbm(vec3(p.x*9.,p.y*1.1,p.z*9.));float st=fbm(vec3(p.x*30.,p.y*1.4,p.z*30.)+4.);return mix(a,b,g)*(.72+.45*st);}
`;

const POST = WOODMAT + `
vec2 map(vec3 p){
  vec3 q=p;q.x+=.025*sin(p.y*2.3)+.010*sin(p.y*7.+1.);q.z+=.02*sin(p.y*3.1+.6);
  float a=atan(q.z,q.x);
  float r=.16+.012*sin(a*5.+p.y*1.2)+.02*fbm(vec3(cos(a)*2.,p.y*3.,sin(a)*2.));
  float d=length(q.xz)-r;
  float top=p.y-(1.72+.05*q.x+.04*q.z);
  d=smax(d,top,.03);d=max(d,-p.y);
  return vec2(d*.7,1.);
}
Mat material(vec3 p,vec3 n,float id){
  float a=atan(p.z,p.x);
  float g=fbm(vec3(cos(a)*5.,p.y*1.1,sin(a)*5.)*1.6);
  float st=fbm(vec3(cos(a)*16.,p.y*1.6,sin(a)*16.));
  vec3 b=mix(lin(vec3(.36,.31,.27)),lin(vec3(.60,.545,.485)),g);
  b*=.6+.62*st;
  if(n.y>.7){float rr=length(p.xz+vec2(.02,.01));b=mix(lin(vec3(.70,.61,.50)),lin(vec3(.52,.43,.34)),.5+.5*sin(rr*90.));}
  return Mat(b,.8,0.,0.,vec3(0));
}
`;

// tin can on its side. The mouth faces +x, a hole in the -x end takes the string.
const CAN = `
vec2 map(vec3 p){
  vec3 q=vec3(p.y,p.x,p.z);
  float r=length(q.xz);
  float rib=.014*cos(q.y*52.)*smoothstep(.46,.40,abs(q.y));
  float shell=abs(r-(.55+rib))-.014;
  shell=max(shell,abs(q.y)-.74);
  float base=max(r-.55,abs(q.y+.71)-.016);
  float d=min(shell,base);
  d=min(d,sdTor(q-vec3(0.,.74,0.),.556,.03));
  d=min(d,sdTor(q-vec3(0.,-.74,0.),.556,.03));
  d=min(d,sdTor(q-vec3(0.,-.726,0.),.40,.018));
  return vec2(d*.75,1.);
}
Mat material(vec3 p,vec3 n,float id){
  vec3 q=vec3(p.y,p.x,p.z);float r=length(q.xz);
  Mat m=Mat(lin(vec3(.84,.85,.86)),.30,1.,0.,vec3(0));
  m.rough=.26;
  return m;
}
`;


// Northern mockingbird, toy version. uP[0] beak open, uP[1] head tilt, uP[2] tail lift, uP[3] wing lift
const BIRD = `
vec3 hd(){return vec3(.36+.05*uP[1],1.02,0.);}
vec2 map(vec3 p){
  vec3 q=p;
  vec3 b=rz(q-vec3(0.,.64,0.),-.50);
  float d=sdEll(b,vec3(.46,.30,.29));
  vec3 h=hd();
  d=smin(d,sdSph(q-h,.225),.20);
  // tail
  float tl=uP[2];
  vec3 t0=vec3(-.34,.42,0.),t1=vec3(-1.08,.30+tl*.62,0.);
  vec3 pa=q-t0,ba=t1-t0;float k=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);vec3 tp=pa-ba*k;
  float tw=mix(.11,.15,k);
  float tail=sdBox(vec3(dot(tp,normalize(vec3(-ba.y,ba.x,0.))),tp.z,(length(pa)-length(ba)*k)*.0),vec3(.030,tw,.1),.028);
  tail=max(tail,-dot(pa,normalize(ba))-.05);tail=max(tail,dot(q-t1,normalize(ba)));
  vec2 r=vec2(d,1.);
  r=U(r,vec2(tail,4.));
  // wings
  vec3 w=b;w.z=abs(w.z);float wl=uP[3];
  w=rx(w-vec3(-.02,.06,.25),-wl*.9);
  float wing=sdEll(rz(w-vec3(-.12,-.02,.03),.10),vec3(.44,.20,.075));
  r=U(r,vec2(wing,5.));
  // beak
  vec3 g=rz(q-h-vec3(.19,.0,0.),-.06-uP[1]*.2);
  float op=uP[0];
  vec3 up=rz(g,-op*.30),lo=rz(g,op*.42);
  float bk=sdCone(up,vec3(0.,.012,0.),vec3(.30,-.012,0.),.062,.012);
  float bl=sdCone(lo,vec3(0.,-.018,0.),vec3(.26,-.028,0.),.05,.012);
  r=U(r,vec2(min(bk,bl),2.));
  // eyes
  vec3 e=q-h;e.z=abs(e.z);
  r=U(r,vec2(sdSph(e-vec3(.105,.045,.185),.052),6.));
  r=U(r,vec2(sdSph(e-vec3(.125,.048,.206),.036),3.));
  // legs
  vec3 l=q;l.z=abs(l.z);
  float lg=sdCap(l,vec3(.02,.40,.10),vec3(.06,.03,.09),.026);
  lg=min(lg,sdCap(l,vec3(.06,.03,.09),vec3(.17,.0,.10),.022));
  lg=min(lg,sdCap(l,vec3(.06,.03,.09),vec3(-.05,.0,.09),.020));
  r=U(r,vec2(lg,2.));
  return r;
}
Mat material(vec3 p,vec3 n,float id){
  Mat m=Mat(vec3(.5),.6,0.,.35,vec3(0));
  vec3 gry=lin(vec3(.47,.475,.52)),pale=lin(vec3(.89,.85,.79)),dark=lin(vec3(.17,.175,.22)),wht=lin(vec3(.91,.88,.82));
  vec3 b=rz(p-vec3(0.,.64,0.),-.50);
  if(id<1.5){m.base=mix(pale,gry,smoothstep(-.10,.06,b.y+.10*b.x*0.+.02));
    vec3 h=p-hd();if(length(h)<.27)m.base=mix(pale,gry,smoothstep(-.09,-.02,h.y+.15*h.x*0.));
    if(length(h)<.26&&abs(h.y-.035)<.028&&h.x>.05)m.base=dark; }
  else if(id<2.5){m.base=lin(vec3(.12,.11,.11));}
  else if(id<3.5){m.base=lin(vec3(.02,.02,.02));m.coat=1.;}
  else if(id<4.5){m.base=abs(p.z)>.085?wht:dark;}
  else if(id<5.5){m.base=dark;vec3 w=b;float s=w.x;if(s>-.20&&s<-.05)m.base=wht;else if(s>.06&&s<.11)m.base=wht;else if(s>.11)m.base=gry;}
  else m.base=lin(vec3(.30,.27,.25));
  return m;
}
`;

const FORK = `
vec2 map(vec3 p){
  // tines point down, tips at y=0
  float bend=.10*smoothstep(1.2,.0,p.y);p.z+=bend*bend*4.;
  float d=1e3;
  for(int i=0;i<4;i++){float x=(float(i)-1.5)*.135;d=min(d,sdCone(p,vec3(x,.62,0.),vec3(x*.97,.02,0.),.046,.026));}
  float sh=sdBox(p-vec3(0.,.70,0.),vec3(.250,.12,.04),.04);
  d=smin(d,sh,.05);
  d=smin(d,sdCone(p,vec3(0.,.74,0.),vec3(0.,1.12,0.),.16,.062),.12);
  float hnd=sdCone(p*vec3(1.,1.,1.5),vec3(0.,1.05,0.),vec3(0.,2.55,0.),.058,.12);
  d=smin(d,hnd,.08);
  return vec2(d*.7,1.);
}
Mat material(vec3 p,vec3 n,float id){return Mat(lin(vec3(.86,.87,.88)),.22,1.,0.,vec3(0));}
`;

const PEG = WOODMAT + `
// one piece clothespin, head up, slit down
vec2 map(vec3 p){
  float r=mix(.125,.15,smoothstep(.2,.9,p.y));
  float body=sdCyl(p-vec3(0.,.5,0.),.13,.5,.03);
  float taper=length(p.xz)-mix(.10,.145,smoothstep(0.,.7,p.y));
  body=max(body,taper);
  float head=sdSph(p-vec3(0.,1.12,0.),.165);
  float neck=sdCyl(p-vec3(0.,1.0,0.),.095,.08,.02);
  float d=min(smin(body,neck,.03),head);
  float slit=sdBox(p-vec3(0.,.18,0.),vec3(mix(.07,.030,smoothstep(0.,.6,p.y)),.46,.4),.02);
  d=smax(d,-slit,.02);
  return vec2(d*.8,1.);
}
Mat material(vec3 p,vec3 n,float id){vec3 b=wood(p,lin(vec3(.74,.63,.49)),lin(vec3(.86,.76,.62)));return Mat(b,.75,0.,.05,vec3(0));}
`;

// The idea box: wooden crate with a round speaker grille and a hole on top
const BOX = WOODMAT + `
vec2 map(vec3 p){
  vec3 q=p-vec3(0.,.62,0.);
  float d=sdBox(q,vec3(.92,.62,.52),.05);
  // plank grooves
  float g=abs(fract(q.y*3.2+.5)-.5)/3.2;
  d+=.014*smoothstep(.016,.0,g);
  // grille holes
  vec2 c=q.xy-vec2(-.34,.02);
  vec2 cell=floor(c/.118+.5);cell=clamp(cell,-3.,3.);
  vec2 o=c-cell*.118;
  if(length(cell)<3.2)d=smax(d,-(max(length(o)-.036,-(q.z-.40))),.012);
  // hole on top
  d=smax(d,-sdCyl(q-vec3(.42,.6,0.),.20,.3,.01),.02);
  vec2 r=vec2(d*.85,1.);
  // corner irons
  vec3 a=abs(q)-vec3(.92,.62,.52);
  float ir=max(max(a.x-.012,a.y-.012),a.z-.012);
  float edge=step(-.15,a.x)*step(-.15,a.y);
  float corner=max(ir,max(-.16-a.x,max(-.16-a.y,-.16-a.z)));
  r=U(r,vec2(corner,2.));
  // brass eyelet for the pull string
  r=U(r,vec2(sdTor((q-vec3(.50,-.05,.53)).xzy,.075,.03),3.));
  r=U(r,vec2(length((q-vec3(.50,-.05,.53))*vec3(1.,1.,2.4))-.06,4.));
  return r;
}
Mat material(vec3 p,vec3 n,float id){
  if(id<1.5){vec3 q=p.yxz;vec3 b=wood(vec3(p.y*1.6+floor(p.y*3.2)*3.,p.x,p.z),lin(vec3(.27,.20,.155)),lin(vec3(.42,.32,.25)));return Mat(b,.55,0.,.18,vec3(0));}
  if(id<2.5)return Mat(lin(vec3(.90,.82,.60)),.46,.74,0.,vec3(0));
  if(id<3.5)return Mat(lin(vec3(.93,.865,.66)),.26,.8,0.,vec3(0));
  return Mat(vec3(.004),.9,0.,0.,vec3(0));
}
`;

// pull ring on the end of the idea box string
const RING = `
vec2 map(vec3 p){float d=sdTor((p-vec3(0.,.0,0.)).xzy,.42,.095);return vec2(d,1.);}
Mat material(vec3 p,vec3 n,float id){return Mat(lin(vec3(.94,.87,.67)),.24,.8,0.,vec3(0));}
`;

// wooden bead with a hole, uP[0] hue pick
const BEAD = WOODMAT + `
vec2 map(vec3 p){vec3 q=p-vec3(0.,.5,0.);float d=uP[1]>.5?sdBox(q,vec3(.46),.12):length(q*vec3(1.,1.06,1.))-.5;d=smax(d,-(length(q.yz)-.13),.05);return vec2(d*.9,1.);}
Mat material(vec3 p,vec3 n,float id){
  vec3 a=uP[0]<.5?lin(vec3(.29,.215,.165)):uP[0]<1.5?lin(vec3(.74,.645,.52)):uP[0]<2.5?lin(vec3(.135,.13,.14)):lin(vec3(.50,.385,.295));
  vec3 b=a*1.34;
  float g=fbm(vec3(p.x*1.6,p.y*9.,p.z*9.)+2.);float st=fbm(vec3(p.x*3.,p.y*34.,p.z*34.));
  return Mat(mix(a,b,g)*(.78+.36*st),.5,0.,.32,vec3(0));
}
`;

// little wooden house for the route board
const HOUSE = WOODMAT + `
vec2 map(vec3 p){
  vec3 q=p-vec3(0.,.34,0.);
  float body=sdBox(q,vec3(.42,.34,.42),.03);
  vec3 r=p-vec3(0.,.68,0.);
  float roof=max(abs(r.x)*.78+r.y*.62-.335,-r.y);roof=max(roof,abs(r.z)-.47);
  float ch=sdBox(p-vec3(.2,.98,-.14),vec3(.075,.18,.075),.015);
  vec2 d=vec2(body,1.);d=U(d,vec2(roof*.9,2.));d=U(d,vec2(ch,2.));
  return d;
}
Mat material(vec3 p,vec3 n,float id){
  vec3 red=lin(vec3(.40,.275,.235)),blue=lin(vec3(.17,.17,.20)),yel=lin(vec3(.80,.755,.69)),grn=lin(vec3(.33,.245,.19));
  if(id<1.5){vec3 b=wood(p*1.2,lin(vec3(.76,.66,.53)),lin(vec3(.87,.79,.67)));
    if(abs(p.x)<.10&&p.y<.36&&n.z>.8)b=lin(vec3(.20,.15,.13));
    if(abs(abs(p.x)-.24)<.075&&abs(p.y-.42)<.075&&n.z>.8)b=lin(vec3(.20,.15,.13));
    return Mat(b,.65,0.,.15,vec3(0));}
  vec3 c=uP[0]<.5?red:uP[0]<1.5?blue:uP[0]<2.5?yel:grn;
  float g=fbm(vec3(p.x*16.,p.y*16.,p.z*1.4));
  return Mat(c*(.84+.3*g),.6,0.,.22,vec3(0));
}
`;

// telephone pole with a cross arm and glass insulators
const POLE = WOODMAT + `
vec2 map(vec3 p){
  float r=.13-.018*p.y*.3;
  float d=length(p.xz)-(r+.01*fbm(vec3(p.x*9.,p.y*2.,p.z*9.)));
  d=max(d,abs(p.y-1.9)-1.95);
  float arm=sdBox(p-vec3(0.,3.18,.12),vec3(.86,.085,.07),.015);
  vec2 rr=U(vec2(d*.8,1.),vec2(arm,2.));
  vec3 q=p;q.x=abs(q.x)-.60;
  float ins=sdCyl(q-vec3(0.,3.40,.12),.085,.10,.03);
  ins=smin(ins,sdCyl(q-vec3(0.,3.33,.12),.115,.035,.02),.03);
  ins=smin(ins,sdSph(q-vec3(0.,3.50,.12),.075),.04);
  rr=U(rr,vec2(ins,3.));
  rr=U(rr,vec2(sdCap(p,vec3(-.5,3.10,.13),vec3(-.06,2.72,.10),.022),4.));
  rr=U(rr,vec2(sdCap(p,vec3(.5,3.10,.13),vec3(.06,2.72,.10),.022),4.));
  return rr;
}
Mat material(vec3 p,vec3 n,float id){
  if(id<2.5){vec3 b=wood(id<1.5?p*.8:p.yxz,lin(vec3(.30,.265,.24)),lin(vec3(.50,.45,.41)));return Mat(b,.85,0.,0.,vec3(0));}
  if(id<3.5)return Mat(lin(vec3(.42,.45,.50)),.12,0.,1.,vec3(0));
  return Mat(lin(vec3(.4,.4,.42)),.4,1.,0.,vec3(0));
}
`;

// one barb: a tight wrap and four points
const BARB = `
vec2 map(vec3 p){
  float d=1e3;
  for(int i=0;i<4;i++){float x=(float(i)-1.5)*.085;vec3 q=p-vec3(x,0.,0.);q=rz(q,.35);d=min(d,sdTor(q.yxz,.115,.048));}
  d=min(d,sdCone(p,vec3(-.10,.06,.06),vec3(-.36,.46,.10),.05,.012));
  d=min(d,sdCone(p,vec3(.10,-.06,.06),vec3(.36,-.46,.10),.05,.012));
  d=min(d,sdCone(p,vec3(.08,.08,.02),vec3(.30,.44,.02),.05,.012));
  d=min(d,sdCone(p,vec3(-.08,-.08,.02),vec3(-.30,-.44,.02),.05,.012));
  return vec2(d*.85,1.);
}
Mat material(vec3 p,vec3 n,float id){return Mat(lin(vec3(.80,.83,.85)),.34,1.,0.,vec3(0));}
`;

export const SCENES = { barb: BARB, cow: COW, post: POST, can: CAN, bird: BIRD, fork: FORK, peg: PEG, box: BOX, ring: RING, bead: BEAD, house: HOUSE, pole: POLE };

const GREEN = '#b27a6b';
const cow = (name, yaw, p) => ({ name, scene: 'cow', w: 800, h: 640, yaw, pitch: 0.2, scale: 1.04, ctr: [0.1, 0.78, 0], p, paper: GREEN });

// what to render: name, scene, options. paper is the backdrop the toy will stand on (sRGB hex).
export const JOBS = [
  cow('cow-hereford', 0.42, [0, 0, 0.3, 0]),
  cow('cow-hereford-step', 0.42, [0, 0, -0.5, 0.5]),
  cow('cow-hereford-graze', 0.42, [1, 0, -0.2, 0.6]),
  cow('cow-angus', 0.42, [0, 1, -0.3, 0]),
  cow('cow-angus-graze', 0.42, [1, 1, 0.3, -0.5]),
  cow('cow-longhorn', 0.58, [0, 2, 0.2, 0]),
  { name: 'post', scene: 'post', w: 520, h: 800, yaw: 0.2, pitch: 0.2, scale: 1.08, ctr: [0, 0.83, 0], paper: GREEN },
  { name: 'can', scene: 'can', w: 640, h: 560, yaw: 0.72, pitch: 0.14, scale: 0.9, ctr: [0, 0, 0], floor: null, paper: '#4a4d5e' },
  { name: 'barb', scene: 'barb', w: 220, h: 220, yaw: 0.1, pitch: 0.1, scale: 0.52, ctr: [0, 0, 0], floor: null, paper: '#c3ada3' },
  { name: 'bird', scene: 'bird', w: 720, h: 560, yaw: 0.22, pitch: 0.06, scale: 0.78, ctr: [-0.12, 0.68, 0], floor: null, p: [0, 0, 0.3, 0], paper: '#6a657c' },
  { name: 'bird-sing', scene: 'bird', w: 720, h: 560, yaw: 0.22, pitch: 0.06, scale: 0.78, ctr: [-0.12, 0.68, 0], floor: null, p: [1, 0.5, 0.9, 0.1], paper: '#6a657c' },
  { name: 'bird-hop', scene: 'bird', w: 720, h: 560, yaw: 0.22, pitch: 0.06, scale: 0.78, ctr: [-0.12, 0.68, 0], floor: null, p: [0.3, -0.5, 1.0, 0.7], paper: '#6a657c' },
  { name: 'fork', scene: 'fork', w: 260, h: 1000, yaw: 0.0, pitch: 0.06, scale: 1.36, ctr: [0, 1.3, 0], floor: null, paper: '#8d8f9f' },
  { name: 'peg', scene: 'peg', w: 200, h: 520, yaw: 0.0, pitch: 0.05, scale: 0.70, ctr: [0, 0.63, 0], floor: null, paper: '#4b5370' },
  { name: 'box', scene: 'box', w: 900, h: 680, yaw: 0.30, pitch: 0.22, scale: 0.98, ctr: [0, 0.60, 0], paper: '#875c5e' },
  { name: 'ring', scene: 'ring', w: 320, h: 320, yaw: 0.35, pitch: 0.1, scale: 0.56, ctr: [0, 0, 0], floor: null, paper: '#875c5e' },
  { name: 'bead-red', scene: 'bead', w: 280, h: 280, yaw: 0.3, pitch: 0.1, scale: 0.56, ctr: [0, 0.5, 0], floor: null, p: [0, 0], paper: '#8a6f7b' },
  { name: 'bead-yellow', scene: 'bead', w: 280, h: 280, yaw: 0.3, pitch: 0.1, scale: 0.56, ctr: [0, 0.5, 0], floor: null, p: [1, 0], paper: '#8a6f7b' },
  { name: 'bead-blue', scene: 'bead', w: 280, h: 280, yaw: 0.3, pitch: 0.1, scale: 0.56, ctr: [0, 0.5, 0], floor: null, p: [2, 0], paper: '#8a6f7b' },
  { name: 'bead-green', scene: 'bead', w: 280, h: 280, yaw: 0.3, pitch: 0.1, scale: 0.56, ctr: [0, 0.5, 0], floor: null, p: [3, 0], paper: '#8a6f7b' },
  { name: 'house-0', scene: 'house', w: 340, h: 400, yaw: 0.5, pitch: 0.36, scale: 0.92, ctr: [0, 0.52, 0], p: [0], paper: '#75657a', shadow: 0.9 },
  { name: 'house-1', scene: 'house', w: 340, h: 400, yaw: 0.5, pitch: 0.36, scale: 0.92, ctr: [0, 0.52, 0], p: [1], paper: '#75657a', shadow: 0.9 },
  { name: 'house-2', scene: 'house', w: 340, h: 400, yaw: 0.5, pitch: 0.36, scale: 0.92, ctr: [0, 0.52, 0], p: [2], paper: '#75657a', shadow: 0.9 },
  { name: 'house-3', scene: 'house', w: 340, h: 400, yaw: 0.5, pitch: 0.36, scale: 0.92, ctr: [0, 0.52, 0], p: [3], paper: '#75657a', shadow: 0.9 },
  { name: 'pole', scene: 'pole', w: 460, h: 900, yaw: 0.16, pitch: 0.06, scale: 1.94, ctr: [0, 1.82, 0], floor: null, paper: '#6a657c' },
];
