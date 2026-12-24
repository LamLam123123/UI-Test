/* ==========================================================================
   BIO LANDING SECTION (SCROLL UP — 2 CỘT, NỀN TRONG SUỐT, KHÔNG ĐÈ ZING MP3)
   - Độc lập hoàn toàn, không chạm vào js/topbar.js hay Zing MP3 UI.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const zyoStage = document.getElementById('zyo-stage');
  const zyoBackdrop = document.getElementById('zyo-backdrop');
  const zyoCard = document.getElementById('zyo-card');
  const zyoAvatar = document.getElementById('zyo-avatar');
  const zyoName = document.getElementById('zyo-name');
  const zyoBio = document.getElementById('zyo-bio');
  const zyoViews = document.getElementById('zyo-views');
  const zyoDcTime = document.getElementById('zyo-dc-time');
  const zyoBackBtn = document.getElementById('zyo-back-btn');
  const scrollHintUp = document.getElementById('scroll-hint-up');
  if (!zyoStage) return;

  let hasVisitedZyo = false;

  let targetP = 0;   // 0 = màn chính, 1 = mở full Bio
  let currentP = 0;
  let synced = false;
  let lockZyoUntil = 0;
  let lockDownUntil = 0;

  function getScrollDist() {
    return Math.max(460, Math.round((window.innerHeight || 720) * 0.78));
  }

  function syncZyo() {
    const fpAv = document.getElementById('fp-avatar');
    const fpNm = document.getElementById('fp-name');
    const sbViews = document.getElementById('sb-views-count');
    if (zyoAvatar && fpAv && fpAv.src && zyoAvatar.src !== fpAv.src) zyoAvatar.src = fpAv.src;
    if (zyoName && fpNm && fpNm.textContent) zyoName.textContent = fpNm.textContent;
    if (zyoViews && sbViews && sbViews.textContent) zyoViews.textContent = sbViews.textContent;
    const zyoIntro = document.getElementById('zyo-intro-text');
    const introVal = window.LazerApp?.state?.introduce || localStorage.getItem('lazer_profile_introduce');
    if (zyoIntro && introVal && introVal.trim()) zyoIntro.textContent = introVal;
    if (zyoBio && window.PROFILE_BIO_CONFIG && Array.isArray(window.PROFILE_BIO_CONFIG.lines) && window.PROFILE_BIO_CONFIG.lines.length > 0) {
      zyoBio.textContent = window.PROFILE_BIO_CONFIG.lines[0];
    }
    synced = true;
  }

  function canStartZyo() {
    if (Date.now() < lockZyoUntil) return false;
    const splash = document.getElementById('splash-screen');
    if (splash && splash.style.display !== 'none' && !splash.classList.contains('leaving')) return false;
    if (document.body.classList.contains('sb-open') || document.body.classList.contains('panel-open')) return false;
    if (document.body.classList.contains('zing-open')) return false;
    if (document.body.classList.contains('activity-open')) return false;
    if (document.getElementById('lazer-ov')?.classList.contains('open')) return false;
    if (document.getElementById('auth-modal')?.classList.contains('open')) return false;
    if (document.getElementById('gallery-passkey-modal')?.classList.contains('open')) return false;
    return window.scrollY <= 4;
  }

    function forceCloseZyoImmediate() {
      targetP = 0;
      currentP = 0;
      synced = false;
      zyoStage.style.setProperty('--zyo-p', '0');
      document.documentElement.style.setProperty('--zyo-p', '0');
      zyoStage.classList.remove('interactive');
      document.body.classList.remove('zyo-open');
    }

    function applyProgress(p) {
      const clamped = Math.max(0, Math.min(1, p));
      zyoStage.style.setProperty('--zyo-p', clamped.toFixed(4));
      document.documentElement.style.setProperty('--zyo-p', clamped.toFixed(4));
      zyoStage.classList.toggle('interactive', clamped > 0.16);
      document.body.classList.toggle('zyo-open', clamped > 0.02);
      if (clamped > 0.02 && !synced) syncZyo();
      if (clamped > 0.35 && !hasVisitedZyo) {
        hasVisitedZyo = true;
        scrollHintUp?.classList.add('dismissed');
      }
      if (clamped === 0) synced = false;
    }

    function animateLoop() {
      // Tuyệt đối không cho Bio hiện cùng lúc với Zing MP3
      if (window.scrollY > 4 || document.body.classList.contains('zing-open')) {
        if (targetP > 0 || currentP > 0) {
          forceCloseZyoImmediate();
        }
        lockZyoUntil = Date.now() + 260;
      } else {
        const diff = targetP - currentP;
        if (Math.abs(diff) > 0.001) {
          currentP += diff * 0.17;
        } else {
          currentP = targetP;
        }
        applyProgress(currentP);
      }
      requestAnimationFrame(animateLoop);
    }
    requestAnimationFrame(animateLoop);

      window.addEventListener('wheel', (e) => {
        // Đang ở Zing MP3 (scrollY > 4) -> khóa hoàn toàn Bio
        if (window.scrollY > 4 || document.body.classList.contains('zing-open')) {
          if (targetP > 0 || currentP > 0) forceCloseZyoImmediate();
          lockZyoUntil = Date.now() + 260;
          return;
        }

        // Vừa đóng Bio về màn chính -> chặn ngắn để cú lăn dư không nhảy thẳng xuống Zing MP3
        if (Date.now() < lockDownUntil && e.deltaY > 0) {
          e.preventDefault();
          return;
        }

        // Đang mở hoặc đang đóng Bio
        if (targetP > 0.001 || currentP > 0.005) {
          e.preventDefault();
          if (window.scrollY !== 0) window.scrollTo(0, 0);

          if (e.deltaY > 0) {
            targetP = Math.max(0, targetP - e.deltaY / getScrollDist());
            if (targetP <= 0.01) {
              targetP = 0;
              lockDownUntil = Date.now() + 280;
            }
          } else if (e.deltaY < 0) {
            targetP = Math.min(1, targetP + (-e.deltaY) / getScrollDist());
          }
          return;
        }

          // Ở màn chính (scrollY === 0) và lăn chuột lên -> mở Bio dần
          if (e.deltaY < 0 && canStartZyo()) {
            e.preventDefault();
            syncZyo();
            targetP = Math.min(1, targetP + (-e.deltaY) / getScrollDist());
          }
        }, { passive: false });

      // Mobile touch progressive drag
      let touchLastY = null;
      let touchActive = false;

      window.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) {
          touchLastY = e.touches[0].clientY;
          touchActive = (targetP > 0.005 || canStartZyo()) && window.scrollY <= 4;
        }
      }, { passive: true });

      window.addEventListener('touchmove', (e) => {
        if (!touchActive || touchLastY === null || !e.touches || e.touches.length !== 1) return;
        if (window.scrollY > 4 || document.body.classList.contains('zing-open')) {
          forceCloseZyoImmediate();
          touchActive = false;
          return;
        }
        const curY = e.touches[0].clientY;
        const dy = curY - touchLastY;
        touchLastY = curY;

          if (targetP > 0.001 || (dy > 0 && canStartZyo())) {
            if (!synced) syncZyo();
            targetP = Math.max(0, Math.min(1, targetP + dy / getScrollDist()));
          }
        }, { passive: true });

      window.addEventListener('touchend', () => {
        touchLastY = null;
        touchActive = false;
        if (targetP > 0 && targetP < 0.35) {
          targetP = 0;
          lockDownUntil = Date.now() + 260;
        } else if (targetP >= 0.35 && targetP < 1) {
          targetP = 1;
        }
      }, { passive: true });

      function closeZyo() {
        targetP = 0;
        lockDownUntil = Date.now() + 220;
      }

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && targetP > 0) closeZyo();
      });

      zyoBackdrop?.addEventListener('click', closeZyo);
      zyoBackBtn?.addEventListener('click', closeZyo);
      scrollHintUp?.addEventListener('click', () => {
        if (canStartZyo()) {
          syncZyo();
          targetP = 1;
        }
      });

      // Cho phép mở Bio từ menu Sidebar bên trái
      window.openZyoBio = function () {
        if (window.scrollY > 4) window.scrollTo(0, 0);
        document.body.classList.remove('zing-open', 'activity-open');
        document.getElementById('activity-stage')?.classList.remove('open');
        syncZyo();
        targetP = 1;
      };

      window.addEventListener('scroll', () => {
        if (window.scrollY > 4) {
          if (targetP > 0 || currentP > 0) forceCloseZyoImmediate();
          lockZyoUntil = Date.now() + 260;
        }
      }, { passive: true });

      // Nghiêng nhẹ 3D khi rê chuột trên PC
      zyoCard?.addEventListener('mousemove', (e) => {
        const rect = zyoCard.getBoundingClientRect();
        const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -5;
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 5;
        zyoCard.style.setProperty('--zyo-rx', rx.toFixed(2) + 'deg');
        zyoCard.style.setProperty('--zyo-ry', ry.toFixed(2) + 'deg');
      });
      zyoCard?.addEventListener('mouseleave', () => {
        zyoCard.style.setProperty('--zyo-rx', '0deg');
        zyoCard.style.setProperty('--zyo-ry', '0deg');
      });

// Đồng hồ Discord Online
if (zyoDcTime) {
  function tickZyoDc() {
    const diff = Math.max(0, Math.floor(Date.now() / 1000));
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    zyoDcTime.textContent = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  tickZyoDc();
  setInterval(tickZyoDc, 1000);
}
});
