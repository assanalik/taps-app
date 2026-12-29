/**
 * taps — Единый защищённый Google Apps Script (TAPS v2 + TAPS Ads)
 *
 * Поддерживает оба контура без конфликтов:
 * 1) Вебхук от Supabase Edge Function `telegram-auth` (поле `event: 'new_registration'`)
 *    → мгновенное уведомление админам в Telegram + (опционально) запись в Google Таблицу.
 * 2) Все действующие действия TAPS Ads (`action`: auth, register, topup_request, launch,
 *    update_client_status, update_campaign_status, delete_account)
 *    → с обязательной криптографической проверкой подписи Telegram `initData` (HMAC-SHA256)!
 *
 * ВАЖНО: Никогда не вписывайте ключи прямо в код!
 * Задайте их в Google Apps Script → Настройки проекта → Свойства скрипта (Script Properties):
 *   SUPABASE_URL          = https://xqtcccswcbgfvqvxwydj.supabase.co
 *   SUPABASE_SERVICE_KEY  = ваш_секретный_ключ_supabase
 *   BOT_TOKEN             = ваш_токен_бота_от_BotFather
 *   ADMIN_CHAT_IDS        = 1463087181,8120357675
 *   GAS_SHARED_SECRET     = любая_случайная_строка (такая же в Supabase secrets)
 *   SHEET_ID              = (необязательно) ID Google Таблицы для журнала регистраций
 */

function getConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    SUPABASE_URL: props.getProperty('SUPABASE_URL') || 'https://xqtcccswcbgfvqvxwydj.supabase.co',
    SUPABASE_SERVICE_KEY: props.getProperty('SUPABASE_SERVICE_KEY') || '',
    BOT_TOKEN: props.getProperty('BOT_TOKEN') || '',
    ADMIN_CHAT_IDS: (props.getProperty('ADMIN_CHAT_IDS') || '1463087181,8120357675')
      .split(',')
      .map(function (s) { return s.trim(); })
      .filter(Boolean),
    SHARED_SECRET: props.getProperty('GAS_SHARED_SECRET') || '',
    SHEET_ID: props.getProperty('SHEET_ID') || ''
  };
}

function doGet() {
  return jsonResponse({ status: 'ok', service: 'TAPS Unified API (v2 + Ads)' });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ status: 'error', message: 'Empty request body' });
    }

    const cfg = getConfig_();
    const data = JSON.parse(e.postData.contents);

    // =========================================================================
    // ВЕТКА А: Серверный вебхук от Supabase Edge Function `telegram-auth` (TAPS v2)
    // =========================================================================
    if (data.event) {
      if (cfg.SHARED_SECRET && data.secret !== cfg.SHARED_SECRET) {
        return jsonResponse({ status: 'error', message: 'Unauthorized webhook' });
      }
      if (data.event === 'new_registration') {
        const nowStr = Utilities.formatDate(new Date(), 'Asia/Almaty', 'dd.MM.yyyy HH:mm:ss');
        const tid = String(data.telegram_id || '');
        const uname = data.username ? ('@' + String(data.username).replace(/^@/, '')) : 'не указан';
        const name = String(data.full_name || 'Без имени');
        const lang = String(data.language || 'ru');
        const uid = String(data.user_id || '');

        const msg =
          `🆕 <b>Новая регистрация в TAPS v2!</b>\n\n` +
          `👤 Имя: <b>${escapeHtml(name)}</b>\n` +
          `🔗 Username: ${escapeHtml(uname)}\n` +
          `🆔 Telegram ID: <code>${escapeHtml(tid)}</code>\n` +
          `🌐 Язык: ${escapeHtml(lang)}\n` +
          `🕒 Время: ${escapeHtml(nowStr)}\n` +
          (tid ? `👉 <a href="tg://user?id=${encodeURIComponent(tid)}">Открыть чат с пользователем</a>` : '');

        sendTelegramAdmins(cfg, msg);
        appendToSheet_(cfg.SHEET_ID, [nowStr, 'new_registration', tid, uname, name, lang, uid]);
      }
      return jsonResponse({ status: 'ok' });
    }

    // =========================================================================
    // ВЕТКА Б: Действия TAPS Ads (с проверкой подписи Telegram initData!)
    // =========================================================================
    const action = data.action || '';
    if (!cfg.SUPABASE_SERVICE_KEY || !cfg.BOT_TOKEN) {
      return jsonResponse({ status: 'error', message: 'Script Properties not configured (BOT_TOKEN / SUPABASE_SERVICE_KEY)' });
    }

    const verified = verifyAndParseTelegramInitData_(data.initData, cfg.BOT_TOKEN);
    if (!verified.ok) {
      return jsonResponse({ status: 'error', message: verified.error || 'Invalid Telegram signature' });
    }

    const user = verified.user;
    const tgIdStr = String(user.id || '');
    const clientTag = 'ID_' + tgIdStr;

    // 1. АВТОРИЗАЦИЯ И ЗАГРУЗКА ДАННЫХ КАБИНЕТА ADS
    if (action === 'auth') {
      const clientRes = sbRequest(cfg, 'get', `/rest/v1/clients?telegram_id=eq.${encodeURIComponent(tgIdStr)}&select=*`);
      if (!clientRes.ok) {
        return jsonResponse({ status: 'error', step: 'auth_get_client', code: clientRes.code, details: clientRes.data });
      }

      if (Array.isArray(clientRes.data) && clientRes.data.length > 0) {
        const c = clientRes.data[0];
        const campRes = sbRequest(cfg, 'get', `/rest/v1/campaigns?telegram_id=eq.${encodeURIComponent(tgIdStr)}&order=created_at.desc`);
        const payRes = sbRequest(cfg, 'get', `/rest/v1/payments?telegram_id=eq.${encodeURIComponent(tgIdStr)}&order=created_at.desc`);

        const topups = Array.isArray(payRes.data) ? payRes.data.map(function (p) {
          return {
            amount: Number(p.amount) || 0,
            breakdown: p.subscription_amount > 0
              ? `Подписка (${p.subscription_amount} ₸) + Баланс (${p.balance_amount || 0} ток.)`
              : `Пополнение баланса (${p.balance_amount || p.amount || 0} ток.)`,
            date: p.created_at ? new Date(p.created_at).toLocaleDateString('ru-RU') : '',
            status: p.status || ''
          };
        }) : [];

        return jsonResponse({
          status: 'ok',
          is_registered: c.status !== 'deleted',
          user: { id: tgIdStr, first_name: c.first_name || user.first_name },
          balance: Number(c.balance !== null && c.balance !== undefined ? c.balance : (c.balance_tokens || 0)),
          subscription_active: Boolean(c.subscription_active),
          tariff: c.tariff || 'Start',
          ad_account_suffix: c.ad_account_suffix || null,
          account_status: c.account_status || 'pending',
          campaigns: Array.isArray(campRes.data) ? campRes.data : [],
          topups: topups
        });
      }

      const createRes = sbRequest(cfg, 'post', '/rest/v1/clients?on_conflict=telegram_id', {
        telegram_id: tgIdStr,
        username: user.username || '',
        first_name: user.first_name || 'Клиент',
        client_tag: clientTag,
        balance_tokens: 0,
        balance: 0,
        accepted_terms: false,
        status: 'active',
        account_status: 'pending'
      }, 'resolution=merge-duplicates,return=representation');

      if (!createRes.ok) {
        return jsonResponse({ status: 'error', step: 'auth_create_client', code: createRes.code, details: createRes.data });
      }
      return jsonResponse({ status: 'ok', is_registered: false, balance: 0, campaigns: [], topups: [] });
    }

    // 2. РЕГИСТРАЦИЯ КЛИЕНТА ADS
    if (action === 'register') {
      const clientName = data.customName || user.first_name || 'Клиент';
      const phone = data.phone || '';
      const res = sbRequest(cfg, 'post', '/rest/v1/clients?on_conflict=telegram_id', {
        telegram_id: tgIdStr,
        username: user.username || '',
        first_name: clientName,
        phone: phone,
        client_tag: clientTag,
        accepted_terms: true,
        accepted_terms_at: new Date().toISOString(),
        status: 'active',
        account_status: 'pending'
      }, 'resolution=merge-duplicates,return=representation');

      if (!res.ok) {
        return jsonResponse({ status: 'error', step: 'register', code: res.code, details: res.data });
      }

      const regText =
        `🆕 <b>Новая регистрация в TAPS Ads!</b>\n\n` +
        `👤 Имя: <b>${escapeHtml(clientName)}</b>\n` +
        `🔗 Username: ${user.username ? escapeHtml(user.username) : 'не указан'}\n` +
        `📱 Телефон: ${phone ? escapeHtml(phone) : 'не указан'}\n` +
        `🆔 ID: <code>${tgIdStr}</code>\n` +
        `👉 <a href="tg://user?id=${tgIdStr}">Открыть чат с клиентом</a>`;

      sendTelegramAdmins(cfg, regText);
      return jsonResponse({ status: 'ok', data: res.data });
    }

    // 3. ЗАЯВКА НА ПОПОЛНЕНИЕ / ОПЛАТУ ПОДПИСКИ
    if (action === 'topup_request') {
      const amount = Number(data.amount) || 0;
      const subAmount = Number(data.subscription_amount) || 0;
      const balAmount = Number(data.balance_amount) || 0;
      const tariffName = data.tariff_name || '';

      const res = sbRequest(cfg, 'post', '/rest/v1/payments', {
        telegram_id: Number(tgIdStr) || 0,
        username: user.username || '',
        first_name: user.first_name || 'Клиент',
        amount: amount,
        subscription_amount: subAmount,
        balance_amount: balAmount,
        tariff_name: tariffName,
        status: 'Ожидает проверки чека'
      }, 'return=representation');

      if (!res.ok) {
        return jsonResponse({ status: 'error', step: 'topup_request', code: res.code, details: res.data });
      }

      const payText =
        `💳 <b>Новая заявка на пополнение!</b>\n\n` +
        `👤 Клиент: <b>${escapeHtml(user.first_name || 'Клиент')}</b> (${user.username ? escapeHtml(user.username) : tgIdStr})\n` +
        `💰 Итого к оплате: <b>${amount.toLocaleString('ru-RU')} ₸</b>\n` +
        `📦 Тариф / Подписка: ${tariffName ? escapeHtml(tariffName) : '—'} (${subAmount.toLocaleString('ru-RU')} ₸)\n` +
        `🪙 Токенов к зачислению: <b>${balAmount} ток. ($${balAmount})</b>\n` +
        `🆔 ID: <code>${tgIdStr}</code>\n` +
        `👉 <a href="tg://user?id=${tgIdStr}">Написать клиенту</a>`;

      sendTelegramAdmins(cfg, payText);
      return jsonResponse({ status: 'ok' });
    }

    // 4. ЗАЯВКА НА ЗАПУСК РЕКЛАМЫ (РК)
    if (action === 'launch') {
      const campRes = sbRequest(cfg, 'post', '/rest/v1/campaigns', {
        telegram_id: Number(tgIdStr) || 0,
        username: user.username || '',
        first_name: user.first_name || 'Клиент',
        client_tag: clientTag,
        adcode: data.adcode || '',
        link: data.link || '',
        city: data.city || '',
        gender: data.gender || 'Все',
        age: data.age || '',
        budget: String(data.budget || ''),
        status: 'На модерации'
      }, 'return=representation');

      if (!campRes.ok) {
        return jsonResponse({ status: 'error', step: 'launch_campaigns', code: campRes.code, details: campRes.data });
      }

      sbRequest(cfg, 'post', '/rest/v1/launches', {
        telegram_id: tgIdStr,
        client_tag: clientTag,
        adcode: data.adcode || '',
        target_link: data.link || '',
        gender: data.gender || 'Все',
        age: data.age || '',
        city: data.city || '',
        daily_limit: String(data.budget || ''),
        status: 'moderation'
      }, 'return=representation');

      const launchText =
        `🚀 <b>Новая заявка на запуск рекламы!</b>\n\n` +
        `👤 Клиент: <b>${escapeHtml(user.first_name || 'Клиент')}</b> (${user.username ? escapeHtml(user.username) : tgIdStr})\n` +
        `🔑 Код (adcode): <code>${escapeHtml(data.adcode || '—')}</code>\n` +
        `🔗 Ссылка: ${escapeHtml(data.link || '—')}\n` +
        `📍 Гео: ${escapeHtml(data.city || '—')} (${escapeHtml(data.gender || 'Все')}, ${escapeHtml(data.age || '—')})\n` +
        `💵 Дневной бюджет: <b>${escapeHtml(String(data.budget || '—'))} ток./день</b>\n` +
        `🆔 ID: <code>${tgIdStr}</code>\n` +
        `👉 <a href="tg://user?id=${tgIdStr}">Написать клиенту</a>`;

      sendTelegramAdmins(cfg, launchText);
      return jsonResponse({ status: 'ok' });
    }

    // 5. СИНХРОНИЗАЦИЯ СТАТУСОВ ИЗ CRM
    if (action === 'update_client_status' || action === 'update_campaign_status') {
      return jsonResponse({ status: 'ok' });
    }

    // 6. УДАЛЕНИЕ АККАУНТА КЛИЕНТОМ
    if (action === 'delete_account') {
      const res = sbRequest(cfg, 'patch', `/rest/v1/clients?telegram_id=eq.${encodeURIComponent(tgIdStr)}`, { status: 'deleted' });
      if (!res.ok) {
        return jsonResponse({ status: 'error', step: 'delete_account', code: res.code, details: res.data });
      }
      sendTelegramAdmins(cfg, `🗑 Клиент <b>${escapeHtml(user.first_name || '')}</b> (ID: <code>${tgIdStr}</code>) удалил личный кабинет.`);
      return jsonResponse({ status: 'ok' });
    }

    return jsonResponse({ status: 'error', message: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
}

// =============================================================================
// ПРОВЕРКА ПОДПИСИ TELEGRAM MINI APP (HMAC-SHA256)
// =============================================================================
function verifyAndParseTelegramInitData_(initData, botToken) {
  if (!initData || typeof initData !== 'string') {
    return { ok: false, error: 'Missing Telegram initData' };
  }

  const pairs = {};
  initData.split('&').forEach(function (part) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = decodeURIComponent(part.slice(0, idx));
      const v = decodeURIComponent(part.slice(idx + 1).replace(/\+/g, ' '));
      pairs[k] = v;
    }
  });

  const receivedHash = String(pairs.hash || '');
  if (!receivedHash) return { ok: false, error: 'Missing Telegram hash' };

  const authDate = Number(pairs.auth_date || 0);
  const ageSec = Math.floor(Date.now() / 1000) - authDate;
  if (!authDate || ageSec > 86400) {
    return { ok: false, error: 'Telegram initData expired' };
  }

  const checkStr = Object.keys(pairs)
    .filter(function (k) { return k !== 'hash'; })
    .sort()
    .map(function (k) { return k + '=' + pairs[k]; })
    .join('\n');

  const secretKey = Utilities.computeHmacSha256Signature(botToken, 'WebAppData');
  const expectedBytes = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(checkStr).getBytes(),
    secretKey
  );
  const expectedHex = expectedBytes.map(function (b) {
    return ('0' + (b & 0xff).toString(16)).slice(-2);
  }).join('');

  if (expectedHex !== receivedHash.toLowerCase()) {
    return { ok: false, error: 'Invalid Telegram initData signature' };
  }

  try {
    const u = JSON.parse(pairs.user || 'null');
    if (!u || !u.id) return { ok: false, error: 'Missing Telegram user' };
    return {
      ok: true,
      user: {
        id: String(u.id),
        username: u.username ? '@' + u.username : '',
        first_name: u.first_name || ''
      }
    };
  } catch (e) {
    return { ok: false, error: 'Invalid Telegram user JSON' };
  }
}

// =============================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =============================================================================
function sbRequest(cfg, method, path, payload, preferHeader) {
  const headers = {
    'apikey': cfg.SUPABASE_SERVICE_KEY,
    'Authorization': 'Bearer ' + cfg.SUPABASE_SERVICE_KEY,
    'Content-Type': 'application/json'
  };
  if (preferHeader) headers['Prefer'] = preferHeader;

  const options = { method: method, headers: headers, muteHttpExceptions: true };
  if (payload) options.payload = JSON.stringify(payload);

  const res = UrlFetchApp.fetch(cfg.SUPABASE_URL + path, options);
  const code = res.getResponseCode();
  let parsed = null;
  try {
    parsed = JSON.parse(res.getContentText() || 'null');
  } catch (e) {
    parsed = res.getContentText();
  }
  return { ok: code >= 200 && code < 300, code: code, data: parsed };
}

function sendTelegramAdmins(cfg, text) {
  if (!cfg.BOT_TOKEN) return;
  const url = 'https://api.telegram.org/bot' + cfg.BOT_TOKEN + '/sendMessage';
  cfg.ADMIN_CHAT_IDS.forEach(function (chatId) {
    try {
      UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        payload: JSON.stringify({
          chat_id: String(chatId),
          text: text,
          parse_mode: 'HTML',
          disable_web_page_preview: true
        })
      });
    } catch (e) {
      Logger.log('TG notify error for ' + chatId + ': ' + e.toString());
    }
  });
}

function appendToSheet_(sheetId, row) {
  if (!sheetId) return;
  try {
    const ss = SpreadsheetApp.openById(sheetId);
    let sh = ss.getSheetByName('Registrations');
    if (!sh) {
      sh = ss.insertSheet('Registrations');
      sh.appendRow(['Дата (Алматы)', 'Событие', 'Telegram ID', 'Username', 'Имя', 'Язык', 'Supabase User ID']);
    }
    sh.appendRow(row);
  } catch (err) {
    Logger.log('Sheet append error: ' + err);
  }
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
