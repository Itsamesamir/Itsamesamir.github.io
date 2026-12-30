// Everything here adds to pages that already read well without it.
const root = document.documentElement;
const all = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const picked = el => el.querySelector('.seg input:checked')?.value;

// Drag or scroll effects share one gentle follow: each frame closes a small part of the distance left.
const each = (el, frame) => {
  let on = false, id = 0;
  const loop = () => { frame(); id = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !id) loop(); }).observe(el);
};

// Rain on the window. Each drop is a small lens: it shows the page behind it upside down, as real drops do.
function rain(sk, page) {
  const view = document.createElement('canvas'), g = view.getContext('2d');
  const still = document.createElement('canvas'), s = still.getContext('2d'); // drops that are not moving, drawn once
  const scene = document.createElement('canvas'), c = scene.getContext('2d'); // the page as the drops see it
  view.className = 'rain'; view.setAttribute('aria-hidden', 'true'); sk.append(view);
  const any = (a, b) => a + Math.random() * (b - a), D = Math.min(2, devicePixelRatio || 1);
  let W, H, drops = [], falling = [], last = 0, next = 0, on = true, words;

  const paint = () => {
    scene.width = W; scene.height = H;
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f1f4f2'); sky.addColorStop(.55, '#c3c7c3'); sky.addColorStop(1, '#8d938f');
    c.fillStyle = sky; c.fillRect(0, 0, W, H); c.fillStyle = '#000';
    const box = sk.getBoundingClientRect(), r = document.createRange();
    const w = page.querySelector('.line').getBoundingClientRect();
    words = { top: w.top - box.top, bottom: w.bottom - box.top, right: w.right - box.left }; // bigger drops don't settle on the small text
    for (const el of page.children) {
      const css = getComputedStyle(el), text = el.firstChild;
      c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const up = c.measureText('x').fontBoundingBoxAscent;
      for (let i = 0; i < text.length; i++) {
        r.setStart(text, i); r.setEnd(text, i + 1);
        const b = r.getBoundingClientRect();
        c.fillText(text.data[i], b.left - box.left, b.top - box.top + up);
      }
    }
  };
  const shape = (x, d) => {
    const { r, k, j } = d, h = r * k;
    x.beginPath(); x.moveTo(d.x, d.y - h * 1.12);
    x.bezierCurveTo(d.x + r * (.62 + j), d.y - h * 1.05, d.x + r * 1.05, d.y - h * .2, d.x + r, d.y + h * .22);
    x.bezierCurveTo(d.x + r * .95, d.y + h * .82, d.x + r * .5, d.y + h, d.x, d.y + h);
    x.bezierCurveTo(d.x - r * .5, d.y + h, d.x - r * .95, d.y + h * .82, d.x - r, d.y + h * .22);
    x.bezierCurveTo(d.x - r * 1.05, d.y - h * .2, d.x - r * (.62 - j), d.y - h * 1.05, d.x, d.y - h * 1.12);
  };
  const draw = (x, d) => {
    const { r, k } = d, h = r * k;
    if (r < 2.2) { x.fillStyle = 'rgb(255 255 255/.55)'; x.beginPath(); x.arc(d.x, d.y, r, 0, 7); x.fill(); x.fillStyle = 'rgb(20 30 26/.4)'; x.beginPath(); x.arc(d.x, d.y - r * .35, r * .6, 0, 7); x.fill(); return; }
    x.save(); x.translate(r * .12, r * .3); shape(x, d); x.fillStyle = 'rgb(0 0 0/.2)'; x.fill(); x.restore();
    x.save(); shape(x, d); x.clip();
    const w = Math.min(W, r * 9 + 40), v = Math.min(H, w * k), l = Math.max(0, Math.min(W - w, d.x - w / 2)), t = Math.max(0, Math.min(H - v, d.y - v / 2));
    x.translate(d.x, d.y); x.scale(-1, -1); x.drawImage(scene, l, t, w, v, -r * 1.1, -h * 1.15, r * 2.2, h * 2.3); x.scale(-1, -1);
    const f = x.createLinearGradient(0, -h * 1.1, 0, h);
    f.addColorStop(0, 'rgb(16 26 22/.62)'); f.addColorStop(.45, 'rgb(16 26 22/.1)'); f.addColorStop(.75, 'rgb(255 255 255/.12)'); f.addColorStop(1, 'rgb(255 255 255/.75)');
    x.fillStyle = f; x.fillRect(-r * 1.2, -h * 1.2, r * 2.4, h * 2.4);
    x.fillStyle = 'rgb(255 255 255/.9)'; x.beginPath(); x.ellipse(-r * .34, -h * .5, r * .15, h * .2, .35, 0, 7); x.fill();
    x.restore();
    shape(x, d); x.strokeStyle = 'rgb(10 20 16/.32)'; x.lineWidth = Math.min(1, r * .08); x.stroke();
  };
  const make = (x, y, r) => ({ x, y, r, k: any(1, 1.22), j: any(-.14, .14) });
  const free = (x, y, r) => drops.every(d => Math.hypot(d.x - x, d.y - y) > d.r * 1.3 + r * 1.3);
  const settle = d => { drops.push(d); draw(s, d); };
  const wipe = d => { s.save(); s.globalCompositeOperation = 'destination-out'; s.beginPath(); s.ellipse(d.x, d.y + d.r * .1, d.r * 1.35 + 1, d.r * d.k * 1.35 + 1.5, 0, 0, 7); s.fill(); s.restore(); };
  const scatter = n => { for (let i = 0; i < n; i++) { const x = any(0, W), y = any(0, H), r = 1.2 + 13 * Math.random() ** 4.5; if (free(x, y, r) && !(r > 2.5 && y > words.top - 8 && y < words.bottom + 8 && x < words.right + 8)) settle(make(x, y, r)); } };
  const show = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, view.width, view.height); g.drawImage(still, 0, 0); g.setTransform(D, 0, 0, D, 0, 0); for (const d of falling) draw(g, d); };
  const cap = () => Math.min(420, W * H / 2600);

  const size = () => {
    if (W === sk.clientWidth && H === sk.clientHeight) return;
    W = sk.clientWidth; H = sk.clientHeight;
    for (const x of [view, still]) { x.width = W * D; x.height = H * D; }
    s.setTransform(D, 0, 0, D, 0, 0);
    drops = []; falling = []; paint(); scatter(cap()); show();
  };
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (now > next && falling.length < (W > 832 ? 5 : 3)) {
      next = now + any(1400, 3600);
      const big = drops.filter(d => d.r > 6 && d.y < H * .7), d = big.length && Math.random() < .6 ? big[Math.floor(any(0, big.length))] : null;
      if (d) { drops.splice(drops.indexOf(d), 1); wipe(d); }
      falling.push({ ...(d || make(any(.03, .97) * W, -14, any(7, 11))), v: 0, to: any(30, 70), turn: 0, left: 0 });
      scatter(8);
    }
    for (const f of falling) {
      if (now > f.turn) { f.turn = now + any(500, 1800); f.to = Math.random() < .3 ? any(3, 10) : any(35, 95); f.lean = any(-.09, .09); }
      f.v += (f.to - f.v) * dt * 1.8; f.k += (1.12 + f.v / 210 - f.k) * dt * 3;
      const go = f.v * dt; f.y += go; f.x += go * f.lean; f.left -= go;
      for (let i = drops.length; i--;) { // gather the drops in the way
        const d = drops[i];
        if (Math.abs(d.x - f.x) < f.r + d.r * .7 && Math.abs(d.y - f.y) < f.r * f.k + d.r) { drops.splice(i, 1); wipe(d); f.r = Math.min(13, Math.cbrt(f.r ** 3 + d.r ** 3)); f.v += d.r * 1.2; }
      }
      if (f.left < 0) { // leave a thin trail behind
        f.left = any(7, 26); const r = any(.8, f.r * .24), y = f.y - f.r * f.k * 1.2 - r * 2;
        if (y > 0) settle(make(f.x + any(-.3, .3) * f.r, y, r));
        f.r = Math.max(5, f.r - .05);
      }
    }
    falling = falling.filter(f => f.y < H + 30);
    while (drops.length > cap() * 1.15) wipe(drops.splice(drops.findIndex(d => d.r < 3), 1)[0]);
    show();
  };
  document.fonts.ready.then(() => {
    size(); addEventListener('resize', size);
    if (!calm.matches) each(sk, () => { if (on) step(performance.now()); });
  });
  const button = document.querySelector('[data-do=rain]');
  if (button) {
    new IntersectionObserver(([e]) => { button.hidden = !e.isIntersecting; }, { rootMargin: '0px 0px -25% 0px' }).observe(sk);
    button.addEventListener('click', () => { on = !on; last = performance.now(); button.setAttribute('aria-pressed', on); view.style.transition = 'opacity 1.2s'; view.style.opacity = on ? 1 : 0; });
  }
}

// Music: silent until someone presses play. The song and place carry over from page to page.
{
  const bar = document.querySelector('.player');
  if (bar && window.Audio) {
    const songs = JSON.parse(bar.dataset.songs), sound = new Audio(), name = bar.querySelector('p'), play = bar.querySelector('[data-do=play]');
    let kept = {};
    try { kept = JSON.parse(sessionStorage.getItem('music')) || {}; } catch {}
    let i = songs[kept.i] ? kept.i : 0, at = kept.at || 0, wanted = false;
    sound.preload = 'none';
    const keep = () => { try { sessionStorage.setItem('music', JSON.stringify({ i, at: sound.src ? sound.currentTime || at : at, on: wanted })); } catch {} };
    const show = () => {
      play.querySelector('path').setAttribute('d', wanted ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z');
      play.setAttribute('aria-label', wanted ? 'Pause music' : 'Play music');
      name.textContent = wanted ? songs[i][1] : '';
    };
    const start = () => {
      if (!sound.src) { sound.src = songs[i][0]; if (at) sound.addEventListener('loadedmetadata', () => { sound.currentTime = at; at = 0; }, { once: true }); }
      wanted = true; show();
      sound.play().then(keep, e => { if (e.name !== 'AbortError') { wanted = false; show(); if (e.name !== 'NotAllowedError') name.textContent = 'This song didn’t load'; } });
    };
    const move = by => { i = (i + by + songs.length) % songs.length; at = 0; sound.removeAttribute('src'); start(); };
    bar.addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.do;
      if (what === 'play') wanted ? (wanted = false, sound.pause(), show(), keep()) : start();
      if (what === 'next') move(1);
      if (what === 'back') sound.currentTime > 4 ? sound.currentTime = 0 : move(-1);
    });
    sound.addEventListener('ended', () => move(1));
    sound.addEventListener('pause', () => { if (wanted && !sound.ended && sound.src) { wanted = false; show(); } });
    addEventListener('pagehide', keep);
    bar.hidden = false;
    if (kept.on) start(); // browsers may refuse until the next press, and then it shows as paused
  }
}

// Opening screen: a pane of glass holding an enlarged copy of the page behind it
{
  const sk = document.querySelector('.open');
  if (sk) {
    const pane = sk.querySelector('.pane'), page = sk.querySelector('.sheet1');
    for (const kind of ['', 'fringe']) {
      const copy = page.cloneNode(true);
      copy.inert = true; if (kind) copy.classList.add(kind);
      all('h1', copy).forEach(h => { const p = document.createElement('p'); p.className = h.className; p.innerHTML = h.innerHTML; h.replaceWith(p); });
      pane.append(copy);
    }
    let x, y, tx, ty, grab = null, moved = false, ease = .022;
    const size = () => {
      const W = sk.clientWidth, H = sk.clientHeight;
      pane.style.setProperty('--W', W + 'px'); pane.style.setProperty('--H', H + 'px');
      if (!moved) { // rest over the last letters of the name, between two lines, so the whole name still reads
        const h1 = page.querySelector('h1'), text = h1.firstChild, end = document.createRange();
        end.setStart(text, text.length - 3); end.setEnd(text, text.length);
        const b = end.getBoundingClientRect(), box = sk.getBoundingClientRect();
        tx = b.left - box.left - 1; ty = (b.top + b.bottom) / 2 - box.top - parseFloat(getComputedStyle(h1).fontSize) * .62;
      }
      if (x === undefined) { x = calm.matches ? tx : -pane.offsetWidth; y = calm.matches ? ty : H * .12; }
    };
    size(); document.fonts.ready.then(size);
    addEventListener('resize', size);
    each(sk, () => {
      x += (tx - x) * ease; y += (ty - y) * ease;
      pane.style.setProperty('--x', x.toFixed(2) + 'px'); pane.style.setProperty('--y', y.toFixed(2) + 'px');
    });
    pane.addEventListener('pointerdown', e => { grab = [e.clientX - x, e.clientY - y]; tx = x; ty = y; moved = true; ease = .07; pane.setPointerCapture(e.pointerId); });
    pane.addEventListener('pointermove', e => {
      if (!grab) return;
      tx = Math.max(-80, Math.min(sk.clientWidth - 80, e.clientX - grab[0]));
      ty = Math.max(-80, Math.min(sk.clientHeight - 80, e.clientY - grab[1]));
    });
    for (const n of ['pointerup', 'pointercancel']) pane.addEventListener(n, () => { grab = null; });
    rain(sk, page);
  }
}

// Projects: the names are links to full pages, and open on a sheet of glass first
for (const link of all('[data-sheet]')) {
  const sheet = document.getElementById(link.dataset.sheet);
  if (!sheet?.showModal) continue;
  const close = () => {
    if (!sheet.open || sheet.classList.contains('shut')) return;
    sheet.classList.add('shut'); link.classList.remove('on');
    setTimeout(() => { sheet.close(); sheet.classList.remove('shut'); }, calm.matches ? 0 : 1100);
  };
  link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (sheet.open) return;
    link.classList.add('on'); sheet.showModal(); sheet.querySelector('.scroll').scrollTop = 0;
  });
  sheet.addEventListener('cancel', e => { e.preventDefault(); close(); });
  sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.x')) close(); });
}

// Career: the sun crosses the slabs as you scroll past them
{
  const wall = document.querySelector('.career');
  if (wall && !calm.matches) {
    let at = null;
    each(wall, () => {
      const r = wall.getBoundingClientRect(), to = 1 - 2 * Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
      at = at === null ? to : at + (to - at) * .05;
      wall.style.setProperty('--sx', (at * 1.7).toFixed(3)); wall.style.setProperty('--sy', (1.05 - Math.abs(at) * .5).toFixed(3));
    });
  }
}

const demos = {
  // Friction's own numbers for Instagram with a 30-minute limit: 3,000 kbps at the limit, halving every
  // 30, 15 or 7.5 minutes, never below 250 kbps. The photo counts as 300 KB, and 20,000 kbps as full speed.
  friction(el) {
    const range = el.querySelector('input[type=range]'), photo = el.querySelector('.photo');
    const LIMIT = 30, HALF = { Gentle: 30, Steady: 15, Strict: 7.5 };
    const wait = (m, mode) => 2400 / (m < LIMIT ? 20000 : Math.max(250, 3000 * 2 ** (-(m - LIMIT) / HALF[mode])));
    const X = m => 30 + m / 75 * 360, Y = s => 170 - s * 15;
    let run = 0, timer = 0;
    const load = seconds => {
      const id = ++run, start = performance.now();
      if (calm.matches) return;
      photo.classList.add('loading');
      requestAnimationFrame(function step(now) {
        if (id !== run) return;
        const got = Math.min(1, Math.max(0, now - start) / (seconds * 1000));
        photo.style.setProperty('--got', Math.floor(got * 40) * 2.5 + '%');
        got < 1 ? requestAnimationFrame(step) : photo.classList.remove('loading');
      });
    };
    const show = go => {
      const m = +range.value, mode = picked(el), s = wait(m, mode);
      let d = `M${X(0)} ${Y(.12)}H${X(LIMIT)}`;
      for (let i = LIMIT; i <= 75; i += 1.5) d += `L${X(i)} ${Y(wait(i, mode))}`;
      el.querySelector('.curve').setAttribute('d', d);
      const dot = el.querySelector('.dot'); dot.setAttribute('cx', X(m)); dot.setAttribute('cy', Y(s));
      range.style.setProperty('--at', m / 75 * 100 + '%');
      range.setAttribute('aria-valuetext', m + ' minutes');
      el.querySelector('output').textContent = m + ' min';
      el.querySelector('.said').innerHTML = m < LIMIT
        ? `Under the 30-minute limit, a photo loads in <b>${s.toFixed(1)} seconds</b>.`
        : `${m === LIMIT ? 'At' : 'Past'} the 30-minute limit, the same photo takes <b>${s.toFixed(1)} seconds</b>.`;
      if (go) { clearTimeout(timer); timer = setTimeout(load, 120, s); }
    };
    el.addEventListener('input', () => show(true));
    show(false);
  },

  // Circle: sample people, same rule as the prototype
  circle(el) {
    const said = el.querySelector('.said');
    let who = null;
    const show = () => {
      const both = picked(el) === 'both';
      el.querySelector('.outer').classList.toggle('seen', both);
      all('.far', el).forEach(f => { f.classList.toggle('off', !both); f.classList.toggle('lit', both && f.dataset.via === who); });
      all('button', el).forEach(b => b.setAttribute('aria-pressed', b.textContent === who));
      all('line', el).forEach(l => l.style.opacity = l.dataset.far && !both ? 0 : l.dataset.via === who ? 1 : l.dataset.far ? .35 : .5);
      const theirs = all('.far', el).filter(f => f.dataset.via === who).map(f => f.textContent).join(' and ');
      said.innerHTML = who
        ? both ? `${who} can see your post, and so can <b>${theirs}</b>, who ${who} knows.` : `${who} can see your post. <b>${theirs}</b> can’t, because you chose friends only.`
        : both ? '<b>15 people</b> can see this post: your 5 friends and 10 people they know.' : '<b>5 people</b> can see this post, all of them your friends.';
    };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { who = who === b.textContent ? null : b.textContent; show(); } });
    el.addEventListener('change', show);
    show();
  },

  care(el) {
    const show = () => {
      const role = picked(el);
      all('.flow li', el).forEach(li => li.classList.toggle('on', li.dataset.who === role));
      el.querySelector('.said').textContent = role === 'manager'
        ? 'Managers choose what to ask and see the results, without needing a developer.'
        : 'Clinicians have one job here: an honest assessment of their own work.';
    };
    el.addEventListener('change', show);
    show();
  },

  // Averages and 95% ranges from the study. Other group sizes scale the range by the square root of the size.
  study(el) {
    const DATA = { Peppermint: [-2.56, -10.73, 3.83], Lemon: [2.06, -1.55, 6.52] };
    const range = el.querySelector('input[type=range]'), P = v => (v + 15) / 25 * 100;
    const show = () => {
      const scent = picked(el), [mid, a, b] = DATA[scent], n = +range.value, k = Math.sqrt(13 / n);
      const lo = mid + (a - mid) * k, hi = mid + (b - mid) * k, clear = lo > 0 || hi < 0;
      const bar = el.querySelector('.axis i');
      bar.style.left = P(lo) + '%'; bar.style.width = P(hi) - P(lo) + '%';
      el.querySelector('.axis u').style.left = P(mid) + '%';
      range.style.setProperty('--at', (n - 13) / (range.max - 13) * 100 + '%');
      range.setAttribute('aria-valuetext', n + ' people');
      el.querySelector('output').textContent = n === 13 ? '13, the real study' : n;
      el.querySelector('.said').innerHTML = n === 13
        ? `${scent}’s range includes no change, so I <b>can’t say it did anything</b>.`
        : clear ? `If the average held, ${n} people would be <b>enough to tell</b> this apart from no change. It might not hold.`
        : `If the average held, ${n} people would <b>still not be enough</b> to tell.`;
    };
    el.addEventListener('input', show);
    show();
  },

  // The rules of the marketplace's contract: outbid money goes back at once, and a bid stops the seller withdrawing
  market(el) {
    const act = n => el.querySelector(`[data-act=${n}]`), put = (n, t) => el.querySelector(`[data-${n}]`).textContent = t, said = el.querySelector('.said');
    const eth = n => (n / 100).toFixed(2) + ' ETH';
    let top, mine, done;
    const show = text => {
      const auction = picked(el) === 'auction';
      put('label', auction ? 'Highest bid' : 'Price'); put('price', !auction ? eth(10) : top ? `${eth(top)}, ${mine ? 'yours' : 'Sam’s'}` : 'None yet');
      put('owner', done && (mine || !auction) ? 'You' : done && top ? 'Sam' : 'The seller'); put('paid', done && (top || !auction) ? eth(auction ? top : 10) : 'Nothing yet');
      el.querySelector('.card').classList.toggle('mine', !!done && (mine || !auction));
      act('bid').textContent = done ? 'Start again' : auction ? `Bid ${eth(top ? top + 5 : 5)}` : `Buy for ${eth(10)}`;
      act('bid').disabled = !done && auction && mine; act('end').hidden = !auction; act('end').disabled = done || !top;
      said.innerHTML = text;
    };
    const reset = () => { top = 0; mine = done = false; clearTimeout(reset.t); show(picked(el) === 'auction' ? 'Bidding starts at 0.05 ETH. Until someone bids, the seller can still withdraw the card.' : 'The first person to pay the price gets the card.'); };
    act('bid').addEventListener('click', () => {
      if (done) return reset();
      if (picked(el) !== 'auction') { done = true; return show('The card moves to you and the money moves to the seller, <b>in the same step</b>.'); }
      const back = top; top = top ? top + 5 : 5; mine = true;
      show(back ? `You’re ahead. Sam got <b>${eth(back)} back</b> straight away.` : 'You’re ahead. The seller <b>can’t withdraw</b> the card any more.');
      if (top < 25) reset.t = setTimeout(() => { const b = top; top += 5; mine = false; show(`Sam bid ${eth(top)}, so <b>your ${eth(b)} came back</b> to you. Bid again, or end the auction.`); }, 3200);
    });
    act('end').addEventListener('click', () => { clearTimeout(reset.t); done = true; show(mine ? 'You had the highest bid, so <b>the card is yours</b> and the seller is paid.' : 'Sam had the highest bid. You paid nothing, because <b>your money was already returned</b>.'); });
    el.addEventListener('change', reset);
    reset();
  },

  // Counted from the 11,127 books in the Network-Analysis repository
  genres(el) {
    const { size, both } = JSON.parse(el.querySelector('script').textContent);
    const names = Object.keys(size), svg = el.querySelector('svg');
    const shared = (a, b) => both[a + '|' + b] ?? both[b + '|' + a] ?? 0;
    const buttons = new Map(all('button', el).map(b => [b.dataset.g, b]));
    const lines = new Map(names.map(n => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); svg.append(l); return [n, l]; }));
    const say = n => n === 'Science Fiction' ? 'science fiction' : n.toLowerCase();
    const show = mid => {
      const rest = names.filter(n => n !== mid).sort((a, b) => shared(mid, b) - shared(mid, a));
      rest.forEach((n, i) => {
        const a = i / rest.length * 2 * Math.PI - Math.PI / 2, x = 50 + 40 * Math.cos(a), y = 50 + 43 * Math.sin(a);
        const b = buttons.get(n), l = lines.get(n), part = shared(mid, n) / size[mid];
        b.style.cssText = `--x:${x}%;--y:${y}%`; b.setAttribute('aria-pressed', false);
        l.setAttribute('x1', 50); l.setAttribute('y1', 50); l.setAttribute('x2', x); l.setAttribute('y2', y);
        l.style.strokeWidth = part * 7; l.style.opacity = part ? .25 + part * .6 : 0;
      });
      const b = buttons.get(mid); b.style.cssText = '--x:50%;--y:50%'; b.setAttribute('aria-pressed', true); lines.get(mid).style.opacity = 0;
      const top = rest[0];
      el.querySelector('.said').innerHTML = `Of ${size[mid].toLocaleString('en-GB')} books shelved as ${say(mid)}, <b>${Math.round(shared(mid, top) / size[mid] * 100)}%</b> are also ${say(top)}. The next closest is ${say(rest[1])}.`;
    };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.g); });
    show('Fantasy');
  },
};
for (const el of all('[data-demo]')) demos[el.dataset.demo](el);
