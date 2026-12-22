// Draws a tray of square tiles in real light. WebGL2, no library.
//
// Soft shadows: every sample lights the scene from one point of a wide lamp and one point of the sky, each with its
// own shadow map; the samples are averaged. When nothing moves the picture is finished after SAMPLES passes and drawing
// stops. Without a graphics chip the same tray is drawn once with 2D polygons (`Plain`).

const SAMPLES = 72, HEIGHT = 0.46, RIM = 0.62, BASE = 0.26, GATE = 0.95, FOV = 22 * Math.PI / 180;

// Colour from tilt.
// A square looks the same after a quarter turn, so a tilt is between -45 and 45 degrees and the two ends are the same.
// Straight tiles are porcelain. Leaning one way goes to the warm side, the other way to the cool side, and both meet at 45.
const WARM = [[0, 78], [10, 66], [16, 55], [21, 42], [27, 28], [36, 5], [45, -22]];
const COOL = [[0, 172], [10, 185], [16, 215], [21, 242], [27, 262], [36, 292], [45, 338]];

export function lean(degrees) {
  const t = ((degrees + 45) % 90 + 90) % 90 - 45;
  return Math.abs(t) < 0.005 ? 0 : t;
}

export function oklch(L, C, H) {
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(v => Math.min(1, Math.max(0, v)));
}

/** Linear RGB of a tile that leans `degrees`; `dim` lowers it for the dark room. */
export function tiltColour(degrees, dark = false) {
  const t = lean(degrees), a = Math.abs(t), stops = t > 0 ? WARM : COOL;
  let hue = stops[0][1];
  for (let i = 1; i < stops.length; i++) if (a <= stops[i][0]) {
    const [x0, h0] = stops[i - 1], [x1, h1] = stops[i];
    hue = h0 + (h1 - h0) * (a - x0) / (x1 - x0);
    break;
  }
  const k = Math.min(1, a / 13) ** 0.75, top = dark ? 0.87 : 0.955;
  return oklch(top - (top - (t > 0 ? 0.66 : 0.6) + (dark ? 0.03 : 0)) * k, 0.006 + (t > 0 ? 0.168 : 0.152) * k, k ? hue : 170);
}

const encode = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
export const css = rgb => `rgb(${rgb.map(encode).join(" ")})`;

const LOOK = {
  light: { key: 0.62, sky: 0.38, keyTint: [1.035, 1.0, 0.955], skyTint: [0.955, 0.99, 1.05], floor: oklch(0.3, 0.012, 215), rim: oklch(0.93, 0.005, 170), pale: oklch(0.8, 0.008, 200), socket: oklch(0.945, 0.004, 180), gate: oklch(0.24, 0.014, 215),
    shade: [0.022, 0.034, 0.04], shadeStrength: 0.62, gloss: 0.42, bounce: 0.6 },
  dark: { key: 0.74, sky: 0.26, keyTint: [1.06, 1.0, 0.92], skyTint: [0.9, 0.98, 1.12], floor: oklch(0.17, 0.01, 215), rim: oklch(0.42, 0.012, 215), pale: oklch(0.24, 0.01, 215), socket: oklch(0.4, 0.012, 215), gate: oklch(0.95, 0.01, 95),
    shade: [0, 0, 0], shadeStrength: 0.75, gloss: 0.3, bounce: 0.1 },
};

// Small matrix helpers, column-major.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const apply = (m, p) => [0, 1, 2, 3].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const look = (eye, right, up, back) => new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1]);

const ease = t => 1 - (1 - t) ** 3, frac = v => v - Math.floor(v);

const LAMP = unit([-0.52, 0.62, 0.95]), ASIDE = unit(cross([0, 0, 1], LAMP)), RISE = cross(LAMP, ASIDE);
/** Sample `i` of the light: the direction of one point of the lamp, and of one point of the sky. `wide` enlarges the lamp. */
function rays(i, wide = 1) {
  const r = 0.17 * wide * Math.sqrt(frac(0.5 + i * 0.7548776662466927)), turn = 2 * Math.PI * frac(0.5 + i * 0.5698402909980532);
  const q = 0.9 * Math.sqrt(frac(0.25 + i * 0.6180339887498949)), t = 2 * Math.PI * frac(0.75 + i * 0.4142135623730951);
  return [unit([0, 1, 2].map(k => LAMP[k] + r * (Math.cos(turn) * ASIDE[k] + Math.sin(turn) * RISE[k]))), unit([q * Math.cos(t), q * Math.sin(t), Math.sqrt(1 - q * q)])];
}

// Where the tray sits on the page and how the camera sees it. Shared by both renderers.
class Stage {
  constructor(canvas, wake) {
    this.canvas = canvas; this.wake = wake; this.size = [1, 1]; this.rect = [0, 0, 1, 1]; this.turn = [0, 0]; this.raised = -1;
    this.tiles = []; this.sockets = []; this.bar = null; this.pale = false; this.w = 10; this.h = 10; this.pose = 0.5; this.dark = false; this.start = 0; this.kind = "";
  }

  /** `tiles`: [{x, y, deg, colour}] in tray units, the origin in the middle of the tray. `sockets` are empty places, `bar` is a gate across the tray, `pale` makes the floor light. */
  show({ tiles, sockets = [], bar = null, pale = false, w, h, pose }, motion) {
    Object.assign(this, { tiles, sockets, bar, pale, w, h, pose, raised: -1 });
    // Straight tiles are laid first, from the near left corner; the leaning ones come after them.
    const far = t => (t.x / w + t.y / h + 1) / 2;
    tiles.forEach(t => { t.delay = (Math.abs(lean(t.deg)) < 1 ? 0 : 0.42) + 0.5 * far(t); });
    this.start = motion ? performance.now() : 0; this.kind = motion ? "lay" : "";
    this.changed();
  }

  /** A ripple runs through the tiles; used when the score really moved. */
  ripple() { this.start = performance.now(); this.kind = "ripple"; this.changed(); }
  theme(dark) { this.dark = dark; this.changed(); }
  place(size, rect) {
    if (String([this.size, this.rect]) === String([size, rect])) return;
    this.size = size; this.rect = rect; this.changed();
  }
  look(turn) { this.turn = turn; this.changed(); }
  raise(i) { if (i !== this.raised) { this.raised = i; this.changed(); } }

  lift(t, i, now) {
    const up = i === this.raised ? 0.3 : 0;
    if (!this.kind) return up;
    const s = (now - this.start) / 1000 - t.delay * (this.kind === "lay" ? 1.15 : 0.9);
    if (this.kind === "lay") return s <= 0 ? null : 5 * (1 - ease(Math.min(1, s / 0.45))) + up;
    return s <= 0 || s >= 0.6 ? up : 0.85 * Math.sin(Math.PI * s / 0.6) ** 2 + up;
  }

  settle(now) { if (this.kind && now - this.start > 1700) { this.kind = ""; return true; } return Boolean(this.kind); }

  camera(jitter = [0, 0]) {
    const [W, H] = this.size, [rx, ry, rw, rh] = this.rect, edge = this.edge();
    const make = (tilt, turn, d) => {
      const c = Math.cos(turn), s = Math.sin(turn), spin = v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
      const back = spin([0, -Math.sin(tilt), Math.cos(tilt)]), up = spin([0, Math.cos(tilt), Math.sin(tilt)]), right = spin([1, 0, 0]);
      const eye = back.map(v => v * d), f = 1 / Math.tan(FOV / 2), near = d * 0.3, far = d * 2.2;
      const proj = new Float32Array([f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
      return { eye, right, up, back, vp: mul(proj, look(eye, right, up, back)) };
    };
    const corners = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-BASE, RIM]) corners.push([x * (this.w / 2 + edge), y * (this.h / 2 + edge), z]);
    const box = vp => corners.reduce((b, p) => {
      const q = apply(vp, p), x = (q[0] / q[3] + 1) / 2 * W, y = (1 - q[1] / q[3]) / 2 * H;
      return [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
    }, [1e9, 1e9, -1e9, -1e9]);
    let d = 60, b;
    for (let i = 0; i < 5; i++) { b = box(make(this.pose, 0, d).vp); d *= Math.max((b[2] - b[0]) / rw, (b[3] - b[1]) / rh); }
    b = box(make(this.pose, 0, d).vp);
    const shift = [2 * (rx + rw / 2 - (b[0] + b[2]) / 2) / W + jitter[0] * 2 / W, -2 * (ry + rh / 2 - (b[1] + b[3]) / 2) / H + jitter[1] * 2 / H];
    const cam = make(Math.min(1.15, Math.max(0, this.pose + this.turn[1])), this.turn[0], d);
    cam.vp = mul(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, shift[0], shift[1], 0, 1]), cam.vp);
    cam.shift = shift;
    return cam;
  }

  edge() { return Math.max(0.35, Math.max(this.w, this.h) * 0.022); }

  /** The tile under a point of the canvas (CSS pixels), or -1. */
  pick(px, py) {
    const [W, H] = this.size, cam = this.camera(), f = 1 / Math.tan(FOV / 2);
    const nx = (2 * px / W - 1 - cam.shift[0]) / (f * H / W), ny = (1 - 2 * py / H - cam.shift[1]) / f;
    const ray = [0, 1, 2].map(i => cam.right[i] * nx + cam.up[i] * ny - cam.back[i]), k = (HEIGHT - cam.eye[2]) / ray[2];
    return this.under(cam.eye[0] + ray[0] * k, cam.eye[1] + ray[1] * k);
  }

  under(x, y) {
    return this.tiles.findIndex(t => {
      const a = t.deg * Math.PI / 180, dx = x - t.x, dy = y - t.y;
      return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= 0.5 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= 0.5;
    });
  }

  /** Canvas position (CSS pixels) of a point of the scene. */
  project(p) { const q = apply(this.camera().vp, p); return [(q[0] / q[3] + 1) / 2 * this.size[0], (1 - q[1] / q[3]) / 2 * this.size[1]]; }
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 iPose; layout(location=3) in vec4 iTint; layout(location=4) in vec3 aSize;
uniform mat4 uView, uShadowA, uShadowB; uniform float uCraft;
out vec3 vWorld, vNormal, vTint; out vec4 vA, vB;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 p = aPos * aSize, n = aNor;
  // Tiles are set by hand: each one catches the light a little differently. Shading only, the position is exact.
  vec2 seed = iPose.xy + iPose.zw;
  n = normalize(n + uCraft * vec3(hash(seed) - .5, hash(seed.yx + 3.) - .5, 0.));
  mat2 r = mat2(iPose.z, iPose.w, -iPose.w, iPose.z);
  vec3 w = vec3(r * p.xy + iPose.xy, p.z + iTint.w);
  n = vec3(r * n.xy, n.z);
  vWorld = w; vNormal = n; vTint = iTint.rgb * (1. + uCraft * (hash(seed.yx) - .5));
  vec4 q = vec4(w + n * .035, 1.);
  vA = uShadowA * q; vB = uShadowB * q;
  gl_Position = uView * vec4(w, 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vWorld, vNormal, vTint; in vec4 vA, vB;
uniform sampler2DShadow uMapA, uMapB; uniform vec3 uLampA, uLampB, uTintA, uTintB, uEye, uShade; uniform float uKey, uSky, uGloss, uStrength, uBounce; uniform bool uGround; uniform vec2 uSoft;
out vec4 colour;
// How much of a lamp a point sees. The map covers the tray exactly, so a point beyond its edge has nothing above it.
float seen(sampler2DShadow map, vec3 p) { p = p * .5 + .5; p.z = min(p.z, .9999); return any(greaterThan(abs(p.xy - .5), vec2(.499))) ? 1. : texture(map, p); }
void main() {
  // Each sample looks at a slightly different place per pixel, so 72 separate sky shadows average to one soft one.
  float spin = 6.2832 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uSoft.y) * 43758.5453), far = sqrt(fract(spin * 91.7)) * uSoft.x;
  vec3 blur = vec3(cos(spin), sin(spin), 0.) * far;
  float a = seen(uMapA, vA.xyz + blur * .3), b = mix(seen(uMapB, vB.xyz + blur), 1., .1);
  if (uGround) { float dark = (1. - uKey * a - uSky * b) * uStrength; colour = vec4(uShade * dark, dark); return; }
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld);
  float key = max(dot(n, uLampA), 0.) / uLampA.z, sky = min(max(dot(n, uLampB), 0.) / uLampB.z, 2.5);
  vec3 light = uTintA * uKey * min(key, 1.7) * a + uTintB * uSky * sky * b + uBounce * (.5 - .5 * n.z) * (.35 + .65 * smoothstep(-.3, .5, vWorld.z)); // the last term is light thrown back by the paper
  float shine = pow(max(dot(n, normalize(uLampA + v)), 0.), 60.) * uGloss * a, rim = pow(1. - max(dot(n, v), 0.), 4.) * .12 * b;
  colour = vec4(vTint * light + (shine + rim) * uTintA, 1.);
}`;
const FULL = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const COPY = `#version 300 es
precision highp float; uniform sampler2D uImage; out vec4 colour; void main() { colour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;
const RESOLVE = `#version 300 es
precision highp float; uniform sampler2D uImage; uniform float uCount; out vec4 colour;
void main() {
  vec4 c = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0) / uCount;
  vec3 v = c.a > 0. ? clamp(c.rgb / c.a, 0., 1.) : vec3(0.);
  v = mix(12.92 * v, 1.055 * pow(v, vec3(1. / 2.4)) - .055, step(.0031308, v));
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  float a = clamp(c.a + (c.a > 0. && c.a < 1. ? grain : 0.), 0., 1.);
  colour = vec4((v + grain) * a, a);
}`;

/** One tile: a unit square with softened upper edges. Returns [x, y, z, nx, ny, nz] per corner. */
function tileMesh() {
  const out = [], s = 0.492, b = 0.05, h = HEIGHT, i = s - b;
  const quad = (...c) => { for (const k of [0, 1, 2, 0, 2, 3]) out.push(...c[k]); };
  quad([-i, -i, h, 0, 0, 1], [i, -i, h, 0, 0, 1], [i, i, h, 0, 0, 1], [-i, i, h, 0, 0, 1]);
  for (let k = 0; k < 4; k++) {
    const c = [1, 0, -1, 0][k], d = [0, 1, 0, -1][k], at = (x, y, z, n) => [x * c - y * d, x * d + y * c, z, ...n], up = [0, 0, 1], side = [d, -c, 0];
    quad(at(-s, -s, h - b, side), at(s, -s, h - b, side), at(i, -i, h, up), at(-i, -i, h, up));
    quad(at(-s, -s, 0, side), at(s, -s, 0, side), at(s, -s, h - b, side), at(-s, -s, h - b, side));
  }
  return new Float32Array(out);
}

/** The rim of a `w` by `h` tray as one ring with softened edges. */
function rimMesh(w, h, edge) {
  const out = [], b = Math.min(0.14, edge / 4), gap = 0.03;
  const section = [[gap, 0, -1, 0], [gap, RIM - b, -1, 0], [gap + b, RIM, 0, 1], [edge - b, RIM, 0, 1], [edge, RIM - b, 1, 0], [edge, -BASE, 1, 0]];
  const quad = (...c) => { for (const k of [0, 1, 2, 0, 2, 3]) out.push(...c[k]); };
  for (let k = 0; k < 4; k++) {
    const c = [1, 0, -1, 0][k], d = [0, 1, 0, -1][k], across = k % 2 ? h / 2 : w / 2, along = k % 2 ? w / 2 : h / 2;
    const at = ([o, z, nx, nz], end) => { const x = across + o, y = end * (along + o); return [x * c - y * d, x * d + y * c, z, nx * c, nx * d, nz]; };
    for (let j = 0; j + 1 < section.length; j++) quad(at(section[j], -1), at(section[j + 1], -1), at(section[j + 1], 1), at(section[j], 1));
  }
  return new Float32Array(out);
}

const FLAT = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0].flatMap((v, i, all) => i % 3 === 2 ? [v, 0, 0, 1] : [v]));

class Lit extends Stage {
  constructor(canvas, gl, wake) {
    super(canvas, wake);
    this.gl = gl;
    const program = (v, f) => {
      const p = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
      return { p, at };
    };
    this.paint = program(VERTEX, FRAGMENT);
    this.depth = program(VERTEX, "#version 300 es\nprecision lowp float; void main() {}");
    this.copy = program(FULL, COPY);
    this.resolve = program(FULL, RESOLVE);
    const buffer = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    this.tileBuffer = buffer(tileMesh()); this.flatBuffer = buffer(FLAT); this.rimBuffer = gl.createBuffer(); this.instances = gl.createBuffer();
    const mesh = (b, instanced) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      if (instanced) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
        for (const [slot, offset] of [[2, 0], [3, 16]]) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, offset); gl.vertexAttribDivisor(slot, 1); }
      }
      return v;
    };
    this.many = mesh(this.tileBuffer, true); this.one = mesh(this.tileBuffer, false); this.plane = mesh(this.flatBuffer, false); this.rim = mesh(this.rimBuffer, false);
    gl.bindVertexArray(null);
    const small = Math.min(screen.width, screen.height) < 700;
    this.maps = [0, 1].map(() => this.shadowMap(small ? 1024 : 2048));
    this.mapSize = small ? 1024 : 2048; this.batch = 4; this.done = 0; this.targets = null;
    if (!this.target(8, 8)) throw new Error("no float target");
  }

  shadowMap(size) {
    const gl = this.gl, texture = gl.createTexture(), frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    return { texture, frame };
  }

  target(w, h) {
    const gl = this.gl, texture = gl.createTexture(), frame = gl.createFramebuffer(), depth = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && { texture, frame, depth, free: () => { gl.deleteTexture(texture); gl.deleteFramebuffer(frame); gl.deleteRenderbuffer(depth); } };
  }

  changed() { this.done = 0; this.stale = true; this.wake(); }

  place(size, rect) {
    // Two pixels per point are enough for the eye, and five million in all for the device.
    const ratio = this.ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(5e6 / Math.max(1, size[0] * size[1]))), w = Math.max(1, Math.round(size[0] * ratio)), h = Math.max(1, Math.round(size[1] * ratio));
    if (this.canvas.width !== w || this.canvas.height !== h || !this.targets) {
      this.canvas.width = w; this.canvas.height = h;
      this.targets?.forEach(t => t.free());
      this.targets = [this.target(w, h), this.target(w, h)];
      super.place(size, rect);
      if (this.tiles.length || this.sockets.length) this.frame(performance.now()); // a new size clears the canvas: draw at once, not one frame later
      return;
    }
    super.place(size, rect);
  }

  upload(now) {
    const gl = this.gl, data = new Float32Array((this.tiles.length + this.sockets.length) * 8);
    let n = 0;
    const put = (x, y, a, c, z) => { data.set([x, y, Math.cos(a), Math.sin(a), ...c, z], n * 8); n++; };
    this.tiles.forEach((t, i) => { const z = this.lift(t, i, now); if (z !== null) put(t.x, t.y, t.deg * Math.PI / 180, t.colour ?? tiltColour(t.deg, this.dark), z); });
    const socket = LOOK[this.dark ? "dark" : "light"].socket;
    for (const s of this.sockets) put(s.x, s.y, 0, socket, 0.09 - HEIGHT);
    this.count = n;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const key = [this.w, this.h].join();
    if (this.rimKey !== key) {
      const mesh = rimMesh(this.w, this.h, this.edge());
      this.rimKey = key; this.rimCount = mesh.length / 6;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.rimBuffer); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    }
  }

  solids(at, shadow) {
    const gl = this.gl, style = LOOK[this.dark ? "dark" : "light"];
    const fixed = (colour, x = 0, y = 0, z = 0, size = [1, 1, 1]) => { gl.vertexAttrib4f(2, x, y, 1, 0); gl.vertexAttrib4f(3, ...colour, z); gl.vertexAttrib3f(4, ...size); };
    gl.vertexAttrib3f(4, 1, 1, 1);
    if (!shadow) gl.uniform1f(at.uCraft, 0.035);
    gl.bindVertexArray(this.many); gl.drawArraysInstanced(gl.TRIANGLES, 0, 54, this.count);
    if (!shadow) { gl.uniform1f(at.uCraft, 0); gl.uniform1f(at.uGloss, style.gloss * 0.25); }
    gl.bindVertexArray(this.rim); fixed(style.rim); gl.drawArrays(gl.TRIANGLES, 0, this.rimCount);
    if (this.bar) { gl.bindVertexArray(this.one); fixed(style.gate, 0, this.bar.y, 0, [this.w * 1.015, 0.16, GATE / HEIGHT]); gl.drawArrays(gl.TRIANGLES, 0, 54); }
    if (!shadow) { gl.bindVertexArray(this.plane); fixed(this.pale ? style.pale : style.floor, 0, 0, 0, [this.w + 0.1, this.h + 0.1, 1]); gl.drawArrays(gl.TRIANGLES, 0, 6); }
  }

  lamp(direction) {
    const up = Math.abs(direction[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1], right = unit(cross(up, direction)), top = cross(direction, right);
    const view = look([0, 0, 0], right, top, direction), e = this.edge(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-BASE, this.kind ? 5.6 : this.bar ? GATE : 1]) {
      const q = apply(view, [x * (this.w / 2 + e), y * (this.h / 2 + e), z]);
      for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); }
    }
    const size = [0, 1, 2].map(i => (hi[i] - lo[i]) * (i < 2 ? 1.05 : 1.1)), mid = [0, 1, 2].map(i => (hi[i] + lo[i]) / 2);
    return mul(new Float32Array([2 / size[0], 0, 0, 0, 0, 2 / size[1], 0, 0, 0, 0, -2 / size[2], 0, -2 * mid[0] / size[0], -2 * mid[1] / size[1], 2 * mid[2] / size[2], 1]), view);
  }

  sample(i) {
    const gl = this.gl, style = LOOK[this.dark ? "dark" : "light"], [key, sky] = rays(i);
    const lamps = [key, sky].map(d => ({ d, m: this.lamp(d) }));
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    gl.useProgram(this.depth.p); gl.viewport(0, 0, this.mapSize, this.mapSize); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    lamps.forEach((l, k) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.maps[k].frame); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.depth.at.uView, false, l.m); this.solids(this.depth.at, true);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const cam = this.camera([frac(0.5 + i * 0.7548776662466927) - 0.5, frac(0.5 + i * 0.3819660112501051) - 0.5].map(j => j / this.ratio));
    const { p, at } = this.paint;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[0].frame); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p);
    this.maps.forEach((m, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, m.texture); });
    gl.uniform1i(at.uMapA, 0); gl.uniform1i(at.uMapB, 1);
    gl.uniformMatrix4fv(at.uView, false, cam.vp); gl.uniformMatrix4fv(at.uShadowA, false, lamps[0].m); gl.uniformMatrix4fv(at.uShadowB, false, lamps[1].m);
    gl.uniform3fv(at.uLampA, key); gl.uniform3fv(at.uLampB, sky); gl.uniform3fv(at.uTintA, style.keyTint); gl.uniform3fv(at.uTintB, style.skyTint);
    gl.uniform3fv(at.uEye, cam.eye); gl.uniform3fv(at.uShade, style.shade);
    gl.uniform1f(at.uKey, style.key); gl.uniform1f(at.uSky, style.sky); gl.uniform1f(at.uGloss, style.gloss); gl.uniform1f(at.uStrength, style.shadeStrength); gl.uniform1f(at.uBounce, style.bounce); gl.uniform1i(at.uGround, 0);
    gl.uniform2f(at.uSoft, 0.004, i * 1.7);
    this.solids(at, false);
    gl.uniform1i(at.uGround, 1); gl.uniform2f(at.uSoft, this.kind ? 0.012 : 0.05, i * 1.7); gl.bindVertexArray(this.plane);
    gl.vertexAttrib4f(2, 0, 0, 1, 0); gl.vertexAttrib4f(3, 0, 0, 0, -BASE); gl.vertexAttrib3f(4, this.w * 6, this.h * 6, 1); gl.drawArrays(gl.TRIANGLES, 0, 6);
    // Add this sample to the running sum.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[1].frame);
    gl.disable(gl.DEPTH_TEST);
    if (this.done === 0) gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.copy.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.targets[0].texture); gl.uniform1i(this.copy.at.uImage, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    this.done++;
  }

  /** Draws one frame; returns true while there is more to draw. */
  frame(now) {
    if (!this.targets) return false;
    const gl = this.gl, moving = this.settle(now);
    // Slower machines get fewer samples per frame. Two very slow frames in a row: this machine gets the other drawing.
    const gap = now - (this.last ?? now); this.last = now;
    this.batch = Math.min(8, Math.max(1, this.batch + (gap > 26 ? -1 : gap && gap < 18 ? 0.34 : 0)));
    this.slow = gap > 250 ? (this.slow ?? 0) + 1 : 0;
    if (this.slow > 1) { this.canvas.dispatchEvent(new CustomEvent("tooslow")); return false; }
    if (moving) this.done = 0;
    if (moving || this.stale) { this.upload(now); this.stale = false; }
    const upTo = Math.min(SAMPLES, this.done + (moving || this.done ? Math.floor(this.batch) : 6));
    while (this.done < upTo) this.sample(this.done);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.resolve.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.targets[1].texture);
    gl.uniform1i(this.resolve.at.uImage, 0); gl.uniform1f(this.resolve.at.uCount, this.done); gl.bindVertexArray(this.plane); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const more = moving || this.done < SAMPLES;
    if (!more) this.last = undefined;
    return more;
  }
}

const EDGE = 0.034; // how wide the light on the edge of a tile is drawn
/** How much each of `count` layers must darken so that all of them together darken by `total`. */
const layer = (total, count) => 1 - (1 - Math.min(0.97, total)) ** (1 / count);

/** The same tray as 2D polygons, for devices that would draw WebGL on the processor. A face gets its colour from the formula of the
 *  shader, worked out once per face. A shadow is the outline of a solid, moved along the rays of the light; many of them on a small
 *  canvas, enlarged, make it soft. A change shows a draft at once; the full picture is made behind it, a few milliseconds per frame. */
class Plain extends Stage {
  constructor(canvas, wake) {
    super(canvas, wake);
    this.front = canvas.getContext("2d");
    [this.back, this.small] = [0, 1].map(() => document.createElement("canvas").getContext("2d"));
    this.stirred = -1e9; this.work = null; this.drafted = false;
  }
  changed() { this.work = null; this.drafted = false; this.wake(); }
  look(turn) { this.stirred = performance.now(); super.look(turn); } // while the reader turns the tray there are only drafts
  raise(i) { if (i === this.raised) return; this.raised = i; this.work = null; this.wake(); } // the old picture stays until the new one is ready

  place(size, rect) {
    const ratio = Math.min(2, window.devicePixelRatio || 1), [w, h] = size.map(v => Math.max(1, Math.round(v * ratio))), { canvas } = this;
    super.place(size, rect);
    if (canvas.width === w && canvas.height === h) return;
    for (const c of [canvas, this.back.canvas]) { c.width = w; c.height = h; }
    this.small.canvas.width = Math.ceil(size[0] / 3); this.small.canvas.height = Math.ceil(size[1] / 3);
    if (this.kind !== "lay") this.frame(performance.now()); // a new size clears the canvas: draw at once, not one frame later
  }

  frame(now) {
    const began = performance.now(), moving = this.settle(now);
    if (moving || !this.drafted) {
      for (const _ of this.paint(this.front, true, now)); // a draft is drawn in one go
      this.drafted = true;
      if (moving && performance.now() - began > 80) this.kind = ""; // too slow to be a movement: the tiles lie at once
      return true;
    }
    if (began - this.stirred < 160) return true;
    this.work ??= this.paint(this.back, false, now);
    while (!this.work.next().done) if (performance.now() - began > 14) return true;
    this.work = null;
    this.front.setTransform(1, 0, 0, 1, 0, 0); this.front.globalCompositeOperation = "copy"; this.front.drawImage(this.back.canvas, 0, 0); this.front.globalCompositeOperation = "source-over";
    return false;
  }

  /** The colour of a face with normal `n` at the point `p`; `a` and `b` say how much of the lamp and of the sky it sees. */
  shade(colour, n, p, a = 1, b = 1, gloss = 0.25) {
    const { key, sky, keyTint, skyTint, bounce, gloss: shine } = this.style, v = unit(sub(this.eye, p)), t = Math.min(1, Math.max(0, (p[2] + 0.3) / 0.8));
    const lamp = key * Math.min(1.7, Math.max(0, dot(n, LAMP)) / LAMP[2]) * a, above = sky * (0.29 + 0.71 * Math.max(0, n[2])) * b, paper = bounce * (0.5 - 0.5 * n[2]) * (0.35 + 0.65 * t * t * (3 - 2 * t));
    const glow = Math.max(0, dot(n, unit([LAMP[0] + v[0], LAMP[1] + v[1], LAMP[2] + v[2]]))) ** 60 * shine * gloss * a + (1 - Math.max(0, dot(n, v))) ** 4 * 0.12 * b;
    return css(colour.map((c, i) => Math.min(1, c * (keyTint[i] * lamp + skyTint[i] * above + paper) + glow * keyTint[i])));
  }

  /** Where a point of the scene lies on the canvas; as `project`, for the camera of this picture. */
  spot(x, y, z) {
    const m = this.view, d = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / d + 1) * this.size[0] / 2, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / d) * this.size[1] / 2];
  }
  go(x, y, z, start) { const [px, py] = this.spot(x, y, z); if (start) this.pen.moveTo(px, py); else this.pen.lineTo(px, py); }
  /** A polygon through the points `at`, each on its own level. */
  path(at, z) { at.forEach((p, i) => this.go(p[0], p[1], z[i] ?? z[0], !i)); this.pen.closePath(); }
  face(colour, at, z) { this.pen.fillStyle = colour; this.pen.beginPath(); this.path(at, z); this.pen.fill(); }

  /** Adds the shadow of an upright solid on the level `z` to the path. `foot` runs against the clock. */
  cast(foot, low, high, z, ray) {
    const kx = -ray[0] / ray[2], ky = -ray[1] / ray[2];
    for (let i = 0; i < 4; i++) {
      const p = foot[i], q = foot[(i + 1) % 4], d = ((q[1] - p[1]) * kx > (q[0] - p[0]) * ky ? high : low) - z;
      this.go(p[0] + kx * d, p[1] + ky * d, z, !i); this.go(q[0] + kx * d, q[1] + ky * d, z);
    }
    this.pen.closePath();
  }
  /** Lays the shadows that `draw` adds for each of `count` rays over the picture. */
  *veil(count, strength, draw, wide) {
    const c = this.pen, s = this.small, { width, height } = s.canvas;
    s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, width, height); s.setTransform(width / this.size[0], 0, 0, height / this.size[1], 0, 0); s.fillStyle = css(this.style.shade);
    for (let i = 0; i < count; i++) for (const [k, ray] of rays(i, wide).entries()) {
      this.pen = s; s.globalAlpha = layer((k ? this.style.sky : this.style.key) * strength, count); s.beginPath(); draw(ray); s.fill(); this.pen = c;
      yield;
    }
    c.imageSmoothingQuality = "high"; c.drawImage(s.canvas, 0, 0, ...this.size);
  }

  /** A box: the sides that face the reader, the top, and the light on its upper edges. */
  block(foot, low, high, colour, { noise = [0, 0, 0], gloss = 1, rough = false, open = 0.5 } = {}) {
    const mid = [(foot[0][0] + foot[2][0]) / 2, (foot[0][1] + foot[2][1]) / 2, high], tint = colour.map(c => c * (1 + noise[2])), sides = foot.map((p, i) => { const q = foot[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l, 0]; });
    sides.forEach((n, i) => { const p = foot[i], q = foot[(i + 1) % 4]; if (n[0] * (this.eye[0] - p[0]) + n[1] * (this.eye[1] - p[1]) > 0) this.face(this.shade(tint, n, [p[0], p[1], low + 0.2], open * 0.4, open, 0), [p, q, q, p], [low, low, high, high]); });
    this.face(this.shade(tint, unit([noise[0], noise[1], 1]), mid, 1, 0.97, gloss), foot, [high]);
    if (rough) return;
    const inner = foot.map((p, i) => { const m = sides[i], n = sides[(i + 3) % 4]; return [p[0] - EDGE * (m[0] + n[0]), p[1] - EDGE * (m[1] + n[1])]; });
    sides.forEach((n, i) => this.face(this.shade(tint, unit([n[0], n[1], 0.62]), mid, 1, 0.6, gloss), [foot[i], foot[(i + 1) % 4], inner[(i + 1) % 4], inner[i]], [high]));
  }

  /** Draws the whole tray. It stops now and then, so that the page can do something else in between. */
  *paint(pen, rough, now) {
    const c = this.pen = pen, ratio = this.canvas.width / this.size[0], cam = this.camera();
    const style = this.style = LOOK[this.dark ? "dark" : "light"], e = this.edge(), W = this.w / 2, H = this.h / 2, b = Math.min(0.14, e / 4);
    this.view = cam.vp; this.eye = cam.eye;
    const foot = (x, y, w, h = w, a = 0) => { const s = Math.sin(a), k = Math.cos(a); return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + u * k - v * s, y + u * s + v * k]); };
    const away = (p, q) => Math.hypot(q.x - cam.eye[0], q.y - cam.eye[1]) - Math.hypot(p.x - cam.eye[0], p.y - cam.eye[1]); // the far ones first
    const hash = (x, y) => 0.035 * (frac(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) - 0.5), noise = (x, y) => [hash(x, y), hash(y + 3, x), hash(y, x)];
    const solids = this.tiles.map((t, i) => { const a = t.deg * Math.PI / 180; return { t, z: this.lift(t, i, now), foot: foot(t.x, t.y, 0.492, 0.492, a), noise: noise(t.x + Math.cos(a), t.y + Math.sin(a)) }; })
      .filter(o => o.z !== null).sort((p, q) => away(p.t, q.t)), standing = solids.filter(o => o.z < 0.01), up = solids.filter(o => o.z >= 0.01);
    const walls = [foot(W + e / 2, 0, e / 2, H + e), foot(-W - e / 2, 0, e / 2, H + e), foot(0, H + e / 2, W, e / 2), foot(0, -H - e / 2, W, e / 2)], gate = this.bar && foot(0, this.bar.y, W, 0.08);
    const inside = foot(0, 0, W + 0.05, H + 0.05), within = z => { c.save(); c.beginPath(); this.path(inside, [z]); c.clip(); };
    c.canvas.width = this.canvas.width; c.setTransform(ratio, 0, 0, ratio, 0, 0); // empties the canvas, also of what a picture that was given up left set
    // On the paper around the tray
    yield* this.veil(rough ? 8 : 64, style.shadeStrength * 0.9, ray => this.cast(foot(0, 0, W + e, H + e), -BASE, RIM, -BASE, ray), 2.4);
    // Inside the tray: the floor, the empty places, and the shadows of all that stands on them
    const low = this.sockets.length ? 0.09 : 0;
    this.face(this.shade(this.pale ? style.pale : style.floor, [0, 0, 1], [0, 0, 0]), inside, [0]);
    within(0);
    for (const s of this.sockets.slice().sort(away)) this.block(foot(s.x, s.y, 0.492), 0, low, style.socket, { rough, noise: noise(s.x, s.y) });
    yield* this.veil(rough ? 1 : 14, this.pale ? 0.85 : 1.3, ray => { for (const o of solids) this.cast(o.foot, o.z, o.z + HEIGHT, low, ray); for (const w of walls) this.cast(w, low, RIM, low, ray); if (gate) this.cast(gate, low, GATE, low, ray); });
    c.restore();
    // The rim is one ring of strips. A strip lies on side `k`, between two offsets and heights, and its colour runs from one to the other.
    const out = [[1, 0], [0, 1], [-1, 0], [0, -1]], corner = (k, o) => [(k < 2 ? 1 : -1) * (W + o), (k === 1 || k === 2 ? 1 : -1) * (H + o)];
    const strip = (k, side, sky, ...ends) => {
      const [p, q] = ends.map(([o, z]) => [out[k][0] * (W + o), out[k][1] * (H + o), z]), n = ([, , flat, up]) => unit([out[k][0] * side * flat, out[k][1] * side * flat, up]);
      if (Math.max(dot(n(ends[0]), sub(cam.eye, p)), dot(n(ends[1]), sub(cam.eye, q))) <= 0) return;
      const [[o1, z1], [o2, z2]] = ends, next = (k + 1) % 4, from = this.spot(...p), to = this.spot(...q), [u, v] = [corner(k, o1), corner(next, o1)].map(o => this.spot(...o, z1)), l = Math.hypot(v[0] - u[0], v[1] - u[1]), over = [(v[1] - u[1]) / l, (u[0] - v[0]) / l];
      const d = (to[0] - from[0]) * over[0] + (to[1] - from[1]) * over[1], run = c.createLinearGradient(...from, from[0] + over[0] * d, from[1] + over[1] * d); // straight across the strip
      ends.forEach((end, i) => run.addColorStop(i, this.shade(style.rim, n(end), i ? q : p, sky < 0.7 ? 0.3 : 1, sky)));
      this.face(run, [corner(k, o1), corner(next, o1), corner(next, o2), corner(k, o2)], [z1, z1, z2, z2]);
      c.strokeStyle = run; c.lineWidth = 0.6; c.stroke(); // closes the seams between the strips
    };
    for (let k = 0; k < 4; k++) strip(k, -1, 0.5, [0.03, 0, 1, 0], [0.03, RIM - b, 1, 0]);
    const tile = o => this.block(o.foot, o.z, o.z + HEIGHT, o.t.colour ?? tiltColour(o.t.deg, this.dark), { rough, noise: o.noise });
    let barred = !gate;
    const bar = () => { this.block(gate, 0, GATE, style.gate, { gloss: 0.25, open: 0.9 }); barred = true; };
    for (const [i, o] of standing.entries()) { if (!barred && o.t.y < this.bar.y) bar(); tile(o); if (i % 24 === 23) yield; }
    if (!barred) bar();
    // The rim stands higher than the tiles and throws a narrow shadow on them; so does a tile that is lifted.
    if (standing.length) {
      within(HEIGHT);
      yield* this.veil(rough ? 2 : 8, 0.8, ray => { if (!this.pale) for (const w of walls) this.cast(w, HEIGHT, RIM, HEIGHT, ray); for (const o of up) this.cast(o.foot, o.z + 0.2, o.z + HEIGHT, HEIGHT, ray); });
      c.restore();
    }
    for (const k of [1, 0, 2, 3]) {
      strip(k, -1, 0.9, [0.03, RIM - b, 1, 0], [0.03 + b, RIM, 0, 1]); strip(k, 1, 1, [0.03 + b, RIM, 0, 1], [e - b, RIM, 0, 1]);
      strip(k, 1, 0.9, [e - b, RIM, 0, 1], [e, RIM - b, 1, 0]); strip(k, 1, 0.9, [e, RIM - b, 1, 0], [e, -BASE, 1, 0]);
    }
    if (gate) this.block(gate, RIM, GATE, style.gate, { gloss: 0.25, open: 0.9 }); // its upper part stands in front of the rim
    up.forEach(tile);
  }
}

const BY_HAND = /swiftshader|llvmpipe|softpipe|software|basic render/i; // names of drivers that do a chip's work on the processor

/** Starts the drawing that this device can run. It draws only after a change and stops when the picture is finished.
 *  `host` hears "flat" when the drawing fails or is too slow; the page then starts it again with `flat`. */
export function makeScene(host, { flat = false } = {}) {
  let scene, asleep = true, visible = true;
  const awake = () => visible && !document.hidden && scene.canvas.isConnected; // a scene that was replaced has left the page
  const tick = now => { asleep = !(awake() && scene.frame(now)); if (!asleep) requestAnimationFrame(tick); };
  const wake = () => { if (asleep && scene && awake()) { asleep = false; requestAnimationFrame(tick); } };
  const canvas = () => { const c = document.createElement("canvas"); host.replaceChildren(c); return c; };
  if (!flat) try {
    const c = canvas(), gl = c.getContext("webgl2", { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    const name = () => { const plain = String(gl.getParameter(gl.RENDERER)); return /webkit/i.test(plain) ? String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : plain; };
    if (gl && !BY_HAND.test(name()) && (gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) {
      scene = new Lit(c, gl, wake);
      for (const event of ["webglcontextlost", "tooslow"]) c.addEventListener(event, () => host.dispatchEvent(new CustomEvent("flat")), { once: true });
    }
  } catch (error) { console.warn("3D view not available, drawing it flat:", error.message); }
  scene ??= new Plain(canvas(), wake);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(host);
  document.addEventListener("visibilitychange", wake);
  return scene;
}
