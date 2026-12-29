// Every page: buttons bounce, links on the same page glide, the bag opens out of the basket and is remembered on this device.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const PIECES = {
    hoodie: { name: 'MT 28:19 Hoodie', price: 65, img: 'img/hoodie-back.webp' },
    tee: { name: 'MT 28:19 Tee', price: 35, img: 'img/tee-back.webp' },
    sweats: { name: 'MT 28:19 Sweats', price: 50, img: 'img/sweats-front.webp' },
  };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  window.epilego = { read, keep };
  const saved = read('epilego-next-bag', []), bag = (Array.isArray(saved) ? saved : []).filter(b => b && PIECES[b.id] && 'SML'.includes(b.size) && b.n > 0);

  // Size buttons and "Add to bag" for every <form class="buy" data-id="hoodie">
  $$('form.buy').forEach((f, n) => {
    const p = PIECES[f.dataset.id];
    f.innerHTML = `<fieldset class="sizes"><legend class="sr">${p.name} size</legend>${['S', 'M', 'L'].map(s => `<label><input type="radio" name="size-${n}" id="s${n}${s}" value="${s}"${s === 'M' ? ' checked' : ''}><span>${s}</span></label>`).join('')}</fieldset><button class="btn ${f.dataset.btn || ''}">Add to bag</button>`;
    f.addEventListener('submit', e => {
      e.preventDefault();
      const size = $('input:checked', f).value, row = bag.find(b => b.id === f.dataset.id && b.size === size);
      row ? row.n++ : bag.push({ id: f.dataset.id, size, n: 1 });
      draw(); fly(f, open);
    });
  });

  // Bag
  const box = document.createElement('dialog');
  box.id = 'bag'; box.setAttribute('aria-label', 'Bag');
  document.body.append(box);
  const draw = () => {
    keep('epilego-next-bag', bag);
    const count = bag.reduce((a, b) => a + b.n, 0), sum = bag.reduce((a, b) => a + b.n * PIECES[b.id].price, 0);
    $$('.bag-count').forEach(c => { c.textContent = count; });
    box.innerHTML = `<header><h2>Bag</h2><button class="txt" id="bag-close" type="button">Close</button></header>
      ${count ? `<ul>${bag.map((b, i) => `<li><img src="${PIECES[b.id].img}" alt=""><div><strong>${PIECES[b.id].name}</strong><br>Size ${b.size}${b.n > 1 ? `, ${b.n} of them` : ''}<br><button class="txt" data-out="${i}" type="button">Remove</button></div><span>$${PIECES[b.id].price * b.n}</span></li>`).join('')}</ul>` : '<p>Nothing in here yet.</p>'}
      <div>${count ? `<p class="sum"><span>Total</span><span>$${sum}</span></p>` : ''}<button class="btn" type="button" id="bag-go">${count ? 'Check out' : 'Keep looking'}</button><p class="note-line" id="bag-msg" role="status"></p></div>`;
  };
  const basket = () => $('.bag-open');
  const open = () => {
    if (box.open) return;
    const r = basket().getBoundingClientRect(), w = document.documentElement.clientWidth;
    box.style.setProperty('--ox', r.left + r.width / 2 - (w - Math.min(420, w)) + 'px');
    box.style.setProperty('--oy', Math.max(0, r.top + r.height / 2) + 'px');
    box.showModal();
    if (!still.matches) box.animate([{ transform: 'scale(.04)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.25,1.06)' });
  };
  const shut = () => {
    if (still.matches) return box.close();
    box.animate([{ transform: 'none' }, { transform: 'scale(.04)', opacity: .2 }], { duration: 260, easing: 'ease-in' }).onfinish = () => box.close();
  };
  box.addEventListener('click', e => {
    const out = e.target.closest('[data-out]');
    if (out) { bag.splice(+out.dataset.out, 1); draw(); $('#bag-close').focus(); }
    else if (e.target.id === 'bag-close' || e.target === box) shut();
    else if (e.target.id === 'bag-go') bag.length ? location.href = 'checkout.html' : shut();
  });
  $$('.bag-open').forEach(b => b.addEventListener('click', open));
  draw();

  const fly = (f, done) => {
    const pic = f.closest('[data-piece]')?.querySelector('img'), b = basket()?.getBoundingClientRect();
    if (still.matches || !pic || !b) return done();
    const r = pic.getBoundingClientRect(), g = pic.cloneNode();
    g.className = 'fly'; g.removeAttribute('id'); g.alt = '';
    g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;object-fit:contain`;
    document.body.append(g);
    const x = b.left + b.width / 2 - r.left - r.width / 2, y = Math.max(20, b.top + b.height / 2) - r.top - r.height / 2;
    g.animate([{ transform: 'none' }, { transform: `translate(${x}px,${y}px) scale(.05)`, opacity: .3 }], { duration: 560, easing: 'cubic-bezier(.5,0,.6,1)' }).onfinish = () => { g.remove(); done(); };
  };

  // Everything you press squashes, then springs back
  document.addEventListener('click', e => {
    const el = e.target.closest('a[href],button,.sizes label');
    if (!el || still.matches || getComputedStyle(el).display === 'inline') return;
    (el.matches('label') ? $('span', el) : el).animate([{ scale: .92 }, { scale: 1.06, offset: .4 }, { scale: .985, offset: .7 }, { scale: 1 }], { duration: 460, easing: 'ease-out' });
  });

  // Menu links glide
  let run = 0;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, () => run++, { passive: true, capture: true }));
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), el = a && document.getElementById(a.hash.slice(1));
    if (!el || still.matches) return;
    e.preventDefault();
    const me = ++run, from = scrollY, to = () => Math.min(document.documentElement.scrollHeight - innerHeight, el.getBoundingClientRect().top + scrollY);
    const time = Math.min(2200, 600 + Math.abs(to() - from) * .32); let t0;
    const step = now => {
      if (me !== run) return;
      t0 ??= now; const t = Math.min(1, (now - t0) / time), k = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      scrollTo({ top: from + (to() - from) * k, behavior: 'instant' });
      if (t < 1) return requestAnimationFrame(step);
      el.tabIndex = -1; el.style.outline = 'none'; el.focus({ preventScroll: true });
    };
    requestAnimationFrame(step);
  });

  // Things marked data-in rise as they come into view. Nothing is hidden without JavaScript or with reduced motion.
  if (!still.matches) {
    const seen = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      e.target.animate([{ opacity: 0, translate: e.target.dataset.in || '0 40px' }, { opacity: 1, translate: '0 0' }], { duration: 800, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }), { rootMargin: '0px 0px -8% 0px' });
    $$('[data-in]').forEach(el => { if (el.getBoundingClientRect().top > innerHeight) seen.observe(el); });
  }

  const sign = $('.sign');
  sign?.addEventListener('submit', e => { e.preventDefault(); $('[role=status]', sign).textContent = 'Sign-up isn’t connected yet, so nothing was sent.'; });

  // Checkout: what's in the bag
  const list = $('#order');
  if (list) {
    const sum = bag.reduce((a, b) => a + b.n * PIECES[b.id].price, 0);
    list.innerHTML = bag.length ? bag.map(b => `<li><img src="${PIECES[b.id].img}" alt=""><div><strong>${PIECES[b.id].name}</strong><br>Size ${b.size}${b.n > 1 ? `, ${b.n} of them` : ''}</div><span>$${PIECES[b.id].price * b.n}</span></li>`).join('') + `<li class="total"><span>Total</span><span>$${sum}</span></li>` : '<li class="none">Your bag is empty.</li>';
  }

  // Helpers for the ribbon's route on each page
  window.path = () => {
    const W = document.documentElement.clientWidth, w = Math.max(38, Math.min(112, W * .062)), pts = [];
    const at = q => { const b = (q.nodeType ? q : $(q)).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top + scrollY, b: b.bottom + scrollY, w: b.width, h: b.height, x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2 }; };
    const go = (x, y, z = -40, wind = 0) => pts.push([x, y, z, wind]);
    // wind through a big word from right to left, ending in front
    const wind = (N, turns) => {
      const fits = N.w / w; turns ??= fits < 6 ? 1 : fits < 10 ? 2 : 3;
      const from = turns > 1 ? N.r - N.w * .13 : N.x + w * .6, to = turns > 1 ? N.l + N.w * .13 : N.x - w * .6, cy = (N.t + N.b) / 2, ry = N.h / 2 + w * .42;
      go(Math.min(W * .97, from + w * 1.5), N.t - w * 1.4, -20, .3);
      for (let i = 0, n = turns * 8 - 4; i <= n; i++) { const a = i * Math.PI / 4; go(from + (to - from) * i / n, cy - ry * Math.cos(a), i === n ? 34 : 62 * Math.sin(a), i === n ? .6 : 1); }
      return pts.length;
    };
    return { W, w, pts, at, go, wind, phone: W <= 760 };
  };
}
