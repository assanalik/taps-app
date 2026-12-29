/* ==========================================================================
   taps State & Persistence (100% Neutral Fictional Kazakhstan Mock Data)
   Supports: 4-tier plans (Free / Basic / PRO / Business) with real usage caps,
   dynamic live dates, multi-line KZ invoices with VAT & stamp PNG,
   CRM retainers/one-off deals, deal-linked reviews with official replies,
   and 5-question niche TAPS Attestation.
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'taps_v2_state_v4';
  const C = window.TAPS_CONFIG || {};
  const URL_PARAMS = new URLSearchParams(window.location.search || '');
  const IS_DEMO_MODE = URL_PARAMS.get('demo') === '1' || !(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  window.TAPS_DEMO_MODE = IS_DEMO_MODE;

  function formatDateDDMMYYYY(d) {
    const dt = d instanceof Date ? d : new Date();
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  function formatDateISO(d) {
    const dt = d instanceof Date ? d : new Date();
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    return `${dt.getFullYear()}-${mm}-${dd}`;
  }

  function addDaysDate(days) {
    const dt = new Date();
    dt.setDate(dt.getDate() + days);
    return formatDateDDMMYYYY(dt);
  }

  window.TAPS_DATE_UTILS = {
    todayDDMMYYYY: () => formatDateDDMMYYYY(new Date()),
    todayISO: () => formatDateISO(new Date()),
    isoToDDMMYYYY: (iso) => {
      if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return formatDateDDMMYYYY(new Date());
      const [y, m, d] = iso.split('-');
      return `${d}.${m}.${y}`;
    },
    isoToLongRu: (iso) => {
      const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      const dt = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date();
      return `${dt.getDate()} ${months[dt.getMonth()]} ${dt.getFullYear()} г.`;
    },
    isoToLongKk: (iso) => {
      const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
      const dt = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date();
      return `${dt.getFullYear()} жылғы ${dt.getDate()} ${months[dt.getMonth()]}`;
    }
  };

  const todayStr = formatDateDDMMYYYY(new Date());
  const todayIso = formatDateISO(new Date());

  const DEMO_STATE = {
    lang: 'ru',
    langBannerDismissed: false,
    role: 'freelancer', // 'freelancer' | 'agency' | 'client'
    attested: true,
    attestScore: '100/100',
    attestNiche: 'target',
    plan: 'pro', // 'free' | 'basic' | 'pro' | 'business'
    planExpiresAt: null,
    isAdmin: false,
    billing: 'month',
    usage: {
      docsExported: 0,
      applicationsSent: 0,
      clientPostsMade: 0
    },
    activeNiche: 'target',
    activeDoc: 'invoice', // 'invoice' | 'avr' | 'contract'
    docScaleMode: 'fit', // 'fit' | 'full'
    contractService: 'target',
    contractDeepClauses: ['nda', 'late_fee', 'platform_limits'],
    contractCustomClauses: '',
    activeTab: 'dashboard',
    primaryAuth: 'Telegram',
    linked: { Telegram: true, Google: false, Email: false },
    avatarUrl: '',
    displayName: 'Арман Нурланов',
    firstName: 'Арман',
    lastName: 'Нурланов',
    age: 27,
    specOnly: 'Видеограф / Моушн-дизайнер',
    city: 'Алматы',
    experienceYears: 4,
    bio: '',
    telegramUrl: '',
    instagramUrl: '',
    spec: 'Видеограф / Моушн-дизайнер • Алматы',
    slug: 'arman',
    taxRegime: 'simplified_3',
    dealViewMode: 'board',
    supName: 'Товарищество с ограниченной ответственностью "Nomad Digital Studio"',
    supAddr: 'Республика Казахстан, г. Алматы, Бостандыкский район, ул. Тимирязева, дом 42',
    supBin: '220140000111',
    supKbe: '17',
    supIban: 'KZ11000A000000000001',
    supBank: 'АО "Demo Bank Kazakhstan" г. Алматы',
    supBik: 'DEMOKZKA',
    supSigner: 'Нурланов А.Б.',
    docDateIso: todayIso,
    vatMode: 'none', // 'none' | '12' | '16'
    docItems: [
      { code: '00000000009', name: 'Услуги коммерческой видеосъёмки (пакет 3 Reels)', qty: 1, unit: 'усл.', rate: 145000 },
      { code: '00000000010', name: 'Монтаж, цветокоррекция и субтитры RU/KZ', qty: 1, unit: 'усл.', rate: 40000 }
    ],
    adsTokens: 120,
    posBase: 80,
    negBase: 5,
    reviewFilter: 'all',
    dealFilter: 'all',
    marketSection: 'all',
    marketCity: 'all',
    marketAttestedOnly: false,
    standardApprovals: [],
    deals: [
      {
        id: 'd1',
        type: 'retainer',
        num: '15',
        date: todayStr,
        nextPayDate: addDaysDate(2),
        daysLeft: 2,
        tgHandle: '@almacoffee_ops',
        clientEmail: 'finance@almacoffee.kz',
        client: 'ТОО "Alma Coffee Lab"',
        bin: '210840000333',
        addr: 'Республика Казахстан, г. Алматы, ул. Панфилова, дом 98',
        service: 'Ежемесячное ведение: 8 Reels + контент-поддержка',
        amount: 260000,
        status: 'due_soon',
        revisions: '3/5 правок'
      },
      {
        id: 'd2',
        type: 'retainer',
        num: '14',
        date: addDaysDate(-14),
        nextPayDate: addDaysDate(16),
        daysLeft: 16,
        tgHandle: '@steppe_mkt',
        clientEmail: 'marketing@steppebank.kz',
        client: 'АО "Steppe Bank" (Маркетинг)',
        bin: '200340000444',
        addr: 'Республика Казахстан, г. Астана, пр. Мангилик Ел, дом 55',
        service: 'Ежемесячное ведение: Дизайн баннеров и таргет-креативы',
        amount: 340000,
        status: 'paid',
        revisions: '2/2 круга'
      },
      {
        id: 'd3',
        type: 'oneoff',
        num: '13',
        date: addDaysDate(-3),
        nextPayDate: '—',
        daysLeft: null,
        tgHandle: '@steppe_retail',
        clientEmail: 'buh@stepperetail.kz',
        client: 'ТОО "Steppe Retail Group"',
        bin: '230540000222',
        addr: 'Республика Казахстан, г. Алматы, проспект Аль-Фараби, дом 77/7',
        service: 'Разовый заказ: Коммерческая видеосъёмка и монтаж (3 Reels)',
        amount: 185000,
        status: 'paid',
        revisions: '5/5 в стандарте'
      },
      {
        id: 'd4',
        type: 'oneoff',
        num: '12',
        date: addDaysDate(-6),
        nextPayDate: addDaysDate(1),
        daysLeft: 1,
        tgHandle: '@qazaq_merch',
        clientEmail: 'ceo@qazaqmerch.kz',
        client: 'ТОО "Qazaq Tech Merch"',
        bin: '240140000555',
        addr: 'Республика Казахстан, г. Алматы, ул. Сатпаева, дом 29',
        service: 'Разовый заказ: Предметная видеосъёмка новой коллекции (5 роликов)',
        amount: 215000,
        status: 'pending',
        revisions: '3/5 в стандарте'
      }
    ],
    basePriorDealsCount: 5,
    basePriorRevenue: 414000,
    cases: [
      {
        id: 'c1',
        category: 'design',
        title: 'Ребрендинг баннеров • АО «Steppe Bank»',
        client: 'АО «Steppe Bank»',
        badge: '@steppebank.kz',
        badgeType: 'email',
        metric: '+41% CTR',
        desc: 'Обновление визуальной системы мобильных баннеров по стандарту taps. Все макеты приняты с первого круга.'
      },
      {
        id: 'c2',
        category: 'video',
        title: 'Видеосъёмка 3 Reels • ТОО «Steppe Retail Group»',
        client: 'ТОО «Steppe Retail Group»',
        badge: 'ЭЦП БИН сверен',
        badgeType: 'ecp',
        metric: '185 000 ₸ • АВР Р-1',
        desc: 'Коммерческая съёмка и монтаж под ключ. 5 правок в рамках стандарта, закрытие актом без единого спора.'
      },
      {
        id: 'c3',
        category: 'target',
        title: 'Запуск видео-креативов • ТОО «Alma Coffee Lab»',
        client: 'ТОО «Alma Coffee Lab»',
        badge: '@almacoffee.kz',
        badgeType: 'email',
        metric: 'CPL −28%',
        desc: 'Серия вертикальных роликов для рекламы открытия 3 новых точек в Алматы через TAPS Ads.'
      }
    ],
    reviews: [
      {
        id: 1,
        isNew: false,
        dealRef: 'Сделка № 13 (подтверждена)',
        target: 'executor',
        author: 'ТОО «Steppe Retail Group»',
        subject: 'Арман Нурланов',
        stars: 5,
        date: addDaysDate(-2),
        tag: 'Стандарт соблюдён',
        text: 'Сняли 3 ролика точно в срок. Все 5 правок вошли в базу, Счёт 1С и АВР Р-1 закрыли за один день в Uchet.ЭДО.',
        reply: ''
      },
      {
        id: 2,
        isNew: false,
        dealRef: 'Сделка № 15 (подтверждена)',
        target: 'client',
        author: 'Арман Нурланов',
        subject: 'ТОО «Alma Coffee Lab»',
        stars: 5,
        date: addDaysDate(-7),
        tag: 'Оплата в срок',
        text: 'Чёткий бриф по стандарту taps, спокойно доплатили за 2 дополнительные правки без споров и подписали АВР в SIGEX.',
        reply: ''
      },
      {
        id: 3,
        isNew: false,
        dealRef: 'Сделка № 14 (подтверждена)',
        target: 'executor',
        author: 'АО «Steppe Bank»',
        subject: 'Арман Нурланов',
        stars: 5,
        date: addDaysDate(-12),
        tag: 'Аттестован TAPS',
        text: 'Сильная дисциплина по срокам и чистые исходники. Отдельный плюс — понятная фиксация зон ответственности до начала работы.',
        reply: ''
      },
      {
        id: 4,
        isNew: false,
        dealRef: 'Сделка № 9 (подтверждена)',
        target: 'executor',
        author: 'ИП «Дамир Садыков»',
        subject: 'Арман Нурланов',
        stars: 2,
        date: addDaysDate(-18),
        tag: 'Задержка 1 день',
        text: 'Качество монтажа отличное, но финальный экспорт сдали на сутки позже согласованного дедлайна.',
        reply: 'Спасибо за честную обратную связь — учли задержку рендера и добавили буфер 24 часа в наш график.'
      }
    ],
    orders: [
      {
        id: 'o1',
        section: 'vacancy',
        category: 'target',
        authorRole: 'Заказчик',
        client: 'ТОО «Steppe Retail Group»',
        clientRating: '4.8 ★ (24 отзыва)',
        attestedRequired: true,
        title: 'Таргетолог Meta Ads в штат / на постоянное сопровождение',
        budget: '450 000 ₸ / мес',
        city: 'Алматы',
        format: 'Удалённо',
        standardName: 'Стандарт вакансии: Таргет',
        inScope: 'Структура кампаний, 5+ тестовых связок, еженедельная отчётность по CPL и качеству лидов.',
        outOfScope: 'Таргетолог НЕ несёт ответственности за блокировку рекламного кабинета/БМ со стороны Meta и за конверсию отдела продаж.',
        applied: false
      },
      {
        id: 'o2',
        section: 'order',
        category: 'video',
        authorRole: 'Заказчик',
        client: 'ТОО «Alma Coffee Lab»',
        clientRating: '4.9 ★ (18 отзывов)',
        attestedRequired: false,
        title: 'Разовый заказ: 2 рекламных Reels по 35 сек для весеннего меню',
        budget: '120 000 ₸',
        city: 'Алматы',
        format: 'Офлайн',
        standardName: 'Стандарт заказа: Видео (5 правок)',
        inScope: 'Съёмка 3 часа, цветокоррекция, субтитры RU/KZ, до 5 бесплатных правок.',
        outOfScope: 'Повторный выезд на локацию и правки сверх 5 шт. (+500 ₸/шт) оплачиваются отдельно.',
        applied: false
      },
      {
        id: 'o3',
        section: 'vacancy',
        category: 'design',
        authorRole: 'Команда',
        client: 'Команда «Nomad Creative Lab»',
        clientRating: '4.9 ★ (31 отзыв)',
        attestedRequired: true,
        title: 'Дизайнер карточек и баннеров (в проектную команду)',
        budget: '380 000 ₸ / мес',
        city: 'Астана',
        format: 'Удалённо',
        standardName: 'Стандарт вакансии: Дизайн',
        inScope: 'Фиксированный пул макетов по брифу, 2 круга правок, передача исходников Figma.',
        outOfScope: 'Смена утверждённой концепции после согласования черновика оформляется отдельной задачей.',
        applied: false
      },
      {
        id: 'o4',
        section: 'specialist',
        category: 'b2b',
        authorRole: 'Фрилансер • Аттестован TAPS',
        client: 'ИП «Айгуль Т. • Бухгалтерия РК»',
        clientRating: '5.0 ★ (42 отзыва)',
        attestedRequired: true,
        title: 'Нанять бухгалтера на проект: 910 форма, ЭСФ и сверка АВР для ИП/ТОО',
        budget: 'от 35 000 ₸ / проект',
        city: 'Весь Казахстан',
        format: 'Удалённо',
        standardName: 'Стандарт B2B-специалиста',
        inScope: 'Проверка первички, подготовка ФНО 910 и шпаргалок по ЭСФ, аудит БИН/договоров.',
        outOfScope: 'Бухгалтер работает по представленным документам и не несёт ответственности за скрытые операции клиента.',
        applied: false
      },
      {
        id: 'o5',
        section: 'specialist',
        category: 'b2b',
        authorRole: 'Фрилансер • Аттестован TAPS',
        client: 'Юрист «Марат Б. • IT & IP Law KZ»',
        clientRating: '4.9 ★ (19 отзывов)',
        attestedRequired: true,
        title: 'Нанять юриста под проект: договор на услуги, IP-права и Astana Hub',
        budget: 'от 45 000 ₸ / документ',
        city: 'Астана',
        format: 'Удалённо',
        standardName: 'Стандарт юридической услуги',
        inScope: 'Правовой аудит договора, защита авторских прав на исходники, подготовка оферты РК.',
        outOfScope: 'Представительство в суде оформляется отдельным соглашением вне разовой консультации.',
        applied: false
      },
      {
        id: 'o6',
        section: 'coproject',
        category: 'smm',
        authorRole: 'Команда',
        client: 'Студия «Qazaq Media Crew»',
        clientRating: '4.8 ★ (15 отзывов)',
        attestedRequired: false,
        title: 'Со-проект / Компаньонство: ищем таргетолога + SMM под запуск сети клиник',
        budget: 'Доля 35% или 280 000 ₸',
        city: 'Алматы',
        format: 'Гибрид',
        standardName: 'Стандарт партнёрства taps',
        inScope: 'Прозрачное распределение ролей, общий клиентский бриф и раздельные АВР по долям.',
        outOfScope: 'Партнёры не отвечают по личным налоговым обязательствам друг друга.',
        applied: false
      }
    ],
    notifications: [
      { id: 'n1', unread: true, time: '10 мин назад', title: 'Бейдж «Аттестован TAPS» активен', text: 'Вы успешно прошли экзамен стандартов (100/100) — бейдж виден в профиле и вакансиях.' },
      { id: 'n2', unread: true, time: '1 ч назад', title: 'Кейс подтверждён', text: 'brand@steppebank.kz подтвердил проект «Ребрендинг баннеров».' },
      { id: 'n3', unread: false, time: 'Вчера', title: 'Срок оплаты через 2 дня', text: 'ТОО «Alma Coffee Lab» — ежемесячное ведение (260 000 ₸).' }
    ]
  };

  const PROD_CLEAN_STATE = {
    lang: 'ru',
    langBannerDismissed: false,
    role: 'freelancer',
    attested: false,
    attestScore: '',
    attestNiche: 'target',
    plan: 'free',
    planExpiresAt: null,
    isAdmin: false,
    billing: 'month',
    usage: { docsExported: 0, applicationsSent: 0, clientPostsMade: 0 },
    activeNiche: 'target',
    activeDoc: 'invoice',
    docScaleMode: 'fit',
    contractService: 'target',
    contractDeepClauses: ['nda', 'late_fee', 'platform_limits'],
    contractCustomClauses: '',
    activeTab: 'dashboard',
    primaryAuth: 'Telegram',
    linked: { Telegram: false, Google: false, Email: false },
    avatarUrl: '',
    displayName: '',
    firstName: '',
    lastName: '',
    age: null,
    specOnly: '',
    city: '',
    experienceYears: null,
    bio: '',
    telegramUrl: '',
    instagramUrl: '',
    spec: '',
    slug: '',
    entityType: 'ip',
    taxRegime: 'simplified_3',
    dealViewMode: 'board',
    supName: '',
    supAddr: '',
    supBin: '',
    supKbe: '19',
    supIban: '',
    supBank: '',
    supBik: '',
    supSigner: '',
    docDateIso: todayIso,
    vatMode: 'none',
    docItems: [
      { code: '00000000009', name: 'Услуги по стандарту taps', qty: 1, unit: 'усл.', rate: 100000 }
    ],
    adsTokens: 0,
    posBase: 0,
    negBase: 0,
    reviewFilter: 'all',
    dealFilter: 'all',
    marketSection: 'all',
    marketCity: 'all',
    marketAttestedOnly: false,
    standardApprovals: [],
    deals: [],
    basePriorDealsCount: 0,
    basePriorRevenue: 0,
    cases: [],
    reviews: [],
    orders: [],
    notifications: []
  };

  const DEFAULT_STATE = IS_DEMO_MODE ? DEMO_STATE : PROD_CLEAN_STATE;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return Object.assign(clone(DEFAULT_STATE), parsed);
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }

  window.TAPS_STATE = loadState();

  window.saveTapsState = function () {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(window.TAPS_STATE));
    } catch (e) {}
  };

  window.resetTapsState = function () {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    const fresh = clone(DEFAULT_STATE);
    Object.keys(fresh).forEach(k => {
      window.TAPS_STATE[k] = fresh[k];
    });
    window.saveTapsState();
  };
})();
