(() => {
  const section = document.getElementById('why-soho');
  if (!section || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  section.classList.add('is-animated');

  // Fade cards up, one after another, as they come into view
  const cards = [...section.querySelectorAll('.card')];
  cards.forEach((c, i) => c.style.transitionDelay = (i % 4) * 90 + 'ms');
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    const n = e.target.querySelector('[data-count]');
    if (n) countUp(n);
    io.unobserve(e.target);
  }), { threshold: 0.25 });
  cards.forEach(card => io.observe(card));
  section.querySelector('[data-count]').textContent = '0';

  function countUp(el) {
    const end = +el.dataset.count;
    const t0 = performance.now(), dur = 1400;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(eased * end);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Size the "attention to detail" frame so the line can draw itself
  const rect = section.querySelector('.frame rect');
  const sizeFrame = () => {
    const b = rect.closest('.label').getBoundingClientRect();
    rect.style.setProperty('--len', 2 * (b.width + b.height));
  };
  sizeFrame(); addEventListener('resize', sizeFrame);

  // Cross-fade the three floor photos
  const floors = [...section.querySelectorAll('.c-floors img')];
  const dots = [...section.querySelectorAll('.c-floors .dots i')];
  let f = 0;
  let slideTimer;
  function nextFloor() {
    floors[f].classList.remove('on'); dots[f].classList.remove('on');
    f = (f + 1) % floors.length;
    void floors[f].offsetWidth;               // restart the slow zoom
    floors[f].classList.add('on'); dots[f].classList.add('on');
  }
  const floorsObserver = new IntersectionObserver(([entry]) => {
    clearInterval(slideTimer);
    if (entry.isIntersecting) slideTimer = setInterval(nextFloor, 5000);
  });
  floorsObserver.observe(section.querySelector('.c-floors'));

  // Scroll-linked motion: the laser and hands photos open from the centre
  const reveals = [...section.querySelectorAll('.reveal')];
  let ticking = false;
  const clamp = v => Math.max(0, Math.min(1, v));
  function update() {
    ticking = false;
    const r = section.getBoundingClientRect(), vh = innerHeight;
    const p = clamp((vh - r.top) / (vh + r.height));   // 0 → 1 while section passes through view
    const open = clamp((p - 0.12) / 0.38);              // reveal finishes about mid-way
    const e = 1 - Math.pow(1 - open, 3);
    reveals.forEach(el => {
      el.style.setProperty('--clip', (42 - 42 * e).toFixed(2) + '%');
      el.style.setProperty('--zoom', (1.18 - 0.18 * e).toFixed(3));
    });
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
})();
