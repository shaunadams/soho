(() => {
  const root = document.documentElement;
  const base = new URL('../../', document.currentScript.src);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const marker = 'soho-page-arrival';
  let sheet;
  let navigating = false;
  let finishArrival;
  const ready = new Promise(resolve => { finishArrival = resolve; });

  function consumeArrival() {
    try {
      const value = sessionStorage.getItem(marker);
      sessionStorage.removeItem(marker);
      if (!value || motion.matches) return false;
      const { href, expires } = JSON.parse(value);
      return href === location.href && expires > Date.now();
    } catch {
      return false;
    }
  }

  const arriving = consumeArrival();
  if (arriving) root.classList.add('page-arriving');

  function internalPage(url) {
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return false;
    return /^(?:index\.html|(?:house|team\/[a-z-]+)\/(?:index\.html)?)?$/.test(url.pathname.slice(base.pathname.length));
  }

  function shouldAnimate(url) {
    const current = new URL(location.href);
    return !motion.matches && internalPage(current) && internalPage(url) &&
      (url.pathname !== current.pathname || url.search !== current.search);
  }

  function play(animationClass) {
    sheet.classList.add(animationClass);
    const animations = sheet.getAnimations?.() ?? [];
    return Promise.allSettled(animations.map(animation => animation.finished));
  }

  function reset() {
    sheet.hidden = true;
    sheet.classList.remove('is-covering', 'is-revealing');
    navigating = false;
  }

  async function navigate(href) {
    const url = new URL(href, location.href);
    if (!shouldAnimate(url)) {
      location.assign(url.href);
      return;
    }
    if (navigating) return;
    navigating = true;
    await ready;
    sheet.hidden = false;
    await play('is-covering');
    try {
      sessionStorage.setItem(marker, JSON.stringify({ href: url.href, expires: Date.now() + 10000 }));
    } catch {
      // The destination can load normally if browser storage is unavailable.
    }
    location.assign(url.href);
  }

  window.sohoPageTransition = { navigate, ready };
  document.addEventListener('DOMContentLoaded', async () => {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="page-wipe" aria-hidden="true" hidden>
        <svg class="page-wipe__edge" viewBox="0 0 1000 100" preserveAspectRatio="none" focusable="false">
          <path d="M0 100 Q500 -100 1000 100Z" fill="currentColor"/>
        </svg>
      </div>
    `);
    sheet = document.querySelector('.page-wipe');
    if (arriving) {
      sheet.hidden = false;
      root.classList.remove('page-arriving');
      await play('is-revealing');
      reset();
    }
    finishArrival();
  }, { once: true });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    if (!shouldAnimate(new URL(link.href))) return;
    event.preventDefault();
    navigate(link.href);
  });

  addEventListener('pageshow', event => {
    if (event.persisted) reset();
  });
})();
