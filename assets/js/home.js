(() => {
  const hero   = document.getElementById('hero');
  const box    = document.getElementById('heroVideo');
  const stage  = box.parentElement;
  const video  = box.querySelector('video');
  const header = document.getElementById('header');
  const heroText = document.getElementById('heroText');
  const coverEdge = document.querySelector('.page-content__edge');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Fade the video in once it can play (fallback after 1.5s)
  let shown = false;
  function show() {
    if (shown) return;
    shown = true;
    box.classList.add('is-in');
    document.body.classList.add('is-loaded');
    update();
  }
  video.addEventListener('canplay', show, { once:true });
  setTimeout(show, 1500);

  // Safari can refuse autoplay (Low Power Mode, or its per-site Auto-Play setting).
  // Keep trying, and start the video on the visitor's first touch, click or key press.
  video.muted = true;
  const tryPlay = () => { const r = video.play(); if (r) r.catch(() => {}); };
  const kickEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
  const kick = () => {
    tryPlay();
    if (!video.paused) kickEvents.forEach(e => removeEventListener(e, kick));
  };
  kickEvents.forEach(e => addEventListener(e, kick, { passive:true }));
  video.addEventListener('playing', () => kickEvents.forEach(e => removeEventListener(e, kick)), { once:true });
  tryPlay();

  // 2. Scroll: fade the video down to a faint 5% (it stays full size behind the text); then reveal the header logo
  const VIDEO_REST = 0.05;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const clamp = v => Math.min(Math.max(v, 0), 1);
  let ticking = false;
  let curve = 0;
  let curveTarget = 0;
  let curveVelocity = 0;
  let curveFrame = 0;
  let curveTime = 0;

  function drawCurve(now) {
    const elapsed = Math.min(.04, Math.max(0, (now - curveTime) / 1000));
    const steps = Math.max(1, Math.ceil(elapsed / .008));
    const step = elapsed / steps;
    curveTime = now;
    for (let i = 0; i < steps; i++) {
      curveVelocity += (205 * (curveTarget - curve) - 23 * curveVelocity) * step;
      curve += curveVelocity * step;
    }
    if (Math.abs(curveTarget - curve) < .001 && Math.abs(curveVelocity) < .001) {
      curve = curveTarget;
      curveVelocity = 0;
      curveFrame = 0;
    } else {
      curveFrame = requestAnimationFrame(drawCurve);
    }
    coverEdge.style.setProperty('--cover-curve', Math.max(0, curve).toFixed(4));
  }

  function updateCurve(progress) {
    if (reduce) return;
    if (progress <= -.08 || progress >= 1) {
      cancelAnimationFrame(curveFrame);
      curve = curveVelocity = curveFrame = 0;
      coverEdge.style.removeProperty('--cover-curve');
      return;
    }
    const rise = ease(clamp((progress + .08) / .62));
    const release = clamp((progress - .74) / .26);
    curveTarget = rise * (1 - release * release * (3 - 2 * release));
    if (!curveFrame && (curve !== curveTarget || curveVelocity !== 0)) {
      curveTime = performance.now();
      curveFrame = requestAnimationFrame(drawCurve);
    }
  }

  function update(){
    ticking = false;
    const stageHeight = stage.clientHeight;
    const coverTop = hero.offsetHeight - stageHeight;      // team section reaches the top here
    const range = coverTop - stageHeight;                 // team section starts entering here
    const p = clamp(scrollY / range);

    let textIn;
    if (!reduce && shown) {
      const fade  = 1 - (1 - VIDEO_REST) * clamp(p / 0.6);   // video fades 100% → 5% over the first 60% of the scroll
      if (box.classList.contains('is-in') && p > 0) { box.style.animation = 'none'; box.style.opacity = fade; }
      else if (p === 0) { box.style.opacity = 1; }
      textIn = ease(clamp((p - 0.5) / 0.35));                // text fades in: 50% → 85%
      heroText.style.transform = `translate(-50%, calc(-50% + ${(1 - textIn) * 40}px))`;
    } else {
      if (reduce) box.style.opacity = p > 0.5 ? VIDEO_REST : 1;
      textIn = p > 0.5 ? 1 : 0;
    }
    heroText.style.opacity = textIn;
    heroText.classList.toggle('is-active', textIn > 0.5);

    header.classList.toggle('is-visible', p > 0.8);
    header.classList.toggle('is-over-team', scrollY + 68 >= coverTop);
    document.body.classList.toggle('has-scrolled', p > 0.02);
    if (p > 0.95) video.pause(); else if (video.paused && shown) video.play().catch(()=>{});
    updateCurve((scrollY - range) / stageHeight);
  }
  addEventListener('scroll', () => { if (!ticking){ ticking = true; requestAnimationFrame(update); } }, { passive:true });
  addEventListener('resize', update);
  update();
})();
