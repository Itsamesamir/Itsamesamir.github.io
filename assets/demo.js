// The hero demo. The numbers are Friction's own, for Instagram with a 30-minute limit on Steady:
// 3,000 kbps at the limit, halving every 15 minutes. The photo counts as 300 KB.
{
  document.documentElement.classList.add('js');
  const range = document.getElementById('minutes');
  const photo = document.getElementById('photo');
  const out = document.getElementById('minutes-out');
  const note = document.getElementById('demo-note');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const LIMIT = 30, FULL = 20000, KILOBITS = 300 * 8;
  let run = 0, wait = 0;

  const secondsAt = m => KILOBITS / (m < LIMIT ? FULL : 3000 * 2 ** (-(m - LIMIT) / 15));

  const load = seconds => {
    const id = ++run, start = performance.now();
    if (still.matches) return;
    photo.classList.add('loading');
    const step = now => {
      if (id !== run) return;
      const got = Math.max(0, Math.min(1, (now - start) / (seconds * 1000)));
      photo.style.setProperty('--got', Math.floor(got * 40) / 40 * 100 + '%');
      if (got < 1) requestAnimationFrame(step); else photo.classList.remove('loading');
    };
    requestAnimationFrame(step);
  };

  const show = () => {
    const m = +range.value, s = secondsAt(m);
    range.style.setProperty('--at', m / range.max * 100 + '%');
    out.textContent = m + ' min';
    range.setAttribute('aria-valuetext', m + ' minutes');
    note.textContent = m < LIMIT
      ? 'Under the 30-minute limit, so my photo loads in ' + s.toFixed(1) + ' seconds.'
      : 'Past the 30-minute limit, so my photo takes ' + s.toFixed(1) + ' seconds. Still tempted to scroll?';
    return s;
  };

  range.addEventListener('input', () => { const s = show(); clearTimeout(wait); wait = setTimeout(load, 120, s); });
  load(show());
}
