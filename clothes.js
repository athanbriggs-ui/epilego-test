// The clothes in 3D. Each piece is a hollow shape built from its front and back pictures (clothes.bin), wearing those pictures.
// window.clothes(ring) resolves to { turn(d), spin(on), look(angle), ... } or to null when 3D isn't available, and then the plain pictures stay.
window.clothes = async (ring, onturn, onlost) => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion:reduce)');
  let bin; try { const r = await fetch('clothes.bin'); if (!r.ok) return null; bin = await r.arrayBuffer(); } catch { return null; }
  const hl = new DataView(bin).getUint32(0, true), pieces = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, hl))), base = 4 + hl;
  const make = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? new Proxy({}, { get: (c, k) => k === 'p' ? p : c[k] ??= gl.getUniformLocation(p, k) }) : null;
  };
  const cloth = make(`layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in float S;
    uniform vec4 at; uniform vec2 turn, size, view; uniform float cam, scale; out vec3 n, m, o, e; out vec2 uv; flat out float side;
    vec3 ry(vec3 p) { return vec3(p.x * turn.x + p.z * turn.y, p.y, p.z * turn.x - p.x * turn.y); }
    void main() {
      vec3 p = P / 8.; o = p; uv = vec2(p.x / size.x + .5, .5 - p.y / size.y); side = S; n = ry(N); m = N;
      vec3 w = ry(p) * scale * at.w + at.xyz; e = vec3(0, 0, cam) - w; float d = cam - w.z;
      gl_Position = vec4(w.xy * 2. / view * cam, (d - cam) * .5 , d);
    }`, `in vec3 n, m, o, e; in vec2 uv; flat in float side; uniform sampler2D pic; uniform float far, tone; out vec4 c;
    float h(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    void main() {
      vec3 N = normalize(n), V = normalize(e); bool inside = !gl_FrontFacing || side > 1.5; if (!gl_FrontFacing) N = -N;
      vec3 t = texture(pic, vec2((clamp(uv.x, .002, .998) + min(side, 1.)) * .5, uv.y)).rgb; t *= t;
      // the pictures have no sides, so the turn of the cloth is plain fabric
      vec3 plain = vec3(tone) * (.84 + .3 * h(floor(vec2(o.z + o.x, o.y) * 1.4)));
      float flat_ = smoothstep(.05, .32, abs(normalize(m).z));
      t = inside ? plain * .5 : mix(plain, t, flat_);
      float key = max(dot(N, normalize(vec3(-.45, .62, .65))) * .7 + .3, 0.), rim = pow(1. - max(dot(N, V), 0.), 3.);
      float left = max(dot(N, normalize(vec3(-1, .25, -.1))), 0.), right = max(dot(N, normalize(vec3(1, .1, .05))), 0.);
      vec3 l = t * (.42 + key * 1.0) + (inside ? 0. : 1.) * (vec3(.017, .017, .019) * pow(key, 2.) * .55 + vec3(.05, .052, .06) * (rim * .35 + left * left * .46 + right * right * .16));
      c = vec4(mix(sqrt(l), vec3(.937, .910, .871), far), 1);
    }`);
  const shade = make(`uniform vec4 box; uniform vec2 view; uniform float cam; out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 p = box.xy + q * box.zw; gl_Position = vec4(p * 2. / view, .99, 1); }`,
    `in vec2 q; uniform float dark; out vec4 c; void main() { float a = pow(max(1. - dot(q, q), 0.), 2.) * dark; c = vec4(vec3(.16, .12, .07) * a, a); }`);
  if (!cloth || !shade) return null;

  const list = [...ring.children].map(li => pieces.find(p => p.id === li.dataset.piece));
  try {
    await Promise.all(list.map(async p => {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.src = `img/${p.id}-3d.webp`; await im.decode();
      p.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, base + p.at, p.v * 10), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.BYTE, false, 10, 9);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bin, base + p.at + p.v * 10, p.i * 2), gl.STATIC_DRAW);
    }));
  } catch { return null; }

  let items = [], at = 0, pos = 0, spinning = !still.matches, W, H, k, seen = false, raf = 0, last = 0, drag = null, dirty = true;
  const n = list.length, // the tee turns its printed back to the reader first
    rest = list.map(p => p.id === 'tee' ? Math.PI : 0), faces = list.map((_, i) => rest[i] + (i ? (i === 1 ? -.42 : .42) : 0)), push = list.map(() => 0);
  let goal = null; // the angle a Front or Back button asked for
  const front = () => ((at % n) + n) % n;
  const alone = () => W < 700; // on a phone only the front piece turns, to go easy on the battery
  const size = () => {
    const r = ring.parentNode.getBoundingClientRect(); W = r.width; H = r.height; k = Math.min(alone() ? 1.75 : 2, devicePixelRatio || 1);
    cv.width = Math.round(W * k); cv.height = Math.round(H * k); dirty = true; go();
  };
  const draw = () => {
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const phone = W < 700, cam = 2.6 * H, big = n < 2 ? Math.min(H * .98, W * .9) : Math.min(H * .8, W * (phone ? .8 : .39)), rx = phone ? W * .82 : W * .4,
      floor = H * .035 - big * .44; // every hem in the carousel sits on this line
    items = list.map((p, i) => {
      const t = (i - pos) * TAU / n, tall = p.id === 'sweats', s = tall ? Math.min(big / (p.h * .86), H * (n < 2 ? .88 : .7) / p.h) : big / (p.w * .97), z = (Math.cos(t) - 1) * H * .62;
      return { p, i, x: Math.sin(t) * rx, y: n < 2 ? H * (tall ? .012 : .035) : floor + p.h * s / 2 + (tall ? H * .03 : 0), z, s, back: Math.cos(t) };
    }).sort((a, b) => a.z - b.z);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(shade.p); gl.uniform2f(shade.view, W, H);
    for (const o of items) {
      const m = cam / (cam - o.z), a = Math.abs(Math.cos(faces[o.i])), w = o.p.w * o.s * (.3 + .26 * a) * m;
      gl.uniform4f(shade.box, o.x * m, o.y * m - (o.p.h * o.s / 2 + H * .045) * m, w, H * .035 * m); gl.uniform1f(shade.dark, .42 * Math.min(1, Math.max(0, 1.3 + o.back))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.enable(gl.DEPTH_TEST); gl.useProgram(cloth.p); gl.uniform2f(cloth.view, W, H); gl.uniform1f(cloth.cam, cam); gl.uniform1f(cloth.scale, 1); gl.uniform1i(cloth.pic, 0);
    for (const o of items) {
      const f = faces[o.i]; gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(cloth.at, o.x, o.y, o.z, o.s); gl.uniform2f(cloth.turn, Math.cos(f), Math.sin(f)); gl.uniform1f(cloth.tone, o.p.c); gl.uniform2f(cloth.size, o.p.w, o.p.h); gl.uniform1f(cloth.far, .035 * (1 - o.back)); 
      gl.bindTexture(gl.TEXTURE_2D, o.p.tex); gl.bindVertexArray(o.p.vao); gl.drawElements(gl.TRIANGLES, o.p.i, gl.UNSIGNED_SHORT, 0);
    }
  };
  const frame = t => {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; let more = false;
    if (Math.abs(at - pos) > .0005) { pos = still.matches ? at : pos + (at - pos) * (1 - Math.exp(-dt * 5)); more = true; } else pos = at;
    faces.forEach((f, i) => {
      if (drag && i === front()) return;
      if (goal !== null && i === front()) {
        faces[i] = still.matches ? goal : f + (goal - f) * (1 - Math.exp(-dt * 5));
        if (Math.abs(goal - faces[i]) < .002) { faces[i] = goal; goal = null; } else more = true;
        return;
      }
      if (Math.abs(push[i]) > .01) { faces[i] += push[i] * dt; push[i] *= Math.exp(-dt * 2.6); more = true; }
      // slower while the front or back faces the reader, quicker past the sides
      if (spinning && (i === front() || !alone())) { faces[i] += dt * (.62 - .34 * Math.cos(2 * f)) * (i === front() ? 1 : .6); more = true; }
    });
    draw(); dirty = false; if (more && seen && !document.querySelector('dialog[open]')) raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf && seen && !document.querySelector('dialog[open]')) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  addEventListener('close', () => go(), true);
  // which piece is under the pointer, the nearest one first
  const hit = (x, y) => [...items].reverse().find(o => { const m = 2.6 * H / (2.6 * H - o.z); return Math.abs(x - W / 2 - o.x * m) < Math.max(.3, Math.abs(Math.cos(faces[o.i]))) * o.p.w * o.s * m / 2 && Math.abs(H / 2 - y - o.y * m) < o.p.h * o.s * m / 2; })?.i;
  const turn = d => { goal = null; at += d; if (d) { const i = front(); faces[i] = rest[i] - .55 * d; push[i] = 0; } go(); };

  cv.className = 'three'; cv.setAttribute('role', 'img'); ring.after(cv); ring.parentNode.classList.add('live');
  cv.addEventListener('pointerdown', e => { goal = null; drag = { x: e.clientX, x0: e.clientX, v: 0, t: e.timeStamp }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const d = (e.clientX - drag.x) * 5 / Math.min(W, 700), dt = Math.max(8, e.timeStamp - drag.t) / 1000; faces[front()] += d; if (Math.abs(e.clientX - drag.x0) > 6) cv.dispatchEvent(new Event('turned')); drag.v = drag.v * .5 + d / dt * .5; drag.x = e.clientX; drag.t = e.timeStamp; go(); });
  const drop = e => { if (!drag) return; const moved = Math.abs(e.clientX - drag.x0), r = cv.getBoundingClientRect(), i = hit(e.clientX - r.left, e.clientY - r.top); if (e.type === 'pointerup' && moved < 6) { if (i === front()) { if (!still.matches) push[i] = 3; } else if (i !== undefined) onturn((i - front() + n) % n === 1 ? 1 : -1); } else if (!still.matches && e.timeStamp - drag.t < 80) push[front()] = Math.max(-7, Math.min(7, drag.v)); drag = null; go(); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  new ResizeObserver(size).observe(ring.parentNode);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }, { rootMargin: '100px' }).observe(cv);
  cv.addEventListener('webglcontextlost', () => { cv.remove(); ring.parentNode.classList.remove('live'); seen = false; onlost(); });
  return { turn, spin: on => { spinning = on; if (on) goal = null; go(); }, look: a => { const f = faces[front()], T = Math.PI * 2; spinning = false; push[front()] = 0; goal = a + Math.round((f - a) / T) * T; go(); }, canvas: cv, get spinning() { return spinning; }, label: s => cv.setAttribute('aria-label', s), pose: (i, f) => { faces[i] = f; draw(); } };
};
