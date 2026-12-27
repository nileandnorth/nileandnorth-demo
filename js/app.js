/* ==========================================================================
   HVELDA — interaction
   Vanilla. One scroll loop. No observers, no libraries. No dependencies.
   ========================================================================== */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  var wide = window.matchMedia('(min-width: 720px)');

  /* No connection gate: the clips total under 400 KB on phones, less than most hero
     photographs. Only a reduced-motion preference keeps the still. */

  /* H.264 first: iOS Safari is unreliable with VP9. Webm stays as the second source. */
  var CLIPS = {
    wide: [
      { src: 'vid/hero-water.mp4', type: 'video/mp4' },
      { src: 'vid/hero-water.webm', type: 'video/webm' }
    ],
    narrow: [
      { src: 'vid/hero-water-m.mp4', type: 'video/mp4' },
      { src: 'vid/hero-water-m.webm', type: 'video/webm' }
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

  function nudgeHeroVideo() {
    if (!heroVideo || !heroVideoWanted) return;
    var p = heroVideo.play();
    if (p && p.then) {
      p.then(function () {
        heroVideo.classList.add('is-on');
        heroVideo.classList.remove('is-still');
      }).catch(function () {
        /* Autoplay refused: iOS Low Power Mode, Android Data Saver. The first frame is
           the photograph itself, so show that rather than nothing, drift it slowly and
           try again on the first touch or scroll. */
        if (heroVideo.readyState >= 2) {
          heroVideo.classList.add('is-on', 'is-still');
          retryOnGesture();
        }
      });
    }
  }

  function startHeroVideo() {
    if (!heroVideo || heroVideoWanted) return;
    var sources = wide.matches ? CLIPS.wide : CLIPS.narrow;
    var pick = null;
    for (var i = 0; i < sources.length; i++) {
      if (heroVideo.canPlayType(sources[i].type)) { pick = sources[i].src; break; }
    }
    if (!pick) return;

    heroVideoWanted = true;

    /* Belt and braces: the attributes are in the markup, these are the properties. */
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.loop = true;
    heroVideo.playsInline = true;
    heroVideo.setAttribute('muted', '');
    heroVideo.setAttribute('playsinline', '');
    heroVideo.setAttribute('webkit-playsinline', '');

    /* The poster has to be the photograph this breakpoint actually shows, otherwise a
       revealed-but-not-yet-painting video displays a wrongly cropped poster. */
    heroVideo.setAttribute('poster', wide.matches ? 'img/hero-1600.webp' : 'img/hero-m-941.webp');

    sizeHeroVideo();

    heroVideo.addEventListener('loadeddata', function () {
      sizeHeroVideo();
      heroVideoReady = true;
      nudgeHeroVideo();
    });

    heroVideo.addEventListener('playing', function () {
      heroVideo.classList.add('is-on');
      heroVideo.classList.remove('is-still');
    });

    heroVideo.addEventListener('error', function () {
      heroVideo.classList.remove('is-on');
      if (heroEl) heroEl.classList.add('is-fallback');
    });

    heroVideo.src = pick;
    heroVideo.load();

    /* If a frame has not arrived shortly, the photograph keeps the hero alive with a
       slow drift instead of sitting there dead. */
    window.setTimeout(function () {
      if (!heroVideoReady && heroEl) heroEl.classList.add('is-fallback');
    }, 1500);
  }

  function retryOnGesture() {
    var done = false;
    function go() {
      if (done) return;
      done = true;
      nudgeHeroVideo();
      document.removeEventListener('touchstart', go);
      document.removeEventListener('touchend', go);
      document.removeEventListener('click', go);
      document.removeEventListener('scroll', go);
    }
    document.addEventListener('touchstart', go, { passive: true });
    document.addEventListener('touchend', go, { passive: true });
    document.addEventListener('click', go);
    document.addEventListener('scroll', go, { passive: true });
  }

  if (heroVideo && heroImg && !reduce) {
    if (heroImg.complete) startHeroVideo();
    else heroImg.addEventListener('load', startHeroVideo);
  }

  window.addEventListener('resize', function () {
    if (heroVideoWanted) sizeHeroVideo();
  });

  document.addEventListener('visibilitychange', function () {
    if (!heroVideo || !heroVideoReady) return;
    if (document.hidden) heroVideo.pause();
    else { var p = heroVideo.play(); if (p && p.catch) p.catch(function () {}); }
  });

  /* ------------------------------------------------------------ scroll loop */

  var bar = document.getElementById('bar');
  var heroMedia = document.querySelector('[data-parallax="hero"]');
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

      if (heroMedia) {
        heroMedia.style.transform = 'translate3d(0,' + (heroP * 70) + 'px,0) scale(' + (1 + heroP * 0.05) + ')';
      }

      if (heroVideoWanted && heroVideo) {
        heroVideo.style.transform = 'translate3d(0,' + (heroP * -34) + 'px,0) scale(' + (1 + heroP * 0.045) + ')';
        if (heroVideoReady) {
          if (heroP > 0.92) { if (!heroVideo.paused) heroVideo.pause(); }
          else if (heroVideo.paused) { var vp = heroVideo.play(); if (vp && vp.catch) vp.catch(function () {}); }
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
