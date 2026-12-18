(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const grid = document.querySelector('[data-rise-grid]');
  if (!grid) return;
  const cursorShimmer = grid.hasAttribute('data-cursor-shimmer');
  const cards = [...grid.children].map(slot => ({
    slot,
    link: slot.querySelector('[data-rise-card]'),
    rise: 0,
    velocity: 0,
    tiltX: 0,
    tiltY: 0,
  }));
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  let pointer = null;
  let inView = true;
  let frameId = 0;
  let lastTime = 0;

  function wake() {
    if (frameId || !inView) return;
    lastTime = performance.now();
    frameId = requestAnimationFrame(draw);
  }

  function measure() {
    const viewportHeight = innerHeight;
    const maxScroll = document.documentElement.scrollHeight - viewportHeight;
    const gridBox = grid.getBoundingClientRect();
    cards.forEach(card => {
      const bounds = card.slot.getBoundingClientRect();
      card.left = bounds.left;
      card.top = bounds.top + scrollY;
      card.width = bounds.width;
      card.height = bounds.height;
      card.rank = (bounds.left + bounds.width / 2 - gridBox.left) / gridBox.width;
      card.start = card.top + card.height * .18 - viewportHeight;
      card.span = Math.max(1, Math.min(viewportHeight * .46, maxScroll - card.start));
    });
    wake();
  }

  function draw(now) {
    frameId = 0;
    const elapsed = clamp((now - lastTime) / 1000, 0, .048);
    lastTime = now;
    const substeps = Math.max(1, Math.ceil(elapsed / .008));
    const step = elapsed / substeps;
    const tiltBlend = 1 - Math.exp(-elapsed * 10);
    const scrollPosition = scrollY;
    let moving = false;

    cards.forEach(card => {
      const progress = (scrollPosition - card.start) / card.span;
      const target = clamp(progress * 1.28 - card.rank * .28);
      if (Math.abs(target - card.rise) > .001 || Math.abs(card.velocity) > .001) {
        for (let i = 0; i < substeps; i++) {
          card.velocity += (150 * (target - card.rise) - 17 * card.velocity) * step;
          card.rise += card.velocity * step;
        }
        moving = true;
      } else {
        card.rise = target;
        card.velocity = 0;
      }

      const top = card.top - scrollPosition;
      const over = pointer && card.rise > .94 &&
        pointer.x >= card.left && pointer.x <= card.left + card.width &&
        pointer.y >= top && pointer.y <= top + card.height;
      const tiltX = over ? 1 - 2 * (pointer.y - top) / card.height : 0;
      const tiltY = over ? 2 * (pointer.x - card.left) / card.width - 1 : 0;
      card.tiltX += (tiltX - card.tiltX) * tiltBlend;
      card.tiltY += (tiltY - card.tiltY) * tiltBlend;
      if (Math.abs(tiltX - card.tiltX) + Math.abs(tiltY - card.tiltY) > .001) moving = true;

      const folded = 1 - clamp(card.rise, 0, 1.12);
      const side = card.rank < .5 ? -1 : 1;
      const offset = (card.height * .24 * Math.max(0, folded)).toFixed(2);
      const rotateX = (82 * folded + card.tiltX * 4).toFixed(2);
      const rotateY = (side * 8 * folded + card.tiltY * 5).toFixed(2);
      card.link.style.setProperty('--card-pose', `translateY(${offset}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`);
      card.link.style.setProperty('--card-brightness', (1 - .28 * clamp(folded)).toFixed(3));
    });

    if (inView && moving) frameId = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    wake();
  }, { rootMargin: '200px' });
  observer.observe(grid);
  addEventListener('scroll', wake, { passive:true });
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);

  grid.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    pointer = { x: event.clientX, y: event.clientY };
    const card = cursorShimmer && event.target.closest('[data-rise-card]');
    if (card) {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--shimmer-x', `${100 * clamp((pointer.x - bounds.left) / bounds.width)}%`);
      card.style.setProperty('--shimmer-y', `${100 * clamp((pointer.y - bounds.top) / bounds.height)}%`);
    }
    wake();
  }, { passive:true });
  grid.addEventListener('pointerleave', () => {
    pointer = null;
    wake();
  });
  measure();
})();
