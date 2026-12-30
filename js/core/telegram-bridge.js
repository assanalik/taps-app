/* ==========================================================================
   taps — Telegram Mini App 2.0 (Bot API 8.0+) Native Bridge
   Graceful fallback for standard desktop/mobile browsers outside Telegram.
   Features:
   - Full-screen init, disableVerticalSwipes, header/bg sync, CSS safe areas
   - initDataUnsafe.user auto-fill + CloudStorage sync (lang / role / slug)
   - HapticFeedback wrapper (window.tapsHaptic)
   - Native BackButton & MainButton sync
   - addToHomeScreen() shortcut check & trigger
   - Built-in QR scanner (showScanQrPopup) & Telegram Share / shareToStory
   - 1-tap free phone verification (requestContact)
   ========================================================================== */

(function () {
  const tg = (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  const isTelegram = Boolean(tg && tg.initData);

  function safe(fn) {
    try { return fn(); } catch (_) { return undefined; }
  }

  /* 1. Safe-area CSS variables sync */
  function syncSafeAreas() {
    if (!tg) return;
    const root = document.documentElement;
    const sa = tg.safeAreaInset || {};
    const csa = tg.contentSafeAreaInset || {};
    root.style.setProperty('--tg-safe-area-inset-top', `${sa.top || 0}px`);
    root.style.setProperty('--tg-safe-area-inset-bottom', `${sa.bottom || 0}px`);
    root.style.setProperty('--tg-content-safe-area-inset-top', `${csa.top || 0}px`);
    root.style.setProperty('--tg-content-safe-area-inset-bottom', `${csa.bottom || 0}px`);
  }

  /* 2. Init & Full-Screen (Bot API 8.0+) */
  if (tg) {
    safe(() => tg.ready());
    safe(() => tg.expand());
    safe(() => {
      if (isTelegram && typeof tg.requestFullscreen === 'function' && window.innerWidth < 768) {
        tg.requestFullscreen();
      }
    });
    safe(() => { if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#F4F8FF'); });
    safe(() => { if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#F4F8FF'); });
    safe(() => { if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes(); });
    syncSafeAreas();
    safe(() => tg.onEvent && tg.onEvent('safeAreaChanged', syncSafeAreas));
    safe(() => tg.onEvent && tg.onEvent('contentSafeAreaChanged', syncSafeAreas));
  }

  /* 3. HapticFeedback wrapper */
  function haptic(type) {
    if (!tg || !tg.HapticFeedback) return;
    safe(() => {
      if (type === 'success' || type === 'error' || type === 'warning') {
        tg.HapticFeedback.notificationOccurred(type);
      } else if (type === 'selection') {
        tg.HapticFeedback.selectionChanged();
      } else {
        tg.HapticFeedback.impactOccurred(type === 'medium' || type === 'heavy' ? type : 'light');
      }
    });
  }

  /* 4. CloudStorage sync with localStorage fallback */
  const cloud = {
    set(key, value) {
      const str = String(value ?? '');
      safe(() => localStorage.setItem('taps_cloud_' + key, str));
      if (isTelegram && tg.CloudStorage && typeof tg.CloudStorage.setItem === 'function') {
        safe(() => tg.CloudStorage.setItem(key, str));
      }
    },
    get(key) {
      return new Promise((resolve) => {
        if (isTelegram && tg.CloudStorage && typeof tg.CloudStorage.getItem === 'function') {
          try {
            tg.CloudStorage.getItem(key, (err, val) => {
              if (!err && val) resolve(val);
              else resolve(safe(() => localStorage.getItem('taps_cloud_' + key)) || '');
            });
            return;
          } catch (_) {}
        }
        resolve(safe(() => localStorage.getItem('taps_cloud_' + key)) || '');
      });
    }
  };

  /* 5. Native BackButton management */
  let backHandler = null;
  function setBackButton(visible, onClick) {
    if (!isTelegram || !tg.BackButton) return;
    safe(() => {
      if (backHandler && typeof tg.BackButton.offClick === 'function') {
        tg.BackButton.offClick(backHandler);
      }
      if (visible && typeof onClick === 'function') {
        backHandler = () => { haptic('light'); onClick(); };
        tg.BackButton.onClick(backHandler);
        tg.BackButton.show();
      } else {
        backHandler = null;
        tg.BackButton.hide();
      }
    });
  }

  /* 6. Native MainButton management */
  let mainHandler = null;
  function setMainButton(text, onClick) {
    if (!isTelegram || !tg.MainButton) return;
    safe(() => {
      if (mainHandler && typeof tg.MainButton.offClick === 'function') {
        tg.MainButton.offClick(mainHandler);
      }
      if (text && typeof onClick === 'function') {
        mainHandler = () => { haptic('medium'); onClick(); };
        tg.MainButton.setParams({ text, color: '#1877F2', text_color: '#FFFFFF', is_active: true, is_visible: true });
        tg.MainButton.onClick(mainHandler);
        tg.MainButton.show();
      } else {
        mainHandler = null;
        tg.MainButton.hide();
      }
    });
  }

  /* 7. Home Screen Shortcut (Bot API 8.0+) */
  function checkHomeScreen(cb) {
    if (!isTelegram || typeof tg.checkHomeScreenStatus !== 'function') {
      if (cb) cb('unsupported');
      return;
    }
    safe(() => tg.checkHomeScreenStatus((status) => { if (cb) cb(status); }));
  }

  function addToHomeScreen() {
    haptic('medium');
    if (isTelegram && typeof tg.addToHomeScreen === 'function') {
      safe(() => tg.addToHomeScreen());
      return true;
    }
    return false;
  }

  /* 8. Built-in QR Scanner (showScanQrPopup) */
  function scanQr(onResult) {
    haptic('light');
    if (isTelegram && typeof tg.showScanQrPopup === 'function') {
      safe(() => {
        tg.showScanQrPopup({ text: 'Наведите камеру на QR-визитку специалиста taps' }, (text) => {
          if (text) {
            haptic('success');
            if (typeof onResult === 'function') onResult(text);
            return true; // closes popup
          }
          return false;
        });
      });
      return true;
    }
    return false;
  }

  /* 9. Share Profile in Telegram (t.me/share/url + shareToStory) */
  function shareProfile(url, title) {
    haptic('light');
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title || 'Мой профиль и портфолио в taps')}`;
    if (isTelegram && typeof tg.openTelegramLink === 'function') {
      safe(() => tg.openTelegramLink(shareUrl));
      return;
    }
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  }

  /* 10. Free 1-tap Phone Verification (requestContact) */
  function requestPhoneContact(onDone) {
    haptic('medium');
    if (isTelegram && typeof tg.requestContact === 'function') {
      safe(() => {
        tg.requestContact((ok, ev) => {
          if (ok) {
            haptic('success');
            const phone = ev?.responseUnsafe?.contact?.phone_number || '';
            if (typeof onDone === 'function') onDone(true, phone);
          } else {
            if (typeof onDone === 'function') onDone(false, '');
          }
        });
      });
      return true;
    }
    return false;
  }

  /* 11. Extract Telegram user for non-destructive prefill */
  function getTelegramUser() {
    return (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user : null;
  }

  window.tapsHaptic = haptic;
  window.TAPS_TG = {
    isTelegram,
    raw: tg,
    haptic,
    cloud,
    setBackButton,
    setMainButton,
    checkHomeScreen,
    addToHomeScreen,
    scanQr,
    shareProfile,
    requestPhoneContact,
    getTelegramUser
  };

  /* Global lightweight haptic tap on interactive controls inside Telegram */
  if (isTelegram) {
    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button, a') : null;
      if (btn) haptic('light');
    }, { passive: true });
  }
})();
