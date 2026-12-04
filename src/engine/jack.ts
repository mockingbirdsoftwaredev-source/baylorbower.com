// The jack: six arms, ray marched. Seen down its diagonal it is an asterisk.

import { hexLin, qInvMat3, type Quat } from './math';
import { link, type Uniforms } from './program';

const VS = `#version 300 es
layout(location=0) in vec2 aP;uniform vec2 uView,uPos;uniform float uSize;out vec2 v;
void main(){v=(aP*2.-1.)*vec2(1.,-1.);vec2 p=uPos+(aP-.5)*uSize;gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);}`;

// The drawn square is 2*SPAN units wide, a jack is about 2.1 units tip to tip.
export const SPAN = 1.95;

const FS = `#version 300 es
precision highp float;
in vec2 v;out vec4 o;
uniform mat3 uR;uniform vec3 uPaper,uBase;uniform vec4 uMat;uniform float uPx,uSh;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ballArm(vec3 p){float ax=abs(p.x),r=length(p.yz);float rad=mix(.126,.1,clamp(ax/.86,0.,1.));vec2 q=vec2(ax-.86,r-rad);float b=length(max(q,0.))+min(max(q.x,q.y),0.)-.012;return smin(b,length(vec3(ax-.86,p.yz))-.185,.07);}
float pointArm(vec3 p){float ax=abs(p.x),r=length(p.yz);float rad=mix(.128,.036,smoothstep(.5,1.02,ax));vec2 q=vec2(ax-.94,r-rad);float b=length(max(q,0.))+min(max(q.x,q.y),0.)-.012;return smin(b,length(vec3(ax-.96,p.yz))-.04,.05);}
float mapx(vec3 p){float d=ballArm(p);d=smin(d,ballArm(p.yzx),.08);return smin(d,pointArm(p.zxy),.08);}
float map(vec3 p){float d=length(p)-1.2;if(d>.25)return d;return mapx(p);}
vec3 nrm(vec3 p){vec2 e=vec2(.0014,-.0014);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float box(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return 1.-smoothstep(-s,s,max(d.x,d.y));}
vec3 env(vec3 d,float rough){
 float s=.05+rough*.55;
 vec3 pp=mix(uPaper,vec3(.5),.28);
 vec3 col=mix(pp*.12,mix(pp,vec3(.86),.5),smoothstep(-.46-s,.34+s,d.y+d.z*.22));
 col+=vec3(.22)*smoothstep(.3,1.,d.y);
 vec3 l=normalize(vec3(-.45,.75,.55)),u=normalize(cross(l,vec3(0,1,0))),w=cross(u,l);float k=dot(d,l);
 if(k>0.)col+=vec3(1.,.97,.92)*4.6*box(vec2(dot(d,u),dot(d,w))/k,vec2(.62,.42),s)/(1.+rough*2.2);
 vec3 l2=normalize(vec3(.95,.12,.35)),u2=normalize(cross(l2,vec3(0,1,0))),w2=cross(u2,l2);float k2=dot(d,l2);
 if(k2>0.)col+=vec3(.86,.93,1.)*2.1*box(vec2(dot(d,u2),dot(d,w2))/k2,vec2(.14,.9),s)/(1.+rough*2.);

 return col;}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<=4;i++){float h=.06*float(i);a+=(h-map(p+n*h))*s;s*=.7;}return clamp(1.-2.1*a,0.,1.);}
float soft(vec3 ro,vec3 rd,float k,float mx,int n){float r=1.,t=.02;for(int i=0;i<24;i++){if(i>=n)break;float h=map(ro+rd*t);r=min(r,k*h/t);t+=clamp(h,.03,.2);if(r<.002||t>mx)break;}return clamp(r,0.,1.);}
vec3 tone(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 p=v*${SPAN.toFixed(3)};
 vec3 ro=uR*vec3(p,2.2),rd=uR*vec3(0,0,-1);
 float t=.9,d=1.,md=1e3,mt=0.;bool hit=false;
 if(dot(p,p)<1.6){for(int i=0;i<52;i++){d=map(ro+rd*t);if(d<md){md=d;mt=t;}if(d<.001){hit=true;break;}t+=d*.95;if(t>3.6)break;}}
 mat3 W=transpose(uR);
 vec4 col=vec4(0);
 if(uSh>0.){vec3 L=normalize(vec3(-.30,.44,1.));vec2 c=p-vec2(.30,-.44)*1.02;
  if(dot(c,c)<2.6){vec3 LO=uR*L;vec3 wp=uR*vec3(p,-1.02);float r=1.,tt=.02;
   for(int i=0;i<22;i++){float h=mapx(wp+LO*tt);r=min(r,4.4*h/(tt+.25));tt+=clamp(h*.9,.05,.28);if(r<.002||tt>2.7)break;}
   float s=1.-clamp(r,0.,1.);s*=s*(3.-2.*s);s*=smoothstep(1.,.86,max(abs(v.x),abs(v.y)));col=vec4(0,0,0,s*uSh);}}
 if(hit||md<uPx*1.2){
  vec3 pos=ro+rd*(hit?t:mt);vec3 nO=nrm(pos),n=W*nO;
  float nv=clamp(n.z,0.,1.);float A=ao(pos,nO);
  vec3 L=normalize(vec3(-.45,.75,.62));float shd=soft(pos+nO*.02,uR*L,10.,1.8,18);
  float metal=uMat.x,rough=uMat.y,cc=uMat.z;
  vec3 r=reflect(vec3(0,0,-1),n);
  vec3 refl=env(r,rough);
  if(metal>.5){vec3 rO=uR*r;float rt=.03;for(int i=0;i<16;i++){float h=map(pos+nO*.012+rO*rt);if(h<.004){vec3 n2=W*nrm(pos+rO*rt);refl=mix(uBase,vec3(1),.2)*env(reflect(r,n2),min(1.,rough+.2))*.75;break;}rt+=h;if(rt>2.)break;}}
  vec3 F0=mix(vec3(.04),uBase,metal);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  vec3 diff=uBase*(1.-metal)*(.30*uPaper*(.6+.4*A)+vec3(.34)*(.5+.5*n.y)*A+vec3(1.,.96,.9)*1.35*max(dot(n,L),0.)*shd);
  vec3 c2=diff+refl*F*mix(.45,1.,A);
  float Fc=(.04+.96*pow(1.-nv,5.))*cc;
  c2=c2*(1.-Fc)+env(r,.02)*Fc*mix(.5,1.,A);
  c2+=uBase*uMat.w;
  float a=hit?1.:clamp(1.-md/(uPx*1.2),0.,1.);
  c2=pow(tone(c2),vec3(1./2.2));
  col=vec4(c2*a+col.rgb*(1.-a),a+col.a*(1.-a));
 }
 o=col;
}`;

/** colour, then metal / roughness / clear coat / glow */
export type JackMat = { c: string; m: [number, number, number, number] };
export const STEEL: JackMat = { c: '#e4e6e8', m: [1, 0.15, 0, 0] };

export class JackProgram {
  private p!: WebGLProgram;
  private u: Uniforms = {};
  private vao!: WebGLVertexArrayObject;
  private m3 = new Float32Array(9);
  ok = false;
  ready: Promise<void>;
  constructor(private gl: WebGL2RenderingContext) {
    this.ready = link(gl, VS, FS).then(({ p, u }) => {
      this.p = p;
      this.u = u;
      this.vao = gl.createVertexArray()!;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      this.ok = true;
    });
    this.ready.catch(() => {});
  }
  /**
   * Draw one jack centred at x,y (canvas css px). r is the jack's radius in px (centre to tip).
   */
  draw(vw: number, vh: number, x: number, y: number, r: number, q: Quat, base: ArrayLike<number>, mat: ArrayLike<number>, paper: ArrayLike<number>, shadow = 0.42, dpr = 1) {
    if (!this.ok) return;
    const gl = this.gl;
    const size = (r / 1.05) * SPAN * 2;
    gl.useProgram(this.p);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(this.u.uView, vw, vh);
    gl.uniform2f(this.u.uPos, x, y);
    gl.uniform1f(this.u.uSize, size);
    gl.uniformMatrix3fv(this.u.uR, false, qInvMat3(q, this.m3));
    gl.uniform3f(this.u.uPaper, paper[0], paper[1], paper[2]);
    gl.uniform3f(this.u.uBase, base[0], base[1], base[2]);
    gl.uniform4f(this.u.uMat, mat[0], mat[1], mat[2], mat[3]);
    gl.uniform1f(this.u.uPx, (SPAN * 2) / (size * dpr));
    gl.uniform1f(this.u.uSh, shadow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
export const jackLin = (j: JackMat) => hexLin(j.c);
