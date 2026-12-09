/*
 * Moteur 3D « façon PS1 » en WebGL pur :
 *  - rendu en basse résolution (240 lignes) agrandi sans lissage
 *  - textures pixel art en mapping AFFINE (la déformation typique de la PS1)
 *  - lampe torche, lumières ponctuelles, brouillard, couleurs réduites à 15 bits
 */
window.PS = window.PS || {};
(function (PS) {
  'use strict';

  // ---------- maths ----------
  const M4 = {
    perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    },
    lookAt(e, t, u) {
      let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    trs(out, x, y, z, ry, rx, rz, sx, sy, sz) {
      const cy = Math.cos(ry), sy_ = Math.sin(ry), cx = Math.cos(rx), sx_ = Math.sin(rx), cz = Math.cos(rz), sz_ = Math.sin(rz);
      const r00 = cy * cz + sy_ * sx_ * sz_, r01 = -cy * sz_ + sy_ * sx_ * cz, r02 = sy_ * cx;
      const r10 = cx * sz_, r11 = cx * cz, r12 = -sx_;
      const r20 = -sy_ * cz + cy * sx_ * sz_, r21 = sy_ * sz_ + cy * sx_ * cz, r22 = cy * cx;
      out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
      out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
      out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
      out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
      return out;
    },
  };
  PS.M4 = M4;

  // ---------- géométrie (sommets : position, normale, uv = 8 flottants) ----------
  // Construit un quadrilatère a-b-c-d (sens antihoraire vu de face)
  PS.quad = (out, a, b, c, d, n, uv) => {
    const [u0, v0, u1, v1] = uv;
    const P = [[a, u0, v1], [b, u1, v1], [c, u1, v0], [a, u0, v1], [c, u1, v0], [d, u0, v0]];
    for (const [p, u, v] of P) out.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v);
  };

  // Cube unitaire centré, base en y = 0 (pratique pour poser les objets au sol)
  PS.boxData = () => {
    const o = [];
    const v = (x, y, z) => [x * 0.5, y, z * 0.5];
    const uv = [0, 0, 1, 1];
    PS.quad(o, v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1), [0, 0, 1], uv);
    PS.quad(o, v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1), [0, 0, -1], uv);
    PS.quad(o, v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1), [1, 0, 0], uv);
    PS.quad(o, v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1), [-1, 0, 0], uv);
    PS.quad(o, v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), [0, 1, 0], uv);
    PS.quad(o, v(-1, 0, -1), v(1, 0, -1), v(1, 0, 1), v(-1, 0, 1), [0, -1, 0], uv);
    return new Float32Array(o);
  };

  // Cylindre (n côtés) ou cône (rTop = 0), base en y = 0, hauteur 1
  PS.cylData = (n, rTop = 0.5, rBot = 0.5) => {
    const o = [];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      const nn = [Math.cos(am), (rBot - rTop) * 0.5, Math.sin(am)];
      const b0 = [Math.cos(a0) * rBot, 0, Math.sin(a0) * rBot], b1 = [Math.cos(a1) * rBot, 0, Math.sin(a1) * rBot];
      const t0 = [Math.cos(a0) * rTop, 1, Math.sin(a0) * rTop], t1 = [Math.cos(a1) * rTop, 1, Math.sin(a1) * rTop];
      PS.quad(o, b1, b0, t0, t1, nn, [i / n, 0, (i + 1) / n, 1]);
      if (rTop > 0) {
        const c = [0, 1, 0];
        o.push(c[0], c[1], c[2], 0, 1, 0, 0.5, 0.5, t1[0], 1, t1[2], 0, 1, 0, 1, 0, t0[0], 1, t0[2], 0, 1, 0, 0, 0);
      }
    }
    return new Float32Array(o);
  };

  // ---------- shaders ----------
  const VS = `
attribute vec3 aPos; attribute vec3 aNormal; attribute vec2 aUV;
uniform mat4 uModel; uniform mat4 uVP; uniform vec3 uInvScale2;
varying vec3 vW; varying vec3 vN; varying vec3 vAff;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vN = (uModel * vec4(aNormal * uInvScale2, 0.0)).xyz;
  gl_Position = uVP * w;
  // Astuce PS1 : on multiplie les UV par w puis on redivise dans le fragment
  // -> l'interpolation devient affine (textures qui « glissent » et se déforment)
  vAff = vec3(aUV * gl_Position.w, gl_Position.w);
}`;
  const FS = `
precision mediump float;
varying vec3 vW; varying vec3 vN; varying vec3 vAff;
uniform sampler2D uTex;
uniform vec3 uCam; uniform vec3 uFlashDir; uniform float uFlash;
uniform vec3 uAmbient; uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar;
uniform vec4 uLights[8]; uniform vec3 uLightCol[8]; uniform int uLightN;
uniform vec3 uTint; uniform float uEmissive;
void main() {
  vec2 uv = vAff.xy / vAff.z;
  vec4 t = texture2D(uTex, uv);
  if (t.a < 0.5) discard;
  vec3 n = normalize(vN);
  vec3 light = uAmbient;
  vec3 L = uCam - vW;
  float d = length(L);
  vec3 l = L / d;
  float spot = smoothstep(0.80, 0.94, dot(-l, uFlashDir));
  float att = 1.0 / (1.0 + 0.035 * d * d);
  light += vec3(1.0, 0.93, 0.78) * uFlash * (spot * 1.9 + 0.12) * att * (0.3 + 0.7 * max(dot(n, l), 0.0));
  for (int i = 0; i < 8; i++) {
    if (i >= uLightN) break;
    vec3 P = uLights[i].xyz - vW;
    float dd = length(P);
    float a = max(0.0, 1.0 - dd / uLights[i].w);
    light += uLightCol[i] * a * a * (0.35 + 0.65 * max(dot(n, P / dd), 0.0));
  }
  vec3 col = t.rgb * uTint * light + t.rgb * uEmissive;
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, d));
  col = floor(col * 31.0 + 0.5) / 31.0; // couleurs 15 bits
  gl_FragColor = vec4(col, 1.0);
}`;

  PS.Renderer = class {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
      if (!gl) throw new Error('WebGL n’est pas disponible sur ce navigateur.');
      this.gl = gl;
      this.canvas = canvas;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      gl.useProgram(p);
      this.u = {};
      for (const n of ['uModel', 'uVP', 'uInvScale2', 'uTex', 'uCam', 'uFlashDir', 'uFlash', 'uAmbient', 'uFog', 'uFogNear', 'uFogFar', 'uLights', 'uLightCol', 'uLightN', 'uTint', 'uEmissive']) {
        this.u[n] = gl.getUniformLocation(p, n);
      }
      this.a = { pos: gl.getAttribLocation(p, 'aPos'), n: gl.getAttribLocation(p, 'aNormal'), uv: gl.getAttribLocation(p, 'aUV') };
      Object.values(this.a).forEach((x) => gl.enableVertexAttribArray(x));
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.uniform1i(this.u.uTex, 0);
      this.model = new Float32Array(16);
      this.lines = 240; // résolution verticale « PS1 »
    }

    // Texture depuis un canvas 2D (pixels nets, répétée)
    texture(cv) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    }

    mesh(data) {
      const gl = this.gl;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return { buf, count: data.length / 8 };
    }

    resize() {
      const cw = this.canvas.clientWidth || 640, ch = this.canvas.clientHeight || 480;
      const h = this.lines, w = Math.round((h * cw) / ch);
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.gl.viewport(0, 0, w, h);
      this.aspect = w / h;
    }

    // s : { eye, yaw, pitch, fov, flash, ambient, fog, fogNear, fogFar, lights:[{x,y,z,r,col}] }
    begin(s) {
      const gl = this.gl;
      this.resize();
      const cp = Math.cos(s.pitch);
      const f = [Math.sin(s.yaw) * cp, Math.sin(s.pitch), -Math.cos(s.yaw) * cp];
      const view = M4.lookAt(s.eye, [s.eye[0] + f[0], s.eye[1] + f[1], s.eye[2] + f[2]], [0, 1, 0]);
      gl.uniformMatrix4fv(this.u.uVP, false, M4.mul(M4.perspective(s.fov, this.aspect, 0.05, 80), view));
      gl.uniform3fv(this.u.uCam, s.eye);
      gl.uniform3fv(this.u.uFlashDir, f);
      gl.uniform1f(this.u.uFlash, s.flash);
      gl.uniform3fv(this.u.uAmbient, s.ambient);
      gl.uniform3fv(this.u.uFog, s.fog);
      gl.uniform1f(this.u.uFogNear, s.fogNear);
      gl.uniform1f(this.u.uFogFar, s.fogFar);
      const L = s.lights.slice(0, 8);
      const pos = new Float32Array(32), col = new Float32Array(24);
      L.forEach((l, i) => { pos.set([l.x, l.y, l.z, l.r], i * 4); col.set(l.col, i * 3); });
      gl.uniform4fv(this.u.uLights, pos);
      gl.uniform3fv(this.u.uLightCol, col);
      gl.uniform1i(this.u.uLightN, L.length);
      gl.clearColor(s.fog[0], s.fog[1], s.fog[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.mesh_ = null;
      this.tex_ = null;
      this.forward = f;
    }

    // o : { x, y, z, ry, rx, rz, s | sx, sy, sz, tint, emissive, world (déjà en coordonnées monde) }
    draw(mesh, tex, o = {}) {
      const gl = this.gl;
      if (this.mesh_ !== mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
        gl.vertexAttribPointer(this.a.pos, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(this.a.n, 3, gl.FLOAT, false, 32, 12);
        gl.vertexAttribPointer(this.a.uv, 2, gl.FLOAT, false, 32, 24);
        this.mesh_ = mesh;
      }
      if (this.tex_ !== tex) { gl.bindTexture(gl.TEXTURE_2D, tex); this.tex_ = tex; }
      const s = o.s ?? 1, sx = o.sx ?? s, sy = o.sy ?? s, sz = o.sz ?? s;
      M4.trs(this.model, o.x || 0, o.y || 0, o.z || 0, o.ry || 0, o.rx || 0, o.rz || 0, sx, sy, sz);
      gl.uniformMatrix4fv(this.u.uModel, false, this.model);
      gl.uniform3f(this.u.uInvScale2, 1 / (sx * sx), 1 / (sy * sy), 1 / (sz * sz));
      gl.uniform3fv(this.u.uTint, o.tint || [1, 1, 1]);
      gl.uniform1f(this.u.uEmissive, o.emissive || 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }
  };
})(window.PS);
