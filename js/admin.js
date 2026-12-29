/* ==========================================================================
   taps Admin CRM Controller (Production, Server-Verified via Edge Function)
   - Validates admin role via POST /functions/v1/admin-crm (Bearer JWT)
   - Displays real users, subscription plans & expiry dates, per-user deals &
     marketplace orders counts/details, and immutable admin_audit_logs.
   ========================================================================== */

(function () {
  const C = window.TAPS_CONFIG || {};
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTelegram = !!(tg && tg.initData);

  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
    } catch (_) {}
  }

  const sb = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase)
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      })
    : null;

  let crmData = { users: [], deals: [], orders: [], auditLogs: [] };
  let editingUserId = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toast(msg) {
    const el = $('admin-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3500);
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString('ru-RU');
  }
  function fmtDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function showState(name) {
    ['loading', 'auth', 'denied', 'crm'].forEach(k => {
      const el = $('state-' + k);
      if (el) el.classList.toggle('hidden', k !== name);
    });
    if ($('btn-refresh')) $('btn-refresh').classList.toggle('hidden', name !== 'crm');
    if (window.lucide) window.lucide.createIcons();
  }

  async function callAdminApi(body) {
    const { data } = await sb.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return { status: 401, data: { error: 'Not authenticated' } };
    const res = await fetch(`${C.SUPABASE_URL}/functions/v1/admin-crm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: C.SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(body)
    });
    const out = await res.json().catch(() => ({}));
    return { status: res.status, data: out };
  }

  function mountAdminTgWidget() {
    const box = $('admin-tg-widget');
    if (!box || !C.TELEGRAM_BOT_USERNAME || box.childElementCount > 0) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.setAttribute('data-telegram-login', C.TELEGRAM_BOT_USERNAME);
    s.setAttribute('data-size', 'large');
    s.setAttribute('data-radius', '20');
    s.setAttribute('data-onauth', 'onAdminTgAuth(user)');
    box.appendChild(s);
  }

  window.onAdminTgAuth = async function (widgetUser) {
    showState('loading');
    const res = await fetch(`${C.SUPABASE_URL}/functions/v1/telegram-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY },
      body: JSON.stringify({ widget: widgetUser, mode: 'login' })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.session) {
      toast('Ошибка входа Telegram: ' + (out.error || 'попробуйте снова'));
      showState('auth');
      return;
    }
    await sb.auth.setSession(out.session);
    await loadCrmOverview();
  };

  window.adminSignInGoogle = async function () {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) toast(error.message);
  };

  window.adminSignInEmail = async function () {
    const email = ($('admin-email')?.value || '').trim();
    if (!email.includes('@')) { toast('Введите корректный Email'); return; }
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname }
    });
    toast(error ? error.message : `Ссылка для входа отправлена на ${email}`);
  };

  window.adminSignOut = async function () {
    if (sb) await sb.auth.signOut();
    showState('auth');
    mountAdminTgWidget();
  };

  async function loadCrmOverview() {
    showState('loading');
    const resp = await callAdminApi({ action: 'overview' });
    if (resp.status === 401) {
      if ($('admin-identity')) $('admin-identity').textContent = 'Требуется вход';
      showState('auth');
      mountAdminTgWidget();
      return;
    }
    if (resp.status === 403) {
      if ($('admin-identity')) $('admin-identity').textContent = 'Доступ ограничен';
      if ($('denied-reason')) $('denied-reason').textContent = resp.data?.error || 'Недостаточно прав администратора.';
      showState('denied');
      return;
    }
    if (resp.status !== 200) {
      toast('Ошибка загрузки CRM: ' + (resp.data?.error || resp.status));
      showState('denied');
      return;
    }

    crmData = {
      users: resp.data.users || [],
      deals: resp.data.deals || [],
      orders: resp.data.orders || [],
      auditLogs: resp.data.auditLogs || []
    };
    const me = resp.data.admin || {};
    if ($('admin-identity')) $('admin-identity').textContent = `Администратор: ${me.display_name || 'Owner'}`;

    renderKpis();
    renderUsers();
    renderAuditLogs();
    showState('crm');
  }

  window.adminReload = loadCrmOverview;

  function renderKpis() {
    const users = crmData.users;
    const paidPlans = users.filter(u => u.plan && u.plan !== 'free').length;
    const dealsSum = crmData.deals.reduce((s, d) => s + Number(d.amount || 0), 0);
    const openOrders = crmData.orders.filter(o => o.status === 'open').length;

    if ($('kpi-users')) $('kpi-users').textContent = String(users.length);
    if ($('kpi-paid-plans')) $('kpi-paid-plans').textContent = String(paidPlans);
    if ($('kpi-deals-total')) $('kpi-deals-total').textContent = String(crmData.deals.length);
    if ($('kpi-deals-sum')) $('kpi-deals-sum').textContent = `${dealsSum.toLocaleString('ru-RU')} ₸`;
    if ($('kpi-orders-total')) $('kpi-orders-total').textContent = String(crmData.orders.length);
    if ($('kpi-orders-open')) $('kpi-orders-open').textContent = `${openOrders} открытых`;
  }

  window.renderUsers = function () {
    const box = $('users-container');
    if (!box) return;
    const planFilter = $('f-plan-filter')?.value || 'all';
    const q = ($('f-user-search')?.value || '').trim().toLowerCase();

    const filtered = crmData.users.filter(u => {
      if (planFilter !== 'all' && (u.plan || 'free') !== planFilter) return false;
      const hay = `${u.display_name || ''} ${u.first_name || ''} ${u.last_name || ''} ${u.telegram_username || ''} ${u.telegram_id || ''} ${u.city || ''}`.toLowerCase();
      return !q || hay.includes(q);
    });

    if (!filtered.length) {
      box.innerHTML = `<div class="p-8 text-center text-[13px] text-[#475569] rounded-2xl bg-[#F4F8FF]">Пользователи не найдены.</div>`;
      return;
    }

    const planBadgeCls = (p) => (p && p !== 'free') ? 'pill-emerald' : 'pill-neutral';
    const roleLabel = { freelancer: 'Фрилансер', agency: 'Команда', client: 'Заказчик' };

    box.innerHTML = filtered.map(u => {
      const m = u.metrics || {};
      const exp = u.plan_expires_at ? `до ${fmtDate(u.plan_expires_at)}` : 'без срока';
      const tgInfo = u.telegram_username ? `@${u.telegram_username}` : (u.telegram_id ? `ID ${u.telegram_id}` : 'Web');
      return `
        <article class="p-4 sm:p-5 rounded-2xl bg-white/85 border border-[#1877F2]/12 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="space-y-1.5 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-bold text-[15px] text-[#0F172A]">${esc(u.display_name || 'Без имени')}</span>
              <span class="px-2.5 py-0.5 rounded-full ${planBadgeCls(u.plan)} text-[11px] font-bold uppercase">${esc(u.plan || 'free')}</span>
              <span class="text-[11.5px] text-[#475569]">${esc(exp)}</span>
              ${u.is_admin ? '<span class="px-2 py-0.5 rounded-full pill-accent text-[10.5px] font-bold">ADMIN</span>' : ''}
            </div>
            <div class="text-[12.5px] text-[#475569] flex flex-wrap gap-x-3 gap-y-1">
              <span>${esc(tgInfo)}</span>
              <span>• ${esc(roleLabel[u.role] || u.role || 'Фрилансер')}</span>
              ${u.city ? `<span>• ${esc(u.city)}</span>` : ''}
              <span>• Рег: ${fmtDate(u.created_at)}</span>
            </div>
            <div class="flex flex-wrap gap-2 pt-1 text-[11.5px]">
              <span class="px-2.5 py-1 rounded-xl bg-[#F4F8FF] text-[#0F172A] font-medium">
                Сделки CRM: <strong>${m.deals_total || 0}</strong> (акт: ${m.deals_active || 0}, опл: ${m.deals_paid || 0}) • <strong>${Number(m.deals_amount_kzt || 0).toLocaleString('ru-RU')} ₸</strong>
              </span>
              <span class="px-2.5 py-1 rounded-xl bg-[#F4F8FF] text-[#0F172A] font-medium">
                Заказы биржи: <strong>${m.orders_total || 0}</strong> (откр: ${m.orders_open || 0})
              </span>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
            <button type="button" onclick="openSubModal('${u.id}')" class="px-4 py-2 rounded-full btn-apple text-[12px] font-semibold text-center">Подписка</button>
            <button type="button" onclick="openDetailsModal('${u.id}')" class="px-4 py-2 rounded-full btn-ghost text-[12px] font-semibold text-center">Заказы и сделки</button>
          </div>
        </article>`;
    }).join('');
  };

  function renderAuditLogs() {
    const box = $('audit-log-list');
    if (!box) return;
    const logs = crmData.auditLogs || [];
    if (!logs.length) {
      box.innerHTML = `<div class="p-6 text-center text-[13px] text-[#475569] rounded-2xl bg-[#F4F8FF]">Записей в журнале пока нет — они появятся после первого изменения тарифа.</div>`;
      return;
    }
    const nameById = {};
    crmData.users.forEach(u => { nameById[u.id] = u.display_name || u.telegram_username || u.id.slice(0, 8); });
    box.innerHTML = logs.map(l => `
      <div class="p-3.5 rounded-2xl bg-white/85 border border-[#1877F2]/10 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <div class="space-y-0.5">
          <div>
            <strong class="text-[#0F172A]">${esc(nameById[l.target_user_id] || l.target_user_id)}</strong>
            <span class="mx-1.5 text-[#64748B]">•</span>
            <span class="px-2 py-0.5 rounded-full pill-accent text-[11px] font-semibold uppercase">${esc(l.old_plan || 'free')} → ${esc(l.new_plan || 'free')}</span>
            ${l.new_expires_at ? `<span class="text-[#475569] ml-1.5">до ${fmtDate(l.new_expires_at)}</span>` : ''}
          </div>
          <div class="text-[11.5px] text-[#64748B]">Админ: ${esc(nameById[l.admin_id] || 'Admin')} ${l.note ? `• Комментарий: ${esc(l.note)}` : ''}</div>
        </div>
        <span class="text-[11.5px] text-[#64748B] tabular-nums">${fmtDateTime(l.created_at)}</span>
      </div>`).join('');
  }

  window.openSubModal = function (userId) {
    const u = crmData.users.find(x => x.id === userId);
    if (!u) return;
    editingUserId = userId;
    if ($('sub-user-name')) $('sub-user-name').textContent = u.display_name || u.telegram_username || 'Пользователь';
    if ($('sub-plan')) $('sub-plan').value = u.plan || 'free';
    if ($('sub-expires')) $('sub-expires').value = u.plan_expires_at ? String(u.plan_expires_at).slice(0, 10) : '';
    if ($('sub-note')) $('sub-note').value = '';
    $('sub-modal')?.classList.remove('hidden');
  };

  window.setExpiryPreset = function (days) {
    const dt = new Date();
    dt.setDate(dt.getDate() + days);
    const iso = dt.toISOString().slice(0, 10);
    if ($('sub-expires')) $('sub-expires').value = iso;
    if ($('sub-plan') && $('sub-plan').value === 'free') $('sub-plan').value = 'pro';
  };

  window.disableSubPreset = function () {
    if ($('sub-plan')) $('sub-plan').value = 'free';
    if ($('sub-expires')) $('sub-expires').value = '';
  };

  window.saveSubscription = async function () {
    if (!editingUserId) return;
    const btn = $('sub-save-btn');
    if (btn) btn.disabled = true;
    const plan = $('sub-plan')?.value || 'free';
    const expDate = $('sub-expires')?.value || '';
    const plan_expires_at = (plan !== 'free' && expDate) ? `${expDate}T23:59:59Z` : null;
    const note = ($('sub-note')?.value || '').trim();

    const resp = await callAdminApi({
      action: 'update_subscription',
      target_user_id: editingUserId,
      plan,
      plan_expires_at,
      note
    });
    if (btn) btn.disabled = false;
    if (resp.status !== 200) {
      toast('Ошибка: ' + (resp.data?.error || resp.status));
      return;
    }
    closeAdminModal('sub-modal');
    toast(`Тариф обновлён на ${plan.toUpperCase()}`);
    await loadCrmOverview();
  };

  window.openDetailsModal = function (userId) {
    const u = crmData.users.find(x => x.id === userId);
    if (!u) return;
    if ($('det-user-name')) $('det-user-name').textContent = `${u.display_name || 'Пользователь'} • Заказы и сделки`;
    const uDeals = crmData.deals.filter(d => d.user_id === userId);
    const uOrders = crmData.orders.filter(o => o.owner_id === userId);

    const dealsHtml = uDeals.length ? uDeals.map(d => `
      <div class="p-3 rounded-xl bg-[#F4F8FF] flex flex-wrap justify-between gap-2 text-[12.5px]">
        <div><strong>№ ${esc(d.num)} • ${esc(d.client)}</strong><div class="text-[11.5px] text-[#475569]">${esc(d.service)}</div></div>
        <div class="text-right"><strong class="tabular-nums">${Number(d.amount || 0).toLocaleString('ru-RU')} ₸</strong><div class="text-[11px] text-[#1877F2]">${esc(d.status)}</div></div>
      </div>`).join('') : `<div class="text-[12.5px] text-[#64748B]">Сделок в CRM пока нет.</div>`;

    const ordersHtml = uOrders.length ? uOrders.map(o => `
      <div class="p-3 rounded-xl bg-[#F4F8FF] flex flex-wrap justify-between gap-2 text-[12.5px]">
        <div><strong>${esc(o.title)}</strong><div class="text-[11.5px] text-[#475569]">${esc(o.section)} • ${esc(o.city || 'РК')}</div></div>
        <div class="text-right"><strong>${esc(o.budget)}</strong><div class="text-[11px] text-[#10B981]">${esc(o.status)}</div></div>
      </div>`).join('') : `<div class="text-[12.5px] text-[#64748B]">Заказов на бирже пока нет.</div>`;

    if ($('det-body')) {
      $('det-body').innerHTML = `
        <div class="space-y-2"><div class="font-bold text-[13.5px] text-[#0F172A]">Сделки CRM (${uDeals.length})</div>${dealsHtml}</div>
        <div class="space-y-2 pt-3 border-t border-[#1877F2]/10"><div class="font-bold text-[13.5px] text-[#0F172A]">Заказы на бирже (${uOrders.length})</div>${ordersHtml}</div>`;
    }
    $('details-modal')?.classList.remove('hidden');
  };

  window.closeAdminModal = function (id) {
    $(id)?.classList.add('hidden');
  };

  document.addEventListener('DOMContentLoaded', async () => {
    if (!sb) {
      if ($('denied-reason')) $('denied-reason').textContent = 'Supabase не настроен в js/config.js.';
      showState('denied');
      return;
    }
    const { data } = await sb.auth.getSession();
    if (!data?.session && inTelegram) {
      const res = await fetch(`${C.SUPABASE_URL}/functions/v1/telegram-auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY },
        body: JSON.stringify({ initData: tg.initData, mode: 'login' })
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.session) await sb.auth.setSession(out.session);
    }
    await loadCrmOverview();
  });
})();
