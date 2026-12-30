(function () {
  'use strict';

  const CFG = window.PRICELY_CONFIG || { edition: 'free', buyUrl: '#', folibillUrl: '#' };
  const IS_PRO = CFG.edition === 'pro';
  const I18N = window.PRICELY_I18N;
  const CURRENCIES = ['USD', 'TWD', 'EUR', 'JPY', 'GBP', 'KRW', 'CNY', 'HKD', 'SGD', 'AUD', 'CAD'];
  const $ = (id) => document.getElementById(id);

  function detectLang() {
    const saved = localStorage.getItem('pricely_lang');
    if (saved && I18N[saved]) return saved;
    const nav = (navigator.language || 'en').toLowerCase();
    if (nav.startsWith('zh-tw') || nav.startsWith('zh-hk') || nav.startsWith('zh-hant')) return 'zh-TW';
    if (nav.startsWith('zh')) return 'zh-CN';
    if (nav.startsWith('ja')) return 'ja';
    if (nav.startsWith('ko')) return 'ko';
    if (nav.startsWith('es')) return 'es';
    if (nav.startsWith('de')) return 'de';
    if (nav.startsWith('fr')) return 'fr';
    return 'en';
  }

  let lang = detectLang();
  let mode = 'forward';
  let skus = [
    { name: 'Starter Template Pack', price: 12, cost: 0 },
    { name: 'Pro Offline Toolkit', price: 29, cost: 2 },
    { name: 'Complete Studio Bundle', price: 59, cost: 4 }
  ];

  function t(k) {
    return (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmtMoney(amount, currency) {
    const num = Number(amount) || 0;
    const isZero = ['JPY', 'KRW', 'TWD'].includes(currency);
    try {
      const f = new Intl.NumberFormat(lang, {
        style: 'currency',
        currency: currency || 'USD',
        minimumFractionDigits: isZero ? 0 : 2,
        maximumFractionDigits: isZero ? 0 : 2
      }).format(num);
      if (currency === 'TWD' && !f.includes('NT')) return 'NT' + f;
      return f;
    } catch (_) {
      return `${currency} ${num.toFixed(2)}`;
    }
  }

  function getPlatforms() {
    const customName = $('customName').value.trim() || t('platCustom');
    const customPct = (Number($('customPct').value) || 0) / 100;
    const customFixed = Number($('customFixed').value) || 0;
    const currency = $('currency').value || 'USD';
    const fxScale = currency === 'TWD' ? 32 : currency === 'JPY' ? 150 : currency === 'KRW' ? 1350 : 1;
    const fix = (usd) => Number((usd * fxScale).toFixed(currency === 'JPY' || currency === 'KRW' || currency === 'TWD' ? 0 : 2));

    return [
      { id: 'kofi', name: t('platKofi'), pct: 0.094, fixed: fix(0.30) },
      { id: 'polar', name: t('platPolar'), pct: 0.065, fixed: fix(0.50) },
      { id: 'lemon', name: t('platLemon'), pct: 0.065, fixed: fix(0.50) },
      { id: 'gumroad_direct', name: t('platGumroadDirect'), pct: 0.129, fixed: fix(0.80) },
      { id: 'gumroad_discover', name: t('platGumroadDiscover'), pct: 0.30, fixed: 0 },
      { id: 'etsy', name: t('platEtsy'), pct: 0.095, fixed: fix(0.45) },
      { id: 'paypal', name: t('platPaypal'), pct: 0.044, fixed: fix(0.30) },
      { id: 'stripe', name: t('platStripe'), pct: 0.029, fixed: fix(0.30) },
      { id: 'shopee', name: t('platShopee'), pct: 0.075, fixed: 0 },
      { id: 'custom', name: customName, pct: customPct, fixed: customFixed }
    ];
  }

  function evalPlatform(p, opts) {
    const extraPct = opts.adPct + opts.fxPct;
    const totalPct = p.pct + extraPct;
    let price, fees, net;
    if (opts.mode === 'forward') {
      price = opts.sellPrice;
      fees = price * totalPct + p.fixed;
      net = price - fees - opts.cost;
    } else {
      const denom = Math.max(0.05, 1 - totalPct);
      price = (opts.targetNet + opts.cost + p.fixed) / denom;
      fees = price * totalPct + p.fixed;
      net = opts.targetNet;
    }
    const margin = price > 0 ? (net / price) * 100 : 0;
    return { ...p, price, fees, net, margin, monthly: net * opts.units };
  }

  function render() {
    const currency = $('currency').value || 'USD';
    const opts = {
      mode,
      sellPrice: Number($('sellPrice').value) || 0,
      targetNet: Number($('targetNet').value) || 0,
      cost: Number($('unitCost').value) || 0,
      adPct: (Number($('adCost').value) || 0) / 100,
      fxPct: (Number($('fxFee').value) || 0) / 100,
      units: Math.max(1, Number($('monthlyUnits').value) || 1)
    };

    const rows = getPlatforms().map((p) => evalPlatform(p, opts));
    rows.sort((a, b) => mode === 'forward' ? b.net - a.net : a.price - b.price);

    const best = rows[0];
    const maxNet = Math.max(...rows.map((r) => Math.max(0, r.net)), 1);
    const avgMargin = rows.reduce((s, r) => s + r.margin, 0) / rows.length;

    $('kpiBestPlat').textContent = best ? best.name : '—';
    $('kpiBestNet').textContent = best ? fmtMoney(best.net, currency) : '0';
    $('kpiMonthly').textContent = best ? fmtMoney(best.monthly, currency) : '0';
    $('kpiAvgMargin').textContent = `${avgMargin.toFixed(1)}%`;

    $('compBody').innerHTML = rows.map((r, idx) => {
      const isBest = idx === 0;
      const barW = Math.max(0, Math.min(100, (r.net / maxNet) * 100));
      return `<tr class="${isBest ? 'best-row' : ''}">
        <td>
          <strong>${esc(r.name)}</strong>${isBest ? `<span class="best-pill">${esc(t('badgeBest'))}</span>` : ''}
          <div class="bar-track"><div class="bar-fill" style="width:${barW.toFixed(1)}%"></div></div>
        </td>
        <td class="num">${esc(fmtMoney(r.price, currency))}</td>
        <td class="num">${esc(fmtMoney(r.fees, currency))}</td>
        <td class="num ${r.net < 0 ? 'neg' : isBest ? 'pos' : ''}">${esc(fmtMoney(r.net, currency))}</td>
        <td class="num ${r.margin < 0 ? 'neg' : ''}">${r.margin.toFixed(1)}%</td>
        <td class="num">${esc(fmtMoney(r.monthly, currency))}</td>
      </tr>`;
    }).join('');

    renderBatch(opts, currency);
  }

  function renderBatch(opts, currency) {
    if (!IS_PRO) return;
    const plats = getPlatforms();
    $('batchBody').innerHTML = skus.map((s, idx) => {
      const results = plats.map((p) => evalPlatform(p, {
        mode: 'forward',
        sellPrice: Number(s.price) || 0,
        cost: Number(s.cost) || 0,
        adPct: opts.adPct,
        fxPct: opts.fxPct,
        units: 1
      })).sort((a, b) => b.net - a.net);
      const best = results[0];
      return `<tr>
        <td><input class="sku-input" data-idx="${idx}" data-f="name" value="${esc(s.name)}"></td>
        <td class="num"><input class="sku-input" type="number" step="any" data-idx="${idx}" data-f="price" value="${s.price}"></td>
        <td class="num"><input class="sku-input" type="number" step="any" data-idx="${idx}" data-f="cost" value="${s.cost}"></td>
        <td><strong>${esc(best.name)}</strong></td>
        <td class="num pos">${esc(fmtMoney(best.net, currency))}</td>
        <td class="num">${best.margin.toFixed(1)}%</td>
        <td style="text-align:right;"><button type="button" class="btn btn-sm" data-rm="${idx}">×</button></td>
      </tr>`;
    }).join('');
  }

  function applyEdition() {
    $('edBadge').textContent = IS_PRO ? t('badgePro') : t('badgeFree');
    $('edBadge').className = 'badge-ed ' + (IS_PRO ? 'badge-pro' : 'badge-free');
    $('btnCrossLink').href = CFG.folibillUrl || '#';
    ['btnUpgradeTop', 'btnUpgradeBatch'].forEach((id) => {
      $(id).href = CFG.buyUrl || '#';
      if (IS_PRO) $(id).style.display = 'none';
    });
    $('batchProTag').style.display = IS_PRO ? 'none' : 'inline-block';
    $('batchLocked').style.display = IS_PRO ? 'none' : 'flex';
    $('batchContent').style.display = IS_PRO ? 'block' : 'none';
    $('batchActions').style.display = IS_PRO ? 'flex' : 'none';
  }

  function applyTranslations() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    applyEdition();
    render();
  }

  // Init selects
  $('langSelect').innerHTML = Object.keys(I18N).map((k) => `<option value="${k}">${esc(I18N[k].langName)}</option>`).join('');
  $('langSelect').value = lang;
  $('langSelect').addEventListener('change', (e) => {
    lang = e.target.value;
    localStorage.setItem('pricely_lang', lang);
    applyTranslations();
  });

  $('currency').innerHTML = CURRENCIES.map((c) => `<option value="${c}">${c}</option>`).join('');
  $('currency').value = lang === 'zh-TW' ? 'TWD' : lang === 'ja' ? 'JPY' : lang === 'ko' ? 'KRW' : lang === 'zh-CN' ? 'CNY' : ['de', 'fr', 'es'].includes(lang) ? 'EUR' : 'USD';
  if ($('currency').value === 'TWD') { $('sellPrice').value = 590; $('targetNet').value = 500; $('unitCost').value = 100; }

  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      document.querySelectorAll('.mode-btn').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      $('priceField').style.display = mode === 'forward' ? 'block' : 'none';
      $('targetField').style.display = mode === 'reverse' ? 'block' : 'none';
      render();
    });
  });

  ['currency', 'sellPrice', 'targetNet', 'unitCost', 'adCost', 'fxFee', 'monthlyUnits', 'customName', 'customPct', 'customFixed'].forEach((id) => {
    $(id).addEventListener('input', render);
  });

  $('btnAddSku').addEventListener('click', () => {
    if (!IS_PRO) return;
    skus.push({ name: 'New Product', price: 19, cost: 0 });
    render();
  });
  $('batchBody').addEventListener('input', (e) => {
    const idx = e.target.dataset.idx, f = e.target.dataset.f;
    if (idx === undefined || !f) return;
    skus[Number(idx)][f] = f === 'name' ? e.target.value : (Number(e.target.value) || 0);
    render();
  });
  $('batchBody').addEventListener('click', (e) => {
    const rm = e.target.dataset.rm;
    if (rm === undefined) return;
    skus.splice(Number(rm), 1);
    render();
  });
  $('btnExportCsv').addEventListener('click', () => {
    if (!IS_PRO) return;
    const currency = $('currency').value || 'USD';
    const adPct = (Number($('adCost').value) || 0) / 100;
    const fxPct = (Number($('fxFee').value) || 0) / 100;
    const plats = getPlatforms();
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Product', 'Price', 'Cost', 'Best Platform', 'Net Profit', 'Margin %', 'Currency'].map(escCsv).join(',')];
    skus.forEach((s) => {
      const best = plats.map((p) => evalPlatform(p, { mode: 'forward', sellPrice: Number(s.price) || 0, cost: Number(s.cost) || 0, adPct, fxPct, units: 1 })).sort((a, b) => b.net - a.net)[0];
      lines.push([s.name, s.price, s.cost, best.name, best.net.toFixed(2), best.margin.toFixed(1), currency].map(escCsv).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pricely-batch-comparison.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  applyTranslations();
})();
