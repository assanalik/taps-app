# taps — Стандарты сделок, Биржа 0%, Генерация документов РК и Admin CRM

Продуктовая веб-платформа и **Telegram Mini App** (`@taps_kz_bot`) для фрилансеров, команд и бизнеса Казахстана.

- **Живой сайт (GitHub Pages):** https://assanalik.github.io/taps-app/
- **Admin CRM (только для администраторов `profiles.is_admin = true`):** https://assanalik.github.io/taps-app/admin.html
- **Режим демо-просмотра (с фиктивными данными):** https://assanalik.github.io/taps-app/?demo=1

## Основные модули

1. **Авторизация и онбординг (`index.html`, `js/backend.js`, `supabase/functions/telegram-auth/index.ts`)**
   - Telegram Mini App (автоматический вход по `initData` с проверкой HMAC-SHA256) + Web Login Widget + Google OAuth + Email OTP.
   - Неразрушающее автозаполнение профиля (`first_name`, `last_name`, `telegram_username`, `telegram_url`, `lang`) без перезаписи уже заполненных полей.
   - Защита от случайного сворачивания Telegram Mini App при скролле (`tg.disableVerticalSwipes()` + `overscroll-behavior-y: contain`).
2. **Генерация документов (`js/documents.js`, `index.html`)**
   - **Счёт на оплату 1С (A4)**, **АВР (Форма Р-1)** и **Конструктор договоров taps** (выбор направления → базовые регламенты taps → углублённые чекбоксы → свои регламенты).
   - Выпадающий список КНП, блок понимания валюты (`KZT ₸`) и статуса НДС (`Без НДС` / `12%` / `16%`).
   - Автомасштабирование A4 под ширину мобильного экрана («По экрану» / «100%»), экспорт в **PDF / Печать**, **Скачать A4 (.html)** и **Excel (.xlsx)**.
   - Отдельная кнопка **«Инструкция по ЭСФ»** с копированием полей для `esf.gov.kz`.
3. **CRM сделок и реквизиты ИП / ТОО**
   - Канбан (`В работе` / `Скоро оплата` / `Оплачено`), список, ежемесячное ведение (MRR) и справочный расчёт налогов по выбранному режиму (`Упрощёнка 3%`, `СНР 4%`, `ОУР 10% / 20%`).
   - Раздельный **Личный профиль** (вверху меню, полное ФИО без обрезки, контакты Telegram/Instagram) и приватный раздел **Реквизиты ИП / ТОО** (защищён RLS).
4. **Admin CRM (`admin.html`, `js/admin.js`, `supabase/functions/admin-crm/index.ts`)**
   - Серверная проверка прав администратора (`profiles.is_admin = true` через Bearer JWT).
   - Реальный список пользователей из Supabase, управление подписками (`free` / `basic` / `pro` / `business` + срок действия + отключение), счётчики и детализация сделок/заказов по каждому пользователю, неизменяемый журнал действий (`public.admin_audit_logs`).

## Архитектура и безопасность

- **Единый источник истины:** Supabase (`public.profiles`, `public.requisites`, `public.cases`, `public.deals`, `public.orders`, `public.order_applications`, `public.reviews`, `public.standard_approvals`, `public.admin_audit_logs`).
- **Мок-данные изолированы:** в продакшене (когда задан `SUPABASE_URL` и нет `?demo=1`) состояние стартует полностью чистым.
- **Секреты не хранятся в репозитории:** `js/config.js` содержит только публичный `SUPABASE_URL`, `sb_publishable_...` ключ и имя бота `@taps_kz_bot`. `TELEGRAM_BOT_TOKEN` и `SUPABASE_SERVICE_ROLE_KEY` находятся исключительно в Supabase Secrets.
- **Автодеплой:** `.github/workflows/static.yml` автоматически публикует `main` на GitHub Pages.
