/* Clean n Easy — motion v2, per live reference probe 2026-12-01.
   Vendored Lenis + GSAP/ScrollTrigger, own code.
    Reference motion: blur-to-sharp line reveals, pinned horizontal scroll,
   word-by-word grey-to-white statement, thin bottom progress line.
   No mouse trail, no custom cursor (none observed on the reference).
   Failsafe: if a lib fails, content shows unanimated after 1.5s. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  function showAll() { root.classList.remove('js'); }
  setTimeout(function () { if (!window.gsap) showAll(); }, 1500);

  /* Cookie gate — The reference shows it on first load */
  var gate = document.getElementById('cookieGate');
  var seen = null;
  try { seen = localStorage.getItem('cne-cookies'); } catch (e) { seen = null; }
  if (seen) gate.classList.add('done');
  function closeGate(choice) {
    try { localStorage.setItem('cne-cookies', choice); } catch (e) { /* private mode */ }
    gate.classList.add('done');
  }
  gate.querySelectorAll('[data-cookie]').forEach(function (b) {
    b.addEventListener('click', function () { closeGate(b.textContent.trim()); });
  });
  var cookieBtn = document.getElementById('cookieSettings');
  if (cookieBtn) cookieBtn.addEventListener('click', function () {
    try { localStorage.removeItem('cne-cookies'); } catch (e) { /* noop */ }
    closeMenu(); gate.classList.remove('done');
  });

  if (!window.gsap || !window.Lenis) { showAll(); return; }
  gsap.registerPlugin(ScrollTrigger);

  var lenis = new Lenis({ duration: 1.15, easing: function (t) { return 1 - Math.pow(1 - t, 4); } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);

  var BEZZY = 'cubic-bezier(0.8,0,0,1)';
  var desktop = window.matchMedia('(min-width: 901px)').matches;

  /* Hero + manifesto: blur-to-sharp line rise (the reference load reveal) */
  gsap.fromTo('.hero-title .line-inner',
    { yPercent: 110, filter: 'blur(10px)', opacity: 0 },
    { yPercent: 0, filter: 'blur(0px)', opacity: 1, duration: 1.1, ease: BEZZY, stagger: 0.14, delay: 0.2 });
  gsap.fromTo('.hero-sub', { opacity: 0, filter: 'blur(8px)' },
    { opacity: 1, filter: 'blur(0px)', duration: 1, ease: BEZZY, delay: 0.7 });
  gsap.fromTo('.manifesto-title .line-inner',
    { yPercent: 110, filter: 'blur(10px)', opacity: 0 },
    { yPercent: 0, filter: 'blur(0px)', opacity: 1, duration: 1, ease: BEZZY, stagger: 0.12,
      scrollTrigger: { trigger: '.manifesto', start: 'top 80%' } });

  /* Generic reveals — each section keeps its own arrival */
  gsap.utils.toArray('.reveal').forEach(function (el) {
    gsap.to(el, { opacity: 1, y: 0, duration: 0.9, ease: BEZZY,
      scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  gsap.utils.toArray('.reveal-img').forEach(function (el) {
    gsap.to(el, { opacity: 1, y: 0, scale: 1, duration: 1, ease: BEZZY,
      scrollTrigger: { trigger: el, start: 'top 88%' } });
  });

  /* Image drift inside figures */
  [['.approach-figure img', 6], ['.services-figure img', 6]].forEach(function (cfg) {
    var img = document.querySelector(cfg[0]);
    if (img) gsap.fromTo(img, { yPercent: -3 }, { yPercent: cfg[1], ease: 'none',
      scrollTrigger: { trigger: img.closest('figure'), start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* Services statement: word-by-word grey-to-white scrub; "considered." stays red */
  var stmt = document.getElementById('servicesStatement');
  if (stmt) {
    var nodes = Array.prototype.slice.call(stmt.childNodes);
    stmt.innerHTML = '';
    nodes.forEach(function (node) {
      if (node.nodeType === 3) {
        node.textContent.split(/\s+/).filter(Boolean).forEach(function (w) {
          var s = document.createElement('span');
          s.className = 'w'; s.textContent = w;
          stmt.appendChild(s); stmt.appendChild(document.createTextNode(' '));
        });
      } else if (node.nodeType === 1) { stmt.appendChild(node); stmt.appendChild(document.createTextNode(' ')); }
    });
    gsap.to('#servicesStatement .w', { color: '#F2F1ED', stagger: 0.08, ease: 'none',
      scrollTrigger: { trigger: stmt, start: 'top 82%', end: 'bottom 45%', scrub: true } });
  }

  /* Pinned horizontal scroll — Approach (3) and Services (5). Desktop only; stacked on mobile. */
  function pinHorizontal(wrapId, counterId, count) {
    var wrap = document.getElementById(wrapId);
    if (!wrap || !desktop) return;
    var track = wrap.querySelector('.hscroll');
    var counter = document.getElementById(counterId);
    var amount = function () { return track.scrollWidth - window.innerWidth; };
    /* Counter reads the track's real x every frame, so it matches the panel
       actually on screen — even mid-snap — instead of the smoothed progress */
    var lastIdx = 0;
    function syncCounter() {
      if (!counter) return;
      var p = Math.min(1, Math.max(0, -gsap.getProperty(track, 'x') / amount()));
      var i = Math.min(count, Math.max(1, Math.round(p * (count - 1)) + 1));
      if (i !== lastIdx) { lastIdx = i; counter.textContent = ('0' + i).slice(-2); }
    }
    gsap.ticker.add(syncCounter);
    gsap.to(track, {
      x: function () { return -amount(); }, ease: 'none',
      scrollTrigger: {
        trigger: wrap, start: 'top top', end: function () { return '+=' + amount(); },
        pin: true, scrub: 0.5, invalidateOnRefresh: true, anticipatePin: 1,
        snap: { snapTo: 1 / (count - 1), duration: 0.5, ease: 'power2.inOut' }
      }
    });
    gsap.utils.toArray(track.querySelectorAll('.hpanel figure img')).forEach(function (img) {
      gsap.fromTo(img, { yPercent: -2, scale: 1.06 }, { yPercent: 2, scale: 1.06, ease: 'none',
        scrollTrigger: { trigger: img.closest('.hpanel'), start: 'left right', end: 'right left', scrub: true, horizontal: true } });
    });
  }
  pinHorizontal('approachScroll', 'approachCounter', 3);
  pinHorizontal('servicesScroll', 'servicesCounter', 5);

  /* Bottom scroll-progress line */
  var fill = document.getElementById('progressFill');
  ScrollTrigger.create({
    trigger: document.body, start: 'top top', end: 'bottom bottom',
    onUpdate: function (self) { fill.style.width = (self.progress * 100) + '%'; }
  });

  /* Menu overlay */
  var menu = document.getElementById('menu');
  var openBtn = document.getElementById('navOpen');
  var closeBtn = document.getElementById('navClose');
  function openMenu() {
    menu.classList.add('open'); menu.setAttribute('aria-hidden', 'false');
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open'); lenis.stop();
  }
  function closeMenu() {
    menu.classList.remove('open'); menu.setAttribute('aria-hidden', 'true');
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open'); lenis.start();
  }
  openBtn.addEventListener('click', openMenu);
  closeBtn.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  menu.querySelectorAll('[data-menu-link]').forEach(function (a) {
    a.addEventListener('click', closeMenu);
  });

  /* Anchor links through Lenis */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      if (id === '#top') { lenis.scrollTo(0, { offset: 0 }); return; }
      lenis.scrollTo(t, { offset: -20 });
    });
  });
})();
