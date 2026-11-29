/* ============================================================
   動きの演出（GSAP + ScrollTrigger / Lenis / Motion）
   - ライブラリは js/vendor/ に同梱（ビルド不要の静的サイトのため）
   - 「動きを減らす」設定の端末と、ライブラリが読めなかった場合は
     何もせず、main.js の従来の表示（CSS の .reveal）に任せる
   ============================================================ */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Motion：押したときの手応え（全端末・動きを減らす設定でも縮小のみ控えめに） ----
  if (window.Motion && !reduce) {
    const { press, animate } = window.Motion;
    const spring = { type: 'spring', stiffness: 700, damping: 32 };
    press('.btn, .nav-cta, .pillar, .vplayer, .itv-toggle, .pdf-link, .btn-form, .btn-ig', (el) => {
      // CSS の hover（transform: translateY）とぶつからないよう、独立した scale プロパティを動かす
      animate(el, { scale: 0.97 }, spring);
      return () => animate(el, { scale: 1 }, spring);
    });
  }

  if (reduce || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  root.classList.add('has-fx');

  // 強い ease-out（Emil Kowalski の基準値）を GSAP 側でも共通で使う
  const EASE = 'expo.out';

  // ---- Lenis：スクロールの止まり方をなめらかに ----
  // タッチ端末はネイティブのまま（syncTouch: false が既定）
  if (window.Lenis) {
    const header = document.querySelector('.site-header');
    const lenis = new window.Lenis({
      anchors: { offset: -((header && header.offsetHeight) || 76) },
      allowNestedScroll: true,
    });
    window.lenis = lenis;
    // GSAP のティッカーに一本化して、ScrollTrigger とズレないようにする
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // ---- 見出し：行ごとにマスクの下からせり上げる ----
  const splitLines = (el) => {
    const parts = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = parts
      .map((p) => `<span class="fx-line"><span class="fx-line-in">${p}</span></span>`)
      .join('');
    return el.querySelectorAll('.fx-line-in');
  };

  document.querySelectorAll('.section-head.reveal').forEach((head) => {
    head.classList.remove('reveal');
    const title = head.querySelector('.section-title');
    const eyebrow = head.querySelector('.section-eyebrow');
    const rest = [...head.children].filter((c) => c !== title && c !== eyebrow);
    const lines = title ? splitLines(title) : [];

    const tl = gsap.timeline({
      scrollTrigger: { trigger: head, start: 'top 85%', once: true },
      defaults: { ease: EASE },
    });
    if (eyebrow) tl.from(eyebrow, { autoAlpha: 0, y: 12, duration: 0.6 });
    if (lines.length) tl.from(lines, { yPercent: 105, duration: 1, stagger: 0.08 }, 0.05);
    if (rest.length) tl.from(rest, { autoAlpha: 0, y: 16, duration: 0.8, stagger: 0.06 }, 0.3);
  });

  // ---- 下層ページのタイトル：読み込み時に一度だけ ----
  const pgTitle = document.querySelector('.pg-title');
  if (pgTitle) {
    const lines = splitLines(pgTitle);
    gsap.timeline({ defaults: { ease: EASE }, delay: 0.1 })
      .from('.pg-eyebrow', { autoAlpha: 0, y: 12, duration: 0.6 })
      .from(lines, { yPercent: 105, duration: 1.1, stagger: 0.08 }, 0.05)
      .from('.pg-lead', { autoAlpha: 0, y: 16, duration: 0.8 }, 0.35);
  }

  // ---- その他の .reveal：同時に入ったものを 60ms ずつずらして出す ----
  const items = gsap.utils.toArray('.reveal');
  // 隠した状態は GSAP のインラインに持たせ、CSS 側の隠し（:not(.is-visible)）は外す
  gsap.set(items, { autoAlpha: 0, y: 28 });
  items.forEach((el) => el.classList.add('is-visible', 'fx-anim'));
  ScrollTrigger.batch(items, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, {
        autoAlpha: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.06, overwrite: true,
        // 終わったらインラインの transform を外し、CSS の hover が効くようにする
        clearProps: 'transform,opacity,visibility',
        onComplete: () => batch.forEach((el) => el.classList.remove('fx-anim')),
      }),
  });

  // ---- 部員データ：棒グラフ・円グラフ・数字を、見えたときに描く ----
  const countUp = (nodes, duration = 1.2) => {
    nodes.forEach((node) => {
      const textNode = [...node.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.nodeValue));
      if (!textNode) return;
      const end = parseFloat(textNode.nodeValue);
      const suffix = textNode.nodeValue.replace(/[\d.]+/, '');
      const obj = { v: 0 };
      textNode.nodeValue = '0' + suffix;
      gsap.to(obj, {
        v: end,
        duration,
        ease: 'power3.out',
        onUpdate: () => { textNode.nodeValue = Math.round(obj.v) + suffix; },
      });
    });
  };

  document.querySelectorAll('.dt-card').forEach((card) => {
    const fills = card.querySelectorAll('.br-fill');
    const segs = card.querySelectorAll('.dn-seg');
    const nums = card.querySelectorAll('.dn-num');
    const counters = card.querySelectorAll('.br-val, .lg-val, .dn-num, .dn-total');

    // 初期状態：棒は左端に畳み、円は弧の長さ 0
    gsap.set(fills, { clipPath: 'inset(0 100% 0 0 round 4px)' });
    const C = 2 * Math.PI * 54;
    const segTo = [...segs].map((s) => s.getAttribute('stroke-dasharray'));
    gsap.set(segs, { attr: { 'stroke-dasharray': `0 ${C.toFixed(2)}` } });
    gsap.set(nums, { autoAlpha: 0 });

    ScrollTrigger.create({
      trigger: card,
      start: 'top 78%',
      once: true,
      onEnter: () => {
        gsap.to(fills, { clipPath: 'inset(0 0% 0 0 round 4px)', duration: 1.1, ease: EASE, stagger: 0.07 });
        // 円は1本の線が一周するように、前の弧が描き終わる直前から次を描く
        segs.forEach((s, i) => {
          gsap.to(s, { attr: { 'stroke-dasharray': segTo[i] }, duration: 0.9, ease: 'power2.inOut', delay: i * 0.55 });
        });
        gsap.to(nums, { autoAlpha: 1, duration: 0.4, delay: 0.6 + segs.length * 0.4, stagger: 0.1 });
        countUp(counters);
      },
    });
  });

  // ---- ファーストビュー：スライドが切り替わるたびに中身を順に出す ----
  const hs = document.getElementById('heroSticky');
  if (hs) {
    // 「KEIO SWIM TEAM」を1文字ずつのマスクに分ける
    const en = hs.querySelector('.hs-en');
    if (en) {
      const label = en.textContent;
      en.innerHTML = `<span class="sr-only">${label}</span>` + [...label]
        .map((ch) => `<span class="fx-char" aria-hidden="true"><span class="fx-char-in">${ch === ' ' ? '&nbsp;' : ch}</span></span>`)
        .join('');
    }

    const play = (slide) => {
      const chars = slide.querySelectorAll('.fx-char-in');
      const blocks = slide.querySelectorAll('.hs-copy, .hs-body, .fc-card, .fu-more');
      if (chars.length) {
        gsap.fromTo(chars, { yPercent: 110 }, {
          yPercent: 0, duration: 1.1, ease: EASE, stagger: 0.035, delay: 0.2, overwrite: true,
        });
      }
      if (blocks.length) {
        blocks.forEach((el) => el.classList.add('fx-anim'));
        gsap.fromTo(blocks, { autoAlpha: 0, y: 26 }, {
          autoAlpha: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.07, delay: 0.3, overwrite: true,
          clearProps: 'transform',
          onComplete: () => blocks.forEach((el) => el.classList.remove('fx-anim')),
        });
      }
    };
    hs.addEventListener('hs:change', (e) => play(e.detail.slide));
  }

  // ---- レイアウトが変わったら位置を測り直す（アコーディオン・画像の読み込みなど） ----
  let rafId = 0;
  const refresh = () => {
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => ScrollTrigger.refresh());
  };
  if ('ResizeObserver' in window) {
    let lastH = document.body.scrollHeight;
    new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (h !== lastH) { lastH = h; refresh(); }
    }).observe(document.body);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.addEventListener('load', refresh);
})();
