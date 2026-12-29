// Everything here adds to pages that already read well without it.
const root = document.documentElement;
const all = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const picked = el => el.querySelector('.seg input:checked')?.value;

// Light and dark
{
  const button = document.querySelector('.theme');
  const isDark = () => (root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  const label = () => button.setAttribute('aria-pressed', isDark());
  label();
  button.addEventListener('click', async () => {
    const flip = () => {
      root.dataset.theme = isDark() ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch {}
      label();
    };
    if (!document.startViewTransition || calm.matches) return flip();
    root.classList.add('theming');
    const change = document.startViewTransition(flip);
    try {
      await change.ready;
      const r = button.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
      await change.finished;
    } catch {}
    root.classList.remove('theming');
  });
}

// Hero map: drag to spin. Links still work as links.
for (const map of all('.map')) {
  let spin = 0, last = null, moved = 0, speed = 0, raf = 0;
  const angle = e => { const r = map.getBoundingClientRect(); return Math.atan2(e.clientY - r.y - r.height / 2, e.clientX - r.x - r.width / 2) * 180 / Math.PI; };
  const turn = by => { spin += by; map.style.setProperty('--spin', spin + 'deg'); };
  const coast = () => { speed *= .94; turn(speed); if (Math.abs(speed) > .05) raf = requestAnimationFrame(coast); };
  map.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(raf); map.style.animation = 'none'; last = angle(e); moved = speed = 0; });
  addEventListener('pointermove', e => {
    if (last === null) return;
    const now = angle(e), by = ((now - last + 540) % 360) - 180;
    last = now; moved += Math.abs(by); speed = by; turn(by);
    if (moved > 3) map.classList.add('drag');
  });
  const stop = () => { if (last === null) return; last = null; map.classList.remove('drag'); if (!calm.matches) coast(); };
  addEventListener('pointerup', stop);
  addEventListener('pointercancel', stop);
  map.addEventListener('click', e => { if (moved > 3) e.preventDefault(); moved = 0; });
  map.addEventListener('dragstart', e => e.preventDefault());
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

// A link to a career row opens it
{
  const open = () => { const row = document.getElementById(location.hash.slice(1)); if (!row?.matches('details')) return; row.open = true; setTimeout(() => row.scrollIntoView({ block: 'center' }), 400); };
  addEventListener('hashchange', open);
  open();
}

// Case studies: mark the section being read
{
  const links = all('.body > nav a');
  if (links.length) {
    const parts = links.map(a => document.querySelector(a.hash));
    const mark = () => {
      let at = parts.findLastIndex(p => p.getBoundingClientRect().top < innerHeight * .4);
      if (at < 0) at = 0;
      links.forEach((a, i) => { a.classList.toggle('now', i === at); i === at ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}
