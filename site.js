// Every page: buttons bounce, the bag opens out of the basket and is remembered on this device.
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
  const mark = d => `<svg viewBox="0 0 14 14" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
  const rows = () => bag.map((b, i) => { const p = PIECES[b.id], what = `${p.name}, size ${b.size}`; return `<li class="line"><img src="${p.img}" alt=""><div><b>${p.name}</b>Size ${b.size}<div class="many"><button type="button" data-row="${i}" data-by="-1" aria-label="${b.n > 1 ? 'One less' : 'Remove'}: ${what}">${mark('M1 7h12')}</button><span>${b.n}</span><button type="button" data-row="${i}" data-by="1" aria-label="One more: ${what}">${mark('M1 7h12M7 1v12')}</button></div></div><span class="cost">$${p.price * b.n}</span></li>`; }).join('');
  const list = $('#order');
  const draw = () => {
    keep('epilego-next-bag', bag);
    const count = bag.reduce((a, b) => a + b.n, 0), sum = bag.reduce((a, b) => a + b.n * PIECES[b.id].price, 0);
    $$('.bag-count').forEach(c => { c.textContent = count; });
    box.innerHTML = `<header><h2>Bag</h2><button class="txt" id="bag-close" type="button">Close</button></header>
      ${count ? `<ul>${rows()}</ul>` : '<p>Nothing in here yet.</p>'}
      <div>${count ? `<p class="sum"><span>Total</span><span>$${sum}</span></p>` : ''}<button class="btn" type="button" id="bag-go">${count ? 'Check out' : 'Keep looking'}</button></div>`;
    if (list) { list.innerHTML = count ? rows() : '<li>Your bag is empty.</li>'; $('#sum').textContent = '$' + sum; $('#total').hidden = !count; $('#empty').hidden = !!count; }
  };
  // plus and minus, in the bag and on the checkout page
  document.addEventListener('click', e => {
    const b = e.target.closest('.many button'); if (!b) return;
    const i = +b.dataset.row, by = b.dataset.by, home = b.closest('dialog,#order'); bag[i].n += +by; const gone = bag[i].n < 1; if (gone) bag.splice(i, 1);
    draw(); (gone ? $('.many button', home) || $('#bag-close,#empty', home.id === 'bag' ? home : document) : $(`[data-row="${i}"][data-by="${by}"]`, home))?.focus();
  });
  const basket = () => $('.bag-open');
  const open = () => {
    if (box.open) return;
    const r = basket().getBoundingClientRect(), w = document.documentElement.clientWidth;
    box.style.setProperty('--ox', r.left + r.width / 2 - (w - Math.min(440, w)) + 'px');
    box.style.setProperty('--oy', Math.max(0, r.top + r.height / 2) + 'px');
    box.showModal();
    if (!still.matches) box.animate([{ transform: 'scale(.04)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.25,1.06)' });
  };
  const shut = () => {
    if (still.matches) return box.close();
    box.animate([{ transform: 'none' }, { transform: 'scale(.04)', opacity: .2 }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' }).onfinish = () => box.close();
  };
  const outside = e => { const r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  box.addEventListener('click', e => {
    if (e.target.id === 'bag-close' || outside(e)) shut();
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
    if (!el || !e.detail || still.matches || el.closest('.many') || getComputedStyle(el).display === 'inline') return;
    (el.matches('label') ? $('span', el) : el).animate([{ scale: .92 }, { scale: 1.06, offset: .4 }, { scale: .985, offset: .7 }, { scale: 1 }], { duration: 460, easing: 'ease-out' });
  });

  const sign = $('.sign');
  sign?.addEventListener('submit', e => { e.preventDefault(); $('[role=status]', sign).textContent = 'Sign-up isn’t connected yet, so nothing was sent.'; });

  // The testimony page: saved on this device, and it grows as you write. The home page shows the first question.
  window.epilego.story = (boxes, by) => {
    const grow = b => { b.style.height = ''; if (b.scrollHeight > b.clientHeight) b.style.height = Math.ceil(b.scrollHeight / 46) * 46 + 'px'; };
    const saved = read('epilego-story', []); by.value = read('epilego-name', '');
    boxes.forEach((b, i) => { b.value = saved[i] || ''; grow(b); b.addEventListener('input', () => { grow(b); const all = read('epilego-story', []); all[i] = b.value; keep('epilego-story', all); }); });
    by.addEventListener('input', () => keep('epilego-name', by.value.trim()));
  };

  // Helpers for the ribbon's route on each page
  window.path = () => {
    const W = document.documentElement.clientWidth, w = Math.max(38, Math.min(112, W * .062)), pts = [];
    const at = q => { const b = (q.nodeType ? q : $(q)).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top + scrollY, b: b.bottom + scrollY, w: b.width, h: b.height, x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2 }; };
    const go = (x, y, z = -40, wind = 0) => pts.push([x, y, z, wind]);
    // wind through a big word from right to left, ending in front
    const wind = (N, turns, side) => { // side: come in from the right edge, or down from the top, clear of the menu and logo
      const fits = N.w / w; turns ??= fits < 6 ? 1 : fits < 10 ? 2 : 3;
      const from = turns > 1 ? N.r - N.w * .13 : N.x + w * .6, to = turns > 1 ? N.l + N.w * .13 : N.x - w * .6, cy = (N.t + N.b) / 2, ry = N.h / 2 + w * (side ? .2 : .42);
      if (side === 'top') { go(N.r + w * .9, -w * 2); go(N.r + w * .75, N.t - w * .9); go(N.r - w * .1, N.t - w * .05, -30, .3); }
      else if (side) { go(W + w * 2, N.t + N.h * .5); go(Math.min(W * .99, from + w * 1.9), N.t + N.h * .12, -20, .3); }
      else go(Math.min(W * .97, from + w * 1.5), N.t - w * 1.4, -20, .3);
      for (let i = 0, n = turns * 8 - 4; i <= n; i++) { const a = i * Math.PI / 4; go(from + (to - from) * i / n, cy - ry * Math.cos(a), i === n ? 34 : 62 * Math.sin(a), i === n ? .6 : 1); }
      return pts.length;
    };
    return { W, w, pts, at, go, wind, phone: W <= 760 };
  };
}
