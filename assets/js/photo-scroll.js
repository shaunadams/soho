/* =========================================================================
   Photo Scroll — pinned horizontal photo row that opens photos full screen.
   No dependencies. Load with <script src="assets/js/photo-scroll.js" defer>.

   Every element with [data-photo-scroll] becomes one instance:
   - The section pins (position: sticky) while page scroll moves the row sideways,
     then the page carries on. Nothing traps the wheel.
   - Click a photo: it grows to full screen and the others pour into a centred
     thumbnail rail. Click a thumbnail to switch. Click, scroll or Esc to close.

   Optional data attributes on the section (defaults shown):
     data-parallax-extra="70"      how much wider than its card each photo is, in %
     data-parallax-strength="0.65" slide amount relative to screen position (keep <= ~0.7)
     data-parallax-drift="2.2"     extra slide per px/frame of scroll speed
     data-duration="950"           open / close / switch time in ms
     data-scroll-speed="1"         page px scrolled per px the row moves (higher = slower row)
   ========================================================================= */
(() => {
  "use strict";

  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const num = (v, d) => (v !== undefined && v !== "" && !isNaN(+v) ? +v : d);

  // cubic-bezier(0.77, 0, 0.175, 1), solved by bisection (robust for steep curves)
  const ease = (() => {
    const bez = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; bez(t, .77, .175) < x ? (lo = t) : (hi = t); }
      return bez(t, 0, 1);
    };
  })();

  function el(tag, cls, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  function init(root) {
    if (root.photoScroll) return root.photoScroll;
    const list = root.querySelector(".photo-scroll__list");
    if (!list) return null;
    const items = [...list.children].filter(li => li.querySelector("img"));
    const N = items.length;
    if (!N) return null;

    const ds = root.dataset;
    const PARALLAX_EXTRA = num(ds.parallaxExtra, 70);
    const PARALLAX_STRENGTH = num(ds.parallaxStrength, 0.65);
    const PARALLAX_DRIFT = num(ds.parallaxDrift, 2.2);
    const SPEED = Math.max(0.2, num(ds.scrollSpeed, 1));
    const DUR = () => (reducedMotion() ? 220 : num(ds.duration, 950));
    const STAGGER = () => (reducedMotion() ? 0 : 32);

    // ---------- Build the pinned layer + UI ----------
    const pin = el("div", "photo-scroll__pin");
    root.insertBefore(pin, list);
    pin.appendChild(list);

    const counter = el("div", "photo-scroll__counter", pin);
    counter.setAttribute("aria-hidden", "true");
    counter.textContent = `1 — ${N}`;          // filled in now so the layout can measure its height
    const hint = el("div", "photo-scroll__hint", pin);
    hint.setAttribute("aria-hidden", "true");
    // Optional heading (<h2 class="photo-scroll__heading">) sits 40px above the row
    const heading = root.querySelector(".photo-scroll__heading");
    if (heading) pin.appendChild(heading);
    // Row hint, 40px below the row
    const rowHint = el("div", "photo-scroll__row-hint", pin);
    rowHint.setAttribute("aria-hidden", "true");
    // "Tap" on phones and any touch screen, "Click" with a mouse
    const isTouch = () => pin.clientWidth < 700 || matchMedia("(any-pointer: coarse)").matches || navigator.maxTouchPoints > 0;
    const setRowHint = () => {
      rowHint.innerHTML = `Keep scrolling to view<br>${isTouch() ? "Tap" : "Click"} to enlarge`;
    };
    setRowHint();
    const GAP_TEXT = 40;          // px between the row and the heading / hint
    const title = el("div", "photo-scroll__title", pin);
    el("span", "photo-scroll__plus photo-scroll__plus--l", title).textContent = "+";
    const titleText = el("p", "photo-scroll__title-text", title);
    titleText.setAttribute("aria-live", "polite");
    el("span", "photo-scroll__plus photo-scroll__plus--r", title).textContent = "+";
    el("div", "photo-scroll__shade", pin);
    const marker = el("div", "photo-scroll__marker", pin);
    const cursorEl = el("div", "photo-scroll__cursor", pin);

    const HINT_ROW = "Scroll to browse · Click to open";
    const HINT_OPEN = "Click, scroll or Esc to close";
    hint.textContent = HINT_ROW;

    const cards = items.map((li, i) => {
      const img = li.querySelector("img");
      const name = li.dataset.title || img.alt || `Photo ${i + 1}`;
      li.tabIndex = 0;
      li.setAttribute("role", "button");
      li.setAttribute("aria-label", `Open photo: ${name}`);
      img.draggable = false;
      img.decoding = "async";
      img.removeAttribute("loading");          // off-screen cards still need their photo for the rail
      const done = () => img.classList.add("is-loaded");
      if (img.complete && img.naturalWidth) done(); else img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      return { li, img, i, name, rect: null, tw: null, last: {} };
    });

    root.classList.add("is-ready");

    // ---------- Layout ----------
    let vw, vh, cw, ch, gap, pad, maxScroll, mobile;
    function measure() {
      vw = pin.clientWidth;
      vh = pin.clientHeight;
      mobile = vw < 700;
      cw = mobile ? vw * 0.62 : Math.min(vw * 0.215, vh * 0.44);
      // Leave room above for the heading and below for the hint (each 40px from the row)
      setRowHint();
      const headH = heading ? heading.offsetHeight : 0;
      const hintH = rowHint.offsetHeight;
      const COUNTER_SPACE = 10 + counter.offsetHeight;       // the slide count sits 10px under the hint
      const room = Math.max(headH, hintH + COUNTER_SPACE) + GAP_TEXT + 24;   // +24 keeps text off the screen edge
      cw = Math.max(80, Math.min(cw, (vh - room * 2) * 3 / 4));
      ch = cw * 4 / 3;
      const rowTop = (vh - ch) / 2;
      pin.style.setProperty("--ps-row-top", rowTop + "px");
      pin.style.setProperty("--ps-row-bottom", rowTop + ch + "px");
      pin.style.setProperty("--ps-hint-bottom", rowTop + ch + GAP_TEXT + hintH + "px");
      gap = mobile ? 10 : 16;
      pad = mobile ? 16 : 24;
      maxScroll = Math.max(0, N * (cw + gap) - gap + pad * 2 - vw);
      root.style.height = Math.round(vh + maxScroll * SPEED) + "px";
    }
    measure();

    const pageTop = () => window.scrollY + root.getBoundingClientRect().top;
    const progress = () => clamp(-root.getBoundingClientRect().top / SPEED, 0, maxScroll);
    const centerScroll = i => clamp(pad + i * (cw + gap) + cw / 2 - vw / 2, 0, maxScroll);
    const nearestIndex = s => clamp(Math.round((s + vw / 2 - pad - cw / 2) / (cw + gap)), 0, N - 1);
    const scrollPageTo = (rowOffset, smooth) =>
      window.scrollTo({ top: pageTop() + rowOffset * SPEED, behavior: smooth && !reducedMotion() ? "smooth" : "instant" });

    const rowRect = i => ({ x: pad + i * (cw + gap) - scroll.cur, y: (vh - ch) / 2, w: cw, h: ch });
    const fullRect = () => ({ x: 0, y: 0, w: vw, h: vh });
    function railGeom() {
      const g = 9;
      const tw = Math.min(81, (vw - 32 - (N - 1) * g) / N);
      const th = Math.round(tw * 0.66);
      const railW = N * tw + (N - 1) * g;
      return { tw, th, g, x0: (vw - railW) / 2, y: vh - (mobile ? 48 : 24) - th };
    }
    const thumbRect = i => { const r = railGeom(); return { x: r.x0 + i * (r.tw + r.g), y: r.y, w: r.tw, h: r.th }; };

    // ---------- State ----------
    const scroll = { cur: progress(), target: progress() };
    let scrollVel = 0;
    let state = "row";          // "row" | "open"
    let active = -1;
    let openedFrom = -1;
    let busyUntil = 0;
    let rowness = reducedMotion() ? 0 : 1;
    let titleTimer = 0, markerTimer = 0;
    let openScrollY = 0, ignoreScrollUntil = 0;
    let visible = true;

    const targetOf = c => (state === "row" ? rowRect(c.i) : c.i === active ? fullRect() : thumbRect(c.i));

    function startTweens(from) {
      const now = performance.now();
      cards.forEach(c => {
        c.tw = { from: { ...c.rect }, start: now, delay: c.i === active ? 0 : Math.abs(c.i - from) * STAGGER() };
      });
      busyUntil = now + DUR() + STAGGER() * N;
      gestureUsed = true;
    }
    const setCounter = i => { counter.textContent = `${i + 1} — ${N}`; };
    function clearHover() {
      root.classList.remove("is-hovering");
      cards.forEach(c => c.li.classList.remove("is-hover"));
    }
    function showTitle(i) {
      clearTimeout(titleTimer);
      title.classList.remove("is-shown");
      titleTimer = setTimeout(() => { titleText.textContent = cards[i].name; title.classList.add("is-shown"); }, DUR() * 0.7);
    }
    function hideTitle() { clearTimeout(titleTimer); title.classList.remove("is-shown"); }
    function showMarker() {
      clearTimeout(markerTimer);
      marker.classList.remove("is-shown");
      markerTimer = setTimeout(() => state === "open" && marker.classList.add("is-shown"), DUR() * 0.85);
    }
    function labelCards() {
      cards.forEach(c => c.li.setAttribute("aria-label",
        state === "row" ? `Open photo: ${c.name}` : c.i === active ? `Close photo: ${c.name}` : `Show photo: ${c.name}`));
    }

    function open(i) {
      if (state === "open") return;
      clearHover();
      // Make sure the section is pinned (fully on screen) before going full screen
      const r = root.getBoundingClientRect();
      if (r.top > 1 || r.bottom < vh - 1) {
        const target = window.scrollY + r.top + clamp(-r.top, 0, maxScroll * SPEED);
        ignoreScrollUntil = performance.now() + 1000;
        openScrollY = target;
        window.scrollTo({ top: target, behavior: reducedMotion() ? "instant" : "smooth" });
      } else {
        openScrollY = window.scrollY;
      }
      state = "open"; active = i; openedFrom = i;
      cards.forEach(c => { c.li.style.zIndex = c.i === i ? 10 : 20; });
      cards[i].img.sizes = "100vw";            // let the browser fetch the full-size photo
      startTweens(i);
      showTitle(i); showMarker(); setCounter(i); labelCards();
      root.classList.add("is-open");
      hint.textContent = HINT_OPEN;
      cards[i].li.focus({ preventScroll: true });
    }

    function switchTo(i) {
      if (state !== "open" || i === active || i < 0 || i >= N) return;
      const prev = active;
      active = i;
      cards.forEach(c => { c.li.style.zIndex = c.i === i ? 10 : c.i === prev ? 15 : 20; });
      cards[i].img.sizes = "100vw";
      startTweens(i);
      showTitle(i); showMarker(); setCounter(i); labelCards();
      cards[i].li.focus({ preventScroll: true });
    }

    function close() {
      if (state !== "open") return;
      state = "row";
      if (active !== openedFrom) {             // switched photos: line the row up on the new one
        const s = centerScroll(active);
        scrollPageTo(s, false);
        scroll.cur = scroll.target = s;
      }
      cards.forEach(c => { c.li.style.zIndex = c.i === active ? 10 : 20; });
      startTweens(active);
      hideTitle();
      clearTimeout(markerTimer);
      marker.classList.remove("is-shown");
      root.classList.remove("is-open");
      hint.textContent = HINT_ROW;
      labelCards();
    }

    // ---------- Render loop ----------
    function apply(c) {
      const r = c.rect, L = c.last;
      const x = Math.round(r.x * 10) / 10, y = Math.round(r.y * 10) / 10;
      const w = Math.round(r.w * 10) / 10, h = Math.round(r.h * 10) / 10;
      if (L.x !== x || L.y !== y) { c.li.style.transform = `translate3d(${x}px,${y}px,0)`; L.x = x; L.y = y; }
      if (L.w !== w) { c.li.style.width = w + "px"; L.w = w; }
      if (L.h !== h) { c.li.style.height = h + "px"; L.h = h; }

      // Parallax: the photo is wider than its card and slides against the card's
      // offset from the centre, plus a little drift from scroll speed. Eases off when open.
      const extra = PARALLAX_EXTRA * rowness;
      const wp = Math.round((100 + extra) * 10) / 10;
      if (L.wp !== wp) { c.img.style.width = wp + "%"; c.img.style.left = -(wp - 100) / 2 + "%"; L.wp = wp; }
      const maxShift = (r.w * extra) / 200;
      const off = (r.x + r.w / 2 - vw / 2) / vw;
      const shift = clamp((-off * r.w * PARALLAX_STRENGTH - scrollVel * PARALLAX_DRIFT) * rowness, -maxShift, maxShift);
      const s = Math.round(shift * 10) / 10;
      if (L.s !== s) { c.img.style.transform = `translate3d(${s}px,0,0)`; L.s = s; }
    }

    function frame(now) {
      requestAnimationFrame(frame);
      const tweening = cards.some(c => c.tw);
      if (!visible && !tweening) return;

      if (state === "row") scroll.target = progress();
      const prev = scroll.cur;
      const follow = reducedMotion() ? 1 : now < trackpadUntil ? 0.32 : 0.12;   // trackpads already smooth
      scroll.cur += (scroll.target - scroll.cur) * follow;
      if (Math.abs(scroll.target - scroll.cur) < 0.05) scroll.cur = scroll.target;
      scrollVel += (scroll.cur - prev - scrollVel) * 0.2;
      rowness += ((state === "row" && !reducedMotion() ? 1 : 0) - rowness) * 0.12;

      const dur = DUR();
      for (const c of cards) {
        const to = targetOf(c);
        if (c.tw) {
          const t = (now - c.tw.start - c.tw.delay) / dur;
          if (t >= 1) { c.tw = null; c.rect = to; }
          else {
            const e = ease(Math.max(0, t)), f = c.tw.from;
            c.rect = { x: lerp(f.x, to.x, e), y: lerp(f.y, to.y, e), w: lerp(f.w, to.w, e), h: lerp(f.h, to.h, e) };
          }
        } else c.rect = to;
        apply(c);
      }

      if (state === "open") {
        const r = thumbRect(active);
        marker.style.transform = `translate3d(${r.x - 3}px,${r.y - 3}px,0)`;
        marker.style.width = r.w + 6 + "px";
        marker.style.height = r.h + 6 + "px";
      } else {
        setCounter(nearestIndex(scroll.cur));
      }

      cursor.x += (cursor.tx - cursor.x) * 0.35;
      cursor.y += (cursor.ty - cursor.y) * 0.35;
      cursorEl.style.transform = `translate3d(${cursor.x - 7}px,${cursor.y - 7}px,0)`;
    }

    // ---------- Input ----------
    // ---------- Wheel, trackpad and mouse ----------
    // Trackpads send a stream of small events, and keep "coasting" for about a second after the
    // fingers lift. One gesture = events less than 200 ms apart.
    const GESTURE_GAP = 200;
    const SWIPE = 60;                            // px of travel that counts as a deliberate swipe
    let lastWheel = 0, gestureUsed = false, accX = 0, accY = 0;
    let trackpadUntil = 0;
    const px = (d, e) => d * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1);
    const pinned = () => { const r = root.getBoundingClientRect(); return r.top <= 1 && r.bottom >= vh - 1; };

    addEventListener("wheel", e => {             // spot a trackpad so the row can follow it more tightly
      if (e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY) || Math.abs(e.deltaY) < 40)) {
        trackpadUntil = performance.now() + 1000;
      }
    }, { passive: true });

    root.addEventListener("wheel", e => {
      const now = performance.now();
      const dx = px(e.deltaX, e), dy = px(e.deltaY, e);
      const newGesture = now - lastWheel > GESTURE_GAP;
      lastWheel = now;

      if (state === "row") {
        // Sideways two-finger swipe moves the row (and stops the browser's swipe-back-a-page gesture)
        if (Math.abs(dx) > Math.abs(dy) && pinned()) {
          e.preventDefault();
          const next = clamp(progress() + dx, 0, maxScroll);
          window.scrollTo({ top: pageTop() + next * SPEED, behavior: "instant" });
        }
        return;                                  // up/down: let the page scroll (it drives the row)
      }

      // A photo is open: the page never scrolls; only a deliberate swipe does something
      e.preventDefault();
      if (now < busyUntil) { gestureUsed = true; return; }   // ignore the coast that carried on from before
      if (newGesture) { gestureUsed = false; accX = accY = 0; }
      if (gestureUsed) return;                   // one action per swipe
      accX += dx; accY += dy;
      if (Math.abs(accX) > SWIPE && Math.abs(accX) > Math.abs(accY)) {
        gestureUsed = true;
        switchTo(active + (accX > 0 ? 1 : -1)); // swipe sideways: next / previous photo
      } else if (Math.abs(accY) > SWIPE) {
        gestureUsed = true;
        close();                                 // swipe up or down: close
      }
    }, { passive: false });

    // Touch / keyboard page scrolling while open also closes it.
    addEventListener("scroll", () => {
      if (state === "open" && performance.now() > ignoreScrollUntil && Math.abs(window.scrollY - openScrollY) > 60) close();
    }, { passive: true });

    // Horizontal drag / swipe on the row scrolls the page (and so the row).
    let drag = null, dragMoved = false;
    pin.addEventListener("pointerdown", e => {
      if (state !== "row" || e.button !== 0) return;
      drag = { x: e.clientX, lastX: e.clientX, lastT: performance.now(), v: 0, id: e.pointerId };
      dragMoved = false;
    });
    pin.addEventListener("pointermove", e => {
      const b = pin.getBoundingClientRect();
      cursor.tx = e.clientX - b.left; cursor.ty = e.clientY - b.top;
      if (e.pointerType === "mouse") cursorEl.classList.add("is-shown");
      if (!drag || e.pointerId !== drag.id) return;
      if (!dragMoved && Math.abs(e.clientX - drag.x) > 6) { dragMoved = true; clearHover(); }
      if (!dragMoved) return;
      const now = performance.now();
      const dx = e.clientX - drag.lastX;
      window.scrollBy({ top: -dx * 1.2 * SPEED, behavior: "instant" });
      drag.v = dx / Math.max(1, now - drag.lastT);
      drag.lastX = e.clientX; drag.lastT = now;
    });
    const endDrag = () => {
      if (drag && dragMoved && Math.abs(drag.v) > 0.2) {
        window.scrollBy({ top: -drag.v * 260 * SPEED, behavior: reducedMotion() ? "instant" : "smooth" });
      }
      drag = null;
    };
    addEventListener("pointerup", endDrag);
    addEventListener("pointercancel", () => { drag = null; });
    pin.addEventListener("pointerleave", () => cursorEl.classList.remove("is-shown"));

    cards.forEach(c => {
      c.li.addEventListener("click", () => {
        if (dragMoved) { dragMoved = false; return; }
        if (performance.now() < busyUntil - STAGGER() * N * 0.5) return;
        if (state === "row") open(c.i);
        else if (c.i !== active) switchTo(c.i);
        else close();
      });
      c.li.addEventListener("keydown", e => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        if (state === "row") open(c.i);
        else if (c.i !== active) switchTo(c.i);
        else close();
      });
      c.li.addEventListener("pointerenter", e => {
        if (state !== "row" || drag || e.pointerType !== "mouse") return;
        root.classList.add("is-hovering");
        c.li.classList.add("is-hover");
      });
      c.li.addEventListener("pointerleave", () => {
        c.li.classList.remove("is-hover");
        if (!cards.some(k => k.li.classList.contains("is-hover"))) root.classList.remove("is-hovering");
      });
      c.li.addEventListener("focus", () => {
        if (state === "row" && c.li.matches(":focus-visible")) scrollPageTo(centerScroll(c.i), true);
      });
    });

    root.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const dir = e.key === "ArrowRight" ? 1 : -1;
      e.preventDefault();
      if (state === "open") switchTo(active + dir);
      else {
        const i = clamp(nearestIndex(scroll.cur) + dir, 0, N - 1);
        scrollPageTo(centerScroll(i), true);
        cards[i].li.focus({ preventScroll: true });
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && state === "open") {
        const back = cards[active].li;
        close();
        back.focus({ preventScroll: true });
      }
    });

    if (document.fonts) document.fonts.ready.then(measure);   // heading size changes once its font loads
    let resizeRaf = 0;
    addEventListener("resize", () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(measure);
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(root);
    }

    const cursor = { x: 0, y: 0, tx: 0, ty: 0 };
    cards.forEach(c => { c.rect = rowRect(c.i); apply(c); });
    setCounter(nearestIndex(scroll.cur));
    requestAnimationFrame(frame);

    const api = { open, close, switchTo, get state() { return state; }, get active() { return active; } };
    root.photoScroll = api;
    return api;
  }

  function initAll() { document.querySelectorAll("[data-photo-scroll]").forEach(init); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
  window.PhotoScroll = { init };
})();
