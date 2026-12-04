// Small SDF path tracer. Renders one toy to a transparent PNG with a soft contact shadow.
// Used only at build time (node tools/toys/render.mjs). Nothing here ships to visitors.

export const COMMON = `
float sdEll(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-5);}
float sdSph(vec3 p,float r){return length(p)-r;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float sdCone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdCyl(vec3 p,float r,float h,float rd){vec2 d=vec2(length(p.xz)-r+rd,abs(p.y)-h+rd);return min(max(d.x,d.y),0.)+length(max(d,0.))-rd;}
float sdTor(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;}
float sdArc(vec3 p,float R,float r,float a){p.x=abs(p.x);vec2 sc=vec2(sin(a),cos(a));float k=(sc.y*p.x>sc.x*p.y)?dot(p.xy,sc):length(p.xy);return sqrt(dot(p,p)+R*R-2.*R*k)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
`;

const VS = `#version 300 es
layout(location=0) in vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,0,1);}`;

const FS = (scene) => `#version 300 es
precision highp float;precision highp int;
in vec2 v;layout(location=0) out vec4 oCol;layout(location=1) out vec4 oSh;
uniform sampler2D uPrev;uniform sampler2D uPrev2;uniform float uFrame;uniform vec2 uRes;
uniform vec3 uCam;   // yaw, pitch, scale (world units for half height)
uniform vec3 uCtr;   // look-at
uniform vec3 uPaper;
uniform float uFloor; // floor height, <-50 for none
uniform float uP[8];uniform float uCoat;
${COMMON}
struct Mat{vec3 base;float rough;float metal;float coat;vec3 emit;};
${scene}
uint seed;
float rnd(){seed=seed*747796405u+2891336453u;uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u;w=(w>>22u)^w;return float(w)/4294967295.;}
vec3 nrm(vec3 p){vec2 e=vec2(.0014,-.0014);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float boxl(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return 1.-smoothstep(-s,s,max(d.x,d.y));}
vec3 env(vec3 d){
  vec3 col=mix(uPaper*.55,uPaper*1.02,smoothstep(-1.,.6,d.y));
  col=mix(col,vec3(.95),.34*smoothstep(-.1,.9,d.y));
  vec3 l=normalize(vec3(-.5,.78,.5));vec3 u=normalize(cross(l,vec3(0,1,0)));vec3 w=cross(u,l);
  float k=dot(d,l);if(k>0.){vec2 q=vec2(dot(d,u),dot(d,w))/k;col+=vec3(1.,.965,.91)*7.6*boxl(q,vec2(.6,.44),.34);}
  vec3 l2=normalize(vec3(.95,.2,.4));vec3 u2=normalize(cross(l2,vec3(0,1,0)));vec3 w2=cross(u2,l2);
  float k2=dot(d,l2);if(k2>0.){vec2 q=vec2(dot(d,u2),dot(d,w2))/k2;col+=vec3(.86,.93,1.)*2.4*boxl(q,vec2(.16,.9),.16);}
  return col;
}
vec3 cosdir(vec3 n){float a=6.2831853*rnd(),z=1.-2.*rnd();float r=sqrt(max(0.,1.-z*z));return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999);}
// returns t, id ; -1 if miss
vec2 trace(vec3 ro,vec3 rd,float mx){float t=.003;for(int i=0;i<150;i++){vec2 h=map(ro+rd*t);if(h.x<.0008)return vec2(t,h.y);t+=h.x*.86;if(t>mx)break;}return vec2(-1.);}
vec3 radiance(vec3 ro,vec3 rd,vec2 h){
  vec3 T=vec3(1),L=vec3(0);
  for(int b=0;b<4;b++){
    if(h.x<0.){
      if(uFloor>-50.&&rd.y<-.001){float tf=(uFloor-ro.y)/rd.y;if(tf>0.){ // floor bounce as paper
        L+=T*uPaper*.62;break;}}
      L+=T*env(rd);break;}
    vec3 p=ro+rd*h.x;vec3 n=nrm(p);if(dot(n,rd)>0.)n=-n;
    Mat m=material(p,n,h.y);
    L+=T*m.emit;
    float nv=clamp(dot(n,-rd),0.,1.);
    float Fc=(.04+.96*pow(1.-nv,5.))*m.coat;
    vec3 nd;
    if(rnd()<Fc){ // clear coat
      vec3 r=reflect(rd,n);nd=normalize(r+uCoat*(cosdir(n)-n)*.9);
    }else if(rnd()<m.metal){
      vec3 F=m.base+(1.-m.base)*pow(1.-nv,5.);T*=F;
      vec3 r=reflect(rd,n);nd=normalize(mix(r,cosdir(n),m.rough*m.rough));
      if(dot(nd,n)<0.)nd=reflect(nd,n);
    }else{
      float Fd=.04+.96*pow(1.-nv,5.);
      if(m.coat<.5&&rnd()<Fd*(1.-m.rough)*.9){vec3 r=reflect(rd,n);nd=normalize(mix(r,cosdir(n),m.rough*.6));}
      else{T*=m.base;nd=cosdir(n);}
    }
    if(dot(nd,n)<=0.)break;
    ro=p+n*.004;rd=nd;
    h=trace(ro,rd,9.);
    if(b>1){float q=max(T.x,max(T.y,T.z));if(rnd()>q)break;T/=max(q,.05);}
  }
  return min(L,vec3(14.));
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u+1u;rnd();rnd();
  vec2 j=vec2(rnd(),rnd())-.5;
  vec2 uv=((gl_FragCoord.xy+j)/uRes*2.-1.);uv.x*=uRes.x/uRes.y;
  float cy=cos(uCam.x),sy=sin(uCam.x),cp=cos(uCam.y),sp=sin(uCam.y);
  vec3 f=vec3(-sy*cp,-sp,-cy*cp),r=vec3(cy,0,-sy),u=cross(r,f);
  vec3 ro=uCtr+(r*uv.x+u*uv.y)*uCam.z-f*6.,rd=f;
  vec2 h=trace(ro,rd,14.);
  float tf=-1.;if(uFloor>-50.&&rd.y<-.0001)tf=(uFloor-ro.y)/rd.y;
  vec4 c=vec4(0),c2=vec4(0);
  if(h.x>0.&&(tf<0.||h.x<tf)){c=vec4(radiance(ro,rd,h),1.);}
  else if(tf>0.){ // shadow catcher
    vec3 p=ro+rd*tf+vec3(0,.002,0);vec3 d=cosdir(vec3(0,1,0));
    vec3 e=env(d);float le=dot(e,vec3(.3,.6,.1));
    vec2 hh=trace(p,d,8.);
    c2=vec4(hh.x>0.?le:0.,le,0.,0.);
  }
  vec4 pv=texelFetch(uPrev,px,0),pw=texelFetch(uPrev2,px,0);
  oCol=(uFrame<.5)?c:pv+c;oSh=(uFrame<.5)?c2:pw+c2;
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => i + 1 + ': ' + l).join('\n').slice(0, 9000));
  return s;
}

/** Render a toy. Returns {w,h,data:Uint8ClampedArray} straight-alpha RGBA. */
export async function renderToy(scene, opt, onProgress = () => {}) {
  const { w, h, spp = 300, yaw = 0, pitch = 0.2, scale = 1, ctr = [0, 0.6, 0], paper = [0.6, 0.6, 0.6], floor = 0, shadow = 0.75, coat = 0.16, p = [] } = opt;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('no float targets');
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS(scene)));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  };
  const mk = () => {
    const t = tex();
    const t2 = tex();
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t2, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { t, t2, f };
  };
  let A = mk();
  let B = mk();
  gl.useProgram(prog);
  const U = (n) => gl.getUniformLocation(prog, n);
  gl.uniform2f(U('uRes'), w, h);
  gl.uniform3f(U('uCam'), yaw, pitch, scale);
  gl.uniform3fv(U('uCtr'), ctr);
  gl.uniform3fv(U('uPaper'), paper);
  gl.uniform1f(U('uFloor'), floor === null ? -99 : floor);
  const pp = new Float32Array(8);
  p.forEach((x, i) => (pp[i] = x));
  gl.uniform1fv(U('uP'), pp);
  gl.uniform1f(U('uCoat'), coat);
  gl.uniform1i(U('uPrev'), 0);
  gl.uniform1i(U('uPrev2'), 1);
  gl.viewport(0, 0, w, h);
  // tiled so one draw never runs long enough to trip the driver watchdog
  const tile = 256;
  for (let i = 0; i < spp; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.f);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, A.t);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, A.t2);
    gl.uniform1f(U('uFrame'), i);
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < h; y += tile)
      for (let x = 0; x < w; x += tile) {
        gl.scissor(x, y, tile, tile);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    gl.disable(gl.SCISSOR_TEST);
    [A, B] = [B, A];
    if (i % 8 === 7) {
      gl.finish();
      onProgress(i / spp);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, A.f);
  const f = new Float32Array(w * h * 4);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, f);
  const f2 = new Float32Array(w * h * 4);
  gl.readBuffer(gl.COLOR_ATTACHMENT1);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, f2);
  const out = new Uint8ClampedArray(w * h * 4);
  const tone = (x) => {
    x *= 0.86;
    return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const d = ((h - 1 - y) * w + x) * 4;
      const cov = f[s + 3] / spp;
      const r = f[s];
      const g = f[s + 1];
      const b = f[s + 2];
      const sh = f2[s + 1] > 1e-4 ? f2[s] / f2[s + 1] : 0;
      const a = cov;
      const ex = Math.min(x, w - 1 - x) / (w * 0.11);
      const ey = Math.min(y, h - 1 - y) / (h * 0.11);
      const ef = Math.min(1, Math.max(0, Math.min(ex, ey)));
      const sa = Math.min(1, Math.max(0, (sh - 0.02) * 1.04 * shadow)) * (1 - a) * ef * ef * (3 - 2 * ef);
      const A2 = a + sa;
      if (A2 <= 0.002) continue;
      let R = 0;
      let G = 0;
      let Bc = 0;
      if (a > 0) {
        const k = 1 / Math.max(1e-6, f[s + 3]);
        R = Math.pow(tone(Math.max(0, f[s] * k)), 1 / 2.2);
        G = Math.pow(tone(Math.max(0, f[s + 1] * k)), 1 / 2.2);
        Bc = Math.pow(tone(Math.max(0, b * k)), 1 / 2.2);
      }
      out[d] = ((R * a) / A2) * 255;
      out[d + 1] = ((G * a) / A2) * 255;
      out[d + 2] = ((Bc * a) / A2) * 255;
      out[d + 3] = A2 * 255;
    }
  const ext = gl.getExtension('WEBGL_lose_context');
  if (ext) ext.loseContext();
  return { w, h, data: out };
}
