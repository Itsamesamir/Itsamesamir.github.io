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

// Rain on the window, drawn by raindrop-fx (see assets/raindrop-fx). The outside view and the words are painted
// into one picture for it, so each drop bends both. Without WebGL2 the page keeps its plain text on a still view.
async function rain(sk, page) {
  const view = document.createElement('canvas'), out = new Image();
  view.className = 'rain'; view.setAttribute('aria-hidden', 'true');
  if (!window.WebGL2RenderingContext) return;
  const load = document.createElement('script');
  load.src = new URL('raindrop-fx/raindrop-fx.js', import.meta.url); out.src = new URL('view.webp', import.meta.url);
  await Promise.all([new Promise((ok, no) => { load.onload = ok; load.onerror = no; document.head.append(load); }), out.decode(), document.fonts.ready]);

  let W, H, D, most = 1.8e6, fx, plain, wordy, spare, letters, line;
  const fit = () => { W = sk.clientWidth; H = sk.clientHeight; D = Math.min(2, devicePixelRatio || 1, Math.sqrt(most / (W * H))); return [Math.round(W * D), Math.round(H * D)]; };
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const write = (c, colour, which = page.children) => { // the words, exactly where the page has them
    const box = sk.getBoundingClientRect(), r = document.createRange();
    c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = colour;
    for (const el of which) {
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
  const outside = (w, h, words) => {
    const [c, x] = sheet(w, h), k = Math.max(w / out.width, h / out.height);
    x.drawImage(out, (w - out.width * k) / 2, h - out.height * k, out.width * k, out.height * k);
    const wash = x.createLinearGradient(0, 0, 0, h); // lighter low down, so the line reads over the trees
    wash.addColorStop(.5, 'rgb(222 227 224/.16)'); wash.addColorStop(.85, 'rgb(222 227 224/.5)');
    x.fillStyle = wash; x.fillRect(0, 0, w, h);
    if (words) write(x, '#000');
    return c;
  };
  // Fog and the window itself use the view alone; the drops look through a copy that has the words on it.
  const dress = async () => {
    const R = fx.renderer, w = view.width, h = view.height, copy = () => new plain.constructor(w, h, false);
    R.blurryBackground = plain; await fx.setBackground(outside(w, h, false));
    const fog = R.mistBackground;
    wordy?.destroy(); spare?.destroy(); wordy = copy(); spare = copy();
    R.blurryBackground = wordy; R.mistBackground = spare; await fx.setBackground(outside(w, h, true));
    R.mistBackground = fog;
    const stencil = (t, which) => {
      const [c, x] = sheet(w, h); x.fillRect(0, 0, w, h); write(x, '#fff', which);
      t?.destroy(); t = new R.originalBackground.constructor(); t.setData(c); t.updateParameters(); return t; // a new one each time: a used one keeps its first size
    };
    letters = stencil(letters); line = stencil(line, [page.querySelector('.line')]);
  };
  const tune = () => { const wide = Math.min(1.45, Math.max(1, W / 800)), rate = 5e5 / (W * H); Object.assign(fx.options, {
    spawnSize: [34 * D * wide, 78 * D * wide], spawnInterval: [.3 * rate * wide, .7 * rate * wide], gravity: 700 * D, trailDistance: [18 * D, 30 * D], dropletSize: [8 * D * wide, 22 * D * wide], dropletsPerSeconds: 55 / rate,
  }); };
  // Water doesn't run straight: it clings, wavers, and is pulled towards drops already on the glass.
  const steer = dt => {
    const all = fx.simulator.raindrops, most = 190 * D;
    for (const d of all) {
      if (d.velocity.y > -4 * D) continue;
      d.velocity.y = Math.max(d.velocity.y, -most);
      if (!(d.turn > fx.clock)) { d.turn = fx.clock + .12 + Math.random() * .55; d.aim = (Math.random() - .5) * (Math.random() < .25 ? 2.4 : .8); }
      let aim = d.aim, near = 75 * D;
      for (const o of all) {
        const x = o.pos.x - d.pos.x, y = d.pos.y - o.pos.y;
        if (y > 0 && y < near && Math.abs(x) < 34 * D && o.parent !== d) { near = y; aim = Math.max(-1.3, Math.min(1.3, x / (y + 6 * D))); }
      }
      d.lean = (d.lean || 0) + (aim - (d.lean || 0)) * Math.min(1, dt * 6);
      d.shifting = d.lean;
    }
  };
  const tick = dt => { steer(dt); fx.clock = (fx.clock || 0) + dt; fx.update({ dt, total: fx.clock }); };
  const soak = () => { // start with a window that has been rained on for a while
    for (let i = 0; i < 500; i++) { steer(.03); fx.clock = (fx.clock || 0) + .03; fx.simulator.update({ dt: .03, total: fx.clock }); }
    fx.renderer.drawMist(fx.options.mistTime * .8);
    for (let i = 0; i < 12; i++) fx.renderer.drawDroplet({ dt: 1.5 });
    tick(.016);
  };

  [view.width, view.height] = fit();
  try {
    fx = new RaindropFX({
      canvas: view, background: outside(view.width, view.height, false),
      motionInterval: [.4, 1.6], slipRate: .1, xShifting: [0, .05], evaporate: 6, colliderSize: 1,
      trailDropDensity: .16, trailDropSize: [.25, .45], velocitySpread: .28, spawnLimit: 700,
      backgroundBlurSteps: 1, mistBlurStep: 3, mistColor: [.05, .055, .05, .52], mistTime: 14,
      refractBase: .35, refractScale: .55, raindropDiffuseLight: [.32, .33, .32], raindropShadowOffset: .72, raindropLightPos: [-.6, 1.2, 1.4, 0],
    });
  } catch { return; }
  tune(); await fx.renderer.loadAssets(); plain = fx.renderer.blurryBackground;
  const R = fx.renderer, scene = R.drawBackground.bind(R), ink = R.matrlMistCompose;
  // Clear the canvas where the letters are, so the page's own sharp text shows through; the drops then go on top.
  const fogged = { depth: 519, zWrite: false, blendRGB: [770, 771], blendAlpha: [1, 771] }, cut = { ...fogged, blendRGB: [0, 771], blendAlpha: [0, 771] };
  ink.shader.setPipelineStates(fogged);
  const stamp = (t, alpha) => {
    ink.mistTex = t; ink.mistColor = new ink.mistColor.constructor(0, 0, 0, alpha);
    ink.shader.setPipelineStates(cut); R.renderer.blit(t, R.renderer.target, ink); ink.shader.setPipelineStates(fogged);
  };
  R.drawBackground = () => { R.blurryBackground = plain; scene(); R.blurryBackground = wordy; stamp(letters, 1); };
  const all = R.render.bind(R);
  R.render = (...a) => { all(...a); stamp(line, .8); }; // the small line shows through the drops, so it always reads
  await dress(); soak();
  sk.append(view); requestAnimationFrame(() => sk.classList.add('wet'));

  const again = async () => {
    const [w, h] = fit(); view.width = w; view.height = h;
    R.blurryBackground = plain; fx.resize(w, h); tune();
    fx.simulator.raindrops = []; fx.simulator.grid = []; fx.simulator.resize();
    busy = true; await dress(); soak(); busy = false;
  };
  let busy = false, late = 0, last = 0, slow = 0, seen = 0;
  addEventListener('resize', () => { clearTimeout(late); late = setTimeout(() => { if (W !== sk.clientWidth || H !== sk.clientHeight) again(); }, 200); });
  view.addEventListener('webglcontextlost', () => { sk.classList.remove('wet'); view.remove(); });
  if (calm.matches) return;
  each(sk, () => {
    const now = performance.now(), gap = now - last; last = now;
    if (busy) return;
    tick(Math.min(.034, gap / 1000));
    if (gap < 250 && ++seen > 90) { // too heavy for this device: draw fewer pixels, and hold still if that isn't enough
      slow += (gap - slow) * .05;
      if (slow > 90 && most <= 1e6) busy = true;
      else if (slow > 45 && most > 1e6) { most = Math.min(most, W * H * D * D) * .5; slow = seen = 0; again(); }
    }
  });
}

// Music: silent until someone presses play. The song and place carry over from page to page.
{
  const bar = document.querySelector('.player');
  if (bar && window.Audio) {
    const songs = JSON.parse(bar.dataset.songs), sound = new Audio(), play = bar.querySelector('[data-do=play]'), seek = bar.querySelector('input'), time = bar.querySelector('time'), name = bar.querySelector('b');
    let kept = {};
    try { kept = JSON.parse(sessionStorage.getItem('music')) || {}; } catch {}
    let i = songs[kept.i] ? kept.i : 0, at = kept.at || 0, wanted = false;
    sound.preload = 'none';
    const keep = () => { try { sessionStorage.setItem('music', JSON.stringify({ i, at: sound.src ? sound.currentTime || at : at, on: wanted })); } catch {} };
    const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const tell = () => { // where the song is
      const all = sound.duration || songs[i][1], now = sound.src && sound.readyState ? sound.currentTime : at;
      seek.max = Math.floor(all); seek.value = now; seek.style.setProperty('--at', now / all * 100 + '%');
      seek.setAttribute('aria-valuetext', `${clock(now)} of ${clock(all)}`); time.textContent = `${clock(now)} / ${clock(all)}`; name.textContent = songs[i][2];
    };
    const show = () => {
      bar.classList.toggle('on', wanted); tell();
      play.querySelector('path').setAttribute('d', wanted ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z');
      play.setAttribute('aria-label', wanted ? 'Pause music' : 'Play music');
    };
    const start = () => {
      if (!sound.src) { sound.src = songs[i][0]; if (at) sound.addEventListener('loadedmetadata', () => { sound.currentTime = at; at = 0; }, { once: true }); }
      wanted = true; show();
      sound.play().then(keep, e => { if (e.name !== 'AbortError') { wanted = false; show(); } });
    };
    const move = by => { i = (i + by + songs.length) % songs.length; at = 0; sound.removeAttribute('src'); start(); };
    bar.addEventListener('click', e => {
      const what = e.target.closest('button')?.dataset.do;
      if (what === 'play') wanted ? (wanted = false, sound.pause(), show(), keep()) : start();
      if (what === 'next') move(1);
      if (what === 'back') sound.currentTime > 4 ? (sound.currentTime = 0, tell()) : move(-1);
    });
    seek.addEventListener('input', () => { if (sound.readyState) sound.currentTime = +seek.value; else at = +seek.value; tell(); keep(); });
    for (const n of ['timeupdate', 'loadedmetadata', 'seeked']) sound.addEventListener(n, tell);
    sound.addEventListener('ended', () => move(1));
    sound.addEventListener('pause', () => { if (wanted && !sound.ended && sound.src) { wanted = false; show(); } });
    addEventListener('pagehide', keep);
    bar.hidden = false; show();
    // A full card over the opening screen, one row once you read on. Point at it, tap the bars or tab to it to open it again.
    const open = document.querySelector('.open');
    let home = false, held = false;
    const fold = () => { bar.classList.toggle('full', home || held); tint(); };
    const tint = () => { // light or dark glass, by what is behind it
      const b = bar.getBoundingClientRect(), seen = [.1, .5, .9].map(k => {
        for (const el of document.elementsFromPoint(b.left + 12, b.top + b.height * k)) {
          const c = !bar.contains(el) && getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
          if (c && (c[3] ?? 1) > .3) return +c[0] < 90;
        }
        return false;
      });
      bar.classList.toggle('dark', seen.every(Boolean)); bar.classList.toggle('mixed', seen.some(Boolean) && !seen.every(Boolean));
    };
    const hold = on => { if (held !== on) { held = on; fold(); setTimeout(tint, 700); } };
    if (open) new IntersectionObserver(([e]) => { home = e.intersectionRatio > .7; fold(); }, { threshold: [.7] }).observe(open);
    bar.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold(true); });
    bar.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hold(false); });
    bar.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hold(true); });
    bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget) && !bar.matches(':hover')) hold(false); });
    let touch = false;
    document.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; if (touch && !bar.contains(e.target)) hold(false); });
    bar.addEventListener('click', e => { if (touch && !e.target.closest('button,input')) hold(!held); });
    let due = 0;
    addEventListener('scroll', () => { due ||= requestAnimationFrame(() => { due = 0; tint(); }); }, { passive: true }); fold();
    if (kept.on) start(); // browsers may refuse until the next press, and then it shows as paused
  }
}

// First visit: the window is misted over, and a hand wipes it clear. A click or key skips it.
function wipe() {
  const v = document.createElement('canvas'), g = v.getContext('2d'), W = innerWidth, H = innerHeight, D = Math.min(1.5, devicePixelRatio || 1);
  v.className = 'mist'; v.setAttribute('aria-hidden', 'true'); v.width = W * D; v.height = H * D;
  g.scale(D, D); g.fillStyle = '#dfe4e1'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out';
  document.body.append(v); root.classList.remove('misted');
  const r = Math.max(H * .17, W * .13), rows = Math.ceil(H / (r * 1.25)) + 1;
  const hand = u => {
    const y = u * rows, row = Math.min(rows - 1, Math.floor(y)), f = y - row, x = (1 - Math.cos(f * Math.PI)) / 2;
    return [(row % 2 ? 1 - x : x) * (W + r) - r / 2, (row + f * .9) * r * 1.25 - r * .1 + Math.sin(f * 5) * r * .12];
  };
  let at = 0, t0;
  const end = () => { v.remove(); removeEventListener('pointerdown', end); removeEventListener('keydown', end); };
  addEventListener('pointerdown', end); addEventListener('keydown', end);
  requestAnimationFrame(function step(now) {
    if (!v.isConnected) return;
    t0 ??= now;
    const t = Math.min(1, (now - t0) / 1900), k = (1 - Math.cos(Math.min(1, Math.max(0, (t - .08) / .82)) * Math.PI)) / 2;
    for (; at < k; at += .0016) {
      const [x, y] = hand(at), p = g.createRadialGradient(x, y, r * .35, x, y, r);
      p.addColorStop(0, 'rgb(0 0 0/.5)'); p.addColorStop(1, 'rgb(0 0 0/0)'); g.fillStyle = p; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    v.style.opacity = Math.min(1, (1 - t) / .16);
    t < 1 ? requestAnimationFrame(step) : end();
  });
}

// Opening screen: a window on a wet day
{
  const sk = document.querySelector('.open');
  const ready = sk && rain(sk, sk.querySelector('.sheet1')).catch(() => {});
  if (root.classList.contains('misted')) Promise.race([ready, new Promise(ok => setTimeout(ok, 1200))]).then(wipe);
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

// Contact form: send without leaving the page, so nothing typed is lost if the form service can't be reached
{
  const form = document.querySelector('.contact form');
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const go = form.querySelector('button'), bad = form.querySelector('.sent'), label = go.textContent;
    go.disabled = true; go.textContent = 'Sending…'; bad.hidden = true;
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok || !(await r.json()).success) throw 0;
      form.reset(); location.href = 'thanks.html';
    } catch { bad.hidden = false; }
    go.disabled = false; go.textContent = label;
  });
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
