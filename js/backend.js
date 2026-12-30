/* ==========================================================================
   taps Backend Bridge — Supabase + Telegram Mini App + Google sign-in
   - Telegram Mini App: automatic sign-in by Telegram ID (initData → Edge Function)
   - Web: Telegram Login Widget, Google OAuth, Email magic link
   - Linking: Telegram ⇄ Google on one account
   - Sync: profile, requisites, avatar (Storage), cases, CRM deals, orders,
     applications, reviews + official replies, standard approvals, attestation
   Works as a no-op (pure demo mode) while js/config.js has no Supabase keys.
   ========================================================================== */

(function () {
  const C = window.TAPS_CONFIG || {};
  const S = window.TAPS_STATE;
  const DU = window.TAPS_DATE_UTILS;
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTelegram = !!(tg && tg.initData);
  const enabled = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase && window.supabase.createClient);

  let sb = null;
  let currentUser = null;
  let currentProfile = null;
  let hydrating = false;

  window.TAPS_BACKEND = {
    enabled,
    inTelegram,
    get user() { return currentUser; },
    get profile() { return currentProfile; },
    client: () => sb
  };

  function $(id) { return document.getElementById(id); }
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3600);
  }
  function refresh() { if (typeof window.tapsRefreshUI === 'function') window.tapsRefreshUI(); }
  function isUuid(v) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || '')); }
  function ddmmyyyyToIso(s) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s || ''));
    return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
  }
  function daysUntil(iso) {
    if (!iso) return null;
    const ms = new Date(iso + 'T00:00:00') - new Date(DU.todayISO() + 'T00:00:00');
    return Math.round(ms / 86400000);
  }
  function redirectUrl() { return window.location.origin + window.location.pathname; }

  // Telegram Mini App look & feel + disable vertical swipe-to-close so scrolling A4 docs never collapses the app
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (tg.setHeaderColor) tg.setHeaderColor('#F4F8FF');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#F4F8FF');
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     PUBLIC HELPERS (always defined so HTML handlers never break in demo mode)
     ------------------------------------------------------------------------ */
  window.tapsSignOut = async function () {
    if (sb) await sb.auth.signOut();
    currentUser = null;
    currentProfile = null;
    window.resetTapsState();
    refresh();
    if (typeof window.showView === 'function') window.showView('landing');
    toast('Вы вышли из аккаунта taps');
  };

  window.onTelegramWidgetAuth = async function (widgetUser) {
    if (!enabled) { toast('Подключите Supabase в js/config.js'); return; }
    await telegramAuth({ widget: widgetUser }, currentUser ? 'link' : 'login');
  };

  if (!enabled) {
    console.info('[taps] Demo mode: Supabase keys are not set in js/config.js');
    return;
  }

  sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
  });

  /* ------------------------------------------------------------------------
     AUTH: TELEGRAM (Mini App initData / Login Widget) via Edge Function
     ------------------------------------------------------------------------ */
  async function telegramAuth(payload, mode) {
    const headers = { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY };
    if (mode === 'link') {
      const { data } = await sb.auth.getSession();
      if (data.session) headers.Authorization = 'Bearer ' + data.session.access_token;
    }
    const res = await fetch(`${C.SUPABASE_URL}/functions/v1/telegram-auth`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...payload, mode })
    });
    const out = await res.json().catch(() => ({}));
    if (mode === 'check' && out && out.registered === false) {
      return null; // Not registered yet — stay on landing page silently!
    }
    if (!res.ok) {
      if (mode !== 'check') toast('Telegram: ' + (out.error || 'ошибка входа'));
      return null;
    }
    if (mode === 'link') {
      toast('Telegram привязан к аккаунту taps');
      await hydrate();
      return out;
    }
    const { error } = await sb.auth.setSession(out.session);
    if (error) { toast('Не удалось открыть сессию: ' + error.message); return null; }
    return out;
  }

  function mountTelegramWidget() {
    const box = $('tg-login-widget');
    if (!box || !C.TELEGRAM_BOT_USERNAME) return false;
    box.innerHTML = '';
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.setAttribute('data-telegram-login', C.TELEGRAM_BOT_USERNAME);
    s.setAttribute('data-size', 'large');
    s.setAttribute('data-radius', '20');
    s.setAttribute('data-request-access', 'write');
    s.setAttribute('data-onauth', 'onTelegramWidgetAuth(user)');
    box.appendChild(s);
    box.classList.remove('hidden');
    return true;
  }

  /* ------------------------------------------------------------------------
     HYDRATE: load the signed-in user's real data into the app state
     ------------------------------------------------------------------------ */
  async function hydrate() {
    if (!currentUser || hydrating) return;
    hydrating = true;
    try {
      const uid = currentUser.id;
      const [prof, req, cases, deals, reviews, orders, apps] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('requisites').select('*').eq('user_id', uid).maybeSingle(),
        sb.from('cases').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('deals').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('reviews').select('*').or(`subject_profile_id.eq.${uid},author_id.eq.${uid}`).order('created_at', { ascending: false }),
        sb.from('orders').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(100),
        sb.from('order_applications').select('order_id').eq('applicant_id', uid)
      ]);

      currentProfile = prof.data || null;
      const p = currentProfile || {};
      const identities = (currentUser.identities || []).map(i => i.provider);
      const realEmail = currentUser.email && !currentUser.email.endsWith('@telegram.taps.asia');

      S.displayName = p.display_name || S.displayName;
      S.firstName = p.first_name || String(S.displayName || '').split(/\s+/)[0] || '';
      S.lastName = p.last_name || String(S.displayName || '').split(/\s+/).slice(1).join(' ') || '';
      S.age = p.age || null;
      S.city = p.city || '';
      S.experienceYears = p.experience_years !== undefined ? p.experience_years : null;
      S.bio = p.bio || '';
      S.telegramUrl = p.telegram_url || (p.telegram_username ? 'https://t.me/' + p.telegram_username : '');
      S.instagramUrl = p.instagram_url || '';
      S.specOnly = String(p.spec || '').split('•')[0].trim();
      S.spec = p.spec || [S.specOnly, S.city].filter(Boolean).join(' • ');
      const cleanTgUser = p.telegram_username ? p.telegram_username.replace(/^@/, '') : '';
      const safeSlug = cleanTgUser || (p.slug && !/^tg\d+$/i.test(p.slug) ? p.slug : '');
      S.slug = safeSlug;
      S.role = p.role || S.role;
      S.plan = p.plan || 'free';
      S.planExpiresAt = p.plan_expires_at || null;
      S.isAdmin = !!p.is_admin;
      const tgUnsafePhoto = tg?.initDataUnsafe?.user?.photo_url || '';
      S.avatarUrl = p.avatar_url || tgUnsafePhoto || '';
      if (!p.avatar_url && tgUnsafePhoto) {
        sb.from('profiles').update({ avatar_url: tgUnsafePhoto }).eq('id', uid).then(() => {});
      }
      S.attested = !!p.attested;
      S.attestScore = p.attest_score || '';
      S.primaryAuth = p.telegram_id ? 'Telegram' : (identities.includes('google') ? 'Google' : 'Email');
      S.linked = { Telegram: !!p.telegram_id, Google: identities.includes('google'), Email: !!realEmail };

      const r = req.data || {};
      S.supName = r.sup_name || '';
      S.supAddr = r.sup_addr || '';
      S.supBin = r.sup_bin || '';
      S.supKbe = r.sup_kbe || '19';
      S.supIban = r.sup_iban || '';
      S.supBank = r.sup_bank || '';
      S.supBik = r.sup_bik || '';
      S.supSigner = r.sup_signer || '';
      S.entityType = r.entity_type || S.entityType || 'ip';
      S.taxRegime = r.tax_regime || S.taxRegime || 'simplified_3';
      if (r.default_vat) {
        S.vatMode = r.default_vat;
        if ($('f-vat-mode')) $('f-vat-mode').value = r.default_vat;
      }

      // Real account = 100% real data only (ZERO mock baselines, notifications, orders, or tokens!)
      S.isRealUser = true;
      if (S.usageUserId !== uid) {
        S.usageUserId = uid;
        S.usage = { docsExported: 0, applicationsSent: 0, clientPostsMade: 0 };
      }
      S.createdAt = p.created_at || new Date().toISOString();
      S.basePriorDealsCount = 0;
      S.basePriorRevenue = 0;
      S.posBase = 0;
      S.negBase = 0;
      S.adsTokens = 0;
      S.notifications = [];

      S.cases = (cases.data || []).map(c => ({
        id: c.id, dbId: c.id, category: c.category, title: c.title, client: c.client,
        badge: c.verified ? 'Подтверждён' : 'Ожидает подтверждения', badgeType: 'email',
        metric: c.metric, desc: c.description
      }));

      S.deals = (deals.data || []).map(d => ({
        id: d.id, dbId: d.id, type: d.type, num: d.num,
        date: DU.isoToDDMMYYYY(d.deal_date),
        nextPayDate: d.next_pay_date ? DU.isoToDDMMYYYY(d.next_pay_date) : '—',
        daysLeft: daysUntil(d.next_pay_date),
        tgHandle: d.tg_handle, clientEmail: d.client_email, client: d.client,
        bin: d.client_bin, addr: d.client_addr, service: d.service,
        amount: Number(d.amount), status: d.status, revisions: d.revisions
      }));

      S.reviews = (reviews.data || []).map(rv => ({
        id: rv.id, dbId: rv.id, isNew: rv.subject_profile_id === uid,
        dealRef: rv.deal_ref, target: rv.target, author: rv.author_name, subject: rv.subject_name,
        stars: rv.stars, date: DU.isoToDDMMYYYY(String(rv.created_at).slice(0, 10)),
        tag: rv.tag, text: rv.text, reply: rv.reply
      }));

      const appliedIds = new Set((apps.data || []).map(a => a.order_id));
      S.orders = (orders.data || []).map(o => ({
        id: o.id, dbId: o.id, section: o.section, category: o.category,
        authorRole: o.owner_id === uid ? 'Моя публикация' : 'Заказчик',
        client: o.owner_id === uid ? 'Моя публикация' : 'Участник taps', clientRating: 'Профиль taps',
        attestedRequired: o.attested_required, title: o.title, budget: o.budget,
        city: o.city, format: o.format, standardName: 'Стандарт taps',
        inScope: o.in_scope, outOfScope: o.out_of_scope, applied: appliedIds.has(o.id)
      }));

      updateAuthButtonsForSignedIn(true);
      window.saveTapsState();
      refresh();
    } catch (e) {
      console.error('[taps] hydrate failed', e);
      toast('Не удалось загрузить данные аккаунта');
    } finally {
      hydrating = false;
    }
  }

  async function onSignedIn(user, isFreshLogin) {
    currentUser = user;
    await hydrate();
    if (!isFreshLogin) return;
    if (!currentProfile || !currentProfile.consent_accepted_at) {
      // New account: role + 4 legal documents consent (step 2)
      window.showView('auth');
      $('auth-step-1')?.classList.add('hidden');
      $('auth-step-2')?.classList.remove('hidden');
      if ($('auth-method-pill')) $('auth-method-pill').textContent = `Вход через ${S.primaryAuth}`;
      if ($('reg-name')) $('reg-name').value = S.displayName || [S.firstName, S.lastName].filter(Boolean).join(' ');
    } else {
      window.openCabinet('dashboard');
      toast(`С возвращением, ${S.displayName}`);
    }
  }

  /* ------------------------------------------------------------------------
     OVERRIDES: auth entry points
     ------------------------------------------------------------------------ */
  const orig = {};
  ['chooseAuth', 'completeAuth', 'saveProfile', 'handleAvatarUpload', 'removeAvatar', 'saveNewCase',
   'saveDealFromDoc', 'submitNewCrmDeal', 'markDealPaid', 'submitNewOrder', 'applyToOrder',
   'submitNewReview', 'replyToReview', 'submitAttestation', 'confirmStandardApproval',
   'toggleLinkedAuth', 'applyPlan', 'openPublicProfile', 'deleteAccount', 'openAuth']
    .forEach(fn => { orig[fn] = window[fn]; });

  function updateAuthButtonsForSignedIn(signedIn) {
    const startBtns = document.querySelectorAll('[data-i18n="btn_start"], [data-i18n="hero_cta_auth"]');
    startBtns.forEach(el => {
      if (signedIn) el.textContent = 'Перейти в кабинет';
    });
    const loginBtns = document.querySelectorAll('[data-i18n="btn_login"]');
    loginBtns.forEach(el => {
      if (signedIn) el.textContent = 'Кабинет';
    });
  }

  window.openAuth = function (mode) {
    if (currentUser && currentProfile && currentProfile.consent_accepted_at) {
      window.openCabinet('dashboard');
      toast('Вы уже вошли в аккаунт taps');
      return;
    }
    orig.openAuth(mode);
    if (!inTelegram) mountTelegramWidget();
  };

  window.chooseAuth = async function (method) {
    if (method === 'Telegram') {
      if (inTelegram) {
        toast('Вход по Telegram ID...');
        await telegramAuth({ initData: tg.initData }, 'login'); // onAuthStateChange → onSignedIn
        return;
      }
      if (mountTelegramWidget()) {
        toast('Нажмите кнопку «Log in with Telegram» ниже');
      } else {
        toast('Укажите TELEGRAM_BOT_USERNAME в js/config.js или откройте taps через Telegram-бота');
      }
      return;
    }

    if (method === 'Google') {
      if (inTelegram) {
        toast('Открываем taps в браузере для входа через Google...');
        if (tg && typeof tg.openLink === 'function') tg.openLink(redirectUrl());
        else window.open(redirectUrl(), '_blank', 'noopener,noreferrer');
        return;
      }
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } });
      if (error) toast('Google: ' + error.message);
      return;
    }

    if (method === 'Email') {
      const email = ($('auth-email')?.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Введите корректный Email'); return; }
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectUrl() } });
      toast(error ? 'Email: ' + error.message : `Ссылка для входа отправлена на ${email}`);
    }
  };

  window.completeAuth = async function () {
    if (!currentUser) { orig.completeAuth(); return; }
    if ($('reg-consent') && !$('reg-consent').checked) {
      toast('Необходимо принять 4 правовых документа taps');
      return;
    }
    const name = ($('reg-name')?.value || '').trim() || S.displayName;
    const parts = name.split(/\s+/).filter(Boolean);
    const { error } = await sb.from('profiles').update({
      display_name: name,
      first_name: S.firstName || parts[0] || '',
      last_name: S.lastName || parts.slice(1).join(' ') || '',
      role: S.role,
      lang: S.lang,
      terms_version: C.TERMS_VERSION || '2.0',
      consent_accepted_at: new Date().toISOString()
    }).eq('id', currentUser.id);
    if (error) { toast('Ошибка сохранения профиля: ' + error.message); return; }
    await hydrate();
    window.openCabinet('dashboard');
    toast(`Добро пожаловать в taps, ${name}`);
  };

  window.toggleLinkedAuth = async function (method) {
    if (!currentUser) { orig.toggleLinkedAuth(method); return; }
    if (S.linked[method]) { toast(`${method} уже привязан`); return; }
    if (method === 'Google') {
      if (inTelegram) {
        toast('Открываем taps в браузере (Google запрещает OAuth внутри WebView Telegram)...');
        if (tg && typeof tg.openLink === 'function') tg.openLink(redirectUrl());
        return;
      }
      const { error } = await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: redirectUrl() } });
      if (error) toast('Google: ' + error.message);
      return;
    }
    if (method === 'Telegram') {
      if (inTelegram) { await telegramAuth({ initData: tg.initData }, 'link'); return; }
      window.switchTab('profile');
      if (mountTelegramWidget()) toast('Откройте «Вход» и нажмите кнопку Telegram для привязки');
      else toast('Откройте taps через Telegram-бота, чтобы привязать Telegram');
      return;
    }
    toast('Email привязывается через вход по ссылке на почту');
  };

  window.applyPlan = function (planKey) {
    if (!currentUser) { orig.applyPlan(planKey); return; }
    if (planKey === S.plan) return;
    if (planKey === 'free') {
      toast('Для отключения тарифа напишите в поддержку taps');
      return;
    }
    const label = String(planKey || 'pro').toUpperCase();
    const who = S.displayName || S.slug || 'пользователь taps';
    const msg = encodeURIComponent(`Здравствуйте! Хочу подключить тариф taps ${label} (${who}).`);
    const url = `https://t.me/gymconnect_kz?text=${msg}`;
    if (tg && typeof tg.openTelegramLink === 'function') {
      tg.openTelegramLink(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    toast(`Открываем чат для подключения тарифа ${label}...`);
  };

  window.deleteAccount = async function () {
    if (!currentUser) { orig.deleteAccount(); return; }
    if (!window.confirm('Удалить ваш кабинет и все данные (профиль, реквизиты, сделки и кейсы) безвозвратно?')) return;
    try {
      const ref = await sb.auth.refreshSession().catch(() => ({ data: null }));
      const sess = ref?.data?.session || (await sb.auth.getSession()).data?.session;
      const token = sess?.access_token;
      if (token) {
        const res = await fetch(`${C.SUPABASE_URL}/functions/v1/delete-account`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: C.SUPABASE_ANON_KEY,
            Authorization: 'Bearer ' + token
          }
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok && res.status !== 401) { toast('Ошибка удаления: ' + (out.error || res.status)); return; }
      }
      await sb.auth.signOut().catch(() => {});
      currentUser = null;
      currentProfile = null;
      window.resetTapsState();
      refresh();
      if (typeof window.showView === 'function') window.showView('landing');
      toast('Кабинет и все данные удалены');
    } catch (e) {
      toast('Ошибка удаления аккаунта');
    }
  };

  /* ------------------------------------------------------------------------
     OVERRIDES: data sync (local UI first, then Supabase)
     ------------------------------------------------------------------------ */
  window.saveProfile = async function () {
    orig.saveProfile();
    if (!currentUser) return;
    const uid = currentUser.id;
    const [p, r] = await Promise.all([
      sb.from('profiles').update({
        display_name: S.displayName,
        first_name: S.firstName || '',
        last_name: S.lastName || '',
        age: S.age || null,
        city: S.city || '',
        experience_years: S.experienceYears !== null && S.experienceYears !== undefined ? S.experienceYears : null,
        bio: S.bio || '',
        telegram_url: S.telegramUrl || '',
        instagram_url: S.instagramUrl || '',
        spec: S.spec,
        slug: S.slug,
        role: S.role,
        lang: S.lang
      }).eq('id', uid),
      sb.from('requisites').update({
        sup_name: S.supName, sup_addr: S.supAddr, sup_bin: S.supBin, sup_kbe: S.supKbe,
        sup_iban: S.supIban, sup_bank: S.supBank, sup_bik: S.supBik, sup_signer: S.supSigner,
        entity_type: S.entityType || 'ip',
        tax_regime: S.taxRegime || 'simplified_3',
        default_vat: S.vatMode || 'none',
        updated_at: new Date().toISOString()
      }).eq('user_id', uid)
    ]);
    if (p.error) toast(/duplicate|unique/i.test(p.error.message) ? 'Этот адрес портфолио уже занят — выберите другой' : 'Профиль: ' + p.error.message);
    else if (r.error) toast(/check/i.test(r.error.message) ? 'БИН / ИИН должен содержать 12 цифр' : 'Реквизиты: ' + r.error.message);
  };

  window.handleAvatarUpload = async function (input) {
    const file = input.files && input.files[0];
    orig.handleAvatarUpload(input);
    if (!currentUser || !file) return;
    if (file.size > 3 * 1024 * 1024) { toast('Фото должно быть не больше 3 МБ'); return; }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${currentUser.id}/avatar-${Date.now()}.${ext}`;
    const up = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) { toast('Фото: ' + up.error.message); return; }
    const url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
    S.avatarUrl = url;
    await sb.from('profiles').update({ avatar_url: url }).eq('id', currentUser.id);
    window.saveTapsState();
    refresh();
  };

  window.removeAvatar = async function () {
    orig.removeAvatar();
    if (currentUser) await sb.from('profiles').update({ avatar_url: null }).eq('id', currentUser.id);
  };

  window.saveNewCase = async function () {
    const before = S.cases.length;
    orig.saveNewCase();
    if (!currentUser || S.cases.length === before) return;
    const c = S.cases[0];
    const { data, error } = await sb.from('cases').insert({
      user_id: currentUser.id, category: c.category, title: c.title, client: c.client,
      metric: c.metric, description: c.desc
    }).select('id').single();
    if (error) { toast('Кейс: ' + error.message); return; }
    c.id = c.dbId = data.id;
    window.saveTapsState();
  };

  async function insertDeal(d) {
    const { data, error } = await sb.from('deals').insert({
      user_id: currentUser.id, type: d.type, num: d.num,
      deal_date: ddmmyyyyToIso(d.date) || DU.todayISO(),
      next_pay_date: ddmmyyyyToIso(d.nextPayDate),
      client: d.client, client_bin: d.bin || '', client_addr: d.addr || '', service: d.service,
      amount: Number(d.amount || 0), status: d.status, revisions: d.revisions || '',
      tg_handle: d.tgHandle || '', client_email: d.clientEmail || ''
    }).select('id').single();
    if (error) { toast('CRM: ' + error.message); return; }
    d.id = d.dbId = data.id;
    window.saveTapsState();
    refresh();
  }

  window.saveDealFromDoc = async function () {
    const before = S.deals.length;
    orig.saveDealFromDoc();
    if (currentUser && S.deals.length > before) await insertDeal(S.deals[0]);
  };

  window.submitNewCrmDeal = async function () {
    const before = S.deals.length;
    orig.submitNewCrmDeal();
    if (currentUser && S.deals.length > before) await insertDeal(S.deals[0]);
  };

  window.markDealPaid = async function (id) {
    orig.markDealPaid(id);
    if (currentUser && isUuid(id)) await sb.from('deals').update({ status: 'paid' }).eq('id', id);
  };

  window.submitNewOrder = async function () {
    const before = S.orders.length;
    orig.submitNewOrder();
    if (!currentUser || S.orders.length === before) return;
    const o = S.orders[0];
    const { data, error } = await sb.from('orders').insert({
      owner_id: currentUser.id, section: o.section, category: o.category, title: o.title,
      budget: o.budget, city: o.city, format: o.format, in_scope: o.inScope,
      out_of_scope: o.outOfScope, attested_required: !!o.attestedRequired
    }).select('id').single();
    if (error) { toast('Публикация: ' + error.message); return; }
    o.id = o.dbId = data.id;
    window.saveTapsState();
  };

  window.applyToOrder = async function (id) {
    orig.applyToOrder(id);
    if (!currentUser || !isUuid(id)) return;
    const { error } = await sb.from('order_applications').insert({ order_id: id, applicant_id: currentUser.id });
    if (error && !/duplicate/i.test(error.message)) toast('Отклик: ' + error.message);
  };

  window.submitNewReview = async function () {
    const before = S.reviews.length;
    orig.submitNewReview();
    if (!currentUser || S.reviews.length === before) return;
    const rv = S.reviews[0];
    const { data, error } = await sb.from('reviews').insert({
      author_id: currentUser.id, author_name: rv.author, subject_name: rv.subject,
      target: rv.target, stars: rv.stars, deal_ref: rv.dealRef, tag: rv.tag, text: rv.text
    }).select('id').single();
    if (error) { toast('Отзыв: ' + error.message); return; }
    rv.id = rv.dbId = data.id;
    window.saveTapsState();
  };

  window.replyToReview = async function (id) {
    orig.replyToReview(id);
    if (!currentUser || !isUuid(id)) return;
    const rv = S.reviews.find(x => x.id === id);
    if (rv && rv.reply) {
      const { error } = await sb.from('reviews').update({ reply: rv.reply }).eq('id', id);
      if (error) toast('Ответ: ' + error.message);
    }
  };

  window.submitAttestation = async function () {
    const was = S.attestScore;
    orig.submitAttestation();
    if (currentUser && S.attested && S.attestScore !== was) {
      await sb.from('profiles').update({ attested: true, attest_score: S.attestScore, attest_niche: S.attestNiche }).eq('id', currentUser.id);
    }
  };

  window.confirmStandardApproval = async function () {
    const before = S.standardApprovals.length;
    orig.confirmStandardApproval();
    if (S.standardApprovals.length === before) return;
    const a = S.standardApprovals[0];
    const ownerId = (viewedProfile && viewedProfile.id) || (currentUser && currentUser.id);
    if (!ownerId) return;
    await sb.from('standard_approvals').insert({ owner_id: ownerId, standard_id: a.id, title: a.title, client_name: currentUser ? S.displayName : 'Клиент по ссылке' });
  };

  /* ------------------------------------------------------------------------
     PUBLIC PROFILE BY SLUG (#pro/<slug>) — real data for QR scans
     ------------------------------------------------------------------------ */
  let viewedProfile = null;
  window.openPublicProfile = async function () {
    orig.openPublicProfile();
    const m = /^#pro\/([^/?#]+)/.exec(window.location.hash || '');
    const slug = m ? decodeURIComponent(m[1]) : null;
    if (!slug) return;
    const { data: pp } = await sb.from('public_profiles').select('*').eq('slug', slug).maybeSingle();
    if (!pp) { toast('Профиль не найден'); return; }
    viewedProfile = pp;
    const [{ data: cs }, { data: rv }] = await Promise.all([
      sb.from('cases').select('*').eq('user_id', pp.id).order('created_at', { ascending: false }).limit(4),
      sb.from('reviews').select('stars').eq('subject_profile_id', pp.id)
    ]);
    const stars = (rv || []).map(x => x.stars);
    const avg = stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length).toFixed(1) : '—';
    const pos = stars.filter(s => s >= 4).length;
    const days = Math.max(1, Math.round((Date.now() - new Date(pp.created_at)) / 86400000));
    const esc = s => String(s || '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

    if ($('pub-name')) $('pub-name').textContent = pp.display_name || 'Участник taps';
    if ($('pub-spec')) $('pub-spec').textContent = pp.spec || '';
    if ($('pub-attest')) $('pub-attest').textContent = pp.attested ? `Аттестован TAPS • ${pp.attest_score || ''}` : 'Участник taps';
    if ($('pub-stats')) $('pub-stats').textContent = `${avg} ★ • ${stars.length} отзывов (${pos} 4★+ / ${stars.length - pos} ниже 4★) • ${days} дн. в taps`;
    if ($('pub-avatar')) {
      $('pub-avatar').innerHTML = pp.avatar_url
        ? `<img src="${esc(pp.avatar_url)}" alt="avatar" class="w-full h-full object-cover" />`
        : esc((pp.display_name || 'T').slice(0, 2).toUpperCase());
    }
    if ($('pub-cases')) {
      $('pub-cases').innerHTML = (cs || []).map(c => `
        <div class="p-4 rounded-2xl bg-[#F5F5F7] space-y-1">
          <div class="text-[11px] font-semibold text-[#0071E3]">${c.verified ? 'Подтверждён' : 'Кейс'} • ${esc(c.metric)}</div>
          <div class="font-bold text-[13.5px] text-[#1D1D1F]">${esc(c.title)}</div>
          <div class="text-[12px] text-[#6E6E73]">${esc(c.description)}</div>
        </div>`).join('') || '<div class="text-[12.5px] text-[#6E6E73]">Кейсы пока не добавлены.</div>';
    }
  };

  /* ------------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------------ */
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') { currentUser = null; currentProfile = null; S.isRealUser = false; updateAuthButtonsForSignedIn(false); return; }
    if (session && session.user && (!currentUser || currentUser.id !== session.user.id)) {
      // Defer to avoid running Supabase calls inside the auth callback
      setTimeout(() => onSignedIn(session.user, event === 'SIGNED_IN'), 0);
    }
  });

  document.addEventListener('DOMContentLoaded', async () => {
    const { data } = await sb.auth.getSession();
    if (data.session) {
      // Returning user with active session inside Telegram: go straight to cabinet!
      if (inTelegram && !/^#pro\//.test(window.location.hash || '')) {
        setTimeout(() => {
          if (currentProfile && currentProfile.consent_accepted_at) window.openCabinet('dashboard');
        }, 450);
      }
      return;
    }
    // Silent check by Telegram ID: if already registered → enter cabinet; if NOT registered → stay on main landing screen!
    if (inTelegram && !/^#pro\//.test(window.location.hash || '')) {
      const loader = $('auth-loading-banner');
      if (loader) loader.classList.remove('hidden');
      try {
        await telegramAuth({ initData: tg.initData }, 'check');
      } finally {
        if (loader) loader.classList.add('hidden');
      }
    }
  });
})();
