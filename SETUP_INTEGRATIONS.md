# Пошаговое подключение Supabase, Telegram Mini App, Google Script и GitHub Pages

Пока поля в [`js/config.js`](js/config.js) пустые, сайт работает в **локальном демо-режиме**. Как только вставите `SUPABASE_URL` и `SUPABASE_ANON_KEY`, включатся настоящая база данных, регистрация по Telegram ID и вход через Google.

---

## Шаг 1. Настройка Supabase (База данных и таблицы)

1. Создайте проект на [supabase.com](https://supabase.com).
2. Откройте **SQL Editor → New Query**, скопируйте содержимое [`supabase/migrations/20261229000000_init.sql`](supabase/migrations/20261229000000_init.sql) и нажмите **Run**.
   - Создадутся таблицы `profiles`, `requisites`, `cases`, `deals`, `orders`, `order_applications`, `reviews`, `standard_approvals`, безопасное публичное представление `public_profiles` и бакет `avatars` с правилами RLS.
3. (Для входа через Google) Откройте **Authentication → Providers → Google**, включите провайдер и вставьте **Client ID** и **Client Secret** из Google Cloud Console.
   - В **Authentication → URL Configuration** укажите **Site URL** вашего сайта на GitHub Pages (например `https://<username>.github.io/<repo>/`) и добавьте его же в **Redirect URLs**.

---

## Шаг 2. Деплой серверной функции Telegram (`telegram-auth`)

Токен бота **никогда** не кладётся в клиентский код на GitHub — он хранится только в секретах Supabase.

Установите [Supabase CLI](https://supabase.com/docs/guides/cli) и выполните из папки `taps-v2-prototype`:

```bash
supabase login
supabase link --project-ref <ВАШ_PROJECT_REF>

# Задайте секреты (токен бота и опционально вебхук Google Script)
supabase secrets set TELEGRAM_BOT_TOKEN="123456:ABC..."
supabase secrets set GAS_WEBHOOK_URL="https://script.google.com/macros/s/.../exec"
supabase secrets set GAS_SHARED_SECRET="придумайте_длинную_случайную_строку"

# Задеплойте Edge Function
supabase functions deploy telegram-auth --no-verify-jwt
```

---

## Шаг 3. Подключение Google Apps Script (уведомления и журнал в Google Таблицу)

1. Откройте [script.google.com](https://script.google.com) → **Новый проект**.
2. Вставьте код из [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. Откройте **Настройки проекта → Свойства скрипта (Script Properties)** и добавьте:
   - `BOT_TOKEN` — токен вашего Telegram-бота
   - `ADMIN_CHAT_IDS` — ваш Telegram ID (можно несколько через запятую)
   - `GAS_SHARED_SECRET` — та же случайная строка, что в шаге 2
   - `SHEET_ID` — *(необязательно)* ID Google Таблицы, куда сохранять новые регистрации
4. Нажмите **Начать развертывание → Новое развертывание → Веб-приложение**:
   - Запуск от имени: **Я**
   - У кого есть доступ: **Все**
5. Скопируйте полученный URL `.../exec` и укажите его в `GAS_WEBHOOK_URL` (шаг 2).

---

## Шаг 4. Укажите публичные ключи в `js/config.js`

Откройте [`js/config.js`](js/config.js) и заполните:

```js
window.TAPS_CONFIG = {
  SUPABASE_URL: 'https://ВАШ_ПРОЕКТ.supabase.co',
  SUPABASE_ANON_KEY: 'ВАШ_ПУБЛИЧНЫЙ_ANON_KEY',
  TELEGRAM_BOT_USERNAME: 'имя_вашего_бота_без_собаки',
  TERMS_VERSION: '2.0'
};
```

> Эти три значения публичные и безопасны для публикации на GitHub — данные защищены правилами RLS в базе.

---

## Шаг 5. Публикация на GitHub Pages и привязка к Telegram-боту

1. Загрузите папку `taps-v2-prototype` в репозиторий на GitHub (в ветку `main`).
2. В репозитории откройте **Settings → Pages → Source** и выберите **GitHub Actions** — файл [`.github/workflows/static.yml`](.github/workflows/static.yml) сам опубликует сайт.
3. В **@BotFather**:
   - Для **Telegram Mini App**: `/mybots` → выберите бота → **Bot Settings → Menu Button → Configure menu button** → вставьте URL вашего сайта на GitHub Pages.
   - Для **кнопки входа на обычном сайте**: `/setdomain` → выберите бота → укажите домен (например `<username>.github.io` или `taps.asia`).

> **Важно по закону РК № 94-V:** для теста и пилота Supabase подходит отлично, а перед выходом в боевой продакшн с реальными персональными данными граждан РК базу необходимо перенести на сервер на территории Республики Казахстан.
