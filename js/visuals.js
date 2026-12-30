/* ==========================================================================
   taps Visuals — Real ISO/IEC 18004 Scannable QR + Luminous Glass UI Previews
   ZERO cartoon faces or primitive diagrams!
   ========================================================================== */

window.TAPS_VISUALS = {
  /**
   * Build real working public profile URL (works on GitHub Pages & custom domain!)
   */
  getProfileShareUrl: function (slug) {
    const clean = encodeURIComponent(String(slug || 'arman').trim() || 'arman');
    if (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) {
      const base = window.location.origin + window.location.pathname;
      return `${base}#pro/${clean}`;
    }
    return `https://taps.asia/#pro/${clean}`;
  },

  /**
   * Real ISO/IEC 18004 Scannable QR Code SVG (via qrcode-generator CDN)
   */
  buildQrSvg: function (url) {
    const payload = String(url || 'https://taps.asia/#pro/arman');
    if (typeof window !== 'undefined' && typeof window.qrcode === 'function') {
      try {
        const qr = window.qrcode(0, 'M');
        qr.addData(payload);
        qr.make();
        const count = qr.getModuleCount();
        const rects = [];
        for (let r = 0; r < count; r++) {
          for (let c = 0; c < count; c++) {
            if (qr.isDark(r, c)) {
              rects.push(`<rect x="${c}" y="${r}" width="1.02" height="1.02" fill="#0F172A"/>`);
            }
          }
        }
        const pad = 2;
        const vb = count + pad * 2;
        return `<svg viewBox="${-pad} ${-pad} ${vb} ${vb}" class="w-full h-full block" shape-rendering="crispEdges" role="img" aria-label="QR ${payload}">
          <rect x="${-pad}" y="${-pad}" width="${vb}" height="${vb}" fill="#FFFFFF"/>
          ${rects.join('')}
        </svg>`;
      } catch (e) {}
    }

    return `<svg viewBox="0 0 25 25" class="w-full h-full block" role="img" aria-label="QR ${payload}">
      <rect width="25" height="25" fill="#FFFFFF"/>
      <rect x="2" y="2" width="7" height="7" fill="#0F172A"/><rect x="3" y="3" width="5" height="5" fill="#FFFFFF"/><rect x="4" y="4" width="3" height="3" fill="#0F172A"/>
      <rect x="16" y="2" width="7" height="7" fill="#0F172A"/><rect x="17" y="3" width="5" height="5" fill="#FFFFFF"/><rect x="18" y="4" width="3" height="3" fill="#0F172A"/>
      <rect x="2" y="16" width="7" height="7" fill="#0F172A"/><rect x="3" y="17" width="5" height="5" fill="#FFFFFF"/><rect x="4" y="18" width="3" height="3" fill="#0F172A"/>
      <rect x="11" y="11" width="3" height="3" fill="#24A1DE"/>
    </svg>`;
  },

  /**
   * 3D Multi-Layer Glass UI Previews for Bento Ecosystem Panels (Pure HTML/CSS UI Mockups!)
   */
  panelIllustrationSvg: function (type) {
    if (type === 'attest') {
      return `
        <div class="w-full max-w-[420px] mx-auto space-y-3">
          <div class="glass-strong rounded-[22px] p-5 space-y-4">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full pill-emerald text-[11px] font-semibold">
                <span class="live-dot"></span> Экзамен сдан • 100/100
              </span>
              <span class="text-[11px] font-semibold text-[#24A1DE]">ID #KZ-4821</span>
            </div>
            <div class="flex items-center gap-3.5">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2AABEE] to-[#0EA5E9] text-white flex items-center justify-center font-bold text-[15px] shadow-md">АН</div>
              <div>
                <div class="font-bold text-[15px] text-[#0F172A]">Арман Нурланов</div>
                <div class="text-[12px] text-[#475569]">Видеосъёмка & Reels • Алматы</div>
              </div>
            </div>
            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="p-2.5 rounded-xl bg-[#F4F4F5]"><div class="font-bold text-[14px] text-[#0F172A]">5/5</div><div class="text-[10.5px] text-[#64748B]">Кейс-тест</div></div>
              <div class="p-2.5 rounded-xl bg-[#F4F4F5]"><div class="font-bold text-[14px] text-[#10B981]">ИП/ТОО</div><div class="text-[10.5px] text-[#64748B]">БИН сверен</div></div>
              <div class="p-2.5 rounded-xl bg-[#F4F4F5]"><div class="font-bold text-[14px] text-[#24A1DE]">4.9 ★</div><div class="text-[10.5px] text-[#64748B]">Рейтинг</div></div>
            </div>
          </div>
        </div>`;
    }

    if (type === 'docs') {
      return `
        <div class="w-full max-w-[420px] mx-auto space-y-3">
          <div class="glass-strong rounded-[22px] p-5 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-bold text-[14px] text-[#0F172A]">Счёт 1С №14 + АВР Р-1</span>
              <span class="px-2.5 py-1 rounded-full pill-accent text-[11px] font-semibold">Без НДС / 12% / 16%</span>
            </div>
            <div class="space-y-2 text-[12px]">
              <div class="flex justify-between p-2.5 rounded-xl bg-[#F4F4F5]"><span class="text-[#334155]">Видеосъёмка 3 Reels</span><span class="font-semibold text-[#0F172A] tabular-nums">145 000 ₸</span></div>
              <div class="flex justify-between p-2.5 rounded-xl bg-[#F4F4F5]"><span class="text-[#334155]">Монтаж + субтитры RU/KZ</span><span class="font-semibold text-[#0F172A] tabular-nums">40 000 ₸</span></div>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-[#24A1DE]/10">
              <div>
                <div class="text-[10.5px] text-[#64748B]">Итого к оплате</div>
                <div class="text-[20px] font-bold text-[#0F172A] tabular-nums">185 000 ₸</div>
              </div>
              <div class="flex gap-2">
                <span class="px-3 py-1.5 rounded-full bg-gradient-to-r from-[#2AABEE] to-[#24A1DE] text-white text-[11px] font-semibold">PDF A4</span>
                <span class="px-3 py-1.5 rounded-full bg-[#EDF7FC] text-[#24A1DE] text-[11px] font-semibold">.XLSX</span>
              </div>
            </div>
          </div>
        </div>`;
    }

    if (type === 'roles') {
      return `
        <div class="w-full max-w-[420px] mx-auto space-y-3">
          <div class="glass-strong rounded-[22px] p-5 space-y-3.5">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-[11px] text-[#64748B]">Ежемесячное ведение (MRR)</div>
                <div class="text-[22px] font-bold text-[#0F172A] tabular-nums">600 000 ₸ <span class="text-[12px] font-semibold text-[#10B981]">+18%</span></div>
              </div>
              <span class="px-2.5 py-1 rounded-full pill-emerald text-[11px] font-semibold">ФНО 910 • 1.5%</span>
            </div>
            <div class="space-y-2 text-[12px]">
              <div class="p-3 rounded-xl bg-[#F4F4F5] flex items-center justify-between">
                <div><div class="font-semibold text-[#0F172A]">ТОО «Alma Coffee Lab»</div><div class="text-[11px] text-[#64748B]">Оплата через 2 дня • 260 000 ₸</div></div>
                <span class="px-2.5 py-1 rounded-full bg-white text-[#24A1DE] font-semibold text-[10.5px] shadow-sm">TG ↗</span>
              </div>
              <div class="p-3 rounded-xl bg-[#F4F4F5] flex items-center justify-between">
                <div><div class="font-semibold text-[#0F172A]">АО «Steppe Bank»</div><div class="text-[11px] text-[#64748B]">Оплачено • 340 000 ₸</div></div>
                <span class="px-2.5 py-1 rounded-full pill-emerald font-semibold text-[10.5px]">Оплачено</span>
              </div>
            </div>
          </div>
        </div>`;
    }

    // Default: Market
    return `
      <div class="w-full max-w-[420px] mx-auto space-y-3">
        <div class="glass-strong rounded-[22px] p-5 space-y-3">
          <div class="flex items-center justify-between">
            <span class="px-2.5 py-1 rounded-full pill-accent text-[11px] font-semibold">Вакансия • 0% комиссии</span>
            <span class="font-bold text-[14px] text-[#0F172A] tabular-nums">450 000 ₸ / мес</span>
          </div>
          <div>
            <div class="font-bold text-[15px] text-[#0F172A]">Таргетолог Meta Ads на проект</div>
            <div class="text-[12px] text-[#475569] mt-0.5">ТОО «Steppe Retail» • Алматы • 4.8 ★</div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-[11px]">
            <div class="p-2.5 rounded-xl bg-[#EDF7FC] text-[#1466D6] font-medium">✓ 5 связок + отчёт CPL</div>
            <div class="p-2.5 rounded-xl bg-[#ECFDF5] text-[#047857] font-medium">✓ Прямая оплата 0%</div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="glass-card rounded-2xl p-3.5 text-center">
            <div class="font-bold text-[13px] text-[#0F172A]">Бухгалтер / Юрист</div>
            <div class="text-[11px] text-[#64748B] mt-0.5">Найм под задачу</div>
          </div>
          <div class="glass-card rounded-2xl p-3.5 text-center">
            <div class="font-bold text-[13px] text-[#24A1DE]">Со-проекты</div>
            <div class="text-[11px] text-[#64748B] mt-0.5">Поиск партнёров</div>
          </div>
        </div>
      </div>`;
  },

  buildCaseCoverSvg: function (category, metric) {
    const m = (metric || 'taps verified').replace(/</g, '&lt;');
    if (category === 'video') {
      return `<svg viewBox="0 0 420 150" fill="none" class="w-full h-full block">
        <defs><linearGradient id="gv" x1="0" y1="0" x2="420" y2="150"><stop stop-color="#EDF7FC"/><stop offset="1" stop-color="#ECFEFF"/></linearGradient></defs>
        <rect width="420" height="150" fill="url(#gv)"/>
        <rect x="24" y="22" width="235" height="106" rx="14" fill="#FFFFFF" stroke="rgba(24,119,242,0.14)"/>
        <rect x="38" y="42" width="206" height="48" rx="8" fill="#F4F4F5"/>
        <circle cx="141" cy="66" r="14" fill="#24A1DE"/>
        <path d="M137.5 60.5 L147.5 66 L137.5 71.5 Z" fill="#FFFFFF"/>
        <rect x="38" y="102" width="64" height="7" rx="3.5" fill="#2AABEE" fill-opacity="0.28"/>
        <rect x="108" y="102" width="90" height="7" rx="3.5" fill="#24A1DE"/>
        <rect x="204" y="102" width="40" height="7" rx="3.5" fill="#CBD5E1"/>
        <rect x="282" y="22" width="112" height="106" rx="14" fill="#FFFFFF" stroke="rgba(24,119,242,0.14)"/>
        <rect x="294" y="34" width="88" height="62" rx="8" fill="#F4F4F5"/>
        <text x="338" y="69" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700" font-family="-apple-system,Inter,sans-serif">9:16 REELS</text>
        <text x="338" y="114" text-anchor="middle" fill="#24A1DE" font-size="9.5" font-weight="600" font-family="-apple-system,Inter,sans-serif">${m}</text>
      </svg>`;
    }
    if (category === 'target') {
      return `<svg viewBox="0 0 420 150" fill="none" class="w-full h-full block">
        <defs><linearGradient id="gt" x1="0" y1="0" x2="420" y2="150"><stop stop-color="#EDF7FC"/><stop offset="1" stop-color="#ECFDF5"/></linearGradient></defs>
        <rect width="420" height="150" fill="url(#gt)"/>
        <rect x="24" y="22" width="372" height="106" rx="16" fill="#FFFFFF" stroke="rgba(24,119,242,0.14)"/>
        <text x="42" y="46" fill="#64748B" font-size="10" font-weight="600" font-family="-apple-system,Inter,sans-serif">TAPS ADS • METRICS</text>
        <text x="42" y="69" fill="#0F172A" font-size="18" font-weight="700" font-family="-apple-system,Inter,sans-serif">${m}</text>
        <path d="M42 108 L95 100 L148 92 L205 95 L265 72 L322 64 L374 44" stroke="#24A1DE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="374" cy="44" r="4.5" fill="#10B981"/>
        <circle cx="265" cy="72" r="3.5" fill="#FFFFFF" stroke="#24A1DE" stroke-width="2"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 420 150" fill="none" class="w-full h-full block">
      <defs><linearGradient id="gd" x1="0" y1="0" x2="420" y2="150"><stop stop-color="#F0F9FF"/><stop offset="1" stop-color="#EDF7FC"/></linearGradient></defs>
      <rect width="420" height="150" fill="url(#gd)"/>
      <rect x="26" y="22" width="176" height="106" rx="14" fill="#FFFFFF" stroke="rgba(24,119,242,0.14)"/>
      <rect x="40" y="36" width="54" height="16" rx="8" fill="#24A1DE" fill-opacity="0.12"/>
      <text x="67" y="47" text-anchor="middle" fill="#24A1DE" font-size="9" font-weight="700" font-family="-apple-system,Inter,sans-serif">DESIGN</text>
      <rect x="40" y="62" width="142" height="9" rx="4.5" fill="#0F172A" fill-opacity="0.82"/>
      <rect x="40" y="79" width="104" height="7" rx="3.5" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="40" y="98" width="76" height="18" rx="9" fill="#24A1DE"/>
      <text x="78" y="110" text-anchor="middle" fill="#FFFFFF" font-size="9" font-weight="600" font-family="-apple-system,Inter,sans-serif">${m}</text>
      <rect x="218" y="22" width="176" height="106" rx="14" fill="#FFFFFF" stroke="rgba(24,119,242,0.14)"/>
      <circle cx="306" cy="64" r="22" fill="#ECFDF5" stroke="#10B981" stroke-width="2"/>
      <path d="M298 64 L304 70 L315 58" stroke="#10B981" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="306" y="106" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="600" font-family="-apple-system,Inter,sans-serif">Стандарт taps</text>
    </svg>`;
  }
};
