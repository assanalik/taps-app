---
name: telegram-mini-app-ux
description: Native iOS and Android UX guidelines for Telegram Mini Apps 2.0 (Bot API 8.0+), distilled from TelegramUI and official Mini Apps standards.
---

# Telegram Mini App 2.0 (Bot API 8.0+) UX & Engineering Guidelines

## 1. Viewport, Safe Areas & Full-Screen
- Always call `tg.ready()` and `tg.expand()` on boot; call `tg.requestFullscreen()` inside `try/catch` when supported (Bot API 8.0+).
- Always call `tg.disableVerticalSwipes()` when the app has scrollable sheets/tables/A4 previews so upward scrolling never accidentally collapses the Mini App.
- Respect dynamic safe-area CSS variables:
  - `padding-top: calc(var(--tg-safe-area-inset-top, 0px) + var(--tg-content-safe-area-inset-top, 0px))`
  - `padding-bottom: max(1rem, var(--tg-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))`
- Lock accidental double-tap zoom (`touch-action: manipulation;` + `font-size: 16px` on mobile inputs) and prevent horizontal overflow (`overflow-x: hidden`).

## 2. Touch Ergonomics & Bottom Sheets (TelegramUI Patterns)
- Every interactive tap target (button, tab, input, row action) MUST be `>= 44px` tall.
- Modals on `< 640px` viewports slide up as bottom sheets (`border-radius: 26px 26px 0 0`, `max-height: 90dvh`, scrollable body, safe bottom padding).
- Prefer segmented controls, steppers (`− / +`), searchable sheets, and horizontal swipe carousels over cramped desktop grids.

## 3. Native Telegram Controls & Haptics
- **HapticFeedback:** Use `impactOccurred('light')` on tabs/toggles, `impactOccurred('medium')` on primary actions, `notificationOccurred('success')` on save/export, `notificationOccurred('error')` on validation errors.
- **BackButton:** Show native `tg.BackButton` whenever a modal is open or user navigates away from the main screen; hide it on the root screen.
- **MainButton:** Sync primary screen CTA (e.g. «Сохранить профиль», «Скачать PDF (A4)») with `tg.MainButton` inside Telegram.
- **CloudStorage:** Sync lightweight preferences (`lang`, `role`, `slug`) to `tg.CloudStorage` with `localStorage` fallback.
- **Growth & Utility APIs:**
  - `tg.addToHomeScreen()` + `tg.checkHomeScreenStatus()` for 1-tap home-screen shortcut.
  - `tg.showScanQrPopup()` for instant QR business-card scanning (`?pro=<slug>`).
  - `tg.requestContact()` for free 1-tap phone verification (no SMS costs).
  - `tg.shareToStory()` / `https://t.me/share/url` for viral profile sharing.
- **WebView Downloads:** Never rely solely on `window.print()` inside Telegram WebView; generate binary `.pdf` (via `html2pdf.js`) / `.xlsx` (via SheetJS) and deliver via Web Share API (`navigator.share({ files })`), `tg.downloadFile`, or Blob download.
