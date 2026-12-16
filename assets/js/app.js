/* 杨先生 · 作品集 — 交互脚本（无依赖） */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const SITE = window.SITE || { clients: [] };
  const WORKS = Array.isArray(window.WORKS) ? window.WORKS : [];
  const BY_ID = Object.fromEntries(WORKS.map(w => [w.id, w]));

  const CATS = {
    brand:   { label: '品牌影像',  grid: 'grid-brand',   type: '16', initial: 8 },
    social:  { label: '内容短片',  grid: 'grid-social',  type: '9',  initial: 10 },
    product: { label: '产品与展会', grid: 'grid-product', type: '9',  initial: 99 },
    expo:    { label: '展会与活动', grid: 'grid-expo',    type: '16', initial: 99 },
    ai:      { label: 'AI 实验',   grid: null,           type: 'ai', initial: 99 },
  };
  const SUB_LABEL = { brand: '品牌影像', social: '内容短片', product: '产品短片', expo: '现场纪实', ai: 'AI 实验' };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = t => {
    t = Math.max(0, Math.round(Number(t) || 0));
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  };
  const byCat = c => WORKS.filter(w => w.category === c);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ------------------------------------------------------------------
     滚动浮现
  ------------------------------------------------------------------ */
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });

  function observeReveals(root = document) {
    $$('.reveal:not(.in)', root).forEach(el => io.observe(el));
  }

  /* ------------------------------------------------------------------
     客户墙
  ------------------------------------------------------------------ */
  function renderClients() {
    const ul = $('#clients-list');
    if (!ul) return;
    ul.innerHTML = (SITE.clients || []).map(c => `<li>${esc(c)}</li>`).join('');
  }

  /* ------------------------------------------------------------------
     作品卡片渲染
  ------------------------------------------------------------------ */
  function subline(w) {
    const lab = SUB_LABEL[w.category] || '';
    const parts = [];
    if (w.client && w.client !== lab) parts.push(w.client);
    if (lab) parts.push(lab);
    return parts.join(' · ');
  }

  function cardHTML(w, i, hidden) {
    return `<article class="card reveal${hidden ? ' is-hidden' : ''}" data-id="${esc(w.id)}" tabindex="0" role="button"
        aria-label="播放：${esc(w.title)}" style="--d:${(i % 5) * 55}ms">
      <div class="card__media">
        <img src="${esc(w.poster)}" alt="" loading="lazy" decoding="async">
        <video muted loop playsinline preload="none" data-src="${esc(w.preview)}" tabindex="-1" aria-hidden="true"></video>
        <span class="card__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.2v13.6L19 12z"/></svg></span>
        <span class="card__dur">${fmt(w.duration)}</span>
      </div>
      <div class="card__meta">
        <h3 class="card__title">${esc(w.title)}</h3>
        <p class="card__sub">${esc(subline(w))}</p>
      </div>
    </article>`;
  }

  function renderWorks() {
    for (const [cat, cfg] of Object.entries(CATS)) {
      const items = byCat(cat);
      if (!items.length) continue;

      if (cfg.type === 'ai') {
        const bento = $('#bento-ai');
        if (!bento) continue;
        const tall = items.find(w => w.h > w.w) || items[0];
        const rest = items.filter(w => w !== tall);
        bento.innerHTML =
          `<div class="bento__tall">${cardHTML(tall, 0, false)}</div>` +
          `<div class="bento__side">${rest.map((w, i) => cardHTML(w, i + 1, false)).join('')}</div>`;
        $$('.card', bento).forEach(bindCard);
        continue;
      }

      const grid = document.getElementById(cfg.grid);
      if (!grid) continue;
      grid.innerHTML = items.map((w, i) => cardHTML(w, i, i >= cfg.initial)).join('');
      $$('.card', grid).forEach(bindCard);
    }
  }

  /* ------------------------------------------------------------------
     卡片：悬停静音预览 + 点击打开播放器
  ------------------------------------------------------------------ */
  function stopPreview(card) {
    const v = card.querySelector('video');
    card.classList.remove('is-hover');
    clearTimeout(card._t1);
    clearTimeout(card._t2);
    if (!v) return;
    card._t2 = setTimeout(() => {
      if (!card.classList.contains('is-hover')) {
        try { v.pause(); v.currentTime = 0; } catch (e) { /* noop */ }
      }
    }, 460);
  }

  function startPreview(card) {
    const v = card.querySelector('video');
    if (!v || !v.dataset.src) return;
    if (!v.getAttribute('src')) v.src = v.dataset.src;
    $$('.card.is-hover').forEach(c => { if (c !== card) stopPreview(c); });
    try { v.currentTime = 0; } catch (e) { /* noop */ }
    const p = v.play();
    if (p && p.then) {
      p.then(() => card.classList.add('is-hover')).catch(() => { /* 自动播放被拦截时保持封面 */ });
    } else {
      card.classList.add('is-hover');
    }
  }

  function bindCard(card) {
    card.addEventListener('pointerenter', e => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      clearTimeout(card._t1);
      card._t1 = setTimeout(() => startPreview(card), 420);
    });
    card.addEventListener('pointerleave', () => { clearTimeout(card._t1); stopPreview(card); });
    card.addEventListener('click', () => openFromCard(card));
    card.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !player.classList.contains('is-open')) {
        e.preventDefault();
        openFromCard(card);
      }
    });
  }

  function openFromCard(card) {
    const scope = card.closest('.grid, .bento');
    if (!scope) return;
    const ids = $$('.card', scope).map(c => c.dataset.id);
    const idx = ids.indexOf(card.dataset.id);
    openPlayer(ids, idx < 0 ? 0 : idx);
  }

  /* ------------------------------------------------------------------
     播放器
  ------------------------------------------------------------------ */
  const player = $('#player');
  const frame = $('#player-frame');
  const video = $('#player-video');
  const metaEl = $('#player-meta');
  const fillEl = $('#player-fill');
  const bufEl = $('#player-buf');
  const timeEl = $('#player-time');
  const progressEl = $('#player-progress');
  const thumbEl = $('#player-thumb');
  const muteBtn = $('#player-mute');
  const bigPlay = $('#player-bigplay');
  const prevBtn = $('#player-prev');
  const nextBtn = $('#player-next');

  const ps = { list: [], index: 0, work: null, idleTimer: 0, dragging: false, lastFocus: null };
  player.tabIndex = -1;

  const isOpen = () => player.classList.contains('is-open');

  function layoutPlayer(w) {
    if (!w) return;
    if (document.fullscreenElement) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const narrow = vw < 700;
    const maxW = Math.min(vw * (narrow ? 0.94 : 0.9), 1360);
    const maxH = vh * (narrow ? 0.58 : 0.7);
    const k = Math.min(maxW / w.w, maxH / w.h);
    const fw = Math.max(140, Math.round(w.w * k));
    const fh = Math.max(140, Math.round(w.h * k));
    frame.style.width = fw + 'px';
    frame.style.height = fh + 'px';
    metaEl.style.width = Math.min(vw * 0.94, Math.max(fw, 560)) + 'px';
  }

  function showControls() {
    frame.classList.remove('is-idle');
    player.classList.remove('is-idle');
    clearTimeout(ps.idleTimer);
    if (player.classList.contains('is-playing')) {
      ps.idleTimer = setTimeout(() => {
        if (ps.dragging) return;                       // 拖动进度条时不要隐藏控制条
        if (player.classList.contains('is-playing') && !video.paused) {
          frame.classList.add('is-idle');
          player.classList.add('is-idle');
        }
      }, 2800);
    }
  }

  function setProgressUI(t, d) {
    const pct = d ? clamp((t / d) * 100, 0, 100) : 0;
    fillEl.style.width = pct + '%';
    if (thumbEl) thumbEl.style.left = pct + '%';
    timeEl.textContent = fmt(t) + ' / ' + fmt(d);
  }

  function updateProgress() {
    const d = (isFinite(video.duration) && video.duration > 0) ? video.duration : (ps.work ? ps.work.duration : 0);
    const t = video.currentTime || 0;
    setProgressUI(t, d);
    let b = 0;
    try {
      for (let i = 0; i < video.buffered.length; i++) b = Math.max(b, video.buffered.end(i));
    } catch (e) { /* noop */ }
    bufEl.style.width = d ? clamp((b / d) * 100, 0, 100) + '%' : '0%';
  }

  function loadWork() {
    const w = BY_ID[ps.list[ps.index]];
    if (!w) return;
    ps.work = w;

    layoutPlayer(w);
    $('#player-title').textContent = w.title;
    const lab = SUB_LABEL[w.category] || '';
    $('#player-sub').textContent = [w.client !== lab ? w.client : '', lab, fmt(w.duration), w.role].filter(Boolean).join(' · ');
    $('#player-desc').textContent = w.desc || '';

    player.classList.remove('is-playing', 'is-paused', 'is-idle');
    frame.classList.remove('is-idle');
    player.classList.add('is-waiting');
    muteBtn.classList.toggle('is-muted', video.muted);
    ps.dragging = false;
    progressEl.classList.remove('is-drag');
    drag.lastSeek = 0;
    fillEl.style.width = '0%';
    bufEl.style.width = '0%';
    if (thumbEl) thumbEl.style.left = '0%';
    timeEl.textContent = '0:00 / ' + fmt(w.duration);

    const many = ps.list.length > 1;
    prevBtn.disabled = !many;
    nextBtn.disabled = !many;

    video.pause();
    video.poster = w.poster;
    video.src = w.video;
    video.load();
    const p = video.play();
    if (p && p.catch) {
      p.catch(() => {
        player.classList.remove('is-waiting');
        player.classList.add('is-paused');
      });
    }
    showControls();
  }

  function openPlayer(ids, index) {
    if (!ids || !ids.length) return;
    ps.lastFocus = document.activeElement;
    ps.list = ids;
    ps.index = clamp(index || 0, 0, ids.length - 1);
    player.classList.add('is-open');
    player.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('is-locked');
    loadWork();
    player.focus({ preventScroll: true });
  }

  function closePlayer() {
    if (!isOpen()) return;
    clearTimeout(ps.idleTimer);
    player.classList.remove('is-open', 'is-playing', 'is-paused', 'is-waiting', 'is-idle');
    frame.classList.remove('is-idle');
    player.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('is-locked');
    video.pause();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    const last = ps.lastFocus;
    ps.list = [];
    ps.work = null;
    setTimeout(() => {
      if (!isOpen()) {
        video.removeAttribute('src');
        video.removeAttribute('poster');
        video.load();
      }
    }, 450);
    if (last && typeof last.focus === 'function') last.focus({ preventScroll: true });
  }

  function step(dir) {
    const n = ps.list.length;
    if (n < 2) return;
    ps.index = (ps.index + dir + n) % n;
    loadWork();
  }

  function togglePlay() {
    if (!ps.work) return;
    if (video.paused || video.ended) {
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      video.pause();
    }
  }

  function toggleMute() {
    video.muted = !video.muted;
    muteBtn.classList.toggle('is-muted', video.muted);
    showControls();
  }

  function toggleFs() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (frame.requestFullscreen) {
      frame.requestFullscreen().catch(() => {});
    }
  }

  const SEEK_STEP = 5;    // ← → 每次快退/快进的秒数
  const SKIP_STEP = 10;   // 快退/快进按钮、J / L 键的秒数

  function mediaDuration() {
    const d = video.duration;
    if (isFinite(d) && d > 0) return d;
    return ps.work ? (ps.work.duration || 0) : 0;
  }

  function seekTo(t) {
    const d = mediaDuration();
    if (!d) return;
    t = clamp(t, 0, Math.max(0, d - 0.05));
    try { video.currentTime = t; } catch (e) { /* noop */ }
    setProgressUI(t, d);
  }

  function skip(delta) {
    if (!ps.work) return;
    seekTo((video.currentTime || 0) + delta);
    showControls();
  }

  /* 进度条拖动：按下/拖动立即跟手更新，拖动中节流跳转（约 10 次/秒），松手精确定位 */
  const drag = { target: 0, lastSeek: 0 };

  function ratioAt(e) {
    const r = progressEl.getBoundingClientRect();
    return r.width ? clamp((e.clientX - r.left) / r.width, 0, 1) : 0;
  }

  function dragPreview(e) {
    const d = mediaDuration();
    if (!d) return;
    const t = ratioAt(e) * d;
    drag.target = t;
    setProgressUI(t, d);
    const now = performance.now();
    if (now - drag.lastSeek > 100) {
      drag.lastSeek = now;
      try {
        if (typeof video.fastSeek === 'function') video.fastSeek(t);   // 先跳到最近关键帧，跟手更快
        else video.currentTime = t;
      } catch (err) {
        try { video.currentTime = t; } catch (err2) { /* noop */ }
      }
    }
  }

  /* 播放器事件 */
  video.addEventListener('play', () => {
    player.classList.remove('is-paused');
    player.classList.add('is-waiting');
  });
  video.addEventListener('playing', () => {
    player.classList.remove('is-waiting', 'is-paused');
    player.classList.add('is-playing');
    showControls();
  });
  video.addEventListener('waiting', () => {
    if (isOpen()) player.classList.add('is-waiting');
  });
  video.addEventListener('pause', () => {
    if (!isOpen()) return;
    player.classList.remove('is-playing', 'is-waiting', 'is-idle');
    frame.classList.remove('is-idle');
    if (!video.ended) player.classList.add('is-paused');
    clearTimeout(ps.idleTimer);
  });
  video.addEventListener('ended', () => {
    player.classList.remove('is-playing', 'is-waiting', 'is-idle');
    frame.classList.remove('is-idle');
    player.classList.add('is-paused');
    updateProgress();
  });
  video.addEventListener('timeupdate', updateProgress);
  video.addEventListener('progress', updateProgress);
  video.addEventListener('durationchange', updateProgress);
  video.addEventListener('error', () => {
    if (isOpen()) console.warn('[player] 视频加载失败：', ps.work && ps.work.video);
  });
  let lastPointerType = 'mouse';
  let idleAtDown = false;
  player.addEventListener('pointerdown', e => {
    lastPointerType = e.pointerType || 'mouse';
    idleAtDown = player.classList.contains('is-idle');
  }, true);

  // 鼠标点视频 = 播放/暂停；触屏在控制条隐藏时，第一下点击只唤出控制条，不误暂停
  video.addEventListener('click', () => {
    if (lastPointerType === 'touch' && idleAtDown) {
      idleAtDown = false;
      showControls();
      return;
    }
    togglePlay();
  });

  bigPlay.addEventListener('click', togglePlay);

  $('#player-ctrl').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'toggle') togglePlay();
    else if (act === 'back') skip(-SKIP_STEP);
    else if (act === 'fwd') skip(SKIP_STEP);
    else if (act === 'mute') toggleMute();
    else if (act === 'fs') toggleFs();
    else if (act === 'close') closePlayer();
    // 鼠标点完按钮后交还焦点，避免之后按空格又触发这个按钮
    if (e.detail > 0 && typeof btn.blur === 'function') btn.blur();
  });

  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));

  progressEl.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    ps.dragging = true;
    drag.lastSeek = 0;
    progressEl.classList.add('is-drag');
    frame.classList.remove('is-idle');
    player.classList.remove('is-idle');
    clearTimeout(ps.idleTimer);
    try { progressEl.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    dragPreview(e);
  });
  progressEl.addEventListener('pointermove', e => {
    if (!ps.dragging) return;
    e.preventDefault();
    dragPreview(e);
  });
  const endDrag = (e, commit) => {
    if (!ps.dragging) return;
    ps.dragging = false;
    progressEl.classList.remove('is-drag');
    try { progressEl.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
    if (commit !== false) seekTo(drag.target);      // 松手时精确落到目标时间点
    showControls();
  };
  progressEl.addEventListener('pointerup', e => endDrag(e, true));
  progressEl.addEventListener('pointercancel', e => endDrag(e, true));
  progressEl.addEventListener('lostpointercapture', e => { if (ps.dragging) endDrag(e, true); });
  progressEl.addEventListener('dragstart', e => e.preventDefault());

  /* 点击遮罩关闭 */
  player.addEventListener('pointerdown', e => {
    if (e.target === player) closePlayer();
  });
  /* 播放器内的任何操作都唤醒控制条 */
  player.addEventListener('pointermove', () => { if (isOpen()) showControls(); }, { passive: true });
  player.addEventListener('pointerdown', () => { if (isOpen()) showControls(); }, { passive: true });

  /* 键盘 */
  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); closePlayer(); return; }
    if (k === 'Tab') return;
    if (k === ' ' || k === 'Spacebar') {
      if (e.target && e.target.closest && e.target.closest('button')) return; // 让按钮原生响应
      e.preventDefault();
      togglePlay();
      return;
    }
    if (k === 'ArrowRight') { e.preventDefault(); if (e.shiftKey) step(1); else skip(SEEK_STEP); return; }
    if (k === 'ArrowLeft') { e.preventDefault(); if (e.shiftKey) step(-1); else skip(-SEEK_STEP); return; }
    if (k === 'ArrowUp') { e.preventDefault(); step(-1); return; }
    if (k === 'ArrowDown') { e.preventDefault(); step(1); return; }
    if (k === 'j' || k === 'J') { e.preventDefault(); skip(-SKIP_STEP); return; }
    if (k === 'l' || k === 'L') { e.preventDefault(); skip(SKIP_STEP); return; }
    if (k === 'Home') { e.preventDefault(); seekTo(0); return; }
    if (k === 'End') { e.preventDefault(); seekTo(mediaDuration() - 0.1); return; }
    if (k === 'm' || k === 'M') { e.preventDefault(); toggleMute(); return; }
    if (k === 'f' || k === 'F') { e.preventDefault(); toggleFs(); return; }
    showControls();
  });

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && isOpen()) layoutPlayer(ps.work);
  });

  window.addEventListener('resize', () => { if (isOpen()) layoutPlayer(ps.work); });

  /* ------------------------------------------------------------------
     “查看全部”
  ------------------------------------------------------------------ */
  function initMore() {
    $$('[data-more]').forEach(btn => {
      const cat = btn.dataset.more;
      const cfg = CATS[cat];
      const grid = cfg && document.getElementById(cfg.grid);
      if (!grid) return;
      const hidden = $$('.card.is-hidden', grid);
      const total = $$('.card', grid).length;
      if (!hidden.length) { btn.hidden = true; return; }
      btn.hidden = false;
      btn.textContent = `查看全部 ${total} 支`;
      btn.addEventListener('click', () => {
        hidden.forEach((c, i) => {
          c.classList.remove('is-hidden');
          c.style.setProperty('--d', Math.min(i, 8) * 50 + 'ms');
          io.observe(c);
        });
        btn.hidden = true;
      });
    });
  }

  /* ------------------------------------------------------------------
     导航 & 复制微信
  ------------------------------------------------------------------ */
  function initNav() {
    const nav = $('#nav');
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 30);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function initCopy() {
    const btn = $('#copy-wechat');
    if (!btn) return;
    const span = $('#copy-text');
    const hint = $('#copy-hint');
    const original = span.textContent;
    let timer = 0;
    btn.addEventListener('click', async () => {
      const ok = await copyText(btn.dataset.copy || '');
      if (!ok) return;
      clearTimeout(timer);
      btn.classList.add('is-copied');
      span.textContent = '已复制微信号';
      hint.textContent = '打开微信，添加朋友里粘贴搜索';
      timer = setTimeout(() => {
        btn.classList.remove('is-copied');
        span.textContent = original;
        hint.textContent = '点击复制微信号';
      }, 2200);
    });
  }

  /* ------------------------------------------------------------------
     启动
  ------------------------------------------------------------------ */
  function initHeroLoaded() {
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('is-loaded')));
  }

  renderClients();
  renderWorks();
  initMore();
  initNav();
  initCopy();
  observeReveals(document);
  initHeroLoaded();
})();
