#!/usr/bin/env node
'use strict';
/*
 * keyflaw-plugins simulator (headless-gl, GLSL ES 1.00, run under xvfb).
 * Invoked by `python3 tools/kf.py sim`; do not call directly unless you know the flags.
 * Every assumption about Keyflaw behaviour is listed in docs/SIMULATOR_LIMITS.md.
 */
const fs = require('fs');
const path = require('path');
const createGL = require('gl');
const { PNG } = require('pngjs');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const SIM_VERSION = '1.0.0';
const RESOLUTIONS = [
  { name: 'landscape', w: 384, h: 216 },
  { name: 'portrait', w: 216, h: 384 },
];
const SHEET_IMAGES = ['opaque', 'transparent', 'video1'];
const ALL_IMAGES = ['opaque', 'transparent', 'video0', 'video1', 'video2'];
const GIF_FRAMES = 16;

// ---------------------------------------------------------------- args
function parseArgs(argv) {
  const a = { approve: false, requireReferences: false };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--approve') a.approve = true;
    else if (k === '--require-references') a.requireReferences = true;
    else if (k.startsWith('--')) a[k.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = argv[++i];
  }
  for (const need of ['pack', 'stage', 'out', 'packName']) {
    if (!a[need]) { console.error('sim: missing --' + need); process.exit(2); }
  }
  return a;
}

// ---------------------------------------------------------------- helpers
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mixf = (a, b, t) => a + (b - a) * t;
function ihash(x, y, k) { // integer hash, deterministic
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function uname(id) { return 'u' + id[0].toUpperCase() + id.slice(1); }
function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function maybeJSON(p, dflt) { try { return readJSON(p); } catch (e) { return dflt; } }

// ---------------------------------------------------------------- test images (top-down premultiplied RGBA8)
function makeImage(kind, W, H) {
  const px = new Uint8Array(W * H * 4);
  const m = Math.min(W, H);
  const k = kind.startsWith('video') ? Number(kind.slice(5)) : 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W, v = (y + 0.5) / H;
      let r, g, b, a = 1;
      if (kind === 'opaque') {
        r = 0.5 + 0.5 * Math.sin(6.2831 * u);
        g = 0.5 + 0.5 * Math.sin(6.2831 * (u * 0.5 + v * 0.5 + 0.33));
        b = 0.5 + 0.5 * Math.sin(6.2831 * (v + 0.66));
        const lum = 0.3 + 0.5 * v; r = mixf(r, lum, 0.4); g = mixf(g, lum, 0.4); b = mixf(b, lum, 0.4);
        const cs = Math.max(4, Math.floor(m / 16));
        if (u < 0.3 && v > 0.6 && v < 0.9) { const c = ((Math.floor(x / cs) + Math.floor(y / cs)) & 1) ? 1 : 0.05; r = g = b = c; }
        const dx = (x - 0.55 * W) / m, dy = (y - 0.4 * H) / m;
        if (Math.hypot(dx, dy) < 0.18) { r = 0.87; g = 0.67; b = 0.55; }
        if (Math.hypot((x - 0.8 * W) / m, (y - 0.7 * H) / m) < 0.08) { r = g = b = 1; }
        if (Math.hypot((x - 0.2 * W) / m, (y - 0.3 * H) / m) < 0.06) { r = g = b = 0; }
        if (Math.abs(y - 0.5 * H) < Math.max(1, H * 0.004)) { r = g = b = 1; }
        if (v > 0.92) { r = g = b = u; }
      } else if (kind === 'glyphs') {
        // Font-free block glyphs (FX), centred with transparent headroom.
        const xx = (x + 0.5 - W * 0.5) / m;
        const yy = (y + 0.5 - H * 0.55) / m;
        const rect = (x0, x1, y0, y1) => smooth(-1 / m, 1 / m,
          Math.min(xx - x0, x1 - xx, yy - y0, y1 - yy));
        const diag = 1 - smooth(0.034, 0.034 + 1 / m,
          Math.min(Math.abs(xx - 0.17 - yy * 0.72), Math.abs(xx - 0.17 + yy * 0.72)));
        a = Math.max(rect(-0.27, -0.20, -0.15, 0.15), rect(-0.25, -0.04, -0.15, -0.08),
          rect(-0.25, -0.08, -0.025, 0.045), diag * rect(0.02, 0.32, -0.15, 0.15));
        r = g = b = 1;
      } else if (kind === 'transparent') {
        const dx = (x - 0.5 * W) / m, dy = (y - 0.5 * H) / m;
        const d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const rad = 0.30 + 0.04 * Math.sin(5 * ang);
        const feather = 3 / m;
        a = 1 - smooth(rad - feather, rad + feather, d);
        r = mixf(1.0, 0.8, v); g = mixf(0.55, 0.15, v); b = mixf(0.1, 0.6, v);
        const rim = smooth(rad - 0.05, rad, d); r = mixf(r, 1, rim * 0.6); g = mixf(g, 1, rim * 0.6); b = mixf(b, 1, rim * 0.6);
        if (d > 0.38 && d < 0.41) { a = 0.5; r = 0.1; g = 0.9; b = 0.95; }
        if (a < 0.003) { a = 0; r = g = b = 0; }
      } else { // video frames: moving shapes + deterministic noise
        r = 0.2 + 0.6 * smooth(0, 1, v + 0.1 * k);
        g = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(8 * (u + 0.12 * k)));
        b = 0.6 - 0.3 * u;
        const st = Math.sin((u + v) * 40 - k * 1.7);
        if (st > 0.85) { r = g = b = 0.9; }
        if (Math.hypot((x - (0.2 + 0.25 * k) * W) / m, (y - 0.5 * H) / m) < 0.16) { r = 0.95; g = 0.3; b = 0.2; }
        const n = (ihash(x, y, k + 1) - 0.5) * 0.05; r += n; g += n; b += n;
      }
      r = clamp(r, 0, 1); g = clamp(g, 0, 1); b = clamp(b, 0, 1);
      const o = ((H - 1 - y) * W + x) * 4; // flip: GL row 0 = image bottom (v=0 is bottom, see SIMULATOR_LIMITS)
      px[o] = Math.round(r * a * 255); px[o + 1] = Math.round(g * a * 255); px[o + 2] = Math.round(b * a * 255); px[o + 3] = Math.round(a * 255);
    }
  }
  return px;
}

// ---------------------------------------------------------------- GL engine
const VERT = 'attribute vec2 aPos;\nvarying vec2 vTex;\nvarying vec2 vLayerUv;\nvoid main(){ vTex = aPos*0.5+0.5; vLayerUv = vTex; gl_Position = vec4(aPos,0.0,1.0); }\n';
const COPY_FRAG = 'precision highp float;\nvarying vec2 vTex;\nuniform sampler2D uTexture;\nvoid main(){ gl_FragColor = texture2D(uTexture, vTex); }\n';

class Engine {
  constructor() {
    this.gl = createGL(16, 16, { preserveDrawingBuffer: true, antialias: false });
    if (!this.gl) throw new Error('headless-gl could not create a context (is xvfb running? use: xvfb-run -a node ...)');
    const gl = this.gl;
    if (!gl.getExtension('OES_texture_float') || !gl.getExtension('OES_texture_float_linear')) throw new Error('float textures unavailable');
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.black = this.texture(1, 1, false, new Uint8Array([0, 0, 0, 0]));
    this.copyProg = this.program(COPY_FRAG).prog;
  }
  texture(w, h, float, data) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  target(w, h, float) {
    const gl = this.gl, tex = this.texture(w, h, float, null), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete (' + st + ') for ' + w + 'x' + h + (float ? ' float' : ''));
    return { tex, fbo, w, h, float };
  }
  free(t) { if (t && t.fbo) { this.gl.deleteFramebuffer(t.fbo); this.gl.deleteTexture(t.tex); } }
  program(fragSrc) {
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      return { s, ok: gl.getShaderParameter(s, gl.COMPILE_STATUS), log: gl.getShaderInfoLog(s) || '' };
    };
    const v = mk(gl.VERTEX_SHADER, VERT), f = mk(gl.FRAGMENT_SHADER, fragSrc);
    if (!v.ok) return { error: 'internal vertex shader failed: ' + v.log };
    if (!f.ok) return { error: f.log.trim() || 'fragment shader failed to compile (no log)' };
    const prog = gl.createProgram();
    gl.attachShader(prog, v.s); gl.attachShader(prog, f.s);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { error: 'link failed: ' + (gl.getProgramInfoLog(prog) || '').trim() };
    const uniforms = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(prog, i);
      uniforms[u.name.replace(/\[0\]$/, '')] = { loc: gl.getUniformLocation(prog, u.name), type: u.type };
    }
    return { prog, uniforms };
  }
  draw(prog, uniforms, target, bind, setters) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.w, target.h);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    let unit = 0;
    for (const [name, tex] of Object.entries(bind)) {
      const u = uniforms[name];
      if (!u) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u.loc, unit++);
    }
    for (const [name, val] of Object.entries(setters)) {
      const u = uniforms[name];
      if (!u) continue;
      if (Array.isArray(val)) {
        if (val.length === 2) gl.uniform2f(u.loc, val[0], val[1]);
        else if (val.length === 3) gl.uniform3f(u.loc, val[0], val[1], val[2]);
      } else gl.uniform1f(u.loc, val);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  read(target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    const buf = target.float ? new Float32Array(target.w * target.h * 4) : new Uint8Array(target.w * target.h * 4);
    gl.readPixels(0, 0, target.w, target.h, gl.RGBA, target.float ? gl.FLOAT : gl.UNSIGNED_BYTE, buf);
    return buf;
  }
}

// ---------------------------------------------------------------- pack loading
function parseColor(s) {
  const m = /^#([0-9a-fA-F]{6})$/.exec(String(s));
  if (!m) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
}

function loadEffects(stage, kind, warn) {
  const out = [];
  let ids;
  if (kind === 'kfplug') ids = readJSON(path.join(stage, 'manifest.json')).effects || [];
  else {
    const suite = readJSON(path.join(stage, 'suite.json'));
    ids = suite.effects || fs.readdirSync(path.join(stage, 'effects')).filter((d) => fs.existsSync(path.join(stage, 'effects', d, 'effect.json'))).sort();
  }
  for (const id of ids) {
    const dir = path.join(stage, 'effects', id);
    const ej = readJSON(path.join(dir, 'effect.json'));
    const eff = { id, name: ej.name || id, dir, meta: ej, params: [], passes: [], presets: ej.presets || [] };
    const rawParams = kind === 'kfplug' ? ej.params || [] : ej.parameters || [];
    for (const p of rawParams) {
      const pid = kind === 'kfplug' ? p.id : p.key;
      const type = String(p.type || 'scalar').toLowerCase();
      if (type === 'color') eff.params.push({ id: pid, type, vec3: true, def: parseColor(p.default), min: [0, 0, 0], max: [1, 1, 1] });
      else if (type === 'choice') eff.params.push({ id: pid, type, def: Number(p.default), min: 0, max: Math.max(0, (p.options || []).length - 1) });
      else if (type === 'bool') eff.params.push({ id: pid, type, def: Number(p.default), min: 0, max: 1 });
      else eff.params.push({ id: pid, type, def: Number(p.default), min: Number(p.min), max: Number(p.max) });
    }
    let passDefs;
    if (kind === 'kfplug') passDefs = (ej.passes || []).map((p) => Object.assign({}, p));
    else if (Array.isArray(ej.passes) && ej.passes.length) passDefs = ej.passes.map((f) => ({ shader: f }));
    else passDefs = [{ shader: 'shader.glsl' }];
    eff.passes = passDefs.map((p) => ({
      file: p.shader, scale: p.scale === undefined ? 1 : Number(p.scale), prevPass: p.prevPass,
      floatTarget: !!p.floatTarget, compOctaves: p.compOctaves, requiredParam: p.requiredParam,
      requiredMinimum: p.requiredMinimum, src: fs.readFileSync(path.join(dir, p.shader), 'utf8'),
    }));
    eff.usesTime = eff.passes.some((p) => /uniform\s+(?:(?:highp|mediump|lowp)\s+)?float\s+([^;]*\b)?uTime\b/.test(p.src));
    eff.layerDurationDefault = 2.0;
    out.push(eff);
  }
  return out;
}

function stateValues(eff, overlay) { // -> {paramId: number|[r,g,b]}
  const v = {};
  for (const p of eff.params) v[p.id] = p.def;
  for (const [k, val] of Object.entries(overlay || {})) if (k in v) v[k] = val;
  return v;
}
function buildStates(eff, testCfg) {
  const st = [];
  st.push({ name: 'default', values: stateValues(eff) });
  const ext = (f) => Object.fromEntries(eff.params.map((p) => [p.id, p[f]]));
  st.push({ name: 'min', values: ext('min') });
  st.push({ name: 'max', values: ext('max') });
  if (eff.meta.newInstanceValues) st.push({ name: 'newInstance', values: stateValues(eff, eff.meta.newInstanceValues) });
  if (eff.meta.thumbnailValues) st.push({ name: 'thumbnail', values: stateValues(eff, eff.meta.thumbnailValues) });
  for (const pr of eff.presets) st.push({ name: 'preset-' + pr.id, values: stateValues(eff, pr.values) });
  const extra = (testCfg.effects && testCfg.effects[eff.id] && testCfg.effects[eff.id].states) || {};
  for (const [n, o] of Object.entries(extra)) st.push({ name: n, values: stateValues(eff, o) });
  return st;
}

// ---------------------------------------------------------------- rendering
function compileEffect(engine, eff, stageRel, failures) {
  let ok = true;
  eff.programs = eff.passes.map((p, i) => {
    const r = engine.program(p.src);
    if (r.error) {
      ok = false;
      failures.push({ rule: 'compile', effect: eff.id, file: stageRel(eff, p.file),
        message: r.error.split('\n').slice(0, 6).join(' | ') + '  (line numbers refer to the staged, include-expanded file)' });
    }
    return r;
  });
  const lastScale = eff.passes[eff.passes.length - 1].scale;
  eff.warnings = eff.warnings || [];
  if (lastScale !== 1) eff.warnings.push(`last pass has scale ${lastScale}; simulator upsamples it bilinearly to full size (Keyflaw behaviour unverified)`);
  eff.passes.forEach((p, i) => {
    if (p.prevPass !== undefined && !(Number.isInteger(p.prevPass) && p.prevPass < i && p.prevPass >= 0)) eff.warnings.push(`pass ${i}: prevPass ${p.prevPass} is not an earlier pass`);
    if (p.compOctaves !== undefined) eff.warnings.push(`pass ${i}: compOctaves pyramid not emulated; run as a normal pass with uPyramidScale=1`);
    const u = engine.programsInfo || null; void u;
  });
  return ok;
}

function renderPipeline(engine, eff, values, inputTex, inW, inH, W, H, t, floatMode, layerDuration) {
  const temps = [];
  const outs = [];
  let prevTex = inputTex;
  for (let i = 0; i < eff.passes.length; i++) {
    const p = eff.passes[i];
    const pw = Math.max(1, Math.round(W * p.scale)), ph = Math.max(1, Math.round(H * p.scale));
    const tgt = engine.target(pw, ph, floatMode || p.floatTarget);
    temps.push(tgt);
    let skip = false;
    if (p.requiredParam) {
      const val = values[p.requiredParam];
      const min = p.requiredMinimum === undefined ? 1e-6 : p.requiredMinimum;
      if (typeof val === 'number' && val < min) skip = true;
    }
    if (skip) {
      engine.draw(engine.copyProg, { uTexture: { loc: engine.gl.getUniformLocation(engine.copyProg, 'uTexture') } }, tgt, { uTexture: prevTex }, {});
    } else {
      const pr = eff.programs[i];
      const prevBound = (Number.isInteger(p.prevPass) && p.prevPass >= 0 && p.prevPass < i) ? outs[p.prevPass].tex : engine.black;
      const setters = { uTexelSize: [1 / pw, 1 / ph], uSrcTexelSize: [1 / inW, 1 / inH], uTime: t, uLayerDuration: layerDuration, uPyramidScale: 1 };
      for (const par of eff.params) setters[uname(par.id)] = values[par.id];
      engine.draw(pr.prog, pr.uniforms, tgt, { uTexture: prevTex, uInput: inputTex, uOriginal: inputTex, uPrev: prevBound }, setters);
    }
    outs.push(tgt);
    prevTex = tgt.tex;
  }
  let last = outs[outs.length - 1];
  if (last.w !== W || last.h !== H) {
    const full = engine.target(W, H, last.float);
    temps.push(full);
    engine.draw(engine.copyProg, { uTexture: { loc: engine.gl.getUniformLocation(engine.copyProg, 'uTexture') } }, full, { uTexture: last.tex }, {});
    last = full;
  }
  const data = engine.read(last);
  temps.forEach((x) => engine.free(x));
  return data;
}

function flipRows(buf, W, H) { // bottom-up -> top-down (works for Uint8 and Float32)
  const out = new buf.constructor(buf.length);
  for (let y = 0; y < H; y++) out.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  return out;
}

function analyzeFloat(f, W, H) {
  let bad = 0, first = null, premulBad = 0, neg = 0;
  for (let i = 0; i < f.length; i += 4) {
    const r = f[i], g = f[i + 1], b = f[i + 2], a = f[i + 3];
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) {
      bad++; if (!first) { const p = i / 4; first = [p % W, Math.floor(p / W)]; }
      continue;
    }
    if (r < -0.01 || g < -0.01 || b < -0.01) neg++;
    const mx = Math.max(r, g, b), ac = clamp(a, 0, 1);
    if (mx > ac + 0.02) premulBad++;
  }
  return { nonFinite: bad, first, premulBad, neg, pixels: W * H };
}
function analyzeByte(u8) {
  let maxA = 0, maxC = 0, sum = 0;
  for (let i = 0; i < u8.length; i += 4) {
    maxA = Math.max(maxA, u8[i + 3]); maxC = Math.max(maxC, u8[i], u8[i + 1], u8[i + 2]);
    sum += u8[i] + u8[i + 1] + u8[i + 2];
  }
  return { maxA, maxC, mean: sum / (u8.length / 4 * 3) };
}

function blankAllowed(cfg, eid, state, image) {
  const list = [].concat(cfg.allowBlank || [], (cfg.effects && cfg.effects[eid] && cfg.effects[eid].allowBlank) || []);
  return list.some((pat) => {
    const parts = String(pat).split(':');
    const want = [eid, state, image];
    return parts.every((p, i) => p === '*' || p === want[i]) && parts.length <= 3;
  });
}

// ---------------------------------------------------------------- compositing / sheets / io
function checker(x, y) { return (((x >> 3) + (y >> 3)) & 1) ? 150 : 190; }
function toDisplay(u8, W, H) { // premult RGBA top-down -> opaque RGB over checkerboard, 2x box downsample
  const cw = W >> 1, ch = H >> 1, out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const i = ((y * 2 + dy) * W + x * 2 + dx) * 4, bg = checker(x * 2 + dx, y * 2 + dy), na = 1 - u8[i + 3] / 255;
      r += u8[i] + bg * na; g += u8[i + 1] + bg * na; b += u8[i + 2] + bg * na;
    }
    const o = (y * cw + x) * 4;
    out[o] = Math.min(255, Math.round(r / 4)); out[o + 1] = Math.min(255, Math.round(g / 4)); out[o + 2] = Math.min(255, Math.round(b / 4)); out[o + 3] = 255;
  }
  return { data: out, w: cw, h: ch };
}
function sheet(rows) { // rows: array of arrays of {data,w,h}
  const cw = rows[0][0].w, ch = rows[0][0].h, gut = 2;
  const W = rows[0].length * cw + (rows[0].length + 1) * gut, H = rows.length * ch + (rows.length + 1) * gut;
  const png = new PNG({ width: W, height: H });
  png.data.fill(40);
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
  rows.forEach((row, ri) => row.forEach((cell, ci) => {
    const ox = gut + ci * (cw + gut), oy = gut + ri * (ch + gut);
    for (let y = 0; y < ch; y++) png.data.set(cell.data.subarray(y * cw * 4, (y + 1) * cw * 4), ((oy + y) * W + ox) * 4);
  }));
  return png;
}
function writePng(p, png) { fs.writeFileSync(p, PNG.sync.write(png, { colorType: 2, deflateLevel: 9 })); }

function compareSheets(cur, refPng, tol) {
  if (cur.width !== refPng.width || cur.height !== refPng.height) return { ok: false, sizeMismatch: true, mean: null, fraction: null };
  let sum = 0, over = 0, n = cur.width * cur.height;
  const diff = new PNG({ width: cur.width, height: cur.height });
  for (let i = 0; i < cur.data.length; i += 4) {
    const d0 = Math.abs(cur.data[i] - refPng.data[i]), d1 = Math.abs(cur.data[i + 1] - refPng.data[i + 1]), d2 = Math.abs(cur.data[i + 2] - refPng.data[i + 2]);
    sum += d0 + d1 + d2; if (Math.max(d0, d1, d2) > 32) over++;
    diff.data[i] = Math.min(255, d0 * 4); diff.data[i + 1] = Math.min(255, d1 * 4); diff.data[i + 2] = Math.min(255, d2 * 4); diff.data[i + 3] = 255;
  }
  const mean = sum / (n * 3), fraction = over / n;
  return { ok: mean <= tol.mean && fraction <= tol.fraction, mean, fraction, diff };
}

// ---------------------------------------------------------------- main
function main() {
  const args = parseArgs(process.argv);
  const stage = path.resolve(args.stage), out = path.resolve(args.out), packDir = path.resolve(args.pack);
  fs.mkdirSync(out, { recursive: true });
  const kind = args.kind || (fs.existsSync(path.join(stage, 'manifest.json')) ? 'kfplug' : 'kfpack');
  const meta = readJSON(path.join(stage, kind === 'kfplug' ? 'manifest.json' : 'suite.json'));
  const testCfg = maybeJSON(path.join(packDir, 'test.json'), {});
  const tol = Object.assign({ mean: 2.0, fraction: 0.005 }, testCfg.tolerance || {});
  const stillTime = testCfg.stillTime === undefined ? 0.5 : Number(testCfg.stillTime);
  const layerDuration = testCfg.layerDuration === undefined ? 2.0 : Number(testCfg.layerDuration);
  const failures = [], warnings = [], references = [], missing = [], effectReports = [];
  const stageRel = (eff, file) => path.relative(stage, path.join(eff.dir, file)).split(path.sep).join('/');

  const engine = new Engine();
  const effects = loadEffects(stage, kind);
  const imageCache = {};
  const getInput = (res, name) => {
    const key = res.name + ':' + name;
    if (!imageCache[key]) {
      const px = makeImage(name, res.w, res.h);
      imageCache[key] = { px, tex: engine.texture(res.w, res.h, false, px) };
    }
    return imageCache[key];
  };

  for (const eff of effects) {
    const er = { id: eff.id, name: eff.name, passes: eff.passes.length, states: [], renders: 0, animated: eff.usesTime, failures: 0, warnings: [] };
    effectReports.push(er);
    const before = failures.length;
    if (!compileEffect(engine, eff, stageRel, failures)) { er.failures = failures.length - before; continue; }
    er.warnings.push(...eff.warnings.map((m) => m));
    const states = buildStates(eff, testCfg);
    er.states = states.map((s) => s.name);
    const premulSeen = {};
    for (const res of RESOLUTIONS) {
      const rows = states.map(() => []);
      for (let si = 0; si < states.length; si++) {
        const st = states[si];
        for (const img of ALL_IMAGES) {
          const input = getInput(res, img);
          const t = stillTime + (img.startsWith('video') ? Number(img.slice(5)) / 30 : 0);
          let fdata, bdata;
          try {
            fdata = renderPipeline(engine, eff, st.values, input.tex, res.w, res.h, res.w, res.h, t, true, layerDuration);
            bdata = renderPipeline(engine, eff, st.values, input.tex, res.w, res.h, res.w, res.h, t, false, layerDuration);
          } catch (e) {
            failures.push({ rule: 'render-error', effect: eff.id, state: st.name, image: img, resolution: res.name, message: String(e.message || e) });
            continue;
          }
          er.renders += 2;
          const fa = analyzeFloat(flipRows(fdata, res.w, res.h), res.w, res.h);
          const label = { effect: eff.id, state: st.name, image: img, resolution: res.name };
          if (fa.nonFinite > 0) failures.push(Object.assign({ rule: 'nan-inf', message: `${fa.nonFinite} non-finite pixel(s) (NaN/Inf), first at x=${fa.first[0]}, y=${fa.first[1]}. NaN can black-screen the GPU on the phone: guard divide/pow/sqrt/normalize.` }, label));
          if (fa.premulBad / fa.pixels > 0.001) premulSeen[st.name] = (premulSeen[st.name] || 0) + 1;
          const top = flipRows(bdata, res.w, res.h);
          const ba = analyzeByte(top);
          if ((ba.maxA === 0 || ba.maxC === 0) && fa.nonFinite === 0 && !blankAllowed(testCfg, eff.id, st.name, img)) {
            failures.push(Object.assign({ rule: 'blank-output', message: (ba.maxA === 0 ? 'output is fully transparent' : 'output is fully black') + '. If that is intended for this state, add "' + eff.id + ':' + st.name + '" to allowBlank in test.json.' }, label));
          }
          const ci = SHEET_IMAGES.indexOf(img);
          if (ci >= 0) rows[si][ci] = toDisplay(top, res.w, res.h);
        }
      }
      for (const [sn, c] of Object.entries(premulSeen)) {
        const msg = `state '${sn}' outputs rgb > alpha (not premultiplied) in ${c} render(s); un-premultiply, do colour maths, then multiply by alpha`;
        if (!er.warnings.includes(msg)) er.warnings.push(msg);
      }
      for (const k of Object.keys(premulSeen)) delete premulSeen[k];
      const sheetPng = sheet(rows);
      const name = `${eff.id}_${res.name}.png`;
      writePng(path.join(out, name), sheetPng);
      const refPath = path.join(packDir, 'references', name);
      if (args.approve) {
        // copied after the loop once we know there are no failures
      } else if (fs.existsSync(refPath)) {
        const ref = PNG.sync.read(fs.readFileSync(refPath));
        const cmp = compareSheets(sheetPng, ref, tol);
        references.push({ name, mean: cmp.mean, fraction: cmp.fraction, ok: cmp.ok, sizeMismatch: !!cmp.sizeMismatch });
        if (!cmp.ok) {
          if (cmp.diff) writePng(path.join(out, name.replace('.png', '_diff.png')), cmp.diff);
          failures.push({ rule: 'reference-mismatch', effect: eff.id, resolution: res.name,
            message: cmp.sizeMismatch ? `${name}: sheet size differs from the approved reference (states/params changed?). Review the new screenshots, then re-approve via the simulate workflow (approve=true).`
              : `${name}: mean diff ${cmp.mean.toFixed(2)} (tol ${tol.mean}), ${(cmp.fraction * 100).toFixed(2)}% pixels differ >32 (tol ${(tol.fraction * 100).toFixed(2)}%). Review ${name.replace('.png', '_diff.png')}; if the change is intended re-approve.` });
        }
      } else missing.push(name);
    }
    // animation GIF + animation sanity
    if (eff.usesTime) {
      try {
        const res = RESOLUTIONS[0];
        const anim = ((testCfg.effects || {})[eff.id] || {}).animation || {};
        const image = anim.image || 'opaque';
        if (![...ALL_IMAGES, 'glyphs'].includes(image)) throw new Error('unknown animation fixture: ' + image);
        const input = getInput(res, image);
        const st = states.find((s) => s.name === (anim.state || 'newInstance')) || (!anim.state && states.find((s) => s.name === 'max'));
        if (!st) throw new Error('unknown animation state: ' + anim.state);
        const gif = GIFEncoder();
        let firstFrame = null, moved = 0;
        for (let f = 0; f < GIF_FRAMES; f++) {
          const t = (f / GIF_FRAMES) * layerDuration;
          const fdata = renderPipeline(engine, eff, st.values, input.tex, res.w, res.h, res.w, res.h, t, true, layerDuration);
          const fa = analyzeFloat(flipRows(fdata, res.w, res.h), res.w, res.h);
          if (fa.nonFinite > 0) failures.push({ rule: 'nan-inf', effect: eff.id, state: st.name, image, resolution: res.name, message: `animation frame t=${t.toFixed(2)}s has ${fa.nonFinite} non-finite pixel(s)` });
          const bdata = renderPipeline(engine, eff, st.values, input.tex, res.w, res.h, res.w, res.h, t, false, layerDuration);
          const disp = toDisplay(flipRows(bdata, res.w, res.h), res.w, res.h);
          er.renders += 2;
          if (!firstFrame) firstFrame = disp.data;
          else { let d = 0; for (let i = 0; i < disp.data.length; i += 16) for (let c = 0; c < 3; c++) d += Math.abs(disp.data[i + c] - firstFrame[i + c]); moved += d; }
          const pal = quantize(disp.data, 256);
          gif.writeFrame(applyPalette(disp.data, pal), disp.w, disp.h, { palette: pal, delay: Math.round(layerDuration / GIF_FRAMES * 1000) });
        }
        gif.finish();
        fs.writeFileSync(path.join(out, `${eff.id}_animated.gif`), Buffer.from(gif.bytes()));
        if (moved === 0) er.warnings.push(`uses uTime but the animation does not change over ${layerDuration}s in state '${st.name}' (speed param 0, or uTime unused?)`);
      } catch (e) {
        failures.push({ rule: 'render-error', effect: eff.id, message: 'animation render failed: ' + String(e.message || e) });
      }
    }
    er.failures = failures.length - before;
  }

  if (args.approve) {
    if (failures.length) {
      console.log('NOT approving references: the simulation has failures.');
    } else {
      const rdir = path.join(packDir, 'references');
      fs.mkdirSync(rdir, { recursive: true });
      for (const f of fs.readdirSync(out)) if (/_(landscape|portrait)\.png$/.test(f)) fs.copyFileSync(path.join(out, f), path.join(rdir, f));
      console.log('approved references written to ' + path.relative(process.cwd(), rdir) + '/');
    }
  }
  if (args.approve && failures.length) missing.push('(approval refused)');
  if (args.requireReferences && missing.length && !args.approve) {
    for (const m of missing) failures.push({ rule: 'reference-missing', message: `no approved reference for ${m}` });
  }

  for (const er of effectReports) for (const w of er.warnings) warnings.push({ effect: er.id, message: w });
  const report = {
    simulator_version: SIM_VERSION, pack: args.packName, kind, id: meta.id, version: meta.version, source_hash: args.sourceHash,
    result: failures.length ? 'failed' : 'passed', resolutions: RESOLUTIONS, sheet_columns: SHEET_IMAGES, sheet_rows: 'one row per state, in effect.states order',
    tolerance: tol, effects: effectReports, failures, warnings, references_compared: references,
    references_missing: args.approve && !failures.length ? [] : missing,
  };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'report.md'), renderMd(report));
  console.log(`sim ${args.packName}: ${report.result.toUpperCase()}  effects=${effectReports.length} renders=${effectReports.reduce((a, e) => a + e.renders, 0)} failures=${failures.length} warnings=${warnings.length} missing-refs=${report.references_missing.length}`);
  for (const f of failures) console.log(`FAIL [${f.rule}] ${[f.effect, f.state, f.image, f.resolution, f.file].filter(Boolean).join(' ')}  ${f.message}`);
  for (const w of warnings) console.log(`WARN ${w.effect}: ${w.message}`);
  process.exit(failures.length ? 1 : 0);
}

function renderMd(r) {
  const L = [];
  L.push(`# Simulation report: ${r.pack} ${r.version}`, '', `Result: **${r.result.toUpperCase()}** (simulator ${r.simulator_version}, source ${r.source_hash})`, '',
    `Resolutions: ${r.resolutions.map((x) => `${x.name} ${x.w}x${x.h}`).join(', ')}. Sheets: columns = ${r.sheet_columns.join(' | ')}; rows = states in order.`, '',
    '| Effect | Passes | Renders | Animated | States (sheet rows, top to bottom) | Failures |', '|---|---|---|---|---|---|');
  for (const e of r.effects) L.push(`| ${e.id} | ${e.passes} | ${e.renders} | ${e.animated ? 'yes' : 'no'} | ${e.states.join(', ')} | ${e.failures} |`);
  if (r.failures.length) { L.push('', '## Failures'); for (const f of r.failures) L.push(`- **${f.rule}** ${[f.effect, f.state, f.image, f.resolution, f.file].filter(Boolean).join(' / ')}: ${f.message}`); }
  if (r.warnings.length) { L.push('', '## Warnings'); for (const w of r.warnings) L.push(`- ${w.effect}: ${w.message}`); }
  if (r.references_compared.length) { L.push('', '## References'); for (const c of r.references_compared) L.push(`- ${c.name}: ${c.ok ? 'ok' : 'MISMATCH'}${c.mean !== null ? ` (mean ${c.mean.toFixed(2)}, ${(c.fraction * 100).toFixed(2)}% over)` : ''}`); }
  if (r.references_missing.length) L.push('', '## Missing approved references', ...r.references_missing.map((m) => `- ${m}`));
  L.push('', 'What the simulator cannot verify: see docs/SIMULATOR_LIMITS.md.', '');
  return L.join('\n');
}

try { main(); } catch (e) { console.error('sim: internal error: ' + (e && e.stack || e)); process.exit(2); }
