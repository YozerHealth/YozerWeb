/* 悦泽健康官网 —— 交互脚本（零依赖 · 纯静态，不含任何后端请求） */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;

  /* ---------- 安全的翻译函数 ----------
   * 若 i18n.js 因网络问题未加载，YH 不存在时返回中文原文，绝不抛错，
   * 避免中断后续脚本（否则滚动揭示等内容会永久隐藏）。 */
  function t(zh) {
    return (window.YH && typeof window.YH.t === 'function') ? window.YH.t(zh) : zh;
  }
  function isEn() {
    return !!(window.YH && typeof window.YH.isEn === 'function' && window.YH.isEn());
  }

  /* ---------- 滚动揭示（最先执行，渐进增强） ----------
   * 只有本段成功运行才给 <html> 打上 js-ready，CSS 才会隐藏 .reveal 元素。
   * 脚本加载失败时不会打标记，内容默认全部可见，杜绝空白区块。 */
  (function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    root.classList.add('js-ready');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.1 });
      items.forEach(function (el) { io.observe(el); });
    } else {
      items.forEach(function (el) { el.classList.add('in'); });
    }
  })();

  /* ---------- 深浅主题 ---------- */
  const savedTheme = localStorage.getItem('yh_theme');
  if (savedTheme) root.dataset.theme = savedTheme;
  else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) root.dataset.theme = 'dark';
  const toggle = $('#themeToggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      localStorage.setItem('yh_theme', next);
    });
  }

  /* ---------- 静态应用元信息 ----------
   * 来源：V1.0.0 真实构建产物 + 安装包文件的实际 SHA-256 / 大小 / 时间。
   * 原 /api/meta 接口已随纯静态化移除，此处固化为常量，页面不再发起任何网络请求。
   * 后续更新 APK 时，只需同步修改本常量与下载直链即可。 */
  const META = {
    app: { version: '1.0.0', versionCode: 23 },
    variants: {
      release: {
        key: 'release',
        file: 'YozerHealth-v1.0.0-release-arm64.apk',
        size: 26419013,
        updatedAt: '2026-11-09T18:39:54.000Z',
        sha256: 'D016C673E2CEBDE35BAC9B9D26E59C7F66DE967C5CDFA84F411C14B4BC2E110B',
        available: true
      },
      debug: {
        key: 'debug',
        file: 'YozerHealth-v1.0.0-debug-arm64.apk',
        size: 33817104,
        updatedAt: '2026-11-09T18:39:54.000Z',
        sha256: 'AA4B48C933F3B2CBFAFD6B125547FC9AF77FCA095873B898F9E98B34574755CA',
        available: true
      }
    }
  };

  /* ---------- 轻量提示 ---------- */
  function toast(msg) {
    let el = document.getElementById('yhToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'yhToast';
      el.style.cssText = 'position:fixed;left:50%;bottom:32px;transform:translateX(-50%) translateY(12px);' +
        'background:var(--ink);color:var(--bg);padding:10px 18px;border-radius:10px;font-size:13px;' +
        'z-index:99;opacity:0;transition:.25s;pointer-events:none;box-shadow:var(--shadow)';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    requestAnimationFrame(function () {
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%) translateY(0)';
    });
    clearTimeout(el._t);
    el._t = setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-50%) translateY(12px)';
    }, 1900);
  }

  /* ---------- 复制校验值 ---------- */
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const target = document.getElementById(btn.dataset.copy);
      const text = target ? target.textContent.trim() : '';
      if (!text || text.indexOf(t('读取中')) >= 0) return;
      const fallback = function () {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); toast(t('SHA-256 已复制')); } catch (e) { toast(t('复制失败，请手动选择')); }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast(t('SHA-256 已复制')); }).catch(fallback);
      } else fallback();
    });
  });

  /* ---------- 复制微信号（私域引流） ---------- */
  document.querySelectorAll('[data-copy-wechat]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var box = btn.closest('[data-pd-cta]') || btn.closest('.contact-card') || document;
      var el = box.querySelector('[data-wechat-id]');
      var text = el ? el.textContent.trim() : '';
      if (!text) return;
      var done = function () { toast(t('微信号已复制')); };
      var fallback = function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast(t('复制失败，请手动选择')); }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
      } else fallback();
    });
  });

  /* ---------- 下载按钮反馈 ---------- */
  document.querySelectorAll('[data-dl]').forEach(function (a) {
    a.addEventListener('click', function () {
      const original = a.innerHTML;
      a.style.opacity = '.72';
      a.style.pointerEvents = 'none';
      setTimeout(function () {
        a.style.opacity = '';
        a.style.pointerEvents = '';
        a.innerHTML = original;
      }, 2500);
    });
  });

  /* ---------- 用静态数据填充版本与文件信息（无网络请求） ---------- */
  function fmtSize(n) {
    if (!n) return '—';
    return (n / 1048576).toFixed(1) + ' MB (' + n.toLocaleString(isEn() ? 'en-US' : 'zh-CN') + t(' 字节)');
  }
  function fmtDate(s) {
    if (!s) return '—';
    const d = new Date(s);
    if (isNaN(d)) return '—';
    return d.toLocaleString(isEn() ? 'en-US' : 'zh-CN', { hour12: false });
  }
  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }
  const app = META.app;
  const r = META.variants.release;
  const g = META.variants.debug;
  setText('heroSize', r.available ? t('约 ') + (r.size / 1048576).toFixed(0) + ' MB' : '—');
  setText('dlVersion', 'V' + app.version);
  setText('dlCode', app.versionCode);
  ['R', 'D'].forEach(function (suffix) {
    const v = suffix === 'R' ? r : g;
    setText('dlFile' + suffix, v.file);
    setText('dlSize' + suffix, fmtSize(v.size));
    setText('dlTime' + suffix, fmtDate(v.updatedAt));
    setText('dlSha' + suffix, v.sha256 || t('文件不可用'));
  });
})();

/* PARENTING-CARDS-JS-BEGIN */
(function () {
  var boxes = document.querySelectorAll('[data-carousel]');
  if (!boxes.length) return;
  var SLIDE_MS = 420;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  Array.prototype.forEach.call(boxes, function (box) {
    var track = box.querySelector('[data-carousel-track]');
    var slides = track ? track.querySelectorAll('.carousel-slide') : null;
    if (!slides || slides.length < 2) return;
    var count = slides.length;
    var idx = 0;
    var busy = false;
    var group = box.closest('.card-group') || box;
    var indicator = group.querySelector('[data-carousel-indicator]');
    var notes = group.querySelectorAll('[data-card-note]');
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function setState() {
      for (var i = 0; i < count; i++) {
        var slide = slides[i];
        if (i === idx) {
          slide.classList.remove('slide-from-left', 'slide-from-right', 'slide-out-left', 'slide-out-right');
          slide.classList.add('is-active');
          slide.removeAttribute('hidden');
          slide.setAttribute('aria-hidden', 'false');
        } else {
          slide.classList.remove('is-active', 'slide-from-left', 'slide-from-right', 'slide-out-left', 'slide-out-right');
          slide.setAttribute('hidden', '');
          slide.setAttribute('aria-hidden', 'true');
        }
      }
      for (var n = 0; n < notes.length; n++) {
        if (n === idx) notes[n].removeAttribute('hidden');
        else notes[n].setAttribute('hidden', '');
      }
      if (indicator) indicator.textContent = pad(idx + 1) + ' / ' + pad(count);
    }
    function go(step) {
      if (busy) return;
      var current = slides[idx];
      var nextIdx = (idx + step + count) % count;
      var next = slides[nextIdx];
      function finish() {
        current.classList.remove('is-active', 'slide-out-left', 'slide-out-right');
        current.setAttribute('hidden', '');
        current.setAttribute('aria-hidden', 'true');
        next.classList.remove('slide-from-left', 'slide-from-right');
        idx = nextIdx;
        setState();
        busy = false;
      }
      if (reduceMotion) { finish(); return; }
      busy = true;
      current.classList.remove('slide-from-left', 'slide-from-right', 'slide-out-left', 'slide-out-right');
      next.classList.remove('slide-from-left', 'slide-from-right', 'slide-out-left', 'slide-out-right');
      void current.offsetWidth;
      void next.offsetWidth;
      current.classList.add('is-active', step > 0 ? 'slide-out-left' : 'slide-out-right');
      next.removeAttribute('hidden');
      next.classList.add('is-active', step > 0 ? 'slide-from-right' : 'slide-from-left');
      next.setAttribute('aria-hidden', 'false');
      if (indicator) indicator.textContent = pad(nextIdx + 1) + ' / ' + pad(count);
      window.setTimeout(finish, SLIDE_MS);
    }
    var prev = box.querySelector('[data-carousel-prev]');
    var nextBtn = box.querySelector('[data-carousel-next]');
    if (prev) prev.addEventListener('click', function () { go(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(1); });
    if (track) track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });
    setState();
  });
  var dialog = document.querySelector('[data-card-dialog]');
  if (!dialog) return;
  function closeDialog() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-card-zoom]');
    if (!btn) return;
    var src = btn.getAttribute('data-card-zoom');
    var img = btn.querySelector('img');
    var full = dialog.querySelector('[data-card-full]');
    var caption = dialog.querySelector('[data-card-caption]');
    var save = dialog.querySelector('[data-card-save]');
    if (full) full.src = src;
    if (caption) caption.textContent = img ? img.alt : '';
    if (save) { save.href = src; save.setAttribute('download', src.split('/').pop()); }
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });
  var closeBtn = dialog.querySelector('[data-card-close]');
  if (closeBtn) closeBtn.addEventListener('click', closeDialog);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) closeDialog(); });
  var printBtn = dialog.querySelector('[data-card-print]');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
})();
/* PARENTING-CARDS-JS-END */

/* SEO-META-SYNC-BEGIN */
(function () {
  function applySeoMetas(lang) {
    var en = lang === 'en';
    function setMeta(selector, attr, val) {
      var el = document.querySelector(selector);
      if (el) el.setAttribute(attr, val);
    }
    // title
    var t = document.querySelector('title');
    if (t && t.getAttribute('data-zh')) {
      t.textContent = en ? (t.getAttribute('data-en') || t.textContent) : t.getAttribute('data-zh');
    }
    // meta with data-i18n-content
    var nodes = document.querySelectorAll('meta[data-seo-en]');
    Array.prototype.forEach.call(nodes, function (el) {
      if (!el.getAttribute('data-zh')) el.setAttribute('data-zh', el.getAttribute('content') || '');
      el.setAttribute('content', en ? el.getAttribute('data-seo-en') : el.getAttribute('data-zh'));
    });
    document.documentElement.setAttribute('lang', en ? 'en' : 'zh-CN');
  }
  if (window.YH && typeof window.YH.onChange === 'function') {
    window.YH.onChange(applySeoMetas);
  } else {
    document.addEventListener('yh:langchange', function (e) {
      applySeoMetas(e.detail);
    });
  }
})();
/* SEO-META-SYNC-END */
