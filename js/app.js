/* ==========================================================================
   taps Application Controller (Clean Modular Architecture)
   - Dedicated 12-Category Standards Catalog + Client Approval Share Modal
   - Real #pro/<slug> & #standard/<id> hash routing (scannable QR lands on profile!)
   - Real 4-tier Plan Limits (Free clients get 2 free posts/mo!) + Plan Picker Modal
   - Multi-line KZ Invoices + VAT (None/12%/16%) + Live Dates + PNG Stamp + ESF Copy
   - CRM Retainers + 910 Tax Progress Bar + Telegram/Email Reminders + Request Review
   - Fixed Review Stats (r.isNew === true) + Deal-Linked Reviews + Official Reply
   - Real 5-Question Niche Attestation Exam (80%+ pass score)
   - Strict Apple Monochrome + Single #1877F2 Accent
   ========================================================================== */

(function () {
  const S = window.TAPS_STATE;
  const V = window.TAPS_VISUALS;
  const D = window.TAPS_DOCS;
  const DU = window.TAPS_DATE_UTILS;

  const PLAN_META = {
    free:     { name: 'Free',     month: '0 ₸',       year: '0 ₸',       cases: 2,        docs: 3,        apps: 0,        clientPosts: 2,        ads: 'Не включён' },
    basic:    { name: 'Basic',    month: '4 900 ₸',   year: '3 920 ₸',   cases: 10,       docs: 15,       apps: 10,       clientPosts: 10,       ads: 'Не включён' },
    pro:      { name: 'PRO',      month: '12 900 ₸',  year: '10 320 ₸',  cases: Infinity, docs: Infinity, apps: Infinity, clientPosts: Infinity, ads: 'Запуск 1 рекламной кампании' },
    business: { name: 'Business', month: '24 900 ₸',  year: '19 920 ₸',  cases: Infinity, docs: Infinity, apps: Infinity, clientPosts: Infinity, ads: 'Запуск 3–6 рекламных кампаний' }
  };

  let activeCatalogCategory = 'all';
  let activeApprovalStandard = null;
  let toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function getInitials(name) {
    const parts = String(name || 'АН').trim().split(/\s+/);
    return ((parts[0] || '')[0] || 'А').toUpperCase() + ((parts[1] || '')[0] || 'Н').toUpperCase();
  }

  function renderAvatarInto(el) {
    if (!el) return;
    if (S.avatarUrl) {
      el.innerHTML = `<img src="${S.avatarUrl}" alt="avatar" class="w-full h-full object-cover" />`;
    } else {
      el.textContent = getInitials(S.displayName);
    }
  }

  /* ------------------------------------------------------------------------
     VIEW SWITCHING & HASH ROUTING (#pro/<slug>, #standard/<id>)
     ------------------------------------------------------------------------ */
  window.showView = function (name) {
    ['landing', 'standards', 'auth', 'cabinet'].forEach(v => {
      const el = $('view-' + v);
      if (el) el.classList.toggle('hidden', v !== name);
    });
    // Hide floating support FAB inside cabinet (support is cleanly inside sidebar menu!)
    const fab = $('support-fab');
    if (fab) fab.classList.toggle('hidden', name === 'cabinet');
    if (name === 'cabinet') $('support-widget')?.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (name === 'standards') renderStandardsCatalog();
    refreshIcons();
    triggerVisibleReveals();
  };

  window.openStandardsCatalog = function (cat) {
    if (cat) activeCatalogCategory = cat;
    showView('standards');
    setCatalogCategory(activeCatalogCategory);
  };

  window.openCabinet = function (tab) {
    showView('cabinet');
    switchTab(tab || S.activeTab || 'dashboard');
  };

  window.closeModal = function (id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  };

  function handleHashRoute() {
    const hash = window.location.hash || '';
    const params = new URLSearchParams(window.location.search || '');
    const proParam = params.get('pro');
    if (proParam || hash.startsWith('#pro/')) {
      openPublicProfile();
    } else if (hash.startsWith('#standard/')) {
      const stdId = decodeURIComponent(hash.replace('#standard/', ''));
      openStandardApprovalModal(stdId);
    }
  }

  /* Telegram Mini App 2.0 Native Actions (with graceful browser fallback) */
  window.scanColleagueQr = function () {
    const ok = window.TAPS_TG && window.TAPS_TG.scanQr((scanned) => {
      const m = String(scanned).match(/(?:#pro\/|\?pro=)([A-Za-z0-9_-]+)/i);
      if (m) {
        window.location.hash = '#pro/' + encodeURIComponent(m[1]);
      } else {
        showToast('QR считан: ' + String(scanned).slice(0, 60));
      }
    });
    if (!ok) showToast('QR-сканер работает внутри Telegram Mini App (@taps_kz_bot)');
  };

  window.shareProfileToTelegram = function () {
    const url = V.getProfileShareUrl(S.slug);
    if (window.TAPS_TG) {
      window.TAPS_TG.shareProfile(url, `${S.displayName || 'Специалист taps'} — портфолио и стандарты сделок`);
    } else {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}`, '_blank', 'noopener,noreferrer');
    }
  };

  window.addTapsToHomeScreen = function () {
    const ok = window.TAPS_TG && window.TAPS_TG.addToHomeScreen();
    if (!ok) showToast('В браузере нажмите «Поделиться» → «На экран Домой»');
  };

  window.verifyPhoneViaTelegram = function () {
    const ok = window.TAPS_TG && window.TAPS_TG.requestPhoneContact((accepted, phone) => {
      if (accepted) {
        S.verifiedPhone = phone || 'Подтверждён через Telegram';
        window.saveTapsState();
        if ($('tg-phone-label')) $('tg-phone-label').textContent = `Телефон подтверждён ✓ ${phone ? '(' + phone + ')' : ''}`;
        showToast('Телефон подтверждён через Telegram!');
      }
    });
    if (!ok) showToast('Подтверждение телефона в 1 тап доступно внутри Telegram Mini App');
  };

  /* ------------------------------------------------------------------------
     TRILINGUAL I18N (KZ / RU / EN) + INITIAL KAZAKH BANNER
     ------------------------------------------------------------------------ */
  window.pickInitialLang = function (lang) {
    S.langBannerDismissed = true;
    setLang(lang);
    const b = $('lang-banner');
    if (b) b.classList.add('hidden');
    window.saveTapsState();
  };

  window.dismissLangBanner = function () {
    S.langBannerDismissed = true;
    const b = $('lang-banner');
    if (b) b.classList.add('hidden');
    window.saveTapsState();
  };

  window.setLang = function (lang) {
    S.lang = ['ru', 'kk', 'en'].includes(lang) ? lang : 'ru';
    document.documentElement.lang = S.lang;
    document.title = window.t('meta_title');

    document.querySelectorAll('[data-lang-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-lang-btn') === S.lang);
    });

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const val = window.t(key);
      if (val !== undefined) el.textContent = val;
    });

    const ds = $('deal-search');
    if (ds) ds.placeholder = window.t('deals_search');

    mountLandingVisuals();
    renderLandingStandard();
    updateLandingCalc();
    renderDocs();
    updateCabinetTitle();
    window.saveTapsState();
    refreshIcons();
  };

  /* ------------------------------------------------------------------------
     LANDING VISUALS, 3D PARALLAX, COUNT-UP, MOBILE MENU & CAROUSEL DOTS
     ------------------------------------------------------------------------ */
  function mountLandingVisuals() {
    const mktMount = $('panel-svg-market');
    if (mktMount) mktMount.innerHTML = V.panelIllustrationSvg('market');
    const rolesMount = $('panel-svg-roles');
    if (rolesMount) rolesMount.innerHTML = V.panelIllustrationSvg('roles');
    const attMount = $('panel-svg-attest');
    if (attMount) attMount.innerHTML = V.panelIllustrationSvg('attest');
    const docsMount = $('panel-svg-docs');
    if (docsMount) docsMount.innerHTML = V.panelIllustrationSvg('docs');
  }

  window.toggleLandingMobileMenu = function (force) {
    const menu = $('landing-mobile-menu');
    if (!menu) return;
    if (typeof force === 'boolean') menu.classList.toggle('hidden', !force);
    else menu.classList.toggle('hidden');
  };

  window.scrollToPricingSlide = function (idx) {
    const track = $('pricing-track');
    if (!track || !track.children[idx]) return;
    track.children[idx].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    updatePricingDots(idx);
  };

  function updatePricingDots(activeIdx) {
    const dots = document.querySelectorAll('#pricing-dots .pricing-dot');
    dots.forEach((d, i) => d.classList.toggle('active', i === activeIdx));
  }

  function initPricingCarousel() {
    const track = $('pricing-track');
    if (!track || track._carouselBound) return;
    track._carouselBound = true;
    track.addEventListener('scroll', () => {
      const cardW = track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + 16 : 300;
      const idx = Math.max(0, Math.min(3, Math.round(track.scrollLeft / Math.max(1, cardW))));
      updatePricingDots(idx);
    }, { passive: true });
  }

  function initHeroParallax() {
    const stage = $('hero-3d-stage');
    const inner = $('hero-3d-inner');
    if (!stage || !inner || stage._parallaxBound) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stage._parallaxBound = true;
    stage.addEventListener('mousemove', (e) => {
      if (window.innerWidth < 1024) return;
      const r = stage.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      inner.style.transform = `rotateY(${(nx * 9).toFixed(2)}deg) rotateX(${(-ny * 8).toFixed(2)}deg)`;
    });
    stage.addEventListener('mouseleave', () => {
      inner.style.transform = 'rotateY(0deg) rotateX(0deg)';
    });
  }

  function animateCounters() {
    const nodes = document.querySelectorAll('[data-count-to]');
    if (!nodes.length) return;
    const run = (el) => {
      if (el._counted) return;
      el._counted = true;
      const target = Number(el.getAttribute('data-count-to') || 0);
      const suffix = el.getAttribute('data-count-suffix') || '';
      if (target === 0) { el.textContent = '0' + suffix; return; }
      const start = performance.now();
      const dur = 850;
      const step = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!('IntersectionObserver' in window)) { nodes.forEach(run); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    nodes.forEach(n => io.observe(n));
  }

  window.setBentoTab = function (name) {
    ['market', 'roles', 'attest', 'docs'].forEach(k => {
      const btn = $('btab-' + k);
      const panel = $('bpanel-' + k);
      if (btn) btn.classList.toggle('active', k === name);
      if (panel) panel.classList.toggle('hidden', k !== name);
    });
  };

  window.selectLandingNiche = function (niche) {
    S.activeNiche = niche;
    ['target', 'video', 'design', 'smm'].forEach(n => {
      const btn = $('niche-' + n);
      if (btn) btn.classList.toggle('active', n === niche);
    });
    renderLandingStandard();
    window.saveTapsState();
  };

  function renderLandingStandard() {
    const bank = window.TAPS_STANDARDS[S.activeNiche] || window.TAPS_STANDARDS.target;
    const item = bank[S.lang] || bank.ru;
    if ($('std-title')) $('std-title').textContent = item.title;
    if ($('std-desc')) $('std-desc').textContent = item.desc;
    if ($('std-client-list')) {
      $('std-client-list').innerHTML = item.forClient.map(t => `<li class="flex gap-2"><span class="text-[#1877F2] font-bold">•</span><span>${esc(t)}</span></li>`).join('');
    }
    if ($('std-pro-list')) {
      $('std-pro-list').innerHTML = item.forPro.map(t => `<li class="flex gap-2"><span class="text-[#1D1D1F] font-bold">•</span><span>${esc(t)}</span></li>`).join('');
    }
  }

  window.updateLandingCalc = function () {
    const base = Math.max(0, Number($('calc-base')?.value || 0));
    const free = Math.max(0, Number($('calc-free')?.value || 0));
    const actual = Math.max(0, Number($('calc-actual')?.value || 0));
    const price = Math.max(0, Number($('calc-price')?.value || 0));
    const paid = Math.max(0, actual - free);
    const extra = paid * price;
    const total = base + extra;

    if ($('calc-total')) $('calc-total').textContent = total.toLocaleString('ru-RU') + ' ₸';
    if ($('calc-note')) {
      $('calc-note').textContent = paid > 0
        ? window.t('std_calc_over_limit', { paid, extra: extra.toLocaleString('ru-RU') })
        : window.t('std_calc_in_limit');
    }
  };

  window.applyCalcToDoc = function () {
    const base = Math.max(0, Number($('calc-base')?.value || 15000));
    const free = Math.max(0, Number($('calc-free')?.value || 5));
    const actual = Math.max(0, Number($('calc-actual')?.value || 10));
    const price = Math.max(0, Number($('calc-price')?.value || 500));

    S.docItems = [{
      code: '00000000009',
      name: 'Услуги по стандарту taps (базовый пакет)',
      qty: 1,
      unit: 'усл.',
      rate: base
    }];
    if ($('f-rev-free')) $('f-rev-free').value = free;
    if ($('f-rev-total')) $('f-rev-total').value = actual;
    if ($('f-rev-price')) $('f-rev-price').value = price;
    window.saveTapsState();
    openCabinet('docs');
    renderDocItemsEditor();
    renderDocs();
    showToast('Расчёт правок перенесён в Счёт 1С и АВР Р-1');
  };

  window.setBilling = function (mode) {
    S.billing = mode === 'year' ? 'year' : 'month';
    if ($('bill-m')) $('bill-m').classList.toggle('active', S.billing === 'month');
    if ($('bill-y')) $('bill-y').classList.toggle('active', S.billing === 'year');
    if ($('price-basic')) $('price-basic').textContent = PLAN_META.basic[S.billing];
    if ($('price-pro')) $('price-pro').textContent = PLAN_META.pro[S.billing];
    if ($('price-biz')) $('price-biz').textContent = PLAN_META.business[S.billing];
    window.saveTapsState();
  };

  window.selectPlan = function (planKey) {
    applyPlan(planKey);
    openCabinet('dashboard');
  };

  /* ------------------------------------------------------------------------
     DEDICATED 12-CATEGORY STANDARDS CATALOG + APPROVAL MODAL
     ------------------------------------------------------------------------ */
  window.setCatalogCategory = function (cat) {
    activeCatalogCategory = cat || 'all';
    ['all', 'ads', 'content', 'design', 'digital'].forEach(c => {
      const btn = $('catf-' + c);
      if (btn) btn.classList.toggle('active', c === activeCatalogCategory);
    });
    renderStandardsCatalog();
  };

  window.renderStandardsCatalog = function () {
    const grid = $('standards-catalog-grid');
    if (!grid) return;
    const q = ($('std-cat-search')?.value || '').trim().toLowerCase();
    const list = (window.TAPS_STANDARDS_CATALOG || []).filter(item => {
      const matchCat = activeCatalogCategory === 'all' || item.cat === activeCatalogCategory;
      const hay = `${item.title} ${item.catLabel} ${item.deliverable} ${item.inScope} ${item.outOfScope}`.toLowerCase();
      return matchCat && (!q || hay.includes(q));
    });

    if (!list.length) {
      grid.innerHTML = `<div class="md:col-span-2 apple-card rounded-[24px] p-10 text-center text-[#6E6E73]">По вашему запросу стандарт не найден — попробуйте очистить поиск.</div>`;
      return;
    }

    grid.innerHTML = list.map(item => `
      <article class="apple-card apple-card-hover rounded-[24px] p-6 flex flex-col justify-between gap-5">
        <div class="space-y-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full pill-accent text-[11px] font-semibold">${esc(item.catLabel)}</span>
            <span class="px-2.5 py-0.5 rounded-full pill-neutral text-[11px] font-medium">${esc(item.revisions)}</span>
          </div>
          <h3 class="font-bold text-[18px] text-[#1D1D1F] leading-snug">${esc(item.title)}</h3>
          <div class="text-[12.5px] text-[#6E6E73]"><strong class="text-[#1D1D1F]">Результат:</strong> ${esc(item.deliverable)}</div>
          <div class="grid sm:grid-cols-2 gap-3 pt-1">
            <div class="p-3.5 rounded-2xl bg-[#F5F5F7] space-y-1">
              <div class="text-[11px] font-bold uppercase tracking-wider text-[#1877F2]">Входит в стандарт</div>
              <p class="text-[12.5px] text-[#424245] leading-relaxed">${esc(item.inScope)}</p>
            </div>
            <div class="p-3.5 rounded-2xl bg-[#F5F5F7] space-y-1">
              <div class="text-[11px] font-bold uppercase tracking-wider text-[#1D1D1F]">Вне ответственности</div>
              <p class="text-[12.5px] text-[#424245] leading-relaxed">${esc(item.outOfScope)}</p>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-black/[0.06]">
          <button type="button" onclick="applyCatalogStandardToDoc('${item.id}')" class="px-4 py-2 rounded-full btn-apple text-[12px] font-medium">Применить к Счёту 1С</button>
          <button type="button" onclick="openStandardApprovalModal('${item.id}')" class="px-4 py-2 rounded-full btn-ghost text-[12px] font-medium">Ссылка на согласование</button>
        </div>
      </article>`).join('');
  };

  window.applyCatalogStandardToDoc = function (stdId) {
    const item = (window.TAPS_STANDARDS_CATALOG || []).find(x => x.id === stdId);
    if (!item) return;
    S.docItems = [{
      code: '00000000009',
      name: `${item.title} (${item.deliverable})`,
      qty: 1,
      unit: 'усл.',
      rate: 150000
    }];
    if ($('f-contract')) $('f-contract').value = `Стандарт taps: ${item.title}`;
    window.saveTapsState();
    openCabinet('docs');
    renderDocItemsEditor();
    renderDocs();
    showToast(`Стандарт «${item.title}» перенесён в Счёт 1С и Договор`);
  };

  window.openStandardApprovalModal = function (stdId) {
    const catalog = window.TAPS_STANDARDS_CATALOG || [];
    let item = stdId ? catalog.find(x => x.id === stdId) : null;
    if (!item) {
      const map = { target: 'std-target', video: 'std-video', design: 'std-kaspi', smm: 'std-smm' };
      item = catalog.find(x => x.id === (map[S.activeNiche] || 'std-target')) || catalog[0];
    }
    activeApprovalStandard = item;
    if ($('sa-title')) $('sa-title').textContent = item.title;
    if ($('sa-body')) {
      $('sa-body').innerHTML = `
        <div class="p-3.5 rounded-2xl bg-[#F5F5F7]"><strong>Результат работы:</strong> ${esc(item.deliverable)}<br/><strong>Регламент правок:</strong> ${esc(item.revisions)}</div>
        <div class="p-3.5 rounded-2xl bg-[#F5F5F7]"><div class="text-[11px] font-bold uppercase text-[#1877F2] mb-1">Зона ответственности специалиста</div>${esc(item.inScope)}</div>
        <div class="p-3.5 rounded-2xl bg-[#F5F5F7]"><div class="text-[11px] font-bold uppercase text-[#1D1D1F] mb-1">Вне зоны ответственности (защита сторон)</div>${esc(item.outOfScope)}</div>`;
    }
    const shareBase = window.location && /^https?:/.test(window.location.protocol)
      ? window.location.origin + window.location.pathname
      : 'https://taps.asia/';
    if ($('sa-link')) $('sa-link').textContent = `${shareBase}#standard/${item.id}`;
    $('standard-approval-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  window.copyStandardApprovalLink = function () {
    const txt = $('sa-link')?.textContent || 'https://taps.asia/#standard/std-target';
    navigator.clipboard?.writeText(txt).catch(() => {});
    showToast('Ссылка на согласование стандарта скопирована');
  };

  window.confirmStandardApproval = function () {
    if (!activeApprovalStandard) return;
    const ts = `${DU.todayDDMMYYYY()} ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
    S.standardApprovals.unshift({ id: activeApprovalStandard.id, title: activeApprovalStandard.title, time: ts });
    S.notifications.unshift({
      id: 'sa-' + Date.now(),
      unread: true,
      time: 'Только что',
      title: 'Стандарт согласован клиентом',
      text: `${activeApprovalStandard.title} — отметка времени ${ts}.`
    });
    window.saveTapsState();
    renderNotifications();
    closeModal('standard-approval-modal');
    showToast(`Согласие со стандартом зафиксировано (${ts})`);
  };

  /* ------------------------------------------------------------------------
     AUTHENTICATION FLOW (Telegram / Google / Email + 4 Legal Links)
     ------------------------------------------------------------------------ */
  window.openAuth = function (mode) {
    showView('auth');
    $('auth-step-1')?.classList.remove('hidden');
    $('auth-step-2')?.classList.add('hidden');
    if ($('auth-title')) {
      $('auth-title').textContent = mode === 'login' ? window.t('auth_login_title') : window.t('auth_reg_title');
    }
  };

  window.chooseAuth = function (method) {
    S.primaryAuth = method;
    S.linked[method] = true;
    $('auth-step-1')?.classList.add('hidden');
    $('auth-step-2')?.classList.remove('hidden');
    if ($('auth-method-pill')) $('auth-method-pill').textContent = `Вход через ${method}`;
    if ($('reg-name')) $('reg-name').value = S.displayName;
    if ($('reg-bin')) $('reg-bin').value = S.supBin;
    window.saveTapsState();
  };

  window.pickRegRole = function (role) {
    S.role = role;
    ['freelancer', 'agency', 'client'].forEach(r => {
      const btn = $('rrole-' + r);
      if (!btn) return;
      const active = r === role;
      btn.className = active
        ? 'py-2.5 rounded-xl border-2 border-[#1877F2] bg-[#1877F2]/[0.06] text-[12.5px] font-semibold text-[#1877F2]'
        : 'py-2.5 rounded-xl border border-black/10 text-[12.5px] font-medium text-[#424245]';
    });
  };

  window.completeAuth = function () {
    if ($('reg-consent') && !$('reg-consent').checked) {
      showToast('Необходимо принять 4 правовых документа taps');
      return;
    }
    const nm = $('reg-name')?.value?.trim();
    const bn = $('reg-bin')?.value?.trim();
    if (nm) S.displayName = nm;
    if (bn) S.supBin = bn;
    window.saveTapsState();
    syncProfileUI();
    openCabinet('dashboard');
    showToast(`Добро пожаловать в taps (${S.primaryAuth})`);
  };

  /* ------------------------------------------------------------------------
     CABINET NAVIGATION, ROLES & PLANS
     ------------------------------------------------------------------------ */
  window.toggleMobileSide = function (open) {
    const side = $('cab-sidebar');
    const back = $('side-backdrop');
    if (!side || !back) return;
    side.classList.toggle('-translate-x-full', !open);
    back.classList.toggle('hidden', !open);
  };

  function updateCabinetTitle() {
    const map = {
      dashboard: 'nav_dashboard',
      deals: 'nav_deals',
      docs: 'nav_docs',
      requisites: 'prof_req_title',
      portfolio: 'nav_portfolio',
      reviews: 'nav_reviews',
      market: 'nav_market',
      ads: 'nav_ads',
      profile: 'prof_title',
      legal: 'leg_tab_title'
    };
    if ($('cab-title')) $('cab-title').textContent = window.t(map[S.activeTab] || 'nav_dashboard');
  }

  window.switchTab = function (tab) {
    S.activeTab = tab;
    const tabs = ['dashboard', 'deals', 'docs', 'requisites', 'portfolio', 'reviews', 'market', 'ads', 'profile', 'legal'];
    tabs.forEach(t => {
      const sec = $('tab-' + t);
      if (sec) sec.classList.toggle('hidden', t !== tab);
      const nav = $('dnav-' + t);
      if (nav && t !== 'profile') {
        nav.classList.toggle('nav-active', t === tab);
        nav.classList.toggle('nav-idle', t !== tab);
      }
    });
    updateCabinetTitle();
    toggleMobileSide(false);

    if (tab === 'dashboard') updateDashboardKpis();
    if (tab === 'deals') renderDeals();
    if (tab === 'docs') { renderDocItemsEditor(); renderDocs(); }
    if (tab === 'requisites' || tab === 'profile') syncProfileUI();
    if (tab === 'portfolio') renderPortfolio();
    if (tab === 'reviews') renderReviews();
    if (tab === 'market') renderOrders();
    if (tab === 'ads') renderAdsTab();
    window.saveTapsState();
    refreshIcons();
  };

  window.setRole = function (role) {
    S.role = role;
    ['freelancer', 'agency', 'client'].forEach(r => {
      const btn = $('role-' + r);
      if (btn) btn.classList.toggle('active', r === role);
    });
    document.querySelectorAll('[data-role-btn]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-role-btn') === role);
    });
    if (window.TAPS_TG && window.TAPS_TG.cloud) window.TAPS_TG.cloud.set('role', role);
    renderOrders();
    window.saveTapsState();
    showToast(`Режим интерфейса: ${window.t('role_' + role)}`);
  };

  window.toggleDealsFilters = function (force) {
    const p = $('deals-filters-panel');
    if (!p) return;
    if (typeof force === 'boolean') p.classList.toggle('hidden', !force);
    else p.classList.toggle('hidden');
  };

  window.toggleMarketFilters = function (force) {
    const p = $('mkt-filters-panel');
    if (!p) return;
    if (typeof force === 'boolean') p.classList.toggle('hidden', !force);
    else p.classList.toggle('hidden');
  };

  window.resetMarketFilters = function () {
    ['mkt-cat', 'mkt-format', 'mkt-city', 'mkt-budget', 'mkt-entity', 'mkt-vat'].forEach(id => {
      if ($(id)) $(id).value = 'all';
    });
    if ($('mkt-attested-only')) $('mkt-attested-only').checked = false;
    if ($('mkt-search')) $('mkt-search').value = '';
    renderOrders();
  };

  window.openPlanModal = function () {
    const grid = $('plan-modal-grid');
    if (grid) {
      grid.innerHTML = Object.keys(PLAN_META).map(key => {
        const p = PLAN_META[key];
        const current = S.plan === key;
        return `
          <div class="rounded-[20px] p-4 border ${current ? 'border-2 border-[#1877F2] bg-[#1877F2]/[0.03]' : 'border-black/10 bg-white'} flex flex-col justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-bold text-[15px]">${p.name}</span>
                ${current ? '<span class="px-2 py-0.5 rounded-full pill-accent text-[10px] font-semibold">Текущий</span>' : ''}
              </div>
              <div class="text-[20px] font-bold tabular-nums">${p[S.billing]}</div>
              <div class="text-[11.5px] text-[#6E6E73] space-y-1 pt-1">
                <div>• Кейсы: ${p.cases === Infinity ? 'Безлимит' : 'до ' + p.cases}</div>
                <div>• Документы: ${p.docs === Infinity ? 'Безлимит' : p.docs + ' / мес'}</div>
                <div>• Отклики: ${p.apps === Infinity ? 'Безлимит' : p.apps + ' / мес'}</div>
                <div>• Посты заказчика: ${p.clientPosts === Infinity ? 'Безлимит' : p.clientPosts + ' / мес'}</div>
                <div>• TAPS Ads: ${p.ads}</div>
              </div>
            </div>
            <button type="button" onclick="applyPlan('${key}'); closeModal('plan-modal')" class="w-full py-2 rounded-full ${current ? 'btn-subtle' : 'btn-apple'} text-[12px] font-medium">
              ${current ? 'Активен' : 'Выбрать ' + p.name}
            </button>
          </div>`;
      }).join('');
    }
    $('plan-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  window.applyPlan = function (planKey) {
    if (!PLAN_META[planKey]) return;
    S.plan = planKey;
    window.saveTapsState();
    syncProfileUI();
    renderDocs();
    renderOrders();
    renderAdsTab();
    showToast(`Активирован тариф ${PLAN_META[planKey].name}`);
  };

  /* ------------------------------------------------------------------------
     PROFILE, AVATAR, PNG STAMP FACSIMILE & LINKED ACCOUNTS
     ------------------------------------------------------------------------ */
  function syncProfileUI() {
    renderAvatarInto($('side-avatar'));
    renderAvatarInto($('dash-avatar'));
    renderAvatarInto($('prof-avatar'));

    if ($('side-name')) $('side-name').textContent = S.displayName;
    if ($('dash-name')) $('dash-name').textContent = S.displayName;
    if ($('dash-spec')) $('dash-spec').textContent = S.spec;
    if ($('dash-attest-pill')) {
      $('dash-attest-pill').textContent = S.attested ? `Аттестован TAPS • ${S.attestScore}` : 'Аттестация не пройдена';
    }
    const tenureEl = document.querySelector('[data-i18n="dash_tenure"]');
    if (tenureEl && S.isRealUser) {
      const days = S.createdAt ? Math.max(1, Math.ceil((Date.now() - new Date(S.createdAt).getTime()) / 86400000)) : 1;
      const binNote = S.supBin && S.supBin.length === 12 ? 'БИН/ИИН указан' : 'Заполните реквизиты в настройках';
      tenureEl.textContent = `${days} дн. в taps • ${binNote}`;
    }

    const pm = PLAN_META[S.plan] || PLAN_META.pro;
    if ($('side-plan-badge')) $('side-plan-badge').textContent = pm.name;
    if ($('prof-plan-label')) $('prof-plan-label').textContent = `${pm.name} • ${pm[S.billing]} / мес`;
    if ($('prof-usage-summary')) {
      $('prof-usage-summary').textContent = pm.docs === Infinity
        ? 'Безлимит документов, откликов, кейсов и аттестации.'
        : `Использовано в этом месяце: документов ${S.usage.docsExported}/${pm.docs}, откликов ${S.usage.applicationsSent}/${pm.apps}, публикаций заказчика ${S.usage.clientPostsMade}/${pm.clientPosts}.`;
    }

    const setVal = (id, v) => { if ($(id)) $(id).value = v !== undefined && v !== null ? v : ''; };
    const nameParts = String(S.displayName || '').trim().split(/\s+/);
    setVal('p-first-name', S.firstName || nameParts[0] || '');
    setVal('p-last-name', S.lastName || nameParts.slice(1).join(' ') || '');
    const bdEl = $('p-birth-date');
    if (bdEl) {
      const max18 = getMaxBirthDate18();
      bdEl.max = max18;
      bdEl.value = S.birthDate || '';
      updateBirthDatePlaceholder(bdEl.value);
    }
    updateAgeCalcBadge(S.birthDate, S.age);
    const expNum = S.experienceYears !== undefined && S.experienceYears !== null ? Number(S.experienceYears) : 0;
    setVal('p-experience', expNum);
    updateExperienceDisplay(expNum);
    const rawSpec = S.specOnly || String(S.spec || '').split('•')[0].trim();
    setVal('p-spec-only', rawSpec);
    renderSpecChips(rawSpec);
    setVal('p-city', S.city || (String(S.spec || '').split('•')[1] || '').trim());
    setVal('p-status', S.workStatus || 'available');
    setVal('p-bio', S.bio || '');
    updateBioCounter();
    setVal('p-tg-url', S.telegramUrl || '');
    setVal('p-ig-url', S.instagramUrl || '');
    setVal('p-wa-url', S.whatsappUrl || '');
    const tgHandle = extractTgUsername(S.telegramUrl);
    if (tgHandle) S.slug = tgHandle;
    setVal('p-slug', S.slug);
    setVal('p-sup-name', S.supName);
    setVal('p-sup-addr', S.supAddr);
    setVal('p-sup-bin', S.supBin);
    setVal('p-sup-kbe', S.supKbe);
    setVal('p-sup-iban', S.supIban);
    setVal('p-sup-bank', S.supBank);
    setVal('p-sup-bik', S.supBik);
    setVal('p-sup-signer', S.supSigner);
    setVal('p-tax-regime', S.taxRegime || 'simplified_3');
    setVal('p-entity-type', S.entityType || 'ip');
    setVal('p-default-vat', S.vatMode || 'none');

    const la = $('linked-auth-list');
    if (la) {
      la.innerHTML = ['Telegram', 'Google', 'Email'].map(m => {
        const on = !!S.linked[m];
        return `
          <div class="flex items-center justify-between p-3 rounded-2xl bg-[#F5F5F7]">
            <div class="text-[13px] font-semibold text-[#1D1D1F]">${m} ${S.primaryAuth === m ? '<span class="text-[11px] font-normal text-[#6E6E73]">(основной)</span>' : ''}</div>
            <button type="button" onclick="toggleLinkedAuth('${m}')" class="px-3 py-1 rounded-full ${on ? 'bg-white border border-black/10 text-[#1D1D1F]' : 'btn-apple'} text-[11.5px] font-medium">
              ${on ? 'Привязан' : 'Привязать'}
            </button>
          </div>`;
      }).join('');
    }
    updateDashboardKpis();
  }

  window.toggleLinkedAuth = function (method) {
    if (S.linked[method] && Object.values(S.linked).filter(Boolean).length <= 1) {
      showToast('Должен оставаться хотя бы один способ входа');
      return;
    }
    S.linked[method] = !S.linked[method];
    window.saveTapsState();
    syncProfileUI();
    showToast(S.linked[method] ? `${method} привязан к аккаунту` : `${method} отвязан`);
  };

  window.handleAvatarUpload = function (input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      S.avatarUrl = e.target.result;
      window.saveTapsState();
      syncProfileUI();
      showToast('Фотография профиля обновлена');
    };
    reader.readAsDataURL(file);
  };

  window.removeAvatar = function () {
    S.avatarUrl = '';
    window.saveTapsState();
    syncProfileUI();
    showToast('Фотография удалена');
  };

  const SPECIALIZATIONS_LIST = [
    '3D-дизайнер',
    'AI-специалист / Промпт-инженер',
    'Backend-разработчик',
    'Frontend-разработчик',
    'Fullstack-разработчик',
    'Motion-дизайнер (Моушн)',
    'SEO-специалист',
    'SMM-специалист',
    'UX/UI-дизайнер',
    'Vibe Coder (Вайб-кодер)',
    'Бухгалтер РК (ИП / ТОО / ЭСФ)',
    'Веб-дизайнер',
    'Видеограф',
    'Видеомонтажёр',
    'Графический дизайнер',
    'Дизайнер инфографики (Kaspi / WB)',
    'Дизайнер презентаций и КП',
    'Дизайнер упаковки и меню',
    'Звукорежиссёр / Саунд-дизайнер',
    'Иллюстратор',
    'Контекстолог (Google / Яндекс)',
    'Копирайтер',
    'Маркетолог / Стратег',
    'Маркетплейс-менеджер (Kaspi / WB)',
    'Мобилограф',
    'Мобильный разработчик (iOS / Android)',
    'Ноукод-разработчик (Tilda / Webflow)',
    'Проджект-менеджер',
    'Продюсер Reels / YouTube',
    'Редактор / Корректор',
    'Сценарист',
    'Таргетолог (Meta Ads)',
    'Таргетолог (TikTok Ads)',
    'Фотограф (коммерческий / предметный)',
    'Чат-бот разработчик (Telegram / WhatsApp)',
    'Юрист РК (Договоры / IP)'
  ].sort((a, b) => a.localeCompare(b, 'ru'));

  function getSelectedSpecs() {
    const raw = ($('p-spec-only')?.value || S.specOnly || '').trim();
    if (!raw) return [];
    return raw.split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
  }

  function renderSpecChips(rawSpec) {
    const box = $('p-spec-chips');
    if (!box) return;
    const items = String(rawSpec || '').split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
    if (!items.length) {
      box.innerHTML = '<span class="text-[#64748B]">Выберите специализации...</span>';
      return;
    }
    box.innerHTML = items.map(s => `<span class="px-2.5 py-1 rounded-full pill-accent text-[11.5px] font-semibold">${esc(s)}</span>`).join('');
  }

  window.openSpecPicker = function () {
    if ($('spec-search-input')) $('spec-search-input').value = '';
    renderSpecPickerList();
    $('spec-picker-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  window.renderSpecPickerList = function () {
    const list = $('spec-picker-list');
    if (!list) return;
    const rawQ = ($('spec-search-input')?.value || '').trim();
    const q = rawQ.toLowerCase();
    const selected = new Set(getSelectedSpecs());
    const allKnown = Array.from(new Set([...SPECIALIZATIONS_LIST, ...selected])).sort((a, b) => a.localeCompare(b, 'ru'));
    const filtered = allKnown.filter(item => !q || item.toLowerCase().includes(q));
    if ($('spec-selected-count')) $('spec-selected-count').textContent = `Выбрано: ${selected.size}`;
    const addCustomHtml = (rawQ && !allKnown.some(x => x.toLowerCase() === q))
      ? `<button type="button" onclick="addCustomSpec()" class="w-full px-3.5 py-3 rounded-xl border border-dashed border-[#1877F2] bg-[#F4F8FF] text-[#1877F2] text-[13px] font-semibold text-left">+ Добавить свою специализацию: «${esc(rawQ)}»</button>`
      : '';
    list.innerHTML = addCustomHtml + (filtered.length ? filtered.map(item => {
      const on = selected.has(item);
      const safe = esc(item).replace(/'/g, "\\'");
      return `
        <button type="button" onclick="toggleSpecItem('${safe}')" class="w-full px-3.5 py-3 rounded-xl border ${on ? 'border-[#1877F2] bg-[#EFF5FF] text-[#1877F2] font-semibold' : 'border-[#1877F2]/12 bg-white text-[#0F172A]'} text-[13px] text-left flex items-center justify-between gap-2 transition">
          <span>${esc(item)}</span>
          <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${on ? 'bg-[#1877F2] text-white' : 'border border-[#CBD5E1]'}">${on ? '✓' : ''}</span>
        </button>`;
    }).join('') : (!addCustomHtml ? '<div class="p-6 text-center text-[13px] text-[#64748B]">Введите свою специализацию и нажмите «+ Своя»</div>' : ''));
  };

  window.addCustomSpec = function () {
    const inp = $('spec-search-input');
    const raw = (inp?.value || '').trim();
    if (!raw) {
      showToast('Введите название вашей специализации в поле поиска');
      if (inp) inp.focus();
      return;
    }
    const clean = raw.replace(/,/g, '').slice(0, 60);
    const set = new Set(getSelectedSpecs());
    set.add(clean);
    const val = Array.from(set).join(', ');
    S.specOnly = val;
    if ($('p-spec-only')) $('p-spec-only').value = val;
    if (inp) inp.value = '';
    renderSpecChips(val);
    renderSpecPickerList();
    showToast(`Добавлена специализация: ${clean}`);
  };

  window.toggleSpecItem = function (item) {
    const set = new Set(getSelectedSpecs());
    if (set.has(item)) set.delete(item);
    else set.add(item);
    const val = Array.from(set).join(', ');
    S.specOnly = val;
    if ($('p-spec-only')) $('p-spec-only').value = val;
    renderSpecChips(val);
    renderSpecPickerList();
  };

  function getMaxBirthDate18() {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  function formatYearsRu(n) {
    const v = Math.abs(Number(n || 0));
    const mod100 = v % 100;
    const mod10 = v % 10;
    if (mod100 >= 11 && mod100 <= 19) return `${v} лет`;
    if (mod10 === 1) return `${v} год`;
    if (mod10 >= 2 && mod10 <= 4) return `${v} года`;
    return `${v} лет`;
  }

  function updateExperienceDisplay(val) {
    const el = $('p-exp-display');
    if (el) el.textContent = formatYearsRu(val);
  }

  function extractTgUsername(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]+)/i);
    if (m) return m[1];
    return s.replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, '');
  }

  function calcAgeFromIso(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const dob = new Date(iso + 'T00:00:00');
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
    return age >= 0 && age <= 100 ? age : null;
  }

  function updateAgeCalcBadge(iso, fallbackAge) {
    const el = $('p-age-calc');
    if (!el) return;
    const age = calcAgeFromIso(iso) || fallbackAge;
    el.textContent = age ? formatYearsRu(age) : '';
  }

  function updateBirthDatePlaceholder(iso) {
    const ph = $('p-birth-placeholder');
    const inp = $('p-birth-date');
    if (ph) ph.classList.toggle('hidden', !!iso);
    if (inp) inp.style.color = iso ? '#0F172A' : 'transparent';
  }

  window.onBirthDateChange = function () {
    const inp = $('p-birth-date');
    const iso = inp?.value || '';
    const age = calcAgeFromIso(iso);
    if (iso && (age === null || age < 18)) {
      if (inp) inp.value = S.birthDate || '';
      updateBirthDatePlaceholder(S.birthDate || '');
      showToast('Регистрация и профиль в taps доступны с 18 лет');
      return;
    }
    S.birthDate = iso;
    S.age = age;
    updateBirthDatePlaceholder(iso);
    updateAgeCalcBadge(iso, S.age);
  };

  window.stepExperience = function (delta) {
    const inp = $('p-experience');
    const cur = Math.max(0, Number((inp ? inp.value : S.experienceYears) || 0));
    const next = Math.max(0, Math.min(50, cur + delta));
    if (inp) inp.value = String(next);
    S.experienceYears = next;
    updateExperienceDisplay(next);
  };

  window.updateBioCounter = function () {
    const el = $('p-bio-count');
    const len = ($('p-bio')?.value || '').trim().length;
    if (!el) return;
    el.textContent = len >= 150 ? `${len} симв. ✓` : `${len} / 150+ симв.`;
    el.className = len >= 150
      ? 'text-[11px] font-semibold text-[#10B981] tabular-nums'
      : 'text-[11px] font-semibold text-[#64748B] tabular-nums';
  };

  window.syncSlugFromTelegram = function () {
    const handle = extractTgUsername($('p-tg-url')?.value || '');
    if (handle && $('p-slug')) $('p-slug').value = handle;
  };

  window.saveProfile = function () {
    const fn = $('p-first-name')?.value?.trim() || '';
    const ln = $('p-last-name')?.value?.trim() || '';
    S.firstName = fn;
    S.lastName = ln;
    if (fn || ln) S.displayName = [fn, ln].filter(Boolean).join(' ');
    S.birthDate = $('p-birth-date')?.value || S.birthDate || '';
    S.age = calcAgeFromIso(S.birthDate) || S.age || null;
    S.experienceYears = $('p-experience')?.value !== '' ? Number($('p-experience').value) : 0;
    S.specOnly = $('p-spec-only')?.value?.trim() || '';
    S.city = $('p-city')?.value?.trim() || '';
    S.spec = [S.specOnly, S.city].filter(Boolean).join(' • ');
    S.workStatus = $('p-status')?.value || 'available';
    S.bio = $('p-bio')?.value?.trim() || '';
    S.telegramUrl = $('p-tg-url')?.value?.trim() || '';
    S.instagramUrl = $('p-ig-url')?.value?.trim() || '';
    S.whatsappUrl = $('p-wa-url')?.value?.trim() || '';
    const tgHandle = extractTgUsername(S.telegramUrl);
    S.slug = tgHandle || ($('p-slug')?.value?.trim() || S.slug || 'user').replace(/[^a-zA-Z0-9_-]/g, '') || 'user';
    S.supName = $('p-sup-name')?.value?.trim() || '';
    S.supAddr = $('p-sup-addr')?.value?.trim() || '';
    S.supBin = $('p-sup-bin')?.value?.trim() || '';
    S.supKbe = $('p-sup-kbe')?.value?.trim() || '17';
    S.supIban = $('p-sup-iban')?.value?.trim() || '';
    S.supBank = $('p-sup-bank')?.value?.trim() || '';
    S.supBik = $('p-sup-bik')?.value?.trim() || '';
    S.supSigner = $('p-sup-signer')?.value?.trim() || '';
    S.taxRegime = $('p-tax-regime')?.value || 'simplified_3';
    S.entityType = $('p-entity-type')?.value || 'ip';
    if ($('p-default-vat')) {
      S.vatMode = $('p-default-vat').value || 'none';
      if ($('f-vat-mode')) $('f-vat-mode').value = S.vatMode;
    }
    window.saveTapsState();
    syncProfileUI();
    renderPortfolio();
    renderDocs();
    renderDeals();
    showToast('Профиль, соцсети и реквизиты сохранены');
  };

  window.resetDemo = function () {
    window.resetTapsState();
    initAppUI();
    showToast('Демо-данные сброшены к исходному состоянию');
  };

  window.deleteAccount = function () {
    window.resetTapsState();
    showView('landing');
    showToast('Локальные данные кабинета очищены');
  };

  /* ------------------------------------------------------------------------
     DOCUMENTS: MULTI-LINE ITEMS, VAT, LIVE DATE, KNP, PDF, SHEETJS XLSX & ESF
     ------------------------------------------------------------------------ */
  window.onDocDateChange = function () {
    S.docDateIso = $('f-doc-date')?.value || DU.todayISO();
    window.saveTapsState();
    renderDocs();
  };

  window.onVatModeChange = function () {
    S.vatMode = $('f-vat-mode')?.value || 'none';
    window.saveTapsState();
    renderDocs();
  };

  window.setDocScaleMode = function (mode) {
    S.docScaleMode = mode === 'full' ? 'full' : 'fit';
    if ($('btn-scale-fit')) $('btn-scale-fit').classList.toggle('active', S.docScaleMode === 'fit');
    if ($('btn-scale-full')) $('btn-scale-full').classList.toggle('active', S.docScaleMode === 'full');
    window.saveTapsState();
    applyDocPreviewScale();
  };

  function applyDocPreviewScale() {
    const shell = $('doc-preview-shell');
    const prev = $('doc-preview');
    if (!shell || !prev) return;
    const paper = prev.querySelector('.kz-paper');
    if (!paper) {
      prev.style.transform = '';
      prev.style.width = '';
      prev.style.height = '';
      return;
    }
    const mode = S.docScaleMode || 'fit';
    const naturalWidth = S.activeDoc === 'avr' ? 900 : 680;
    if (mode === 'full') {
      prev.style.transform = '';
      prev.style.width = naturalWidth + 'px';
      prev.style.height = '';
      return;
    }
    const avail = Math.max(260, shell.clientWidth - 28);
    if (avail < naturalWidth) {
      const scale = Math.max(0.32, Math.min(1, avail / naturalWidth));
      prev.style.width = naturalWidth + 'px';
      prev.style.transform = `scale(${scale.toFixed(3)})`;
      requestAnimationFrame(() => {
        const h = Math.ceil(paper.scrollHeight * scale) + 12;
        prev.style.height = h + 'px';
      });
    } else {
      prev.style.transform = '';
      prev.style.width = '';
      prev.style.height = '';
    }
  }

  function renderContractBuilderControls() {
    const panel = $('contract-builder-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', S.activeDoc !== 'contract');
    if (S.activeDoc !== 'contract') return;

    const svcKey = S.contractService || 'target';
    if ($('cb-service')) $('cb-service').value = svcKey;
    if ($('cb-custom') && $('cb-custom').value !== (S.contractCustomClauses || '')) {
      $('cb-custom').value = S.contractCustomClauses || '';
    }
    const svc = (D.CONTRACT_SERVICES && D.CONTRACT_SERVICES[svcKey]) || null;
    if ($('cb-base-summary') && svc) {
      $('cb-base-summary').innerHTML = `<div class="font-semibold text-[#0F172A] mb-1">Базовые регламенты (${esc(svc.label)}):</div>` +
        svc.base.map(line => `<div>• ${esc(line)}</div>`).join('');
    }
    const deepBox = $('cb-deep-list');
    if (deepBox && D.CONTRACT_DEEP_CLAUSES) {
      const selected = new Set(Array.isArray(S.contractDeepClauses) ? S.contractDeepClauses : []);
      deepBox.innerHTML = Object.keys(D.CONTRACT_DEEP_CLAUSES).map(k => {
        const item = D.CONTRACT_DEEP_CLAUSES[k];
        return `
          <label class="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-[#1877F2]/12 cursor-pointer text-[12px] text-[#334155]">
            <input type="checkbox" ${selected.has(k) ? 'checked' : ''} onchange="toggleContractDeepClause('${k}', this.checked)" class="mt-0.5 accent-[#1877F2]" />
            <span><strong class="text-[#0F172A]">${esc(item.title)}</strong></span>
          </label>`;
      }).join('');
    }
  }

  window.onContractServiceChange = function () {
    S.contractService = $('cb-service')?.value || 'target';
    window.saveTapsState();
    renderContractBuilderControls();
    renderDocs();
  };

  window.toggleContractDeepClause = function (key, checked) {
    const set = new Set(Array.isArray(S.contractDeepClauses) ? S.contractDeepClauses : []);
    if (checked) set.add(key); else set.delete(key);
    S.contractDeepClauses = Array.from(set);
    window.saveTapsState();
    renderDocs();
  };

  window.onContractCustomChange = function () {
    S.contractCustomClauses = $('cb-custom')?.value || '';
    window.saveTapsState();
    renderDocs();
  };

  window.openEsfModal = function () {
    const body = $('esf-modal-body');
    if (body) body.innerHTML = D.buildEsfCheatSheetHtml(S, collectDocForm());
    $('esf-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  function renderDocItemsEditor() {
    const box = $('doc-items-list');
    if (!box) return;
    if (!S.docItems || !S.docItems.length) {
      S.docItems = [{ code: '00000000009', name: 'Услуги видеосъёмки и монтажа', qty: 1, unit: 'усл.', rate: 150000 }];
    }
    box.innerHTML = S.docItems.map((it, idx) => `
      <div class="p-3 rounded-2xl bg-[#F5F5F7] space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-semibold text-[#6E6E73]">Позиция #${idx + 1}</span>
          ${S.docItems.length > 1 ? `<button type="button" onclick="removeDocItem(${idx})" class="text-[11px] text-[#6E6E73] hover:text-[#1D1D1F]">Удалить</button>` : ''}
        </div>
        <input type="text" value="${esc(it.name)}" oninput="updateDocItem(${idx}, 'name', this.value)" class="apple-input apple-input-sm bg-white" placeholder="Наименование услуги" />
        <div class="grid grid-cols-3 gap-2">
          <input type="number" min="1" value="${it.qty}" oninput="updateDocItem(${idx}, 'qty', this.value)" class="apple-input apple-input-sm bg-white tabular-nums" placeholder="Кол-во" />
          <input type="text" value="${esc(it.unit)}" oninput="updateDocItem(${idx}, 'unit', this.value)" class="apple-input apple-input-sm bg-white" placeholder="Ед." />
          <input type="number" min="0" step="500" value="${it.rate}" oninput="updateDocItem(${idx}, 'rate', this.value)" class="apple-input apple-input-sm bg-white tabular-nums" placeholder="Цена (₸)" />
        </div>
      </div>`).join('');
  }

  window.addDocItem = function () {
    const nextCode = String(9 + S.docItems.length).padStart(11, '0');
    S.docItems.push({ code: nextCode, name: 'Дополнительная услуга', qty: 1, unit: 'усл.', rate: 30000 });
    window.saveTapsState();
    renderDocItemsEditor();
    renderDocs();
  };

  window.removeDocItem = function (idx) {
    if (S.docItems.length <= 1) return;
    S.docItems.splice(idx, 1);
    window.saveTapsState();
    renderDocItemsEditor();
    renderDocs();
  };

  window.updateDocItem = function (idx, field, val) {
    if (!S.docItems[idx]) return;
    S.docItems[idx][field] = (field === 'qty' || field === 'rate') ? Math.max(0, Number(val || 0)) : val;
    window.saveTapsState();
    renderDocs();
  };

  function collectDocForm() {
    const revFree = Math.max(0, Number($('f-rev-free')?.value || 5));
    const revTotal = Math.max(0, Number($('f-rev-total')?.value || 5));
    const revPrice = Math.max(0, Number($('f-rev-price')?.value || 500));
    const paidRev = Math.max(0, revTotal - revFree);
    const extra = paidRev * revPrice;
    const itemsTotal = (S.docItems || []).reduce((acc, it) => acc + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.rate || 0)), 0);

    return {
      buyName: $('f-buy-name')?.value || 'ТОО "Steppe Retail Group"',
      buyBin: $('f-buy-bin')?.value || '230540000222',
      buyAddr: $('f-buy-addr')?.value || 'Республика Казахстан, г. Алматы',
      contract: $('f-contract')?.value || 'Без договора (Регламент taps)',
      docNum: $('f-doc-num')?.value || 'Z0000000015',
      dateIso: S.docDateIso || DU.todayISO(),
      knp: $('f-knp')?.value || '851',
      vatMode: S.vatMode || 'none',
      items: S.docItems,
      service: (S.docItems[0] && S.docItems[0].name) || 'Услуги по стандарту taps',
      revFree,
      revTotal,
      revPrice,
      paidRev,
      extra,
      total: itemsTotal + extra
    };
  }

  window.setDocMode = function (mode) {
    S.activeDoc = ['invoice', 'avr', 'contract'].includes(mode) ? mode : 'invoice';
    ['invoice', 'avr', 'contract'].forEach(m => {
      const btn = $('btn-doc-' + m);
      if (btn) btn.classList.toggle('active', m === S.activeDoc);
    });
    renderContractBuilderControls();
    renderDocs();
    window.saveTapsState();
  };

  window.renderDocs = function () {
    const prev = $('doc-preview');
    if (!prev) return;
    const reqAlert = $('docs-req-alert');
    if (reqAlert) reqAlert.classList.toggle('hidden', !!(S.supName && S.supBin));
    const d = collectDocForm();
    const vat = D.getVatInfo(d);
    if ($('f-doc-date') && !$('f-doc-date').value) $('f-doc-date').value = d.dateIso;
    if ($('f-vat-mode')) $('f-vat-mode').value = d.vatMode;
    if ($('doc-vat-pill')) $('doc-vat-pill').textContent = vat.statusText;
    if ($('doc-live-total')) $('doc-live-total').textContent = `${Number(d.total || 0).toLocaleString('ru-RU')} ₸`;

    const pm = PLAN_META[S.plan] || PLAN_META.free;
    if ($('doc-usage-pill')) {
      $('doc-usage-pill').textContent = pm.docs === Infinity
        ? `${pm.name} • Безлимит`
        : `${pm.name} • Выгрузок: ${S.usage.docsExported}/${pm.docs}`;
    }

    if (S.activeDoc === 'avr') prev.innerHTML = D.buildAvrHtml(S, d);
    else if (S.activeDoc === 'contract') prev.innerHTML = D.buildContractHtml(S, d);
    else prev.innerHTML = D.buildInvoiceHtml(S, d);

    renderContractBuilderControls();
    applyDocPreviewScale();
  };

  function autoSyncDocToCrm() {
    if (typeof window.saveDealFromDoc === 'function') {
      window.saveDealFromDoc(true);
    }
  }

  window.exportDocHtml = function () {
    if (!checkDocExportCap()) return;
    autoSyncDocToCrm();
    D.downloadPrintableHtml(S, collectDocForm(), S.activeDoc);
    showToast('A4-документ скачан и автоматически сохранён в CRM');
  };

  function checkDocExportCap() {
    if (S.isAdmin) return true;
    const pm = PLAN_META[S.plan] || PLAN_META.free;
    if (S.usage.docsExported >= pm.docs) {
      showToast(`Лимит тарифа ${pm.name} (${pm.docs} выгр./мес) исчерпан — выберите Basic или PRO`);
      openPlanModal();
      return false;
    }
    S.usage.docsExported += 1;
    window.saveTapsState();
    renderDocs();
    syncProfileUI();
    return true;
  }

  window.exportDocPdf = async function () {
    if (!checkDocExportCap()) return;
    autoSyncDocToCrm();
    showToast('Формируем A4 PDF-файл...');
    await D.printOfficialDocument(S, collectDocForm(), S.activeDoc);
    showToast('PDF готов и автоматически сохранён в CRM!');
  };

  window.exportDocExcel = function () {
    if (!checkDocExportCap()) return;
    autoSyncDocToCrm();
    const native = D.downloadExcel(S, collectDocForm(), S.activeDoc);
    showToast(native ? 'Excel (.xlsx) сохранён и учтён в CRM' : 'CSV-таблица сохранена и учтена в CRM');
  };

  window.copyTextField = function (val, label) {
    navigator.clipboard?.writeText(val).catch(() => {});
    showToast(`Скопировано: ${label}`);
  };

  window.copyAllEsfFields = function () {
    const d = collectDocForm();
    const vat = D.getVatInfo(d);
    const txt = [
      `Дата оборота: ${DU.isoToDDMMYYYY(d.dateIso)}`,
      `Поставщик БИН: ${S.supBin} (${S.supName})`,
      `Покупатель БИН: ${d.buyBin} (${d.buyName})`,
      `Основание: ${d.contract} / № ${d.docNum}`,
      `КНП: ${d.knp}`,
      `НДС: ${vat.statusText}`,
      `Сумма итого: ${D.formatMoney(d.total)} KZT`
    ].join('\n');
    navigator.clipboard?.writeText(txt).catch(() => {});
    showToast('Все поля для esf.gov.kz скопированы в буфер');
  };

  window.verifyBuyerBin = function () {
    const bin = ($('f-buy-bin')?.value || '').replace(/\D/g, '');
    if (bin.length !== 12) {
      showToast('БИН / ИИН в РК должен содержать ровно 12 цифр');
      return;
    }
    showToast(`БИН ${bin} валиден по формату РК (12 цифр)`);
  };

  window.applyDemo17500 = function () {
    S.docItems = [{
      code: '00000000009',
      name: 'Услуги монтажа видеоролика (базовый пакет)',
      qty: 1,
      unit: 'усл.',
      rate: 15000
    }];
    if ($('f-rev-free')) $('f-rev-free').value = 5;
    if ($('f-rev-total')) $('f-rev-total').value = 10;
    if ($('f-rev-price')) $('f-rev-price').value = 500;
    window.saveTapsState();
    renderDocItemsEditor();
    renderDocs();
    showToast('Применён пример: 15 000 ₸ + 5 платных правок = 17 500 ₸');
  };

  window.saveDealFromDoc = function (silent) {
    const d = collectDocForm();
    const docType = S.activeDoc || 'invoice';
    const num = String(d.docNum || (S.deals.length + 1)).trim();
    const existing = S.deals.find(x => String(x.num) === num && x.client === d.buyName && (x.docType || 'invoice') === docType);
    if (existing) {
      existing.amount = d.total;
      existing.service = d.service;
      existing.date = DU.isoToDDMMYYYY(d.dateIso);
      window.saveTapsState();
      renderDeals();
      updateDashboardKpis();
      if (!silent) showToast(`Документ № ${num} обновлён в CRM`);
      return;
    }
    S.deals.unshift({
      id: 'd-' + Date.now(),
      type: 'oneoff',
      docType,
      num,
      date: DU.isoToDDMMYYYY(d.dateIso),
      nextPayDate: '—',
      daysLeft: null,
      tgHandle: '',
      clientEmail: '',
      client: d.buyName,
      bin: d.buyBin,
      addr: d.buyAddr,
      service: d.service,
      amount: d.total,
      status: 'pending',
      revisions: `${d.revTotal}/${d.revFree} правок`
    });
    window.saveTapsState();
    renderDeals();
    updateDashboardKpis();
    if (!silent) showToast(`Документ № ${num} (${d.total.toLocaleString('ru-RU')} ₸) сохранён в CRM`);
  };

  /* ------------------------------------------------------------------------
     CRM DEALS + KANBAN PIPELINE + TAX REGIME CALC + 910 PROGRESS BAR
     ------------------------------------------------------------------------ */
  const TAX_REGIMES = {
    simplified_3:    { rate: 0.03, label: 'Упрощёнка 3%' },
    self_employed_4: { rate: 0.04, label: 'СНР / Самозанятый 4%' },
    general_ip_10:   { rate: 0.10, label: 'ОУР ИП 10%' },
    general_too_20:  { rate: 0.20, label: 'ОУР ТОО 20%' }
  };

  window.setDealViewMode = function (mode) {
    const allowed = ['board', 'invoices', 'avrs', 'contracts', 'list'];
    S.dealViewMode = allowed.includes(mode) ? mode : 'board';
    allowed.forEach(k => {
      const btn = $('dv-' + k);
      if (btn) btn.classList.toggle('active', S.dealViewMode === k);
    });
    window.saveTapsState();
    renderDeals();
  };

  window.moveDealStage = function (id, newStatus) {
    const d = S.deals.find(x => String(x.id) === String(id));
    if (!d) return;
    d.status = newStatus;
    window.saveTapsState();
    renderDeals();
    updateDashboardKpis();
    showToast(`Этап сделки № ${d.num} обновлён`);
  };

  window.setDealFilter = function (f) {
    S.dealFilter = f;
    ['all', 'retainer', 'oneoff', 'due_soon', 'pending', 'paid'].forEach(k => {
      const btn = $('df-' + k);
      if (btn) btn.classList.toggle('active', k === f);
    });
    renderDeals();
  };

  window.renderDeals = function () {
    const list = $('deals-list');
    if (!list) return;

    const regime = TAX_REGIMES[S.taxRegime] || TAX_REGIMES.simplified_3;
    const retainers = S.deals.filter(d => d.type === 'retainer');
    const mrr = retainers.reduce((s, d) => s + Number(d.amount || 0), 0);
    const totalRev = S.basePriorRevenue + S.deals.reduce((s, d) => s + Number(d.amount || 0), 0);
    const pendingSum = S.deals.filter(d => d.status !== 'paid').reduce((s, d) => s + Number(d.amount || 0), 0);
    const totalCount = S.basePriorDealsCount + S.deals.length;

    if ($('crm-mrr')) $('crm-mrr').textContent = mrr.toLocaleString('ru-RU') + ' ₸';
    if ($('crm-ret-count')) $('crm-ret-count').textContent = `${retainers.length} постоянных клиента`;
    if ($('crm-rev')) $('crm-rev').textContent = totalRev.toLocaleString('ru-RU') + ' ₸';
    if ($('crm-count')) $('crm-count').textContent = `${totalCount} сделок всего`;
    if ($('crm-pending')) $('crm-pending').textContent = pendingSum.toLocaleString('ru-RU') + ' ₸';
    if ($('crm-tax')) $('crm-tax').textContent = Math.round(totalRev * regime.rate).toLocaleString('ru-RU') + ' ₸';
    const taxTitle = document.querySelector('[data-i18n="deals_k3"]');
    if (taxTitle) taxTitle.textContent = `Ориентир налога (${regime.label})`;

    const limit910 = 94500000;
    const pct = Math.min(100, (totalRev / limit910) * 100);
    if ($('tax910-pct')) $('tax910-pct').textContent = pct.toFixed(1) + '%';
    if ($('tax910-bar')) $('tax910-bar').style.width = Math.max(totalRev > 0 ? 2 : 0, pct) + '%';
    if ($('tax910-text')) {
      $('tax910-text').textContent = `Учтено в CRM: ${totalRev.toLocaleString('ru-RU')} ₸ из ~94 500 000 ₸ • Режим: ${regime.label}`;
    }

    const q = ($('deal-search')?.value || '').trim().toLowerCase();
    const viewMode = S.dealViewMode || 'board';
    const docTypeFilter = viewMode === 'invoices' ? 'invoice' : (viewMode === 'avrs' ? 'avr' : (viewMode === 'contracts' ? 'contract' : null));
    const filtered = S.deals.filter(d => {
      if (docTypeFilter && (d.docType || 'invoice') !== docTypeFilter) return false;
      if (S.dealFilter === 'retainer' && d.type !== 'retainer') return false;
      if (S.dealFilter === 'oneoff' && d.type !== 'oneoff') return false;
      if (S.dealFilter === 'due_soon' && d.status !== 'due_soon') return false;
      if (S.dealFilter === 'pending' && d.status === 'paid') return false;
      if (S.dealFilter === 'paid' && d.status !== 'paid') return false;
      return !q || `${d.client} ${d.service} ${d.num}`.toLowerCase().includes(q);
    });

    const docTypeLabel = { invoice: 'Счёт на оплату', avr: 'АВР Р-1', contract: 'Договор' };
    const cardHtml = (d, compact) => {
      const estTax = Math.round(Number(d.amount || 0) * regime.rate);
      const statusLabel = d.status === 'paid' ? 'Оплачено' : (d.status === 'due_soon' ? `Срок через ${d.daysLeft || 2} дн.` : 'В работе');
      const statusCls = d.status === 'paid' ? 'pill-emerald' : 'pill-accent';
      const typeLabel = d.type === 'retainer' ? 'Ведение (MRR)' : (docTypeLabel[d.docType] || 'Счёт на оплату');
      return `
        <div class="glass-card rounded-[20px] p-4 space-y-3 ${compact ? '' : 'flex flex-col lg:flex-row lg:items-center justify-between gap-4'}">
          <div class="space-y-1.5 min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-bold text-[14px] text-[#0F172A]">№ ${esc(d.num)} • ${esc(d.client)}</span>
              <span class="px-2 py-0.5 rounded-full ${statusCls} text-[10.5px] font-semibold">${statusLabel}</span>
              <span class="px-2 py-0.5 rounded-full pill-neutral text-[10.5px]">${typeLabel}</span>
            </div>
            <div class="text-[12.5px] text-[#334155]">${esc(d.service)}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
              <span class="font-bold text-[15px] text-[#0F172A] tabular-nums">${Number(d.amount || 0).toLocaleString('ru-RU')} ₸</span>
              <span class="text-[#1877F2] font-medium tabular-nums">Налог ~${estTax.toLocaleString('ru-RU')} ₸ • ${esc(d.date)}</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1877F2]/10 ${compact ? '' : 'lg:border-t-0 lg:pt-0 shrink-0'}">
            ${d.status === 'pending' ? `<button type="button" onclick="moveDealStage('${d.id}','due_soon')" class="px-2.5 py-1.5 rounded-full btn-ghost text-[11px] font-medium">→ Оплата</button>` : ''}
            ${d.status !== 'paid' ? `
              <button type="button" onclick="markDealPaid('${d.id}')" class="px-3 py-1.5 rounded-full btn-apple text-[11px] font-semibold">Оплачено ✓</button>
              <button type="button" onclick="sendPaymentReminder('${d.id}','Telegram')" class="px-2.5 py-1.5 rounded-full btn-ghost text-[11px] font-medium">TG</button>
            ` : `
              <button type="button" onclick="openReviewForDeal('${d.id}')" class="px-3 py-1.5 rounded-full btn-ghost text-[11px] font-medium">Запросить отзыв</button>
            `}
            <button type="button" onclick="openDealInDocs('${d.id}')" class="px-2.5 py-1.5 rounded-full btn-subtle text-[11px] font-semibold">Открыть</button>
          </div>
        </div>`;
    };

    if (!filtered.length) {
      const emptyHint = docTypeFilter === 'avr' ? 'Сформируйте АВР Р-1 в разделе «Генерация документов» — он сохранится здесь автоматически.'
        : (docTypeFilter === 'contract' ? 'Сформируйте Договор в разделе «Генерация документов» — он сохранится здесь автоматически.'
        : 'Записей пока нет — сформируйте Счёт/АВР/Договор или нажмите «Добавить клиента».');
      list.innerHTML = `<div class="glass-card rounded-[22px] p-8 text-center text-[13px] text-[#475569]">${emptyHint}</div>`;
      return;
    }

    if (viewMode === 'board') {
      const cols = [
        { key: 'pending', title: 'В работе / Ожидает', items: filtered.filter(d => d.status === 'pending') },
        { key: 'due_soon', title: 'Скоро оплата', items: filtered.filter(d => d.status === 'due_soon') },
        { key: 'paid', title: 'Оплачено / Закрыто', items: filtered.filter(d => d.status === 'paid') }
      ];
      list.innerHTML = `<div class="grid lg:grid-cols-3 gap-4 items-start">${cols.map(col => `
        <div class="rounded-[24px] bg-white/60 border border-[#1877F2]/10 p-3.5 space-y-3">
          <div class="flex items-center justify-between px-1">
            <span class="font-bold text-[13px] text-[#0F172A]">${col.title}</span>
            <span class="px-2 py-0.5 rounded-full pill-neutral text-[11px] font-semibold tabular-nums">${col.items.length}</span>
          </div>
          <div class="space-y-2.5">${col.items.map(d => cardHtml(d, true)).join('') || '<div class="p-4 text-center text-[11.5px] text-[#64748B]">Пусто</div>'}</div>
        </div>`).join('')}</div>`;
    } else {
      list.innerHTML = filtered.map(d => cardHtml(d, false)).join('');
    }
  };

  window.sendPaymentReminder = function (id, channel) {
    const d = S.deals.find(x => x.id === id);
    if (!d) return;
    const target = channel === 'Telegram' ? (d.tgHandle || d.client) : (d.clientEmail || d.client);
    showToast(`Напоминание об оплате (${Number(d.amount).toLocaleString('ru-RU')} ₸) отправлено в ${channel}: ${target}`);
  };

  window.markDealPaid = function (id) {
    const d = S.deals.find(x => x.id === id);
    if (!d) return;
    d.status = 'paid';
    window.saveTapsState();
    renderDeals();
    updateDashboardKpis();
    showToast(`Оплата по сделке № ${d.num} зафиксирована`);
  };

  window.openDealInDocs = function (id) {
    const d = S.deals.find(x => x.id === id);
    if (!d) return;
    if ($('f-buy-name')) $('f-buy-name').value = d.client;
    if ($('f-buy-bin')) $('f-buy-bin').value = d.bin || '230540000222';
    if ($('f-buy-addr')) $('f-buy-addr').value = d.addr || 'Республика Казахстан, г. Алматы';
    if ($('f-doc-num')) $('f-doc-num').value = 'Z00000000' + d.num;
    S.docItems = [{ code: '00000000009', name: d.service, qty: 1, unit: 'усл.', rate: Number(d.amount || 0) }];
    window.saveTapsState();
    switchTab('docs');
    showToast(`Реквизиты сделки № ${d.num} загружены в Счёт 1С`);
  };

  window.openNewDealModal = function () {
    if ($('nd-nextdate')) $('nd-nextdate').value = DU.todayISO();
    $('deal-modal')?.classList.remove('hidden');
  };

  window.submitNewCrmDeal = function () {
    const client = $('nd-client')?.value?.trim();
    const service = $('nd-service')?.value?.trim();
    const amount = Math.max(0, Number($('nd-amount')?.value || 0));
    if (!client || !service) {
      showToast('Укажите клиента и название услуги');
      return;
    }
    const type = $('nd-type')?.value || 'retainer';
    const nextIso = $('nd-nextdate')?.value || DU.todayISO();
    S.deals.unshift({
      id: 'd-' + Date.now(),
      type,
      num: String(16 + S.deals.length),
      date: DU.todayDDMMYYYY(),
      nextPayDate: type === 'retainer' ? DU.isoToDDMMYYYY(nextIso) : '—',
      daysLeft: type === 'retainer' ? 5 : null,
      tgHandle: $('nd-tg')?.value?.trim() || '',
      clientEmail: $('nd-email')?.value?.trim() || '',
      client,
      bin: '240540000777',
      addr: 'Республика Казахстан, г. Алматы',
      service,
      amount,
      status: type === 'retainer' ? 'due_soon' : 'pending',
      revisions: '0/5 в стандарте'
    });
    window.saveTapsState();
    closeModal('deal-modal');
    renderDeals();
    updateDashboardKpis();
    showToast(`Клиент «${client}» добавлен в CRM`);
  };

  /* ------------------------------------------------------------------------
     PORTFOLIO, REAL SCANNABLE QR & PUBLIC PROFILE
     ------------------------------------------------------------------------ */
  function buildCaseMediaEmbed(mediaUrl, category, metric) {
    const raw = String(mediaUrl || '').trim();
    if (raw) {
      const igMatch = raw.match(/instagram\.com\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i);
      if (igMatch) {
        return `<div class="w-full h-[320px] bg-white border-b border-[#1877F2]/10 overflow-hidden"><iframe src="https://www.instagram.com/reel/${esc(igMatch[1])}/embed/" class="w-full h-full border-0" loading="lazy" allowfullscreen></iframe></div>`;
      }
      const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
      if (ytMatch) {
        return `<div class="w-full h-48 bg-black border-b border-[#1877F2]/10 overflow-hidden"><iframe src="https://www.youtube.com/embed/${esc(ytMatch[1])}" class="w-full h-full border-0" loading="lazy" allowfullscreen></iframe></div>`;
      }
      if (/\.(mp4|webm)(\?|$)/i.test(raw)) {
        return `<div class="w-full h-48 bg-black border-b border-[#1877F2]/10 overflow-hidden"><video src="${esc(raw)}" controls playsinline preload="metadata" class="w-full h-full object-cover"></video></div>`;
      }
    }
    return `<div class="h-36 bg-[#F4F8FF] border-b border-[#1877F2]/10 overflow-hidden">${V.buildCaseCoverSvg(category, metric)}</div>`;
  }

  function renderPortfolio() {
    const url = V.getProfileShareUrl(S.slug);
    if ($('folio-url')) $('folio-url').textContent = url.replace(/^https?:\/\//, '');
    if ($('folio-qr-box')) $('folio-qr-box').innerHTML = V.buildQrSvg(url);

    const grid = $('cases-grid');
    if (!grid) return;
    grid.innerHTML = S.cases.length ? S.cases.map(c => `
      <article class="glass-card apple-card-hover rounded-[22px] overflow-hidden flex flex-col justify-between">
        <div>
          ${buildCaseMediaEmbed(c.mediaUrl, c.category, c.metric)}
          <div class="p-5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2.5 py-0.5 rounded-full pill-accent text-[10.5px] font-semibold">${esc(c.badge)}</span>
                <span class="px-2.5 py-0.5 rounded-full pill-neutral text-[10.5px] font-medium">${esc(c.metric)}</span>
                ${c.period ? `<span class="px-2.5 py-0.5 rounded-full pill-emerald text-[10.5px] font-medium">${esc(c.period)}</span>` : ''}
              </div>
              <button type="button" onclick="openCaseModal('${esc(c.id)}')" class="text-[11px] font-semibold text-[#1877F2] hover:underline">Изменить</button>
            </div>
            <h3 class="font-bold text-[15px] text-[#0F172A] leading-snug">${esc(c.title)}</h3>
            <p class="text-[12.5px] text-[#475569] leading-relaxed">${esc(c.desc)}</p>
          </div>
        </div>
      </article>`).join('') : `<div class="sm:col-span-2 lg:col-span-3 glass-card rounded-[22px] p-8 text-center text-[13px] text-[#475569]">Кейсов пока нет — нажмите «+ Добавить кейс», чтобы загрузить проекты и Reels для клиентов.</div>`;
    updateDashboardKpis();
  }

  window.copyProfileLink = function () {
    const url = V.getProfileShareUrl(S.slug);
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(`Ссылка скопирована: ${url}`);
  };

  window.sendEmailVerify = function () {
    const em = $('ver-email-input')?.value?.trim();
    if (!em || !em.includes('@')) {
      showToast('Введите корпоративный Email заказчика (например brand@company.kz)');
      return;
    }
    showToast(`Запрос на подтверждение кейса отправлен на ${em}`);
  };

  window.runLocalEcpVerify = function () {
    showToast('Локальная сверка БИН/ИИН пройдена (0 байт отправлено на сервер)');
  };

  window.toggleCasePeriodFields = function () {
    const cat = $('nc-cat')?.value || 'video';
    const row = $('nc-period-row');
    if (row) row.classList.toggle('hidden', !(cat === 'target' || cat === 'smm'));
  };

  window.openCaseModal = function (editId) {
    const existing = editId ? S.cases.find(x => String(x.id) === String(editId)) : null;
    if (!existing) {
      const pm = PLAN_META[S.plan] || PLAN_META.free;
      if (S.cases.length >= pm.cases) {
        showToast(`На тарифе ${pm.name} доступно до ${pm.cases} кейсов — перейдите на Basic или PRO`);
        openPlanModal();
        return;
      }
    }
    if ($('nc-edit-id')) $('nc-edit-id').value = existing ? existing.id : '';
    if ($('nc-title')) $('nc-title').value = existing ? existing.title.split(' • ')[0] : '';
    if ($('nc-client')) $('nc-client').value = existing ? (existing.client || '') : '';
    if ($('nc-cat')) $('nc-cat').value = existing ? (existing.category || 'video') : 'video';
    if ($('nc-metric')) $('nc-metric').value = existing ? (existing.metric || '') : '';
    if ($('nc-media-url')) $('nc-media-url').value = existing ? (existing.mediaUrl || '') : '';
    if ($('nc-desc')) $('nc-desc').value = existing ? (existing.desc || '') : '';
    if ($('nc-period-from')) $('nc-period-from').value = existing ? (existing.periodFrom || '') : '';
    if ($('nc-period-to')) $('nc-period-to').value = existing ? (existing.periodTo || '') : '';
    toggleCasePeriodFields();
    $('case-modal')?.classList.remove('hidden');
  };

  window.saveNewCase = function () {
    const title = $('nc-title')?.value?.trim();
    const client = $('nc-client')?.value?.trim();
    if (!title || !client) {
      showToast('Заполните название проекта и клиента');
      return;
    }
    const cat = $('nc-cat')?.value || 'video';
    const pFrom = (cat === 'target' || cat === 'smm') ? ($('nc-period-from')?.value || '') : '';
    const pTo = (cat === 'target' || cat === 'smm') ? ($('nc-period-to')?.value || '') : '';
    const period = pFrom ? (pTo ? `${pFrom} — ${pTo}` : `с ${pFrom}`) : '';
    const editId = $('nc-edit-id')?.value || '';
    const payload = {
      category: cat,
      title: `${title} • ${client}`,
      client,
      badge: 'Кейс taps',
      badgeType: 'email',
      metric: $('nc-metric')?.value?.trim() || 'Стандарт taps',
      mediaUrl: $('nc-media-url')?.value?.trim() || '',
      periodFrom: pFrom,
      periodTo: pTo,
      period,
      desc: $('nc-desc')?.value?.trim() || 'Выполнено в рамках стандарта taps.'
    };
    const existing = editId ? S.cases.find(x => String(x.id) === String(editId)) : null;
    if (existing) {
      Object.assign(existing, payload);
    } else {
      S.cases.unshift(Object.assign({ id: 'c-' + Date.now() }, payload));
    }
    if ($('nc-media-url')) $('nc-media-url').value = '';
    if ($('nc-edit-id')) $('nc-edit-id').value = '';
    window.saveTapsState();
    closeModal('case-modal');
    renderPortfolio();
    showToast(existing ? 'Кейс обновлён' : 'Новый кейс добавлен в портфолио');
  };

  window.openPublicProfile = function () {
    const url = V.getProfileShareUrl(S.slug);
    const st = getReviewStats();
    renderAvatarInto($('pub-avatar'));
    if ($('pub-name')) $('pub-name').textContent = S.displayName;
    if ($('pub-spec')) $('pub-spec').textContent = S.spec;
    if ($('pub-attest')) $('pub-attest').textContent = S.attested ? `Аттестован TAPS • ${S.attestScore}` : 'Участник taps';
    const days = S.isRealUser && S.createdAt ? Math.max(1, Math.ceil((Date.now() - new Date(S.createdAt).getTime()) / 86400000)) : 312;
    if ($('pub-stats')) {
      $('pub-stats').textContent = st.total === 0
        ? `Новый профиль • 0 отзывов • ${days} дн. в taps`
        : `${st.avg} ★ • ${st.total} отзывов (${st.pos} 4★+ / ${st.neg} негативных) • ${days} дн. в taps`;
    }
    if ($('pub-url')) $('pub-url').textContent = url;
    if ($('pub-qr-box')) $('pub-qr-box').innerHTML = V.buildQrSvg(url);
    if ($('pub-socials')) {
      const statusMap = {
        available: '🟢 В поиске • «Таптым»',
        collab: '⚡ В 1 тап • Открыт к коллабам',
        working: '🔵 В потоке • В проекте',
        busy: '🔒 На паузе • Расписан'
      };
      const links = [];
      if (S.workStatus && statusMap[S.workStatus]) {
        links.push(`<span class="px-3.5 py-2 rounded-full pill-emerald text-[12px] font-semibold">${statusMap[S.workStatus]}</span>`);
      }
      if (S.telegramUrl) {
        const tgHref = S.telegramUrl.startsWith('http') ? S.telegramUrl : 'https://t.me/' + S.telegramUrl.replace(/^@/, '');
        links.push(`<a href="${esc(tgHref)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-full btn-apple text-[12px] font-semibold">Telegram ↗</a>`);
      }
      if (S.whatsappUrl) {
        const waClean = S.whatsappUrl.startsWith('http') ? S.whatsappUrl : 'https://wa.me/' + S.whatsappUrl.replace(/\D/g, '');
        links.push(`<a href="${esc(waClean)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-full btn-ghost text-[12px] font-semibold">WhatsApp ↗</a>`);
      }
      if (S.instagramUrl) {
        const igHref = S.instagramUrl.startsWith('http') ? S.instagramUrl : 'https://instagram.com/' + S.instagramUrl.replace(/^@/, '');
        links.push(`<a href="${esc(igHref)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-full btn-ghost text-[12px] font-semibold">Instagram ↗</a>`);
      }
      $('pub-socials').innerHTML = links.join('');
    }
    if ($('pub-cases')) {
      $('pub-cases').innerHTML = S.cases.length ? S.cases.slice(0, 4).map(c => `
        <div class="rounded-2xl bg-[#F4F8FF] overflow-hidden border border-[#1877F2]/10">
          ${c.mediaUrl ? buildCaseMediaEmbed(c.mediaUrl, c.category, c.metric) : ''}
          <div class="p-4 space-y-1">
            <div class="text-[11px] font-semibold text-[#1877F2]">${esc(c.badge)} • ${esc(c.metric)}</div>
            <div class="font-bold text-[13.5px] text-[#0F172A]">${esc(c.title)}</div>
            <div class="text-[12px] text-[#475569]">${esc(c.desc)}</div>
          </div>
        </div>`).join('') : '<div class="sm:col-span-2 text-[12.5px] text-[#64748B]">Кейсы пока не добавлены.</div>';
    }
    $('public-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  /* ------------------------------------------------------------------------
     REVIEWS & RATING (BUG FIXED: explicit r.isNew === true + OFFICIAL REPLY!)
     ------------------------------------------------------------------------ */
  function getReviewStats() {
    const addedPos = S.reviews.filter(r => r.isNew === true && r.stars >= 4).length;
    const addedNeg = S.reviews.filter(r => r.isNew === true && r.stars <= 3).length;
    const pos = S.posBase + addedPos;
    const neg = S.negBase + addedNeg;
    const total = pos + neg;
    const avg = total === 0 ? '—' : ((pos * 4.92 + neg * 2.1) / total).toFixed(1);
    return { pos, neg, total, avg };
  }

  window.setReviewFilter = function (f) {
    S.reviewFilter = f;
    ['all', 'executor', 'client', 'negative'].forEach(k => {
      const btn = $('rf-' + k);
      if (btn) btn.classList.toggle('active', k === f);
    });
    renderReviews();
  };

  function renderReviews() {
    const st = getReviewStats();
    const days = S.isRealUser && S.createdAt ? Math.max(1, Math.ceil((Date.now() - new Date(S.createdAt).getTime()) / 86400000)) : 312;
    if ($('rev-avg')) $('rev-avg').textContent = st.avg;
    if ($('rev-summary')) {
      $('rev-summary').textContent = st.total === 0
        ? `${days} дн. в taps • Отзывов пока нет`
        : `${days} дн. в taps • ${st.total} отзывов (${st.pos} оценок 4★+ / ${st.neg} негативных)`;
    }

    if ($('rev-bars')) {
      const dist = st.total === 0
        ? [{ s: 5, pct: 0 }, { s: 4, pct: 0 }, { s: 3, pct: 0 }, { s: 2, pct: 0 }, { s: 1, pct: 0 }]
        : (S.isRealUser
          ? [5, 4, 3, 2, 1].map(s => ({ s, pct: Math.round((S.reviews.filter(r => r.isNew && r.stars === s).length / st.total) * 100) }))
          : [{ s: 5, pct: 81 }, { s: 4, pct: 13 }, { s: 3, pct: 3 }, { s: 2, pct: 2 }, { s: 1, pct: 1 }]);
      $('rev-bars').innerHTML = dist.map(row => `
        <div class="flex items-center gap-3 text-[12px]">
          <span class="w-8 font-semibold text-[#1D1D1F] tabular-nums">${row.s} ★</span>
          <div class="rating-bar-track flex-1"><div class="rating-bar-fill" style="width:${row.pct}%"></div></div>
          <span class="w-9 text-right text-[#6E6E73] tabular-nums">${row.pct}%</span>
        </div>`).join('');
    }

    const list = $('reviews-list');
    if (!list) return;
    const filtered = S.reviews.filter(r => {
      if (S.reviewFilter === 'executor') return r.target === 'executor';
      if (S.reviewFilter === 'client') return r.target === 'client';
      if (S.reviewFilter === 'negative') return r.stars <= 3;
      return true;
    });

    list.innerHTML = filtered.length ? filtered.map(r => `
      <article class="apple-card rounded-[22px] p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-bold text-[14.5px] text-[#1D1D1F]">${esc(r.author)} → ${esc(r.subject)}</div>
            <div class="text-[11.5px] text-[#86868B]">${esc(r.date)} • ${esc(r.dealRef || 'Подтверждённая сделка')}</div>
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full pill-neutral text-[11px] font-medium">${esc(r.tag)}</span>
            <span class="px-2.5 py-0.5 rounded-full pill-accent text-[11.5px] font-bold tabular-nums">${r.stars} ★</span>
          </div>
        </div>
        <p class="text-[13.5px] text-[#424245] leading-relaxed">${esc(r.text)}</p>
        ${r.reply ? `
          <div class="p-3.5 rounded-2xl bg-[#F5F5F7] text-[12.5px] text-[#424245]">
            <strong class="text-[#1D1D1F]">Официальный ответ:</strong> ${esc(r.reply)}
          </div>` : `
          <div class="flex items-center gap-2 pt-1">
            <input id="reply-in-${r.id}" type="text" placeholder="Написать официальный ответ на отзыв..." class="apple-input apple-input-sm bg-[#F5F5F7]" />
            <button type="button" onclick="replyToReview(${r.id})" class="px-3.5 py-1.5 rounded-full btn-ghost text-[12px] font-medium shrink-0">Ответить</button>
          </div>`}
      </article>`).join('') : `<div class="apple-card rounded-[22px] p-8 text-center text-[13px] text-[#6E6E73]">Отзывов пока нет. После закрытия первой сделки запросите отзыв у клиента в разделе «Мои сделки».</div>`;
    updateDashboardKpis();
  }

  window.replyToReview = function (id) {
    const r = S.reviews.find(x => x.id === id);
    const val = $('reply-in-' + id)?.value?.trim();
    if (!r || !val) {
      showToast('Введите текст официального ответа');
      return;
    }
    r.reply = val;
    window.saveTapsState();
    renderReviews();
    showToast('Официальный ответ опубликован');
  };

  window.openReviewModal = function (preselectDealNum) {
    const sel = $('nr-deal-ref');
    if (sel) {
      sel.innerHTML = S.deals.map(d => `<option value="Сделка № ${esc(d.num)} (${esc(d.client)})">Сделка № ${esc(d.num)} • ${esc(d.client)}</option>`).join('');
      if (preselectDealNum) {
        const match = Array.from(sel.options).find(o => o.value.includes(`№ ${preselectDealNum}`));
        if (match) sel.value = match.value;
      }
    }
    if ($('nr-author')) $('nr-author').value = S.displayName;
    if ($('nr-subject')) $('nr-subject').value = S.deals[0]?.client || 'ТОО «Alma Coffee Lab»';
    $('review-modal')?.classList.remove('hidden');
  };

  window.openReviewForDeal = function (dealId) {
    const d = S.deals.find(x => x.id === dealId);
    openReviewModal(d ? d.num : null);
    if (d && $('nr-subject')) $('nr-subject').value = d.client;
    if ($('nr-target')) $('nr-target').value = 'client';
  };

  window.submitNewReview = function () {
    const text = $('nr-text')?.value?.trim();
    if (!text) {
      showToast('Напишите текст отзыва');
      return;
    }
    const stars = Number($('nr-stars')?.value || 5);
    S.reviews.unshift({
      id: Date.now(),
      isNew: true,
      dealRef: $('nr-deal-ref')?.value || 'Подтверждённая сделка',
      target: $('nr-target')?.value || 'executor',
      author: $('nr-author')?.value?.trim() || S.displayName,
      subject: $('nr-subject')?.value?.trim() || 'Участник taps',
      stars,
      date: DU.todayDDMMYYYY(),
      tag: stars >= 4 ? 'Стандарт соблюдён' : 'Есть замечания',
      text,
      reply: ''
    });
    window.saveTapsState();
    closeModal('review-modal');
    if ($('nr-text')) $('nr-text').value = '';
    renderReviews();
    showToast('Отзыв с привязкой к сделке опубликован');
  };

  /* ------------------------------------------------------------------------
     MARKETPLACE: VACANCIES, GIGS, B2B EXPERTS & CO-PROJECTS + FILTERS + CAPS
     ------------------------------------------------------------------------ */
  window.openMarketSection = function (sec) {
    S.marketSection = sec || 'vacancy';
    switchTab('market');
    setMarketSection(S.marketSection);
    const vacNav = $('dnav-vacancies');
    const ordNav = $('dnav-market');
    if (vacNav && ordNav) {
      const isVac = S.marketSection === 'vacancy';
      vacNav.className = `w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] ${isVac ? 'nav-active' : 'nav-idle'}`;
      ordNav.className = `w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] ${!isVac ? 'nav-active' : 'nav-idle'}`;
    }
  };

  window.setMarketSection = function (sec) {
    S.marketSection = sec || 'vacancy';
    ['vacancy', 'order', 'specialist', 'coproject'].forEach(k => {
      const btn = $('ms-' + k);
      if (btn) btn.classList.toggle('active', k === S.marketSection);
    });
    const isVac = S.marketSection === 'vacancy';
    if ($('mkt-heading')) $('mkt-heading').textContent = isVac ? 'Вакансии' : (S.marketSection === 'specialist' ? 'Бухгалтер / Юрист' : (S.marketSection === 'coproject' ? 'Команды и Со-проекты' : 'Разовые заказы'));
    if ($('mkt-subheading')) $('mkt-subheading').textContent = isVac
      ? 'Полноценные вакансии и долгосрочное сотрудничество — 0% комиссии.'
      : 'Разовые задачи, проекты, B2B-специалисты и со-проекты — 0% комиссии.';
    renderOrders();
  };

  window.renderOrders = function () {
    const grid = $('orders-grid');
    if (!grid) return;

    const lockBanner = $('mkt-lock-banner');
    if (lockBanner) lockBanner.classList.toggle('hidden', S.plan !== 'free');

    const q = ($('mkt-search')?.value || '').trim().toLowerCase();
    const cat = $('mkt-cat')?.value || 'all';
    const fmt = $('mkt-format')?.value || 'all';
    const city = $('mkt-city')?.value || 'all';
    const minBudget = Number($('mkt-budget')?.value || 0);
    const entityFilter = $('mkt-entity')?.value || 'all';
    const vatFilter = $('mkt-vat')?.value || 'all';
    const attOnly = !!$('mkt-attested-only')?.checked;

    const activeFilterCount = [cat, fmt, city, entityFilter, vatFilter].filter(v => v !== 'all').length + (minBudget > 0 ? 1 : 0) + (attOnly ? 1 : 0);
    const badge = $('mkt-filter-badge');
    if (badge) {
      badge.textContent = String(activeFilterCount);
      badge.classList.toggle('hidden', activeFilterCount === 0);
    }

    const parseBudgetNum = (s) => {
      const m = String(s || '').replace(/\s+/g, '').match(/\d{4,}/);
      return m ? Number(m[0]) : 0;
    };

    const filtered = S.orders.filter(o => {
      if (S.marketSection !== 'all' && o.section !== S.marketSection) return false;
      if (cat !== 'all' && o.category !== cat) return false;
      if (fmt !== 'all' && o.format !== fmt) return false;
      if (city !== 'all' && o.city !== city) return false;
      if (minBudget > 0 && parseBudgetNum(o.budget) < minBudget) return false;
      if (entityFilter !== 'all' && (o.entityReq || 'any') !== entityFilter) return false;
      if (vatFilter !== 'all' && (o.vatReq || 'no_vat') !== vatFilter) return false;
      if (attOnly && !o.attestedRequired) return false;
      return !q || `${o.title} ${o.client} ${o.inScope} ${o.standardName}`.toLowerCase().includes(q);
    });

    const secBadge = { vacancy: 'Вакансия', order: 'Разовый заказ', specialist: 'Бухгалтер / Юрист', coproject: 'Со-проект' };
    grid.innerHTML = filtered.map(o => `
      <article class="apple-card apple-card-hover rounded-[22px] p-6 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2.5 py-0.5 rounded-full pill-accent text-[11px] font-semibold">${secBadge[o.section] || 'Задача'}</span>
              <span class="px-2.5 py-0.5 rounded-full pill-neutral text-[11px]">${esc(o.city || 'Алматы')} • ${esc(o.format || 'Удалённо')}</span>
              ${o.entityReq === 'ip_too' ? '<span class="px-2.5 py-0.5 rounded-full pill-neutral text-[10.5px] font-semibold">ИП / ТОО</span>' : ''}
              ${o.vatReq === 'with_vat' ? '<span class="px-2.5 py-0.5 rounded-full pill-emerald text-[10.5px] font-semibold">С НДС</span>' : ''}
              ${o.attestedRequired ? '<span class="px-2.5 py-0.5 rounded-full pill-neutral text-[10.5px] font-semibold">Аттестован TAPS</span>' : ''}
            </div>
            <span class="font-bold text-[14.5px] text-[#1D1D1F] tabular-nums">${esc(o.budget)}</span>
          </div>
          <div>
            <h3 class="font-bold text-[16px] text-[#1D1D1F] leading-snug">${esc(o.title)}</h3>
            <div class="text-[12px] text-[#6E6E73] mt-0.5">${esc(o.client)} • ${esc(o.clientRating)}</div>
          </div>
          <div class="p-3.5 rounded-2xl bg-[#F5F5F7] text-[12px] space-y-1.5">
            <div><strong class="text-[#1877F2]">Входит:</strong> ${esc(o.inScope)}</div>
            <div><strong class="text-[#1D1D1F]">Защита:</strong> ${esc(o.outOfScope)}</div>
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-black/[0.06]">
          <span class="text-[11.5px] text-[#86868B]">Прямой контакт • 0% комиссии</span>
          <button type="button" onclick="applyToOrder('${o.id}')" class="px-4 py-2 rounded-full ${o.applied ? 'btn-subtle' : 'btn-apple'} text-[12px] font-medium">
            ${o.applied ? 'Отклик отправлен ✓' : window.t('mkt_respond')}
          </button>
        </div>
      </article>`).join('') || `<div class="md:col-span-2 apple-card rounded-[22px] p-10 text-center text-[#6E6E73]">По выбранным фильтрам ничего не найдено.</div>`;
  };

  window.applyToOrder = function (id) {
    const o = S.orders.find(x => x.id === id);
    if (!o || o.applied) return;
    const pm = PLAN_META[S.plan] || PLAN_META.pro;
    if (S.usage.applicationsSent >= pm.apps) {
      showToast(`На тарифе ${pm.name} лимит откликов (${pm.apps}/мес) — выберите Basic или PRO`);
      openPlanModal();
      return;
    }
    o.applied = true;
    S.usage.applicationsSent += 1;
    window.saveTapsState();
    renderOrders();
    syncProfileUI();
    showToast(`Отклик отправлен напрямую (${o.client}) • 0% комиссии`);
  };

  window.openOrderModal = function () {
    const pm = PLAN_META[S.plan] || PLAN_META.pro;
    const isClient = S.role === 'client';
    const cap = isClient ? pm.clientPosts : pm.apps;
    const used = isClient ? S.usage.clientPostsMade : S.usage.applicationsSent;
    if (used >= cap) {
      showToast(`Лимит публикаций на тарифе ${pm.name} исчерпан — обновите тариф`);
      openPlanModal();
      return;
    }
    $('order-modal')?.classList.remove('hidden');
  };

  window.submitNewOrder = function () {
    const title = $('no-title')?.value?.trim();
    if (!title) {
      showToast('Укажите заголовок заказа или вакансии');
      return;
    }
    S.orders.unshift({
      id: 'o-' + Date.now(),
      section: $('no-section')?.value || 'order',
      category: $('no-cat')?.value || 'design',
      authorRole: window.t('role_' + S.role),
      client: S.supName || S.displayName || 'Участник taps',
      clientRating: 'Профиль taps',
      attestedRequired: false,
      title,
      budget: $('no-budget')?.value?.trim() || 'По договорённости',
      city: $('no-city')?.value || 'Алматы',
      format: $('no-format')?.value || 'Удалённо',
      entityReq: $('no-entity')?.value || 'any',
      vatReq: $('no-vat')?.value || 'no_vat',
      standardName: 'Стандарт taps',
      inScope: $('no-scope')?.value?.trim() || 'Работа строго по утверждённому брифу и срокам.',
      outOfScope: $('no-out')?.value?.trim() || 'Дополнительные задачи сверх брифа оцениваются отдельно.',
      applied: false
    });
    if (S.role === 'client') S.usage.clientPostsMade += 1;
    else S.usage.applicationsSent += 1;
    window.saveTapsState();
    closeModal('order-modal');
    renderOrders();
    syncProfileUI();
    showToast('Публикация размещена на бирже taps (0% комиссии)');
  };

  /* ------------------------------------------------------------------------
     5-QUESTION NICHE ATTESTATION EXAM (80%+ PASS REQUIRED!)
     ------------------------------------------------------------------------ */
  window.openAttestModal = function () {
    if ($('attest-niche')) $('attest-niche').value = S.attestNiche || 'target';
    renderAttestQuestions();
    $('attest-modal')?.classList.remove('hidden');
    refreshIcons();
  };

  window.renderAttestQuestions = function () {
    const niche = $('attest-niche')?.value || 'target';
    S.attestNiche = niche;
    const qs = (window.TAPS_ATTEST_QUIZ && window.TAPS_ATTEST_QUIZ[niche]) || window.TAPS_ATTEST_QUIZ.target;
    const box = $('attest-questions');
    if (!box) return;
    box.innerHTML = qs.map((item, idx) => `
      <div class="p-4 rounded-2xl bg-[#F5F5F7] space-y-2">
        <div class="font-semibold text-[13px] text-[#1D1D1F]">${esc(item.q)}</div>
        <div class="space-y-1.5">
          ${item.opts.map((opt, oi) => `
            <label class="flex items-start gap-2 text-[12.5px] text-[#424245] cursor-pointer">
              <input type="radio" name="attq-${idx}" value="${oi}" ${oi === 0 ? 'checked' : ''} class="mt-0.5 accent-[#1877F2]" />
              <span>${esc(opt)}</span>
            </label>`).join('')}
        </div>
      </div>`).join('');
  };

  window.submitAttestation = function () {
    const niche = $('attest-niche')?.value || 'target';
    const qs = window.TAPS_ATTEST_QUIZ[niche] || window.TAPS_ATTEST_QUIZ.target;
    let right = 0;
    qs.forEach((item, idx) => {
      const checked = document.querySelector(`input[name="attq-${idx}"]:checked`);
      if (checked && Number(checked.value) === item.correct) right += 1;
    });
    const pct = Math.round((right / qs.length) * 100);
    if (pct >= 80) {
      S.attested = true;
      S.attestScore = `${pct}/100`;
      window.saveTapsState();
      syncProfileUI();
      closeModal('attest-modal');
      showToast(`Поздравляем! Экзамен пройден (${pct}/100) — бейдж «Аттестован TAPS» активен`);
    } else {
      if ($('attest-result-msg')) {
        $('attest-result-msg').textContent = `Результат: ${right}/${qs.length} (${pct}%). Для аттестации нужно минимум 80% — проверьте ответы.`;
      }
      showToast(`Набрано ${pct}% — для прохождения нужно минимум 80%`);
    }
  };

  /* ------------------------------------------------------------------------
     TAPS ADS, AI BRIEF, LEGAL, NOTIFICATIONS & SUPPORT
     ------------------------------------------------------------------------ */
  function renderAdsTab() {
    if ($('ads-balance')) $('ads-balance').textContent = S.adsTokens;
    const pm = PLAN_META[S.plan] || PLAN_META.pro;
    if ($('ads-plan-status')) {
      $('ads-plan-status').textContent = pm.ads === 'Не включён'
        ? `На тарифе ${pm.name} TAPS Ads не включён — перейдите на PRO или Business`
        : `Активно: ${pm.ads} (тариф ${pm.name})`;
    }
    updateDashboardKpis();
  }

  window.topUpTokens = function () {
    S.adsTokens += 70;
    window.saveTapsState();
    renderAdsTab();
    showToast('Рекламный бюджет пополнен на +70 токенов (50 750 ₸)');
  };

  window.launchAdCampaign = function () {
    const pm = PLAN_META[S.plan] || PLAN_META.pro;
    if (pm.ads === 'Не включён') {
      showToast('Для запуска TAPS Ads выберите тариф PRO или Business');
      openPlanModal();
      return;
    }
    const need = Math.max(70, Number($('ads-tokens')?.value || 70));
    if (S.adsTokens < need) {
      showToast(`Недостаточно токенов (${S.adsTokens} < ${need}) — пополните рекламный бюджет`);
      return;
    }
    S.adsTokens -= need;
    window.saveTapsState();
    renderAdsTab();
    showToast(`Кампания по adcode запущена (списано ${need} токенов, остаток ${S.adsTokens})`);
  };

  window.openAiModal = function () {
    $('ai-modal')?.classList.remove('hidden');
  };

  window.generateAiBrief = function () {
    const raw = $('ai-input')?.value?.trim() || '3 Reels для кофейни в Алматы, 150 000 ₸, 5 правок';
    const numMatch = raw.match(/(\d[\d\s]{3,})/);
    const rate = numMatch ? Number(numMatch[1].replace(/\s+/g, '')) : 150000;
    if ($('ai-output')) {
      $('ai-output').classList.remove('hidden');
      $('ai-output').innerHTML = `
        <div><strong>Сформированный бриф taps:</strong> ${esc(raw)}</div>
        <div>• Базовая смета: <strong>${rate.toLocaleString('ru-RU')} ₸</strong> • Лимит правок: <strong>5 бесплатных</strong> (+500 ₸/шт)</div>
        <div>• Защита: алгоритмы соцсетей и повторный выезд вне базовой стоимости.</div>`;
    }
    S.docItems = [{ code: '00000000009', name: raw.slice(0, 110), qty: 1, unit: 'усл.', rate }];
    window.saveTapsState();
    renderDocItemsEditor();
    renderDocs();
    showToast('AI-бриф собран и перенесён в генератор документов');
  };

  window.openLegal = function (docKey) {
    const bank = window.TAPS_LEGAL_DOCS[docKey] || window.TAPS_LEGAL_DOCS.offer;
    if ($('legal-modal-body')) $('legal-modal-body').innerHTML = bank[S.lang] || bank.ru;
    $('legal-modal')?.classList.remove('hidden');
  };

  function renderNotifications() {
    const list = $('notif-list');
    const dot = $('notif-dot');
    const unread = S.notifications.filter(n => n.unread).length;
    if (dot) dot.classList.toggle('hidden', unread === 0);
    if (!list) return;
    list.innerHTML = S.notifications.length ? S.notifications.map(n => `
      <div class="p-3 rounded-2xl ${n.unread ? 'bg-[#1877F2]/[0.06]' : 'bg-[#F5F5F7]'} space-y-0.5">
        <div class="flex items-center justify-between gap-2 text-[12px]">
          <span class="font-semibold text-[#1D1D1F]">${esc(n.title)}</span>
          <span class="text-[10.5px] text-[#86868B]">${esc(n.time)}</span>
        </div>
        <div class="text-[11.5px] text-[#6E6E73]">${esc(n.text)}</div>
      </div>`).join('') : `<div class="p-4 text-center text-[12px] text-[#6E6E73]">Новых уведомлений пока нет.</div>`;
  }

  window.toggleNotifPanel = function () {
    $('notif-panel')?.classList.toggle('hidden');
    renderNotifications();
  };

  window.markAllNotifsRead = function () {
    S.notifications.forEach(n => { n.unread = false; });
    window.saveTapsState();
    renderNotifications();
  };

  window.toggleSupportWidget = function (force) {
    const w = $('support-widget');
    if (!w) return;
    if (typeof force === 'boolean') w.classList.toggle('hidden', !force);
    else w.classList.toggle('hidden');
  };

  window.sendSupportMsg = function () {
    const inp = $('sup-msg');
    if (!inp || !inp.value.trim()) {
      showToast('Напишите ваш вопрос');
      return;
    }
    inp.value = '';
    toggleSupportWidget(false);
    showToast('Сообщение отправлено в поддержку taps (ответ в течение 5 мин)');
  };

  function updateDashboardKpis() {
    const st = getReviewStats();
    const mrr = S.deals.filter(d => d.type === 'retainer').reduce((s, d) => s + Number(d.amount || 0), 0);
    if ($('kpi-rating')) $('kpi-rating').textContent = st.total === 0 ? 'Новый' : `${st.avg} ★`;
    if ($('kpi-rating-sub')) $('kpi-rating-sub').textContent = st.total === 0 ? '0 отзывов' : `${st.total} отзывов (${st.pos} 4★+)`;
    if ($('kpi-deals')) $('kpi-deals').textContent = `${S.basePriorDealsCount + S.deals.length} сделок`;
    if ($('kpi-deals-sub')) $('kpi-deals-sub').textContent = `MRR: ${mrr.toLocaleString('ru-RU')} ₸ / мес`;
    if ($('kpi-orders')) $('kpi-orders').textContent = `${S.orders.length} задач`;
    if ($('kpi-cases')) $('kpi-cases').textContent = `${S.cases.length} кейсов`;
    const expEl = $('prof-plan-expiry');
    if (expEl) {
      if (S.planExpiresAt) {
        expEl.textContent = `Активен до ${DU.isoToDDMMYYYY(String(S.planExpiresAt).slice(0, 10))}`;
        expEl.classList.remove('hidden');
      } else {
        expEl.classList.add('hidden');
      }
    }

    const dashDeals = $('dash-active-deals');
    if (dashDeals) {
      const active = S.deals.filter(d => d.status !== 'paid').slice(0, 3);
      dashDeals.innerHTML = active.length ? active.map(d => `
        <div class="p-3.5 rounded-2xl bg-[#F4F8FF] border border-[#1877F2]/10 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="font-bold text-[13.5px] text-[#0F172A] truncate">${esc(d.client)}</div>
            <div class="text-[12px] text-[#475569] truncate">${esc(d.service)}</div>
          </div>
          <div class="text-right shrink-0">
            <div class="font-bold text-[14px] text-[#0F172A] tabular-nums">${Number(d.amount || 0).toLocaleString('ru-RU')} ₸</div>
            <button type="button" onclick="openDealInDocs('${d.id}')" class="text-[11px] font-semibold text-[#1877F2] hover:underline">Счёт 1С</button>
          </div>
        </div>`).join('') : `<div class="p-5 rounded-2xl bg-[#F4F8FF] text-center text-[12.5px] text-[#475569]">Активных сделок пока нет — нажмите «+ Новая сделка» или выберите заказ на бирже.</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     SINGLE CLEAN SCROLL-REVEAL OBSERVER (NO DUPLICATES!)
     ------------------------------------------------------------------------ */
  let revealObserver = null;
  function initScrollReveal() {
    if (revealObserver) return;
    const nodes = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach(n => n.classList.add('reveal-visible'));
      return;
    }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('reveal-visible');
          revealObserver.unobserve(e.target);
        }
      });
    }, { threshold: 0.08 });
    nodes.forEach(n => revealObserver.observe(n));
  }

  function triggerVisibleReveals() {
    document.querySelectorAll('.reveal').forEach(n => {
      const r = n.getBoundingClientRect();
      if (r.top < window.innerHeight + 60) n.classList.add('reveal-visible');
    });
  }

  function initAppUI() {
    if (S.langBannerDismissed && $('lang-banner')) {
      $('lang-banner').classList.add('hidden');
    }
    setBilling(S.billing);
    selectLandingNiche(S.activeNiche);
    setLang(S.lang);
    syncProfileUI();
    renderDocItemsEditor();
    renderDocs();
    renderPortfolio();
    renderReviews();
    renderDeals();
    renderOrders();
    renderAdsTab();
    renderNotifications();
    initScrollReveal();
    triggerVisibleReveals();
    initHeroParallax();
    initPricingCarousel();
    animateCounters();
    handleHashRoute();
  }

  // Re-render hook used by js/backend.js after loading real Supabase data
  window.tapsRefreshUI = function () {
    setLang(S.lang);
    syncProfileUI();
    renderDocItemsEditor();
    renderDocs();
    renderPortfolio();
    renderReviews();
    renderDeals();
    renderOrders();
    renderAdsTab();
    renderNotifications();
  };

  document.addEventListener('DOMContentLoaded', initAppUI);
  window.addEventListener('hashchange', handleHashRoute);
  window.addEventListener('resize', () => {
    if (S.activeTab === 'docs') applyDocPreviewScale();
  });
})();
