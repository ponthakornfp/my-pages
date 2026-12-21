/* Facial ultrasound guidebook: language switch, subregion tabs, contents rail,
   jump menu, lightbox with zoom, quiz. No dependencies, no network. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  /* ---------- language ---------- */
  function setLang(lang, save) {
    if (lang !== 'th') lang = 'en';
    root.setAttribute('data-lang', lang);
    root.lang = lang;
    if (save) store.set('fus:lang', lang);
    $$('[data-set-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === lang));
    });
    var t = root.getAttribute('data-title-' + lang);
    if (t) doc.title = t;
    $$('[data-alt-' + lang + ']').forEach(function (el) { el.alt = el.getAttribute('data-alt-' + lang); });
    $$('[data-label-' + lang + ']').forEach(function (el) { el.setAttribute('aria-label', el.getAttribute('data-label-' + lang)); });
  }
  $$('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang'), true); });
  });
  setLang(root.getAttribute('data-lang') || 'en', false);

  /* ---------- subregion tabs ---------- */
  $$('.seg').forEach(function (seg) {
    var tabs = $$('button', seg);
    var panels = tabs.map(function (t) { return doc.getElementById(t.getAttribute('aria-controls')); });
    function pick(i, focus) {
      tabs.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[n]) panels[n].classList.toggle('is-on', on);
      });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i, false); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = -1;
        if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') n = 0;
        else if (k === 'End') n = tabs.length - 1;
        if (n > -1) { e.preventDefault(); pick(n, true); }
      });
    });
    pick(0, false);
  });

  /* ---------- jump menu (phone) and contents rail (desktop) ---------- */
  var jump = $('.jump');
  if (jump) {
    jump.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.jump__panel a')) jump.open = false;
    });
    doc.addEventListener('click', function (e) { if (jump.open && !jump.contains(e.target)) jump.open = false; });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && jump.open) { jump.open = false; $('summary', jump).focus(); }
    });
  }
  var railLinks = $$('.rail a[href^="#"]');
  if (railLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    railLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { seen[en.target.id] = en.isIntersecting; });
      var current = null;
      railLinks.forEach(function (a) { var id = a.getAttribute('href').slice(1); if (seen[id] && !current) current = id; });
      if (current) railLinks.forEach(function (a) {
        if (a.getAttribute('href').slice(1) === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-72px 0px -55% 0px' });
    Object.keys(byId).forEach(function (id) { var s = doc.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- lightbox ---------- */
  var lb = $('.lb');
  if (lb) {
    var stage = $('.lb__stage', lb), img = $('.lb__img', lb), cap = $('.lb__cap', lb);
    var s = 1, tx = 0, ty = 0, opener = null, MAX = 8;
    var pts = {}, pinch = null, drag = null, moved = false;
    var canModal = typeof lb.showModal === 'function';

    function apply() {
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      stage.classList.toggle('is-zoomed', s > 1.01);
    }
    function clamp() {
      var r = stage.getBoundingClientRect();
      var mx = Math.max(0, (img.offsetWidth * s - r.width) / 2 + 40), my = Math.max(0, (img.offsetHeight * s - r.height) / 2 + 40);
      if (s <= 1.01) { tx = 0; ty = 0; s = 1; }
      else { tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); }
    }
    function zoomAt(next, cx, cy) {
      next = Math.max(1, Math.min(MAX, next));
      var r = stage.getBoundingClientRect();
      var px = (cx == null ? r.left + r.width / 2 : cx) - (r.left + r.width / 2);
      var py = (cy == null ? r.top + r.height / 2 : cy) - (r.top + r.height / 2);
      var k = next / s;
      tx = px - (px - tx) * k; ty = py - (py - ty) * k; s = next;
      clamp(); apply();
    }
    function open(btn) {
      var src = btn.querySelector('img');
      if (!src) return;
      opener = btn;
      img.src = btn.getAttribute('data-full') || src.currentSrc || src.src;
      img.alt = src.alt;
      img.classList.toggle('is-dark', btn.hasAttribute('data-dark'));
      var fig = btn.closest('figure');
      var c = btn.getAttribute('data-cap') ? doc.getElementById(btn.getAttribute('data-cap')) : (fig && fig.querySelector('.fig__title'));
      cap.innerHTML = c ? c.innerHTML : '';
      s = 1; tx = 0; ty = 0; pts = {}; pinch = null; drag = null; apply();
      if (canModal) lb.showModal(); else lb.setAttribute('open', '');
      $('[data-lb="close"]', lb).focus();
    }
    function close() {
      if (canModal) lb.close(); else lb.removeAttribute('open');
    }
    lb.addEventListener('close', function () { img.removeAttribute('src'); if (opener) opener.focus(); opener = null; });
    doc.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zoom]');
      if (b) { e.preventDefault(); open(b); }
    });
    $$('[data-lb]', lb).forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-lb');
        if (a === 'close') close();
        else if (a === 'in') zoomAt(s * 1.6);
        else if (a === 'out') zoomAt(s / 1.6);
      });
    });
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY);
    }, { passive: false });
    stage.addEventListener('dblclick', function (e) { zoomAt(s > 1.01 ? 1 : 2.5, e.clientX, e.clientY); });
    stage.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      var ids = Object.keys(pts);
      moved = ids.length > 1 ? true : false;
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: s };
        drag = null;
      } else if (ids.length === 1) {
        drag = { x: e.clientX, y: e.clientY, tx: tx, ty: ty };
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 2 && pinch) {
        var a = pts[ids[0]], b = pts[ids[1]];
        zoomAt(pinch.s * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
        moved = true;
      } else if (ids.length === 1 && drag) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (s > 1.01) { tx = drag.tx + dx; ty = drag.ty + dy; clamp(); apply(); stage.classList.add('is-drag'); }
      }
    });
    function up(e) {
      var wasTap = !moved && Object.keys(pts).length === 1;
      delete pts[e.pointerId];
      if (Object.keys(pts).length < 2) pinch = null;
      var left = Object.keys(pts);
      if (!left.length) { drag = null; stage.classList.remove('is-drag'); }
      /* one finger left after a pinch carries on as a pan */
      else if (left.length === 1) drag = { x: pts[left[0]].x, y: pts[left[0]].y, tx: tx, ty: ty };
      /* a plain tap on the empty stage, at rest, closes */
      if (wasTap && e.type === 'pointerup' && s <= 1.01 && doc.elementFromPoint(e.clientX, e.clientY) === stage) close();
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    lb.addEventListener('keydown', function (e) {
      var step = 60;
      if (e.key === '+' || e.key === '=') { zoomAt(s * 1.6); e.preventDefault(); }
      else if (e.key === '-' || e.key === '_') { zoomAt(s / 1.6); e.preventDefault(); }
      else if (e.key === '0') { zoomAt(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { tx += step; clamp(); apply(); }
      else if (e.key === 'ArrowRight') { tx -= step; clamp(); apply(); }
      else if (e.key === 'ArrowUp') { ty += step; clamp(); apply(); }
      else if (e.key === 'ArrowDown') { ty -= step; clamp(); apply(); }
      else if (e.key === 'Escape' && !canModal) close();
    });
  }

  /* ---------- quiz ---------- */
  $$('[data-quiz]').forEach(function (quiz) {
    var id = quiz.getAttribute('data-quiz'), key = 'fus:quiz:' + id;
    var qs = $$('.q', quiz), dots = $$('.quiz__dots li', quiz), end = $('.quiz__end', quiz);
    var cur = 0, score = 0, total = qs.length;
    if (!total) return;

    function saved() { try { return JSON.parse(store.get(key) || 'null'); } catch (e) { return null; } }
    function showLast() {
      var d = saved();
      $$('[data-q-last]', quiz).forEach(function (el) { el.hidden = !d; });
      if (d) $$('[data-q-lastscore]', quiz).forEach(function (el) { el.textContent = d.score + '/' + d.total; });
    }
    function show(i, focus) {
      cur = i;
      qs.forEach(function (q, n) { q.classList.toggle('is-current', n === i); });
      dots.forEach(function (d, n) { d.classList.toggle('is-now', n === i); });
      $$('[data-q-cur]', quiz).forEach(function (el) { el.textContent = String(Math.min(i + 1, total)); });
      end.hidden = i < total;
      $('.quiz__top', quiz).hidden = false;
      if (focus && i < total) { var t = $('.q__text', qs[i]); t.focus({ preventScroll: true }); quiz.scrollIntoView({ block: 'nearest' }); }
    }
    function finish() {
      qs.forEach(function (q) { q.classList.remove('is-current'); });
      dots.forEach(function (d) { d.classList.remove('is-now'); });
      var prev = saved(), best = prev && prev.best != null ? Math.max(prev.best, score) : score;
      store.set(key, JSON.stringify({ score: score, total: total, best: best, at: new Date().toISOString() }));
      $$('[data-q-score]', quiz).forEach(function (el) { el.textContent = String(score); });
      var band = score === total ? 'full' : (score >= Math.ceil(total * 0.7) ? 'good' : 'low');
      $$('[data-q-band]', quiz).forEach(function (el) { el.hidden = el.getAttribute('data-q-band') !== band; });
      end.hidden = false;
      showLast();
      end.focus({ preventScroll: true });
      quiz.scrollIntoView({ block: 'nearest' });
    }
    qs.forEach(function (q, qi) {
      var answer = parseInt(q.getAttribute('data-answer'), 10);
      var opts = $$('.opt', q), fb = $('.q__fb', q), next = $('[data-q-next]', q);
      fb.hidden = true;
      opts.forEach(function (o, oi) {
        o.addEventListener('click', function () {
          if (q.classList.contains('is-done')) return;
          q.classList.add('is-done');
          var right = oi === answer;
          if (right) score++;
          q.classList.toggle('was-right', right);
          opts.forEach(function (x, xi) {
            x.disabled = true;
            if (xi === answer) x.classList.add('is-right');
            else if (xi === oi) x.classList.add('is-wrong');
          });
          o.setAttribute('aria-pressed', 'true');
          if (dots[qi]) dots[qi].classList.add(right ? 'is-right' : 'is-wrong');
          fb.hidden = false;
          next.hidden = false;
          next.focus({ preventScroll: true });
        });
      });
      next.addEventListener('click', function () { if (qi + 1 < total) show(qi + 1, true); else finish(); });
    });
    $$('[data-q-retry]', quiz).forEach(function (b) {
      b.addEventListener('click', function () {
        score = 0;
        qs.forEach(function (q) {
          q.classList.remove('is-done', 'was-right');
          $$('.opt', q).forEach(function (o) { o.disabled = false; o.classList.remove('is-right', 'is-wrong'); o.removeAttribute('aria-pressed'); });
          $('.q__fb', q).hidden = true;
          $('[data-q-next]', q).hidden = true;
        });
        dots.forEach(function (d) { d.classList.remove('is-right', 'is-wrong'); });
        show(0, true);
      });
    });
    showLast();
    show(0, false);
  });

  /* ---------- index: quiz scores per chapter ---------- */
  $$('[data-score-for]').forEach(function (el) {
    var d = null;
    try { d = JSON.parse(store.get('fus:quiz:' + el.getAttribute('data-score-for')) || 'null'); } catch (e) { d = null; }
    if (!d || d.total == null) return;
    $$('[data-score-none]', el).forEach(function (x) { x.hidden = true; });
    $$('[data-score-some]', el).forEach(function (x) { x.hidden = false; });
    $$('[data-score-val]', el).forEach(function (x) { x.textContent = d.score + '/' + d.total; });
    $$('[data-score-best]', el).forEach(function (x) { x.textContent = (d.best != null ? d.best : d.score) + '/' + d.total; });
    el.classList.add('has-score');
  });
  // phones: vessel details start closed, so a chapter is a list of names to open
  if (window.matchMedia && window.matchMedia('(max-width: 699px)').matches) {
    document.querySelectorAll('details.vessel__more').forEach(function (d) { d.removeAttribute('open'); });
  }
  window.addEventListener('beforeprint', function () {
    document.querySelectorAll('details.vessel__more').forEach(function (d) { d.setAttribute('open', ''); });
  });

  /* ---------- book layer: closed panels open for a link, reading progress, where you stopped ---------- */
  function openTo(id) {
    var el = id && doc.getElementById(id);
    for (var d = el; d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true;
    return el;
  }
  function hashId() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) openTo(a.getAttribute('href').slice(1));
  });
  window.addEventListener('hashchange', function () { var el = openTo(hashId()); if (el) el.scrollIntoView(); });
  if (location.hash && location.hash !== '#fus-resume') {
    var hashEl = openTo(hashId());
    if (hashEl) hashEl.scrollIntoView();
  }
  window.addEventListener('beforeprint', function () { $$('details.ref').forEach(function (d) { d.open = true; }); });

  var page = (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  try { page = decodeURIComponent(page); } catch (e) { /* keep as is */ }
  if ($('.shell.chapter') && page) {
    var pbar = $('.progress__bar'), saveT = null, ticking = false;
    var save = function () {
      saveT = null;
      store.set('fus:last', JSON.stringify({ id: page, y: Math.round(window.scrollY || window.pageYOffset || 0), h: root.scrollHeight, at: Date.now() }));
    };
    var onScroll = function () {
      if (!ticking) {
        ticking = true;
        var raf = window.requestAnimationFrame ? function (f) { window.requestAnimationFrame(f); } : function (f) { setTimeout(f, 16); };
        raf(function () {
          ticking = false;
          var max = root.scrollHeight - window.innerHeight;
          var p = max > 0 ? Math.min(1, Math.max(0, (window.scrollY || 0) / max)) : 1;
          if (pbar) pbar.style.transform = 'scaleX(' + p + ')';
          if (p > 0.985) store.set('fus:done:' + page, '1');
        });
      }
      if (!saveT) saveT = setTimeout(save, 500);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('pagehide', save);
    var end = $('.next[data-end]') || $('.pager') || $('.colophon');
    if (end && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (en) { if (en.isIntersecting) { store.set('fus:done:' + page, '1'); obs.disconnect(); } });
      }).observe(end);
    }
    if (location.hash === '#fus-resume') {
      var last = null;
      try { last = JSON.parse(store.get('fus:last') || 'null'); } catch (e) { last = null; }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// in an old browser */ }
      if (last && last.id === page && last.y > 0) {
        var go = function () { window.scrollTo(0, last.y); };
        go();
        window.addEventListener('load', go);
      }
    } else if (!location.hash) {
      save();
    }
    onScroll();
  }

  /* ---------- contents page: continue reading, chapters read to the end ---------- */
  var cont = $('[data-continue]');
  if (cont) {
    var lastRead = null;
    try { lastRead = JSON.parse(store.get('fus:last') || 'null'); } catch (e) { lastRead = null; }
    var row = lastRead && $$('a.tc[data-ch]').filter(function (a) { return a.getAttribute('data-ch') === lastRead.id; })[0];
    if (row) {
      cont.setAttribute('href', row.getAttribute('href') + '#fus-resume');
      $$('[data-start-label]', cont).forEach(function (x) { x.hidden = true; });
      $$('[data-cont-label]', cont).forEach(function (x) { x.hidden = false; });
      var t = $('[data-continue-title]', cont), no = $('.tc__no', row);
      if (t) {
        var html = '<span class="num">' + (no ? no.textContent : '') + '</span> ';
        $$('.tc__title', row).forEach(function (x) { var c = x.cloneNode(true); c.classList.remove('tc__title'); html += c.outerHTML; });
        t.innerHTML = html;
      }
    }
  }
  $$('[data-done-for]').forEach(function (el) {
    if (store.get('fus:done:' + el.getAttribute('data-done-for'))) el.hidden = false;
  });
})();
