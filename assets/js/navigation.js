(() => {
  const base = new URL('../../', document.currentScript.src);
  const header = document.getElementById('header');
  // Logo colour follows whatever is behind it: white on dark, dark blue on light.
  const logo = header.querySelector('.logo');
  if (logo) {
    const isLightBehind = (x, y) => {
      for (const el of document.elementsFromPoint(x, y)) {
        if (header.contains(el) || el.closest('dialog')) continue;
        for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
          if (/^(IMG|VIDEO|CANVAS|IFRAME|PICTURE)$/.test(n.tagName)) return false;
          const c = (getComputedStyle(n).backgroundColor.match(/[\d.]+/g) || []).map(Number);
          if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) {
            return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.55;
          }
        }
      }
      return false;
    };
    let queued = false;
    const updateHeaderTone = () => {
      queued = false;
      const r = logo.getBoundingClientRect();
      const y = r.top + r.height / 2;
      header.classList.toggle('is-on-light', isLightBehind(r.left + 6, y) || isLightBehind(r.left + r.width / 2, y));
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(updateHeaderTone); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    addEventListener('load', queue);
    updateHeaderTone();
  }
  const template = document.createElement('template');
  template.innerHTML = `
    <dialog class="menu" id="menu" aria-label="Main menu">
      <div class="menu__shade" aria-hidden="true"></div>
      <div class="menu__drawer">
        <div class="menu__bar">
          <a class="menu__brand" href="./" aria-label="SOHO house of beauty, home">SOHO</a>
          <button type="button" class="burger menu__close" aria-label="Close menu" autofocus>
            <i></i><i></i><i></i>
          </button>
        </div>
        <nav class="menu__content" aria-label="Main">
          <h2>Services offered</h2>
          <ul class="services">
            <li>
              <button type="button" class="service" aria-expanded="false" aria-controls="hair-providers">Bespoke hair stylists</button>
              <ul class="providers" id="hair-providers" hidden>
                <li class="provider"><a href="team/lyndsey/"><span class="provider__portrait"><img src="assets/images/lyndsey.webp" width="412" height="471" alt=""></span>Lyndsey</a></li>
                <li class="provider"><a href="team/sarah-louise/"><span class="provider__portrait"><img src="assets/images/sarah-louise.webp" width="412" height="471" alt=""></span>Sarah-Louise</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/peita/" data-preview="nail-providers">BIAB &amp; gel nails</a>
              <ul class="providers" id="nail-providers" hidden>
                <li class="provider"><a href="team/peita/"><span class="provider__portrait"><img src="assets/images/peita.webp" width="412" height="471" alt=""></span>Peita</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/tilly/" data-preview="pedicure-providers">Pedicures</a>
              <ul class="providers" id="pedicure-providers" hidden>
                <li class="provider"><a href="team/tilly/"><span class="provider__portrait"><img src="assets/images/tilly.webp" width="412" height="471" alt=""></span>Tilly</a></li>
              </ul>
            </li>
            <li>
              <button type="button" class="service" aria-expanded="false" aria-controls="lash-providers">Lashes &amp; brows</button>
              <ul class="providers" id="lash-providers" hidden>
                <li class="provider"><a href="team/lucy/"><span class="provider__portrait"><img src="assets/images/lucy.webp" width="412" height="471" alt=""></span>Lucy</a></li>
                <li class="provider"><a href="team/emily/"><span class="provider__portrait"><img src="assets/images/emily.webp" width="412" height="471" alt=""></span>Emily</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/sammie/" data-preview="laser-providers">Laser hair removal</a>
              <ul class="providers" id="laser-providers" hidden>
                <li class="provider"><a href="team/sammie/"><span class="provider__portrait"><img src="assets/images/sammie.webp" width="412" height="471" alt=""></span>Sammie</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/sammie/" data-preview="brow-providers">Permanent powder brows</a>
              <ul class="providers" id="brow-providers" hidden>
                <li class="provider"><a href="team/sammie/"><span class="provider__portrait"><img src="assets/images/sammie.webp" width="412" height="471" alt=""></span>Sammie</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/esme/" data-preview="aesthetics-providers">Aesthetics &amp; skincare</a>
              <ul class="providers" id="aesthetics-providers" hidden>
                <li class="provider"><a href="team/esme/"><span class="provider__portrait"><img src="assets/images/esme.webp" width="412" height="471" alt=""></span>Esme</a></li>
              </ul>
            </li>
            <li>
              <a class="service" href="team/tilly/" data-preview="wellness-providers">Massage, facials &amp; waxing</a>
              <ul class="providers" id="wellness-providers" hidden>
                <li class="provider"><a href="team/tilly/"><span class="provider__portrait"><img src="assets/images/tilly.webp" width="412" height="471" alt=""></span>Tilly</a></li>
              </ul>
            </li>
          </ul>
          <ul class="menu__links">
            <li><a href="./">Home</a></li>
            <li><a href="#team">Our members</a></li>
            <li><a href="house/">The house</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </nav>
      </div>
      <div class="menu__previews"></div>
    </dialog>
  `;
  const dialog = template.content.firstElementChild;
  for (const link of dialog.querySelectorAll('a[href]')) {
    const target = link.getAttribute('href');
    link.href = new URL(target, target === '#contact' ? location.href : base).href;
  }
  for (const image of dialog.querySelectorAll('img[src]')) {
    image.src = new URL(image.getAttribute('src'), base).href;
  }
  header.after(dialog);
  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  const drawer = menu.querySelector('.menu__drawer');
  const previews = menu.querySelector('.menu__previews');
  const services = [...menu.querySelectorAll('.service')];
  const providerGroups = services.map(service => document.getElementById(service.dataset.preview || service.getAttribute('aria-controls')));
  const wideMenu = matchMedia('(min-width: 760px)');
  const rollover = matchMedia('(min-width: 760px) and (any-hover: hover)');

  function positionProviders() {
    providerGroups.forEach((group, index) => {
      if (wideMenu.matches) previews.append(group);
      else services[index].after(group);
    });
  }
  positionProviders();
  wideMenu.addEventListener('change', positionProviders);

  function selectService(selected) {
    services.forEach((service, index) => {
      const active = service === selected;
      if (service.hasAttribute('aria-expanded')) service.setAttribute('aria-expanded', active);
      else service.toggleAttribute('data-preview-active', active);
      providerGroups[index].hidden = !active;
    });
  }

  services.forEach((service, index) => {
    service.addEventListener('pointerenter', event => {
      if (rollover.matches && event.pointerType === 'mouse') selectService(service);
    });
    service.addEventListener('focus', () => {
      if (wideMenu.matches) selectService(service);
    });
    if (!service.hasAttribute('aria-expanded')) return;
    service.addEventListener('click', event => {
      const expanded = service.getAttribute('aria-expanded') === 'true';
      selectService(expanded && !wideMenu.matches ? null : service);
      if (wideMenu.matches && event.detail === 0) providerGroups[index].querySelector('a').focus();
    });
  });

  let opener = burger;
  function openMenu(source = burger) {
    if (menu.open) return;
    opener = source;
    const bounds = burger.getBoundingClientRect();
    const headerRight = header.getBoundingClientRect().right;
    menu.style.setProperty('--burger-right', `${headerRight - bounds.left - bounds.width / 2}px`);
    menu.style.setProperty('--burger-y', `${bounds.top + bounds.height / 2}px`);
    selectService(null);
    document.body.classList.add('menu-open');
    burger.setAttribute('aria-expanded', 'true');
    menu.showModal();
    drawer.scrollTop = 0;
  }
  burger.hidden = false;
  burger.addEventListener('click', () => openMenu());
  document.querySelector('.site-footer a[href$="#services"]')?.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openMenu(event.currentTarget);
  });
  if (document.getElementById('hero') && location.hash === '#services') {
    if (window.sohoPageTransition) window.sohoPageTransition.ready.then(() => openMenu());
    else openMenu();
  }

  async function closeMenu() {
    if (!menu.open || menu.classList.contains('is-closing')) return false;
    menu.classList.add('is-closing');
    await Promise.allSettled(drawer.getAnimations().map(animation => animation.finished));
    menu.close();
    menu.classList.remove('is-closing');
    document.body.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
    opener.focus({ preventScroll:true });
    return true;
  }

  menu.querySelector('.menu__close').addEventListener('click', closeMenu);
  menu.querySelector('.menu__shade').addEventListener('click', closeMenu);
  menu.addEventListener('cancel', event => {
    event.preventDefault();
    closeMenu();
  });
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (!await closeMenu() || link.href === location.href) return;
      if (window.sohoPageTransition) window.sohoPageTransition.navigate(link.href);
      else window.location.assign(link.href);
    });
  });
})();
