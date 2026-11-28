/* KotStart landing
   - Deurmoment: bij scrollen vanaf de hero duikt de camera door de deur van het kot en groeit het eerste
     app-scherm uit de deuropening tot de telefoon van de producttour (desktop, gepind).
     Bestaat assets/door/manifest.json, dan scrubt een canvas door de Blender-frames; anders zoomt de still in.
     Op mobiel: lichtere versie zonder pin. Bij reduced motion: niets, gewoon de secties.
   - Producttour: telefoon blijft staan (CSS sticky), schermen wisselen per stap. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var lenis = null;

  // Deuropening in door-cut.webp (965 x 1400), als fractie van de afbeelding.
  var DOOR = { x: 0.47, y: 0.56 };

  initAnchors();
  // Dock pas tonen als je van de top weg bent; de hero heeft zijn eigen knop.
  (function () {
    function top() { root.classList.toggle('at-top', window.scrollY < 40); }
    top(); window.addEventListener('scroll', top, { passive: true });
  })();
  if (!hasGsap || reduce) return;

  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  var hero = document.querySelector('.hero');
  var stage = document.querySelector('[data-stage]');
  var light = document.querySelector('.door-light');
  var canvas = document.querySelector('.door-seq');
  var doorPhone = document.querySelector('.door-phone');
  var steps = gsap.utils.toArray('.step');
  var line = document.querySelector('.door-line');
  var words = splitWords(line);

  loadManifest().then(function (manifest) {
    var seq = manifest ? createSequence(canvas, manifest) : null;
    var mm = gsap.matchMedia();

    mm.add('(min-width: 900px)', function () {
      buildStage();
      var undoDoor = initDoorDesktop(seq);
      var undoTour = initTour();
      return function () { undoTour(); undoDoor(); };
    });

    mm.add('(max-width: 899px)', function () {
      return initDoorMobile(seq);
    });

    initSheets();
    if (finePointer) initLenis();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  });

  /* ---------- Hulpjes ---------- */
  function circle(r, p) { return 'circle(' + r + 'px at ' + p.x + 'px ' + p.y + 'px)'; }

  // Deurpunt in hero-coördinaten. Layoutmaten (offset*) negeren transforms en scroll, dus stabiel tijdens de pin.
  function doorPoint(seq) {
    if (seq) return seq.focusPoint(hero.clientWidth, hero.clientHeight);
    var stage = document.querySelector('[data-stage]');
    return { x: stage.offsetLeft + DOOR.x * stage.offsetWidth, y: stage.offsetTop + DOOR.y * stage.offsetHeight };
  }

  function coverRadius(p) {
    var w = hero.clientWidth, h = hero.clientHeight;
    return Math.ceil(Math.hypot(Math.max(p.x, w - p.x), Math.max(p.y, h - p.y))) + 2;
  }

  function markDiving(self) { hero.classList.toggle('is-diving', self.progress > 0.002); }

  // De kop gaat opzij zodra de duik begint.
  function heroIntro(tl, mobile) {
    tl.to('.hero-copy', mobile ? { yPercent: -30, opacity: 0, duration: 0.12, ease: 'power2.in' }
                               : { xPercent: -14, opacity: 0, duration: 0.12, ease: 'power2.in' }, 0);
  }

  // Waar de deur in het eerste videoframe staat (canvas in cover), als verplaatsing en schaal van de stage.
  // Zo schuift de grote deur precies op het videobeeld en is de wissel naar de video onzichtbaar.
  function fitToFrame(m) {
    var w = hero.clientWidth, h = hero.clientHeight;
    var s = Math.max(w / m.width, h / m.height), dw = m.width * s, dh = m.height * s;
    var f = m.door || { x: 0.5, y: 0.5 }, b = m.doorBox;
    var dx = Math.min(0, Math.max(w - dw, w / 2 - f.x * dw));
    var dy = Math.min(0, Math.max(h - dh, h / 2 - f.y * dh));
    return { x: dx + b[0] * dw - stage.offsetLeft, y: dy + b[1] * dh - stage.offsetTop, s: b[2] * dw / stage.offsetWidth };
  }

  // Met frames: deur naar het videoframe (0 tot at), dan wissel en scrubben. Geeft het einde van de video terug.
  function diveIntoFrames(tl, seq, at, len) {
    var fit = function () { return fitToFrame(seq.m); };
    tl.fromTo(stage, { x: 0, y: 0, scale: 1 },
      { x: function () { return fit().x; }, y: function () { return fit().y; }, scale: function () { return fit().s; },
        transformOrigin: '0 0', duration: at, ease: 'power2.inOut' }, 0)
      .to(canvas, { opacity: 1, duration: 0.03 }, at - 0.01)
      .to(stage, { opacity: 0, duration: 0.02 }, at + 0.01)
      .to(seq.state, { f: seq.frames - 1, duration: len, onUpdate: seq.render }, at);
    return at + len;
  }

  /* ---------- Desktop: gepinde duik door de deur ---------- */
  function initDoorDesktop(seq) {
    var stagePhone = document.querySelector('.tour-stage .phone');
    var sticky = document.querySelector('.tour-sticky');
    root.classList.add('door-live');

    function stickyTop() { return parseFloat(getComputedStyle(sticky).top) || 0; }
    function point() { return doorPoint(seq); }

    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: function () { return '+=' + Math.round(window.innerHeight * 2.8); },
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: markDiving
      }
    });

    heroIntro(tl);

    var lightAt;
    if (seq) {
      lightAt = diveIntoFrames(tl, seq, 0.14, 0.64) - 0.06;
    } else {
      tl.to(stage, { scale: 15, transformOrigin: DOOR.x * 100 + '% ' + DOOR.y * 100 + '%', duration: 0.62, ease: 'power3.in' }, 0);
      lightAt = 0.42;
    }

    // Licht stroomt uit de deuropening en wordt de achtergrond van de tour.
    // Met frames eindigt de video al in licht: dan een zachte fade naar de paginakleur (een cirkel zou grijs afsteken).
    (seq
      ? tl.fromTo(light, { clipPath: 'none', opacity: 0 }, { opacity: 1, duration: 0.24 }, lightAt)
      : tl.fromTo(light,
        { clipPath: function () { return circle(0, point()); } },
        { clipPath: function () { var p = point(); return circle(coverRadius(p), p); }, duration: 0.24, ease: 'power2.in' },
        lightAt))
      // Daarna niets meer onder het licht: anders bloedt de ingezoomde deur door op de rand van de hero.
      .fromTo(seq ? ['[data-stage]', canvas] : '[data-stage]', { visibility: 'visible' }, { visibility: 'hidden', duration: 0.01, immediateRender: false }, lightAt + 0.24);

    // Het eerste app-scherm groeit uit de deur tot de tourtelefoon (zelfde maat en plek: geen wissel voor het oog).
    var phoneAt = lightAt + 0.06;
    tl.fromTo(doorPhone, { opacity: 0 }, { opacity: 1, duration: 0.05 }, phoneAt)
      .fromTo(doorPhone,
        {
          x: function () { return point().x - doorPhone.offsetWidth / 2; },
          y: function () { return point().y - doorPhone.offsetHeight / 2; },
          scale: 0.1
        },
        {
          x: function () { return stagePhone.getBoundingClientRect().left; },
          y: stickyTop,
          scale: 1,
          duration: 1 - phoneAt,
          ease: 'power2.out'
        },
        phoneAt);

    revealLine(tl, lightAt + 0.08, 0.34);

    // Overdracht: zodra de echte tourtelefoon vastzit op dezelfde plek, verdwijnt de kopie.
    var handoff = ScrollTrigger.create({
      trigger: '.tour-grid',
      start: function () { return 'top ' + stickyTop() + 'px'; },
      invalidateOnRefresh: true,
      // Alleen terug naar de kopie als je weer boven de tour scrolt; 'max' als einde zou onderaan opnieuw wisselen.
      onEnter: function () { root.classList.add('phone-handed'); },
      onLeaveBack: function () { root.classList.remove('phone-handed'); }
    });

    return function () {
      handoff.kill();
      root.classList.remove('door-live', 'phone-handed');
      gsap.set([stage, light, canvas, doorPhone, '.hero-copy', line].concat(words), { clearProps: 'all' });
    };
  }

  /* ---------- Mobiel: dezelfde duik met een korte pin ---------- */
  function initDoorMobile(seq) {
    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        // Same length and pace as desktop, so the walk through the door feels the same on every screen.
        end: function () { return '+=' + Math.round(window.innerHeight * 2.8); },
        pin: true,
        anticipatePin: 1,
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: markDiving
      }
    });
    heroIntro(tl, true);
    if (seq) {
      var end = diveIntoFrames(tl, seq, 0.14, 0.64);
      tl.fromTo(light, { clipPath: 'none', opacity: 0 }, { opacity: 1, duration: 0.24 }, end - 0.06);
      revealLine(tl, end + 0.02, 0.34);
    } else {
      tl.to(stage, { scale: 14, transformOrigin: DOOR.x * 100 + '% ' + DOOR.y * 100 + '%', duration: 0.7, ease: 'power3.in' }, 0)
        .fromTo(light,
          { clipPath: function () { return circle(0, doorPoint(null)); } },
          { clipPath: function () { var p = doorPoint(null); return circle(coverRadius(p), p); }, duration: 0.56, ease: 'power2.in' },
          0.42)
        .fromTo('[data-stage]', { visibility: 'visible' }, { visibility: 'hidden', duration: 0.01, immediateRender: false }, 0.98);
    }
    root.classList.add('door-mobile');
    return function () {
      root.classList.remove('door-mobile');
      gsap.set([stage, light, canvas, '.hero-copy', line].concat(words), { clearProps: 'all' });
    };
  }

  /* ---------- De zin na de duik ---------- */
  // Woorden als spans; de drie taken (in <b>) krijgen de inktkleur, de rest blijft gedempt.
  function splitWords(el) {
    // Elk woord neemt zijn eigen spatie mee, zodat er nergens losse witruimte tussen spans hoeft te staan.
    var out = [];
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      var key = node.nodeType === 1;
      var text = node.textContent;
      if (/^\s/.test(text) && out.length) out[out.length - 1].textContent += ' ';
      var frag = document.createDocumentFragment();
      (text.match(/\S+\s*/g) || []).forEach(function (t) {
        var w = document.createElement('span');
        w.className = 'w' + (key ? ' is-key' : '');
        w.textContent = t.replace(/\s+$/, ' ');
        frag.appendChild(w);
        out.push(w);
      });
      el.replaceChild(frag, node);
    });
    return out;
  }

  // Zin verschijnt woord voor woord, daarna kleuren de drie taken op tot inkt.
  function revealLine(tl, at, len) {
    var keys = words.filter(function (w) { return w.classList.contains('is-key'); });
    tl.fromTo(line, { opacity: 0 }, { opacity: 1, duration: 0.02 }, at)
      .fromTo(words, { opacity: 0 }, { opacity: 1, duration: len * 0.3, stagger: len * 0.4 / words.length, ease: 'power2.out' }, at)
      .fromTo(keys, { color: 'rgba(22, 35, 58, 0.28)' }, { color: '#16233a', duration: len * 0.2, stagger: len * 0.08 }, at + len * 0.55);
  }

  /* ---------- Panelen: donkere en witte secties schuiven als een vel over de vorige ---------- */
  function initSheets() {
    gsap.utils.toArray('.sheet').forEach(function (el) {
      gsap.fromTo(el, { scale: 0.94 }, {
        scale: 1, ease: 'none', transformOrigin: '50% 0',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 35%', scrub: true }
      });
    });
  }

  /* ---------- Blender-frames (optioneel) ---------- */
  function loadManifest() {
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 2500); });
    var request = fetch('assets/door/manifest.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { return m && m.frames > 1 ? m : null; })
      .catch(function () { return null; });
    return Promise.race([request, timeout]);
  }

  function createSequence(cvs, m) {
    var n = m.frames;
    var pad = m.pad || 3;
    var pattern = m.pattern || 'f_{i}.webp';
    var focus = m.door || { x: 0.5, y: 0.5 };     // waar de deur in de frames staat; standaard het midden
    var ctx = cvs.getContext('2d');
    var imgs = new Array(n);
    var state = { f: 0 };
    var drawn = -1;
    var box = { dx: 0, dy: 0, dw: 0, dh: 0 };

    function url(i) {
      var s = String(i + 1);
      while (s.length < pad) s = '0' + s;
      return 'assets/door/' + pattern.replace('{i}', s);
    }
    function load(i) {
      if (imgs[i]) return imgs[i].ready;
      var img = new Image();
      img.decoding = 'async';
      img.ready = new Promise(function (resolve) {
        img.onload = function () { img.ok = true; if (Math.round(state.f) === i || drawn < 0) render(); resolve(); };
        img.onerror = resolve;
      });
      img.src = url(i);
      imgs[i] = img;
      return img.ready;
    }
    function nearest(i) {
      for (var d = 0; d < n; d++) {
        if (imgs[i - d] && imgs[i - d].ok) return imgs[i - d];
        if (imgs[i + d] && imgs[i + d].ok) return imgs[i + d];
      }
      return null;
    }
    // Cover-logica, gecentreerd op de deur zodat die op smalle schermen in beeld blijft.
    function layout(img) {
      var cw = cvs.width, ch = cvs.height, iw = img.naturalWidth, ih = img.naturalHeight;
      var s = Math.max(cw / iw, ch / ih);
      box.dw = iw * s; box.dh = ih * s;
      box.dx = Math.min(0, Math.max(cw - box.dw, cw / 2 - focus.x * box.dw));
      box.dy = Math.min(0, Math.max(ch - box.dh, ch / 2 - focus.y * box.dh));
    }
    function render() {
      var i = Math.max(0, Math.min(n - 1, Math.round(state.f)));
      var img = nearest(i);
      if (!img) return;
      layout(img);
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.drawImage(img, box.dx, box.dy, box.dw, box.dh);
      drawn = i;
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.width = Math.round(cvs.clientWidth * dpr);
      cvs.height = Math.round(cvs.clientHeight * dpr);
      render();
    }
    function preload() {
      // Eerst elke 4e frame (grove scrub werkt meteen), daarna de rest.
      var first = [], rest = [];
      for (var i = 0; i < n; i++) (i % 4 === 0 || i === n - 1 ? first : rest).push(i);
      Promise.all(first.map(load)).then(function () {
        var k = 0;
        (function next() {
          if (k >= rest.length) return;
          var batch = rest.slice(k, k + 6);
          k += 6;
          Promise.all(batch.map(load)).then(next);
        })();
      });
    }

    load(0);
    ScrollTrigger.addEventListener('refresh', size);
    size();
    // Na de hero: pas laden als de pagina klaar is.
    if (document.readyState === 'complete') setTimeout(preload, 200);
    else window.addEventListener('load', function () { setTimeout(preload, 200); }, { once: true });

    return {
      m: m,
      frames: n,
      state: state,
      render: render,
      // Deurpunt in hero-pixels (cover-uitsnede van het laatste frame); de deur zit in het midden van de vlucht.
      focusPoint: function (w, h) {
        var dpr = cvs.width / Math.max(1, cvs.clientWidth);
        if (!box.dw) return { x: w / 2, y: h / 2 };
        return { x: (box.dx + focus.x * box.dw) / dpr, y: (box.dy + focus.y * box.dh) / dpr };
      }
    };
  }

  /* ---------- Producttour ---------- */
  // De schermen staan één keer in de HTML (bij elke stap); de vaste telefoon en de deurtelefoon krijgen een kopie.
  function buildStage() {
    var screen = document.querySelector('[data-stage-screen]');
    if (screen.childElementCount) return;
    steps.forEach(function (step, i) {
      var layer = document.createElement('div');
      layer.className = 'layer' + (i === 0 ? ' is-active' : '');
      layer.appendChild(step.querySelector('.app').cloneNode(true));
      screen.appendChild(layer);
    });
    doorPhone.querySelector('.screen').appendChild(steps[0].querySelector('.app').cloneNode(true));
  }

  function initTour() {
    var tour = document.querySelector('.tour');
    var layers = gsap.utils.toArray('.tour-stage .layer');
    var bars = gsap.utils.toArray('.tp-bar i');
    var nameEl = document.querySelector('[data-tp-name]');
    var current = -1;

    function setActive(index) {
      if (index === current) return;
      current = index;
      layers.forEach(function (layer, i) {
        layer.classList.toggle('is-active', i === index);
        layer.classList.toggle('is-past', i < index);
      });
      steps.forEach(function (step, i) { step.classList.toggle('is-current', i === index); });
      bars.forEach(function (bar, i) { bar.classList.toggle('is-on', i <= index); });
      nameEl.textContent = steps[index].querySelector('h3').textContent;
    }

    tour.classList.add('is-live');
    setActive(0);
    var triggers = steps.map(function (step, i) {
      return ScrollTrigger.create({
        trigger: step,
        start: 'top center',
        end: 'bottom center',
        onToggle: function (self) { if (self.isActive) setActive(i); }
      });
    });
    ScrollTrigger.refresh();

    return function () {
      triggers.forEach(function (t) { t.kill(); });
      tour.classList.remove('is-live');
    };
  }

  /* ---------- Lenis: zachte scroll met fijne aanwijzer ---------- */
  function initLenis() {
    var s = document.createElement('script');
    s.src = 'assets/vendor/lenis.min.js'; // lenis 1.1.13, self-hosted: no visitor IP to unpkg (AVG)
    s.async = true;
    s.onload = function () {
      if (!window.Lenis) return;
      lenis = new window.Lenis({ lerp: 0.12, wheelMultiplier: 1 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    };
    document.head.appendChild(s);
  }

  /* ---------- Ankers: zachte scroll, daarna focus op het doel ---------- */
  function initAnchors() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest && e.target.closest('a[href^="#"]');
      if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var id = link.getAttribute('href').slice(1);
      var target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();

      var y = id === 'top' ? 0 : target.getBoundingClientRect().top + window.scrollY;
      // The door sequence is several screens long: pace it at ~0.7 s per screen so you walk through, not get shoved.
      var dur = Math.min(6, Math.max(1.2, Math.abs(y - window.scrollY) / window.innerHeight * 0.7));
      var easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
      if (reduce) window.scrollTo(0, y);
      else if (lenis) lenis.scrollTo(y, { duration: dur, easing: easeInOut });
      else if (window.gsap) {
        var s = { y: window.scrollY };
        window.gsap.to(s, { y: y, duration: dur, ease: 'power2.inOut', onUpdate: function () { window.scrollTo(0, s.y); } });
      } else window.scrollTo({ top: y, behavior: 'smooth' });

      if (history.pushState) history.pushState(null, '', '#' + id);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  }
})();
