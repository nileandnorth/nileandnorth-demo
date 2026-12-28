/* If anything below throws, the page still shows its content and the hero still
   breathes, and the failure is visible rather than silent. */
(function () {
  var shown = false;
  function fail(ev) {
    var msg = (ev && ev.message) || (ev && ev.reason && (ev.reason.message || ev.reason.name)) || 'unknown error';
    var d = document.documentElement;
    if (d.className.indexOf('js-error') === -1) d.className += ' js-error';
    var m = document.querySelector('[data-parallax="hero"]');
    if (m && m.className.indexOf('is-fallback') === -1) m.className += ' is-fallback';
    if (shown) return;
    shown = true;
    try {
      var b = document.createElement('div');
      b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#3a0d0d;' +
        'color:#ffdada;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;padding:8px 10px;' +
        'white-space:pre-wrap;word-break:break-word';
      b.textContent = 'HERO SCRIPT ERROR — ' + msg;
      (document.body || d).appendChild(b);
      d.setAttribute('data-hero-error', String(msg).slice(0, 200));
    } catch (e) {}
  }
  window.addEventListener('error', fail);
  window.addEventListener('unhandledrejection', fail);
})();

/* ==========================================================================
   HVELDA — interaction
   Vanilla. One scroll loop. No observers, no libraries. No dependencies.
   ========================================================================== */

(function () {
  'use strict';

  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceQuery.matches;
  var docEl = document.documentElement;
  var heroDefs = document.querySelector('.hero__defs');
  var defsRunning = true;

  /* ---------------------------------------------------------------- reveal */

  var revealables = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  if (reduce) revealables.forEach(function (el) { el.classList.add('is-in'); });

  if (reduce) {
    if (heroDefs && heroDefs.pauseAnimations) { try { heroDefs.pauseAnimations(); } catch (e) {} }
    defsRunning = false;
  }

  /* -------------------------------------------------------- word statement */

  var statement = document.querySelector('[data-words]');

  if (statement) {
    var para = statement.querySelector('p');
    var words = para.textContent.trim().split(/\s+/);
    para.textContent = '';

    words.forEach(function (word, i) {
      var span = document.createElement('span');
      span.className = 'w';
      span.textContent = word;
      para.appendChild(span);
      if (i < words.length - 1) para.appendChild(document.createTextNode(' '));
    });
  }

  var wordEls = statement ? Array.prototype.slice.call(statement.querySelectorAll('.w')) : [];

  /* ------------------------------------------------------- hero depth layers */

  var heroEl = document.querySelector('[data-parallax="hero"]');
  var heroImg = heroEl ? heroEl.querySelector('img') : null;
  var layerNear = document.querySelector('[data-layer="near"] .hero__layer-inner');
  var layerNearBox = document.querySelector('[data-layer="near"]');
  var wide = window.matchMedia('(min-width: 720px)');

  /* Each band is the same photograph, cut by a soft mask and moved at its own rate,
     so the water slides past the bottle instead of the whole frame moving. */
  function paintLayers() {
    if (!heroImg || !layerNear) return;
    var src = heroImg.currentSrc || heroImg.src;
    if (!src) return;
    var css = 'url("' + src + '")';
    if (layerNear.style.backgroundImage !== css) layerNear.style.backgroundImage = css;
  }

  if (heroImg) {
    if (heroImg.complete) paintLayers();
    else heroImg.addEventListener('load', paintLayers);
    window.addEventListener('resize', paintLayers);
  }

  /* ------------------------------------------------------------ scroll loop */

  var bar = document.getElementById('bar');
  var heroTitle = document.querySelector('[data-hero-title]');
  var originImg = document.querySelector('[data-parallax="origin"]');
  var bandImg = document.querySelector('[data-parallax="band"]');
  var pin = document.querySelector('[data-pin]');
  var pinMedia = document.querySelector('[data-pin-media]');
  var pinText = Array.prototype.slice.call(document.querySelectorAll('[data-pin-text]'));

  var ticking = false;

  function clamp(n, min, max) { return n < min ? min : (n > max ? max : n); }

  function viewportProgress(el) {
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight;
    var total = rect.height + vh;
    return clamp((vh - rect.top) / total, 0, 1);
  }

  function update() {
    ticking = false;

    var y = window.pageYOffset || docEl.scrollTop;
    var vh = window.innerHeight;

    if (!reduce) {
      for (var r = 0; r < revealables.length; r++) {
        var rel = revealables[r];
        if (rel.classList.contains('is-in')) continue;
        var rrect = rel.getBoundingClientRect();
        if (rrect.top < vh * 0.88 && rrect.bottom > 0) rel.classList.add('is-in');
      }
    }

    if (bar) {
      var max = (docEl.scrollHeight - vh) || 1;
      bar.style.transform = 'scaleX(' + clamp(y / max, 0, 1) + ')';
    }

    if (!reduce) {
      var heroP = clamp(y / vh, 0, 1);

      /* Phones get no transform on the hero layer at all: the clip carries the motion,
         and a transformed ancestor is exactly what breaks video compositing there. */
      if (heroEl && wide.matches) {
        heroEl.style.transform = 'translate3d(0,' + (heroP * 70) + 'px,0) scale(' + (1 + heroP * 0.05) + ')';
      }

      /* The water moves by displacement, not by a rigid slide: the SVG filter in the
         page defs bends the photograph inside the water mask, so there is no cut
         edge to hide and no scroll-driven transform to drive here. */

      /* Stop the water filter's clock once the hero is off screen: an animated
         SVG filter is the most expensive thing on the page and there is nothing
         to see once it has scrolled away. */
      if (heroDefs && y < vh * 1.25) {
        if (!defsRunning) { try { heroDefs.unpauseAnimations(); } catch (e) {} defsRunning = true; }
      } else if (heroDefs && defsRunning) {
        try { heroDefs.pauseAnimations(); } catch (e) {} defsRunning = false;
      }

      if (heroTitle) {
        heroTitle.style.transform = 'translate3d(0,' + (heroP * -26) + 'px,0)';
        heroTitle.style.opacity = String(clamp(1 - heroP * 1.15, 0, 1));
      }

      if (originImg) {
        var op = viewportProgress(originImg.parentNode);
        originImg.style.transform = 'scale(' + (1.18 - op * 0.16) + ') translate3d(0,' + ((0.5 - op) * 22) + 'px,0)';
      }

      if (bandImg) {
        var bp = viewportProgress(bandImg.parentNode);
        bandImg.style.transform = 'scale(1.14) translate3d(0,' + ((0.5 - bp) * 34) + 'px,0)';
      }

      if (wordEls.length) {
        var wp = viewportProgress(statement);
        var lit = Math.round(clamp((wp - 0.18) / 0.52, 0, 1) * wordEls.length);
        for (var i = 0; i < wordEls.length; i++) {
          wordEls[i].classList.toggle('on', i < lit);
        }
      }

      if (pin && pinMedia) {
        var rect = pin.getBoundingClientRect();
        var span = rect.height - vh;
        var pp = clamp(-rect.top / (span || 1), 0, 1);

        pinMedia.style.transform = 'scale(' + (1.16 - pp * 0.16) + ') translate3d(0,' + (pp * -14) + 'px,0)';
        pinMedia.style.opacity = String(0.72 + pp * 0.28);

        pinText.forEach(function (el, idx) {
          var local = clamp((pp - 0.06 - idx * 0.05) / 0.3, 0, 1);
          el.style.opacity = String(local);
          el.style.transform = 'translate3d(0,' + ((1 - local) * 18) + 'px,0)';
        });
      }
    }
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('load', update);
  update();

  /* -------------------------------------------------- anchor scroll offset */

  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var id = link.getAttribute('href');
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', id);
    });
  });
})();
