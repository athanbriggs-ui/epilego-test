// The ribbon: one strip of cloth that runs the length of the page and follows the reader down it.
// ribbon(points) takes a function that returns the route in page pixels, so it re-routes itself on any screen size.
// It is drawn twice: once under the page's content and once over it, showing only the parts nearer than the content.
// That is how it can pass behind one letter and in front of the next while the letters stay real text.
window.ribbon = route => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, STEP = 9, EXTRA = .3;
  const VS = `#version 300 es
  in vec3 p; in vec3 n; in vec3 r; in vec2 uv; uniform vec4 view; uniform vec3 push; out vec3 N, R; out vec2 q; out float z;
  void main(){ vec2 a = p.xy + push.xy + r.xy * uv.y * push.z; N = n; R = r; q = uv; z = p.z;
    gl_Position = vec4((a.x - view.x) / view.z * 2. - 1., 1. - (a.y - view.y) / view.w * 2., -p.z / 1000., 1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 N, R; in vec2 q; in float z; uniform float head, w, over, shade; out vec4 o;
  void main(){
    float v = q.y, left = head - q.x - w * .42 * (1. - abs(v)), a = clamp(left / fwidth(left) + .5, 0., 1.);
    if (over > .5) a *= smoothstep(0., 5., z);
    if (shade > .5) { a = smoothstep(0., w * .5, head - q.x - w * .3 * (1. - abs(v))) * (1. - smoothstep(.35, 1., abs(v))) * .3 * smoothstep(.4, .9, abs(normalize(N).z)) * (over > .5 ? smoothstep(4., 40., z) : 1.); o = vec4(vec3(.03, .03, .06) * a, a); return; }
    if (a < .01) discard;
    vec3 n = normalize(N); float side = sign(n.z + 1e-4); n = normalize(n * side + R * v * .34);
    vec3 L = normalize(vec3(-.45, -.55, .7)), H = normalize(L + vec3(0, 0, 1));
    float d = max(dot(n, L), 0.), s = pow(max(dot(n, H), 0.), 14.);
    float rib = sin(q.x * 1.25), fine = 1. - smoothstep(.5, 2., fwidth(q.x * 1.25));
    vec3 c = vec3(0., .161, .376) * (.42 + .66 * d) * (side > 0. ? 1. : .74);
    c += vec3(.30, .38, .50) * s * .26 * (side > 0. ? 1. : .6);
    c *= 1. + rib * .085 * fine;
    c *= 1. - .3 * smoothstep(.9, .93, abs(v)) * (1. - smoothstep(.95, .97, abs(v)));
    o = vec4(c * a, a);
  }`;
  const layers = ['under', 'over'].map(name => {
    const c = document.createElement('canvas'); c.className = 'cloth ' + name; c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!g) return null;
    const P = g.createProgram();
    for (const [t, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s));
      g.attachShader(P, s);
    }
    ['p', 'n', 'r', 'uv'].forEach((a, i) => g.bindAttribLocation(P, i, a));
    g.linkProgram(P); g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    [3, 3, 3, 2].reduce((at, n, i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 44, at); return at + n * 4; }, 0);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthFunc(g.LEQUAL);
    document.body.append(c);
    const u = {}; ['view', 'push', 'head', 'w', 'over', 'shade'].forEach(k => { u[k] = g.getUniformLocation(P, k); });
    return { c, g, u, over: name === 'over' };
  });
  if (layers.includes(null)) { layers.forEach(l => l?.c.remove()); return; } // no 3D graphics: the page simply has no ribbon

  let S = [], W = 100, total = 0, trig = [], wide = 0, tall = 0, pageH = 0, top = -1e9, head = 0, pace = 0, buf = new Float32Array(0), last = 0, startAt = 0;
  const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  const high = () => Math.min(pageH, Math.ceil(tall * (1 + EXTRA * 2))); // never taller than a short page
  const lay = () => {
    layers.forEach(l => { l.c.style.height = '0'; });
    const r = route(); W = r.width; const K = r.points; S = [];
    // a smooth line through the points, sampled evenly
    const raw = [];
    for (let i = 0; i < K.length - 1; i++) {
      const p = [K[Math.max(0, i - 1)], K[i], K[i + 1], K[Math.min(K.length - 1, i + 2)]];
      const kn = [0]; for (let j = 0; j < 3; j++) kn.push(kn[j] + Math.max(1, Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1], p[j + 1][2] - p[j][2])) ** .5);
      const mix = (a, b, ta, tb, t) => a.map((x, k) => tb === ta ? x : (x * (tb - t) + b[k] * (t - ta)) / (tb - ta));
      for (let j = 0; j < 40; j++) {
        const t = kn[1] + (kn[2] - kn[1]) * j / 40, a1 = mix(p[0], p[1], kn[0], kn[1], t), a2 = mix(p[1], p[2], kn[1], kn[2], t), a3 = mix(p[2], p[3], kn[2], kn[3], t);
        raw.push(mix(mix(a1, a2, kn[0], kn[2], t), mix(a2, a3, kn[1], kn[3], t), kn[1], kn[2], t));
      }
    }
    let s = 0, next = 0;
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (next <= s + d) { const k = d ? (next - s) / d : 0; S.push({ s: next, p: a.map((x, j) => x + (b[j] - x) * k) }); next += STEP; }
      s += d;
    }
    total = s;
    S.forEach((o, i) => {
      const a = S[Math.max(0, i - 1)].p, b = S[Math.min(S.length - 1, i + 1)].p, t = o.t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), wrap = o.p[3];
      const f = Math.hypot(t[0], t[1]) || 1, flat = [t[1] / f, -t[0] / f, 0];
      let ref = norm([flat[0] * (1 - wrap) + wrap, flat[1] * (1 - wrap), .0001]);
      const k = ref[0] * t[0] + ref[1] * t[1]; o.r = norm([ref[0] - t[0] * k, ref[1] - t[1] * k, -t[2] * k]);
      o.n = cross(t, o.r); o.wrap = wrap;
    });
    // how far down the page each part should appear: smoothed, so long sideways runs sweep instead of jump
    let m = -1e9; const ys = S.map(o => m = Math.max(m, o.p[1])), span = Math.round(W * 5 / STEP);
    let sum = 0; const pre = [0, ...ys.map(y => sum += y)];
    trig = ys.map((_, i) => { const a = Math.max(0, i - span), b = Math.min(ys.length, i + span); return (pre[b] - pre[a]) / (b - a); });
    { let q = 0; for (let i = 1; i <= Math.min(raw.length - 1, (r.start - 1) * 40 + 16); i++) q += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1], raw[i][2] - raw[i - 1][2]); startAt = q + W * .1; } wide = document.documentElement.clientWidth; tall = innerHeight; pageH = document.body.offsetHeight;
    const dpr = Math.min(devicePixelRatio || 1, wide < 700 ? 2 : 1.75), h = high();
    layers.forEach(({ c, g }) => { c.width = wide * dpr; c.height = h * dpr; c.style.width = wide + 'px'; c.style.height = h + 'px'; g.viewport(0, 0, c.width, c.height); });
    top = -1e9; if (still) head = total + W;
  };
  const goal = () => {
    if (scrollY + innerHeight > pageH - 60) return total;
    const y = scrollY + innerHeight * .8; let a = 0, b = trig.length - 1;
    while (a < b) { const m = a + b >> 1; trig[m] < y ? a = m + 1 : b = m; }
    // at the top of the page the ribbon rests just below the name, then sets off as the reader does
    return startAt + Math.max(0, S[a].s - startAt) * Math.min(1, scrollY / (innerHeight * .35));
  };
  const paint = now => {
    const h = high();
    // the canvas scrolls with the page and only moves on when the reader nears its edge, so cloth and letters never slip apart
    if (Math.abs(top + tall * EXTRA - scrollY) > tall * EXTRA * .6) {
      top = Math.max(0, Math.min(pageH - h, scrollY - tall * EXTRA)); layers.forEach(l => { l.c.style.transform = `translateY(${top}px)`; });
    }
    const t = still ? 0 : now / 1000, end = Math.min(S.length, Math.ceil((head + 1) / STEP) + 1), runs = []; let n = 0, open = -1;
    if (buf.length < S.length * 22) buf = new Float32Array(S.length * 22);
    for (let i = 0; i < end; i++) {
      const o = S[i]; if (o.p[1] < top - W * 2 || o.p[1] > top + h + W * 2) { if (open >= 0) { runs.push([open, n - open]); open = -1; } continue; }
      if (open < 0) open = n;
      const loose = Math.max(0, 1 - (head - o.s) / (W * 5)), calm = 1 - o.wrap * .75, sway = still ? 0 : (3 + 9 * loose + pace * 7) * calm;
      const a = (Math.sin(o.s / W * .62 + .8) * .62 + Math.sin(o.s / W * .9 - t * 1.1) * (still ? 0 : .13 + .25 * loose + pace * .2)) * calm;
      const ca = Math.cos(a), sa = Math.sin(a), r = [0, 1, 2].map(k => o.r[k] * ca + o.n[k] * sa), nn = [0, 1, 2].map(k => o.n[k] * ca - o.r[k] * sa);
      const x = o.p[0] + o.r[0] * Math.sin(o.s / W * .8 - t * 1.3) * sway, y = o.p[1] + o.r[1] * Math.sin(o.s / W * .8 - t * 1.3) * sway, half = W / 2 * (1 + o.p[2] / 900);
      for (const v of [-1, 1]) buf.set([x + r[0] * v * half, y + r[1] * v * half, o.p[2] + r[2] * v * half * .3, ...nn, ...r, o.s, v], n++ * 11);
    }
    if (open >= 0) runs.push([open, n - open]);
    layers.forEach(({ g, u, over }) => {
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      g.bufferData(g.ARRAY_BUFFER, buf.subarray(0, n * 11), g.DYNAMIC_DRAW);
      g.uniform4f(u.view, 0, top, wide, h); g.uniform1f(u.head, head); g.uniform1f(u.w, W); g.uniform1f(u.over, +over);
      g.disable(g.DEPTH_TEST); g.uniform1f(u.shade, 1); g.uniform3f(u.push, W * .13, W * .2, W * .1); runs.forEach(r => g.drawArrays(g.TRIANGLE_STRIP, ...r));
      g.enable(g.DEPTH_TEST); g.uniform1f(u.shade, 0); g.uniform3f(u.push, 0, 0, 0); runs.forEach(r => g.drawArrays(g.TRIANGLE_STRIP, ...r));
    });
  };
  let seenY = scrollY;
  const tick = now => {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    pace += (Math.min(1, Math.abs(scrollY - seenY) / dt / 2500) - pace) * Math.min(1, dt * 4); seenY = scrollY;
    const to = goal(), d = to - head, far = innerHeight * 6; // after a big jump, start from just above instead of redrawing the whole way
    if (Math.abs(d) > far) head = to - Math.sign(d) * far;
    head += (to - head) * (1 - Math.exp(-dt * 3.4));
    paint(now); requestAnimationFrame(tick);
  };
  const again = () => { lay(); if (still) paint(0); };
  document.fonts.ready.then(() => {
    again(); let first = true, wait;
    new ResizeObserver(() => { if (first) return first = false; clearTimeout(wait); wait = setTimeout(again, 60); }).observe(document.body);
    addEventListener('resize', () => { if (document.documentElement.clientWidth !== wide) again(); });
    if (still) addEventListener('scroll', () => paint(0), { passive: true }); else requestAnimationFrame(tick);
  });
  return again;
};
