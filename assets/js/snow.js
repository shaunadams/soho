/* Christmas snow over the home page hero.
 *
 * TO SWITCH OFF: nothing to do. It stops by itself from the date below.
 * To remove it for good, delete the line that loads snow.js in index.html.
 * To test: add ?snow=on or ?snow=off to the page address.
 */
(() => {
  const SNOW_UNTIL = '2026-12-27';   // first day with no snow (year-month-day)

  const force = new URLSearchParams(location.search).get('snow');
  if (force === 'off') return;
  if (force !== 'on' && new Date() >= new Date(SNOW_UNTIL + 'T00:00:00')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const host = document.querySelector('.hero__video');
  const video = host && host.querySelector('video');
  if (!host || !video) return;

  const PATH_TOP = 0.87;        // where the pavement starts in the video (share of its height)
  const MAX_SETTLED = 14000;     // how many flakes can gather on the path
  const START_DUSTING = 5000;    // flakes already lying on the path when the page opens

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
  host.style.position = host.style.position || 'relative';
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const ground = document.createElement('canvas');   // flakes that have landed
  const gctx = ground.getContext('2d');

  let w = 0, h = 0, dpr = 1, pathTop = Infinity, flakes = [], settled = 0;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = host.clientWidth; h = host.clientHeight;
    for (const c of [canvas, ground]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    settled = 0;
    // Work out where the pavement sits on screen (the video is cropped differently on phones)
    const vw = video.videoWidth || 2008, vh = video.videoHeight || 1028;
    const box = video.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
    const scale = Math.max(box.width / vw, box.height / vh);
    pathTop = box.top - hostBox.top + PATH_TOP * vh * scale;
    const count = Math.round(Math.min(1800, (w * h) / 1125));
    flakes = Array.from({ length: count }, () => newFlake(Math.random() * h));
    // Start with a light dusting on the path, so it shows straight away
    if (pathTop < h) for (let i = 0; i < START_DUSTING; i++) settle(newFlake());
  }

  function newFlake(y = -4) {
    const near = Math.random();                        // nearer flakes are a touch bigger and faster
    return {
      x: Math.random() * w, y,
      r: near > 0.85 ? 1.5 : 1,
      vy: 21 + near * 45,
      sway: 6 + Math.random() * 14, phase: Math.random() * 6.28, freq: 0.4 + Math.random() * 0.8,
      a: 0.45 + near * 0.55,
      land: pathTop + Math.random() * Math.max(0, h - pathTop),
    };
  }

  function settle(f) {
    if (settled >= MAX_SETTLED) return;
    settled++;
    gctx.fillStyle = `rgba(255,255,255,${(0.55 + Math.random() * 0.45).toFixed(2)})`;
    gctx.fillRect(f.x, f.land, f.r, f.r);
  }

  let last = 0, running = false;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(ground, 0, 0, w, h);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt;
      f.phase += f.freq * dt;
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (pathTop < h && f.y >= f.land) { settle({ ...f, x }); flakes[i] = newFlake(); continue; }
      if (f.y > h + 4) { flakes[i] = newFlake(); continue; }
      ctx.fillStyle = `rgba(255,255,255,${f.a})`;
      ctx.fillRect(x, f.y, f.r, f.r);
    }
    requestAnimationFrame(frame);
  }
  function start() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }
  function stop() { running = false; }

  size();
  video.addEventListener('loadedmetadata', size);
  addEventListener('resize', size);
  // Only animate while the hero can be seen and the tab is open
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(host);
  document.addEventListener('visibilitychange', () => (visible && !document.hidden ? start() : stop()));
  start();
})();
