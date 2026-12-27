/* App controller: state, routing, rendering, events, persistence. */
(function () {
  'use strict';
  const NG = window.NG;
  const U = NG.util;
  const A = NG.analytics;
  const V = NG.views;
  const C = NG.csv;

  const STORAGE_KEY = 'nozzle_growth_os_v1';
  const PAGE_KEY = { entryAds: 'entryAdsPage', entrySales: 'entrySalesPage', entryTraffic: 'entryTrafficPage', adsTerm: 'adsTermPage' };
  const IMPORT_TYPES = ['ads', 'business', 'sales', 'traffic', 'products', 'inbound', 'stock'];
  const TEMPLATE_LABELS = { ads: '广告', business: '业务报告', sales: '销售', traffic: '流量', products: '产品资料', inbound: '批量入库（在途）', stock: '库存表' };
  const RECORD_LABELS = { ads: '广告记录', sales: '销售记录', traffic: '流量记录' };

  const state = {
    route: parseHash(),
    productId: null,
    rangeKey: '14d',
    customFrom: '',
    customTo: '',
    entryTab: 'ads',
    editingAdId: null,
    editingSaleId: null,
    editingTrafficId: null,
    editingProductId: null,
    productEditorOpen: false,
    entryAdsPage: 1,
    entrySalesPage: 1,
    entryTrafficPage: 1,
    entrySearch: '',
    adStatusFilter: 'all',
    termSearch: '',
    adsTermPage: 1,
    valFilter: 'all',
    financePeriod: '',
    financeFrom: '',
    financeTo: '',
    importState: { type: 'ads', productId: '', reportDate: '', text: '', fileName: '', encoding: '', result: null, readError: '' },
    modal: null,
    pendingConfirm: null
  };

  function parseHash() {
    const seg = String(location.hash || '').replace(/^#\/?/, '').split(/[?/]/)[0];
    return V.ROUTE_MAP[seg] ? seg : 'overview';
  }

  /* ---------------- persistence ---------------- */
  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const db = NG.normalizeDB(JSON.parse(raw));
        if (db) return db;
      }
    } catch (err) {
      console.warn('读取本地数据失败，使用演示数据。', err);
    }
    return NG.buildSeedDB();
  }
  function saveDB() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(DB)); return true; }
    catch (err) { toast('本地保存失败：' + (err && err.message ? err.message : err), 'error'); return false; }
  }

  let DB = loadDB();
  let activeChart = null;
  const els = {
    sidebar: document.getElementById('sidebar'),
    topbar: document.getElementById('topbar'),
    view: document.getElementById('view'),
    modalRoot: document.getElementById('modal-root'),
    toastRoot: document.getElementById('toast-root')
  };

  /* ---------------- helpers ---------------- */
  function currentProductId() {
    const pid = NG.products.resolveId(DB, state.productId);
    state.productId = pid;
    return pid;
  }
  function scopeDB() { return NG.products.viewDB(DB, currentProductId()); }
  function financeMetaObj() {
    const m = (DB.metaExtra && DB.metaExtra.finance && typeof DB.metaExtra.finance === 'object') ? DB.metaExtra.finance : {};
    const rate = U.toNum(m.cnyRate, 7.2);
    return {
      entity: String(m.entity || ''), shop: String(m.shop || ''), taxNo: String(m.taxNo || ''),
      preparer: String(m.preparer || ''), cnyRate: rate > 0 ? rate : 7.2,
      period: m.period || '', from: m.from || '', to: m.to || ''
    };
  }
  function saveFinanceMeta(patch) {
    DB.metaExtra = Object.assign({}, DB.metaExtra, { finance: Object.assign({}, financeMetaObj(), patch) });
    return saveDB();
  }
  function financePeriodResolved() {
    const meta = financeMetaObj();
    return NG.finance.resolvePeriod(DB, state.financePeriod || meta.period, state.financeFrom || meta.from, state.financeTo || meta.to);
  }
  function commitFinancePeriod() {
    const per = financePeriodResolved();
    state.financePeriod = per.key;
    state.financeFrom = per.from || '';
    state.financeTo = per.to || '';
    saveFinanceMeta({ period: per.key, from: per.from || '', to: per.to || '' });
    return per;
  }
  function currentRange() { return A.getRange(scopeDB(), state.rangeKey, state.customFrom, state.customTo); }
  function fullRange() { return A.getRange(DB, state.rangeKey, state.customFrom, state.customTo); }
  function resetPages() { state.entryAdsPage = 1; state.entrySalesPage = 1; state.entryTrafficPage = 1; state.adsTermPage = 1; }
  function resetViewState() {
    state.editingAdId = null; state.editingSaleId = null; state.editingTrafficId = null;
    state.editingProductId = null; state.productEditorOpen = false;
    state.entrySearch = ''; state.termSearch = ''; state.adStatusFilter = 'all'; state.valFilter = 'all';
    state.financePeriod = ''; state.financeFrom = ''; state.financeTo = '';
    resetPages();
  }
  function readForm(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v : ''; });
    return o;
  }
  function isEl(t) { return t && t.nodeType === 1; }
  function findProductBySku(db, skuRaw) {
    const s = String(skuRaw == null ? '' : skuRaw).trim().toLowerCase();
    if (!s) return null;
    return (db.products || []).find((p) => String(p.sku || '').trim().toLowerCase() === s)
      || (db.products || []).find((p) => String(p.asin || '').trim().toLowerCase() === s)
      || null;
  }
  function scrollToEl(sel) {
    const el = document.querySelector(sel);
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function toast(msg, type) {
    if (!els.toastRoot) return;
    const kind = type || 'info';
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.innerHTML = NG.ui.icon(kind === 'success' ? 'checkCircle' : kind === 'error' ? 'alert' : 'info', 16) + '<span>' + U.esc(msg) + '</span>';
    els.toastRoot.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 320);
    }, 3400);
  }

  function downloadFile(filename, content, mime) {
    try {
      const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 500);
    } catch (err) {
      toast('下载失败：' + (err && err.message ? err.message : err), 'error');
    }
  }

  /* ---------------- render ---------------- */
  function render() {
    const scoped = scopeDB();
    const isFullPage = state.route === 'products' || state.route === 'inventory' || state.route === 'finance';
    const range = isFullPage ? fullRange() : A.getRange(scoped, state.rangeKey, state.customFrom, state.customTo);
    const validation = NG.validation.validateDB(scoped);
    NG.charts.reset();
    activeChart = null;
    els.sidebar.innerHTML = V.sidebar(DB, state.route);
    els.topbar.innerHTML = V.topbar(DB, state.route, state, scoped);
    let html = '';
    switch (state.route) {
      case 'products': html = V.products(DB, state, range, validation); break;
      case 'inventory': html = V.inventory(DB, state, validation); break;
      case 'finance': html = V.finance(DB, state); break;
      case 'entry': html = V.entry(scoped, state); break;
      case 'ads': html = V.ads(scoped, state, range, validation); break;
      case 'sales': html = V.sales(scoped, state, range, validation); break;
      case 'validation': html = V.validation(scoped, state, validation); break;
      case 'playbook': html = V.playbook(scoped, state); break;
      case 'settings': html = V.settings(DB, state); break;
      case 'overview':
      default: html = V.overview(scoped, state, range, validation); break;
    }
    els.view.innerHTML = html;
    const route = V.ROUTE_MAP[state.route];
    document.title = (route ? route.label : '总览') + ' · GROWTH OS · 亚马逊多产品作战台';
    document.body.classList.remove('nav-open');
  }

  function renderModal() {
    if (!els.modalRoot) return;
    if (!state.modal) {
      els.modalRoot.innerHTML = '';
      document.body.style.overflow = '';
      return;
    }
    let html = '';
    if (state.modal.type === 'import') html = V.importModal(DB, state);
    else if (state.modal.type === 'campaign') {
      const scoped = scopeDB();
      html = V.campaignModal(scoped, state, A.getRange(scoped, state.rangeKey, state.customFrom, state.customTo), state.modal.name) || '';
    } else if (state.modal.type === 'stock') html = V.stockModal(DB, state, state.modal);
    else if (state.modal.type === 'shipment') html = V.shipmentModal(DB, state, state.modal);
    else if (state.modal.type === 'confirm') html = V.confirmModal(state.modal.opts);
    els.modalRoot.innerHTML = html;
    document.body.style.overflow = html ? 'hidden' : '';
  }

  function closeModal() {
    state.modal = null;
    state.pendingConfirm = null;
    renderModal();
  }

  function confirmAction(opts) {
    state.modal = { type: 'confirm', opts };
    state.pendingConfirm = opts.onOk || null;
    renderModal();
  }

  function refreshEntryTable() {
    const box = document.getElementById('entry-table-body');
    if (box) box.innerHTML = V.entryTableBody(scopeDB(), state);
  }
  function refreshTermResults() {
    const box = document.getElementById('term-results');
    if (box) box.innerHTML = V.adsTermResults(scopeDB(), currentRange(), state);
  }

  function refreshPreviews() {
    const adForm = document.getElementById('ad-form');
    const adBox = document.getElementById('ad-preview');
    if (adForm && adBox) adBox.innerHTML = V.adPreview(readForm(adForm));
    const salesForm = document.getElementById('sales-form');
    const salesBox = document.getElementById('sales-preview');
    if (salesForm && salesBox) salesBox.innerHTML = V.salesPreview(DB, readForm(salesForm));
    const trafficForm = document.getElementById('traffic-form');
    const trafficBox = document.getElementById('traffic-preview');
    if (trafficForm && trafficBox) trafficBox.innerHTML = V.trafficPreview(DB, readForm(trafficForm));
    updateProductPreview();
    updateEconPreview();
  }

  function updateProductPreview() {
    const form = document.getElementById('product-editor-form');
    const box = document.getElementById('product-preview');
    if (form && box) box.innerHTML = V.productPreview(readForm(form));
  }

  function updateEconPreview() {
    const box = document.getElementById('econ-preview');
    if (!box) return;
    const rf = document.getElementById('rules-form');
    const tmp = Object.assign({}, scopeDB(), { rules: Object.assign({}, DB.rules) });
    if (rf) {
      const f = readForm(rf);
      ['targetAcos', 'launchAcosCap', 'negateClicks', 'watchClicks', 'minCtr', 'minCvr', 'lowBuyBox', 'stockWarnDays', 'stockCriticalDays', 'stockTargetDays', 'restockLeadDays', 'restockSafetyDays', 'scaleMinOrders', 'anomalyFactor'].forEach((k) => {
        if (f[k] === '' || f[k] == null) return;
        const n = U.parseNumber(f[k]);
        if (Number.isFinite(n)) tmp.rules[k] = n;
      });
    }
    box.innerHTML = V.econPreview(tmp);
  }

  /* ---------------- chart hover ---------------- */
  function hideChartTips() {
    if (!activeChart) return;
    const canvas = activeChart;
    activeChart = null;
    if (!document.body.contains(canvas)) return;
    const tip = canvas.querySelector('.chart-tip'); if (tip) tip.hidden = true;
    const ch = canvas.querySelector('.chart-crosshair'); if (ch) ch.setAttribute('opacity', '0');
    canvas.querySelectorAll('.chart-hover-dot').forEach((d) => d.setAttribute('opacity', '0'));
  }
  function onPointerMove(e) {
    const t = isEl(e.target) ? e.target : null;
    const canvas = t ? t.closest('.chart-canvas') : null;
    if (!canvas) { hideChartTips(); return; }
    const wrap = canvas.closest('.chart-wrap');
    const reg = wrap ? NG.charts.get(wrap.dataset.chartId) : null;
    const svg = canvas.querySelector('.chart-svg');
    if (!reg || !svg || !reg.n || !svg.getBoundingClientRect) { hideChartTips(); return; }
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    if (activeChart && activeChart !== canvas) hideChartTips();
    activeChart = canvas;
    const vx = (e.clientX - rect.left) / rect.width * reg.width;
    const idx = U.clamp(Math.floor((vx - reg.margin.left) / reg.stepX), 0, reg.n - 1);
    const cx = reg.margin.left + reg.stepX * (idx + 0.5);
    const ch = svg.querySelector('.chart-crosshair');
    if (ch) { ch.setAttribute('x1', cx.toFixed(2)); ch.setAttribute('x2', cx.toFixed(2)); ch.setAttribute('opacity', '1'); }
    svg.querySelectorAll('.chart-hover-dot').forEach((d) => { d.setAttribute('opacity', Number(d.dataset.index) === idx ? '1' : '0'); });
    const tip = canvas.querySelector('.chart-tip');
    if (!tip) return;
    if (!reg.tipRows || !reg.tipRows[idx]) { tip.hidden = true; return; }
    tip.innerHTML = reg.tipRows[idx];
    tip.hidden = false;
    const px = rect.width * (cx / reg.width);
    const rawY = e.clientY - rect.top + 12;
    const py = Math.max(6, Math.min(rawY, Math.max(6, canvas.clientHeight - 70)));
    tip.style.left = px.toFixed(1) + 'px';
    tip.style.top = py.toFixed(1) + 'px';
    tip.classList.toggle('left', px > canvas.clientWidth * 0.6);
  }

  /* ---------------- form submit ---------------- */
  function showFormErrors(form, errors) {
    const box = form.querySelector('#form-errors');
    if (!box) return;
    box.hidden = false;
    box.innerHTML = `<div class="import-error-title">${NG.ui.icon('alert', 14)}无法保存：请修正以下 ${errors.length} 项</div><ul>${errors.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>`;
  }
  function hideFormErrors(form) {
    const box = form.querySelector('#form-errors');
    if (box) { box.hidden = true; box.innerHTML = ''; }
  }

  function applyEntryDefaults() {
    const d = state.entryDefaults || {};
    const set = (sel, v) => { const el = document.querySelector(sel); if (el && v != null && v !== '') el.value = v; };
    set('#ad-date', d.adDate); set('#ad-campaign', d.adCampaign); set('#ad-adgroup', d.adGroup);
    set('#ad-targeting', d.adTargeting); set('#ad-match', d.adMatch);
    set('#sale-date', d.saleDate); set('#sale-sku', d.saleSku);
    set('#traffic-date', d.trafficDate); set('#traffic-sku', d.trafficSku);
    refreshPreviews();
  }

  function switchProduct(id) {
    const pid = NG.products.resolveId(DB, id);
    if (!pid) return;
    state.productId = pid;
    state.editingAdId = null; state.editingSaleId = null; state.editingTrafficId = null;
    state.entrySearch = ''; state.termSearch = ''; state.adStatusFilter = 'all'; state.valFilter = 'all';
    state.entryDefaults = null;
    resetPages();
    if (state.productEditorOpen || state.editingProductId) { state.productEditorOpen = false; state.editingProductId = null; }
    render();
    const p = NG.products.get(DB, pid);
    if (p) toast(`已切换到产品：${p.shortName || p.name}`, 'info');
  }

  function submitAd(form) {
    const vals = readForm(form);
    const editId = vals.id || state.editingAdId || '';
    const editRec = editId ? DB.ads.find((r) => r.id === editId) : null;
    const pid = editRec ? editRec.productId : currentProductId();
    const input = Object.assign({}, vals, { id: editRec ? editRec.id : undefined, productId: pid });
    const res = C.validateAdRecord(input);
    if (!res.ok) { showFormErrors(form, res.errors); return; }
    hideFormErrors(form);
    const rec = res.record;
    const key = C.adKey(rec);
    const dup = DB.ads.find((r) => r.id !== rec.id && C.adKey(r) === key);
    let msg;
    if (editRec) {
      if (dup) {
        DB.ads = DB.ads.filter((r) => r.id !== editRec.id).map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
        msg = '已更新记录并合并到同键记录';
      } else {
        DB.ads = DB.ads.map((r) => (r.id === editRec.id ? Object.assign({}, rec, { id: editRec.id }) : r));
        msg = '记录已更新';
      }
      state.editingAdId = null;
    } else if (dup) {
      DB.ads = DB.ads.map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
      msg = `已覆盖同键记录（${rec.date} · ${rec.campaign}）`;
    } else {
      DB.ads.push(rec);
      msg = '已保存 1 条广告记录';
    }
    state.entryDefaults = Object.assign({}, state.entryDefaults, {
      adDate: rec.date, adCampaign: rec.campaign, adGroup: rec.adGroup, adTargeting: rec.targetingType, adMatch: rec.matchType
    });
    DB.meta.isDemo = false;
    saveDB();
    render();
    applyEntryDefaults();
    toast(msg, 'success');
  }

  function submitSales(form) {
    const vals = readForm(form);
    const editId = vals.id || state.editingSaleId || '';
    const editRec = editId ? DB.sales.find((r) => r.id === editId) : null;
    const product = findProductBySku(DB, vals.sku);
    if (!product) {
      showFormErrors(form, [`SKU「${String(vals.sku || '').trim() || '空'}」不在产品库：请先到「产品库 → 新增产品」录入该产品的 SKU（或从下拉列表选择已有 SKU）。`]);
      return;
    }
    const input = Object.assign({}, vals, { id: editRec ? editRec.id : undefined, productId: product.id, sku: product.sku });
    const res = C.validateSalesRecord(input);
    if (!res.ok) { showFormErrors(form, res.errors); return; }
    hideFormErrors(form);
    const rec = res.record;
    const key = C.salesKey(rec);
    const dup = DB.sales.find((r) => r.id !== rec.id && C.salesKey(r) === key);
    let msg;
    if (editRec) {
      if (dup) {
        DB.sales = DB.sales.filter((r) => r.id !== editRec.id).map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
        msg = '已更新记录并合并到同键记录';
      } else {
        DB.sales = DB.sales.map((r) => (r.id === editRec.id ? Object.assign({}, rec, { id: editRec.id }) : r));
        msg = '记录已更新';
      }
      state.editingSaleId = null;
    } else if (dup) {
      DB.sales = DB.sales.map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
      msg = `已覆盖同键记录（${rec.date} · ${rec.sku}）`;
    } else {
      DB.sales.push(rec);
      msg = '已保存 1 条销售记录';
    }
    state.entryDefaults = Object.assign({}, state.entryDefaults, { saleDate: rec.date, saleSku: rec.sku });
    DB.meta.isDemo = false;
    saveDB();
    render();
    applyEntryDefaults();
    toast(msg, 'success');
  }

  function submitTraffic(form) {
    const vals = readForm(form);
    const editId = vals.id || state.editingTrafficId || '';
    const editRec = editId ? DB.traffic.find((r) => r.id === editId) : null;
    const product = findProductBySku(DB, vals.sku);
    if (!product) {
      showFormErrors(form, [`SKU「${String(vals.sku || '').trim() || '空'}」不在产品库：请先到「产品库 → 新增产品」录入该产品的 SKU（或从下拉列表选择已有 SKU）。`]);
      return;
    }
    const input = Object.assign({}, vals, { id: editRec ? editRec.id : undefined, productId: product.id, sku: product.sku });
    const res = C.validateTrafficRecord(input);
    if (!res.ok) { showFormErrors(form, res.errors); return; }
    hideFormErrors(form);
    const rec = res.record;
    const key = C.trafficKey(rec);
    const dup = DB.traffic.find((r) => r.id !== rec.id && C.trafficKey(r) === key);
    let msg;
    if (editRec) {
      if (dup) {
        DB.traffic = DB.traffic.filter((r) => r.id !== editRec.id).map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
        msg = '已更新记录并合并到同键记录';
      } else {
        DB.traffic = DB.traffic.map((r) => (r.id === editRec.id ? Object.assign({}, rec, { id: editRec.id }) : r));
        msg = '记录已更新';
      }
      state.editingTrafficId = null;
    } else if (dup) {
      DB.traffic = DB.traffic.map((r) => (r.id === dup.id ? Object.assign({}, rec, { id: dup.id }) : r));
      msg = `已覆盖同键记录（${rec.date} · ${rec.sku}）`;
    } else {
      DB.traffic.push(rec);
      msg = '已保存 1 条流量记录';
    }
    state.entryDefaults = Object.assign({}, state.entryDefaults, { trafficDate: rec.date, trafficSku: rec.sku });
    DB.meta.isDemo = false;
    saveDB();
    render();
    applyEntryDefaults();
    toast(msg, 'success');
  }

  function submitProductEditor(form) {
    const f = readForm(form);
    const errors = [];
    const editId = f.id || state.editingProductId || '';
    const existing = editId ? NG.products.get(DB, editId) : null;
    const name = String(f.name || '').trim();
    if (!name) errors.push('产品名称不能为空');
    const sku = String(f.sku || '').trim();
    if (!sku) errors.push('SKU 不能为空');
    if (sku) {
      const dup = DB.products.find((p) => (!existing || p.id !== existing.id) && String(p.sku || '').trim().toLowerCase() === sku.toLowerCase());
      if (dup) errors.push(`SKU「${sku}」已被产品「${dup.name}」使用，请改用唯一 SKU`);
    }
    const launch = U.normalizeDate(f.launchDate);
    if (!launch) errors.push('上架日期格式无效（应为 YYYY-MM-DD）');

    const defs = [
      ['price', '售价'], ['couponPct', 'Coupon 折扣 %'], ['referralPct', '平台佣金 %'], ['fbaFee', 'FBA 配送费'],
      ['purchaseCost', '采购成本'], ['packagingCost', '包装费用'], ['firstLegCost', '头程费用'], ['otherCost', '其他单件成本'],
      ['lengthCm', '包装长度'], ['widthCm', '包装宽度'], ['heightCm', '包装高度'], ['weightG', '包装重量']
    ];
    const econ = {};
    defs.forEach(([k, label]) => {
      if (f[k] === '' || f[k] == null) { econ[k] = k === 'referralPct' ? 15 : 0; return; }
      const n = U.parseNumber(f[k]);
      if (!Number.isFinite(n)) { errors.push(`${label}必须为数字`); return; }
      if (n < 0) { errors.push(`${label}不能为负数`); return; }
      econ[k] = n;
    });
    if (Number.isFinite(econ.price) && econ.price <= 0) errors.push('售价必须大于 0');
    ['couponPct', 'referralPct'].forEach((k) => { if (Number.isFinite(econ[k]) && econ[k] > 100) errors.push('Coupon 折扣与平台佣金比例不能超过 100%'); });
    if (errors.length) { showFormErrors(form, Array.from(new Set(errors))); return; }
    hideFormErrors(form);

    const shortRaw = String(f.shortName || '').trim();
    const shortName = shortRaw || (name.length > 24 ? name.slice(0, 24) + '…' : name);
    const shared = {
      name, shortName, sku,
      asin: String(f.asin || '').trim(),
      model: String(f.model || '').trim(),
      category: String(f.category || '').trim(),
      launchDate: launch
    };
    if (existing) {
      Object.assign(existing, shared);
      delete existing.economics.landedCost;
      existing.economics = Object.assign({}, existing.economics, econ);
      DB.sales.forEach((r) => { if (r.productId === existing.id) r.sku = sku; });
      DB.traffic.forEach((r) => { if (r.productId === existing.id) r.sku = sku; });
    } else {
      const p = Object.assign({ id: U.uid('prod'), economics: econ, stockManual: null }, shared);
      DB.products.push(p);
      state.productId = p.id;
    }
    NG.products.syncMirrors(DB);
    state.editingProductId = null;
    state.productEditorOpen = false;
    state.entryDefaults = null;
    saveDB();
    render();
    toast(existing ? `产品「${name}」已保存，利润与补货计划已重算` : `已新增产品「${name}」并设为当前产品`, 'success');
  }

  function arriveShipmentInto(pid, qty) {
    const p = NG.products.get(DB, pid);
    if (!p) return;
    const cur = NG.products.stockPosition(DB, pid);
    const base = cur ? U.toNum(cur.qty) : 0;
    const today = U.todayISO();
    p.stockManual = { qty: Math.round(base + U.toNum(qty)), date: cur && cur.date && cur.date > today ? cur.date : today, source: 'manual' };
  }

  function submitStock(form) {
    const f = readForm(form);
    const errors = [];
    const p = NG.products.get(DB, f.productId);
    if (!p) { showFormErrors(form, ['产品不存在，可能已被删除']); return; }
    let qtyN = NaN;
    if (f.qty === '' || f.qty == null) errors.push('在库数量不能为空');
    else {
      qtyN = U.parseNumber(f.qty);
      if (!Number.isFinite(qtyN)) errors.push('在库数量必须为数字');
      else if (qtyN < 0) errors.push('在库数量不能为负数');
      else if (!Number.isInteger(qtyN)) errors.push('在库数量应为整数');
    }
    const date = U.normalizeDate(f.date);
    if (!date) errors.push('盘点日期格式无效');
    if (errors.length) { showFormErrors(form, errors); return; }
    p.stockManual = { qty: qtyN, date, source: 'manual' };
    saveDB();
    closeModal();
    render();
    toast(`已更新「${p.shortName || p.name}」在库数量：${U.num(qtyN)} 件（${date}）`, 'success');
  }

  function submitShipment(form) {
    const f = readForm(form);
    const errors = [];
    const p = NG.products.get(DB, f.productId);
    if (!p) { showFormErrors(form, ['产品不存在，可能已被删除']); return; }
    let qtyN = NaN;
    if (f.qty === '' || f.qty == null) errors.push('补货数量不能为空');
    else {
      qtyN = U.parseNumber(f.qty);
      if (!Number.isFinite(qtyN)) errors.push('补货数量必须为数字');
      else if (qtyN <= 0) errors.push('补货数量应大于 0');
      else if (!Number.isInteger(qtyN)) errors.push('补货数量应为整数');
    }
    const status = ['plan', 'shipped', 'arrived'].includes(f.status) ? f.status : 'shipped';
    const shipDate = U.normalizeDate(f.shipDate);
    if (!shipDate) errors.push('下单日期格式无效');
    const etaDate = U.normalizeDate(f.etaDate);
    if (!etaDate) errors.push('预计到仓日期格式无效');
    if (shipDate && etaDate && etaDate < shipDate) errors.push('预计到仓日期不能早于下单日期');
    if (errors.length) { showFormErrors(form, errors); return; }
    const rec = {
      id: U.uid('ship'), productId: p.id, qty: qtyN, shipDate, etaDate, status,
      arrivedDate: status === 'arrived' ? U.todayISO() : null,
      note: String(f.note || '').trim()
    };
    DB.shipments = DB.shipments || [];
    DB.shipments.push(rec);
    if (status === 'arrived') arriveShipmentInto(p.id, qtyN);
    saveDB();
    closeModal();
    render();
    toast(status === 'arrived'
      ? `补货批次已保存并到仓：「${p.shortName || p.name}」在库 +${U.num(qtyN)} 件`
      : `补货批次已保存：${U.num(qtyN)} 件（${status === 'shipped' ? '在途，已计入可售' : '计划中，未计入在途'}）`, 'success');
  }

  function submitRules(form) {
    const f = readForm(form);
    const errors = [];
    const defs = [
      ['targetAcos', '目标 ACOS', 0, 100, false], ['launchAcosCap', '冷启动 ACOS 上限', 0, 100, false],
      ['negateClicks', '否定点击阈值', 1, 100000, true], ['watchClicks', '观察点击阈值', 0, 100000, true],
      ['scaleMinOrders', '放量最少订单', 1, 100000, true], ['anomalyFactor', '异常波动倍数', 1.1, 100, false],
      ['minCtr', '最低 CTR', 0, 100, false], ['minCvr', '目标转化率', 0, 100, false],
      ['lowBuyBox', 'Buy Box 预警', 0, 100, false],
      ['stockWarnDays', '库存预警天数', 1, 3650, true], ['stockCriticalDays', '库存严重天数', 1, 3650, true],
      ['stockTargetDays', '库存目标覆盖天数', 1, 3650, true],
      ['restockLeadDays', '补货头程天数', 0, 365, true], ['restockSafetyDays', '补货安全缓冲天数', 0, 365, true]
    ];
    const vals = {};
    defs.forEach(([k, label, min, max, isInt]) => {
      if (f[k] === '' || f[k] == null) { errors.push(`${label}不能为空`); return; }
      const n = U.parseNumber(f[k]);
      if (!Number.isFinite(n)) { errors.push(`${label}必须为数字`); return; }
      if (n < min || n > max) { errors.push(`${label}应在 ${min}–${max} 之间`); return; }
      if (isInt && !Number.isInteger(n)) { errors.push(`${label}应为整数`); return; }
      vals[k] = n;
    });
    if (!errors.length) {
      if (vals.watchClicks > vals.negateClicks) errors.push('观察点击阈值应不大于否定点击阈值');
      if (vals.stockCriticalDays > vals.stockWarnDays) errors.push('库存严重天数应不大于库存预警天数');
      if (vals.stockTargetDays < vals.stockWarnDays) errors.push('库存目标覆盖天数应不小于库存预警天数');
      if (vals.targetAcos > vals.launchAcosCap) errors.push('目标 ACOS 应不大于冷启动 ACOS 上限');
    }
    if (errors.length) { showFormErrors(form, Array.from(new Set(errors))); return; }
    hideFormErrors(form);
    Object.assign(DB.rules, vals);
    saveDB();
    render();
    toast('诊断阈值已保存，全站判定、门禁与补货计划已重算', 'success');
  }

  function submitFinanceMeta(form) {
    const f = readForm(form);
    const errors = [];
    const rateRaw = String(f.cnyRate == null ? '' : f.cnyRate).trim();
    let rate = NaN;
    if (!rateRaw) errors.push('汇率 USD → CNY 不能为空');
    else {
      rate = U.parseNumber(rateRaw);
      if (!Number.isFinite(rate)) errors.push('汇率必须为数字');
      else if (rate <= 0 || rate > 100) errors.push('汇率应在 0–100 之间（如 7.2）');
    }
    if (errors.length) { showFormErrors(form, errors); return; }
    hideFormErrors(form);
    const per = financePeriodResolved();
    saveFinanceMeta({
      entity: String(f.entity || '').trim(), shop: String(f.shop || '').trim(), taxNo: String(f.taxNo || '').trim(),
      preparer: String(f.preparer || '').trim(), cnyRate: U.round(rate, 4),
      period: per.key, from: per.from || '', to: per.to || ''
    });
    render();
    toast('报送抬头信息已保存，报表抬头与人民币折算列已更新', 'success');
  }

  /* ---------------- import / backup ---------------- */
  function freshImportState(type, productId) {
    const t = IMPORT_TYPES.includes(type) ? type : 'ads';
    return {
      type: t,
      productId: NG.products.resolveId(DB, productId || state.productId) || '',
      reportDate: t === 'stock' ? U.todayISO() : U.addDays(U.todayISO(), -1),
      text: '', fileName: '', encoding: '', result: null, readError: ''
    };
  }
  function reparseImport() {
    const st = state.importState;
    st.result = null;
    if (!st.text) return;
    st.result = C.parseImport(st.type, st.text, {
      products: DB.products,
      sales: DB.sales || [],
      shipments: DB.shipments || [],
      rules: DB.rules || {},
      today: U.todayISO(),
      defaultProductId: st.productId || currentProductId(),
      reportDate: st.reportDate
    });
  }
  function openImport(type, productId) {
    let t;
    if (IMPORT_TYPES.includes(type)) t = type;
    else if (state.importState && IMPORT_TYPES.includes(state.importState.type)) t = state.importState.type;
    else t = 'ads';
    const pid = productId || (state.importState && state.importState.productId) || currentProductId();
    state.importState = freshImportState(t, pid);
    state.modal = { type: 'import' };
    renderModal();
  }

  function handleImportFile(file) {
    if (!file) return;
    const st = state.importState;
    st.fileName = file.name || '未命名.csv';
    st.encoding = ''; st.result = null; st.readError = ''; st.text = '';
    if (file.size > 8 * 1024 * 1024) st.readError = '文件超过 8MB，建议拆分为多个文件后分别导入。';
    if (st.readError) { renderModal(); return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buf = reader.result;
        let text, enc;
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
          enc = 'UTF-8';
        } catch (e1) {
          text = new TextDecoder('gb18030').decode(buf);
          enc = 'GB18030';
        }
        st.encoding = enc;
        st.text = text;
        reparseImport();
      } catch (err) {
        st.readError = '解析文件时出错：' + (err && err.message ? err.message : String(err));
      }
      renderModal();
    };
    reader.onerror = () => { st.readError = '无法读取文件，请确认文件未被其他程序占用。'; renderModal(); };
    reader.readAsArrayBuffer(file);
  }

  function mergeRecords(arrName, keyFn, incoming) {
    const map = new Map();
    (DB[arrName] || []).forEach((r) => map.set(keyFn(r), r));
    let added = 0, updated = 0;
    (incoming || []).forEach((rec) => {
      const k = keyFn(rec);
      const ex = map.get(k);
      if (ex) { map.set(k, Object.assign({}, rec, { id: ex.id })); updated++; }
      else { map.set(k, rec); added++; }
    });
    DB[arrName] = Array.from(map.values());
    return { added, updated };
  }

  function applyImport() {
    const st = state.importState;
    const res = st.result;
    if (!res || !res.ok || !res.validCount) return;
    const type = st.type;

    let autoAdded = 0;
    (res.autoProducts || []).forEach((a) => {
      const p = a && a.product;
      if (!p || !p.id) return;
      if (!DB.products.some((x) => x.id === p.id)) { DB.products.push(p); autoAdded++; }
    });

    if (type === 'products') {
      let changed = 0, unchanged = 0;
      (res.productRows || []).forEach((row) => {
        if (row.action !== 'update') return;
        const p = NG.products.get(DB, row.productId);
        if (!p) return;
        const f = row.fields || {};
        const basic = f.basic || {}, econPatch = f.econ || {};
        if (!Object.keys(basic).length && !Object.keys(econPatch).length) { unchanged++; return; }
        Object.assign(p, basic);
        p.economics = Object.assign({}, p.economics, econPatch);
        changed++;
      });
      NG.products.syncMirrors(DB);
      DB.meta.isDemo = false;
      saveDB();
      resetPages();
      closeModal();
      render();
      toast(`已导入产品资料：新增 ${autoAdded} 个产品、更新 ${changed} 个产品${unchanged ? `、${unchanged} 个资料一致无变化` : ''}${autoAdded ? '；请到「产品库」给新产品补填采购成本、包装费用、头程费用' : '；你填写的采购 / 包装 / 头程 / 其他成本未被覆盖'}`, 'success');
      return;
    }

    if (type === 'inbound') {
      DB.shipments = DB.shipments || [];
      let added = 0, updated = 0, removed = 0, unchanged = 0;
      (res.inboundRows || []).forEach((row) => {
        if (row.action === 'remove') {
          const before = DB.shipments.length;
          DB.shipments = DB.shipments.filter((s) => s.id !== row.prevId);
          if (DB.shipments.length < before) removed++;
          return;
        }
        const p = NG.products.get(DB, row.productId);
        if (!p) return;
        const ex = row.prevId ? DB.shipments.find((s) => s.id === row.prevId && s.source === 'inbound' && s.status !== 'arrived') : null;
        if (row.action === 'update' && ex) {
          if (row.unchanged) { unchanged++; return; }
          ex.qty = row.qty; ex.status = row.status; ex.shipDate = row.shipDate; ex.etaDate = row.etaDate; ex.note = row.note;
          updated++;
          return;
        }
        DB.shipments.push({
          id: U.uid('ship'), productId: p.id, qty: row.qty, shipDate: row.shipDate, etaDate: row.etaDate,
          status: row.status, arrivedDate: null, note: row.note, source: 'inbound'
        });
        added++;
      });
      DB.meta.isDemo = false;
      saveDB();
      resetPages();
      closeModal();
      render();
      toast(`已批量入库：新增在途批次 ${added} 个、覆盖 ${updated} 个${removed ? `、清除 ${removed} 个` : ''}${unchanged ? `、${unchanged} 个无变化` : ''}，在途数量与补货计划已重算`, 'success');
      return;
    }

    if (type === 'stock') {
      let changed = 0, unchanged = 0, stale = 0, totalQty = 0;
      (res.stockRows || []).forEach((row) => {
        const p = NG.products.get(DB, row.productId);
        if (!p) return;
        totalQty += row.qty;
        if (row.stale) { stale++; return; }
        if (!row.changed) { unchanged++; return; }
        p.stockManual = { qty: row.qty, date: row.date, source: 'stock' };
        changed++;
      });
      NG.products.syncMirrors(DB);
      DB.meta.isDemo = false;
      saveDB();
      resetPages();
      closeModal();
      render();
      toast(changed
        ? `已导入库存表：更新 ${changed} 个产品在库数量（本次合计 ${U.num(totalQty)} 件）${unchanged ? `，${unchanged} 个一致无变化` : ''}${stale ? `，${stale} 个因日期较旧未生效` : ''}，补货计划已重算`
        : stale
          ? `库存表有 ${stale} 个产品库存日期早于现有库存，未生效${unchanged ? `；其余 ${unchanged} 个一致无变化` : ''}`
          : `库存表 ${unchanged} 个产品的在库数量与当前一致，无变化`, 'success');
      return;
    }

    let added = 0, updated = 0;
    if (type === 'business') {
      const a = mergeRecords('sales', C.salesKey, res.valid);
      const b = mergeRecords('traffic', C.trafficKey, res.trafficValid || []);
      added = a.added + b.added; updated = a.updated + b.updated;
    } else if (type === 'ads') {
      const a = mergeRecords('ads', C.adKey, res.valid); added = a.added; updated = a.updated;
    } else if (type === 'sales') {
      const a = mergeRecords('sales', C.salesKey, res.valid); added = a.added; updated = a.updated;
    } else {
      const a = mergeRecords('traffic', C.trafficKey, res.valid); added = a.added; updated = a.updated;
    }

    NG.products.syncMirrors(DB);
    DB.meta.isDemo = false;
    saveDB();
    state.editingAdId = null; state.editingSaleId = null; state.editingTrafficId = null;
    resetPages();
    closeModal();
    render();
    const what = type === 'business'
      ? `${res.valid.length} 条销售 + ${(res.trafficValid || []).length} 条流量`
      : `${res.validCount} 条${RECORD_LABELS[type] || '记录'}`;
    toast(`已导入 ${what}（新增 ${added}，覆盖 ${updated}）${autoAdded ? `；自动创建 ${autoAdded} 个新产品，请到「产品库」补全成本` : ''}`, 'success');
  }

  function handleJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let candidate = null;
      try {
        const raw = JSON.parse(String(reader.result || ''));
        candidate = NG.normalizeDB(raw && raw.db ? raw.db : raw);
      } catch (err) {
        candidate = null;
      }
      if (!candidate) { toast('JSON 备份解析失败：文件不是有效的备份内容', 'error'); return; }
      const counts = `产品 ${candidate.products.length} 个 / 广告 ${candidate.ads.length} 条 / 销售 ${candidate.sales.length} 条 / 流量 ${candidate.traffic.length} 条 / 补货批次 ${candidate.shipments.length} 个${candidate.meta.isDemo ? '（演示数据）' : '（真实数据）'}`;
      confirmAction({
        title: '导入 JSON 备份？',
        sub: file.name,
        body: `备份包含：<strong>${counts}</strong>。<br>导入后将<strong>覆盖当前全部数据</strong>（当前 产品 ${DB.products.length} 个 / 广告 ${DB.ads.length} / 销售 ${DB.sales.length} / 流量 ${DB.traffic.length} 条记录与任务勾选）。`,
        confirmLabel: '覆盖并导入',
        danger: true,
        onOk: () => {
          DB = candidate;
          saveDB();
          resetViewState();
          state.entryDefaults = null;
          state.productId = null;
          go('overview');
          toast('备份已导入，已覆盖当前数据', 'success');
        }
      });
    };
    reader.onerror = () => toast('无法读取备份文件', 'error');
    reader.readAsText(file);
  }

  /* ---------------- navigation ---------------- */
  function go(route) {
    const target = '#/' + route;
    if (location.hash === target) {
      state.route = route;
      closeModal();
      window.scrollTo(0, 0);
      render();
    } else {
      location.hash = target;
    }
  }
  function onRouteChange() {
    const r = parseHash();
    const changed = r !== state.route;
    state.route = r;
    if (r !== 'products' && (state.productEditorOpen || state.editingProductId)) {
      state.productEditorOpen = false;
      state.editingProductId = null;
    }
    if (state.modal) closeModal();
    if (changed) window.scrollTo(0, 0);
    render();
  }

  /* ---------------- actions ---------------- */
  const PRESETS = ['all', 'scale', 'profit', 'optimize', 'cut', 'negate', 'watch', 'new'];

  function recordById(type, id) {
    const arr = type === 'ads' ? DB.ads : type === 'sales' ? DB.sales : DB.traffic;
    return arr.find((r) => r.id === id) || null;
  }
  function describeRecord(type, r) {
    if (type === 'ads') return `${r.date} · 活动「${r.campaign}」· ${r.searchTerm || U.targetDisplay(r.target)} · 花费 ${U.money(r.spend)} · 广告销售 ${U.money(r.sales)}`;
    if (type === 'sales') return `${r.date} · SKU ${r.sku} · 销量 ${U.num(r.units)} · 销售额 ${U.money(r.grossSales)}`;
    return `${r.date} · SKU ${r.sku} · Sessions ${U.num(r.sessions)} · Buy Box ${U.pct(r.buyBoxPct)}`;
  }

  function onClick(e) {
    const t = isEl(e.target) ? e.target : null;
    const el = t ? t.closest('[data-action]') : null;
    if (!el) return;
    const action = el.dataset.action;

    switch (action) {
      case 'toggle-sidebar': document.body.classList.toggle('nav-open'); break;
      case 'close-sidebar': document.body.classList.remove('nav-open'); break;
      case 'modal-backdrop': if (e.target === el) closeModal(); break;
      case 'close-modal': closeModal(); break;
      case 'confirm-ok': {
        const fn = state.pendingConfirm;
        closeModal();
        if (typeof fn === 'function') {
          try { fn(); } catch (err) { console.error(err); toast('操作失败：' + (err && err.message ? err.message : err), 'error'); }
        }
        break;
      }
      case 'entry-tab': {
        const tab = el.dataset.tab;
        if (!V.TAB_META[tab] || state.entryTab === tab) break;
        state.entryTab = tab;
        state.entrySearch = '';
        state.editingAdId = null; state.editingSaleId = null; state.editingTrafficId = null;
        resetPages();
        render();
        break;
      }
      case 'page': {
        const list = el.dataset.list;
        const key = PAGE_KEY[list];
        const page = parseInt(el.dataset.page, 10) || 1;
        if (!key) break;
        state[key] = page;
        if (list === 'adsTerm') refreshTermResults(); else refreshEntryTable();
        break;
      }
      case 'edit-record': {
        const type = el.dataset.type, id = el.dataset.id;
        const rec = recordById(type, id);
        if (!rec) { toast('记录不存在，可能已被删除', 'error'); break; }
        state.entryTab = type;
        state.entrySearch = '';
        state.editingAdId = type === 'ads' ? id : null;
        state.editingSaleId = type === 'sales' ? id : null;
        state.editingTrafficId = type === 'traffic' ? id : null;
        render();
        scrollToEl('.entry-card');
        break;
      }
      case 'cancel-edit': {
        const type = el.dataset.type;
        if (type === 'ads') state.editingAdId = null;
        if (type === 'sales') state.editingSaleId = null;
        if (type === 'traffic') state.editingTrafficId = null;
        render();
        break;
      }
      case 'delete-record': {
        const type = el.dataset.type, id = el.dataset.id;
        const rec = recordById(type, id);
        if (!rec) break;
        const label = RECORD_LABELS[type] || '记录';
        confirmAction({
          title: `删除这条${label}？`,
          body: `将删除：<br><strong>${U.esc(describeRecord(type, rec))}</strong><br>删除后相关 KPI、利润、诊断与校验立即重算，操作不可撤销。`,
          confirmLabel: '删除记录',
          danger: true,
          onOk: () => {
            if (type === 'ads') { DB.ads = DB.ads.filter((r) => r.id !== id); if (state.editingAdId === id) state.editingAdId = null; }
            else if (type === 'sales') { DB.sales = DB.sales.filter((r) => r.id !== id); if (state.editingSaleId === id) state.editingSaleId = null; }
            else { DB.traffic = DB.traffic.filter((r) => r.id !== id); if (state.editingTrafficId === id) state.editingTrafficId = null; }
            saveDB();
            render();
            toast('记录已删除', 'success');
          }
        });
        break;
      }
      case 'ad-status-filter': {
        const k = el.dataset.status;
        state.adStatusFilter = k;
        state.adsTermPage = 1;
        document.querySelectorAll('[data-action="ad-status-filter"]').forEach((b) => b.classList.toggle('active', b.dataset.status === k));
        refreshTermResults();
        break;
      }
      case 'val-filter':
        state.valFilter = el.dataset.filter || 'all';
        render();
        break;
      case 'open-campaign':
        state.modal = { type: 'campaign', name: el.dataset.campaign || '' };
        renderModal();
        break;
      case 'goto-action': {
        const route = el.dataset.route || 'overview';
        const preset = el.dataset.preset || '';
        if (route === 'ads') {
          state.adStatusFilter = PRESETS.includes(preset) ? preset : 'all';
          state.adsTermPage = 1;
          state.termSearch = '';
        }
        go(route);
        break;
      }
      /* ---- products ---- */
      case 'product-add':
        state.productEditorOpen = true;
        state.editingProductId = null;
        if (state.route !== 'products') { go('products'); break; }
        render();
        scrollToEl('#product-editor');
        break;
      case 'product-edit': {
        const id = el.dataset.id;
        if (!NG.products.get(DB, id)) break;
        state.editingProductId = id;
        state.productEditorOpen = true;
        if (state.route !== 'products') { go('products'); break; }
        render();
        scrollToEl('#product-editor');
        break;
      }
      case 'product-cancel-edit':
        state.productEditorOpen = false;
        state.editingProductId = null;
        render();
        break;
      case 'use-product': {
        const id = el.dataset.id;
        if (!NG.products.get(DB, id)) break;
        switchProduct(id);
        break;
      }
      case 'product-delete': {
        const id = el.dataset.id;
        const p = NG.products.get(DB, id);
        if (!p) break;
        if (DB.products.length <= 1) { toast('至少保留 1 个产品，不能删除最后一个产品', 'error'); break; }
        const nAds = DB.ads.filter((r) => r.productId === id).length;
        const nSales = DB.sales.filter((r) => r.productId === id).length;
        const nTraffic = DB.traffic.filter((r) => r.productId === id).length;
        const nShip = (DB.shipments || []).filter((s) => s.productId === id).length;
        confirmAction({
          title: `删除产品「${p.name}」？`,
          sub: `${p.sku}${p.asin ? ' · ' + p.asin : ''}`,
          body: `将同时删除该产品的 <strong>广告 ${nAds} 条、销售 ${nSales} 条、流量 ${nTraffic} 条、补货批次 ${nShip} 个</strong>，以及它的成本参数与手动库存。<br>其他产品的数据不受影响，操作不可撤销。`,
          confirmLabel: '删除产品及数据',
          danger: true,
          onOk: () => {
            DB.products = DB.products.filter((x) => x.id !== id);
            DB.ads = DB.ads.filter((r) => r.productId !== id);
            DB.sales = DB.sales.filter((r) => r.productId !== id);
            DB.traffic = DB.traffic.filter((r) => r.productId !== id);
            DB.shipments = (DB.shipments || []).filter((s) => s.productId !== id);
            if (state.productId === id) state.productId = DB.products[0].id;
            if (state.editingProductId === id) { state.editingProductId = null; state.productEditorOpen = false; }
            state.entryDefaults = null;
            NG.products.syncMirrors(DB);
            saveDB();
            resetPages();
            render();
            toast(`已删除产品「${p.name}」及其 ${nAds + nSales + nTraffic} 条记录`, 'success');
          }
        });
        break;
      }
      case 'goto-inventory': {
        const id = el.dataset.id;
        if (id && NG.products.get(DB, id)) state.productId = id;
        go('inventory');
        break;
      }
      /* ---- stock & shipments ---- */
      case 'open-stock-modal':
        state.modal = { type: 'stock', productId: el.dataset.id || currentProductId() };
        renderModal();
        break;
      case 'open-shipment-modal': {
        const ds = el.dataset;
        const qty = ds.qty != null && ds.qty !== '' ? ds.qty : '';
        state.modal = { type: 'shipment', productId: ds.id || currentProductId(), prefill: { qty, status: ds.status || 'shipped', note: ds.note || '' } };
        renderModal();
        break;
      }
      case 'shipment-status': {
        const s = (DB.shipments || []).find((x) => x.id === el.dataset.id);
        if (!s || s.status !== 'plan') break;
        s.status = 'shipped';
        if (!s.shipDate) s.shipDate = U.todayISO();
        saveDB();
        render();
        toast('已标记为在途，该批次数量已计入可售天数', 'success');
        break;
      }
      case 'shipment-arrive': {
        const s = (DB.shipments || []).find((x) => x.id === el.dataset.id);
        if (!s || s.status !== 'shipped') break;
        const p = NG.products.get(DB, s.productId);
        confirmAction({
          title: '确认该批次已到仓？',
          body: `产品：<strong>${U.esc(p ? p.name : s.productId)}</strong> · 数量 <strong>${U.num(s.qty)} 件</strong>（预计 ${U.esc(s.etaDate)} 到仓）。<br>确认后批次状态改为「已到仓」，并把 <strong>${U.num(s.qty)} 件直接加到在库</strong>（记为今日手动盘点），补货计划随即重算。`,
          confirmLabel: '确认到仓并加库存',
          onOk: () => {
            s.status = 'arrived';
            s.arrivedDate = U.todayISO();
            arriveShipmentInto(s.productId, s.qty);
            saveDB();
            render();
            toast(`已到仓：在库 +${U.num(s.qty)} 件`, 'success');
          }
        });
        break;
      }
      case 'shipment-delete': {
        const s = (DB.shipments || []).find((x) => x.id === el.dataset.id);
        if (!s) break;
        const p = NG.products.get(DB, s.productId);
        confirmAction({
          title: '删除这个补货批次？',
          body: `产品：<strong>${U.esc(p ? p.name : s.productId)}</strong> · ${U.num(s.qty)} 件 · 预计到仓 ${U.esc(s.etaDate)}${s.status === 'arrived' ? '（已到仓，删除不会回退已加的在库数量）' : ''}。<br>删除后补货计划与可售天数立即重算。`,
          confirmLabel: '删除批次',
          danger: true,
          onOk: () => {
            DB.shipments = (DB.shipments || []).filter((x) => x.id !== s.id);
            saveDB();
            render();
            toast('补货批次已删除', 'success');
          }
        });
        break;
      }
      /* ---- import / export ---- */
      case 'open-import': {
        openImport(el.dataset.type || '', el.dataset.product || '');
        break;
      }
      case 'import-type': {
        const type = el.dataset.type;
        if (!type || !C.CSV_DEFS[type] || type === state.importState.type) break;
        const prev = state.importState;
        const next = freshImportState(type, prev.productId || currentProductId());
        if (prev.reportDate && (prev.type === 'ads' || prev.type === 'business') && (type === 'ads' || type === 'business')) next.reportDate = prev.reportDate;
        state.importState = next;
        renderModal();
        break;
      }
      case 'confirm-import': applyImport(); break;
      case 'download-template': {
        const type = el.dataset.type;
        if (!C.CSV_DEFS[type]) break;
        downloadFile(`nozzle-${type}-template.csv`, C.templateCSV(type, scopeDB()), 'text/csv;charset=utf-8');
        toast(`已下载${TEMPLATE_LABELS[type] || ''} CSV 模板（含表头与 1 行示例），按模板填写后可导入`, 'success');
        break;
      }
      case 'export-csv': {
        const type = el.dataset.type;
        if (!C.CSV_DEFS[type]) break;
        const csvText = C.exportCSV(type, DB);
        if (!csvText) break;
        downloadFile(`nozzle-${type}-${U.todayISO()}.csv`, csvText, 'text/csv;charset=utf-8');
        const n = type === 'business'
          ? `${DB.sales.length} 条销售 + ${DB.traffic.length} 条流量`
          : type === 'products'
            ? `全部 ${DB.products.length} 个产品（含成本与包装尺寸）`
            : `全部 ${DB[type] ? DB[type].length : 0} 条记录`;
        toast(`已导出${TEMPLATE_LABELS[type] || ''} CSV（${n}）`, 'success');
        break;
      }
      /* ---- finance ---- */
      case 'finance-export': {
        const per = financePeriodResolved();
        const meta = financeMetaObj();
        const rep = NG.finance.report(DB, per.from, per.to, meta.cnyRate);
        if (per.key !== meta.period) saveFinanceMeta({ period: per.key, from: per.from || '', to: per.to || '' });
        const label = per.key === 'custom' ? `custom-${per.from}_${per.to}` : per.key === 'all' ? 'all' : per.key;
        downloadFile(`利润表-税务报送版-${label}-${U.todayISO()}.csv`, NG.finance.csv(rep, meta), 'text/csv;charset=utf-8');
        toast(`已导出「利润表（税务报送版）」CSV：${per.from || '—'} ~ ${per.to || '—'}（含 USD / CNY 两列与按产品、月度明细），可直接发给财务`, 'success');
        break;
      }
      case 'finance-print': {
        const per = financePeriodResolved();
        const meta = financeMetaObj();
        if (per.key !== meta.period) saveFinanceMeta({ period: per.key, from: per.from || '', to: per.to || '' });
        toast('已调起打印：目标打印机选「另存为 PDF」即可生成报送文件', 'info');
        setTimeout(() => { try { window.print(); } catch (err) { toast('当前环境不支持打印，请改用「导出报账 CSV」', 'error'); } }, 60);
        break;
      }
      case 'export-json': {
        const payload = { app: 'Nozzle Growth OS', version: 2, exportedAt: new Date().toISOString(), db: DB };
        downloadFile(`growth-os-backup-${U.todayISO()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
        toast('已导出 JSON 备份（含产品库、成本、库存与补货批次），请妥善保存', 'success');
        break;
      }
      case 'import-json': {
        const input = document.getElementById('json-file');
        if (input) input.click();
        break;
      }
      case 'load-demo': {
        if (DB.meta.isDemo && DB.ads.length) {
          resetViewState();
          render();
          toast('当前已是演示数据', 'info');
          break;
        }
        confirmAction({
          title: '加载演示数据？',
          body: `将用 28 天演示数据（2 个产品：喷嘴 + 硅胶套的广告 / 销售 / 流量 / 补货批次）<strong>覆盖当前全部数据</strong>（现有产品 ${DB.products.length} 个、广告 ${DB.ads.length} / 销售 ${DB.sales.length} / 流量 ${DB.traffic.length} 条记录、任务勾选、阈值参数）。<br>此操作不可撤销，建议先导出 JSON 备份。`,
          confirmLabel: '覆盖并加载演示数据',
          danger: true,
          onOk: () => {
            DB = NG.buildSeedDB();
            state.productId = null;
            saveDB();
            resetViewState();
            state.entryDefaults = null;
            render();
            toast('已加载 28 天演示数据（2 个产品）', 'success');
          }
        });
        break;
      }
      case 'clear-data': {
        confirmAction({
          title: '清空全部业务数据？',
          body: `将删除当前 <strong>广告 ${DB.ads.length} 条、销售 ${DB.sales.length} 条、流量 ${DB.traffic.length} 条、补货批次 ${(DB.shipments || []).length} 个</strong>、手动盘点 / 库存表导入的在库数量与全部任务勾选；<strong>保留产品库（${DB.products.length} 个产品及成本、包装尺寸与重量）与诊断 / 补货阈值</strong>，然后从空白开始录入真实数据。<br>此操作不可撤销，建议先导出 JSON 备份。`,
          confirmLabel: '清空业务数据',
          danger: true,
          onOk: () => {
            const fresh = NG.buildEmptyDB();
            if (DB.products && DB.products.length) {
              fresh.products = DB.products.map((p) => Object.assign({}, p, { economics: Object.assign({}, p.economics), stockManual: null }));
            }
            fresh.rules = Object.assign({}, DB.rules);
            fresh.metaExtra = Object.assign({}, DB.metaExtra);
            NG.products.syncMirrors(fresh);
            DB = fresh;
            saveDB();
            resetViewState();
            state.entryDefaults = null;
            render();
            toast('已清空业务数据，产品库与阈值已保留，可以开始录入真实数据', 'success');
          }
        });
        break;
      }
      case 'scroll-to': {
        const target = document.getElementById(el.dataset.target || '');
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      }
      default: break;
    }
  }

  /* ---------------- change events ---------------- */
  function onChange(e) {
    const t = isEl(e.target) ? e.target : null;
    if (!t) return;
    const kind = t.dataset.change;
    if (!kind) return;
    switch (kind) {
      case 'product-switch': {
        switchProduct(t.value);
        break;
      }
      case 'range': {
        state.rangeKey = t.value;
        if (state.rangeKey === 'custom') {
          const base = (state.route === 'products' || state.route === 'inventory') ? DB : scopeDB();
          const b = A.getDataBounds(base);
          const max = b.max || U.todayISO();
          if (!state.customFrom) state.customFrom = U.addDays(max, -13);
          if (!state.customTo) state.customTo = max;
          if (state.customFrom > state.customTo) { const tmp = state.customFrom; state.customFrom = state.customTo; state.customTo = tmp; }
        }
        resetPages();
        render();
        break;
      }
      case 'custom-from':
        if (t.value) { state.customFrom = t.value; state.rangeKey = 'custom'; resetPages(); render(); }
        break;
      case 'custom-to':
        if (t.value) { state.customTo = t.value; state.rangeKey = 'custom'; resetPages(); render(); }
        break;
      case 'ad-targeting-type': {
        const form = t.closest('form');
        const mt = form ? form.querySelector('[name="matchType"]') : null;
        if (mt) {
          if (t.value === 'auto') mt.value = 'auto';
          else if (t.value === 'asin') mt.value = 'asin';
          else if (mt.value === 'auto' || mt.value === 'asin') mt.value = 'exact';
        }
        break;
      }
      case 'import-file': {
        const f = t.files && t.files[0];
        if (f) handleImportFile(f);
        t.value = '';
        break;
      }
      case 'json-file': {
        const f = t.files && t.files[0];
        if (f) handleJsonFile(f);
        t.value = '';
        break;
      }
      case 'import-product': {
        state.importState.productId = t.value;
        if (state.importState.text) reparseImport();
        renderModal();
        break;
      }
      case 'import-date': {
        state.importState.reportDate = t.value;
        if (state.importState.text) reparseImport();
        renderModal();
        break;
      }
      case 'finance-period': {
        if (t.value === 'custom' && state.financePeriod !== 'custom') {
          const b = A.getDataBounds(DB);
          state.financeFrom = b.min || '';
          state.financeTo = b.max || '';
        }
        state.financePeriod = t.value;
        commitFinancePeriod();
        render();
        break;
      }
      case 'finance-from': {
        if (!t.value) break;
        state.financeFrom = t.value;
        state.financePeriod = 'custom';
        commitFinancePeriod();
        render();
        break;
      }
      case 'finance-to': {
        if (!t.value) break;
        state.financeTo = t.value;
        state.financePeriod = 'custom';
        commitFinancePeriod();
        render();
        break;
      }
      case 'toggle-task': {
        const key = t.dataset.task;
        if (!key) break;
        DB.tasks = DB.tasks || {};
        if (t.checked) DB.tasks[key] = true; else delete DB.tasks[key];
        saveDB();
        const label = t.closest('.task-item');
        if (label) label.classList.toggle('checked', t.checked);
        const details = t.closest('details.stage-card');
        if (details) {
          const stageId = String(details.id || '').replace(/^stage-/, '');
          const stage = NG.content.STAGES.find((s) => s.id === stageId);
          if (stage) {
            const done = stage.tasks.filter((_, j) => DB.tasks[`${stage.id}-${j}`]).length;
            const total = stage.tasks.length;
            const prog = details.querySelector('.stage-progress');
            if (prog) prog.innerHTML = `${done}/${total}<span class="bar"><span style="width:${total ? Math.round(done / total * 100) : 0}%"></span></span>`;
          }
        }
        break;
      }
      default: break;
    }
  }

  /* ---------------- input events ---------------- */
  function onInput(e) {
    const t = isEl(e.target) ? e.target : null;
    if (!t) return;
    const kind = t.dataset.input;
    if (!kind) return;
    switch (kind) {
      case 'entry-search': {
        state.entrySearch = t.value;
        resetPages();
        refreshEntryTable();
        break;
      }
      case 'term-search': {
        state.termSearch = t.value;
        state.adsTermPage = 1;
        refreshTermResults();
        break;
      }
      case 'product-preview': {
        updateProductPreview();
        break;
      }
      case 'ad-preview':
      case 'sales-preview':
      case 'traffic-preview':
      case 'econ-preview': {
        refreshPreviews();
        break;
      }
      default: break;
    }
  }

  /* ---------------- submit / reset ---------------- */
  // Named form controls shadow built-in props (the hidden <input name="id"> masks form.id),
  // so always read the form identifier via getAttribute.
  function onSubmit(e) {
    const form = e.target;
    const fid = form && form.getAttribute ? form.getAttribute('id') : '';
    if (!fid) return;
    switch (fid) {
      case 'ad-form': e.preventDefault(); submitAd(form); break;
      case 'sales-form': e.preventDefault(); submitSales(form); break;
      case 'traffic-form': e.preventDefault(); submitTraffic(form); break;
      case 'product-editor-form': e.preventDefault(); submitProductEditor(form); break;
      case 'stock-form': e.preventDefault(); submitStock(form); break;
      case 'shipment-form': e.preventDefault(); submitShipment(form); break;
      case 'rules-form': e.preventDefault(); submitRules(form); break;
      case 'finance-meta-form': e.preventDefault(); submitFinanceMeta(form); break;
      default: break;
    }
  }
  function onReset(e) {
    const form = e.target;
    const fid = form && form.getAttribute ? form.getAttribute('id') : '';
    if (!fid) return;
    setTimeout(() => {
      const box = form.querySelector('#form-errors');
      if (box) { box.hidden = true; box.innerHTML = ''; }
      if (fid === 'product-editor-form') updateProductPreview();
      else refreshPreviews();
    }, 0);
  }

  /* ---------------- drag & drop for import ---------------- */
  function findDropzone(e) {
    return isEl(e.target) && e.target.closest ? e.target.closest('.dropzone') : null;
  }
  function onDragOver(e) {
    const dz = findDropzone(e);
    if (!dz) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    dz.classList.add('dragover');
  }
  function onDragLeave(e) {
    const dz = findDropzone(e);
    if (dz) dz.classList.remove('dragover');
  }
  function onDrop(e) {
    const dz = findDropzone(e);
    if (!dz) return;
    e.preventDefault();
    dz.classList.remove('dragover');
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) handleImportFile(f);
  }

  /* ---------------- keyboard ---------------- */
  function onKeyDown(e) {
    if (e.key !== 'Escape') return;
    if (state.modal) { closeModal(); return; }
    if (document.body.classList.contains('nav-open')) document.body.classList.remove('nav-open');
  }

  /* ---------------- bind ---------------- */
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('reset', onReset);
  document.addEventListener('dragover', onDragOver);
  document.addEventListener('dragleave', onDragLeave);
  document.addEventListener('drop', onDrop);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerleave', hideChartTips);
  window.addEventListener('scroll', hideChartTips, true);
  window.addEventListener('hashchange', onRouteChange);

  state.route = parseHash();
  render();
})();
