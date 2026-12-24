/* ==========================================================================
   ACTIVITY HUB (SWIPE RIGHT)
   - Thời tiết Bắc Ninh (Open-Meteo, không cần API key)
   - PUBG Steam: Bami_RamRam (qua Cloudflare Worker giữ API key an toàn)
   - Thư viện Truyện (MangaDex search + ghim Firebase)
   - Thư viện Phim (thêm/xóa + ghim Firebase)
   - Độc lập hoàn toàn, không đụng js/topbar.js
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const stage = document.getElementById('activity-stage');
  const backdrop = document.getElementById('activity-backdrop');
  const hintBtn = document.getElementById('activity-hint-right');
  const backBtn = document.getElementById('act-back-btn');
  const settingsBtn = document.getElementById('act-settings-btn');
  const refreshBtn = document.getElementById('act-refresh-btn');
  if (!stage) return;

  const DEFAULT_CONFIG = {
    pubgName: 'Bami_RamRam',
    pubgPlatform: 'steam',
    cityName: 'Bắc Ninh, Việt Nam',
    lat: 21.1861,
    lon: 106.0763,
  };

  const MANGA_FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d2233"/><stop offset="100%" stop-color="#0f111a"/></linearGradient></defs><rect width="300" height="400" fill="url(#g)"/><text x="150" y="195" fill="rgba(255,255,255,0.45)" font-family="sans-serif" font-size="16" font-weight="700" text-anchor="middle">MANGA</text><text x="150" y="220" fill="rgba(255,255,255,0.28)" font-family="monospace" font-size="11" text-anchor="middle">No Cover</text></svg>'
  );
  const MOVIE_FALLBACK = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2a1f2d"/><stop offset="100%" stop-color="#11121a"/></linearGradient></defs><rect width="300" height="400" fill="url(#g)"/><text x="150" y="195" fill="rgba(255,255,255,0.45)" font-family="sans-serif" font-size="16" font-weight="700" text-anchor="middle">MOVIE</text><text x="150" y="220" fill="rgba(255,255,255,0.28)" font-family="monospace" font-size="11" text-anchor="middle">No Poster</text></svg>'
  );

  const DEFAULT_MANGA = [
    {
      id: 'sample_m1',
      title: 'Thêm truyện bạn đang đọc',
      progress: 'Bấm "+ Thêm truyện" hoặc tìm trực tiếp trên MangaDex',
      status: 'Đang đọc',
      cover: MANGA_FALLBACK,
      url: 'https://mangadex.org',
    },
  ];

  const DEFAULT_MOVIES = [
    {
      id: 'sample_v1',
      title: 'Thêm phim / anime đang xem',
      progress: 'Bấm "+ Thêm phim" để lưu lên Firebase',
      status: 'Đang xem',
      rating: '',
      cover: MOVIE_FALLBACK,
      url: '',
    },
  ];

  let isOpen = false;
  let pubgWorkerUrl = localStorage.getItem('activity_pubg_worker_url') || '';
  let mangaList = loadLocal('activity_manga_list', DEFAULT_MANGA);
  let movieList = loadLocal('activity_movie_list', DEFAULT_MOVIES);
  let skinList = loadLocal('activity_pubg_skins', []);
  let pubgStatTab = 'season';
  let lastPubgData = null;

  function loadLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveLocal(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) { }
  }

  function getDb() {
    return (window.LazerApp && window.LazerApp.db) || null;
  }

  function canOpen() {
    const splash = document.getElementById('splash-screen');
    if (splash && splash.style.display !== 'none' && !splash.classList.contains('leaving')) return false;
    if (document.body.classList.contains('sb-open') || document.body.classList.contains('panel-open')) return false;
    if (document.body.classList.contains('zing-open') || document.body.classList.contains('zyo-open')) return false;
    if (document.getElementById('lazer-ov')?.classList.contains('open')) return false;
    if (document.getElementById('auth-modal')?.classList.contains('open')) return false;
    return true;
  }

  function isAdmin() {
    return sessionStorage.getItem('lazer_admin_auth') === 'true';
  }

  function syncAdminUI() {
    document.body.classList.toggle('activity-admin', isAdmin());
  }

  function requireAdmin() {
    if (isAdmin()) return true;
    alert('Chỉ Admin (đã nhập mật khẩu) mới được chỉnh sửa mục Activity!');
    return false;
  }

  syncAdminUI();
  setInterval(syncAdminUI, 800);

  function openHub(tabName) {
    syncAdminUI();
    if (isOpen) {
      if (tabName) switchTab(tabName);
      return;
    }
    if (!canOpen()) return;
    isOpen = true;
    document.body.classList.add('activity-open');
    stage.classList.add('open');
    hintBtn?.classList.add('dismissed');
    if (tabName) switchTab(tabName);
    loadWeather();
    loadPubg();
    renderManga();
    renderMovies();
    renderSkins();
  }

  function closeHub() {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove('activity-open');
    stage.classList.remove('open');
    closeModal();
  }

  function switchTab(name) {
    document.querySelectorAll('.act-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === name);
    });
    document.querySelectorAll('.act-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `act-pane-${name}`);
    });
  }

  document.querySelectorAll('.act-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  hintBtn?.addEventListener('click', () => openHub('overview'));
  backBtn?.addEventListener('click', closeHub);
  backdrop?.addEventListener('click', closeHub);
  refreshBtn?.addEventListener('click', () => {
    loadWeather(true);
    loadPubg(true);
  });

  // ── Nút điều hướng mới trong Sidebar bên trái (thay Display Mode, Kênh Chat, Tạo một mẫu) ──
  function closeSidebarIfOpen() {
    document.body.classList.remove('sb-open');
    document.getElementById('sidebar-drawer')?.classList.remove('open');
    document.getElementById('sb-backdrop')?.classList.remove('open');
  }

  document.getElementById('sb-open-bio')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSidebarIfOpen();
    closeHub();
    if (typeof window.openZyoBio === 'function') window.openZyoBio();
  });

  document.getElementById('sb-open-music')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSidebarIfOpen();
    closeHub();
    const targetY = Math.max(420, Math.round(window.innerHeight * 0.95));
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  });

  document.getElementById('sb-open-activity')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSidebarIfOpen();
    openHub('overview');
  });

  // Phím tắt: ArrowRight để mở, Escape / ArrowLeft để đóng
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Escape' && isOpen) {
      const modal = document.getElementById('act-modal');
      if (modal?.classList.contains('open')) closeModal();
      else closeHub();
    } else if (e.key === 'ArrowRight' && !isOpen && window.scrollY <= 4 && canOpen()) {
      openHub('overview');
    } else if (e.key === 'ArrowLeft' && isOpen) {
      closeHub();
    }
  });

  // Trackpad horizontal swipe (deltaX)
  let wheelAccum = 0;
  let wheelTimer = null;
  window.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 4) return;
    if (isOpen && e.deltaX < -28) {
      closeHub();
      return;
    }
    if (!isOpen && window.scrollY <= 4 && canOpen() && e.deltaX > 0) {
      wheelAccum += e.deltaX;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { wheelAccum = 0; }, 220);
      if (wheelAccum > 65) {
        wheelAccum = 0;
        openHub('overview');
      }
    }
  }, { passive: true });

  // Kéo chuột ngang (click & drag trên PC) + vuốt ngang trên mobile
  let dStartX = null;
  let dStartY = null;
  let dActive = false;
  let dOpening = false;
  let dSuppressClick = false;
  const shell = stage.querySelector('.activity-shell');

  function isInteractiveTarget(el) {
    if (!el || !el.closest) return false;
    return !!el.closest('input, textarea, select, button, a, .music-popup-card, .act-media-card, .act-drawer-modal, .sidebar-drawer, .lazer-ov');
  }

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;
    if (!isOpen && (window.scrollY > 4 || !canOpen())) return;
    dStartX = e.clientX;
    dStartY = e.clientY;
    dActive = true;
    dOpening = !isOpen;
    dSuppressClick = false;
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    if (!dActive || dStartX === null || dStartY === null) return;
    const dx = e.clientX - dStartX;
    const dy = e.clientY - dStartY;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 18) {
      dActive = false;
      if (shell) shell.style.transform = '';
      stage.style.transition = '';
      stage.style.opacity = '';
      stage.style.visibility = '';
      return;
    }

    if (Math.abs(dx) > 14) {
      dSuppressClick = true;
      document.body.style.userSelect = 'none';
    }

    if (dOpening && dx < -18) {
      const p = Math.min(1, Math.abs(dx) / 220);
      stage.style.transition = 'none';
      stage.style.visibility = 'visible';
      stage.style.opacity = String(Math.min(1, p * 1.1));
      if (shell) shell.style.transform = `translateX(${Math.round((1 - p) * 90)}px) scale(${(0.95 + p * 0.05).toFixed(3)})`;
    } else if (!dOpening && dx > 18) {
      const p = Math.min(1, dx / 220);
      stage.style.transition = 'none';
      stage.style.opacity = String(Math.max(0, 1 - p * 0.9));
      if (shell) shell.style.transform = `translateX(${Math.round(p * 110)}px) scale(${(1 - p * 0.04).toFixed(3)})`;
    }
  }, { passive: true });

  function finishDrag(e) {
    if (!dActive) return;
    const dx = e && typeof e.clientX === 'number' && dStartX !== null ? (e.clientX - dStartX) : 0;
    const wasOpening = dOpening;
    dActive = false;
    dStartX = null;
    dStartY = null;
    document.body.style.userSelect = '';

    stage.style.transition = '';
    stage.style.opacity = '';
    stage.style.visibility = '';
    if (shell) shell.style.transform = '';

    if (wasOpening && dx < -70) {
      openHub('overview');
    } else if (!wasOpening && dx > 70) {
      closeHub();
    }
  }

  window.addEventListener('pointerup', finishDrag, { passive: true });
  window.addEventListener('pointercancel', finishDrag, { passive: true });
  window.addEventListener('click', (e) => {
    if (dSuppressClick) {
      dSuppressClick = false;
      if (e.target && e.target.closest && e.target.closest('#splash-screen')) return;
      e.stopPropagation();
    }
  }, true);

  /* ── 1. THỜI TIẾT BẮC NINH (OPEN-METEO) ───────────────────────── */
  const WEATHER_CODES = {
    0: ['☀️', 'Trời quang'],
    1: ['🌤️', 'Ít mây'],
    2: ['⛅', 'Mây rải rác'],
    3: ['☁️', 'Nhiều mây'],
    45: ['🌫️', 'Sương mù'],
    48: ['🌫️', 'Sương mù lạnh'],
    51: ['🌦️', 'Mưa phùn nhẹ'],
    53: ['🌦️', 'Mưa phùn'],
    55: ['🌧️', 'Mưa phùn dày'],
    61: ['🌧️', 'Mưa nhẹ'],
    63: ['🌧️', 'Mưa vừa'],
    65: ['🌧️', 'Mưa to'],
    80: ['🌦️', 'Mưa rào nhẹ'],
    81: ['🌧️', 'Mưa rào'],
    82: ['⛈️', 'Mưa rào mạnh'],
    95: ['⛈️', 'Dông'],
    96: ['⛈️', 'Dông kèm mưa đá'],
    99: ['⛈️', 'Dông mạnh'],
  };

  let weatherLoadedAt = 0;
  async function loadWeather(force = false) {
    if (!force && Date.now() - weatherLoadedAt < 10 * 60 * 1000) return;
    const iconEl = document.getElementById('act-w-icon');
    const tempEl = document.getElementById('act-w-temp');
    const descEl = document.getElementById('act-w-desc');
    const humEl = document.getElementById('act-w-hum');
    const windEl = document.getElementById('act-w-wind');
    const feelEl = document.getElementById('act-w-feel');
    const rangeEl = document.getElementById('act-w-range');

    try {
      const apiUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${DEFAULT_CONFIG.lat}&longitude=${DEFAULT_CONFIG.lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
        `&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&forecast_days=1`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error('Weather API lỗi');
      const data = await res.json();
      const cur = data.current || {};
      const [emoji, text] = WEATHER_CODES[cur.weather_code] || ['🌡️', 'Bình thường'];

      if (iconEl) iconEl.textContent = emoji;
      if (tempEl) tempEl.textContent = `${Math.round(cur.temperature_2m)}°C`;
      if (descEl) descEl.textContent = text;
      if (humEl) humEl.textContent = `${cur.relative_humidity_2m ?? '--'}%`;
      if (windEl) windEl.textContent = `${Math.round(cur.wind_speed_10m ?? 0)} km/h`;
      if (feelEl) feelEl.textContent = `${Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0)}°C`;
      if (rangeEl && data.daily?.temperature_2m_min && data.daily?.temperature_2m_max) {
        rangeEl.textContent = `${Math.round(data.daily.temperature_2m_min[0])}° – ${Math.round(data.daily.temperature_2m_max[0])}°C`;
      }
      weatherLoadedAt = Date.now();
    } catch (e) {
      if (descEl) descEl.textContent = 'Không tải được thời tiết';
    }
  }

  function updateBacNinhClock() {
    const el = document.getElementById('act-w-time');
    if (!el) return;
    try {
      const now = new Date();
      el.textContent = `${DEFAULT_CONFIG.cityName} • ${now.toLocaleTimeString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    } catch (_) { }
  }
  updateBacNinhClock();
  setInterval(updateBacNinhClock, 30000);

  /* ── 2. PUBG STEAM (Bami_RamRam qua Cloudflare Worker) ────────── */
  let pubgLoadedAt = 0;
  async function loadPubg(force = false) {
    const statusBoxes = document.querySelectorAll('.js-pubg-container');
    if (!statusBoxes.length) return;

    const cleanUrl = (pubgWorkerUrl || '').trim().replace(/\/+$/, '');
    if (!cleanUrl) {
      renderPubgPlaceholder('Chưa gắn URL Cloudflare Worker. Bấm nút ⚙ ở góc trên để dán URL Worker (code sẵn ở file cloudflare-worker/pubg-worker.js).');
      return;
    }

    if (!force && lastPubgData && Date.now() - pubgLoadedAt < 2 * 60 * 1000) {
      renderPubgData(lastPubgData);
      return;
    }

    renderPubgPlaceholder('Đang tải dữ liệu PUBG của Bami_RamRam...');
    try {
      const res = await fetch(
        `${cleanUrl}/pubg?name=${encodeURIComponent(DEFAULT_CONFIG.pubgName)}&platform=${DEFAULT_CONFIG.pubgPlatform}`
      );
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || `HTTP ${res.status}`);
      lastPubgData = json;
      pubgLoadedAt = Date.now();
      renderPubgData(json);
    } catch (err) {
      renderPubgPlaceholder(`Không tải được dữ liệu từ Worker: ${err.message}`);
    }
  }

  function renderPubgPlaceholder(msg) {
    document.querySelectorAll('.js-pubg-container, .js-pubg-full').forEach(box => {
      box.innerHTML = `<div class="act-pubg-notice">${escapeHtml(msg)}</div>`;
    });
  }

  function fmtSurvive(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function fmtRelativeTime(iso) {
    if (!iso) return '';
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    if (mins < 60) return `${mins} phút trước`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} giờ trước`;
    const days = Math.floor(hrs / 24);
    return `${days} ngày trước`;
  }

  function renderPubgData(data) {
    const st = (pubgStatTab === 'lifetime' ? data.lifetime : data.season) || data.season || data.lifetime;
    const rk = data.ranked;
    const sv = data.survival;
    const weapons = Array.isArray(data.topWeapons) ? data.topWeapons : [];
    const maps = Array.isArray(data.topMaps) ? data.topMaps : [];
    const mates = Array.isArray(data.topTeammates) ? data.topTeammates : [];
    const matches = Array.isArray(data.recentMatches) ? data.recentMatches : [];

    // Cập nhật meta survival level
    const svMeta = document.getElementById('act-pubg-survival-meta');
    if (svMeta) {
      svMeta.textContent = sv
        ? `Steam • Survival Lv.${sv.level} • ${st?.mode || 'SQUAD'}`
        : 'Steam • Đồng bộ live qua Cloudflare Worker';
    }

    // 1. Compact overview card
    const overviewStatsHtml = st ? `
      <div class="act-pubg-stats">
        <div class="act-pubg-stat"><div class="act-pubg-stat-v">${st.kd}</div><div class="act-pubg-stat-k">K/D</div></div>
        <div class="act-pubg-stat"><div class="act-pubg-stat-v">${st.winRate}%</div><div class="act-pubg-stat-k">Win Rate</div></div>
        <div class="act-pubg-stat"><div class="act-pubg-stat-v">${st.avgDamage}</div><div class="act-pubg-stat-k">Avg DMG</div></div>
        <div class="act-pubg-stat"><div class="act-pubg-stat-v">${st.rounds}</div><div class="act-pubg-stat-k">Trận (${st.wins}W)</div></div>
      </div>
    ` : `<div class="act-pubg-notice">Chưa có dữ liệu trận đấu.</div>`;

    const overviewMatchesHtml = matches.slice(0, 3).map(m => {
      const rankClass = m.rank === 1 ? 'top1' : (m.rank <= 10 ? 'top10' : '');
      return `
        <div class="act-match-row">
          <span class="act-match-rank ${rankClass}">#${m.rank || '-'}</span>
          <span><strong>${escapeHtml(m.map)}</strong> <span style="opacity:.6;font-size:11px;">${escapeHtml(m.mode)}</span></span>
          <span>${m.kills} kills</span>
          <span class="act-match-dmg" style="opacity:.75;">${m.damage} dmg</span>
          <span class="act-match-dmg" style="opacity:.6;font-size:11px;">${fmtSurvive(m.survived)}</span>
        </div>
      `;
    }).join('');

    document.querySelectorAll('.js-pubg-container').forEach(box => {
      box.innerHTML = overviewStatsHtml + (overviewMatchesHtml ? `<div class="act-match-list">${overviewMatchesHtml}</div>` : '');
    });

    // 2. Full OP.GG Style Dashboard in PUBG Tab
    const fullBox = document.getElementById('act-pubg-full-dashboard');
    if (!fullBox) return;

    const tierRaw = rk?.tier || 'Unranked';
    const tierClass = 'tier-' + tierRaw.toLowerCase();
    const tierLabel = rk?.tier ? `${rk.tier} ${rk.subTier || ''}`.trim() : 'Chưa có Rank';

    const rankPanel = `
      <div class="opgg-panel">
        <div class="opgg-panel-title"><span>Rank hiện tại</span><span style="opacity:.6;font-size:10.5px;">${escapeHtml(rk?.mode || 'RANKED')}</span></div>
        <div class="act-rank-showcase">
          <div class="act-rank-emblem ${tierClass}">${escapeHtml(tierRaw.slice(0, 3).toUpperCase())}</div>
          <div>
            <div class="act-rank-title">${escapeHtml(tierLabel)}</div>
            <div class="act-rank-rp">${rk?.rp ? `${rk.rp} RP` : 'Chưa đánh rank mùa này'}</div>
            ${rk?.bestTier ? `<div class="act-rank-sub">Cao nhất: ${escapeHtml(rk.bestTier)} ${escapeHtml(rk.bestSubTier || '')} (${rk.bestRp || 0} RP)</div>` : ''}
          </div>
        </div>
      </div>
    `;

    const maxKills = weapons.length ? Math.max(...weapons.map(w => w.kills)) : 1;
    const weaponsPanel = `
      <div class="opgg-panel">
        <div class="opgg-panel-title"><span>Vũ khí hàng đầu</span><span style="opacity:.6;font-size:10.5px;">Tiêu diệt</span></div>
        ${weapons.length ? weapons.slice(0, 5).map(w => `
          <div class="act-weapon-card">
            <div class="act-weapon-top">
              <span class="act-weapon-name">${escapeHtml(w.name)}</span>
              <span class="act-weapon-lv">Lv.${w.level}</span>
            </div>
            <div class="act-weapon-bar"><div class="act-weapon-bar-fill" style="width:${Math.max(8, Math.round((w.kills / maxKills) * 100))}%"></div></div>
            <div class="act-weapon-meta">
              <span><strong>${w.kills}</strong> kills</span>
              <span>HS ${w.headshotPct}%</span>
              <span>Xa nhất ${w.longestDefeat}m</span>
            </div>
          </div>
        `).join('') : `<div style="font-size:12px;opacity:.65;">Cập nhật file <code>cloudflare-worker/pubg-worker.js</code> mới lên Cloudflare để hiện vũ khí hàng đầu.</div>`}
      </div>
    `;

    const mapsPanel = `
      <div class="opgg-panel">
        <div class="opgg-panel-title"><span>Bản đồ gần đây</span><span style="opacity:.6;font-size:10.5px;">Thắng %</span></div>
        ${maps.length ? maps.map(mp => `
          <div class="opgg-map-row">
            <div><strong>${escapeHtml(mp.map)}</strong> <span style="opacity:.6;font-size:11px;">(${mp.rounds} trận)</span></div>
            <strong style="color:${mp.winRate > 0 ? '#55ff98' : '#fff'};font-family:var(--font-mono);">${mp.winRate}%</strong>
          </div>
        `).join('') : `<div style="font-size:12px;opacity:.6;">Chưa có dữ liệu bản đồ.</div>`}
      </div>
    `;

    const matesPanel = `
      <div class="opgg-panel">
        <div class="opgg-panel-title"><span>Đồng đội gần đây</span><span style="opacity:.6;font-size:10.5px;">Trận</span></div>
        ${mates.length ? mates.map(mt => `
          <div class="opgg-mate-row">
            <span>${escapeHtml(mt.name)}</span>
            <strong style="font-family:var(--font-mono);">${mt.count}</strong>
          </div>
        `).join('') : `<div style="font-size:12px;opacity:.6;">Chưa có dữ liệu đồng đội.</div>`}
      </div>
    `;

    const winPct = st?.winRate || 0;
    const top10Pct = st?.top10Rate || 0;
    const avgDist = matches.length
      ? (matches.reduce((s, m) => s + (m.distanceKm || 0), 0) / matches.length).toFixed(2)
      : '--';
    const avgSurv = matches.length
      ? fmtSurvive(matches.reduce((s, m) => s + (m.survived || 0), 0) / matches.length)
      : '--';

    const rankPills = matches.map(m => {
      const cls = m.rank === 1 ? 'top1' : (m.rank <= 10 ? 'top10' : '');
      const lbl = m.rank === 1 ? 'W' : String(m.rank || '-');
      return `<span class="opgg-pill ${cls}" title="${escapeHtml(m.map)} - ${m.kills} kills">${lbl}</span>`;
    }).join('');

    const summaryPanel = `
      <div class="opgg-panel">
        <div class="opgg-panel-title"><span>Thống kê (${pubgStatTab === 'lifetime' ? 'Toàn bộ' : 'Mùa hiện tại'})</span><span style="opacity:.6;font-size:10.5px;">${st?.rounds || 0} trận</span></div>
        <div class="opgg-summary-row">
          <div class="opgg-ring" style="--ring-win:${Math.min(100, winPct)}%;--ring-top10:${Math.min(100, top10Pct)}%;">
            <div class="opgg-ring-inner"><strong>${top10Pct}%</strong><span>Top 10</span></div>
          </div>
          <div class="opgg-kv-list">
            <div class="opgg-kv"><span>K/D</span><strong>${st?.kd ?? '--'}</strong></div>
            <div class="opgg-kv"><span>Sát thương</span><strong>${st?.avgDamage ?? '--'}</strong></div>
            <div class="opgg-kv"><span>Thắng %</span><strong>${winPct}%</strong></div>
            <div class="opgg-kv"><span>Headshot</span><strong>${st?.headshotPct ?? 0}%</strong></div>
            <div class="opgg-kv"><span>Quãng đường</span><strong>${avgDist} km</strong></div>
            <div class="opgg-kv"><span>Sinh tồn TB</span><strong>${avgSurv}</strong></div>
            <div class="opgg-kv"><span>Hạ gục</span><strong>${st?.kills ?? 0}</strong></div>
            <div class="opgg-kv"><span>Xa nhất</span><strong>${st?.longestKill ?? 0}m</strong></div>
          </div>
          <div>
            <div style="font-size:10px;opacity:.6;margin-bottom:5px;font-family:var(--font-mono);">THỨ HẠNG ${matches.length} TRẬN</div>
            <div class="opgg-rank-pills">${rankPills || '<span style="opacity:.5;font-size:11px;">Chưa có</span>'}</div>
          </div>
        </div>
      </div>
    `;

    const matchesListHtml = matches.length ? matches.map(m => {
      const cls = m.rank === 1 ? 'top1' : (m.rank <= 10 ? 'top10' : '');
      return `
        <div class="opgg-match-card ${cls}">
          <div>
            <div class="opgg-mc-rank">#${m.rank || '-'}${m.totalTeams ? `<small>/${m.totalTeams}</small>` : ''}</div>
            <div style="font-size:10px;opacity:.65;">${escapeHtml(fmtRelativeTime(m.createdAt))}</div>
          </div>
          <div class="opgg-mc-col">
            <strong>${escapeHtml(m.map)}</strong>
            <span>${escapeHtml(m.mode)}</span>
          </div>
          <div class="opgg-mc-col"><span>Hạ gục</span><strong>${m.kills}</strong></div>
          <div class="opgg-mc-col"><span>Sát thương</span><strong>${m.damage}</strong></div>
          <div class="opgg-mc-col opgg-mc-hide-sm"><span>Quãng đường</span><strong>${m.distanceKm ?? '--'} km</strong></div>
          <div class="opgg-mc-col opgg-mc-hide-sm"><span>Sinh tồn</span><strong>${fmtSurvive(m.survived)}</strong></div>
        </div>
      `;
    }).join('') : `<div class="act-pubg-notice">Chưa tải được lịch sử trận đấu. Hãy dán bản mới của <code>cloudflare-worker/pubg-worker.js</code> lên Cloudflare Worker rồi bấm làm mới ↻.</div>`;

    fullBox.innerHTML = `
      <div class="opgg-grid">
        <div class="opgg-col-left">
          ${rankPanel}
          ${weaponsPanel}
          ${mapsPanel}
          ${matesPanel}
        </div>
        <div class="opgg-col-right">
          ${summaryPanel}
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${matchesListHtml}
          </div>
        </div>
      </div>
    `;
  }

  document.getElementById('act-pubg-mode-switch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.act-mode-btn');
    if (!btn) return;
    pubgStatTab = btn.dataset.stat || 'season';
    document.querySelectorAll('#act-pubg-mode-switch .act-mode-btn').forEach(b => {
      b.classList.toggle('active', b === btn);
    });
    if (lastPubgData) renderPubgData(lastPubgData);
  });

  /* ── 3. RENDER TRUYỆN & PHIM ─────────────────────────────────── */
  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function renderManga() {
    const grids = document.querySelectorAll('.js-manga-grid');
    grids.forEach(grid => {
      const limit = Number(grid.dataset.limit) || 0;
      const list = limit > 0 ? mangaList.slice(0, limit) : mangaList;
      if (!list.length) {
        grid.innerHTML = `<div class="act-empty">Chưa có truyện nào. Bấm "+ Thêm truyện" để bắt đầu nhé!</div>`;
        return;
      }
      grid.innerHTML = list.map((item) => {
        const isSample = String(item.id || '').startsWith('sample_');
        return `
          <div class="act-media-card">
            <a class="act-media-cover-wrap" href="${escapeHtml(item.url || '#')}" target="${item.url ? '_blank' : '_self'}" rel="noopener noreferrer">
              <img class="act-media-cover" src="${escapeHtml(item.cover || MANGA_FALLBACK)}" alt="${escapeHtml(item.title)}" onerror="this.src='${MANGA_FALLBACK}'">
              <span class="act-media-status">${escapeHtml(item.status || 'Đang đọc')}</span>
            </a>
            ${!isSample ? `<button type="button" class="act-media-del" data-type="manga" data-id="${escapeHtml(item.id)}" title="Xóa">×</button>` : ''}
            <div class="act-media-info">
              <div class="act-media-title">${escapeHtml(item.title)}</div>
              <div class="act-media-sub">${escapeHtml(item.progress || '')}</div>
            </div>
          </div>
        `;
      }).join('');
    });
  }

  function renderMovies() {
    const grids = document.querySelectorAll('.js-movie-grid');
    grids.forEach(grid => {
      const limit = Number(grid.dataset.limit) || 0;
      const list = limit > 0 ? movieList.slice(0, limit) : movieList;
      if (!list.length) {
        grid.innerHTML = `<div class="act-empty">Chưa có phim nào. Bấm "+ Thêm phim" để thêm vào thư viện!</div>`;
        return;
      }
      grid.innerHTML = list.map((item) => {
        const isSample = String(item.id || '').startsWith('sample_');
        const subParts = [item.progress, item.rating ? `★ ${item.rating}` : ''].filter(Boolean).join(' • ');
        return `
          <div class="act-media-card">
            <a class="act-media-cover-wrap" href="${escapeHtml(item.url || '#')}" target="${item.url ? '_blank' : '_self'}" rel="noopener noreferrer">
              <img class="act-media-cover" src="${escapeHtml(item.cover || MOVIE_FALLBACK)}" alt="${escapeHtml(item.title)}" onerror="this.src='${MOVIE_FALLBACK}'">
              <span class="act-media-status">${escapeHtml(item.status || 'Đang xem')}</span>
            </a>
            ${!isSample ? `<button type="button" class="act-media-del" data-type="movie" data-id="${escapeHtml(item.id)}" title="Xóa">×</button>` : ''}
            <div class="act-media-info">
              <div class="act-media-title">${escapeHtml(item.title)}</div>
              <div class="act-media-sub">${escapeHtml(subParts)}</div>
            </div>
          </div>
        `;
      }).join('');
    });
  }

  function renderSkins() {
    const grids = document.querySelectorAll('.js-skins-grid');
    grids.forEach(grid => {
      if (!skinList.length) {
        grid.innerHTML = `<div class="act-empty" style="grid-column:1/-1;">API PUBG không công khai kho đồ skin. Bạn bấm <strong>+ Thêm skin</strong> để tự khoe các skin súng yêu thích của mình (lưu lên Firebase)!</div>`;
        return;
      }
      grid.innerHTML = skinList.map(sk => `
        <div class="act-skin-card rarity-${escapeHtml((sk.rarity || 'common').toLowerCase())}">
          ${sk.image ? `<img class="act-skin-img" src="${escapeHtml(sk.image)}" alt="${escapeHtml(sk.name)}" onerror="this.style.display='none'">` : ''}
          <button type="button" class="act-media-del" data-type="skin" data-id="${escapeHtml(sk.id)}" title="Xóa">×</button>
          <div class="act-skin-info">
            <div class="act-skin-name">${escapeHtml(sk.name)}</div>
            <div class="act-skin-sub">${escapeHtml(sk.weapon || '')}${sk.rarity ? ' • ' + escapeHtml(sk.rarity) : ''}</div>
          </div>
        </div>
      `).join('');
    });
  }

  stage.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.act-media-del');
    if (!delBtn) return;
    e.preventDefault();
    e.stopPropagation();
    if (!requireAdmin()) return;
    const type = delBtn.dataset.type;
    const id = delBtn.dataset.id;
    if (!confirm('Xóa mục này khỏi thư viện?')) return;
    if (type === 'manga') {
      mangaList = mangaList.filter(x => x.id !== id);
      saveLocal('activity_manga_list', mangaList);
      const db = getDb();
      if (db) db.ref('activity/manga').set(mangaList).catch(() => { });
      renderManga();
    } else if (type === 'skin') {
      skinList = skinList.filter(x => x.id !== id);
      saveLocal('activity_pubg_skins', skinList);
      const db = getDb();
      if (db) db.ref('activity/pubgSkins').set(skinList).catch(() => { });
      renderSkins();
    } else {
      movieList = movieList.filter(x => x.id !== id);
      saveLocal('activity_movie_list', movieList);
      const db = getDb();
      if (db) db.ref('activity/movies').set(movieList).catch(() => { });
      renderMovies();
    }
  });

  /* ── 4. MODAL THÊM TRUYỆN / PHIM / CẤU HÌNH WORKER ─────────────── */
  const modal = document.getElementById('act-modal');
  const modalTitle = document.getElementById('act-modal-title');
  const modalBody = document.getElementById('act-modal-body');
  const modalClose = document.getElementById('act-modal-close');

  function closeModal() {
    modal?.classList.remove('open');
  }
  modalClose?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  document.querySelectorAll('.js-add-manga').forEach(btn => {
    btn.addEventListener('click', openAddMangaModal);
  });
  document.querySelectorAll('.js-add-movie').forEach(btn => {
    btn.addEventListener('click', openAddMovieModal);
  });
  document.querySelectorAll('.js-add-skin').forEach(btn => {
    btn.addEventListener('click', openAddSkinModal);
  });
  settingsBtn?.addEventListener('click', openSettingsModal);

  function openAddSkinModal() {
    if (!requireAdmin()) return;
    if (!modal || !modalBody || !modalTitle) return;
    modalTitle.textContent = 'Thêm skin súng PUBG';
    modalBody.innerHTML = `
      <div class="act-field">
        <label>Tên skin *</label>
        <input id="sk-name" class="act-input" placeholder="VD: Beryl M762 - Azure Dragon">
      </div>
      <div class="act-row-2">
        <div class="act-field">
          <label>Loại súng</label>
          <input id="sk-weapon" class="act-input" placeholder="VD: M416, Beryl M762, UMP45...">
        </div>
        <div class="act-field">
          <label>Độ hiếm</label>
          <select id="sk-rarity" class="act-select">
            <option value="Progressive">Progressive (Nâng cấp)</option>
            <option value="Contraband">Contraband (Vàng)</option>
            <option value="Elite">Elite (Tím)</option>
            <option value="Rare">Rare (Xanh)</option>
            <option value="Common">Common (Thường)</option>
          </select>
        </div>
      </div>
      <div class="act-field">
        <label>Link ảnh skin (Catbox / Imgur / direct URL)</label>
        <input id="sk-image" class="act-input" placeholder="https://...">
      </div>
      <div class="act-modal-actions">
        <button type="button" class="act-btn-ghost" id="act-cancel-btn">Hủy</button>
        <button type="button" class="act-btn-primary" id="act-save-skin-btn">Lưu skin</button>
      </div>
    `;
    modal.classList.add('open');

    document.getElementById('act-cancel-btn')?.addEventListener('click', closeModal);
    document.getElementById('act-save-skin-btn')?.addEventListener('click', () => {
      const name = document.getElementById('sk-name').value.trim();
      if (!name) return;
      const item = {
        id: 'sk_' + Date.now(),
        name,
        weapon: document.getElementById('sk-weapon').value.trim(),
        rarity: document.getElementById('sk-rarity').value,
        image: document.getElementById('sk-image').value.trim(),
      };
      skinList = [item, ...skinList];
      saveLocal('activity_pubg_skins', skinList);
      const db = getDb();
      if (db) db.ref('activity/pubgSkins').set(skinList).catch(() => { });
      renderSkins();
      closeModal();
    });
  }

  function openAddMangaModal() {
    if (!requireAdmin()) return;
    if (!modal || !modalBody || !modalTitle) return;
    modalTitle.textContent = 'Thêm truyện (MangaDex)';
    modalBody.innerHTML = `
      <div class="act-field">
        <label>Tìm nhanh trên MangaDex</label>
        <div class="act-search-row">
          <input id="md-search-inp" class="act-input" placeholder="VD: One Piece, Frieren, Berserk...">
          <button type="button" id="md-search-btn" class="act-btn-ghost">Tìm</button>
        </div>
        <div id="md-search-results" class="act-search-results"></div>
      </div>
      <div class="act-field">
        <label>Tên truyện *</label>
        <input id="m-title" class="act-input" placeholder="Tên truyện">
      </div>
      <div class="act-row-2">
        <div class="act-field">
          <label>Tiến độ / Chapter</label>
          <input id="m-progress" class="act-input" placeholder="VD: Chap 120">
        </div>
        <div class="act-field">
          <label>Trạng thái</label>
          <select id="m-status" class="act-select">
            <option value="Đang đọc">Đang đọc</option>
            <option value="Hoàn thành">Hoàn thành</option>
            <option value="Tạm dừng">Tạm dừng</option>
            <option value="Sẽ đọc">Sẽ đọc</option>
          </select>
        </div>
      </div>
      <div class="act-field">
        <label>Link ảnh bìa</label>
        <input id="m-cover" class="act-input" placeholder="https://...">
      </div>
      <div class="act-field">
        <label>Link đọc (MangaDex / khác)</label>
        <input id="m-url" class="act-input" placeholder="https://mangadex.org/title/...">
      </div>
      <div class="act-modal-actions">
        <button type="button" class="act-btn-ghost" id="act-cancel-btn">Hủy</button>
        <button type="button" class="act-btn-primary" id="act-save-manga-btn">Lưu truyện</button>
      </div>
    `;
    modal.classList.add('open');

    document.getElementById('act-cancel-btn')?.addEventListener('click', closeModal);
    document.getElementById('md-search-btn')?.addEventListener('click', runMangaDexSearch);
    document.getElementById('md-search-inp')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runMangaDexSearch();
    });

    document.getElementById('act-save-manga-btn')?.addEventListener('click', () => {
      const title = document.getElementById('m-title').value.trim();
      if (!title) return;
      const item = {
        id: 'm_' + Date.now(),
        title,
        progress: document.getElementById('m-progress').value.trim(),
        status: document.getElementById('m-status').value,
        cover: document.getElementById('m-cover').value.trim() || MANGA_FALLBACK,
        url: document.getElementById('m-url').value.trim(),
      };
      mangaList = [item, ...mangaList.filter(x => !String(x.id || '').startsWith('sample_'))];
      saveLocal('activity_manga_list', mangaList);
      const db = getDb();
      if (db) db.ref('activity/manga').set(mangaList).catch(() => { });
      renderManga();
      closeModal();
    });
  }

  async function runMangaDexSearch() {
    const q = (document.getElementById('md-search-inp')?.value || '').trim();
    const resBox = document.getElementById('md-search-results');
    if (!q || !resBox) return;
    resBox.innerHTML = `<div style="font-size:12px;opacity:.7;padding:4px;">Đang tìm trên MangaDex...</div>`;

    try {
      const cleanWorker = (pubgWorkerUrl || '').trim().replace(/\/+$/, '');
      let results = [];
      if (cleanWorker) {
        const r = await fetch(`${cleanWorker}/mangadex/search?q=${encodeURIComponent(q)}`);
        const j = await r.json();
        results = j.results || [];
      } else {
        const r = await fetch(
          `https://api.mangadex.org/manga?title=${encodeURIComponent(q)}&limit=6&includes[]=cover_art&order[relevance]=desc`
        );
        const j = await r.json();
        results = (j.data || []).map(item => {
          const t = item.attributes?.title || {};
          const title = t.en || t.vi || Object.values(t)[0] || 'Untitled';
          const cov = (item.relationships || []).find(rel => rel.type === 'cover_art');
          const fn = cov?.attributes?.fileName || '';
          return {
            title,
            lastChapter: item.attributes?.lastChapter || '',
            coverUrl: fn ? `https://uploads.mangadex.org/covers/${item.id}/${fn}.256.jpg` : '',
            url: `https://mangadex.org/title/${item.id}`,
          };
        });
      }

      if (!results.length) {
        resBox.innerHTML = `<div style="font-size:12px;opacity:.7;padding:4px;">Không tìm thấy truyện phù hợp.</div>`;
        return;
      }

      resBox.innerHTML = results.map((it, i) => `
        <div class="act-search-item" data-idx="${i}">
          <img src="${escapeHtml(it.coverUrl || MANGA_FALLBACK)}" onerror="this.src='${MANGA_FALLBACK}'" alt="">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</div>
            <div style="font-size:10.5px;opacity:.65;">${it.lastChapter ? 'Last chap: ' + escapeHtml(it.lastChapter) : 'MangaDex'}</div>
          </div>
        </div>
      `).join('');

      resBox.querySelectorAll('.act-search-item').forEach(row => {
        row.addEventListener('click', () => {
          const pick = results[Number(row.dataset.idx)];
          if (!pick) return;
          document.getElementById('m-title').value = pick.title || '';
          document.getElementById('m-progress').value = pick.lastChapter ? `Chap ${pick.lastChapter}` : '';
          document.getElementById('m-cover').value = pick.coverUrl || '';
          document.getElementById('m-url').value = pick.url || '';
        });
      });
    } catch (e) {
      resBox.innerHTML = `<div style="font-size:12px;color:#ffb4b4;padding:4px;">Lỗi tìm MangaDex (gắn Cloudflare Worker sẽ ổn định hơn): ${escapeHtml(e.message)}</div>`;
    }
  }

  function openAddMovieModal() {
    if (!requireAdmin()) return;
    if (!modal || !modalBody || !modalTitle) return;
    modalTitle.textContent = 'Thêm phim / series / anime';
    modalBody.innerHTML = `
      <div class="act-field">
        <label>Tên phim *</label>
        <input id="v-title" class="act-input" placeholder="VD: Interstellar, Arcane, One Piece...">
      </div>
      <div class="act-row-2">
        <div class="act-field">
          <label>Tiến độ / Tập</label>
          <input id="v-progress" class="act-input" placeholder="VD: Tập 5/12 hoặc Full">
        </div>
        <div class="act-field">
          <label>Điểm (VD: 9/10)</label>
          <input id="v-rating" class="act-input" placeholder="9/10">
        </div>
      </div>
      <div class="act-field">
        <label>Trạng thái</label>
        <select id="v-status" class="act-select">
          <option value="Đang xem">Đang xem</option>
          <option value="Đã xem">Đã xem</option>
          <option value="Muốn xem">Muốn xem</option>
        </select>
      </div>
      <div class="act-field">
        <label>Link poster / ảnh bìa</label>
        <input id="v-cover" class="act-input" placeholder="https://...">
      </div>
      <div class="act-field">
        <label>Link phim / trailer (tùy chọn)</label>
        <input id="v-url" class="act-input" placeholder="https://...">
      </div>
      <div class="act-modal-actions">
        <button type="button" class="act-btn-ghost" id="act-cancel-btn">Hủy</button>
        <button type="button" class="act-btn-primary" id="act-save-movie-btn">Lưu phim</button>
      </div>
    `;
    modal.classList.add('open');

    document.getElementById('act-cancel-btn')?.addEventListener('click', closeModal);
    document.getElementById('act-save-movie-btn')?.addEventListener('click', () => {
      const title = document.getElementById('v-title').value.trim();
      if (!title) return;
      const item = {
        id: 'v_' + Date.now(),
        title,
        progress: document.getElementById('v-progress').value.trim(),
        rating: document.getElementById('v-rating').value.trim(),
        status: document.getElementById('v-status').value,
        cover: document.getElementById('v-cover').value.trim() || MOVIE_FALLBACK,
        url: document.getElementById('v-url').value.trim(),
      };
      movieList = [item, ...movieList.filter(x => !String(x.id || '').startsWith('sample_'))];
      saveLocal('activity_movie_list', movieList);
      const db = getDb();
      if (db) db.ref('activity/movies').set(movieList).catch(() => { });
      renderMovies();
      closeModal();
    });
  }

  function openSettingsModal() {
    if (!requireAdmin()) return;
    if (!modal || !modalBody || !modalTitle) return;
    modalTitle.textContent = 'Cài đặt PUBG & MangaDex Proxy';
    modalBody.innerHTML = `
      <div class="act-pubg-notice">
        Nhân vật PUBG: <strong>Bami_RamRam</strong> (Steam).<br>
        Dán URL <strong>Cloudflare Worker</strong> (từ file <code>cloudflare-worker/pubg-worker.js</code>) để web lấy K/D, Win Rate, trận gần nhất và ảnh bìa MangaDex mà <strong>không bị lộ PUBG API Key</strong>.
      </div>
      <div class="act-field">
        <label>Cloudflare Worker URL</label>
        <input id="act-worker-url" class="act-input" placeholder="https://duonglam-activity.tenban.workers.dev" value="${escapeHtml(pubgWorkerUrl)}">
      </div>
      <div class="act-modal-actions">
        <button type="button" class="act-btn-ghost" id="act-cancel-btn">Đóng</button>
        <button type="button" class="act-btn-primary" id="act-save-worker-btn">Lưu & Tải lại</button>
      </div>
    `;
    modal.classList.add('open');

    document.getElementById('act-cancel-btn')?.addEventListener('click', closeModal);
    document.getElementById('act-save-worker-btn')?.addEventListener('click', () => {
      pubgWorkerUrl = (document.getElementById('act-worker-url').value || '').trim().replace(/\/+$/, '');
      localStorage.setItem('activity_pubg_worker_url', pubgWorkerUrl);
      const db = getDb();
      if (db) db.ref('activity/pubgWorkerUrl').set(pubgWorkerUrl).catch(() => { });
      closeModal();
      loadPubg(true);
    });
  }

  /* ── 5. ĐỒNG BỘ FIREBASE ─────────────────────────────────────── */
  setTimeout(() => {
    const db = getDb();
    if (!db) return;
    db.ref('activity/pubgWorkerUrl').on('value', (snap) => {
      if (snap.exists() && typeof snap.val() === 'string') {
        pubgWorkerUrl = snap.val().trim();
        localStorage.setItem('activity_pubg_worker_url', pubgWorkerUrl);
        if (isOpen) loadPubg(true);
      }
    });
    db.ref('activity/manga').on('value', (snap) => {
      if (snap.exists() && Array.isArray(snap.val()) && snap.val().length > 0) {
        mangaList = snap.val();
        saveLocal('activity_manga_list', mangaList);
        renderManga();
      }
    });
    db.ref('activity/movies').on('value', (snap) => {
      if (snap.exists() && Array.isArray(snap.val()) && snap.val().length > 0) {
        movieList = snap.val();
        saveLocal('activity_movie_list', movieList);
        renderMovies();
      }
    });
    db.ref('activity/pubgSkins').on('value', (snap) => {
      if (snap.exists() && Array.isArray(snap.val())) {
        skinList = snap.val();
        saveLocal('activity_pubg_skins', skinList);
        renderSkins();
      }
    });
  }, 800);

  renderManga();
  renderMovies();
  renderSkins();
});
