// The page-space WebGL canvas. It sits in the document (not fixed), so native scrolling moves it together
// with the text and the string never swims against the words. Each frame it slides to cover the viewport.

import { hexLin } from './math';
import { JackProgram } from './jack';
import { link, type Uniforms } from './program';

export type RibbonMat = {
  w: number; // half width in px
  kind: 0 | 1 | 2 | 3 | 4; // 0 cord, 1 metal, 2 noodle, 3 gloss, 4 glow
  a: string;
  b?: string;
  plies?: number;
  pitch?: number;
  rough?: number;
  shadow?: number; // 0..1
  sx?: number; // shadow offset
  sy?: number;
};

export const MAT = {
  cord: { w: 4.2, kind: 0, a: '#f6ecdb', b: '#f0e4d0', plies: 3, pitch: 20, shadow: 0.3, sx: 9, sy: 13 } as RibbonMat,
  wire: { w: 2.6, kind: 1, a: '#c9d0d3', plies: 2, pitch: 17, rough: 0.34, shadow: 0.3, sx: 5, sy: 9 } as RibbonMat,
  noodle: { w: 6, kind: 2, a: '#ecd29a', b: '#b98a4a', shadow: 0.34, sx: 8, sy: 12 } as RibbonMat,
  cable: { w: 4.2, kind: 3, a: '#1d2127', shadow: 0.3, sx: 9, sy: 16 } as RibbonMat,
  line: { w: 3.6, kind: 0, a: '#efe7d8', b: '#e4dac8', plies: 3, pitch: 17, shadow: 0.3, sx: 8, sy: 13 } as RibbonMat,
};
/** the one cord that runs the whole page */
export const cord = (vw: number): RibbonMat => {
  const w = Math.min(5.4, Math.max(3.2, vw * 0.0029));
  return { ...MAT.cord, w, pitch: w * 4.9, sx: w * 2, sy: w * 3 };
};

const RIB_VS = `#version 300 es
layout(location=0) in vec2 aP;layout(location=1) in vec2 aN;layout(location=2) in vec2 aSV;
uniform vec2 uView;uniform vec2 uOrg;uniform vec2 uOff;uniform float uW;uniform float uGrow;
out vec2 vN;out float vS;out float vV;
void main(){vec2 p=aP+aN*aSV.y*(uW+uGrow)+uOff-uOrg;vN=aN;vS=aSV.x;vV=aSV.y*(uW+uGrow)/uW;
gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);}`;

const RIB_FS = `#version 300 es
precision highp float;
in vec2 vN;in float vS;in float vV;out vec4 o;
uniform float uW;uniform int uKind;uniform vec3 uA,uB,uPaper;
uniform float uPlies,uPitch,uRough,uShadow,uFrom,uTo,uFade,uAlpha;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=h1(dot(i,vec2(1.,57.))),b=h1(dot(i+vec2(1,0),vec2(1.,57.))),c=h1(dot(i+vec2(0,1),vec2(1.,57.))),d=h1(dot(i+vec2(1,1),vec2(1.,57.)));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec3 tone(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 envm(vec3 d,float r){float s=.06+r*.5;vec3 pp=mix(vec3(.42),uPaper,.4);vec3 c=mix(pp*.3,pp*.95,smoothstep(-1.,.8,d.y+d.z*.4));
float k=dot(d,normalize(vec3(-.4,.75,.6)));c+=vec3(1.,.97,.92)*4.2*smoothstep(.86-s*.5,.9+s*.1,k)/(1.+r*2.);
c*=1.-.6*smoothstep(.2+s,.0,abs(d.y+.22))*(1.-r*.8);return c;}
void main(){
 if(vS<uFrom||vS>uTo)discard;
 float ends=1.;
 if(uFade>0.){ends=smoothstep(uFrom,uFrom+uFade,vS)*smoothstep(uTo,uTo-uFade,vS);}
 if(uShadow>0.){float a=exp(-vV*vV*.62)*smoothstep(2.9,1.5,abs(vV));
  float tip=smoothstep(uTo,uTo-uW,vS);o=vec4(0,0,0,a*uShadow*ends*mix(1.,tip,step(uTo,1e6)));return;}
 float v=vV;
 // round the live tip
 float tip=(vS-(uTo-uW))/uW;if(tip>0.&&uFade<=0.&&uTo<1e6){if(v*v+tip*tip>1.)discard;}
 if(uKind==4){float a=exp(-v*v*2.2);o=vec4(uA*a,0.)*uAlpha*ends;return;}
 float P=uPlies;
 float th=asin(clamp(v,-1.,1.));
 float k=(vS/uPitch+th*.15915494)*P;
 float idx=mod(floor(k),P);
 float f=fract(k)*2.-1.;
 float bump=sqrt(max(0.,1.-f*f));
 float edge=1.;
 if(P>1.5){float ke=(vS/uPitch+sign(v)*.25)*P;float fe=fract(ke)*2.-1.;edge=.86+.14*sqrt(max(0.,1.-fe*fe));}
 float aa=fwidth(vV)*1.2;
 float al=1.-smoothstep(edge-aa,edge+aa*.2,abs(v));
 if(al<=0.)discard;
 v=clamp(v/edge,-1.,1.);
 vec3 T=vec3(vN.y,-vN.x,0.);vec3 Nn=vec3(vN,0.);
 float lim=sqrt(max(0.,1.-v*v));
 vec3 n=normalize(Nn*v+vec3(0,0,1)*lim);
 if(P>1.5){vec3 across=normalize(T*.82+Nn*.45*cos(th));n=normalize(n-across*f*(uKind==0?.46:.62));}
 n.y=-n.y;
 vec3 L=normalize(vec3(-.45,.72,.6));
 float nl=dot(n,L);
 vec3 base=uA;if(P>1.5&&idx<.5)base=uB;
 float fib=n1(vec2(vS*.55+idx*17.,k*9.+vS*.12));
 float occ=P>1.5?mix(uKind==0?.62:.42,1.,bump):1.;
 vec3 col;
 if(uKind==1){vec3 R=reflect(vec3(0,0,-1),n);vec3 F=uA+(1.-uA)*pow(1.-max(n.z,0.),5.);col=envm(R,uRough)*F*mix(.4,1.,occ);col*=.85+.3*fib*uRough;}
 else if(uKind==2){float wrap=max(0.,(nl+.55)/1.55);col=uA*(.42+.95*wrap)+uB*pow(1.-lim,2.)*.35;vec3 H=normalize(L+vec3(0,0,1));col+=vec3(1.,.96,.86)*pow(max(dot(n,H),0.),38.)*.55;col*=.96+.08*n1(vec2(vS*.05,v*2.));}
 else if(uKind==3){float d=max(0.,nl);vec3 R=reflect(vec3(0,0,-1),n);col=uA*(.3+.95*d)+envm(R,.12)*(.04+.7*pow(1.-max(n.z,0.),4.));}
 else{float wrap=max(0.,(nl+.25)/1.25);col=base*(.46+.92*wrap)*occ;col*=.90+.18*fib;col+=uPaper*.07*pow(1.-lim,2.);}
 col=pow(tone(col),vec3(1./2.2));
 al*=uAlpha*ends;
 o=vec4(col*al,al);
}`;

const SPR_VS = `#version 300 es
layout(location=0) in vec2 aP;
uniform vec2 uView,uOrg,uPos,uSize,uAnchor;uniform float uRot;uniform vec2 uFlip;
out vec2 vT;
void main(){vT=aP;vec2 q=(aP-uAnchor)*uSize*uFlip;float c=cos(uRot),s=sin(uRot);
vec2 p=uPos+vec2(c*q.x-s*q.y,s*q.x+c*q.y)-uOrg;gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);}`;
const SPR_FS = `#version 300 es
precision mediump float;in vec2 vT;out vec4 o;uniform sampler2D uT;uniform float uAlpha,uAdd;uniform vec4 uTint;
void main(){vec4 c=texture(uT,vT);c.rgb=mix(c.rgb,uTint.rgb*c.a,uTint.a);o=c*uAlpha;o.a*=1.-uAdd;}`;

// soft discs: dust, sparks, steam, contact shadows
const DOT_VS = `#version 300 es
layout(location=0) in vec2 aP;layout(location=1) in float aR;layout(location=2) in vec4 aC;
uniform vec2 uView,uOrg;uniform float uDpr;out vec4 vC;
void main(){vec2 p=aP-uOrg;vC=aC;gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);gl_PointSize=aR*2.*uDpr;}`;
const DOT_FS = `#version 300 es
precision mediump float;in vec4 vC;out vec4 o;uniform float uSoft,uSquare,uGlow;
void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float a=uSquare>.5?step(max(abs(q.x),abs(q.y)),.46):smoothstep(1.,uSoft,d);if(uGlow>.5)a=exp(-d*d*4.5)*(1.-smoothstep(.8,1.,d));a*=vC.a;o=vec4(vC.rgb*a,uGlow>.5?0.:a);}`;

export type Tex = { t: WebGLTexture | null; w: number; h: number; ready: boolean; url: string };

/** Vertex data for one line. Update with set(), draw as often as you like. */
export class Ribbon {
  n = 0;
  data = new Float32Array(0) as Float32Array;
  buf: WebGLBuffer | null = null;
  vao: WebGLVertexArrayObject | null = null;
  dirty = true;
  gen = -1; // which GL context generation the buffers belong to
  minY = 0;
  maxY = 0;
  total = 0;
  set(xy: ArrayLike<number>, s0 = 0) {
    const n = xy.length / 2;
    if (this.data.length < n * 12) this.data = new Float32Array(n * 12);
    const d = this.data;
    let s = s0;
    let lo = 1e9;
    let hi = -1e9;
    for (let i = 0; i < n; i++) {
      const i0 = i > 0 ? i - 1 : 0;
      const i1 = i < n - 1 ? i + 1 : n - 1;
      let tx = xy[i1 * 2] - xy[i0 * 2];
      let ty = xy[i1 * 2 + 1] - xy[i0 * 2 + 1];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const x = xy[i * 2];
      const y = xy[i * 2 + 1];
      if (i) s += Math.hypot(x - xy[i * 2 - 2], y - xy[i * 2 - 1]);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
      const o = i * 12;
      d[o] = d[o + 6] = x;
      d[o + 1] = d[o + 7] = y;
      d[o + 2] = d[o + 8] = -ty;
      d[o + 3] = d[o + 9] = tx;
      d[o + 4] = d[o + 10] = s;
      d[o + 5] = -1;
      d[o + 11] = 1;
    }
    this.n = n;
    this.minY = lo;
    this.maxY = hi;
    this.total = s;
    this.dirty = true;
    return this;
  }
}

export type RibbonOpts = { from?: number; to?: number; alpha?: number; noShadow?: boolean; onlyShadow?: boolean; fade?: number; halo?: number };

export class Stage {
  gl: WebGL2RenderingContext;
  vw = 0;
  vh = 0;
  top = 0; // page y of the canvas top
  h = 0; // css height of the canvas
  dpr = 1;
  margin = 200;
  docH = 0;
  oy = 0; // body offset
  paper: [number, number, number] = [0.5, 0.5, 0.5];
  private rp!: WebGLProgram;
  private ru!: Uniforms;
  private sp!: WebGLProgram;
  private su!: Uniforms;
  private dp!: WebGLProgram;
  private du!: Uniforms;
  private quad!: WebGLVertexArrayObject;
  private dotVao!: WebGLVertexArrayObject;
  private dotBuf!: WebGLBuffer;
  private textures = new Map<string, Tex>();
  private cols = new Map<string, [number, number, number]>();
  private jk: JackProgram | null = null;
  /** small jacks drawn on the stage; compiled the first time one is needed */
  get jack() {
    return (this.jk ??= new JackProgram(this.gl));
  }
  private gen = 0;
  ok = false;
  ready: Promise<void> = Promise.resolve();
  lost = false;
  maxDpr = 9;
  onRestore: () => void = () => {};

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.jk = null;
      this.ready = this.init();
      for (const t of this.textures.values()) {
        t.ready = false;
        t.t = null;
        void this.load(t);
      }
      void this.ready.then(() => this.onRestore()).catch(() => {});
    });
    this.ready = this.init();
  }

  private async init() {
    const gl = this.gl;
    this.gen++;
    this.ok = false;
    const [r, sp, d] = await Promise.all([link(gl, RIB_VS, RIB_FS), link(gl, SPR_VS, SPR_FS), link(gl, DOT_VS, DOT_FS)]);
    this.rp = r.p;
    this.ru = r.u;
    this.sp = sp.p;
    this.su = sp.u;
    this.dp = d.p;
    this.du = d.u;
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.dotVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.dotVao);
    this.dotBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 28, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.ok = true;
  }

  lin(hex: string) {
    let c = this.cols.get(hex);
    if (!c) this.cols.set(hex, (c = hexLin(hex)));
    return c;
  }

  resize(vw: number, vh: number, docH: number) {
    this.vw = vw;
    this.vh = vh;
    this.docH = docH;
    this.margin = Math.round(Math.min(260, vh * 0.28));
    this.h = Math.min(vh + this.margin * 2, docH);
    const cap = (window as unknown as { __dprCap?: number }).__dprCap ?? (vw < 700 ? 2 : 1.75);
    this.dpr = Math.min(window.devicePixelRatio || 1, cap, this.maxDpr);
    const W = Math.round(vw * this.dpr);
    const H = Math.round(this.h * this.dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
      this.canvas.style.width = vw + 'px';
      this.canvas.style.height = this.h + 'px';
    }
  }

  /** Slide the canvas over the viewport and clear it. */
  begin(scrollY: number) {
    const gl = this.gl;
    this.top = Math.max(0, Math.min(Math.round(scrollY - this.margin), this.docH - this.h));
    this.canvas.style.transform = `translate3d(0,${this.top - this.oy}px,0)`;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** only paint between two page y values; call with nothing to stop */
  clip(y0?: number, y1?: number) {
    const gl = this.gl;
    if (y0 === undefined || y1 === undefined) {
      gl.disable(gl.SCISSOR_TEST);
      return;
    }
    const k = this.canvas.height / this.h;
    gl.enable(gl.SCISSOR_TEST);
    const b = Math.round((this.h - (y1 - this.top)) * k);
    const t = Math.round((this.h - (y0 - this.top)) * k);
    gl.scissor(0, b, this.canvas.width, Math.max(0, t - b));
  }

  sees(y0: number, y1: number) {
    return y1 > this.top && y0 < this.top + this.h;
  }

  private bindRibbon(r: Ribbon) {
    const gl = this.gl;
    if (!r.buf || r.gen !== this.gen) {
      r.gen = this.gen;
      r.vao = gl.createVertexArray();
      r.buf = gl.createBuffer();
      gl.bindVertexArray(r.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 24, i * 8);
      }
      r.dirty = true;
    }
    gl.bindVertexArray(r.vao);
    if (r.dirty) {
      gl.bindBuffer(gl.ARRAY_BUFFER, r.buf);
      gl.bufferData(gl.ARRAY_BUFFER, r.data.subarray(0, r.n * 12), gl.DYNAMIC_DRAW);
      r.dirty = false;
    }
  }

  ribbon(r: Ribbon, m: RibbonMat, o: RibbonOpts = {}) {
    if (!this.ok || r.n < 2 || !this.sees(r.minY - 60, r.maxY + 60)) return;
    const gl = this.gl;
    const U = this.ru;
    gl.useProgram(this.rp);
    this.bindRibbon(r);
    gl.uniform2f(U.uView, this.vw, this.h);
    gl.uniform2f(U.uOrg, 0, this.top);
    gl.uniform1f(U.uW, m.w);
    gl.uniform1i(U.uKind, m.kind);
    gl.uniform3fv(U.uA, this.lin(m.a));
    gl.uniform3fv(U.uB, this.lin(m.b || m.a));
    gl.uniform3fv(U.uPaper, this.paper);
    gl.uniform1f(U.uPlies, m.plies || 1);
    gl.uniform1f(U.uPitch, m.pitch || 40);
    gl.uniform1f(U.uRough, m.rough ?? 0.3);
    gl.uniform1f(U.uFrom, o.from ?? -1);
    gl.uniform1f(U.uTo, o.to ?? 1e7);
    gl.uniform1f(U.uFade, o.fade ?? 0);
    gl.uniform1f(U.uAlpha, o.alpha ?? 1);
    if (!o.noShadow && m.kind !== 4 && (m.shadow ?? 0.34) > 0) {
      const halo = o.halo ?? 0;
      gl.uniform2f(U.uOff, halo ? 0 : m.sx ?? 8, halo ? 1.5 : m.sy ?? 12);
      gl.uniform1f(U.uGrow, m.w * 1.9);
      gl.uniform1f(U.uShadow, (halo || (m.shadow ?? 0.34)) * (o.alpha ?? 1));
      if (!halo) gl.blendEquation(gl.MAX);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, r.n * 2);
      if (!halo) gl.blendEquation(gl.FUNC_ADD);
    }
    if (o.onlyShadow) return;
    gl.uniform2f(U.uOff, 0, 0);
    gl.uniform1f(U.uGrow, 1.5);
    gl.uniform1f(U.uShadow, 0);
    if (m.kind === 4) gl.uniform1f(U.uGrow, m.w * 1.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, r.n * 2);
  }

  // ---------- sprites ----------
  tex(url: string): Tex {
    let t = this.textures.get(url);
    if (!t) {
      t = { t: null, w: 1, h: 1, ready: false, url };
      this.textures.set(url, t);
      this.load(t);
    }
    return t;
  }
  private async load(t: Tex) {
    try {
      let bmp: ImageBitmap | HTMLImageElement;
      let pre = false;
      try {
        const res = await fetch(t.url);
        bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'premultiply' });
      } catch {
        // some hosts refuse fetch: a plain image works everywhere
        const im = new Image();
        im.src = t.url;
        await im.decode();
        bmp = im;
        pre = true;
      }
      if (this.lost) return;
      const gl = this.gl;
      const tx = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      t.t = tx;
      t.w = bmp.width;
      t.h = bmp.height;
      t.ready = true;
      if ('close' in bmp) bmp.close();
    } catch {
      /* a missing picture never stops the page */
    }
  }
  /** Draw a picture. (x,y) is where the anchor lands in page px, h is the drawn height. */
  sprite(
    t: Tex,
    x: number,
    y: number,
    h: number,
    o: { ax?: number; ay?: number; rot?: number; flip?: boolean; alpha?: number; w?: number; tint?: [number, number, number, number]; add?: boolean } = {},
  ) {
    if (!this.ok || !t.ready || !t.t) return;
    const w = o.w ?? (h * t.w) / t.h;
    const r = Math.max(w, h);
    if (!this.sees(y - r, y + r)) return;
    const gl = this.gl;
    const U = this.su;
    gl.useProgram(this.sp);
    gl.bindVertexArray(this.quad);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.uniform2f(U.uView, this.vw, this.h);
    gl.uniform2f(U.uOrg, 0, this.top);
    gl.uniform2f(U.uPos, x, y);
    gl.uniform2f(U.uSize, w, h);
    gl.uniform2f(U.uAnchor, o.ax ?? 0.5, o.ay ?? 0.5);
    gl.uniform2f(U.uFlip, o.flip ? -1 : 1, 1);
    gl.uniform1f(U.uRot, o.rot ?? 0);
    gl.uniform1f(U.uAlpha, o.alpha ?? 1);
    gl.uniform1f(U.uAdd, o.add ? 1 : 0);
    const tn = o.tint;
    gl.uniform4f(U.uTint, tn ? tn[0] : 0, tn ? tn[1] : 0, tn ? tn[2] : 0, tn ? tn[3] : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------- dots ----------
  private dotData = new Float32Array(0) as Float32Array;
  private dotN = 0;
  /** Queue a soft disc. Colours are sRGB 0..1. */
  dot(x: number, y: number, r: number, c: [number, number, number], a: number) {
    if (this.dotData.length < (this.dotN + 1) * 7) {
      const nd = new Float32Array(Math.max(700, this.dotData.length * 2));
      nd.set(this.dotData);
      this.dotData = nd;
    }
    this.dotData.set([x, y, r, c[0], c[1], c[2], a], this.dotN * 7);
    this.dotN++;
  }
  square(x: number, y: number, r: number, c: [number, number, number], a: number) {
    this.dot(x, y, r * 1.08, c, a);
  }
  flushSquares() {
    this.flushDots(0, false, true);
  }
  /** additive round glows */
  flushGlow() {
    this.flushDots(0, true);
  }
  flushDots(soft = 0, glow = false, square = false) {
    if (!this.dotN || !this.ok) {
      this.dotN = 0;
      return;
    }
    const gl = this.gl;
    gl.useProgram(this.dp);
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dotData.subarray(0, this.dotN * 7), gl.DYNAMIC_DRAW);
    gl.uniform2f(this.du.uView, this.vw, this.h);
    gl.uniform2f(this.du.uOrg, 0, this.top);
    gl.uniform1f(this.du.uDpr, this.dpr);
    gl.uniform1f(this.du.uSoft, soft);
    gl.uniform1f(this.du.uSquare, square ? 1 : 0);
    gl.uniform1f(this.du.uGlow, glow ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, this.dotN);
    this.dotN = 0;
  }
}
