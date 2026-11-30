// ---- モバイルメニュー ----
const toggle = document.querySelector('.nav-toggle');
const nav = document.querySelector('.nav');

const closeNav = () => {
  nav.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'メニューを開く');
};

toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
});

nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', closeNav);
});

// Esc キーと、メニューの外を押したときも閉じる
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !nav.classList.contains('is-open')) return;
  closeNav();
  toggle.focus();
});
document.addEventListener('click', (e) => {
  if (!nav.contains(e.target) && !toggle.contains(e.target)) closeNav();
});

// ---- 本文へ移動（スクロールだけでなく、キーボードの位置も本文へ移す） ----
const skip = document.querySelector('.skip-link');
if (skip) {
  skip.addEventListener('click', () => {
    document.getElementById('main').focus({ preventScroll: true });
  });
}

// ---- 合格体験記のアコーディオン ----
document.querySelectorAll('.itv-toggle').forEach((btn) => {
  btn.addEventListener('click', () => {
    const article = btn.closest('.itv');
    const open = article.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? '閉じる' : '体験記を読む';

    // 閉じたときに証書の先頭が画面外にならないよう戻す
    if (!open) {
      const top = article.getBoundingClientRect().top;
      if (top < 0) article.scrollIntoView({ block: 'start' });
    }
  });
});

// ---- ファーストビューの固定スクロール演出 ----
const hs = document.getElementById('heroSticky');

if (hs) {
  const track  = hs.querySelector('.hs-track');
  const slides = [...hs.querySelectorAll('.hs-slide')];
  const dots   = [...hs.querySelectorAll('.hs-dots span')];
  const scrollHint = hs.querySelector('.hs-scroll');
  let current = -1;

  const show = (i) => {
    if (i === current) return;
    current = i;
    if (i > 0) hs.classList.add('is-ready');
    slides.forEach((s, n) => s.classList.toggle('is-active', n === i));
    dots.forEach((d, n) => d.classList.toggle('is-on', n === i));
    // 最後のステップではスクロール指示を消す
    if (scrollHint) scrollHint.style.opacity = i >= slides.length - 1 ? '0' : '';
    // fx.js（GSAP）が中身の出し方を受け持つ
    hs.dispatchEvent(new CustomEvent('hs:change', { detail: { index: i, slide: slides[i] } }));
  };

  const update = () => {
    const rect = track.getBoundingClientRect();
    // 固定されている間の進捗（0〜1）
    const total = rect.height - window.innerHeight;
    const progress = total > 0 ? Math.min(Math.max(-rect.top / total, 0), 1) : 0;
    // 進捗を等分してステップに割り当てる
    show(Math.min(Math.floor(progress * slides.length), slides.length - 1));
  };

  // rAF を挟むと非表示タブで取りこぼすため、軽い処理をそのまま実行する
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
}

// ---- スクロールで表示 ----
const targets = document.querySelectorAll('.reveal');

// fx.js が動いているときは GSAP ScrollTrigger が受け持つ
if (document.documentElement.classList.contains('has-fx')) {
  // 何もしない
} else if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
  );
  targets.forEach((el) => observer.observe(el));
} else {
  targets.forEach((el) => el.classList.add('is-visible'));
}

// ---- 紹介動画（押されてから YouTube を読み込む） ----
document.querySelectorAll('.vplayer').forEach((btn) => {
  btn.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    // nocookie 版を使い、再生するまでクッキーを置かない
    frame.src = 'https://www.youtube-nocookie.com/embed/' + btn.dataset.video
      + '?autoplay=1&rel=0&playsinline=1';
    frame.title = btn.querySelector('.vp-title').textContent;
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    frame.allowFullscreen = true;
    btn.replaceWith(frame);
    frame.focus();
  });
});

// ---- 写真は必要になってから読み込む ----
// ファーストビューの2・3枚目：最初の表示が終わってから
if (hs) {
  const ready = () => hs.classList.add('is-ready');
  if (document.readyState === 'complete') ready();
  else window.addEventListener('load', ready, { once: true });
}
// 文章の背景写真：画面に近づいてから
const photoCards = document.querySelectorAll('.es');
if ('IntersectionObserver' in window) {
  const photoObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-near');
        photoObserver.unobserve(entry.target);
      });
    },
    { rootMargin: '600px 0px' }
  );
  photoCards.forEach((el) => photoObserver.observe(el));
} else {
  photoCards.forEach((el) => el.classList.add('is-near'));
}

// iPhone で、押している間の見た目（:active）が出るようにする
document.addEventListener('touchstart', () => {}, { passive: true });

// ---- 見学・相談：DMの下書きをコピーする ----
document.querySelectorAll('[data-copy]').forEach((btn) => {
  const source = document.getElementById(btn.dataset.copy);
  const status = btn.parentElement.querySelector('[role="status"]');
  const label = btn.textContent;
  let timer = 0;
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      btn.textContent = 'コピーしました';
      btn.classList.add('is-done');
      status.textContent = '次は、DMを開いて貼り付けてください。';
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = label;
        btn.classList.remove('is-done');
      }, 4000);
    } catch (e) {
      // コピーできない場合は、文を選択した状態にして手でコピーしてもらう
      window.getSelection().selectAllChildren(source);
      status.textContent = '選択された文を長押しして、コピーしてください。';
    }
  });
});

// スマホ・タブレットではDMの画面を直接開く（パソコン版のInstagramは未対応）
if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
  document.querySelectorAll('a[data-dm]').forEach((link) => { link.href = link.dataset.dm; });
}
