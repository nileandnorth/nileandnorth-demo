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

  /* ---------------------------------------------------------------- reveal */

  var revealables = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  if (reduce) revealables.forEach(function (el) { el.classList.add('is-in'); });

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

  /* ------------------------------------------------------------ hero water */

  var heroVideo = document.getElementById('hero-video');
  var heroEl = document.querySelector('[data-parallax="hero"]');
  var heroImg = heroEl ? heroEl.querySelector('img') : null;
  var heroVideoReady = false;
  var heroVideoWanted = false;
  var heroFailed = false;
  var heroPlayPending = false;
  var heroSources = [];
  var heroIndex = -1;
  var heroBucket = null;
  var heroFallbackTimer = null;
  var retryArmed = false;
  var wide = window.matchMedia('(min-width: 720px)');

  /* No connection gate: the clips total under 400 KB on phones, less than most hero
     photographs. Only a reduced-motion preference keeps the still. */

  /* H.264 first: iOS Safari is unreliable with VP9. Webm stays as the second source
     and is used if the mp4 itself fails to load or decode. */
  var CLIPS = {
    wide: [
      { src: 'vid/hero-water.mp4?v=3', type: 'video/mp4' },
      { src: 'vid/hero-water.webm?v=3', type: 'video/webm' }
    ],
    narrow: [
      { src: 'vid/hero-water-m.mp4?v=3', type: 'video/mp4' },
      { src: 'vid/hero-water-m.webm?v=3', type: 'video/webm' }
    ]
  };

  /* The wide clip was generated from the middle 74% of the wide photograph, so it is
     mapped onto exactly that part of it. The narrow clip was generated from the whole
     portrait photograph, so it covers the frame exactly as the image does. */
  var VID_X0 = 0.13;
  var VID_X1 = 0.87;

  function sizeHeroVideo() {
    if (!heroVideo || !heroImg || !heroEl) return;
    if (!wide.matches) {
      heroVideo.style.left = '';
      heroVideo.style.top = '';
      heroVideo.style.width = '';
      heroVideo.style.height = '';
      return;
    }
    var iw = heroImg.naturalWidth || 1916;
    var ih = heroImg.naturalHeight || 821;
    var cw = heroEl.clientWidth;
    var ch = heroEl.clientHeight;
    if (!cw || !ch) return;
    var s = Math.max(cw / iw, ch / ih);
    var dw = iw * s;
    var dh = ih * s;
    var ox = (cw - dw) * 0.5;
    var oy = (ch - dh) * 0.55;
    heroVideo.style.left = (ox + dw * VID_X0) + 'px';
    heroVideo.style.top = oy + 'px';
    heroVideo.style.width = (dw * (VID_X1 - VID_X0)) + 'px';
    heroVideo.style.height = dh + 'px';
  }

  /* The photograph is the poster. It is already painted underneath at the right
     breakpoint, so a refused autoplay only ever falls back to the still that is there. */
  function revealStill() {
    if (heroEl) heroEl.classList.add('is-fallback');
  }

  function clearFallback() {
    if (heroEl) heroEl.classList.remove('is-fallback');
  }

  function armFallbackTimer() {
    clearFallbackTimer();
    heroFallbackTimer = window.setTimeout(function () {
      heroFallbackTimer = null;
      if (!heroVideoReady) revealStill();
    }, 1200);
  }

  function clearFallbackTimer() {
    if (heroFallbackTimer) {
      window.clearTimeout(heroFallbackTimer);
      heroFallbackTimer = null;
    }
  }

  /* Scroll is not a user activation, so the retry listens for a real interaction. */
  function retryOnGesture() {
    if (retryArmed) return;
    retryArmed = true;
    function go() {
      document.removeEventListener('pointerdown', go);
      document.removeEventListener('touchend', go);
      document.removeEventListener('click', go);
      document.removeEventListener('keydown', go);
      retryArmed = false;
      if (heroPlayPending) { retryOnGesture(); return; }
      nudgeHeroVideo();
    }
    document.addEventListener('pointerdown', go, { passive: true });
    document.addEventListener('touchend', go, { passive: true });
    document.addEventListener('click', go);
    document.addEventListener('keydown', go);
  }

  function nudgeHeroVideo() {
    if (!heroVideo || !heroVideoWanted || heroFailed || heroPlayPending) return;
    var p = heroVideo.play();
    if (!p || !p.then) return;
    heroPlayPending = true;
    p.then(function () {
      heroPlayPending = false;
      heroVideo.classList.add('is-on');
      clearFallback();
    }).catch(function () {
      heroPlayPending = false;
      /* Autoplay refused: iOS Low Power Mode, Android Data Saver, or no gesture yet.
         The still keeps breathing and the next touch or click tries again. */
      if (heroVideo.paused) revealStill();
      retryOnGesture();
    });
  }

  function nextHeroSource() {
    while (heroIndex + 1 < heroSources.length) {
      heroIndex++;
      if (heroVideo.canPlayType(heroSources[heroIndex].type)) {
        heroVideoReady = false;
        heroPlayPending = false;
        sizeHeroVideo();
        heroVideo.src = heroSources[heroIndex].src;
        heroVideo.load();
        nudgeHeroVideo();
        armFallbackTimer();
        return;
      }
    }
    heroFailed = true;
    revealStill();
  }

  function loadHeroSource(bucket) {
    heroBucket = bucket;
    heroSources = bucket === 'wide' ? CLIPS.wide : CLIPS.narrow;
    heroIndex = -1;
    heroFailed = false;
    heroVideoWanted = true;
    nextHeroSource();
  }

  function startHeroVideo() {
    if (!heroVideo || heroVideoWanted) return;

    /* Belt and braces: the attributes are in the markup, these are the properties. */
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.loop = true;
    heroVideo.playsInline = true;
    heroVideo.setAttribute('muted', '');
    heroVideo.setAttribute('playsinline', '');
    heroVideo.setAttribute('webkit-playsinline', '');

    heroVideo.addEventListener('loadedmetadata', function () {
      sizeHeroVideo();
      nudgeHeroVideo();
    });

    heroVideo.addEventListener('loadeddata', function () {
      sizeHeroVideo();
      heroVideoReady = true;
      clearFallbackTimer();
      nudgeHeroVideo();
    });

    heroVideo.addEventListener('playing', function () {
      heroVideoReady = true;
      heroVideo.classList.add('is-on');
      clearFallback();
      clearFallbackTimer();
    });

    heroVideo.addEventListener('error', function () {
      heroVideo.classList.remove('is-on');
      heroVideoReady = false;
      if (heroIndex + 1 < heroSources.length) { nextHeroSource(); return; }
      heroFailed = true;
      revealStill();
    });

    loadHeroSource(wide.matches ? 'wide' : 'narrow');
  }

  if (heroVideo && heroImg && !reduce) startHeroVideo();

  /* The image only feeds the desktop mapping; the clip does not wait for it. */
  if (heroImg) {
    if (heroImg.complete) sizeHeroVideo();
    else heroImg.addEventListener('load', sizeHeroVideo);
  }

  /* Rotation or a window resize across 720px has to swap the clip, not just the maths. */
  function onBreakpointChange() {
    if (!heroVideoWanted) { sizeHeroVideo(); return; }
    var bucket = wide.matches ? 'wide' : 'narrow';
    if (bucket !== heroBucket) loadHeroSource(bucket);
    else sizeHeroVideo();
  }

  if (wide.addEventListener) wide.addEventListener('change', onBreakpointChange);
  else if (wide.addListener) wide.addListener(onBreakpointChange);

  window.addEventListener('resize', function () {
    if (heroVideoWanted) sizeHeroVideo();
  });

  document.addEventListener('visibilitychange', function () {
    if (!heroVideo || !heroVideoReady) return;
    if (document.hidden) heroVideo.pause();
    else nudgeHeroVideo();
  });

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function (e) {
      reduce = e.matches;
      if (reduce) {
        revealables.forEach(function (el) { el.classList.add('is-in'); });
        if (heroVideo) {
          heroVideo.pause();
          heroVideo.classList.remove('is-on');
        }
      } else {
        nudgeHeroVideo();
      }
    });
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

      if (heroVideoWanted && heroVideo) {
        if (heroVideoReady && !heroFailed) {
          if (heroP > 0.92) { if (!heroVideo.paused) heroVideo.pause(); }
          else if (heroVideo.paused) nudgeHeroVideo();
        }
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
