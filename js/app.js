/* If anything below throws, the page still shows its content and the hero still
   breathes, and the failure is visible rather than silent. */
(function () {
  var shown = false;
  /* The banner is a debugging aid, not part of the page: it is only drawn when the
     page is opened with ?debug=1. data-hero-error is still set, so a silent failure
     can be found from a console or a test without ever painting over the hero. */
  var debug = /[?&]debug=1(&|$)/.test(window.location.search);
  function fail(ev) {
    var msg = (ev && ev.message) || (ev && ev.reason && (ev.reason.message || ev.reason.name)) || 'unknown error';
    var d = document.documentElement;
    if (d.className.indexOf('js-error') === -1) d.className += ' js-error';
    var m = document.querySelector('[data-parallax="hero"]');
    if (m && m.className.indexOf('is-fallback') === -1) m.className += ' is-fallback';
    try { d.setAttribute('data-hero-error', String(msg).slice(0, 200)); } catch (e) {}
    if (!debug || shown) return;
    shown = true;
    try {
      var b = document.createElement('div');
      b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#3a0d0d;' +
        'color:#ffdada;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;padding:8px 10px;' +
        'white-space:pre-wrap;word-break:break-word';
      b.textContent = 'HERO SCRIPT ERROR — ' + msg;
      (document.body || d).appendChild(b);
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
  var rippleNoise = [document.getElementById('waterNoiseM'), document.getElementById('waterNoiseW')].filter(Boolean);
  var rippleBase = [[0.0075, 0.013, 0.0115, 0.0185], [0.0042, 0.0085, 0.0068, 0.0125]];

  /* Strength ladder for the blind test: ?strength=1.6 scales the displacement only.
     No parameter means 1.0, which is what the live hero serves. */
  var strengthMatch = /[?&]strength=([0-9]*\.?[0-9]+)/.exec(window.location.search);
  var strength = strengthMatch ? Math.min(3, Math.max(0.4, parseFloat(strengthMatch[1]) || 1)) : 1;
  var rippleMaps = [document.querySelector('#waterRippleM feDisplacementMap'),
                    document.querySelector('#waterRippleW feDisplacementMap')];
  var rippleScales = [24, 26];

  /* ?strength=swell is the other axis: a moderate displacement over much longer
     waves, so whole areas of the surface move together instead of the fine texture
     shivering. */
  if (/[?&]strength=swell/.test(window.location.search)) {
    rippleScales = [30, 33];
    rippleBase = [[0.0032, 0.0056, 0.0050, 0.0082], [0.0018, 0.0036, 0.0030, 0.0058]];
    stepRipple();
  }
  for (var rm = 0; rm < rippleMaps.length; rm++) {
    if (rippleMaps[rm]) rippleMaps[rm].setAttribute('scale', String(Math.round(rippleScales[rm] * strength)));
  }
  var defsRunning = false;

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
  var vids = Array.prototype.slice.call(document.querySelectorAll('.hero__vid'));
  var layerNearBox = document.querySelector('[data-layer="near"]');
  var wide = window.matchMedia('(min-width: 720px)');

  /* Each band is the same photograph, cut by a soft mask and moved at its own rate,
     so the water slides past the bottle instead of the whole frame moving. */
  function paintLayers() {
    if (!heroImg) return;
    var src = heroImg.currentSrc || heroImg.src;
    if (!src) return;
    var css = 'url("' + String(src).replace(/["\\\n\r]/g, encodeURIComponent) + '")';
  }

  /* Two video elements, one crossfade: when the playing one is 1.2s from its end
     the other starts from zero and fades in over it, so the clip never restarts in
     view. Nothing is gated on connection type: if the bytes never arrive the
     photograph underneath is already the hero. */
  if (vids.length === 2 && !reduce) {
    var vidA = vids[0], vidB = vids[1], front = vidA, back = vidB;
    vidA.classList.add('is-on');
    var startVideo = function (v) {
      try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    };
    vidA.addEventListener('loadeddata', function () { startVideo(vidA); });
    vidA.load(); vidB.load();
    window.setInterval(function () {
      if (document.hidden || !front.duration) return;
      if (front.currentTime > front.duration - 1.35) {
        back.currentTime = 0;
        startVideo(back);
        back.classList.add('is-on');
        var outgoing = front;
        window.setTimeout(function () { outgoing.classList.remove('is-on'); outgoing.pause(); }, 1300);
        front = back; back = (front === vidA) ? vidB : vidA;
      }
    }, 250);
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

  /* Layout is measured once and on resize, never inside the scroll loop: reading
     getBoundingClientRect per frame forced a synchronous layout on every tick. */
  function docTop(el) {
    var t = 0;
    while (el) { t += el.offsetTop; el = el.offsetParent; }
    return t;
  }

  var originBox = null;
  var bandBox = null;
  var statementBox = null;
  var pinBox = null;

  function measureBoxes() {
    var o = originImg ? originImg.parentNode : null;
    var b = bandImg ? bandImg.parentNode : null;
    originBox = o ? { top: docTop(o), height: o.offsetHeight } : null;
    bandBox = b ? { top: docTop(b), height: b.offsetHeight } : null;
    statementBox = statement ? { top: docTop(statement), height: statement.offsetHeight } : null;
    pinBox = pin ? { top: docTop(pin), height: pin.offsetHeight } : null;
  }

  function progressIn(box, y, vh) {
    if (!box) return 0.5;
    var total = box.height + vh;
    if (total <= 0) return 0.5;
    return clamp((vh - (box.top - y)) / total, 0, 1);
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

      /* The ripple is driven in steps, not by a SMIL animation on the filter: an
     animated feTurbulence re-rasterises the whole filtered area every frame, which
     measured at 23-25fps against a 60fps floor on a 4x-throttled phone. Updating the
     noise about seven times a second costs a fraction of that and reads the same,
     because the motion is meant to be slow. */
  /* Stop the water filter's clock once the hero is off screen: an animated
         SVG filter is the most expensive thing on the page and there is nothing
         to see once it has scrolled away. */
      if (y < vh * 1.25) {
        if (!defsRunning) {
          defsRunning = true;
          if (!rippleTimer && !reduce) rippleTimer = window.setInterval(stepRipple, 140);
        }
      } else if (defsRunning) {
        defsRunning = false;
        if (rippleTimer) { window.clearInterval(rippleTimer); rippleTimer = null; }
      }

      if (heroTitle) {
        heroTitle.style.transform = 'translate3d(0,' + (heroP * -26) + 'px,0)';
        heroTitle.style.opacity = String(clamp(1 - heroP * 1.15, 0, 1));
      }

      if (originImg) {
        var op = progressIn(originBox, y, vh);
        originImg.style.transform = 'scale(' + (1.18 - op * 0.16) + ') translate3d(0,' + ((0.5 - op) * 22) + 'px,0)';
      }

      if (bandImg) {
        var bp = progressIn(bandBox, y, vh);
        bandImg.style.transform = 'scale(1.14) translate3d(0,' + ((0.5 - bp) * 34) + 'px,0)';
      }

      if (wordEls.length) {
        var wp = progressIn(statementBox, y, vh);
        var lit = Math.round(clamp((wp - 0.18) / 0.52, 0, 1) * wordEls.length);
        for (var i = 0; i < wordEls.length; i++) {
          wordEls[i].classList.toggle('on', i < lit);
        }
      }

      if (pin && pinMedia && pinBox) {
        var span = pinBox.height - vh;
        var pp = clamp((y - pinBox.top) / (span || 1), 0, 1);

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

  var rippleTimer = null;
  var rippleT0 = 0;

  function stepRipple() {
    if (!rippleNoise.length) return;
    var now = Date.now();
    if (!rippleT0) rippleT0 = now;
    var phase = ((now - rippleT0) % 21000) / 21000;
    var k = (1 - Math.cos(phase * 2 * Math.PI)) / 2;   /* 0 -> 1 -> 0, no turnaround */
    for (var i = 0; i < rippleNoise.length; i++) {
      var f = rippleBase[i];
      rippleNoise[i].setAttribute('baseFrequency',
        (f[0] + (f[2] - f[0]) * k).toFixed(5) + ' ' + (f[1] + (f[3] - f[1]) * k).toFixed(5));
    }
  }

  function remeasure() { measureBoxes(); onScroll(); }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  measureBoxes();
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
