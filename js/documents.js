/* ==========================================================================
   taps Documents — Kazakhstan 1C Invoice (A4 Portrait), AVR Form P-1
   (MoF Decree #562, A4 Landscape), Advisory Contract & ESF Cheat-Sheet
   Features: Clean table grid (no display:none hacks), VAT (Без НДС / 12% / 16%),
   Multi-line items, Live Date, kztToWordsRu + kztToWordsKk, PNG Stamp Facsimile,
   Instant A4 PDF iframe print & Native SheetJS (.xlsx) Excel export!
   ========================================================================== */

window.TAPS_DOCS = (function () {
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(n) {
    return Number(n || 0).toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function kztToWordsRu(num) {
    num = Math.floor(Math.max(0, Number(num) || 0));
    if (num === 0) return 'Ноль теңге 00 тиын';
    const m = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
    const f = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
    const tn = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
    const ts = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
    const hn = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];

    const mp = (n, a) => {
      const c = n % 100;
      const d = n % 10;
      if (c >= 11 && c <= 19) return a[2];
      if (d === 1) return a[0];
      if (d >= 2 && d <= 4) return a[1];
      return a[2];
    };

    const tr = (n, fem) => {
      const h = Math.floor(n / 100);
      const t = Math.floor((n % 100) / 10);
      const o = n % 10;
      const p = [];
      if (h) p.push(hn[h]);
      if (t === 1) p.push(tn[o]);
      else {
        if (t > 1) p.push(ts[t]);
        if (o) p.push((fem ? f : m)[o]);
      }
      return p.join(' ');
    };

    const mil = Math.floor(num / 1000000);
    const th = Math.floor((num % 1000000) / 1000);
    const rest = num % 1000;
    const r = [];
    if (mil) r.push(tr(mil, false) + ' ' + mp(mil, ['миллион', 'миллиона', 'миллионов']));
    if (th) r.push(tr(th, true) + ' ' + mp(th, ['тысяча', 'тысячи', 'тысяч']));
    if (rest) r.push(tr(rest, false));
    const s = r.join(' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1) + ' теңге 00 тиын';
  }

  /**
   * Kazakh Amount-in-Words (e.g., 17 500 -> "Он жеті мың бес жүз теңге 00 тиын")
   */
  function kztToWordsKk(num) {
    num = Math.floor(Math.max(0, Number(num) || 0));
    if (num === 0) return 'Нөл теңге 00 тиын';
    const ones = ['', 'бір', 'екі', 'үш', 'төрт', 'бес', 'алты', 'жеті', 'сегіз', 'тоғыз'];
    const tens = ['', 'он', 'жиырма', 'отыз', 'қырық', 'елу', 'алпыс', 'жетпіс', 'сексен', 'тоқсан'];

    const triplet = (n) => {
      const h = Math.floor(n / 100);
      const t = Math.floor((n % 100) / 10);
      const o = n % 10;
      const p = [];
      if (h) p.push((h === 1 ? '' : ones[h] + ' ') + 'жүз');
      if (t) p.push(tens[t]);
      if (o) p.push(ones[o]);
      return p.join(' ').trim();
    };

    const mil = Math.floor(num / 1000000);
    const th = Math.floor((num % 1000000) / 1000);
    const rest = num % 1000;
    const r = [];
    if (mil) r.push(triplet(mil) + ' миллион');
    if (th) r.push((th === 1 ? '' : triplet(th) + ' ') + 'мың');
    if (rest) r.push(triplet(rest));
    const s = r.join(' ').replace(/\s+/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1) + ' теңге 00 тиын';
  }

  function getVatInfo(d) {
    const mode = d.vatMode || 'none';
    if (mode === '12' || mode === '16') {
      const rate = Number(mode);
      const vatAmount = (d.total * rate) / (100 + rate);
      return {
        hasVat: true,
        rate,
        vatAmount,
        labelRu: `В том числе НДС (${rate}%):`,
        valueRu: formatMoney(vatAmount),
        statusText: `В т.ч. НДС ${rate}% (${formatMoney(vatAmount)} ₸)`
      };
    }
    return {
      hasVat: false,
      rate: 0,
      vatAmount: 0,
      labelRu: 'В том числе НДС:',
      valueRu: 'Без НДС',
      statusText: 'Без НДС'
    };
  }

  function getAllRows(d) {
    const list = (d.items && d.items.length ? d.items : [{
      code: '00000000009',
      name: d.service || 'Услуги',
      qty: d.qty || 1,
      unit: d.unit || 'усл.',
      rate: d.rate || 0
    }]).map((it, idx) => ({
      idx: idx + 1,
      code: it.code || String(9 + idx).padStart(11, '0'),
      name: it.name || 'Услуги',
      qty: Math.max(1, Number(it.qty || 1)),
      unit: it.unit || 'усл.',
      rate: Math.max(0, Number(it.rate || 0)),
      sum: Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.rate || 0))
    }));

    if (d.paidRev > 0) {
      list.push({
        idx: list.length + 1,
        code: String(9 + list.length).padStart(11, '0'),
        name: `Дополнительные правки сверх стандарта taps (${d.paidRev} шт. из ${d.revTotal})`,
        qty: d.paidRev,
        unit: 'шт.',
        rate: d.revPrice,
        sum: d.extra
      });
    }
    return list;
  }

  function getDateStrings(d) {
    const DU = window.TAPS_DATE_UTILS || {
      isoToDDMMYYYY: () => '29.12.2026',
      isoToLongRu: () => '29 декабря 2026 г.',
      isoToLongKk: () => '2026 жылғы 29 желтоқсан'
    };
    return {
      short: DU.isoToDDMMYYYY(d.dateIso),
      longRu: DU.isoToLongRu(d.dateIso),
      longKk: DU.isoToLongKk(d.dateIso)
    };
  }

  /**
   * 1C Kazakhstan Invoice (Счет на оплату) — Clean semantic grid (ZERO display:none hacks!)
   */
  function buildInvoiceHtml(state, d) {
    const rows = getAllRows(d);
    const vat = getVatInfo(d);
    const dt = getDateStrings(d);
    const wordsText = state.lang === 'kk' ? kztToWordsKk(d.total) : kztToWordsRu(d.total);
    const stampHtml = state.stampUrl
      ? `<img src="${state.stampUrl}" alt="Подпись/печать" style="height:48px; max-width:130px; object-fit:contain; vertical-align:middle; margin:-18px 8px -12px 8px;" />`
      : '';

    const rowsHtml = rows.map(r => `
      <tr>
        <td style="text-align:center;">${r.idx}</td>
        <td style="text-align:center;">${esc(r.code)}</td>
        <td>${esc(r.name)}</td>
        <td style="text-align:right;">${r.qty.toFixed(3).replace('.', ',')}</td>
        <td style="text-align:center;">${esc(r.unit)}</td>
        <td style="text-align:right;">${formatMoney(r.rate)}</td>
        <td style="text-align:right;">${formatMoney(r.sum)}</td>
      </tr>`).join('');

    return `
      <div class="kz-paper" style="font-size:9.4pt; line-height:1.3; min-width:640px;">
        <div style="font-size:8pt; text-align:center; margin:0 auto 14px; max-width:90%; line-height:1.35;">
          Внимание! Оплата данного счета означает согласие с условиями оказания услуг и регламентом правок. Уведомление об оплате обязательно, в противном случае сроки оказания услуг могут быть скорректированы.
        </div>

        <div style="font-weight:700; font-size:9pt; margin-bottom:4px;">Образец платежного поручения</div>
        <table class="kz-tbl" style="font-size:8.7pt; margin-bottom:16px; border:1.5px solid #000000;">
          <colgroup>
            <col style="width:52%;" />
            <col style="width:16%;" />
            <col style="width:14%;" />
            <col style="width:18%;" />
          </colgroup>
          <tr>
            <td style="border-bottom:0;"><strong>Бенефициар:</strong></td>
            <td colspan="2" style="text-align:center;"><strong>ИИК</strong></td>
            <td style="text-align:center;"><strong>Кбе</strong></td>
          </tr>
          <tr>
            <td style="border-top:0; border-bottom:0;"><strong>${esc(state.supName)}</strong></td>
            <td colspan="2" rowspan="2" style="text-align:center; vertical-align:middle;"><strong>${esc(state.supIban)}</strong></td>
            <td rowspan="2" style="text-align:center; vertical-align:middle;"><strong>${esc(state.supKbe)}</strong></td>
          </tr>
          <tr>
            <td style="border-top:0;">БИН: ${esc(state.supBin)}</td>
          </tr>
          <tr>
            <td style="border-bottom:0;">Банк бенефициара:</td>
            <td style="text-align:center;"><strong>БИК</strong></td>
            <td colspan="2" style="text-align:center;"><strong>Код назначения платежа</strong></td>
          </tr>
          <tr>
            <td style="border-top:0;">${esc(state.supBank)}</td>
            <td style="text-align:center;"><strong>${esc(state.supBik)}</strong></td>
            <td colspan="2" style="text-align:center;"><strong>${esc(d.knp)}</strong></td>
          </tr>
        </table>

        <div style="font-size:14pt; font-weight:700; border-bottom:2px solid #000000; padding-bottom:5px; margin-bottom:12px;">
          Счет на оплату № ${esc(d.docNum)} от ${esc(state.lang === 'kk' ? dt.longKk : dt.longRu)}
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:9pt; margin-bottom:12px;">
          <tr>
            <td style="width:14%; padding:3px 0; vertical-align:top;">Поставщик:</td>
            <td style="padding:3px 0; font-weight:700;">БИН / ИИН ${esc(state.supBin)}, ${esc(state.supName)}, ${esc(state.supAddr)}</td>
          </tr>
          <tr>
            <td style="padding:3px 0; vertical-align:top;">Покупатель:</td>
            <td style="padding:3px 0; font-weight:700;">БИН / ИИН ${esc(d.buyBin)}, ${esc(d.buyName)}, ${esc(d.buyAddr)}</td>
          </tr>
          <tr>
            <td style="padding:3px 0; vertical-align:top;">Договор:</td>
            <td style="padding:3px 0; font-weight:700;">${esc(d.contract)}</td>
          </tr>
        </table>

        <table class="kz-tbl" style="font-size:8.7pt; margin-bottom:8px; border:1.5px solid #000000;">
          <thead>
            <tr>
              <th style="width:5%;">№</th>
              <th style="width:14%;">Код</th>
              <th style="width:39%;">Наименование</th>
              <th style="width:10%;">Кол-во</th>
              <th style="width:7%;">Ед.</th>
              <th style="width:12.5%;">Цена</th>
              <th style="width:12.5%;">Сумма</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <!-- Mandatory Kazakhstan Total + VAT line -->
        <table style="width:100%; border-collapse:collapse; font-size:9.3pt; margin-bottom:12px;">
          <tr>
            <td style="width:82%; text-align:right; font-weight:700; padding:2px 8px;">Итого:</td>
            <td style="width:18%; text-align:right; font-weight:700; padding:2px 6px;">${formatMoney(d.total)}</td>
          </tr>
          <tr>
            <td style="text-align:right; font-weight:700; padding:2px 8px;">${esc(vat.labelRu)}</td>
            <td style="text-align:right; font-weight:700; padding:2px 6px;">${esc(vat.valueRu)}</td>
          </tr>
        </table>

        <div style="font-size:9pt; margin-bottom:3px;">
          Всего наименований ${rows.length}, на сумму ${formatMoney(d.total)} теңге (${esc(vat.statusText)})
        </div>
        <div style="font-size:9.5pt; font-weight:700; border-bottom:2px solid #000000; padding-bottom:10px; margin-bottom:22px;">
          Всего к оплате: ${esc(wordsText)}
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:9.2pt;">
          <tr>
            <td style="width:16%; font-weight:700; vertical-align:bottom;">Исполнитель</td>
            <td style="width:38%; border-bottom:1px solid #000000; text-align:center; vertical-align:bottom;">${stampHtml}</td>
            <td style="padding-left:10px; vertical-align:bottom;">/${esc(state.supSigner)}/</td>
          </tr>
        </table>
      </div>`;
  }

  /**
   * AVR Form P-1 (Приказ МФ РК № 562 от 20.12.2012, A4 Landscape) + VAT + Multi-line
   */
  function buildAvrHtml(state, d) {
    const rows = getAllRows(d);
    const vat = getVatInfo(d);
    const dt = getDateStrings(d);
    const totalQty = rows.reduce((s, r) => s + Math.round(r.qty), 0);

    const rowsHtml = rows.map(r => `
      <tr>
        <td style="text-align:center;">${r.idx}</td>
        <td>${esc(r.name)}</td>
        <td style="text-align:center;">${esc(dt.short)}</td>
        <td>Регламент стандартов taps</td>
        <td style="text-align:center;">${esc(r.unit)}</td>
        <td style="text-align:right;">${Math.round(r.qty)}</td>
        <td style="text-align:right;">${formatMoney(r.rate)}</td>
        <td style="text-align:right;">${formatMoney(r.sum)}</td>
      </tr>`).join('');

    return `
      <div class="kz-paper" style="font-size:8.4pt; line-height:1.25; min-width:880px;">
        <div style="text-align:right; font-size:7.4pt; line-height:1.28; margin-bottom:4px;">
          Приложение 50<br/>
          к приказу Министра финансов<br/>
          Республики Казахстан<br/>
          от 20 декабря 2012 года № 562
        </div>
        <div style="text-align:right; font-size:8.2pt; font-weight:700; margin-bottom:8px;">Форма Р-1</div>

        <table style="width:100%; border-collapse:collapse; margin-bottom:6px; font-size:8.2pt;">
          <tr>
            <td style="width:12%;"></td>
            <td style="width:68%;"></td>
            <td style="width:20%; text-align:center; padding-bottom:2px;">ИИН/БИН</td>
          </tr>
          <tr>
            <td style="padding:3px 4px 1px 0; vertical-align:bottom;">Заказчик</td>
            <td style="border-bottom:1px solid #000; padding:3px 4px 2px; font-weight:700;">${esc(d.buyName)}, ${esc(d.buyAddr)}</td>
            <td style="padding-left:14px; vertical-align:bottom;">
              <div style="border:1.5px solid #000; text-align:center; padding:3px 6px; font-weight:700;">${esc(d.buyBin)}</div>
            </td>
          </tr>
          <tr>
            <td></td>
            <td style="text-align:center; font-size:6.8pt; color:#333; padding-bottom:5px;">полное наименование, адрес, данные о средствах связи</td>
            <td></td>
          </tr>
          <tr>
            <td style="padding:3px 4px 1px 0; vertical-align:bottom;">Исполнитель</td>
            <td style="border-bottom:1px solid #000; padding:3px 4px 2px; font-weight:700;">${esc(state.supName)}, ${esc(state.supAddr)}</td>
            <td style="padding-left:14px; vertical-align:bottom;">
              <div style="border:1.5px solid #000; text-align:center; padding:3px 6px; font-weight:700;">${esc(state.supBin)}</div>
            </td>
          </tr>
          <tr>
            <td></td>
            <td style="text-align:center; font-size:6.8pt; color:#333; padding-bottom:6px;">полное наименование, адрес, данные о средствах связи</td>
            <td></td>
          </tr>
        </table>

        <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
          <tr>
            <td style="width:68%; vertical-align:top;">
              <table style="width:100%; border-collapse:collapse; font-size:8.2pt; margin-bottom:10px;">
                <tr>
                  <td style="width:20%; padding:2px 0;">Договор (контракт)</td>
                  <td style="border-bottom:1px solid #000; padding:2px 4px;">${esc(d.contract)}</td>
                </tr>
              </table>
              <div style="text-align:center; font-size:11pt; font-weight:700; padding-top:2px;">
                АКТ ВЫПОЛНЕННЫХ РАБОТ (ОКАЗАННЫХ УСЛУГ)
              </div>
            </td>
            <td style="width:32%; vertical-align:top; padding-left:18px;">
              <table class="kz-tbl" style="font-size:7.8pt; border:1.5px solid #000;">
                <tr>
                  <th style="width:50%;">Номер документа</th>
                  <th style="width:50%;">Дата составления</th>
                </tr>
                <tr>
                  <td style="text-align:center; font-weight:700;">${esc(d.docNum)}</td>
                  <td style="text-align:center; font-weight:700;">${esc(dt.short)}</td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <table class="kz-tbl" style="font-size:7.8pt; margin-bottom:10px; border:1.5px solid #000;">
          <thead>
            <tr>
              <th rowspan="2" style="width:4.5%;">Номер по порядку</th>
              <th rowspan="2" style="width:26.5%;">Наименование работ (услуг) (в разрезе их подвидов в соответствии с технической спецификацией, заданием, графиком выполнения работ (услуг) при их наличии)</th>
              <th rowspan="2" style="width:9%;">Дата выполнения работ (оказания услуг)</th>
              <th rowspan="2" style="width:19%;">Сведения об отчете о научных исследованиях, маркетинговых, консультационных и прочих услугах (дата, номер, количество страниц) (при их наличии)</th>
              <th rowspan="2" style="width:7%;">Единица измерения</th>
              <th colspan="3">Выполнено работ (оказано услуг)</th>
            </tr>
            <tr>
              <th style="width:9%;">количество</th>
              <th style="width:12.5%;">цена за единицу</th>
              <th style="width:12.5%;">стоимость</th>
            </tr>
            <tr>
              <th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr>
              <td colspan="5" style="text-align:right; font-weight:700; border:0; padding-right:8px;">Итого (${esc(vat.statusText)})</td>
              <td style="text-align:right; font-weight:700;">${totalQty}</td>
              <td style="text-align:center;">х</td>
              <td style="text-align:right; font-weight:700;">${formatMoney(d.total)}</td>
            </tr>
          </tbody>
        </table>

        <table style="width:100%; border-collapse:collapse; font-size:8pt; margin-bottom:8px;">
          <tr>
            <td style="width:36%; white-space:nowrap; padding-right:6px;">Сведения об использовании запасов, полученных от заказчика</td>
            <td style="border-bottom:1px solid #000;">&nbsp;</td>
          </tr>
          <tr>
            <td></td>
            <td style="text-align:center; font-size:6.8pt; color:#333;">наименование, количество, стоимость</td>
          </tr>
        </table>

        <div style="font-size:8pt; margin-bottom:14px; line-height:1.45;">
          Приложение: Перечень документации, в том числе отчет(ы) о маркетинговых, научных исследованиях, консультационных и прочих услугах (обязательны при его (их) наличии) на _____________ страниц
        </div>

        <table style="width:100%; border-collapse:collapse; font-size:8pt;">
          <tr>
            <td style="width:49%; vertical-align:top; padding-right:16px;">
              <table style="width:100%; border-collapse:collapse;">
                <tr>
                  <td style="width:28%; white-space:nowrap; padding-right:6px;">Сдал (Исполнитель)</td>
                  <td style="width:22%; border-bottom:1px solid #000;">&nbsp;</td>
                  <td style="width:4%; text-align:center;">/</td>
                  <td style="width:20%; border-bottom:1px solid #000;">&nbsp;</td>
                  <td style="width:4%; text-align:center;">/</td>
                  <td style="width:22%; border-bottom:1px solid #000; text-align:center;">${esc(state.supSigner)}</td>
                </tr>
                <tr style="font-size:6.6pt; color:#333; text-align:center;">
                  <td></td><td>должность</td><td></td><td>подпись</td><td></td><td>расшифровка подписи</td>
                </tr>
              </table>
              <div style="margin-top:14px; padding-left:28px; font-weight:700;">М.П.</div>
            </td>
            <td style="width:51%; vertical-align:top; padding-left:16px;">
              <table style="width:100%; border-collapse:collapse;">
                <tr>
                  <td style="width:26%; white-space:nowrap; padding-right:6px;">Принял (Заказчик)</td>
                  <td style="width:22%; border-bottom:1px solid #000;">&nbsp;</td>
                  <td style="width:4%; text-align:center;">/</td>
                  <td style="width:20%; border-bottom:1px solid #000;">&nbsp;</td>
                  <td style="width:4%; text-align:center;">/</td>
                  <td style="width:24%; border-bottom:1px solid #000;">&nbsp;</td>
                </tr>
                <tr style="font-size:6.6pt; color:#333; text-align:center;">
                  <td></td><td>должность</td><td></td><td>подпись</td><td></td><td>расшифровка подписи</td>
                </tr>
              </table>
              <div style="margin-top:10px;">
                Дата подписания (принятия) работ (услуг) &nbsp;&nbsp; <span style="border-bottom:1px solid #000; padding:0 18px;">${esc(dt.short)}</span>
              </div>
              <div style="margin-top:10px; padding-left:28px; font-weight:700;">М.П.</div>
            </td>
          </tr>
        </table>
      </div>`;
  }

  /**
   * Advisory Contract with TAPS Regulations (Live date + multi-line + VAT)
   */
  function buildContractHtml(state, d) {
    const rows = getAllRows(d);
    const vat = getVatInfo(d);
    const dt = getDateStrings(d);
    const wordsText = state.lang === 'kk' ? kztToWordsKk(d.total) : kztToWordsRu(d.total);
    const scopeSummary = rows.map(r => `${r.idx}. ${r.name} (${r.qty} ${r.unit} × ${formatMoney(r.rate)} ₸)`).join('; ');

    return `
      <div class="kz-paper" style="font-size:9.2pt; line-height:1.45; min-width:620px;">
        <div style="padding:8px 10px; border:1px solid #888; background:#F7F7F8; font-size:8pt; margin-bottom:14px;">
          <strong>Рекомендательный шаблон taps:</strong> сформирован для прозрачного понимания объёма, терминов и лимита правок. Юридическую силу документ приобретает после подписания Сторонами в <strong>Uchet.ЭДО, TrustMe, SIGEX</strong> или на бумаге. taps не является стороной договора и не несёт юридической, финансовой или налоговой ответственности.
        </div>

        <div style="text-align:center; font-size:12.5pt; font-weight:700; margin-bottom:4px;">
          ДОГОВОР ОКАЗАНИЯ УСЛУГ № ${esc(d.docNum)} (С РЕГЛАМЕНТОМ TAPS)
        </div>
        <div style="display:flex; justify-content:space-between; font-size:8.8pt; margin-bottom:14px;">
          <span>г. Алматы</span>
          <span>${esc(dt.longRu)}</span>
        </div>

        <p style="margin:0 0 10px;">
          <strong>${esc(d.buyName)}</strong> (БИН/ИИН ${esc(d.buyBin)}), именуемое далее «Заказчик», с одной стороны, и
          <strong>${esc(state.supName)}</strong> (БИН/ИИН ${esc(state.supBin)}), именуемое далее «Исполнитель», с другой стороны, заключили настоящий Договор на основе рекомендованного регламента стандартов taps:
        </p>

        <p style="margin:0 0 8px;"><strong>1. ПРЕДМЕТ И ПОНЯТИЙНЫЙ РЕГЛАМЕНТ</strong><br/>
        1.1. Исполнитель обязуется оказать услуги: <strong>${esc(scopeSummary)}</strong>.<br/>
        1.2. <em>Определение «1 правка»</em> — одно конкретное изменение по утверждённому брифу. Смена концепции после согласования оформляется новым этапом.<br/>
        1.3. <em>Бесплатный лимит:</em> в базовую стоимость включено <strong>${d.revFree} бесплатных правок</strong>. Сверх лимита — <strong>${formatMoney(d.revPrice)} ₸</strong> за правку (факт: ${d.revTotal} шт., доплата: ${formatMoney(d.extra)} ₸).</p>

        <p style="margin:0 0 8px;"><strong>2. ГРАНИЦЫ ОТВЕТСТВЕННОСТИ СТОРОН</strong><br/>
        2.1. Исполнитель отвечает за соблюдение сроков, качества и объёма, зафиксированных в п. 1.1.<br/>
        2.2. Исполнитель не несёт ответственности за ограничения сторонних платформ (включая блокировки рекламных кабинетов Meta) и за работу отдела продаж Заказчика.</p>

        <p style="margin:0 0 12px;"><strong>3. СТОИМОСТЬ И ПОРЯДОК ЗАКРЫТИЯ</strong><br/>
        3.1. Итоговая стоимость составляет <strong>${formatMoney(d.total)} теңге</strong> (${esc(wordsText)}), <strong>${esc(vat.statusText)}</strong>.<br/>
        3.2. Оплата производится напрямую на ИИК <strong>${esc(state.supIban)}</strong> (${esc(state.supBank)}, БИК ${esc(state.supBik)}, КНП ${esc(d.knp)}). Закрытие оформляется АВР Форма Р-1 и ЭСФ (при применимости).</p>

        <table class="kz-tbl" style="font-size:8.4pt; margin-top:14px;">
          <tr>
            <td style="width:50%;">
              <strong>ЗАКАЗЧИК:</strong><br/>
              ${esc(d.buyName)}<br/>
              БИН/ИИН: ${esc(d.buyBin)}<br/>
              Адрес: ${esc(d.buyAddr)}<br/><br/>
              Подпись: ___________________ / М.П.
            </td>
            <td style="width:50%;">
              <strong>ИСПОЛНИТЕЛЬ:</strong><br/>
              ${esc(state.supName)}<br/>
              БИН/ИИН: ${esc(state.supBin)} • ИИК: ${esc(state.supIban)}<br/>
              Банк: ${esc(state.supBank)} (БИК ${esc(state.supBik)})<br/><br/>
              Подпись: ___________________ / ${esc(state.supSigner)} /
            </td>
          </tr>
        </table>
      </div>`;
  }

  /**
   * ESF Cheat-Sheet Tab (1-click Copy Fields for esf.gov.kz!)
   */
  function buildEsfCheatSheetHtml(state, d) {
    const rows = getAllRows(d);
    const vat = getVatInfo(d);
    const dt = getDateStrings(d);
    const fields = [
      { label: 'Дата совершения оборота (Раздел A)', value: dt.short },
      { label: 'БИН / ИИН Поставщика (Раздел B)', value: state.supBin },
      { label: 'ИИК / БИК Поставщика', value: `${state.supIban} / ${state.supBik} (КБе ${state.supKbe})` },
      { label: 'БИН / ИИН Получателя (Раздел C)', value: d.buyBin },
      { label: 'Наименование Получателя', value: d.buyName },
      { label: 'Основание (Раздел F • Договор / АВР)', value: `${d.contract} • АВР № ${d.docNum} от ${dt.short}` },
      { label: 'Код назначения платежа (КНП)', value: d.knp },
      { label: 'Ставка НДС (Раздел G)', value: vat.hasVat ? `${vat.rate}% (${formatMoney(vat.vatAmount)} ₸)` : 'Без НДС (неплательщик НДС)' },
      { label: 'Общая сумма оборота (Раздел G)', value: `${formatMoney(d.total)} KZT` }
    ];

    return `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/[0.07]">
          <div>
            <div class="font-bold text-[15px] text-[#1D1D1F]">Шпаргалка для ИС ЭСФ (esf.gov.kz)</div>
            <div class="text-[12px] text-[#6E6E73]">Нажмите на любое поле или скопируйте всё сразу для быстрой выписки ЭСФ.</div>
          </div>
          <div class="flex gap-2">
            <button type="button" onclick="copyAllEsfFields()" class="px-4 py-1.5 rounded-full btn-apple text-[12px] font-medium">Скопировать все поля</button>
            <a href="https://esf.gov.kz" target="_blank" rel="noopener noreferrer" class="px-4 py-1.5 rounded-full btn-ghost text-[12px] font-medium">Открыть esf.gov.kz ↗</a>
          </div>
        </div>

        <div class="grid sm:grid-cols-2 gap-2.5">
          ${fields.map(f => `
            <button type="button" onclick="copyTextField('${esc(f.value).replace(/'/g, "\\'")}', '${esc(f.label).replace(/'/g, "\\'")}')" class="p-3.5 rounded-2xl bg-[#F5F5F7] hover:bg-[#EAEAEF] text-left transition space-y-1">
              <div class="text-[10.5px] text-[#6E6E73]">${esc(f.label)}</div>
              <div class="text-[13px] font-semibold text-[#1D1D1F] break-all">${esc(f.value)}</div>
            </button>`).join('')}
        </div>

        <div class="p-4 rounded-2xl bg-[#F5F5F7] space-y-1.5 text-[12px]">
          <div class="font-semibold text-[#1D1D1F]">Строки товаров/услуг для Раздела G (${rows.length} поз.):</div>
          ${rows.map(r => `<div class="flex justify-between gap-2 text-[#424245]"><span>${r.idx}. ${esc(r.name)} (${r.qty} ${esc(r.unit)})</span><span class="font-semibold tabular-nums shrink-0">${formatMoney(r.sum)} ₸</span></div>`).join('')}
        </div>

        <div class="text-[11px] text-[#86868B]">
          Справочная шпаргалка: taps не передаёт данные в КГД и не является оператором ИС ЭСФ. Проверьте актуальность ставки НДС и признака происхождения («6» для услуг) перед подписанием ЭЦП.
        </div>
      </div>`;
  }

  /**
   * Instant pure inline-CSS hidden iframe A4 print
   */
  function printOfficialDocument(state, d, activeDoc) {
    const mode = activeDoc === 'esf' ? 'invoice' : activeDoc;
    const isAvr = mode === 'avr';
    const isContract = mode === 'contract';
    const bodyHtml = isAvr ? buildAvrHtml(state, d) : (isContract ? buildContractHtml(state, d) : buildInvoiceHtml(state, d));
    const pageRule = isAvr ? 'size: A4 landscape; margin: 10mm;' : 'size: A4 portrait; margin: 12mm;';
    const title = isAvr ? `АВР_Р-1_№${d.docNum}` : (isContract ? `Договор_регламент_№${d.docNum}` : `Счет_1С_№${d.docNum}`);

    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);

    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
      <html lang="ru">
      <head>
        <meta charset="UTF-8" />
        <title>${esc(title)}</title>
        <style>
          @page { ${pageRule} }
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; font-family: Arial, 'Helvetica Neue', sans-serif; color: #000000; background: #FFFFFF; }
          .kz-paper { min-width: 0 !important; width: 100%; }
          .kz-tbl { width: 100%; border-collapse: collapse; }
          .kz-tbl th, .kz-tbl td { border: 1px solid #000000; padding: 4px 6px; vertical-align: top; }
          .kz-tbl th { font-weight: 700; text-align: center; }
        </style>
      </head>
      <body>${bodyHtml}</body>
      </html>`);
    doc.close();

    setTimeout(() => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => {
        if (frame.parentNode) frame.parentNode.removeChild(frame);
      }, 1200);
    }, 120);
  }

  /**
   * Real Native .xlsx Export via SheetJS (ZERO Microsoft Excel corruption warning!)
   */
  function downloadExcel(state, d, activeDoc) {
    const rows = getAllRows(d);
    const vat = getVatInfo(d);
    const dt = getDateStrings(d);
    const wordsText = state.lang === 'kk' ? kztToWordsKk(d.total) : kztToWordsRu(d.total);
    const isAvr = activeDoc === 'avr';

    if (typeof window !== 'undefined' && window.XLSX) {
      const wb = window.XLSX.utils.book_new();
      let aoa = [];
      if (isAvr) {
        aoa = [
          ['', '', '', '', '', '', 'Приложение 50 к приказу МФ РК № 562 от 20.12.2012', 'Форма Р-1'],
          ['Заказчик:', `${d.buyName}, ${d.buyAddr}`, '', '', '', '', 'ИИН/БИН:', d.buyBin],
          ['Исполнитель:', `${state.supName}, ${state.supAddr}`, '', '', '', '', 'ИИН/БИН:', state.supBin],
          ['Договор:', d.contract, '', '', 'Номер документа:', d.docNum, 'Дата:', dt.short],
          [],
          ['АКТ ВЫПОЛНЕННЫХ РАБОТ (ОКАЗАННЫХ УСЛУГ)'],
          ['№', 'Наименование работ (услуг)', 'Дата выполнения', 'Сведения об отчете', 'Ед. изм.', 'Кол-во', 'Цена за ед.', 'Стоимость'],
          ...rows.map(r => [r.idx, r.name, dt.short, 'Регламент taps', r.unit, Math.round(r.qty), r.rate, r.sum]),
          ['', '', '', '', `Итого (${vat.statusText})`, rows.reduce((s, r) => s + Math.round(r.qty), 0), 'х', d.total],
          [],
          ['Сдал (Исполнитель):', state.supSigner, '', '', 'Принял (Заказчик):', '_____________________', 'Дата:', dt.short]
        ];
      } else {
        aoa = [
          ['Образец платежного поручения'],
          ['Бенефициар:', state.supName, '', 'ИИК:', state.supIban, 'Кбе:', state.supKbe],
          ['БИН:', state.supBin, '', 'БИК:', state.supBik, 'КНП:', d.knp],
          ['Банк бенефициара:', state.supBank],
          [],
          [`Счет на оплату № ${d.docNum} от ${dt.longRu}`],
          ['Поставщик:', `БИН/ИИН ${state.supBin}, ${state.supName}, ${state.supAddr}`],
          ['Покупатель:', `БИН/ИИН ${d.buyBin}, ${d.buyName}, ${d.buyAddr}`],
          ['Договор:', d.contract],
          [],
          ['№', 'Код', 'Наименование', 'Кол-во', 'Ед.', 'Цена (₸)', 'Сумма (₸)'],
          ...rows.map(r => [r.idx, r.code, r.name, r.qty, r.unit, r.rate, r.sum]),
          ['', '', '', '', '', 'Итого:', d.total],
          ['', '', '', '', '', vat.labelRu, vat.hasVat ? Number(vat.vatAmount.toFixed(2)) : 'Без НДС'],
          [],
          [`Всего наименований ${rows.length}, на сумму ${formatMoney(d.total)} теңге`],
          [`Всего к оплате: ${wordsText}`],
          ['Исполнитель:', `/${state.supSigner}/`]
        ];
      }

      const ws = window.XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 44 }, { wch: 14 }, { wch: 10 }, { wch: 16 }, { wch: 16 }, { wch: 16 }];
      window.XLSX.utils.book_append_sheet(wb, ws, isAvr ? 'АВР Форма Р-1' : 'Счет 1С');
      const fileName = isAvr ? `AVR_P1_No_${d.docNum}_taps.xlsx` : `Schet_1C_No_${d.docNum}_taps.xlsx`;
      window.XLSX.writeFile(wb, fileName);
      return true;
    }

    // Offline fallback if SheetJS CDN unavailable
    const csvLines = rows.map(r => [r.idx, r.code, `"${r.name.replace(/"/g, '""')}"`, r.qty, r.unit, r.rate, r.sum].join(';'));
    const blob = new Blob(['\uFEFF' + '№;Код;Наименование;Кол-во;Ед.;Цена;Сумма\n' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taps_doc_${d.docNum}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return false;
  }

  return {
    formatMoney,
    kztToWordsRu,
    kztToWordsKk,
    getVatInfo,
    getAllRows,
    buildInvoiceHtml,
    buildAvrHtml,
    buildContractHtml,
    buildEsfCheatSheetHtml,
    printOfficialDocument,
    downloadExcel
  };
})();
