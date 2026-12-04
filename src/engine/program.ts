// Shader programs, linked without ever making the page wait for the driver.

export type Uniforms = Record<string, WebGLUniformLocation>;

export function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram): Uniforms {
  const out: Uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const u = gl.getActiveUniform(p, i)!;
    out[u.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, u.name)!;
  }
  return out;
}

export function link(gl: WebGL2RenderingContext, vs: string, fs: string): Promise<{ p: WebGLProgram; u: Uniforms }> {
  const mk = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram()!;
  const a = mk(gl.VERTEX_SHADER, vs);
  const b = mk(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, a);
  gl.attachShader(p, b);
  gl.linkProgram(p);
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  return new Promise((res, rej) => {
    const t0 = performance.now();
    const check = () => {
      if (gl.isContextLost()) return rej(new Error('context lost'));
      if (ext && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR) && performance.now() - t0 < 12000) {
        setTimeout(check, 24);
        return;
      }
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) res({ p, u: uniforms(gl, p) });
      else rej(new Error((gl.getProgramInfoLog(p) || '') + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '')));
    };
    setTimeout(check, ext ? 16 : 80);
  });
}
