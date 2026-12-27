/* Core domain logic: utilities, analytics, product library, inventory, validation and CSV handling. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});

  /* ======================================================================
     Utilities
     ====================================================================== */
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  }
  function safeDiv(a, b) {
    return b ? a / b : null;
  }
  function round(n, d = 2) {
    const p = Math.pow(10, d);
    return Math.round((Number(n) + Number.EPSILON) * p) / p;
  }
  function toNum(v, fallback = 0) {
    const n = typeof v === 'number' ? v : parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function money(v, digits = 2) {
    if (v == null || !Number.isFinite(v)) return '—';
    const sign = v < 0 ? '-' : '';
    return sign + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function moneyKpi(v) {
    if (v == null || !Number.isFinite(v)) return '—';
    return money(v, Math.abs(v) >= 1000 ? 0 : 2);
  }
  function num(v, digits = 0) {
    if (v == null || !Number.isFinite(v)) return '—';
    return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function pct(v, digits = 1) {
    if (v == null || !Number.isFinite(v)) return '—';
    return v.toFixed(digits) + '%';
  }
  function pp(v, digits = 1) {
    if (v == null || !Number.isFinite(v)) return '—';
    return (v > 0 ? '+' : '') + v.toFixed(digits) + 'pp';
  }
  function compactAxis(v) {
    const abs = Math.abs(v);
    if (abs >= 1000000) return (v / 1000000).toFixed(abs % 1000000 === 0 ? 0 : 1) + 'M';
    if (abs >= 10000) return (v / 1000).toFixed(0) + 'k';
    if (abs >= 1000) return (v / 1000).toFixed(abs % 1000 === 0 ? 0 : 1) + 'k';
    if (Number.isInteger(v)) return String(v);
    return v.toFixed(1);
  }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function isoToUTC(iso) { return new Date(iso + 'T00:00:00Z'); }
  function addDays(iso, n) {
    const d = isoToUTC(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function diffDays(from, to) {
    return Math.round((isoToUTC(to) - isoToUTC(from)) / 86400000);
  }
  function eachDate(from, to) {
    const out = [];
    if (!from || !to || from > to) return out;
    let cur = from, guard = 0;
    while (cur <= to && guard < 2000) {
      out.push(cur);
      cur = addDays(cur, 1);
      guard++;
    }
    return out;
  }
  function isISODate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = isoToUTC(s);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }
  function normalizeDate(input) {
    if (input == null) return null;
    let s = String(input).trim();
    if (!s) return null;
    s = s.replace(/年|月/g, '-').replace(/日/g, '').replace(/\./g, '-').replace(/\//g, '-');
    let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
      const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      return isISODate(iso) ? iso : null;
    }
    // Accept US style M/D/YYYY from Amazon flat files
    const orig = String(input).trim();
    if ((m = orig.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/))) {
      let a = +m[1], b = +m[2];
      if (a > 12 && b <= 12) { const t = a; a = b; b = t; }
      const iso = `${m[3]}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`;
      return isISODate(iso) ? iso : null;
    }
    return null;
  }
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fmtShort(iso) { return iso ? iso.slice(5).replace('-', '/') : ''; }
  function fmtLong(iso) { return iso || '—'; }
  function fmtDateCN(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${+m}月${+d}日`;
  }
  function parseNumber(v) {
    if (typeof v === 'number') return v;
    if (v == null) return NaN;
    let s = String(v).trim();
    if (!s) return NaN;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/US\$/gi, '').replace(/[$,¥￥€£\s%\u00a0]/g, '');
    s = s.replace(/^(?:USD|CNY|RMB|EUR|GBP|CAD|AUD|JPY|MXN)/i, '').replace(/(?:USD|CNY|RMB|EUR|GBP|CAD|AUD|JPY|MXN)$/i, '');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    const n = Number(s);
    return neg ? -n : n;
  }
  function median(arr) {
    const a = arr.filter((x) => Number.isFinite(x)).slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }

  const AUTO_MATCH_VALUES = [
    'auto', '自动', '自动投放', '自动广告',
    'close-match', 'loose-match', 'substitutes', 'complements',
    '紧密匹配', '宽泛匹配', '替代商品', '补充商品', '紧密', '宽泛', '替代', '补充'
  ];

  function normalizeTargetingType(v, matchType) {
    const s = String(v == null ? '' : v).trim().toLowerCase();
    if (['auto', '自动', '自动投放', '自动广告'].includes(s)) return 'auto';
    if (['asin', '商品', '商品投放', '商品asin', 'product', 'productasin', 'producttargeting', 'asin定投', 'asin投放', '商品定向', '商品投放表达式'].includes(s)) return 'asin';
    if (['keyword', '关键词', '手动', '手动关键词', '关键词投放', 'keywordtargeting', '投放关键词'].includes(s)) return 'keyword';
    const m = String(matchType == null ? '' : matchType).trim().toLowerCase();
    if (AUTO_MATCH_VALUES.includes(m)) return 'auto';
    if (['asin', '商品', '商品投放', '商品定向'].includes(m)) return 'asin';
    return 'keyword';
  }
  function normalizeMatchType(v, targetingType) {
    const s = String(v == null ? '' : v).trim().toLowerCase();
    if (AUTO_MATCH_VALUES.includes(s)) return 'auto';
    if (['exact', '精准', '精确', '精准匹配', '精确匹配'].includes(s)) return 'exact';
    if (['phrase', '词组', '短语', '词组匹配', '短语匹配'].includes(s)) return 'phrase';
    if (['broad', '广泛', '广泛匹配'].includes(s)) return 'broad';
    if (['asin', '商品', '商品投放', '商品定向'].includes(s)) return 'asin';
    const t = normalizeTargetingType(targetingType, s);
    if (t === 'auto') return 'auto';
    if (t === 'asin') return 'asin';
    return 'exact';
  }
  function targetingLabel(t) {
    return { auto: '自动', keyword: '关键词', asin: '商品 ASIN' }[t] || t || '—';
  }
  function matchLabel(m) {
    return { auto: '自动', exact: '精准', phrase: '词组', broad: '广泛', asin: 'ASIN' }[m] || m || '—';
  }
  const TYPE_LABELS = {
    autoClose: '紧密匹配',
    autoLoose: '宽泛匹配',
    autoSubstitutes: '替代商品',
    autoComplements: '补充商品',
    closeMatch: '紧密匹配',
    looseMatch: '宽泛匹配',
    substitutes: '替代商品',
    complements: '补充商品',
    'close-match': '紧密匹配',
    'loose-match': '宽泛匹配',
    'substitutes': '替代商品',
    'complements': '补充商品'
  };
  function targetDisplay(target) {
    return TYPE_LABELS[String(target || '').toLowerCase()] ? `${target}（${TYPE_LABELS[String(target).toLowerCase()]}）` : target;
  }

  /* ======================================================================
     Economics & range helpers
     ====================================================================== */
  function economics(db) {
    const e = db.economics || {};
    const price = toNum(e.price);
    const referralPct = toNum(e.referralPct);
    const fbaFee = toNum(e.fbaFee);
    const otherCost = toNum(e.otherCost);
    const couponPct = toNum(e.couponPct);
    const purchaseCost = e.purchaseCost != null ? toNum(e.purchaseCost) : toNum(e.landedCost);
    const packagingCost = toNum(e.packagingCost);
    const firstLegCost = toNum(e.firstLegCost);
    const landedCost = e.purchaseCost != null ? (purchaseCost + packagingCost + firstLegCost) : toNum(e.landedCost);
    const lengthCm = toNum(e.lengthCm);
    const widthCm = toNum(e.widthCm);
    const heightCm = toNum(e.heightCm);
    const weightG = toNum(e.weightG);
    const volumeCm3 = lengthCm * widthCm * heightCm;
    const volumetricWeightG = volumeCm3 > 0 ? volumeCm3 / 5 : 0; // 材积重（cm³ ÷ 5000 → kg，即 cm³ ÷ 5 → g）
    const referralPerUnit = price * referralPct / 100;
    const contributionPerUnit = price - referralPerUnit - fbaFee - landedCost - otherCost;
    const breakEvenAcos = price > 0 ? contributionPerUnit / price * 100 : null;
    const couponPerUnit = price * couponPct / 100;
    const effectiveContribution = contributionPerUnit - couponPerUnit;
    const effectiveBreakEvenAcos = price > 0 ? effectiveContribution / price * 100 : null;
    return {
      price, referralPct, fbaFee, purchaseCost, packagingCost, firstLegCost, landedCost, otherCost, couponPct,
      lengthCm, widthCm, heightCm, weightG, volumeCm3, volumetricWeightG,
      referralPerUnit, contributionPerUnit, breakEvenAcos,
      couponPerUnit, effectiveContribution, effectiveBreakEvenAcos
    };
  }

  function getDataBounds(db) {
    const set = new Set();
    (db.ads || []).forEach((r) => { if (isISODate(r.date)) set.add(r.date); });
    (db.sales || []).forEach((r) => { if (isISODate(r.date)) set.add(r.date); });
    (db.traffic || []).forEach((r) => { if (isISODate(r.date)) set.add(r.date); });
    const dates = Array.from(set).sort();
    return { dates, min: dates[0] || null, max: dates[dates.length - 1] || null, count: dates.length };
  }
  function hasAnyData(db) {
    return (db.ads && db.ads.length > 0) || (db.sales && db.sales.length > 0) || (db.traffic && db.traffic.length > 0);
  }

  function getRange(db, rangeKey, customFrom, customTo) {
    const b = getDataBounds(db);
    if (!b.max) return { empty: true, key: rangeKey, from: null, to: null, days: 0, prev: null };
    let from, to, prev = null;
    if (rangeKey === 'custom') {
      let f = normalizeDate(customFrom) || addDays(b.max, -13);
      let t = normalizeDate(customTo) || b.max;
      if (f > t) { const tmp = f; f = t; t = tmp; }
      from = f; to = t;
    } else if (rangeKey === 'all') {
      from = b.min; to = b.max;
    } else {
      const n = rangeKey === '7d' ? 7 : rangeKey === '28d' ? 28 : 14;
      to = b.max; from = addDays(b.max, -(n - 1));
    }
    const days = diffDays(from, to) + 1;
    {
      const pTo = addDays(from, -1);
      const pFrom = addDays(pTo, -(days - 1));
      prev = { from: pFrom, to: pTo };
    }
    let label;
    if (from === to) label = from;
    else label = `${fmtShort(from)} – ${fmtShort(to)}`;
    const prevLabel = prev ? (prev.from === prev.to ? fmtShort(prev.from) : `${fmtShort(prev.from)} – ${fmtShort(prev.to)}`) : '';
    return { empty: false, key: rangeKey, from, to, days, prev, label, fullLabel: from === to ? from : `${from} ~ ${to}`, prevLabel };
  }

  function filterByDate(rows, from, to) {
    if (!from || !to) return [];
    return (rows || []).filter((r) => r.date >= from && r.date <= to);
  }

  /* ======================================================================
     Product library (multi-product) helpers
     ====================================================================== */
  function listProducts(db) {
    return db && Array.isArray(db.products) ? db.products : [];
  }
  function getProduct(db, id) {
    return listProducts(db).find((p) => p.id === id) || null;
  }
  function resolveProductId(db, id) {
    const list = listProducts(db);
    if (!list.length) return null;
    if (id && list.some((p) => p.id === id)) return id;
    return list[0].id;
  }

  /* A "db-like" view scoped to one product: meta/economics mirror the product and all records are filtered. */
  function viewDB(db, productId) {
    const pid = resolveProductId(db, productId);
    const p = pid ? getProduct(db, pid) : null;
    if (!p) return db;
    const own = (arr) => (arr || []).filter((r) => r.productId === pid);
    const meta = Object.assign({}, db.meta, {
      productName: p.name,
      shortName: p.shortName || p.name,
      asin: p.asin || '',
      sku: p.sku || '',
      launchDate: p.launchDate || (db.meta && db.meta.launchDate)
    });
    return Object.assign({}, db, {
      meta,
      economics: p.economics,
      product: p,
      productId: pid,
      ads: own(db.ads),
      sales: own(db.sales),
      traffic: own(db.traffic),
      shipments: (db.shipments || []).filter((s) => s.productId === pid)
    });
  }

  /* Keep legacy top-level meta/economics in sync with the first product. */
  function syncMirrors(db) {
    const list = listProducts(db);
    if (!list.length) return db;
    const p = list[0];
    db.meta = Object.assign({}, db.meta, {
      version: 2,
      productName: p.name,
      shortName: p.shortName || p.name,
      asin: p.asin || '',
      sku: p.sku || '',
      launchDate: p.launchDate || (db.meta && db.meta.launchDate),
      currency: 'USD',
      attribution: '7d'
    });
    db.economics = Object.assign({}, p.economics);
    return db;
  }

  /* Latest known on-hand stock for a product: newest of manual stock count vs. latest sales row carrying stock. */
  function stockPosition(db, productId) {
    const p = getProduct(db, productId);
    const byDate = {};
    (db.sales || []).forEach((r) => {
      if (r.productId !== productId) return;
      if (r.stock == null || r.stock === '' || !Number.isFinite(Number(r.stock))) return;
      if (!isISODate(r.date)) return;
      byDate[r.date] = (byDate[r.date] || 0) + toNum(r.stock);
    });
    const dates = Object.keys(byDate).sort();
    let latest = null;
    if (dates.length) {
      const d = dates[dates.length - 1];
      latest = { qty: Math.max(0, byDate[d]), date: d, source: 'sales' };
    }
    const m = p && p.stockManual;
    if (m && isISODate(m.date) && m.qty != null && Number.isFinite(Number(m.qty))) {
      if (!latest || m.date >= latest.date) latest = { qty: Math.max(0, toNum(m.qty)), date: m.date, source: m.source === 'stock' ? 'stock' : 'manual' };
    }
    return latest;
  }
  function stockSourceLabel(s) {
    return s === 'stock' ? '库存表导入' : s === 'manual' ? '手动盘点' : s === 'sales' ? '销售表' : '—';
  }

  /* Net profit generated by ads alone: attributed units × coupon-adjusted unit contribution − ad spend. */
  function adProfit(agg, econ) {
    if (!agg || !agg.hasAds || (agg.adSpend <= 0 && agg.adSales <= 0)) {
      return { has: false, profit: null, roi: null, units: 0 };
    }
    const units = agg.adUnits > 0 ? agg.adUnits : (econ.price > 0 ? agg.adSales / econ.price : 0);
    const profit = units * econ.effectiveContribution - agg.adSpend;
    const roi = agg.adSpend > 0 ? profit / agg.adSpend * 100 : null;
    return { has: true, profit, roi, units };
  }

  function productSummary(db, product, from, to, rules) {
    const v = viewDB(db, product.id);
    const econ = economics(v);
    const hasRange = !!(from && to);
    const agg = hasRange ? aggregate(v, from, to) : null;
    const ap = agg ? adProfit(agg, econ) : { has: false, profit: null, roi: null, units: 0 };
    let verdict = 'none';
    if (ap.has) verdict = ap.profit >= 0 ? 'profit' : 'loss';
    return {
      product, view: v, econ, agg,
      hasAdProfit: ap.has, adProfit: ap.profit, adRoi: ap.roi,
      verdict,
      grossSales: agg ? agg.grossSales : 0,
      adSpend: agg ? agg.adSpend : 0,
      adSales: agg ? agg.adSales : 0,
      contributionProfit: agg && agg.contributionProfit != null ? agg.contributionProfit : null,
      stock: stockPosition(db, product.id)
    };
  }

  /* ======================================================================
     Inventory & replenishment
     ====================================================================== */
  const INV_STATUS = {
    critical: { label: '紧急补货', cls: 'pill-red', order: 0 },
    warning: { label: '低于预警线', cls: 'pill-amber', order: 1 },
    watch: { label: '低于目标', cls: 'pill-teal', order: 2 },
    ok: { label: '库存充足', cls: 'pill-green', order: 3 },
    idle: { label: '无销量', cls: 'pill-gray', order: 4 },
    nodata: { label: '未录入库存', cls: 'pill-gray', order: 5 }
  };

  function inventoryPlan(db, product, rules) {
    rules = rules || db.rules || {};
    const pid = product.id;
    const v = viewDB(db, pid);
    const econ = economics(v);
    const b = getDataBounds(v);
    const refDate = b.max || todayISO();
    const rows = (db.sales || []).filter((r) => r.productId === pid && isISODate(r.date));
    function unitsIn(days) {
      const from = addDays(refDate, -(days - 1));
      return rows.filter((r) => r.date >= from && r.date <= refDate).reduce((s, r) => s + toNum(r.units), 0);
    }
    const units7 = unitsIn(7), units14 = unitsIn(14), units30 = unitsIn(30);
    const avg7 = units7 / 7, avg14 = units14 / 14, avg30 = units30 / 30;
    let velocity = avg7, velocityBasis = '近 7 天日均';
    if (avg7 <= 0 && avg14 > 0) { velocity = avg14; velocityBasis = '近 14 天日均'; }
    else if (avg7 <= 0 && avg14 <= 0 && avg30 > 0) { velocity = avg30; velocityBasis = '近 30 天日均'; }

    const pos = stockPosition(db, pid);
    const hasStock = !!pos;
    const onHand = pos ? pos.qty : 0;
    const shipments = (db.shipments || []).filter((s) => s.productId === pid);
    let inTransit = 0, planned = 0;
    const shipped = [];
    shipments.forEach((s) => {
      const q = toNum(s.qty);
      if (s.status === 'arrived') return;
      if (s.status === 'plan') { planned += q; return; }
      inTransit += q;
      shipped.push(s);
    });
    const etaDates = shipped.map((s) => normalizeDate(s.etaDate)).filter(Boolean).sort();
    const earliestEta = etaDates[0] || null;
    const etaDays = earliestEta ? diffDays(refDate, earliestEta) : null;

    const warnDays = toNum(rules.stockWarnDays, 22);
    const criticalDays = toNum(rules.stockCriticalDays, 12);
    const targetDays = Math.max(toNum(rules.stockTargetDays, 30), warnDays);
    const leadDays = toNum(rules.restockLeadDays, 14);
    const safetyDays = toNum(rules.restockSafetyDays, 7);

    const hasVelocity = velocity > 0;
    const daysCover = hasStock && hasVelocity ? onHand / velocity : null;
    const daysCoverTotal = hasStock && hasVelocity ? (onHand + inTransit) / velocity : null;
    const stockoutDate = daysCoverTotal != null ? addDays(refDate, Math.max(0, Math.floor(daysCoverTotal))) : null;
    const arriveLate = !!(hasStock && hasVelocity && earliestEta && daysCover != null && etaDays != null && daysCover < etaDays);
    const coverForStatus = arriveLate ? daysCover : daysCoverTotal;
    const gapDays = arriveLate ? Math.max(0, Math.ceil(etaDays - (daysCover || 0))) : 0;

    let status = 'ok';
    if (!hasStock) status = 'nodata';
    else if (!hasVelocity) status = 'idle';
    else if (coverForStatus != null) {
      if (coverForStatus <= criticalDays) status = 'critical';
      else if (coverForStatus <= warnDays) status = 'warning';
      else if (coverForStatus <= targetDays) status = 'watch';
      else status = 'ok';
    }
    const statusMeta = INV_STATUS[status] || INV_STATUS.ok;

    const position = onHand + inTransit;
    const positionForCalc = arriveLate ? onHand : position;
    const reorderPoint = hasVelocity ? Math.ceil(velocity * (leadDays + safetyDays)) : 0;
    const targetStock = hasVelocity ? Math.ceil(velocity * targetDays) : 0;
    const targetPosition = hasVelocity ? Math.ceil(velocity * (leadDays + targetDays)) : 0;
    let suggested = 0;
    if (hasVelocity && hasStock && coverForStatus != null && coverForStatus < targetDays) {
      suggested = Math.max(0, Math.ceil(velocity * (leadDays + targetDays) - positionForCalc));
    }
    const orderByDate = suggested > 0 && stockoutDate ? addDays(stockoutDate, -leadDays) : null;
    const orderOverdue = !!(orderByDate && orderByDate <= refDate);

    const stockValue = onHand * econ.landedCost;
    const inTransitValue = inTransit * econ.landedCost;
    const suggestedAmount = suggested * econ.landedCost;
    const unitWeightKg = toNum(econ.weightG) / 1000;
    const unitVolCbm = toNum(econ.volumeCm3) / 1000000;
    const suggestedWeightKg = suggested * unitWeightKg;
    const suggestedVolumeCbm = suggested * unitVolCbm;

    return {
      productId: pid, product, econ, refDate,
      hasStock, stockDate: pos ? pos.date : null, stockSource: pos ? pos.source : null,
      onHand, inTransit, planned, position, stockValue, inTransitValue,
      units7, units14, units30, avg7, avg14, avg30, velocity, velocityBasis, hasVelocity,
      shipments: shipments.slice().sort((a, b) => String(a.etaDate).localeCompare(String(b.etaDate))),
      warnDays, criticalDays, targetDays, leadDays, safetyDays,
      daysCover, daysCoverTotal, coverForStatus, stockoutDate, earliestEta, etaDays,
      arriveLate, gapDays,
      reorderPoint, targetStock, targetPosition,
      suggested, suggestedAmount, suggestedWeightKg, suggestedVolumeCbm, orderByDate, orderOverdue,
      unitWeightKg, unitVolCbm,
      status, statusLabel: statusMeta.label, statusCls: statusMeta.cls, statusOrder: statusMeta.order
    };
  }

  /* ======================================================================
     Aggregation
     ====================================================================== */
  function dailySeries(db, from, to) {
    if (!from || !to || from > to) return [];
    const econ = economics(db);
    const adMap = {}, saleMap = {}, trafficMap = {};

    filterByDate(db.ads, from, to).forEach((r) => {
      const d = (adMap[r.date] = adMap[r.date] || { impressions: 0, clicks: 0, spend: 0, adOrders: 0, adUnits: 0, adSales: 0, hasAds: false });
      d.impressions += toNum(r.impressions); d.clicks += toNum(r.clicks); d.spend += toNum(r.spend);
      d.adOrders += toNum(r.orders); d.adUnits += toNum(r.units); d.adSales += toNum(r.sales); d.hasAds = true;
    });
    filterByDate(db.sales, from, to).forEach((r) => {
      const d = (saleMap[r.date] = saleMap[r.date] || { orders: 0, units: 0, grossSales: 0, promoDiscount: 0, refunds: 0, stock: 0, hasStock: false, hasSales: false });
      d.orders += toNum(r.orders); d.units += toNum(r.units); d.grossSales += toNum(r.grossSales);
      d.promoDiscount += toNum(r.promoDiscount); d.refunds += toNum(r.refunds);
      if (r.stock != null && r.stock !== '' && Number.isFinite(Number(r.stock))) { d.stock += toNum(r.stock); d.hasStock = true; }
      d.hasSales = true;
    });
    filterByDate(db.traffic, from, to).forEach((r) => {
      const d = (trafficMap[r.date] = trafficMap[r.date] || { sessions: 0, pageViews: 0, buyBoxWeighted: 0, buyBoxWeight: 0, hasTraffic: false });
      const s = toNum(r.sessions);
      d.sessions += s; d.pageViews += toNum(r.pageViews);
      if (r.buyBoxPct != null && r.buyBoxPct !== '' && Number.isFinite(Number(r.buyBoxPct))) {
        const w = s > 0 ? s : 1;
        d.buyBoxWeighted += toNum(r.buyBoxPct) * w; d.buyBoxWeight += w;
      }
      d.hasTraffic = true;
    });

    const dates = eachDate(from, to);
    const series = dates.map((date) => {
      const a = adMap[date] || { impressions: 0, clicks: 0, spend: 0, adOrders: 0, adUnits: 0, adSales: 0, hasAds: false };
      const s = saleMap[date] || null;
      const t = trafficMap[date] || null;
      const grossSales = s ? s.grossSales : 0;
      const netSales = s ? s.grossSales - s.promoDiscount - s.refunds : 0;
      const units = s ? s.units : 0;
      const orders = s ? s.orders : 0;
      const sessions = t ? t.sessions : 0;
      const buyBoxPct = t && t.buyBoxWeight > 0 ? t.buyBoxWeighted / t.buyBoxWeight : null;
      const referralFee = grossSales * econ.referralPct / 100;
      const fbaFee = units * econ.fbaFee;
      const landedCost = units * econ.landedCost;
      const otherCost = units * econ.otherCost;
      const profit = s ? netSales - referralFee - fbaFee - landedCost - otherCost - a.spend : null;
      const adSalesRaw = a.adSales;
      return {
        date,
        impressions: a.impressions, clicks: a.clicks, adSpend: a.spend, adOrders: a.adOrders, adUnits: a.adUnits, adSales: adSalesRaw,
        hasAds: a.hasAds,
        grossSales, promoDiscount: s ? s.promoDiscount : 0, refunds: s ? s.refunds : 0, netSales, orders, units,
        hasSales: !!s,
        sessions, pageViews: t ? t.pageViews : 0, buyBoxPct, hasTraffic: !!t,
        stock: s && s.hasStock ? s.stock : null,
        organicSales: Math.max(0, grossSales - adSalesRaw),
        referralFee, fbaFee, landedCost, otherCost, profit,
        acos: a.adSales > 0 ? a.spend / a.adSales * 100 : null,
        tacos: grossSales > 0 ? a.spend / grossSales * 100 : null,
        ctr: a.impressions > 0 ? a.clicks / a.impressions * 100 : null,
        cpc: a.clicks > 0 ? a.spend / a.clicks : null,
        adCvr: a.clicks > 0 ? a.adOrders / a.clicks * 100 : null,
        cvr: sessions > 0 ? units / sessions * 100 : null,
        aov: orders > 0 ? grossSales / orders : null,
        adShare: grossSales > 0 ? adSalesRaw / grossSales * 100 : null,
        organicShare: grossSales > 0 ? Math.max(0, grossSales - adSalesRaw) / grossSales * 100 : null,
        stockCover: null
      };
    });

    // Trailing 7-day average units → days of cover, using stock carried on each row.
    series.forEach((d, i) => {
      if (d.stock == null) return;
      const start = Math.max(0, i - 6);
      let sum = 0;
      for (let j = start; j <= i; j++) sum += series[j].units;
      const avg = sum / (i - start + 1);
      d.stockCover = avg > 0 ? d.stock / avg : null;
    });
    return series;
  }

  function aggregate(db, from, to) {
    const econ = economics(db);
    const series = dailySeries(db, from, to);
    const s = {
      series, days: series.length, hasAds: false, hasSales: false, hasTraffic: false,
      impressions: 0, clicks: 0, adSpend: 0, adOrders: 0, adUnits: 0, adSales: 0,
      grossSales: 0, netSales: 0, promoDiscount: 0, refunds: 0, units: 0, orders: 0, sessions: 0, pageViews: 0,
      buyBoxWeighted: 0, buyBoxWeightSessions: 0, stockLatest: null, lastStockDate: null,
      referralFee: 0, fbaFee: 0, landedCost: 0, otherCost: 0, profit: 0
    };
    series.forEach((d) => {
      s.hasAds = s.hasAds || d.hasAds; s.hasSales = s.hasSales || d.hasSales; s.hasTraffic = s.hasTraffic || d.hasTraffic;
      s.impressions += d.impressions; s.clicks += d.clicks; s.adSpend += d.adSpend; s.adOrders += d.adOrders; s.adUnits += d.adUnits; s.adSales += d.adSales;
      s.grossSales += d.grossSales; s.netSales += d.netSales; s.promoDiscount += d.promoDiscount; s.refunds += d.refunds; s.units += d.units; s.orders += d.orders;
      s.sessions += d.sessions; s.pageViews += d.pageViews;
      if (d.hasTraffic && d.buyBoxPct != null) {
        const w = d.sessions > 0 ? d.sessions : 1;
        s.buyBoxWeighted += d.buyBoxPct * w; s.buyBoxWeightSessions += w;
      }
      if (d.stock != null) { s.stockLatest = d.stock; s.lastStockDate = d.date; }
      s.referralFee += d.referralFee; s.fbaFee += d.fbaFee; s.landedCost += d.landedCost; s.otherCost += d.otherCost;
      if (d.profit != null) s.profit += d.profit;
    });
    s.avgBuyBox = s.buyBoxWeightSessions > 0 ? s.buyBoxWeighted / s.buyBoxWeightSessions : null;
    s.preAdContribution = s.hasSales ? s.netSales - s.referralFee - s.fbaFee - s.landedCost - s.otherCost : null;
    s.contributionProfit = s.hasSales ? s.profit : null;
    s.netMargin = s.hasSales && s.grossSales > 0 ? s.contributionProfit / s.grossSales * 100 : null;
    s.acos = s.adSales > 0 ? s.adSpend / s.adSales * 100 : null;
    s.roas = s.adSpend > 0 ? s.adSales / s.adSpend : null;
    s.tacos = s.grossSales > 0 ? s.adSpend / s.grossSales * 100 : null;
    s.ctr = s.impressions > 0 ? s.clicks / s.impressions * 100 : null;
    s.cpc = s.clicks > 0 ? s.adSpend / s.clicks : null;
    s.adCvr = s.clicks > 0 ? s.adOrders / s.clicks * 100 : null;
    s.cvr = s.sessions > 0 ? s.units / s.sessions * 100 : null;
    s.aov = s.orders > 0 ? s.grossSales / s.orders : null;
    s.adSalesShare = s.grossSales > 0 ? s.adSales / s.grossSales * 100 : null;
    s.organicShare = s.grossSales > 0 ? Math.max(0, s.grossSales - s.adSales) / s.grossSales * 100 : null;
    s.organicSales = Math.max(0, s.grossSales - s.adSales);
    s.promoRate = s.grossSales > 0 ? (s.promoDiscount + s.refunds) / s.grossSales * 100 : null;
    s.econ = econ;
    return s;
  }

  function recentMetrics(db, days = 7) {
    const b = getDataBounds(db);
    if (!b.max) return { empty: true, agg: null, from: null, to: null };
    const to = b.max;
    const from = addDays(to, -(days - 1));
    return { empty: false, from, to, agg: aggregate(db, from, to) };
  }

  function stockSnapshot(db, rules) {
    rules = rules || {};
    const b = getDataBounds(db);
    if (!b.max) return null;
    const pid = db.productId || (db.product && db.product.id) || resolveProductId(db, null);
    const pos = pid ? stockPosition(db, pid) : null;
    const saleRows = (db.sales || []).filter((r) => isISODate(r.date) && (!pid || r.productId === pid));
    const winFrom = addDays(b.max, -6);
    const units7 = saleRows.filter((r) => r.date >= winFrom && r.date <= b.max).reduce((sum, r) => sum + toNum(r.units), 0);
    const avg7 = units7 / 7;
    const warnDays = toNum(rules.stockWarnDays, 22);
    const criticalDays = toNum(rules.stockCriticalDays, 12);
    return {
      lastSaleDate: pos ? pos.date : null,
      stockDate: pos ? pos.date : null,
      stockSource: pos ? pos.source : null,
      hasStock: !!pos,
      stock: pos ? pos.qty : 0,
      units7, avg7,
      daysCover: pos && avg7 > 0 ? pos.qty / avg7 : null,
      warnDays, criticalDays,
      warnUnits: avg7 > 0 ? avg7 * warnDays : null,
      criticalUnits: avg7 > 0 ? avg7 * criticalDays : null,
      asOf: b.max
    };
  }

  /* ======================================================================
     Ad analysis
     ====================================================================== */
  function effectiveTerm(row) {
    const st = String(row.searchTerm || '').trim();
    return st || String(row.target || '').trim();
  }

  function campaignStatus(agg, rules) {
    if (!agg.spend && !agg.impressions) return 'idle';
    if (!agg.sales || agg.sales <= 0) return 'cut';
    const acos = agg.spend / agg.sales * 100;
    if (acos <= toNum(rules.targetAcos, 35)) return 'healthy';
    if (acos <= toNum(rules.launchAcosCap, 50)) return 'watch';
    return 'cut';
  }
  function campaignStatusMeta(status) {
    return {
      healthy: { label: '健康', cls: 'pill-green' },
      watch: { label: '观察', cls: 'pill-amber' },
      cut: { label: '控流', cls: 'pill-red' },
      idle: { label: '未投放', cls: 'pill-gray' }
    }[status] || { label: '—', cls: 'pill-gray' };
  }

  function campaignSummary(db, from, to, rules) {
    const map = {};
    filterByDate(db.ads, from, to).forEach((r) => {
      const name = r.campaign || '未命名活动';
      const c = (map[name] = map[name] || {
        campaign: name, targetingType: r.targetingType, matchType: r.matchType,
        impressions: 0, clicks: 0, spend: 0, orders: 0, units: 0, sales: 0, hasFirst: false
      });
      c.impressions += toNum(r.impressions); c.clicks += toNum(r.clicks); c.spend += toNum(r.spend);
      c.orders += toNum(r.orders); c.units += toNum(r.units); c.sales += toNum(r.sales);
    });
    const rows = Object.values(map).map((c) => {
      c.acos = c.sales > 0 ? c.spend / c.sales * 100 : null;
      c.ctr = c.impressions > 0 ? c.clicks / c.impressions * 100 : null;
      c.cpc = c.clicks > 0 ? c.spend / c.clicks : null;
      c.cvr = c.clicks > 0 ? c.orders / c.clicks * 100 : null;
      c.roas = c.spend > 0 ? c.sales / c.spend : null;
      c.status = campaignStatus(c, rules);
      return c;
    });
    rows.sort((a, b) => b.spend - a.spend);
    return rows;
  }

  function classifyTerm(t, rules) {
    const target = toNum(rules.targetAcos, 35);
    const cap = toNum(rules.launchAcosCap, 50);
    const negClicks = toNum(rules.negateClicks, 12);
    const watchClicks = toNum(rules.watchClicks, 5);
    const scaleMin = toNum(rules.scaleMinOrders, 2);
    if (t.clicks === 0 && t.impressions === 0) return 'new';
    if (t.orders === 0) {
      if (t.clicks >= negClicks) return 'negate';
      if (t.clicks >= watchClicks) return 'watch';
      return 'new';
    }
    if (t.orders >= scaleMin && t.acos != null && t.acos <= target) return 'scale';
    if (t.acos != null && t.acos > cap) return 'cut';
    if (t.acos != null && t.acos <= target) return 'profit';
    return 'optimize';
  }

  const TERM_STATUS = {
    scale: { label: '可放量', cls: 'pill-green', short: '放量' },
    profit: { label: '达标', cls: 'pill-teal', short: '达标' },
    optimize: { label: '压价优化', cls: 'pill-amber', short: '优化' },
    cut: { label: '超限控流', cls: 'pill-red', short: '控流' },
    negate: { label: '否定候选', cls: 'pill-red', short: '否定' },
    watch: { label: '观察', cls: 'pill-gray', short: '观察' },
    new: { label: '样本不足', cls: 'pill-gray', short: '新词' }
  };

  function termAdvice(t, rules) {
    const target = toNum(rules.targetAcos, 35);
    const cap = toNum(rules.launchAcosCap, 50);
    const negClicks = toNum(rules.negateClicks, 12);
    const hasAsin = t.targetingTypes.includes('asin');
    const hasKeyword = t.targetingTypes.includes('keyword');
    const hasAuto = t.targetingTypes.includes('auto');
    const onlyAsin = hasAsin && !hasKeyword && !hasAuto;
    const acosTxt = t.acos != null && Number.isFinite(t.acos) ? pct(t.acos) : '—';
    switch (t.status) {
      case 'scale':
        return `ACOS <strong>${acosTxt}</strong> ≤ 目标 ${target}%，${t.orders} 单：提价 10–15%；预算封顶则 3 天后 +20%。`;
      case 'profit':
        return `ACOS <strong>${acosTxt}</strong> 已达标，但订单仅 ${t.orders}：保持竞价，先扩曝光再提价。`;
      case 'optimize':
        return `ACOS <strong>${acosTxt}</strong> 高于目标、低于上限：降价 10–15%，再观察 3–4 天。`;
      case 'cut':
        return `ACOS <strong>${acosTxt}</strong> 超过冷启动上限 ${cap}%：降价 15–20%，连续 7 天仍超限则暂停。`;
      case 'negate':
        if (onlyAsin) return `累计 ${t.clicks} 次点击、花费 ${money(t.spend)}、0 单：暂停该 ASIN 投放。`;
        return `花费 ${money(t.spend)}、${t.clicks} 次点击、0 单：在自动/词组/广泛活动中<strong>精准否定</strong>；精准词直接暂停。`;
      case 'watch':
        return `仅 ${t.clicks} 次点击、0 单：再积累 ${Math.max(0, negClicks - t.clicks)} 次点击后判定，不要过早否定。`;
      default:
        return '样本不足：先积累曝光与点击，不做大动作。';
    }
  }

  function termSummary(db, from, to, rules) {
    const map = {};
    filterByDate(db.ads, from, to).forEach((r) => {
      const term = effectiveTerm(r);
      if (!term) return;
      const key = term.toLowerCase();
      const t = (map[key] = map[key] || {
        key, term, impressions: 0, clicks: 0, spend: 0, orders: 0, units: 0, sales: 0,
        campaigns: {}, targetingTypes: [], matchTypes: []
      });
      t.impressions += toNum(r.impressions); t.clicks += toNum(r.clicks); t.spend += toNum(r.spend);
      t.orders += toNum(r.orders); t.units += toNum(r.units); t.sales += toNum(r.sales);
      const cname = r.campaign || '未命名活动';
      const c = (t.campaigns[cname] = t.campaigns[cname] || { campaign: cname, spend: 0, clicks: 0, orders: 0, sales: 0, targetingType: r.targetingType, matchType: r.matchType });
      c.spend += toNum(r.spend); c.clicks += toNum(r.clicks); c.orders += toNum(r.orders); c.sales += toNum(r.sales);
      if (!t.targetingTypes.includes(r.targetingType)) t.targetingTypes.push(r.targetingType);
      if (!t.matchTypes.includes(r.matchType)) t.matchTypes.push(r.matchType);
    });
    const terms = Object.values(map).map((t) => {
      t.acos = t.sales > 0 ? t.spend / t.sales * 100 : (t.spend > 0 ? Infinity : null);
      t.ctr = t.impressions > 0 ? t.clicks / t.impressions * 100 : null;
      t.cpc = t.clicks > 0 ? t.spend / t.clicks : null;
      t.cvr = t.clicks > 0 ? t.orders / t.clicks * 100 : null;
      t.campaignList = Object.values(t.campaigns).sort((a, b) => b.spend - a.spend);
      t.primaryCampaign = t.campaignList[0] || null;
      t.status = classifyTerm(t, rules);
      t.statusMeta = TERM_STATUS[t.status];
      t.advice = termAdvice(t, rules);
      return t;
    });
    terms.sort((a, b) => (b.spend - a.spend) || (b.clicks - a.clicks) || a.term.localeCompare(b.term));
    const counts = { all: terms.length, scale: 0, profit: 0, optimize: 0, cut: 0, negate: 0, watch: 0, new: 0 };
    terms.forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return { terms, counts };
  }

  /* ======================================================================
     Validation
     ====================================================================== */
  const RULES_META = [
    ['cost', '成本参数与保本 ACOS'],
    ['coverage_sales', '销售数据按日连续'],
    ['coverage_traffic', '流量数据按日连续'],
    ['coverage_ads', '广告数据按日连续'],
    ['ads_logic', '广告记录逻辑边界'],
    ['ads_extreme', '广告指标极端值'],
    ['ads_duplicate', '广告记录唯一性'],
    ['sales_logic', '销售记录逻辑边界'],
    ['sales_duplicate', '销售记录唯一性'],
    ['traffic_logic', '流量记录逻辑边界'],
    ['cross_ad_sales', '广告销售额 ≤ 总销售额'],
    ['cross_ad_units', '广告销量 ≤ 总销量'],
    ['cross_clicks_sessions', '广告点击与 Sessions 口径'],
    ['buybox', 'Buy Box 赢得率'],
    ['stock', '库存可售天数'],
    ['anomaly', '核心指标单日异常波动'],
    ['freshness', '数据时效']
  ];

  function buildCoverage(db) {
    const b = getDataBounds(db);
    const dates = b.min ? eachDate(b.min, b.max) : [];
    const maps = { ads: new Set(), sales: new Set(), traffic: new Set() };
    (db.ads || []).forEach((r) => maps.ads.add(r.date));
    (db.sales || []).forEach((r) => maps.sales.add(r.date));
    (db.traffic || []).forEach((r) => maps.traffic.add(r.date));
    return {
      dates, maps,
      counts: {
        ads: dates.filter((d) => maps.ads.has(d)).length,
        sales: dates.filter((d) => maps.sales.has(d)).length,
        traffic: dates.filter((d) => maps.traffic.has(d)).length
      }
    };
  }

  function validateDB(db) {
    const rules = db.rules || {};
    const econ = economics(db);
    const issues = [];
    const passed = [];

    function pass(id) { passed.push({ id, name: (RULES_META.find((m) => m[0] === id) || [id, id])[1] }); }
    function fail(id, severity, category, title, detail, suggestion, examples) {
      issues.push({ id, name: (RULES_META.find((m) => m[0] === id) || [id, id])[1], severity, category, title, detail, suggestion, examples: examples || [] });
    }

    const hasData = hasAnyData(db);
    if (!hasData) {
      return {
        empty: true, score: null, issues: [], passed: [], totalRules: RULES_META.length,
        counts: { critical: 0, warning: 0, notice: 0, pass: 0 },
        coverage: buildCoverage(db), stock: null
      };
    }

    const bounds = getDataBounds(db);

    // 1. Cost / economics
    if (!(econ.price > 0) || ![econ.referralPct, econ.fbaFee, econ.purchaseCost, econ.packagingCost, econ.firstLegCost, econ.otherCost, econ.couponPct].every(Number.isFinite) || econ.referralPct < 0 || econ.referralPct > 100 || econ.couponPct < 0 || econ.couponPct > 100 || econ.contributionPerUnit <= 0) {
      fail('cost', 'critical', '成本参数', '成本参数无效或单件贡献为负', `售价 ${money(econ.price)}，佣金 ${pct(econ.referralPct)}，FBA ${money(econ.fbaFee)}，到仓成本 ${money(econ.landedCost)}（采购 ${money(econ.purchaseCost)} + 包装 ${money(econ.packagingCost)} + 头程 ${money(econ.firstLegCost)}），其他 ${money(econ.otherCost)}，单件贡献 <strong>${money(econ.contributionPerUnit)}</strong>。`, '到「产品库」修正该产品的售价与成本（采购 / 包装 / 头程 / FBA / 佣金）。保本 ACOS 为负时，广告花得越多亏得越多，必须先解决定价或成本。');
    } else if (econ.effectiveContribution <= 0) {
      fail('cost', 'warning', '成本参数', '券后单件贡献为负', `按 ${pct(econ.couponPct)} 优惠券计算，券后单件贡献 <strong>${money(econ.effectiveContribution)}</strong>，券后保本 ACOS ${pct(econ.effectiveBreakEvenAcos)}。`, '降低优惠券力度或提高售价；券后每卖一件都亏钱时，不应放量。');
    } else {
      pass('cost');
    }

    // 2-4. Coverage
    const expectedDates = eachDate(bounds.min, bounds.max);
    const saleDates = new Set((db.sales || []).map((r) => r.date));
    const trafficDates = new Set((db.traffic || []).map((r) => r.date));
    const adDates = new Set((db.ads || []).map((r) => r.date));

    function coverageRule(id, titlePrefix, set, label) {
      const missing = expectedDates.filter((d) => !set.has(d));
      if (missing.length) {
        const preview = missing.slice(0, 6).join('、') + (missing.length > 6 ? ` 等 ${missing.length} 天` : '');
        fail(id, 'warning', '完整性', `${label}有 ${missing.length} 天缺口`, `${titlePrefix}缺失日期：<code>${preview}</code>。数据缺口会让趋势图、ACOS 与 TACOS 被低估或断裂。`, `补齐缺失日期的${label}后重新导入；若当天确实没有投放，可补一行 0 值记录，或在分析时避开该区间。`);
      } else {
        pass(id);
      }
    }
    coverageRule('coverage_sales', '销售数据在统计区间内', saleDates, '销售数据');
    coverageRule('coverage_traffic', '流量数据在统计区间内', trafficDates, '流量数据');
    coverageRule('coverage_ads', '广告数据在统计区间内', adDates, '广告数据');

    // 5. Ads logic
    {
      const errs = [];
      (db.ads || []).forEach((r) => {
        const reasons = [];
        const imp = toNum(r.impressions), clk = toNum(r.clicks), sp = toNum(r.spend), ord = toNum(r.orders), un = toNum(r.units), sa = toNum(r.sales);
        if ([imp, clk, sp, ord, un, sa].some((v) => v < 0)) reasons.push('存在负数');
        if (clk > imp) reasons.push('点击 > 展示');
        if (ord > clk) reasons.push('订单 > 点击');
        if (un < ord) reasons.push('销量 < 订单');
        if (ord > 0 && sa <= 0) reasons.push('有订单但销售额为 0');
        if (ord === 0 && (sa > 0 || un > 0)) reasons.push('0 订单但有销量/销售额');
        if (clk === 0 && sp > 0) reasons.push('0 点击但有花费');
        if (clk > 0 && sp === 0) reasons.push('有点击但花费为 0');
        if (reasons.length) errs.push(`${r.date} ${r.campaign || ''} / ${effectiveTerm(r) || r.target || ''}：${reasons.join('、')}`);
      });
      if (errs.length) fail('ads_logic', 'critical', '逻辑边界', `广告记录有 ${errs.length} 行逻辑异常`, `例如：<code>${esc(errs.slice(0, 2).join('；'))}</code>。可能来自币种/单位错位、列错位或手工录错。`, '到「每日数据 → 广告数据」找到对应日期修正；修正后校验中心会自动重算。', errs.slice(0, 4));
      else pass('ads_logic');
    }

    // 6. Ads extreme values
    {
      const errs = [];
      (db.ads || []).forEach((r) => {
        const imp = toNum(r.impressions), clk = toNum(r.clicks), sp = toNum(r.spend), ord = toNum(r.orders), sa = toNum(r.sales);
        const flags = [];
        if (clk > 0 && sp / clk > 5) flags.push(`CPC ${money(sp / clk)}`);
        if (imp > 0 && clk / imp * 100 > 15) flags.push(`CTR ${pct(clk / imp * 100)}`);
        if (clk > 0 && ord / clk * 100 > 60) flags.push(`CVR ${pct(ord / clk * 100)}`);
        if (sp > 0 && sa / sp > 50) flags.push(`ROAS ${(sa / sp).toFixed(1)}`);
        if (flags.length) errs.push(`${r.date} ${r.campaign || ''} / ${effectiveTerm(r) || r.target || ''}：${flags.join('，')}`);
      });
      if (errs.length) fail('ads_extreme', 'warning', '口径一致性', `${errs.length} 行广告指标疑似单位或口径异常`, `极端值示例：<code>${esc(errs.slice(0, 2).join('；'))}</code>。常见原因：花费用了人民币、展示量只导出了一部分、或归因窗口混用。`, '核对广告后台的币种、日期范围与归因窗口（本系统默认 7 天）；确认无误后再用于出价决策。', errs.slice(0, 4));
      else pass('ads_extreme');
    }

    // 7. Ads duplicates
    {
      const seen = new Map();
      (db.ads || []).forEach((r) => {
        const k = NG.csv.adKey(r);
        seen.set(k, (seen.get(k) || 0) + 1);
      });
      const dups = Array.from(seen.entries()).filter(([, n]) => n > 1);
      if (dups.length) fail('ads_duplicate', 'warning', '完整性', `发现 ${dups.length} 组重复广告记录`, `同一日期 + 活动 + 广告组 + 投放类型 + 匹配方式 + 投放词 + 搜索词 出现多次，会把花费与销售额重复累计。示例：<code>${esc(dups.slice(0, 2).map((d) => d[0]).join('；'))}</code>`, '到「每日数据 → 广告数据」删除或合并重复行；导入时系统会自动覆盖同键记录。');
      else pass('ads_duplicate');
    }

    // 8. Sales logic + duplicate
    {
      const errs = [];
      const seen = new Map();
      (db.sales || []).forEach((r) => {
        const reasons = [];
        const ord = toNum(r.orders), un = toNum(r.units), gross = toNum(r.grossSales), promo = toNum(r.promoDiscount), ref = toNum(r.refunds), st = toNum(r.stock);
        if ([ord, un, gross, promo, ref, st].some((v) => v < 0)) reasons.push('存在负数');
        if (ord > un) reasons.push('订单数 > 销量');
        if (un > 0 && gross <= 0) reasons.push('有销量但销售额为 0');
        if (un === 0 && gross > 0) reasons.push('销量为 0 但销售额 > 0');
        if (promo > gross) reasons.push('促销折扣 > 销售额');
        if (reasons.length) errs.push(`${r.date} ${r.sku}：${reasons.join('、')}`);
        const k = `${r.date}|${String(r.sku || '').toLowerCase()}`;
        seen.set(k, (seen.get(k) || 0) + 1);
      });
      if (errs.length) fail('sales_logic', 'warning', '逻辑边界', `销售记录有 ${errs.length} 行逻辑异常`, `例如：<code>${esc(errs.slice(0, 2).join('；'))}</code>。`, '到「每日数据 → 销售数据」修正对应日期的订单、销量、销售额或库存。');
      else pass('sales_logic');
      const dups = Array.from(seen.entries()).filter(([, n]) => n > 1);
      if (dups.length) fail('sales_duplicate', 'critical', '完整性', `发现 ${dups.length} 组重复销售记录`, `同一日期 + SKU 出现多次，会把销售额与销量重复累计。`, '删除或合并重复行，保留一条该 SKU 当日的汇总记录。');
      else pass('sales_duplicate');
    }

    // 9. Traffic logic
    {
      const errs = [];
      const seen = new Map();
      (db.traffic || []).forEach((r) => {
        const reasons = [];
        const se = toNum(r.sessions), pv = toNum(r.pageViews);
        const hasBb = r.buyBoxPct != null && r.buyBoxPct !== '' && Number.isFinite(Number(r.buyBoxPct));
        const bb = hasBb ? toNum(r.buyBoxPct) : null;
        if (se < 0 || pv < 0 || (hasBb && bb < 0)) reasons.push('存在负数');
        if (hasBb && bb > 100) reasons.push('Buy Box > 100%');
        if (pv > 0 && se > pv * 1.05) reasons.push('Sessions > 页面浏览量');
        if (reasons.length) errs.push(`${r.date} ${r.sku}：${reasons.join('、')}`);
        const k = `${r.date}|${String(r.sku || '').toLowerCase()}`;
        seen.set(k, (seen.get(k) || 0) + 1);
      });
      const dups = Array.from(seen.entries()).filter(([, n]) => n > 1);
      if (errs.length) fail('traffic_logic', 'warning', '逻辑边界', `流量记录有 ${errs.length} 行逻辑异常`, `例如：<code>${esc(errs.slice(0, 2).join('；'))}</code>。Sessions 通常不应大于页面浏览量，Buy Box 不能超过 100%。`, '到「每日数据 → 流量数据」修正；Sessions 与 Page Views 请从业务报告同一日期范围导出。');
      else if (dups.length) fail('traffic_logic', 'warning', '完整性', `发现 ${dups.length} 组重复流量记录`, '同一日期 + SKU 出现多次，会重复累计 Sessions 与页面浏览量。', '删除或合并重复行。');
      else pass('traffic_logic');
    }

    // 10-12. Cross-source checks over full data
    {
      const agg = aggregate(db, bounds.min, bounds.max);
      const gross = agg.grossSales, adSales = agg.adSales, units = agg.units, adUnits = agg.adUnits, clicks = agg.clicks, sessions = agg.sessions, orders = agg.orders, adOrders = agg.adOrders;

      if ((gross > 0 && adSales > gross * 1.05) || (gross === 0 && adSales > 0)) {
        const ratio = gross > 0 ? adSales / gross * 100 : null;
        fail('cross_ad_sales', 'warning', '口径一致性', '广告销售额高于总销售额', `全区间广告销售额 ${money(adSales)}，总销售额 ${money(gross)}${ratio != null ? `（相当于 ${pct(ratio)}）` : ''}。可能是归因窗口错位（广告 7 天归因 vs 销售当天）、优惠/退款口径差异，或币种不一致。`, '统一三份报表的日期范围、币种与归因口径；广告销售额应小于总销售额。若差异在 5% 内，可按 7 天归因时滞解释。');
      } else pass('cross_ad_sales');

      if ((units > 0 && adUnits > units * 1.05) || (orders > 0 && adOrders > orders * 1.05) || (units === 0 && adUnits > 0)) {
        fail('cross_ad_units', 'warning', '口径一致性', '广告销量高于总销量', `全区间广告销量 ${num(adUnits)} 件、广告订单 ${num(adOrders)} 单；业务报告总销量 ${num(units)} 件、总订单 ${num(orders)} 单。广告归因订单不应长期高于总订单。`, '核对广告报表与业务报告是否为同一子 ASIN、同一日期范围和同一归因窗口（默认 7 天）。');
      } else pass('cross_ad_units');

      if (sessions > 0 && clicks > sessions * 1.5) {
        fail('cross_clicks_sessions', 'warning', '口径一致性', '广告点击显著高于 Sessions', `全区间广告点击 ${num(clicks)} 次，Sessions ${num(sessions)} 次（${pct(clicks / sessions * 100)}）。同一位买家可能多次点击广告，但超过 Sessions 的 1.5 倍通常意味着口径或日期范围不一致。`, '确认广告点击为“点击量”而非“展示量”，并确保两份报表日期范围、站点与币种一致。');
      } else pass('cross_clicks_sessions');
    }

    // 13. Buy Box
    {
      const low = (db.traffic || []).filter((r) => r.buyBoxPct != null && r.buyBoxPct !== '' && Number.isFinite(Number(r.buyBoxPct)) && toNum(r.buyBoxPct) < toNum(rules.lowBuyBox, 90));
      if (low.length) {
        const dates = Array.from(new Set(low.map((r) => r.date))).sort();
        const minRow = low.slice().sort((a, b) => toNum(a.buyBoxPct) - toNum(b.buyBoxPct))[0];
        fail('buybox', 'warning', '经营预警', `Buy Box 有 ${dates.length} 天低于 ${toNum(rules.lowBuyBox, 90)}%`, `最低 <strong>${pct(toNum(minRow.buyBoxPct))}</strong>（${minRow.date}）${dates.length > 1 ? `，其余：${dates.slice(0, 5).join('、')}` : ''}。Buy Box 丢失会同时压低转化率与广告曝光。`, '检查是否有跟卖、价格异常、库存不足或配送设置变化；恢复 Buy Box 前不要加预算。', dates.map((d) => `${d}：${pct(Math.min(...low.filter((r) => r.date === d).map((r) => toNum(r.buyBoxPct))))}`));
      } else pass('buybox');
    }

    // 14. Stock cover
    let stockInfo = null;
    {
      stockInfo = stockSnapshot(db, rules);
      if (!stockInfo || !stockInfo.hasStock) {
        fail('stock', 'warning', '经营预警', '尚未录入可售库存', '该产品还没有库存记录（销售数据未填可售库存，也未手动更新在库数量），无法计算可售天数与断货风险。', '到「库存与补货」更新在库数量（推荐每天一次），或在「每日数据 → 销售数据」填写可售库存。');
      } else if (stockInfo.daysCover != null && stockInfo.daysCover <= stockInfo.criticalDays) {
        fail('stock', 'critical', '经营预警', `库存仅可售 ${stockInfo.daysCover.toFixed(1)} 天`, `最新在库 <strong>${num(stockInfo.stock)}</strong> 件（${stockInfo.lastSaleDate}${stockInfo.stockSource && stockInfo.stockSource !== 'sales' ? ' · ' + stockSourceLabel(stockInfo.stockSource) : ''}），近 7 日日均销量 ${stockInfo.avg7.toFixed(1)} 件/天，可售 <strong>${stockInfo.daysCover.toFixed(1)} 天</strong>（严重线 ${stockInfo.criticalDays} 天，预警线 ${stockInfo.warnDays} 天）。`, '立即补货：到「库存与补货」生成补货计划（按头程 + 目标天数计算补货量）。到仓前把广告日预算收紧 10–15%（优先保留已出单词），必要时提价 5–8% 或降 coupon 控速；断货会丢失排名、评论增长与广告权重。');
      } else if (stockInfo.daysCover != null && stockInfo.daysCover <= stockInfo.warnDays) {
        fail('stock', 'warning', '经营预警', `库存可售 ${stockInfo.daysCover.toFixed(1)} 天，低于 ${stockInfo.warnDays} 天预警线`, `最新在库 <strong>${num(stockInfo.stock)}</strong> 件（${stockInfo.lastSaleDate}${stockInfo.stockSource && stockInfo.stockSource !== 'sales' ? ' · ' + stockSourceLabel(stockInfo.stockSource) : ''}），近 7 日日均销量 ${stockInfo.avg7.toFixed(1)} 件/天。按当前速度约 ${stockInfo.daysCover.toFixed(1)} 天售罄。`, '今天就到「库存与补货」确认补货计划与头程时效；若补货周期 > 可售天数，先控速（广告预算 -10~15% 或提价 5–8%），不要继续加预算放量。');
      } else {
        pass('stock');
      }
    }

    // 15. Single-day anomaly (notice only)
    {
      const series = dailySeries(db, bounds.min, bounds.max);
      const factor = toNum(rules.anomalyFactor, 2.5) || 2.5;
      const flags = [];
      const metrics = [
        { key: 'adSpend', label: '广告花费', fmt: (v) => money(v, 0) },
        { key: 'grossSales', label: '销售额', fmt: (v) => money(v, 0) },
        { key: 'sessions', label: 'Sessions', fmt: (v) => num(v) }
      ];
      metrics.forEach((m) => {
        for (let i = 4; i < series.length; i++) {
          const val = series[i][m.key];
          const prior = series.slice(Math.max(0, i - 7), i).map((d) => d[m.key]).filter((v) => v > 0);
          if (val <= 0 || prior.length < 4) continue;
          const med = median(prior);
          if (!med) continue;
          const ratio = val / med;
          if (ratio > factor || ratio < 1 / factor) {
            flags.push(`${series[i].date} ${m.label} ${m.fmt(val)}（前 7 日中位数 ${m.fmt(med)}，${ratio > 1 ? '偏高' : '偏低'} ${(ratio > 1 ? ratio : 1 / ratio).toFixed(1)} 倍）`);
          }
        }
      });
      if (flags.length) fail('anomaly', 'notice', '异常检测', `检测到 ${flags.length} 个单日异常波动`, `例如：<code>${esc(flags.slice(0, 2).join('；'))}</code>。可能是活动开关、断货、Buy Box 丢失、季节波动或数据录错。`, '先确认当天是否做了广告/价格/库存调整；若不是主动调整，回查原始报表是否录错。', flags.slice(0, 5));
      else pass('anomaly');
    }

    // 16. Freshness
    {
      if (db.meta && db.meta.isDemo) {
        pass('freshness');
      } else {
        const lag = diffDays(bounds.max, todayISO());
        if (lag > 2) fail('freshness', 'notice', '时效', `数据已滞后 ${lag} 天`, `最新数据日期为 ${bounds.max}，今天为 ${todayISO()}。后续趋势与动作建议可能已经过时。`, '每天固定时间录入/导入昨日数据，保持 1 天内的新鲜度。');
        else pass('freshness');
      }
    }

    const counts = { critical: 0, warning: 0, notice: 0, pass: passed.length };
    issues.forEach((i) => { counts[i.severity] = (counts[i.severity] || 0) + 1; });
    const score = clamp(100 - counts.critical * 15 - counts.warning * 5 - counts.notice * 1, 0, 100);
    return {
      empty: false, score, issues, passed,
      totalRules: passed.length + issues.length,
      counts, coverage: buildCoverage(db), stock: stockInfo, bounds
    };
  }

  /* ======================================================================
     Actions & gates
     ====================================================================== */
  function generateActions(db, from, to, validation, rules) {
    const actions = [];
    if (!hasAnyData(db)) return actions;
    const target = toNum(rules.targetAcos, 35);
    const cap = toNum(rules.launchAcosCap, 50);
    const econ = economics(db);

    // Recent 7 days
    const recent = recentMetrics(db, 7);
    const rAgg = recent.agg;

    // 1. Stock (inventory plan gives on-hand + in-transit picture)
    if (db.product) {
      const plan = inventoryPlan(db, db.product, rules);
      if (plan.hasStock && plan.hasVelocity && plan.coverForStatus != null) {
        if (plan.status === 'critical') {
          actions.push({
            severity: 'critical', title: `库存含在途仅可售 ${plan.coverForStatus.toFixed(1)} 天，立即控速并补货`,
            desc: `${plan.arriveLate ? `在途到仓前预计断货约 ${plan.gapDays} 天；` : ''}在库 ${num(plan.onHand)} 件、在途 ${num(plan.inTransit)} 件、日均 ${plan.velocity.toFixed(1)} 件。建议补货 ${num(plan.suggested)} 件${plan.suggested > 0 ? `（约 ${money(plan.suggestedAmount)}）` : ''}。到仓前把广告预算收紧 10–15%，避免断货丢排名。`,
            route: 'inventory', label: '查看补货计划'
          });
        } else if (plan.status === 'warning') {
          actions.push({
            severity: 'warning', title: `库存含在途可售 ${plan.coverForStatus.toFixed(1)} 天，低于 ${plan.warnDays} 天预警线`,
            desc: `在库 ${num(plan.onHand)} 件、在途 ${num(plan.inTransit)} 件、日均 ${plan.velocity.toFixed(1)} 件。建议补货 ${num(plan.suggested)} 件${plan.suggested > 0 ? `（约 ${money(plan.suggestedAmount)}）` : ''}；到仓前不要继续放大预算。`,
            route: 'inventory', label: '查看补货计划'
          });
        }
      }
    } else {
      const stock = stockSnapshot(db, rules);
      if (stock && stock.hasStock && stock.daysCover != null) {
        if (stock.daysCover <= stock.criticalDays) {
          actions.push({
            severity: 'critical', title: `库存仅可售 ${stock.daysCover.toFixed(1)} 天，立即控速并补货`,
            desc: `在库 ${num(stock.stock)} 件，近 7 日日均 ${stock.avg7.toFixed(1)} 件。先补货；到仓前把广告预算收紧 10–15%，避免断货丢排名。`,
            route: 'inventory', label: '查看补货计划'
          });
        } else if (stock.daysCover <= stock.warnDays) {
          actions.push({
            severity: 'warning', title: `库存可售 ${stock.daysCover.toFixed(1)} 天，低于 ${stock.warnDays} 天预警线`,
            desc: `在库 ${num(stock.stock)} 件、日均 ${stock.avg7.toFixed(1)} 件。今天确认补货与头程时效；到仓前不要继续放大预算。`,
            route: 'inventory', label: '查看补货计划'
          });
        }
      }
    }

    // 2. Buy box
    const lowBB = (db.traffic || []).filter((r) => r.buyBoxPct != null && r.buyBoxPct !== '' && Number.isFinite(Number(r.buyBoxPct)) && toNum(r.buyBoxPct) < toNum(rules.lowBuyBox, 90));
    if (lowBB.length) {
      const dates = Array.from(new Set(lowBB.map((r) => r.date))).sort();
      const minRow = lowBB.slice().sort((a, b) => toNum(a.buyBoxPct) - toNum(b.buyBoxPct))[0];
      actions.push({
        severity: 'warning', title: `Buy Box 曾跌至 ${pct(toNum(minRow.buyBoxPct))}（${fmtDateCN(minRow.date)}）`,
        desc: `${dates.length} 天低于 ${rules.lowBuyBox}%：先查跟卖、定价、库存与配送设置；修复前不要加预算，否则点击会白白流失。`,
        route: 'validation', label: '查看校验详情'
      });
    }

    // 3. Terms in selected range
    if (from && to) {
      const ts = termSummary(db, from, to, rules).terms;
      const neg = ts.filter((t) => t.status === 'negate');
      if (neg.length) {
        const spend = neg.reduce((s, t) => s + t.spend, 0);
        const clicks = neg.reduce((s, t) => s + t.clicks, 0);
        const names = neg.slice(0, 2).map((t) => `「${t.term}」`).join('、');
        actions.push({
          severity: 'warning', title: `否定 ${neg.length} 个高点击零订单词`,
          desc: `累计 ${num(clicks)} 次点击、${money(spend)} 无订单，例如 ${names}。在自动/词组/广泛活动中精准否定，3 天后再复核。`,
          route: 'ads', preset: 'negate', label: '去广告分析处理'
        });
      }
      const scale = ts.filter((t) => t.status === 'scale');
      if (scale.length) {
        const names = scale.slice(0, 2).map((t) => `「${t.term}」`).join('、');
        actions.push({
          severity: 'opportunity', title: `${scale.length} 个词达到放量条件`,
          desc: `${names} 等 ACOS ≤ 目标 ${target}% 且订单 ≥ ${toNum(rules.scaleMinOrders, 2)}。先提价 10–15%，3 天稳定后再加预算 20%。`,
          route: 'ads', preset: 'scale', label: '查看放量清单'
        });
      }
      const cut = ts.filter((t) => t.status === 'cut');
      if (cut.length) {
        const spend = cut.reduce((s, t) => s + t.spend, 0);
        actions.push({
          severity: 'warning', title: `${cut.length} 个词 ACOS 超过 ${cap}% 冷启动上限`,
          desc: `涉及花费 ${money(spend)}：先降价 15–20%，连续 7 天仍高于上限则暂停或精准否定；优先把预算让给达标词。`,
          route: 'ads', preset: 'cut', label: '查看控流清单'
        });
      }
    }

    // 4. Recent efficiency (vs. coupon-adjusted break-even)
    if (rAgg && rAgg.hasAds && rAgg.hasSales && rAgg.adSales > 0) {
      const acos7 = rAgg.acos, tacos7 = rAgg.tacos;
      const be = econ.effectiveBreakEvenAcos != null ? econ.effectiveBreakEvenAcos : econ.breakEvenAcos;
      if (be != null && acos7 > be) {
        actions.push({
          severity: 'critical', title: `近 7 天 ACOS ${pct(acos7)}，高于券后保本线 ${pct(be)}`,
          desc: `近 7 天广告花费 ${money(rAgg.adSpend)}、广告销售 ${money(rAgg.adSales)}。每卖一单广告都在侵蚀利润：先砍超限词与零单词，再谈放量。`,
          route: 'ads', preset: 'cut', label: '查看效率曲线'
        });
      } else if (acos7 > target) {
        actions.push({
          severity: 'warning', title: `近 7 天 ACOS ${pct(acos7)}，仍高于目标 ${target}%`,
          desc: `TACOS ${pct(tacos7)}，自然销售占比 ${pct(rAgg.organicShare)}。处于保本线内但未达标：优先压价“压价优化”词，而不是一刀切关广告。`,
          route: 'ads', preset: 'optimize', label: '查看优化清单'
        });
      } else {
        actions.push({
          severity: 'good', title: `近 7 天 ACOS ${pct(acos7)}，已进入目标区间`,
          desc: `目标 ${target}% / 券后保本 ${pct(be)}；TACOS ${pct(tacos7)}，自然销售占比 ${pct(rAgg.organicShare)}。保持节奏，把预算集中到达标词。`,
          route: 'ads', label: '查看效率曲线'
        });
      }
    }

    // 5. Data issues other than stock/buybox
    if (validation && validation.issues) {
      const dataIssues = validation.issues.filter((i) => i.id !== 'stock' && i.id !== 'buybox' && i.severity !== 'notice');
      if (dataIssues.length) {
        actions.push({
          severity: 'warning', title: `数据校验发现 ${dataIssues.length} 项异常`,
          desc: dataIssues.slice(0, 2).map((i) => i.title).join('；') + '。先修数据，再做广告决策。',
          route: 'validation', label: '打开校验中心'
        });
      }
    }

    const order = { critical: 0, warning: 1, opportunity: 2, info: 3, good: 4 };
    return actions
      .map((a, i) => ({ ...a, _i: i }))
      .sort((a, b) => (order[a.severity] - order[b.severity]) || (a._i - b._i))
      .map((a) => { delete a._i; return a; });
  }

  function gateMetrics(db, rules) {
    if (!hasAnyData(db)) return { items: [], week: null, stock: null };
    const week = recentMetrics(db, 7);
    const stock = stockSnapshot(db, rules);
    const agg = week.agg;
    const target = toNum(rules.targetAcos, 35);
    const items = [];

    // ACOS
    const acos = agg.adSales > 0 ? agg.acos : null;
    items.push({
      key: 'acos', label: `近 7 天 ACOS ≤ 目标 ${target}%`,
      value: acos != null ? pct(acos) : '—',
      pass: acos != null && acos <= target,
      ratio: acos != null ? clamp(target / acos * 100, 0, 100) : 0,
      hint: acos == null ? '尚无广告销售额' : (acos <= target ? `低于目标 ${(target - acos).toFixed(1)}pp` : `高于目标 ${(acos - target).toFixed(1)}pp`)
    });

    // TACOS
    const tacosGate = 20;
    const tacos = agg.grossSales > 0 ? agg.tacos : null;
    items.push({
      key: 'tacos', label: `近 7 天 TACOS ≤ ${tacosGate}%`,
      value: tacos != null ? pct(tacos) : '—',
      pass: tacos != null && tacos <= tacosGate,
      ratio: tacos != null ? clamp(tacosGate / tacos * 100, 0, 100) : 0,
      hint: tacos == null ? '尚无销售数据' : (tacos <= tacosGate ? `低于门禁 ${(tacosGate - tacos).toFixed(1)}pp` : `高于门禁 ${(tacos - tacosGate).toFixed(1)}pp`)
    });

    // Organic share
    const organicGate = 45;
    const organic = agg.grossSales > 0 ? agg.organicShare : null;
    items.push({
      key: 'organic', label: `自然销售占比 ≥ ${organicGate}%`,
      value: organic != null ? pct(organic) : '—',
      pass: organic != null && organic >= organicGate,
      ratio: organic != null ? clamp(organic / organicGate * 100, 0, 100) : 0,
      hint: organic == null ? '尚无销售数据' : `广告销售占比 ${pct(agg.adSalesShare)}`
    });

    // Stock
    const warn = toNum(rules.stockWarnDays, 22);
    const cover = stock && stock.hasStock ? stock.daysCover : null;
    items.push({
      key: 'stock', label: `库存可售 ≥ ${warn} 天`,
      value: cover != null ? `${cover.toFixed(1)} 天` : '—',
      pass: cover != null && cover >= warn,
      ratio: cover != null ? clamp(cover / warn * 100, 0, 100) : 0,
      hint: cover == null ? '缺少库存数据' : `在库 ${num(stock.stock)} 件 / 日均 ${stock.avg7.toFixed(1)} 件`
    });

    return { items, week, stock };
  }

  /* ======================================================================
     CSV / import / export
     ====================================================================== */
  function normHeader(h) {
    return String(h == null ? '' : h)
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[\s_\-–—（）()\/%#:：$￥\u00a0]+/g, '');
  }

  /* ---- product-library import helpers (Amazon 产品管理 / 库存 / 费用预览 exports) ---- */
  function dimUnitFactor(raw, fallback) {
    const rawStr = String(raw || '').toLowerCase();
    const s = rawStr.replace(/[\d.,\s]+/g, ' ');
    if (/毫米|millimet|(^|[^a-z])mm([^a-z]|$)/.test(s)) return 0.1;
    if (/厘米|公分|centimet|(^|[^a-z])cm([^a-z]|$)/.test(s)) return 1;
    if (/英寸|inch|(^|[^a-z])in([^a-z]|$)|["”]/.test(rawStr)) return 2.54;
    if (/米|meters?|metres?|(^|[^a-z])m([^a-z]|$)/.test(s)) return 100;
    return fallback == null ? 1 : fallback;
  }
  function weightUnitFactor(raw, fallback) {
    const s = String(raw || '').toLowerCase().replace(/[\d.,\s]+/g, ' ');
    if (/千克|公斤|kilogram|kilos?|(^|[^a-z])kgs?([^a-z]|$)/.test(s)) return 1000;
    if (/盎司|ounces?|(^|[^a-z])oz([^a-z]|$)/.test(s)) return 28.3495;
    if (/磅|pounds?|(^|[^a-z])lbs?([^a-z]|$)/.test(s)) return 453.592;
    if (/克|grams?|grammes?|(^|[^a-z])g([^a-z]|$)/.test(s)) return 1;
    return fallback == null ? 1 : fallback;
  }
  function parseMeasureNum(s) {
    // "92 g" / "14.5 cm" / "5.6 inches": number is not pure, pull the leading quantity out and keep the unit text.
    const m = s.match(/\d[\d,]*(?:\.\d+)?|\.\d+/);
    if (!m) return null;
    return { n: Number(m[0].replace(/,/g, '')), unitText: s.replace(m[0], ' ').trim() };
  }
  function parseLengthCm(raw, unitHint) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return 0;
    let n = optionalNumber(s), unitText = '';
    if (n == null) {
      const p = parseMeasureNum(s);
      if (!p) return 0;
      n = p.n; unitText = p.unitText;
    }
    if (!(n > 0)) return 0;
    const factor = unitText ? dimUnitFactor(unitText, dimUnitFactor(unitHint, 1)) : dimUnitFactor(unitHint, 1);
    return round(n * factor, 2);
  }
  function parseWeightG(raw, unitHint) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return 0;
    let n = optionalNumber(s), unitText = '';
    if (n == null) {
      const p = parseMeasureNum(s);
      if (!p) return 0;
      n = p.n; unitText = p.unitText;
    }
    if (!(n > 0)) return 0;
    const factor = unitText ? weightUnitFactor(unitText, weightUnitFactor(unitHint, 1)) : weightUnitFactor(unitHint, 1);
    return round(n * factor, 1);
  }
  function parseDimensionText(raw, unitHint) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    const norm = s.replace(/[×✕]/g, 'x').replace(/\*/g, 'x');
    const m = norm.match(/(\d+(?:\.\d+)?)\s*[a-zA-Z\u4e00-\u9fa5"”]*\s*x\s*(\d+(?:\.\d+)?)\s*[a-zA-Z\u4e00-\u9fa5"”]*\s*x\s*(\d+(?:\.\d+)?)/i);
    if (!m) return null;
    const f = dimUnitFactor(norm, dimUnitFactor(unitHint, 1));
    const a = parseFloat(m[1]) * f, b = parseFloat(m[2]) * f, c = parseFloat(m[3]) * f;
    if (!(a > 0 && b > 0 && c > 0)) return null;
    return [round(a, 2), round(b, 2), round(c, 2)];
  }
  /* Collects listing info (name / ASIN / model / category / price / FBA fee / dims / weight / referral %) from one product row. */
  function parseProductInfo(raw) {
    const errors = [];
    const filled = [];
    const out = {
      name: '', asin: '', model: '', category: '', openDate: '',
      price: 0, fbaFee: 0, referralPct: null,
      lengthCm: 0, widthCm: 0, heightCm: 0, weightG: 0
    };
    if (raw.name) { out.name = clipText(raw.name, 160); if (out.name) filled.push('产品名称'); }
    if (raw.asin) { out.asin = clipText(raw.asin, 20).toUpperCase(); filled.push('ASIN'); }
    if (raw.model) { out.model = clipText(raw.model, 80); filled.push('型号'); }
    if (raw.category) { out.category = clipText(raw.category, 80); filled.push('产品类目'); }
    out.openDate = normalizeDate(raw.openDate) || '';

    if (raw.price !== '') {
      const n = optionalNumber(raw.price);
      if (n == null) errors.push(`售价「${clipText(raw.price, 20)}」不是有效数字`);
      else if (n < 0) errors.push('售价不能为负数');
      else if (n > 0) { out.price = round(n, 2); filled.push('售价'); }
    }
    if (raw.fbaFee !== '') {
      const n = optionalNumber(raw.fbaFee);
      if (n == null) errors.push(`FBA 配送费「${clipText(raw.fbaFee, 20)}」不是有效数字`);
      else if (n < 0) errors.push('FBA 配送费不能为负数');
      else if (n > 0) { out.fbaFee = round(n, 2); filled.push('FBA 配送费'); }
    } else if (raw.feeTotal !== '') {
      // Fee Preview exports: only 费用总计 + 佣金 are given → FBA 配送费 = 费用总计 − 佣金
      const ft = optionalNumber(raw.feeTotal);
      const ref = raw.referralFee !== '' ? optionalNumber(raw.referralFee) : null;
      if (ft != null && ft > 0) {
        const derived = round(ft - (ref != null && ref > 0 ? ref : 0), 2);
        if (derived > 0) { out.fbaFee = derived; filled.push('FBA 配送费'); }
      }
    }
    if (raw.referralPct !== '') {
      const p = optionalPercent(raw.referralPct);
      if (p != null && p > 0 && p <= 100) { out.referralPct = round(p, 2); filled.push('平台佣金%'); }
    }
    if (out.referralPct == null && raw.referralFee !== '' && out.price > 0) {
      const rf = optionalNumber(raw.referralFee);
      if (rf != null && rf > 0) {
        const p = round(rf / out.price * 100, 2);
        if (p > 0 && p <= 100) { out.referralPct = p; filled.push('平台佣金%'); }
      }
    }
    if (raw.dimensions !== '') {
      const dims = parseDimensionText(raw.dimensions, raw.dimUnit);
      if (dims) { out.lengthCm = dims[0]; out.widthCm = dims[1]; out.heightCm = dims[2]; filled.push('包装尺寸'); }
    }
    const dimUnit = raw.dimUnit || '';
    let sepCount = 0;
    if (raw.length !== '') { const v = parseLengthCm(raw.length, dimUnit); if (v > 0) { out.lengthCm = v; sepCount++; } }
    if (raw.width !== '') { const v = parseLengthCm(raw.width, dimUnit); if (v > 0) { out.widthCm = v; sepCount++; } }
    if (raw.height !== '') { const v = parseLengthCm(raw.height, dimUnit); if (v > 0) { out.heightCm = v; sepCount++; } }
    if (sepCount && filled.indexOf('包装尺寸') < 0) filled.push('包装尺寸');
    if (raw.weight !== '') {
      const w = parseWeightG(raw.weight, raw.weightUnit);
      if (w > 0) { out.weightG = w; filled.push('包装重量'); }
    }
    return { ok: errors.length === 0, errors, info: out, filled };
  }

  const CSV_DEFS = {
    ads: {
      label: '广告数据',
      fields: [
        { key: 'productSku', label: '产品 SKU', required: false, aliases: ['产品SKU', 'SKU', 'Advertised SKU', 'Advertised SKUs', '推广SKU', '推广的商品SKU', '广告SKU', '卖家SKU', 'Seller SKU', 'MSKU', 'Advertised ASIN', '推广ASIN'] },
        { key: 'date', label: '日期', required: false, aliases: ['日期', 'date', '统计日期', '开始日期', 'Start Date', '开始时间', 'End Date', '结束日期'] },
        { key: 'campaign', label: '广告活动', required: true, aliases: ['广告活动', '广告活动名称', 'Campaign Name', 'Campaign', '广告系列'] },
        { key: 'adGroup', label: '广告组', required: false, aliases: ['广告组', '广告组名称', 'Ad Group Name', 'Ad Group'] },
        { key: 'targetingType', label: '投放类型', required: false, aliases: ['投放类型', 'Targeting Type', '投放方式', '目标类型'] },
        { key: 'target', label: '投放词/ASIN', required: false, aliases: ['投放词/ASIN', '投放词或ASIN', '投放词', '投放', '投放对象', '关键词', '关键词文本', 'Keyword Text', 'Keyword', 'Targeting', 'Target', '商品投放表达式', 'Product Targeting Expression', 'Product Targeting'] },
        { key: 'matchType', label: '匹配方式', required: false, aliases: ['匹配方式', '匹配类型', 'Match Type', 'match'] },
        { key: 'searchTerm', label: '客户搜索词', required: false, aliases: ['客户搜索词', '搜索词', 'Customer Search Term', 'Search Term', '客户搜索词条'] },
        { key: 'impressions', label: '展示量', required: true, aliases: ['展示量', '曝光量', '展示次数', 'Impressions', 'impr'] },
        { key: 'clicks', label: '点击量', required: true, aliases: ['点击量', '点击次数', '点击', 'Clicks'] },
        { key: 'spend', label: '花费', required: true, aliases: ['花费', '广告花费', '支出', 'Spend', 'Cost'] },
        { key: 'orders', label: '订单数', required: true, aliases: ['7 Day Total Orders (#)', '7 Day Total Orders', '7天总订单数(#)', '7天总订单数', '7天订单', '订单数', '广告订单', '广告订单数', '订单', 'Orders', 'Attributed Orders', 'Purchases', 'purchases7d'] },
        { key: 'units', label: '销量', required: true, aliases: ['7 Day Total Units (#)', '7 Day Total Units', '7天总销量(#)', '7天总销量', '7天销量', '销量', '广告销量', '广告销售件数', '销售件数', 'Units', 'Attributed Units', 'Units Sold', 'unitsordered'] },
        { key: 'sales', label: '广告销售额', required: true, aliases: ['7 Day Total Sales', '7天总销售额', '7天广告销售额', '广告销售额', '销售额', '广告销售', 'Sales', 'Attributed Sales', 'Sales ($)', 'attributedsales'] }
      ],
      templateHeaders: ['产品SKU', '日期', '广告活动', '广告组', '投放类型', '匹配方式', '投放词/ASIN', '客户搜索词', '展示量', '点击量', '花费', '订单数', '销量', '广告销售额'],
      templateRow: (ctx) => [ctx.sku, todayISO(), 'SP-Manual-核心词-Exact', 'AG-Exact-核心词', '关键词', '精准', '3d printer nozzle', '', 1200, 8, 6.4, 1, 1, ctx.price]
    },
    business: {
      label: '业务报告（按子商品）',
      fields: [
        { key: 'date', label: '日期', required: false, aliases: ['日期', 'Date', '开始日期', 'Start Date', '统计日期'] },
        { key: 'sku', label: 'SKU', required: false, aliases: ['SKU', 'Seller SKU', 'MSKU', '卖家SKU', '商品SKU'] },
        { key: 'asin', label: 'ASIN', required: false, aliases: ['(Child) ASIN', 'Child ASIN', 'ASIN', '（子）ASIN', '子ASIN', '子商品ASIN', 'Parent ASIN', '（父）ASIN'] },
        { key: 'title', label: '商品标题', required: false, aliases: ['Title', '标题', '商品名称', '商品标题', '产品名称'] },
        { key: 'sessions', label: 'Sessions', required: true, aliases: ['Sessions – Total', 'Sessions - Total', 'Sessions Total', 'Sessions', '会话数 – 总计', '会话数', '会话次数 – 总计', '会话次数', '买家会话数', '买家访问次数', '会话'] },
        { key: 'pageViews', label: '页面浏览量', required: true, aliases: ['Page Views – Total', 'Page Views - Total', 'Page Views Total', 'Page Views', '页面浏览量 – 总计', '页面浏览量', '浏览量 – 总计', '浏览量', '页面查看次数', '页面浏览次数'] },
        { key: 'units', label: '销量', required: true, aliases: ['Units Ordered', '已订购商品数量', '已订购数量', '订购数量', '销量', 'Units'] },
        { key: 'orders', label: '订单数', required: true, aliases: ['Total Order Items', '订单商品总数', '订单数', '总订单数', 'Orders'] },
        { key: 'sales', label: '销售额', required: true, aliases: ['Ordered Product Sales', '已订购商品销售额', '销售额', 'Sales'] },
        { key: 'buyBoxPct', label: 'Buy Box 赢得率', required: false, aliases: ['Featured Offer (Buy Box) Percentage', 'Featured Offer (Buy Box) Percentage – Total', 'Buy Box Percentage', 'Buy Box 赢得率', 'Buy Box赢得率', '推荐报价百分比', '推荐报价（Buy Box）百分比', '黄金购物车赢得率', '购物车赢得率', 'Buy Box'] },
        { key: 'stock', label: '可售库存', required: false, aliases: ['可售库存', '库存', '剩余库存', '可售数量', 'Stock', 'Available', 'FBA可售库存'] }
      ],
      templateHeaders: ['日期', 'SKU', 'ASIN', '标题', 'Sessions', '页面浏览量', '销量', '订单数', '销售额', 'Buy Box赢得率', '可售库存'],
      templateRow: (ctx) => [todayISO(), ctx.sku, ctx.asin, ctx.name, 180, 252, 23, 20, ctx.priceWide, 99.5, '']
    },
    sales: {
      label: '销售数据',
      fields: [
        { key: 'date', label: '日期', required: true, aliases: ['日期', 'date', '统计日期', '开始日期', 'Start Date'] },
        { key: 'sku', label: 'SKU', required: true, aliases: ['SKU', '卖家SKU', 'MSKU', '商品SKU', 'Seller SKU'] },
        { key: 'orders', label: '订单数', required: true, aliases: ['订单数', '总订单数', '订单商品总数', 'Total Order Items', 'Orders'] },
        { key: 'units', label: '销量', required: true, aliases: ['销量', '已订购商品数量', '订购数量', 'Units Ordered', 'Units'] },
        { key: 'grossSales', label: '销售额', required: true, aliases: ['销售额', '已订购商品销售额', '毛销售额', 'Ordered Product Sales', 'Gross Sales', 'Sales'] },
        { key: 'promoDiscount', label: '促销折扣', required: false, aliases: ['促销折扣', '优惠券折扣', '促销金额', '折扣金额', 'Promo Discount', 'Coupon'] },
        { key: 'refunds', label: '退款金额', required: false, aliases: ['退款金额', '退款', 'Refunds', 'Refund Amount'] },
        { key: 'stock', label: '可售库存', required: false, aliases: ['可售库存', '库存', '剩余库存', '可售数量', 'Stock', 'Available', 'FBA可售库存'] }
      ],
      templateHeaders: ['日期', 'SKU', '订单数', '销量', '销售额', '促销折扣', '退款金额', '可售库存'],
      templateRow: (ctx) => [todayISO(), ctx.sku, 20, 23, ctx.priceWide, round(ctx.priceWide * 0.05, 2), 0, 610]
    },
    traffic: {
      label: '流量数据',
      fields: [
        { key: 'date', label: '日期', required: true, aliases: ['日期', 'date', '统计日期', '开始日期', 'Start Date'] },
        { key: 'sku', label: 'SKU', required: true, aliases: ['SKU', '卖家SKU', 'MSKU', '商品SKU', 'Seller SKU'] },
        { key: 'sessions', label: 'Sessions', required: true, aliases: ['Sessions – Total', 'Sessions', '会话数 – 总计', '会话数', '会话次数', '买家会话数', '会话'] },
        { key: 'pageViews', label: '页面浏览量', required: true, aliases: ['Page Views – Total', 'Page Views', '页面浏览量 – 总计', '页面浏览量', '浏览量', '页面查看次数'] },
        { key: 'buyBoxPct', label: 'Buy Box 赢得率', required: false, aliases: ['Buy Box 赢得率', 'Buy Box赢得率', 'BuyBox赢得率', 'Buy Box Percentage', 'Featured Offer (Buy Box) Percentage', 'buybox', '购物车赢得率', '黄金购物车', '推荐报价百分比'] }
      ],
      templateHeaders: ['日期', 'SKU', 'Sessions', '页面浏览量', 'Buy Box赢得率'],
      templateRow: (ctx) => [todayISO(), ctx.sku, 180, 252, 99.5]
    },
    products: {
      label: '产品资料（产品管理导出）',
      fields: [
        { key: 'sku', label: 'SKU', required: true, aliases: ['SKU', 'Seller SKU', 'seller-sku', 'item-sku', 'MSKU', '卖家SKU', '卖家 SKU', '商品SKU', '产品SKU', 'SKU编号', 'Merchant SKU'] },
        { key: 'asin', label: 'ASIN', required: false, aliases: ['ASIN', 'asin1', 'ASIN1', 'Child ASIN', '(Child) ASIN', '子ASIN', '商品ASIN', '产品ASIN'] },
        { key: 'name', label: '产品名称', required: false, aliases: ['产品名称', '商品名称', '品名', '标题', '商品标题', '产品标题', 'Product Name', 'product-name', 'Item Name', 'item-name', 'Title', 'Listing Title'] },
        { key: 'model', label: '型号', required: false, aliases: ['型号', '产品型号', '型号/规格', '规格', 'Model', 'Model Name', 'Model Number', 'model-name', 'model-number', 'Part Number', 'part-number', 'Manufacturer Part Number', 'manufacturer-part-number'] },
        { key: 'category', label: '产品类目', required: false, aliases: ['产品类目', '商品类目', '类目', '分类', '产品分类', '商品分类', '品类', 'Category', 'Product Category', 'Item Category', 'product-group', 'Product Group', 'Product Type', 'product-type'] },
        { key: 'price', label: '售价', required: false, aliases: ['售价', '价格', '销售价', '销售价格', '标价', '标准售价', 'Price', 'Your Price', 'your-price', 'Standard Price', 'standard-price', 'Selling Price', 'List Price', 'Sales Price', 'sales-price', 'Price (USD)'] },
        { key: 'referralPct', label: '平台佣金 %', required: false, aliases: ['平台佣金%', '平台佣金％', '佣金%', '佣金比例', '佣金率', '佣金百分比', '平台佣金比例', 'Referral Fee %', 'Referral Fee Percentage', 'Referral fee percentage', 'referral-fee-percentage'] },
        { key: 'referralFee', label: '平台佣金', required: false, aliases: ['estimated-referral-fee-per-unit', 'Referral Fee', 'Referral fee per unit', 'Referral Fee per Unit', '预计佣金', '预估佣金', '平台佣金', '销售佣金', '佣金金额', '佣金'] },
        { key: 'fbaFee', label: 'FBA 配送费', required: false, aliases: ['FBA 配送费', 'FBA配送费', 'FBA配送费用', 'FBA 费用', 'FBA费用', 'FBA费', 'FBA Fee', 'FBA Fees', 'FBA fee', 'FBA fee per unit', 'Fulfillment Fee', 'Fulfillment fee', 'Fulfillment fee per unit', 'Amazon Fulfillment Fee', 'estimated-fba-fee-per-unit', 'estimated-fba-per-unit', 'estimated-fulfillment-fee-per-unit', 'expected-fulfillment-fee-per-unit', 'Expected Fulfillment Fee per Unit', 'expected-fulfillment-fee', 'fba-fee', 'fba-fee-per-unit', 'FBA Fee per Unit', 'fulfillment-fee', '配送费', '配送费用'] },
        { key: 'feeTotal', label: '费用总计', required: false, aliases: ['estimated-fee-total', 'Estimated Fee Total', '费用总计', '预计费用总额', '预估费用总计', '预计总费用', '总费用', '费用合计'] },
        { key: 'dimensions', label: '包装尺寸', required: false, aliases: ['包装尺寸', '包装尺寸（cm）', '包装尺寸(cm)', '商品尺寸', '产品尺寸', '包裹尺寸', '尺寸', 'Package Dimensions', 'Package dimensions', 'Item Package Dimensions', 'Item Dimensions', 'Product Dimensions', 'Parcel Dimensions'] },
        { key: 'length', label: '包装长度', required: false, aliases: ['包装长度', '包装长度（cm）', '长度', '长度（cm）', '长', 'Length', 'length', 'Item Length', 'item-length', 'Package Length', 'package-length', 'longest-side', 'Longest Side'] },
        { key: 'width', label: '包装宽度', required: false, aliases: ['包装宽度', '包装宽度（cm）', '宽度', '宽度（cm）', '宽', 'Width', 'width', 'Item Width', 'item-width', 'Package Width', 'package-width', 'median-side', 'Median Side'] },
        { key: 'height', label: '包装高度', required: false, aliases: ['包装高度', '包装高度（cm）', '高度', '高度（cm）', '高', 'Height', 'height', 'Item Height', 'item-height', 'Package Height', 'package-height', 'shortest-side', 'Shortest Side'] },
        { key: 'dimUnit', label: '尺寸单位', required: false, aliases: ['尺寸单位', '长度单位', 'unit-of-dimension', 'Unit of Dimension', 'Dimension Unit', 'unit-of-length'] },
        { key: 'weight', label: '包装重量', required: false, aliases: ['包装重量', '包装重量（g）', '重量', '重量（g）', '商品重量', '产品重量', '毛重', 'Weight', 'weight', 'Item Weight', 'item-weight', 'Package Weight', 'package-weight', 'Item Package Weight', 'item-package-weight', 'Unit Weight'] },
        { key: 'weightUnit', label: '重量单位', required: false, aliases: ['重量单位', 'unit-of-weight', 'Unit of Weight', 'Weight Unit', 'weight-unit'] },
        { key: 'openDate', label: '上架日期', required: false, aliases: ['上架日期', '开售日期', '上线日期', 'open-date', 'Open Date', 'Launch Date', 'launchDate'] }
      ],
      templateHeaders: ['SKU', 'ASIN', '产品名称', '型号', '产品类目', '售价', '平台佣金%', 'FBA 配送费', '包装长度（cm）', '包装宽度（cm）', '包装高度（cm）', '包装重量（g）', '上架日期'],
      templateRow: (ctx) => [ctx.sku, ctx.asin || 'B0XXXXXXXX', ctx.name, 'HS-04-5P', '3D 打印机配件', ctx.price, 15, 4.6, 12, 8, 2.5, 85, todayISO()]
    },
    inbound: {
      label: '批量入库（在途批次）',
      fields: [
        { key: 'asin', label: 'ASIN', required: false, aliases: ['ASIN', 'asin1', 'ASIN1', 'Child ASIN', '(Child) ASIN', '子ASIN', '商品ASIN', '产品ASIN', 'Amazon ASIN'] },
        { key: 'sku', label: 'SKU', required: false, aliases: ['SKU', 'Seller SKU', 'seller-sku', 'item-sku', 'MSKU', '卖家SKU', '卖家 SKU', '商品SKU', '产品SKU', 'SKU编号', 'Merchant SKU'] },
        { key: 'qty', label: '在途数量', required: true, aliases: ['在途数量', '在途数量（件）', '在途件数', '在途库存', '在途', '入库数量', '批量入库数量', '补货数量', '数量', '件数', 'qty', 'quantity', 'in-transit-quantity', 'in-transit-qty', 'in-transit', 'inbound-qty', 'inbound-quantity', 'inbound'] },
        { key: 'etaDate', label: '预计到仓日期', required: false, aliases: ['预计到仓日期', '预计到仓', '到仓日期', '预计到达日期', '预计到货日期', '到货日期', 'ETA', 'eta-date', 'arrival-date', 'arrive-date', 'expected-arrival'] },
        { key: 'shipDate', label: '下单日期', required: false, aliases: ['下单日期', '发货日期', '出货日期', 'ship-date', 'order-date', 'shipped-date'] },
        { key: 'status', label: '批次状态', required: false, aliases: ['批次状态', '状态', 'status'] },
        { key: 'note', label: '备注', required: false, aliases: ['备注', '说明', '批次备注', 'note', 'remark', 'memo', 'comment'] }
      ],
      templateHeaders: ['ASIN', '在途数量', '预计到仓日期', '备注'],
      templateRow: (ctx) => [ctx.asin || 'B0XXXXXXXX', 600, ctx.etaDate, '头程海运 · 批次 #1']
    },
    stock: {
      label: 'Amazon 库存表（在库数量）',
      fields: [
        { key: 'sku', label: 'SKU', required: false, aliases: ['SKU', 'Seller SKU', 'seller-sku', 'item-sku', 'MSKU', '卖家SKU', '卖家 SKU', '商品SKU', '产品SKU', 'SKU编号', 'Merchant SKU'] },
        { key: 'asin', label: 'ASIN', required: false, aliases: ['ASIN', 'asin1', 'ASIN1', 'Child ASIN', '(Child) ASIN', '子ASIN', '商品ASIN', '产品ASIN', 'Amazon ASIN'] },
        { key: 'fulfillable', label: 'FBA 可售数量', required: false, aliases: ['afn-fulfillable-quantity', 'FBA可售数量', 'FBA 可售数量', '可售数量', '可售库存', '可配送数量', '可售', 'fulfillable', 'fulfillable-quantity', 'available', 'available-quantity', 'afn-fulfillable'] },
        { key: 'reserved', label: 'FBA 预留数量', required: false, aliases: ['afn-reserved-quantity', 'FBA预留数量', 'FBA 预留数量', '预留数量', '预留', 'reserved', 'reserved-quantity', 'afn-reserved', '待调仓数量'] },
        { key: 'unsellable', label: 'FBA 不可售数量', required: false, aliases: ['afn-unsellable-quantity', 'FBA不可售数量', 'FBA 不可售数量', '不可售数量', '不可售', 'unsellable', 'unsellable-quantity', 'afn-unsellable'] },
        { key: 'total', label: 'FBA 总数量', required: false, aliases: ['afn-total-quantity', 'FBA总数量', 'FBA 总数量', '总数量', 'FBA库存', 'FBA 库存', '库存总数', 'total-quantity', 'afn-total', 'afn-quantity'] },
        { key: 'inboundWorking', label: '入库中（处理中）', required: false, aliases: ['afn-inbound-working-quantity', 'afn-inbound-quantity', '入库中数量', '入库中', '入库中（处理中）', '入库中-处理中', 'afn-inbound'] },
        { key: 'inboundShipped', label: '入库中（已发货）', required: false, aliases: ['afn-inbound-shipped-quantity', 'afn-inbound-quantity', '入库中数量', '入库中', '入库中（已发货）', '入库中-已发货'] },
        { key: 'inboundReceiving', label: '入库中（接收中）', required: false, aliases: ['afn-inbound-receiving-quantity', 'afn-inbound-quantity', '入库中数量', '入库中', '入库中（接收中）', '入库中-接收中'] },
        { key: 'qty', label: '在库数量', required: false, aliases: ['在库数量', '库存数量', '在库库存', '在库', '库存', '可用库存', '实际库存', '现有库存', 'on-hand', 'onhand', 'stock-qty', 'fba-stock'] },
        { key: 'date', label: '库存日期', required: false, aliases: ['库存日期', '数据日期', '报告日期', '日期', 'date', 'snapshot-date', 'report-date'] }
      ],
      templateHeaders: ['SKU', 'ASIN', '在库数量', '库存日期'],
      templateRow: (ctx) => [ctx.sku, ctx.asin || 'B0XXXXXXXX', 610, todayISO()]
    }
  };

  function matchColumns(def, rawHeaders) {
    const headers = rawHeaders.map(normHeader);
    const colIndex = {};
    def.fields.forEach((f) => {
      const aliasSet = new Set(f.aliases.map(normHeader));
      const idx = headers.findIndex((h) => h && aliasSet.has(h));
      if (idx >= 0) colIndex[f.key] = idx;
    });
    return { headers, colIndex };
  }

  function adKey(r) {
    return [r.productId || '', r.date, r.campaign || '', r.adGroup || '', r.targetingType || '', r.target || '', r.matchType || '', r.searchTerm || ''].join('|').toLowerCase();
  }
  function salesKey(r) {
    return `${r.productId || ''}|${r.date}|${String(r.sku || '').toLowerCase()}`;
  }
  function trafficKey(r) { return salesKey(r); }

  function validateAdRecord(input) {
    const errors = [];
    const date = normalizeDate(input.date);
    if (!date) errors.push('日期格式无效（推荐 YYYY-MM-DD）');
    const campaign = String(input.campaign == null ? '' : input.campaign).trim();
    if (!campaign) errors.push('广告活动不能为空');
    const target = String(input.target == null ? '' : input.target).trim();
    if (!target) errors.push('投放词/ASIN 不能为空');
    const adGroup = String(input.adGroup == null ? '' : input.adGroup).trim();
    const searchTerm = String(input.searchTerm == null ? '' : input.searchTerm).trim();
    const targetingType = normalizeTargetingType(input.targetingType, input.matchType);
    const matchType = normalizeMatchType(input.matchType, targetingType);

    const nums = {}, labels = { impressions: '展示量', clicks: '点击量', spend: '花费', orders: '订单数', units: '销量', sales: '广告销售额' };
    ['impressions', 'clicks', 'spend', 'orders', 'units', 'sales'].forEach((k) => {
      const raw = input[k];
      if (raw === '' || raw == null) { errors.push(`${labels[k]}不能为空`); nums[k] = NaN; return; }
      const n = parseNumber(raw);
      if (!Number.isFinite(n)) { errors.push(`${labels[k]}必须为数字`); nums[k] = NaN; return; }
      if (n < 0) errors.push(`${labels[k]}不能为负数`);
      if (['impressions', 'clicks', 'orders', 'units'].includes(k) && !Number.isInteger(n)) errors.push(`${labels[k]}应为整数`);
      nums[k] = n;
    });
    if (Object.values(nums).every(Number.isFinite)) {
      if (nums.clicks > nums.impressions) errors.push('点击量不能大于展示量');
      if (nums.orders > nums.clicks) errors.push('订单数不能大于点击量');
      if (nums.units < nums.orders) errors.push('销量不能小于订单数');
      if (nums.orders === 0 && (nums.units > 0 || nums.sales > 0)) errors.push('0 订单时销量与广告销售额应为 0');
      if (nums.orders > 0 && nums.sales <= 0) errors.push('有订单时广告销售额应大于 0');
      if (nums.clicks === 0 && nums.spend > 0) errors.push('0 点击时花费应为 0');
      if (nums.clicks > 0 && nums.spend === 0) errors.push('有点击时花费应大于 0');
      if (nums.units === 0 && nums.sales > 0) errors.push('销量为 0 时广告销售额应为 0');
    }
    const uniqueErrors = Array.from(new Set(errors));
    return {
      ok: uniqueErrors.length === 0,
      errors: uniqueErrors,
      record: {
        id: input.id || uid('ad'),
        productId: input.productId || '',
        date: date || String(input.date || ''),
        campaign, adGroup, targetingType, target, matchType, searchTerm,
        impressions: toNum(nums.impressions), clicks: toNum(nums.clicks), spend: round(toNum(nums.spend), 2),
        orders: toNum(nums.orders), units: toNum(nums.units), sales: round(toNum(nums.sales), 2)
      }
    };
  }

  function validateSalesRecord(input) {
    const errors = [];
    const date = normalizeDate(input.date);
    if (!date) errors.push('日期格式无效（推荐 YYYY-MM-DD）');
    const sku = String(input.sku == null ? '' : input.sku).trim();
    if (!sku) errors.push('SKU 不能为空');
    const defs = [
      ['orders', '订单数', true, true], ['units', '销量', true, true], ['grossSales', '销售额', true, false],
      ['promoDiscount', '促销折扣', false, false], ['refunds', '退款金额', false, false], ['stock', '可售库存', false, true]
    ];
    const nums = {};
    defs.forEach(([key, label, required, integer]) => {
      const raw = input[key];
      if (raw === '' || raw == null) {
        if (required) { errors.push(`${label}不能为空`); nums[key] = NaN; }
        else nums[key] = key === 'stock' ? null : 0;
        return;
      }
      const n = parseNumber(raw);
      if (!Number.isFinite(n)) { errors.push(`${label}必须为数字`); nums[key] = NaN; return; }
      if (n < 0) errors.push(`${label}不能为负数`);
      if (integer && !Number.isInteger(n)) errors.push(`${label}应为整数`);
      nums[key] = n;
    });
    if (['orders', 'units', 'grossSales', 'promoDiscount', 'refunds'].every((k) => Number.isFinite(nums[k])) && (nums.stock === null || Number.isFinite(nums.stock))) {
      if (nums.orders > nums.units) errors.push('订单数不能大于销量');
      if (nums.units > 0 && nums.grossSales <= 0) errors.push('有销量时销售额应大于 0');
      if (nums.units === 0 && nums.grossSales > 0) errors.push('销量为 0 时销售额应为 0');
      if (nums.promoDiscount > nums.grossSales) errors.push('促销折扣不能大于销售额');
    }
    const uniqueErrors = Array.from(new Set(errors));
    return {
      ok: uniqueErrors.length === 0, errors: uniqueErrors,
      record: {
        id: input.id || uid('sale'), productId: input.productId || '',
        date: date || String(input.date || ''), sku,
        orders: toNum(nums.orders), units: toNum(nums.units), grossSales: round(toNum(nums.grossSales), 2),
        promoDiscount: round(toNum(nums.promoDiscount), 2), refunds: round(toNum(nums.refunds), 2),
        stock: nums.stock === null || nums.stock == null ? null : round(nums.stock, 2)
      }
    };
  }

  function validateTrafficRecord(input) {
    const errors = [];
    const date = normalizeDate(input.date);
    if (!date) errors.push('日期格式无效（推荐 YYYY-MM-DD）');
    const sku = String(input.sku == null ? '' : input.sku).trim();
    if (!sku) errors.push('SKU 不能为空');
    const nums = {}, defs = [['sessions', 'Sessions', true, true], ['pageViews', '页面浏览量', true, true], ['buyBoxPct', 'Buy Box 赢得率', false, false]];
    defs.forEach(([key, label, required, integer]) => {
      const raw = input[key];
      if (raw === '' || raw == null) {
        if (required) { errors.push(`${label}不能为空`); nums[key] = NaN; }
        else nums[key] = null;
        return;
      }
      const n = parseNumber(raw);
      if (!Number.isFinite(n)) { errors.push(`${label}必须为数字`); nums[key] = NaN; return; }
      if (n < 0) errors.push(`${label}不能为负数`);
      if (integer && !Number.isInteger(n)) errors.push(`${label}应为整数`);
      nums[key] = n;
    });
    if (Number.isFinite(nums.sessions) && Number.isFinite(nums.pageViews)) {
      if (nums.buyBoxPct != null && Number.isFinite(nums.buyBoxPct) && nums.buyBoxPct > 100) errors.push('Buy Box 赢得率不能超过 100%');
      if (nums.sessions > nums.pageViews) errors.push('Sessions 不应大于页面浏览量');
    }
    const uniqueErrors = Array.from(new Set(errors));
    return {
      ok: uniqueErrors.length === 0, errors: uniqueErrors,
      record: {
        id: input.id || uid('traffic'), productId: input.productId || '',
        date: date || String(input.date || ''), sku,
        sessions: toNum(nums.sessions), pageViews: toNum(nums.pageViews),
        buyBoxPct: nums.buyBoxPct === null || nums.buyBoxPct == null ? null : round(nums.buyBoxPct, 1)
      }
    };
  }

  function detectDelimiter(s) {
    const firstLine = s.split(/\r?\n/).find((ln) => ln.trim() !== '') || '';
    const counts = { ',': 0, '\t': 0, ';': 0 };
    let inQ = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQ = !inQ;
      else if (!inQ && counts[ch] != null) counts[ch]++;
    }
    let best = ',', max = counts[','];
    ['\t', ';'].forEach((d) => { if (counts[d] > max) { best = d; max = counts[d]; } });
    return best;
  }

  function parseCSV(text) {
    if (text == null) return [];
    let s = String(text);
    if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
    const delim = detectDelimiter(s);
    const rows = [];
    let row = [], cur = '', inQ = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
        } else cur += ch;
      } else if (ch === '"' && cur === '') {
        inQ = true;
      } else if (ch === delim) {
        row.push(cur); cur = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && s[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.some((c) => String(c).trim() !== '')) rows.push(row);
        row = [];
      } else {
        cur += ch;
      }
    }
    if (cur !== '' || row.length) {
      row.push(cur);
      if (row.some((c) => String(c).trim() !== '')) rows.push(row);
    }
    return rows;
  }

  function optionalNumber(v) {
    if (v == null) return null;
    const s = String(v).trim();
    if (!s) return null;
    const n = parseNumber(s);
    return Number.isFinite(n) ? n : null;
  }
  function optionalPercent(v) {
    if (v == null) return null;
    const s = String(v).trim();
    if (!s) return null;
    const hasPct = /%/.test(s);
    const n = parseNumber(s);
    if (!Number.isFinite(n)) return null;
    if (!hasPct && n > 0 && n <= 1) return round(n * 100, 2);
    return n;
  }
  function clipText(s, n) {
    s = String(s == null ? '' : s).trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function parseImport(type, text, opts) {
    opts = opts || {};
    const def = CSV_DEFS[type];
    const base = { type, valid: [], trafficValid: [], validCount: 0, errors: [], skipped: 0, autoProducts: [], mapping: [], headers: [], mapped: [], defaulted: [] };
    if (!def) return Object.assign(base, { ok: false, fatal: '未知的数据类型', total: 0 });
    const matrix = parseCSV(text);
    if (matrix.length < 2) {
      return Object.assign(base, { ok: false, fatal: matrix.length === 0 ? '文件为空或无法解析' : 'CSV 只有表头，没有数据行', total: 0 });
    }
    const rawHeaders = matrix[0].map((h) => String(h == null ? '' : h).replace(/^\uFEFF/, '').trim());
    const { colIndex } = matchColumns(def, rawHeaders);
    if (type === 'products' && colIndex.referralPct != null) {
      // Header text decides whether a "佣金" column is a rate (%) or a per-unit amount.
      const rawRateHeader = String(rawHeaders[colIndex.referralPct] || '');
      if (/[%％]|比例|率|percent/i.test(rawRateHeader)) {
        if (colIndex.referralFee === colIndex.referralPct) delete colIndex.referralFee;
      } else {
        if (colIndex.referralFee == null || colIndex.referralFee === colIndex.referralPct) colIndex.referralFee = colIndex.referralPct;
        delete colIndex.referralPct;
      }
    }
    base.headers = rawHeaders;
    const missingHeaders = [];
    def.fields.forEach((f) => { if (f.required && colIndex[f.key] == null) missingHeaders.push(f.label); });
    if (type === 'business' && colIndex.sku == null && colIndex.asin == null) missingHeaders.push('SKU 或 ASIN');
    if ((type === 'inbound' || type === 'stock') && colIndex.sku == null && colIndex.asin == null) missingHeaders.push(type === 'inbound' ? 'ASIN（或 SKU）' : 'SKU（或 ASIN）');
    if (type === 'stock' && colIndex.fulfillable == null && colIndex.total == null && colIndex.qty == null) missingHeaders.push('库存数量（如 afn-fulfillable-quantity / 可售数量 / 在库数量）');
    const reportDate = normalizeDate(opts.reportDate);
    base.mapped = def.fields.filter((f) => colIndex[f.key] != null).map((f) => f.label);
    base.defaulted = def.fields.filter((f) => !f.required && colIndex[f.key] == null && ['productSku', 'stock', 'buyBoxPct', 'promoDiscount', 'refunds', 'target', 'searchTerm'].includes(f.key)).map((f) => f.label);
    if (missingHeaders.length) {
      return Object.assign(base, { ok: false, fatal: `缺少必需列：${missingHeaders.join('、')}。请确认上传的是对应报表，或下载模板并保留表头。`, total: 0 });
    }
    if (type === 'products' && base.mapped.length < 2) {
      return Object.assign(base, { ok: false, fatal: '只识别到 SKU 列：请确认上传的是 Amazon「产品管理 / 管理库存 / 费用预览」导出的 CSV（还需包含 售价、FBA 配送费、包装尺寸、重量、产品名称 等列中的至少一列）。', total: 0 });
    }
    if (type === 'business' && colIndex.date == null && !reportDate) {
      return Object.assign(base, { ok: false, fatal: 'Amazon 业务报告（按子商品）默认不含日期列：请在上方选择「报告日期」（通常为昨天），再查看预览。', total: 0 });
    }
    if (type === 'ads' && colIndex.date == null && !reportDate) {
      return Object.assign(base, { ok: false, fatal: '这份广告报表没有日期列（Amazon 搜索词报告常见）：请在上方选择「报表日期」（该报表统计的那一天 / 区间结束日），再查看预览。', total: 0 });
    }

    const products = (opts.products || []).filter((p) => p && p.id);
    const productBox = { products, sales: opts.sales || [] };
    const defaultPid = resolveProductId(productBox, opts.defaultProductId);
    const autoProducts = [];
    const mapCount = {};

    function findProduct(val) {
      const s = String(val == null ? '' : val).trim().toLowerCase();
      if (!s) return null;
      return products.find((p) => String(p.sku || '').trim().toLowerCase() === s)
        || products.find((p) => String(p.asin || '').trim().toLowerCase() === s)
        || null;
    }
    function findOrCreate(keyVal, meta) {
      const s = String(keyVal == null ? '' : keyVal).trim();
      if (!s) return null;
      const hit = findProduct(s);
      if (hit) return hit;
      meta = meta || {};
      const isAsin = /^b[0-9a-z]{9}$/i.test(s);
      const sku = String(meta.sku || '').trim() || s;
      const asin = String(meta.asin || '').trim() || (isAsin ? s.toUpperCase() : '');
      const name = clipText(meta.name, 60) || clipText(sku || s, 40);
      const p = {
        id: uid('prod'),
        name,
        shortName: clipText(name, 22),
        model: '', category: '',
        asin, sku,
        launchDate: normalizeDate(meta.date) || todayISO(),
        economics: {
          price: meta.price > 0 ? round(meta.price, 2) : 0,
          couponPct: 0, referralPct: 15, fbaFee: 0,
          purchaseCost: 0, packagingCost: 0, firstLegCost: 0, otherCost: 0,
          lengthCm: 0, widthCm: 0, heightCm: 0, weightG: 0
        },
        stockManual: null
      };
      products.push(p);
      autoProducts.push({ product: p, reason: meta.reason || 'auto' });
      return p;
    }
    function cellVal(cells, key) {
      const idx = colIndex[key];
      if (idx == null) return '';
      const v = cells[idx];
      return v == null ? '' : String(v).trim();
    }
    function bump(pid) { mapCount[pid] = (mapCount[pid] || 0) + 1; }

    const valid = [], trafficValid = [], errors = [];
    const dataRows = matrix.slice(1);
    const SKIP_LABELS = ['总计', '合计', '汇总', '总和', 'total', 'totals', 'grand total', 'grandtotal', 'total:'];

    if (type === 'products') {
      const pool = products.slice();
      const pRows = [], pErrors = [], seenSku = {}, seenPid = {};
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const sku = String(raw.sku || '').trim();
        const lowSku = sku.toLowerCase();
        if (!sku) {
          if (cells.some((c) => String(c == null ? '' : c).trim() !== '')) pErrors.push({ row: rowNo, message: 'SKU 不能为空（产品管理文件通常每个 SKU 一行）' });
          return;
        }
        if (SKIP_LABELS.includes(lowSku)) { base.skipped++; return; }
        if (seenSku[lowSku]) { pErrors.push({ row: rowNo, message: `SKU「${sku}」在文件内重复（首次出现在第 ${seenSku[lowSku]} 行）` }); return; }
        seenSku[lowSku] = rowNo;
        const parsed = parseProductInfo(raw);
        if (!parsed.ok) { pErrors.push({ row: rowNo, message: parsed.errors.join('；') }); return; }
        const f = parsed.info;
        const asinLow = f.asin.toLowerCase();
        const hit = pool.find((p) => String(p.sku || '').trim().toLowerCase() === lowSku)
          || (asinLow ? pool.find((p) => String(p.asin || '').trim().toLowerCase() === asinLow) : null);
        if (hit) {
          if (seenPid[hit.id]) { pErrors.push({ row: rowNo, message: `SKU「${sku}」与第 ${seenPid[hit.id]} 行指向产品库中同一个产品「${hit.name}」，已跳过` }); return; }
          seenPid[hit.id] = rowNo;
          const curE = hit.economics || {};
          const basic = {}, econ = {}, changes = [];
          if (f.name && f.name !== hit.name) {
            basic.name = f.name;
            if (!hit.shortName || hit.shortName === clipText(hit.name, 24)) basic.shortName = clipText(f.name, 24);
            changes.push('名称');
          }
          if (f.asin && f.asin !== hit.asin) { basic.asin = f.asin; changes.push('ASIN'); }
          if (f.model && f.model !== hit.model) { basic.model = f.model; changes.push('型号'); }
          if (f.category && f.category !== hit.category) { basic.category = f.category; changes.push('类目'); }
          if (f.price > 0 && f.price !== toNum(curE.price)) { econ.price = f.price; changes.push('售价'); }
          if (f.fbaFee > 0 && f.fbaFee !== toNum(curE.fbaFee)) { econ.fbaFee = f.fbaFee; changes.push('FBA 配送费'); }
          if (f.referralPct != null && f.referralPct !== toNum(curE.referralPct)) { econ.referralPct = f.referralPct; changes.push('平台佣金%'); }
          if (f.lengthCm > 0 && f.lengthCm !== toNum(curE.lengthCm)) { econ.lengthCm = f.lengthCm; changes.push('包装尺寸'); }
          if (f.widthCm > 0 && f.widthCm !== toNum(curE.widthCm)) { econ.widthCm = f.widthCm; if (changes.indexOf('包装尺寸') < 0) changes.push('包装尺寸'); }
          if (f.heightCm > 0 && f.heightCm !== toNum(curE.heightCm)) { econ.heightCm = f.heightCm; if (changes.indexOf('包装尺寸') < 0) changes.push('包装尺寸'); }
          if (f.weightG > 0 && f.weightG !== toNum(curE.weightG)) { econ.weightG = f.weightG; changes.push('包装重量'); }
          pRows.push({
            row: rowNo, action: 'update', productId: hit.id, sku: hit.sku || sku, asin: f.asin || hit.asin || '',
            name: basic.name || hit.name, model: f.model || hit.model || '', category: f.category || hit.category || '',
            price: econ.price != null ? econ.price : toNum(curE.price),
            fbaFee: econ.fbaFee != null ? econ.fbaFee : toNum(curE.fbaFee),
            lengthCm: econ.lengthCm != null ? econ.lengthCm : toNum(curE.lengthCm),
            widthCm: econ.widthCm != null ? econ.widthCm : toNum(curE.widthCm),
            heightCm: econ.heightCm != null ? econ.heightCm : toNum(curE.heightCm),
            weightG: econ.weightG != null ? econ.weightG : toNum(curE.weightG),
            filled: parsed.filled, changes, fields: { basic, econ }
          });
        } else {
          const newName = clipText(f.name || sku, 80) || sku;
          const p = {
            id: uid('prod'),
            name: newName,
            shortName: clipText(newName, 24) || newName,
            model: f.model || '', category: f.category || '',
            asin: f.asin || '', sku,
            launchDate: f.openDate || todayISO(),
            economics: {
              price: f.price > 0 ? f.price : 0,
              couponPct: 0,
              referralPct: f.referralPct != null ? f.referralPct : 15,
              fbaFee: f.fbaFee > 0 ? f.fbaFee : 0,
              purchaseCost: 0, packagingCost: 0, firstLegCost: 0, otherCost: 0,
              lengthCm: f.lengthCm || 0, widthCm: f.widthCm || 0, heightCm: f.heightCm || 0, weightG: f.weightG || 0
            },
            stockManual: null
          };
          pool.push(p);
          autoProducts.push({ product: p, reason: 'products' });
          pRows.push({
            row: rowNo, action: 'create', product: p, sku, asin: p.asin, name: newName, model: p.model, category: p.category,
            price: p.economics.price, fbaFee: p.economics.fbaFee,
            lengthCm: p.economics.lengthCm, widthCm: p.economics.widthCm, heightCm: p.economics.heightCm, weightG: p.economics.weightG,
            filled: parsed.filled, changes: [], fields: { basic: {}, econ: {} }
          });
        }
      });
      const newCount = pRows.filter((r) => r.action === 'create').length;
      const ok = pRows.length > 0;
      return Object.assign(base, {
        ok, fatal: ok ? null : '没有可导入的产品行，请检查下方错误提示。',
        total: dataRows.length, valid: [], trafficValid: [], validCount: pRows.length,
        productRows: pRows, newCount, updateCount: pRows.length - newCount,
        errors: pErrors, skipped: base.skipped, autoProducts
      });
    }

    if (type === 'inbound') {
      const today = normalizeDate(opts.today) || todayISO();
      const leadDays = toNum((opts.rules || {}).restockLeadDays, 14);
      const shipPool = (opts.shipments || []).filter((s) => s && s.source === 'inbound' && s.status !== 'arrived');
      const usedIds = new Set();
      const seenKey = {};
      const rowsOut = [], inErrors = [];
      const findShip = (pid, eta, status, useEta) => {
        const cands = shipPool.filter((s) => s.productId === pid && s.status === status && !usedIds.has(s.id))
          .sort((a, b) => String(a.etaDate || '').localeCompare(String(b.etaDate || '')) || String(a.id).localeCompare(String(b.id)));
        if (!cands.length) return null;
        if (useEta) return cands.find((s) => normalizeDate(s.etaDate) === eta) || null;
        return cands[0];
      };
      const IN_PLAN = ['计划中', '计划', 'plan', 'planned', '待发货'];
      const IN_SHIPPED = ['在途', '已发货', 'shipped', 'in-transit', 'in transit', 'intransit', 'shipping', 'transit'];
      const IN_ARRIVED = ['已到仓', '到仓', '已入库', 'arrived', 'received'];
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const asinRaw = String(raw.asin || '').trim();
        const skuRaw = String(raw.sku || '').trim();
        if (!asinRaw && !skuRaw) {
          if (cells.some((c) => String(c == null ? '' : c).trim() !== '')) inErrors.push({ row: rowNo, message: 'ASIN 不能为空（也可以填写产品库里的 SKU）' });
          return;
        }
        if (SKIP_LABELS.includes((asinRaw || skuRaw).toLowerCase())) { base.skipped++; return; }
        const product = (asinRaw ? findProduct(asinRaw) : null) || (skuRaw ? findProduct(skuRaw) : null);
        if (!product) {
          const what = [asinRaw ? `ASIN「${asinRaw}」` : '', skuRaw ? `SKU「${skuRaw}」` : ''].filter(Boolean).join(' / ');
          inErrors.push({ row: rowNo, message: `未在产品库找到 ${what}：请先到「产品库」新增产品，或导入产品资料后再试` });
          return;
        }
        const qtyRaw = String(raw.qty == null ? '' : raw.qty).trim();
        if (!qtyRaw) { inErrors.push({ row: rowNo, message: '在途数量不能为空' }); return; }
        const qtyN = parseNumber(qtyRaw);
        if (!Number.isFinite(qtyN)) { inErrors.push({ row: rowNo, message: `在途数量「${qtyRaw}」必须为数字` }); return; }
        if (qtyN < 0) { inErrors.push({ row: rowNo, message: '在途数量不能为负数' }); return; }
        if (!Number.isInteger(qtyN)) { inErrors.push({ row: rowNo, message: '在途数量应为整数' }); return; }
        const etaRaw = String(raw.etaDate || '').trim();
        let etaIn = null;
        if (etaRaw) {
          etaIn = normalizeDate(etaRaw);
          if (!etaIn) { inErrors.push({ row: rowNo, message: `预计到仓日期「${etaRaw}」格式无效，请用 2026-12-30 这类日期` }); return; }
        }
        const shipRaw = String(raw.shipDate || '').trim();
        let shipIn = null;
        if (shipRaw) {
          shipIn = normalizeDate(shipRaw);
          if (!shipIn) { inErrors.push({ row: rowNo, message: `下单日期「${shipRaw}」格式无效，请用 2026-12-20 这类日期` }); return; }
        }
        const stRaw = String(raw.status || '').trim().toLowerCase();
        let status = 'shipped';
        if (!stRaw || IN_SHIPPED.includes(stRaw)) status = 'shipped';
        else if (IN_PLAN.includes(stRaw)) status = 'plan';
        else if (IN_ARRIVED.includes(stRaw)) { inErrors.push({ row: rowNo, message: '该行状态为「已到仓」：到仓数量请用「Amazon 库存表」导入在库，或在批次列表点「标记到仓」' }); return; }
        else { inErrors.push({ row: rowNo, message: `无法识别的批次状态「${raw.status}」：仅支持 在途（默认）或 计划中` }); return; }
        const noteRaw = clipText(raw.note, 80);
        const ex = findShip(product.id, etaIn, status, !!etaIn);
        if (qtyN === 0) {
          if (!ex) { inErrors.push({ row: rowNo, message: '在途数量填 0 只能用于清除已存在的「批量入库」在途批次，但该产品没有匹配的批次（可填写预计到仓日期指定批次）' }); return; }
          usedIds.add(ex.id);
          rowsOut.push({ row: rowNo, action: 'remove', prevId: ex.id, productId: product.id, sku: product.sku || skuRaw, asin: product.asin || asinRaw, name: product.name, qty: 0, prevQty: toNum(ex.qty), shipDate: ex.shipDate, etaDate: ex.etaDate, status: ex.status, note: ex.note || '', unchanged: false, etaAuto: false, shipAuto: false });
          return;
        }
        const dupKey = `${product.id}|${etaIn || ''}|${status}`;
        if (seenKey[dupKey]) { inErrors.push({ row: rowNo, message: `ASIN「${asinRaw || skuRaw}」与第 ${seenKey[dupKey]} 行重复（同一产品、同一预计到仓日期与状态），已跳过` }); return; }
        let action = 'create', prevId = null, prevQty = null, unchanged = false, etaDate, shipDate, note;
        if (ex) {
          action = 'update'; prevId = ex.id; prevQty = toNum(ex.qty);
          etaDate = etaIn || normalizeDate(ex.etaDate) || addDays(today, leadDays);
          shipDate = shipIn || normalizeDate(ex.shipDate) || (etaDate < today ? etaDate : today);
          note = noteRaw || ex.note || '批量入库';
          unchanged = qtyN === prevQty && status === ex.status && etaDate === normalizeDate(ex.etaDate) && shipDate === normalizeDate(ex.shipDate) && note === String(ex.note || '');
        } else {
          etaDate = etaIn || addDays(today, leadDays);
          shipDate = shipIn || (etaDate < today ? etaDate : today);
          note = noteRaw || '批量入库';
        }
        if (shipDate && etaDate && etaDate < shipDate) { inErrors.push({ row: rowNo, message: `预计到仓日期 ${etaDate} 不能早于下单日期 ${shipDate}` }); return; }
        seenKey[dupKey] = rowNo;
        rowsOut.push({ row: rowNo, action, prevId, productId: product.id, sku: product.sku || skuRaw, asin: product.asin || asinRaw, name: product.name, qty: qtyN, prevQty, shipDate, etaDate, status, note, unchanged, etaAuto: !etaRaw, shipAuto: !shipRaw });
      });
      const newCount = rowsOut.filter((r) => r.action === 'create').length;
      const removeCount = rowsOut.filter((r) => r.action === 'remove').length;
      const sameCount = rowsOut.filter((r) => r.action === 'update' && r.unchanged).length;
      const changeCount = rowsOut.filter((r) => r.action === 'update' && !r.unchanged).length;
      const autoFields = [];
      if (colIndex.etaDate == null) autoFields.push(`预计到仓日期（今天 + 头程 ${leadDays} 天）`);
      if (colIndex.shipDate == null) autoFields.push('下单日期（今天）');
      if (colIndex.status == null) autoFields.push('批次状态（在途）');
      if (colIndex.note == null) autoFields.push('备注（批量入库）');
      const ok = rowsOut.length > 0;
      return Object.assign(base, {
        ok, fatal: ok ? null : '没有可导入的在途批次，请检查下方错误提示。',
        total: dataRows.length, valid: [], trafficValid: [], validCount: rowsOut.length,
        inboundRows: rowsOut, newCount, changeCount, sameCount, removeCount,
        autoFields, errors: inErrors, skipped: base.skipped, autoProducts: []
      });
    }

    if (type === 'stock') {
      const stockDateDefault = reportDate || todayISO();
      const inboundIdxs = Array.from(new Set(['inboundWorking', 'inboundShipped', 'inboundReceiving'].map((k) => colIndex[k]).filter((i) => i != null)));
      const numCell = (cells, key) => {
        const idx = colIndex[key];
        if (idx == null) return { has: false, n: 0, bad: '' };
        const s = String(cells[idx] == null ? '' : cells[idx]).trim();
        if (!s) return { has: true, n: 0, bad: '' };
        const n = parseNumber(s);
        if (!Number.isFinite(n)) return { has: true, n: NaN, bad: s };
        return { has: true, n, bad: '' };
      };
      const sRows = [], sErrors = [], seenPid = {};
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const skuRaw = String(raw.sku || '').trim();
        const asinRaw = String(raw.asin || '').trim();
        if (!skuRaw && !asinRaw) {
          if (cells.some((c) => String(c == null ? '' : c).trim() !== '')) sErrors.push({ row: rowNo, message: '缺少 SKU / ASIN，无法匹配产品' });
          return;
        }
        if (SKIP_LABELS.includes((skuRaw || asinRaw).toLowerCase())) { base.skipped++; return; }
        const bySku = skuRaw ? products.find((p) => String(p.sku || '').trim().toLowerCase() === skuRaw.toLowerCase()) : null;
        const product = bySku || (asinRaw ? products.find((p) => String(p.asin || '').trim().toLowerCase() === asinRaw.toLowerCase()) : null);
        if (!product) {
          const what = [skuRaw ? `SKU「${skuRaw}」` : '', asinRaw ? `ASIN「${asinRaw}」` : ''].filter(Boolean).join(' / ');
          sErrors.push({ row: rowNo, message: `未在产品库找到 ${what}：请先到「产品库」新增产品或导入产品资料` });
          return;
        }
        if (seenPid[product.id]) {
          sErrors.push({ row: rowNo, message: `产品「${product.name}」在第 ${seenPid[product.id]} 行已出现（同一 SKU 多条记录会重复计数），本行已跳过` });
          return;
        }
        const ful = numCell(cells, 'fulfillable');
        const resv = numCell(cells, 'reserved');
        const tot = numCell(cells, 'total');
        const uns = numCell(cells, 'unsellable');
        const gen = numCell(cells, 'qty');
        const badOne = [ful, resv, tot, uns, gen].find((x) => x.bad);
        if (badOne) { sErrors.push({ row: rowNo, message: `库存数量「${badOne.bad}」不是有效数字` }); return; }
        let inSum = 0, inBad = '';
        inboundIdxs.forEach((idx) => {
          const s = String(cells[idx] == null ? '' : cells[idx]).trim();
          if (!s) return;
          const n = parseNumber(s);
          if (!Number.isFinite(n)) { inBad = s; return; }
          inSum += n;
        });
        if (inBad) { sErrors.push({ row: rowNo, message: `入库中数量「${inBad}」不是有效数字` }); return; }
        let qty;
        if (ful.has) qty = ful.n + (resv.has ? resv.n : 0);
        else if (tot.has) qty = tot.n - (uns.has ? uns.n : 0) - inSum;
        else if (gen.has) qty = gen.n;
        else { sErrors.push({ row: rowNo, message: '该行没有可用的库存数量（可售 / 总数量 / 在库数量）' }); return; }
        if (!Number.isFinite(qty)) { sErrors.push({ row: rowNo, message: '库存数量无法计算，请检查该行数字' }); return; }
        qty = Math.max(0, Math.round(qty));
        const dateRaw = String(raw.date || '').trim();
        let date = stockDateDefault;
        if (dateRaw) {
          const dn = normalizeDate(dateRaw);
          if (!dn) { sErrors.push({ row: rowNo, message: `日期「${dateRaw}」格式无效，请用 2026-12-27 这类日期` }); return; }
          date = dn;
        }
        const cur = stockPosition(productBox, product.id);
        const stale = !!(cur && cur.date && date < cur.date);
        const changed = !stale && !(cur && cur.qty === qty && cur.date === date && cur.source === 'stock');
        seenPid[product.id] = rowNo;
        sRows.push({
          row: rowNo, productId: product.id, sku: product.sku || skuRaw, asin: product.asin || asinRaw, name: product.name,
          qty, prevQty: cur ? cur.qty : null, prevDate: cur ? cur.date : null, prevSource: cur ? cur.source : null,
          date, changed, stale
        });
      });
      const chgCount = sRows.filter((r) => r.changed).length;
      const staleCount = sRows.filter((r) => r.stale).length;
      const sameCount = sRows.length - chgCount;
      const qtyBasis = colIndex.fulfillable != null
        ? (colIndex.reserved != null ? 'FBA 可售 + 预留' : 'FBA 可售数量')
        : colIndex.total != null ? '总数量 − 不可售 − 入库中' : '在库数量列';
      const ok = sRows.length > 0;
      return Object.assign(base, {
        ok, fatal: ok ? null : '没有可导入的库存行，请检查下方错误提示。',
        total: dataRows.length, valid: [], trafficValid: [], validCount: sRows.length,
        stockRows: sRows, changeCount: chgCount, sameCount, staleCount, qtyBasis, errors: sErrors, skipped: base.skipped, autoProducts: []
      });
    }

    if (type === 'ads') {
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const date = normalizeDate(raw.date) || reportDate;
        if (!date) { errors.push({ row: rowNo, message: '缺少日期：请在上方选择「报表日期」（Amazon 搜索词报告通常不含日期列）' }); return; }
        const searchTerm = raw.searchTerm;
        const target = raw.target || raw.searchTerm || raw.adGroup || raw.campaign;
        let targetingType = raw.targetingType;
        const mtKey = String(raw.matchType || raw.target || '').trim().toLowerCase();
        if (!targetingType && AUTO_MATCH_VALUES.includes(mtKey)) targetingType = 'auto';
        const product = raw.productSku
          ? findOrCreate(raw.productSku, { date: date || todayISO(), reason: 'ads' })
          : getProduct(productBox, defaultPid);
        if (!product) { errors.push({ row: rowNo, message: '未能匹配产品：请在导入窗口选择产品，或确认报表中的 SKU 列' }); return; }
        const res = validateAdRecord({
          date, campaign: raw.campaign, adGroup: raw.adGroup, targetingType, target, matchType: raw.matchType, searchTerm,
          impressions: raw.impressions === '' ? 0 : raw.impressions,
          clicks: raw.clicks === '' ? 0 : raw.clicks,
          spend: raw.spend === '' ? 0 : raw.spend,
          orders: raw.orders === '' ? 0 : raw.orders,
          units: raw.units === '' ? 0 : raw.units,
          sales: raw.sales === '' ? 0 : raw.sales,
          productId: product.id
        });
        if (res.ok) { valid.push(res.record); bump(product.id); }
        else errors.push({ row: rowNo, message: res.errors.join('；') });
      });
    } else if (type === 'business') {
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const skuRaw = raw.sku || raw.asin;
        const lowSku = String(skuRaw || '').trim().toLowerCase();
        const lowTitle = String(raw.title || '').trim().toLowerCase();
        if ((!skuRaw && !raw.title) || SKIP_LABELS.includes(lowSku) || SKIP_LABELS.includes(lowTitle)) { base.skipped++; return; }
        if (!skuRaw) { errors.push({ row: rowNo, message: '缺少 SKU / ASIN，无法匹配产品' }); return; }
        const date = normalizeDate(raw.date) || reportDate;
        if (!date) { errors.push({ row: rowNo, message: '缺少日期：请在上方选择报告日期' }); return; }
        const unitsN = optionalNumber(raw.units) || 0;
        const salesN = optionalNumber(raw.sales) || 0;
        const product = findOrCreate(skuRaw, {
          date, sku: raw.sku || raw.asin, asin: raw.asin, name: raw.title,
          price: unitsN > 0 && salesN > 0 ? salesN / unitsN : 0, reason: 'business'
        });
        const canonSku = product.sku || skuRaw;
        const stockOpt = optionalNumber(raw.stock);
        const bbOpt = optionalPercent(raw.buyBoxPct);
        const sr = validateSalesRecord({
          date, sku: canonSku,
          orders: raw.orders === '' ? 0 : raw.orders,
          units: raw.units === '' ? 0 : raw.units,
          grossSales: raw.sales === '' ? 0 : raw.sales,
          promoDiscount: 0, refunds: 0,
          stock: stockOpt == null ? '' : stockOpt,
          productId: product.id
        });
        const tr = validateTrafficRecord({
          date, sku: canonSku,
          sessions: raw.sessions === '' ? 0 : raw.sessions,
          pageViews: raw.pageViews === '' ? 0 : raw.pageViews,
          buyBoxPct: bbOpt == null ? '' : bbOpt,
          productId: product.id
        });
        if (sr.ok && tr.ok) {
          valid.push(sr.record); trafficValid.push(tr.record); bump(product.id);
        } else {
          const msgs = [];
          if (!sr.ok) msgs.push('销售：' + sr.errors.join('、'));
          if (!tr.ok) msgs.push('流量：' + tr.errors.join('、'));
          errors.push({ row: rowNo, message: msgs.join('；') });
        }
      });
    } else if (type === 'sales') {
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const date = normalizeDate(raw.date) || reportDate;
        const unitsN = optionalNumber(raw.units) || 0;
        const salesN = optionalNumber(raw.grossSales) || 0;
        const product = findOrCreate(raw.sku, {
          date: date || todayISO(), price: unitsN > 0 && salesN > 0 ? salesN / unitsN : 0, reason: 'sales'
        });
        if (!product) { errors.push({ row: rowNo, message: 'SKU 不能为空' }); return; }
        const stockOpt = optionalNumber(raw.stock);
        const res = validateSalesRecord({
          date, sku: product.sku || raw.sku,
          orders: raw.orders === '' ? 0 : raw.orders,
          units: raw.units === '' ? 0 : raw.units,
          grossSales: raw.grossSales === '' ? 0 : raw.grossSales,
          promoDiscount: raw.promoDiscount === '' ? 0 : raw.promoDiscount,
          refunds: raw.refunds === '' ? 0 : raw.refunds,
          stock: stockOpt == null ? '' : stockOpt,
          productId: product.id
        });
        if (res.ok) { valid.push(res.record); bump(product.id); }
        else errors.push({ row: rowNo, message: res.errors.join('；') });
      });
    } else {
      dataRows.forEach((cells, rIdx) => {
        const rowNo = rIdx + 2;
        const raw = {};
        def.fields.forEach((f) => { raw[f.key] = cellVal(cells, f.key); });
        const date = normalizeDate(raw.date) || reportDate;
        const product = findOrCreate(raw.sku, { date: date || todayISO(), reason: 'traffic' });
        if (!product) { errors.push({ row: rowNo, message: 'SKU 不能为空' }); return; }
        const bbOpt = optionalPercent(raw.buyBoxPct);
        const res = validateTrafficRecord({
          date, sku: product.sku || raw.sku,
          sessions: raw.sessions === '' ? 0 : raw.sessions,
          pageViews: raw.pageViews === '' ? 0 : raw.pageViews,
          buyBoxPct: bbOpt == null ? '' : bbOpt,
          productId: product.id
        });
        if (res.ok) { valid.push(res.record); bump(product.id); }
        else errors.push({ row: rowNo, message: res.errors.join('；') });
      });
    }

    const byId = {};
    products.forEach((p) => { byId[p.id] = p; });
    const autoIds = new Set(autoProducts.map((a) => a.product.id));
    const mapping = Object.keys(mapCount).map((pid) => {
      const p = byId[pid] || {};
      return { productId: pid, name: p.name || p.sku || pid, sku: p.sku || '', count: mapCount[pid], auto: autoIds.has(pid) };
    }).sort((a, b) => b.count - a.count);

    const validCount = valid.length + (type === 'business' ? trafficValid.length : 0);
    const ok = validCount > 0;
    return Object.assign(base, {
      ok,
      fatal: ok ? null : '没有可导入的有效行，请检查下方错误提示。',
      total: dataRows.length,
      valid, trafficValid, validCount, errors,
      skipped: base.skipped, autoProducts, mapping
    });
  }

  function toCSV(headers, rows) {
    function cell(v) {
      const s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    return [headers.map(cell).join(',')].concat(rows.map((r) => r.map(cell).join(','))).join('\r\n');
  }

  function templateCSV(type, db) {
    const def = CSV_DEFS[type];
    if (!def) return '';
    const first = db ? (db.product || (Array.isArray(db.products) && db.products[0]) || null) : null;
    const rawPrice = first && first.economics ? toNum(first.economics.price) : 0;
    const price = rawPrice > 0 ? rawPrice : 19.99;
    const leadDays = toNum(db && db.rules ? db.rules.restockLeadDays : 14, 14);
    const ctx = {
      sku: first && first.sku ? first.sku : 'SKU-001',
      asin: first && first.asin ? first.asin : '',
      name: first && first.name ? first.name : '我的产品',
      price,
      priceWide: round(price * 23, 2),
      etaDate: addDays(todayISO(), leadDays)
    };
    return '\uFEFF' + toCSV(def.templateHeaders, [def.templateRow(ctx)]) + '\r\n';
  }

  function exportCSV(type, db) {
    const def = CSV_DEFS[type];
    if (!def || type === 'inbound' || type === 'stock') return '';
    const skuOf = (pid, fallback) => {
      const p = getProduct(db, pid);
      return p ? (p.sku || '') : (fallback || '');
    };
    if (type === 'products') {
      const headers = ['SKU', 'ASIN', '产品名称', '短名称', '型号', '产品类目', '上架日期', '售价', '平台佣金%', 'FBA 配送费', '采购成本', '包装费用', '头程费用', '其他单件成本', '包装长度（cm）', '包装宽度（cm）', '包装高度（cm）', '包装重量（g）', '在库数量'];
      const rows = (db.products || []).map((p) => {
        const e = p.economics || {};
        const sm = p.stockManual;
        return [
          p.sku || '', p.asin || '', p.name || '', p.shortName || '', p.model || '', p.category || '', p.launchDate || '',
          toNum(e.price), e.referralPct == null ? 15 : toNum(e.referralPct), toNum(e.fbaFee),
          toNum(e.purchaseCost), toNum(e.packagingCost), toNum(e.firstLegCost), toNum(e.otherCost),
          toNum(e.lengthCm), toNum(e.widthCm), toNum(e.heightCm), toNum(e.weightG),
          sm && sm.qty != null ? sm.qty : ''
        ];
      });
      return '\uFEFF' + toCSV(headers, rows) + '\r\n';
    }
    if (type === 'ads') {
      const rows = (db.ads || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.campaign).localeCompare(String(b.campaign))).map((r) => [
        skuOf(r.productId, ''), r.date, r.campaign, r.adGroup || '', r.targetingType, r.matchType, r.target, r.searchTerm || '',
        r.impressions, r.clicks, r.spend, r.orders, r.units, r.sales
      ]);
      return '\uFEFF' + toCSV(def.templateHeaders, rows) + '\r\n';
    }
    if (type === 'sales') {
      const rows = (db.sales || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.sku).localeCompare(String(b.sku))).map((r) => [
        r.date, r.sku, r.orders, r.units, r.grossSales, r.promoDiscount || 0, r.refunds || 0, r.stock == null ? '' : r.stock
      ]);
      return '\uFEFF' + toCSV(def.templateHeaders, rows) + '\r\n';
    }
    if (type === 'business') {
      const map = {};
      (db.sales || []).forEach((r) => {
        const k = `${r.date}|${r.productId || ''}`;
        const o = (map[k] = map[k] || { date: r.date, productId: r.productId, sku: r.sku });
        o.orders = r.orders; o.units = r.units; o.grossSales = r.grossSales; o.stock = r.stock;
      });
      (db.traffic || []).forEach((r) => {
        const k = `${r.date}|${r.productId || ''}`;
        const o = (map[k] = map[k] || { date: r.date, productId: r.productId, sku: r.sku });
        o.sessions = r.sessions; o.pageViews = r.pageViews; o.buyBoxPct = r.buyBoxPct;
      });
      const rows = Object.values(map).sort((a, b) => a.date.localeCompare(b.date) || String(a.sku).localeCompare(String(b.sku))).map((o) => {
        const p = getProduct(db, o.productId) || {};
        return [
          o.date, p.sku || o.sku || '', p.asin || '', p.name || '',
          o.sessions == null ? '' : o.sessions, o.pageViews == null ? '' : o.pageViews,
          o.units == null ? '' : o.units, o.orders == null ? '' : o.orders, o.grossSales == null ? '' : o.grossSales,
          o.buyBoxPct == null ? '' : o.buyBoxPct, o.stock == null ? '' : o.stock
        ];
      });
      return '\uFEFF' + toCSV(def.templateHeaders, rows) + '\r\n';
    }
    const rows = (db.traffic || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.sku).localeCompare(String(b.sku))).map((r) => [
      r.date, r.sku, r.sessions, r.pageViews, r.buyBoxPct == null ? '' : r.buyBoxPct
    ]);
    return '\uFEFF' + toCSV(def.templateHeaders, rows) + '\r\n';
  }

  /* ======================================================================
     Finance / tax filing report (management-caliber P&L)
     ====================================================================== */
  function financeMonths(db) {
    const set = new Set();
    ['ads', 'sales', 'traffic'].forEach((k) => (db[k] || []).forEach((r) => { if (isISODate(r.date)) set.add(r.date.slice(0, 7)); }));
    return Array.from(set).sort();
  }
  function financeMonthPeriod(mk) {
    const s = String(mk || '');
    if (!/^\d{4}-\d{2}$/.test(s)) return null;
    const y = +s.slice(0, 4), m = +s.slice(5, 7);
    if (!(y > 1990 && m >= 1 && m <= 12)) return null;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { from: `${s}-01`, to: `${s}-${String(last).padStart(2, '0')}` };
  }
  function financeResolvePeriod(db, key, fromRaw, toRaw) {
    const b = getDataBounds(db);
    const months = financeMonths(db);
    const latest = months.length ? months[months.length - 1] : null;
    let keyUse = key;
    if (!(keyUse === 'all' || keyUse === 'custom' || (keyUse && months.includes(keyUse)))) keyUse = latest || 'all';
    if (keyUse === 'custom') {
      let f = normalizeDate(fromRaw) || b.min || todayISO();
      let t = normalizeDate(toRaw) || b.max || f;
      if (f > t) { const tmp = f; f = t; t = tmp; }
      return { key: 'custom', from: f, to: t, label: `${f} ~ ${t}`, months, bounds: b };
    }
    if (keyUse === 'all') {
      if (b.min && b.max) return { key: 'all', from: b.min, to: b.max, label: `全部区间 ${b.min} ~ ${b.max}`, months, bounds: b };
      return { key: 'all', from: null, to: null, label: '暂无数据', months, bounds: b };
    }
    const p = financeMonthPeriod(keyUse);
    return { key: keyUse, from: p.from, to: p.to, label: `${keyUse}（自然月）`, months, bounds: b };
  }
  function financeSumRows(rows) {
    const t = {
      units: 0, orders: 0, grossSales: 0, promoDiscount: 0, refunds: 0, netSales: 0,
      purchaseCost: 0, packagingCost: 0, firstLegCost: 0, landedCost: 0, otherCost: 0, opCost: 0,
      referralFee: 0, fbaFee: 0, platformFees: 0, adSpend: 0, totalCost: 0, preAd: 0, profit: 0,
      stockQty: 0, stockValue: 0
    };
    rows.forEach((r) => { Object.keys(t).forEach((k) => { t[k] += toNum(r[k], 0); }); });
    t.hasProfit = rows.some((r) => r.hasActivity);
    t.margin = t.netSales > 0 ? t.profit / t.netSales * 100 : null;
    t.adRate = t.netSales > 0 ? t.adSpend / t.netSales * 100 : null;
    ['grossSales', 'promoDiscount', 'refunds', 'netSales', 'purchaseCost', 'packagingCost', 'firstLegCost', 'landedCost', 'otherCost', 'opCost', 'referralFee', 'fbaFee', 'platformFees', 'adSpend', 'totalCost', 'preAd', 'profit', 'stockValue'].forEach((k) => { t[k] = round(t[k], 2); });
    return t;
  }
  function financeProductRow(db, product, from, to) {
    const v = viewDB(db, product.id);
    const econ = economics(v);
    const agg = aggregate(v, from, to);
    const units = agg.units;
    const purchaseCost = units * econ.purchaseCost;
    const packagingCost = units * econ.packagingCost;
    const firstLegCost = units * econ.firstLegCost;
    const landedCost = purchaseCost + packagingCost + firstLegCost;
    const otherCost = units * econ.otherCost;
    const opCost = landedCost + otherCost;
    const referralFee = agg.referralFee, fbaFee = agg.fbaFee, adSpend = agg.adSpend;
    const platformFees = referralFee + fbaFee;
    const totalCost = opCost + platformFees + adSpend;
    const netSales = agg.netSales, grossSales = agg.grossSales;
    const hasActivity = !!(agg.hasSales || agg.hasAds);
    const preAd = netSales - opCost - platformFees;
    const profit = hasActivity ? netSales - totalCost : null;
    const pos = stockPosition(db, product.id);
    const stockQty = pos ? pos.qty : null;
    const stockValue = stockQty != null ? stockQty * econ.landedCost : null;
    const ready = econ.price > 0 && (econ.purchaseCost > 0 || econ.landedCost > 0) && econ.fbaFee > 0;
    return {
      productId: product.id, sku: product.sku || '', asin: product.asin || '', name: product.name || '',
      econ, agg, ready, hasActivity, hasSales: !!agg.hasSales,
      units, orders: agg.orders, grossSales, promoDiscount: agg.promoDiscount, refunds: agg.refunds, netSales,
      purchaseCost, packagingCost, firstLegCost, landedCost, otherCost, opCost,
      referralFee, fbaFee, platformFees, adSpend, totalCost, preAd, profit,
      margin: profit != null && netSales > 0 ? profit / netSales * 100 : null,
      adRate: netSales > 0 ? adSpend / netSales * 100 : null,
      stockQty, stockValue: stockValue != null ? stockValue : 0, stockDate: pos ? pos.date : null
    };
  }
  function financeReport(db, from, to, cnyRate) {
    const rate = toNum(cnyRate) > 0 ? toNum(cnyRate) : 7.2;
    const f = normalizeDate(from), t = normalizeDate(to);
    const fromD = f || null, toD = t || fromD;
    const products = listProducts(db);
    const rows = products.map((p) => financeProductRow(db, p, fromD, toD));
    const totals = financeSumRows(rows);
    const months = financeMonths(db);
    const monthly = months.map((mk) => {
      const pd = financeMonthPeriod(mk);
      const mt = financeSumRows(products.map((p) => financeProductRow(db, p, pd.from, pd.to)));
      return Object.assign({ month: mk, from: pd.from, to: pd.to }, mt);
    });
    const missing = rows.filter((r) => !r.ready && (r.hasActivity || r.units > 0)).map((r) => ({ productId: r.productId, name: r.name, sku: r.sku }));
    return {
      from: fromD, to: toD, days: fromD && toD ? diffDays(fromD, toD) + 1 : 0,
      rate, generatedAt: todayISO(), rows, totals, months, monthly, missing
    };
  }
  function financeStatement(t) {
    const share = (v) => (t.netSales > 0 ? v / t.netSales * 100 : null);
    const sub = t.opCost + t.platformFees;
    return [
      { no: '①', label: '销售收入总额（销售额）', formula: '订单销售额合计', amount: t.grossSales, kind: 'in', share: share(t.grossSales) },
      { no: '②', label: '减：促销折扣', formula: 'Coupon / 促销让利', amount: -t.promoDiscount, kind: 'sub', share: share(t.promoDiscount) },
      { no: '③', label: '减：退款金额', formula: 'Refunds', amount: -t.refunds, kind: 'sub', share: share(t.refunds) },
      { no: '④', label: '净销售收入', formula: '④ = ① − ② − ③', amount: t.netSales, kind: 'subtotal', share: share(t.netSales) },
      { no: '⑤', label: '减：采购成本', formula: '销量 × 采购成本 / 件', amount: -t.purchaseCost, kind: 'sub', share: share(t.purchaseCost) },
      { no: '⑥', label: '减：包装费用', formula: '销量 × 包装费用 / 件', amount: -t.packagingCost, kind: 'sub', share: share(t.packagingCost) },
      { no: '⑦', label: '减：头程运费', formula: '销量 × 头程费用 / 件', amount: -t.firstLegCost, kind: 'sub', share: share(t.firstLegCost) },
      { no: '⑧', label: '减：其他单件成本', formula: '销量 × 其他单件成本 / 件', amount: -t.otherCost, kind: 'sub', share: share(t.otherCost) },
      { no: '⑨', label: '减：平台佣金', formula: '销售额 × 平台佣金比例', amount: -t.referralFee, kind: 'sub', share: share(t.referralFee) },
      { no: '⑩', label: '减：FBA 配送费', formula: '销量 × FBA 配送费 / 件', amount: -t.fbaFee, kind: 'sub', share: share(t.fbaFee) },
      { no: '⑪', label: '成本费用小计', formula: '⑪ = ⑤ + ⑥ + ⑦ + ⑧ + ⑨ + ⑩', amount: -sub, kind: 'subtotal', share: share(sub) },
      { no: '⑫', label: '广告前贡献利润（毛利）', formula: '⑫ = ④ − ⑪', amount: t.preAd, kind: 'subtotal', share: share(t.preAd) },
      { no: '⑬', label: '减：广告推广费', formula: '广告报表花费合计', amount: -t.adSpend, kind: 'sub', share: share(t.adSpend) },
      { no: '⑭', label: '利润总额（贡献利润）', formula: '⑭ = ④ − ⑪ − ⑬ = ⑫ − ⑬', amount: t.profit, kind: 'total', share: share(t.profit) }
    ];
  }
  function financeCSV(rep, meta) {
    meta = meta || {};
    const r2 = (v) => (v == null || !Number.isFinite(v) ? '' : round(v, 2));
    const rate = rep.rate;
    const cny = (v) => round(toNum(v, 0) * rate, 2);
    const rows = [];
    rows.push(['利润表（税务报送版）', '报送期间', `${rep.from || ''} 至 ${rep.to || ''}`, '期间天数', rep.days]);
    rows.push(['主体名称', meta.entity || '', '店铺 / 站点', meta.shop || '', '税号 / 统一社会信用代码', meta.taxNo || '']);
    rows.push(['编制人', meta.preparer || '', '编制日期', rep.generatedAt || todayISO(), '记账本位币', 'USD', '折算汇率 USD→CNY', rate]);
    rows.push([]);
    rows.push(['利润表（加减拆解）']);
    rows.push(['序号', '项目', '计算关系', '金额（USD）', '金额（CNY）', '占净销售 %']);
    financeStatement(rep.totals).forEach((l) => {
      rows.push([l.no, l.label, l.formula || '', r2(l.amount), cny(l.amount), l.share == null ? '' : r2(l.share)]);
    });
    rows.push(['关键指标', `销量 ${rep.totals.units} 件 / 订单 ${rep.totals.orders} 单`, '广告费用率 = ⑬ ÷ ④', '', '', rep.totals.adRate == null ? '' : r2(rep.totals.adRate)]);
    rows.push(['', '', '利润率 = ⑭ ÷ ④', '', '', rep.totals.margin == null ? '' : r2(rep.totals.margin)]);
    rows.push([]);
    rows.push(['按产品明细']);
    rows.push(['SKU', 'ASIN', '产品名称', '销量', '订单', '销售额', '促销折扣', '退款金额', '净销售收入', '采购成本', '包装费用', '头程运费', '其他单件成本', '平台佣金', 'FBA 配送费', '广告花费', '成本费用合计', '利润总额', '利润率 %', '期末库存（件）', '库存成本估值（USD）']);
    rep.rows.forEach((r) => {
      rows.push([r.sku, r.asin, r.name, r.units, r.orders, r2(r.grossSales), r2(r.promoDiscount), r2(r.refunds), r2(r.netSales), r2(r.purchaseCost), r2(r.packagingCost), r2(r.firstLegCost), r2(r.otherCost), r2(r.referralFee), r2(r.fbaFee), r2(r.adSpend), r2(r.totalCost), r.profit == null ? '' : r2(r.profit), r.margin == null ? '' : r2(r.margin), r.stockQty == null ? '' : r.stockQty, r.stockQty == null ? '' : r2(r.stockValue)]);
    });
    const t = rep.totals;
    rows.push(['合计', '', `${rep.rows.length} 个产品`, t.units, t.orders, r2(t.grossSales), r2(t.promoDiscount), r2(t.refunds), r2(t.netSales), r2(t.purchaseCost), r2(t.packagingCost), r2(t.firstLegCost), r2(t.otherCost), r2(t.referralFee), r2(t.fbaFee), r2(t.adSpend), r2(t.totalCost), r2(t.profit), t.margin == null ? '' : r2(t.margin), t.stockQty, r2(t.stockValue)]);
    rows.push([]);
    rows.push(['月度汇总（按自然月）']);
    rows.push(['月份', '销量', '订单', '销售额', '促销折扣', '退款金额', '净销售收入', '采购成本', '包装费用', '头程运费', '其他单件成本', '平台佣金', 'FBA 配送费', '广告花费', '成本费用合计', '利润总额', '利润率 %']);
    rep.monthly.forEach((m) => {
      rows.push([m.month, m.units, m.orders, r2(m.grossSales), r2(m.promoDiscount), r2(m.refunds), r2(m.netSales), r2(m.purchaseCost), r2(m.packagingCost), r2(m.firstLegCost), r2(m.otherCost), r2(m.referralFee), r2(m.fbaFee), r2(m.adSpend), r2(m.totalCost), r2(m.profit), m.margin == null ? '' : r2(m.margin)]);
    });
    rows.push([]);
    rows.push(['口径说明']);
    rows.push(['1. 销售额为 Listing 标价口径（Gross Sales）；净销售收入 = 销售额 − 促销折扣 − 退款金额；利润总额（贡献利润）= 净销售收入 − 采购成本 − 包装费用 − 头程运费 − 其他单件成本 − 平台佣金 − FBA 配送费 − 广告推广费。']);
    rows.push(['2. 采购 / 包装 / 头程 / 其他成本 = 销量 × 产品库单件成本；平台佣金 = 销售额 × 产品库佣金比例；FBA 配送费 = 销量 × 产品库单件配送费；广告推广费 = 广告报表花费合计。']);
    rows.push(['3. 本表为管理会计口径（基于系统录入 / 导入的运营数据），未包含仓储费、长期仓储费、汇兑损益、折旧摊销与所得税费用；税务申报（增值税 / 企业所得税）请由财务按发票与当地税法调整后报送。']);
    rows.push([`4. 折算汇率 USD→CNY 按 ${rate} 计算，仅供内部报送参考；期末库存按在库数量 × 到仓成本估值，未做跌价准备。`]);
    const quote = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '\uFEFF' + rows.map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n';
  }

  /* ======================================================================
     Persistence / migration
     ====================================================================== */
  function normalizeProduct(p, id, opts) {
    opts = opts || {};
    const e = p.economics && typeof p.economics === 'object' ? p.economics : {};
    const economics = {
      price: toNum(e.price, 0),
      couponPct: toNum(e.couponPct, 0),
      referralPct: e.referralPct == null ? 15 : toNum(e.referralPct, 15),
      fbaFee: toNum(e.fbaFee, 0),
      purchaseCost: e.purchaseCost != null ? toNum(e.purchaseCost) : (e.landedCost != null ? toNum(e.landedCost) : 0),
      packagingCost: toNum(e.packagingCost, 0),
      firstLegCost: toNum(e.firstLegCost, 0),
      otherCost: toNum(e.otherCost, 0),
      lengthCm: toNum(e.lengthCm, 0), widthCm: toNum(e.widthCm, 0), heightCm: toNum(e.heightCm, 0), weightG: toNum(e.weightG, 0)
    };
    const name = String(p.name || p.productName || '未命名产品').trim() || '未命名产品';
    let sm = null;
    if (p.stockManual && typeof p.stockManual === 'object' && p.stockManual.qty != null && Number.isFinite(parseNumber(p.stockManual.qty))) {
      sm = { qty: Math.max(0, Math.round(parseNumber(p.stockManual.qty))), date: normalizeDate(p.stockManual.date) || normalizeDate(opts.defaultLaunch) || todayISO(), source: p.stockManual.source === 'stock' ? 'stock' : 'manual' };
    }
    return {
      id,
      name,
      shortName: String(p.shortName || '').trim() || clipText(name, 24),
      model: String(p.model || '').trim(),
      category: String(p.category || '').trim(),
      asin: String(p.asin || '').trim(),
      sku: String(p.sku || '').trim() || ('SKU-' + String(id).slice(-4).toUpperCase()),
      launchDate: normalizeDate(p.launchDate) || normalizeDate(opts.defaultLaunch) || todayISO(),
      economics,
      stockManual: sm
    };
  }

  function normalizeDB(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const seed = NG.buildSeedDB();
    const metaIn = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
    const ruleSrc = raw.rules && typeof raw.rules === 'object' ? raw.rules : {};
    const rules = Object.assign({}, seed.rules, ruleSrc);
    ['targetAcos', 'launchAcosCap', 'negateClicks', 'watchClicks', 'minCtr', 'minCvr', 'lowBuyBox', 'stockWarnDays', 'stockCriticalDays', 'scaleMinOrders', 'anomalyFactor', 'stockTargetDays', 'restockLeadDays', 'restockSafetyDays'].forEach((k) => {
      rules[k] = toNum(rules[k], seed.rules[k]);
    });
    if (ruleSrc.stockTargetDays == null && toNum(rules.stockWarnDays) === 21) rules.stockWarnDays = 22;

    let products = [];
    if (Array.isArray(raw.products) && raw.products.length) {
      const seen = {};
      products = raw.products.filter((p) => p && typeof p === 'object').map((p) => {
        let id = p.id ? String(p.id) : uid('prod');
        if (seen[id]) id = uid('prod');
        seen[id] = true;
        return normalizeProduct(p, id, { defaultLaunch: metaIn.launchDate });
      });
    }
    if (!products.length) {
      // Legacy v1 DB (meta + economics, no product list) → migrate into a single product
      const le = raw.economics && typeof raw.economics === 'object' ? raw.economics : {};
      const econ = {
        price: le.price != null ? toNum(le.price) : seed.economics.price,
        couponPct: le.couponPct != null ? toNum(le.couponPct) : seed.economics.couponPct,
        referralPct: le.referralPct != null ? toNum(le.referralPct) : seed.economics.referralPct,
        fbaFee: le.fbaFee != null ? toNum(le.fbaFee) : seed.economics.fbaFee,
        purchaseCost: le.purchaseCost != null ? toNum(le.purchaseCost) : (le.landedCost != null ? toNum(le.landedCost) : seed.economics.purchaseCost),
        packagingCost: le.packagingCost != null ? toNum(le.packagingCost) : 0,
        firstLegCost: le.firstLegCost != null ? toNum(le.firstLegCost) : 0,
        otherCost: le.otherCost != null ? toNum(le.otherCost) : seed.economics.otherCost,
        lengthCm: toNum(le.lengthCm, 0), widthCm: toNum(le.widthCm, 0), heightCm: toNum(le.heightCm, 0), weightG: toNum(le.weightG, 0)
      };
      const name = String(metaIn.productName || seed.meta.productName).trim() || seed.meta.productName;
      products = [{
        id: 'prod_main',
        name,
        shortName: String(metaIn.shortName || '').trim() || clipText(name, 24),
        model: '', category: '',
        asin: String(metaIn.asin || ''),
        sku: String(metaIn.sku || seed.meta.sku),
        launchDate: normalizeDate(metaIn.launchDate) || seed.meta.launchDate,
        economics: econ,
        stockManual: null
      }];
    }

    const pidSet = new Set(products.map((p) => p.id));
    const firstPid = products[0].id;
    const rpid = (pid) => (pid && pidSet.has(pid) ? pid : firstPid);

    const db = {
      meta: Object.assign({}, seed.meta, metaIn),
      economics: Object.assign({}, products[0].economics),
      products,
      rules,
      shipments: [],
      ads: [], sales: [], traffic: [],
      tasks: raw.tasks && typeof raw.tasks === 'object' ? raw.tasks : {},
      metaExtra: raw.metaExtra && typeof raw.metaExtra === 'object' ? raw.metaExtra : {}
    };

    db.ads = (Array.isArray(raw.ads) ? raw.ads : []).filter((a) => a && typeof a === 'object').map((a) => ({
      id: a.id || uid('ad'),
      productId: rpid(a.productId),
      date: normalizeDate(a.date) || String(a.date || ''),
      campaign: String(a.campaign || ''), adGroup: String(a.adGroup || ''),
      targetingType: normalizeTargetingType(a.targetingType, a.matchType),
      target: String(a.target || ''),
      matchType: normalizeMatchType(a.matchType, a.targetingType),
      searchTerm: String(a.searchTerm || ''),
      impressions: toNum(a.impressions), clicks: toNum(a.clicks), spend: toNum(a.spend),
      orders: toNum(a.orders), units: toNum(a.units), sales: toNum(a.sales)
    }));
    db.sales = (Array.isArray(raw.sales) ? raw.sales : []).filter((s) => s && typeof s === 'object').map((s) => ({
      id: s.id || uid('sale'), productId: rpid(s.productId),
      date: normalizeDate(s.date) || String(s.date || ''), sku: String(s.sku || ''),
      orders: toNum(s.orders), units: toNum(s.units), grossSales: toNum(s.grossSales),
      promoDiscount: toNum(s.promoDiscount), refunds: toNum(s.refunds),
      stock: (s.stock == null || s.stock === '' || !Number.isFinite(parseNumber(s.stock))) ? null : round(parseNumber(s.stock), 2)
    }));
    db.traffic = (Array.isArray(raw.traffic) ? raw.traffic : []).filter((t) => t && typeof t === 'object').map((t) => ({
      id: t.id || uid('traffic'), productId: rpid(t.productId),
      date: normalizeDate(t.date) || String(t.date || ''), sku: String(t.sku || ''),
      sessions: toNum(t.sessions), pageViews: toNum(t.pageViews),
      buyBoxPct: (t.buyBoxPct == null || t.buyBoxPct === '' || !Number.isFinite(parseNumber(t.buyBoxPct))) ? null : round(parseNumber(t.buyBoxPct), 1)
    }));
    db.shipments = (Array.isArray(raw.shipments) ? raw.shipments : []).filter((s) => s && typeof s === 'object').map((s) => {
      const shipDate = normalizeDate(s.shipDate) || todayISO();
      return {
        id: s.id || uid('ship'),
        productId: rpid(s.productId),
        qty: Math.max(0, Math.round(toNum(s.qty))),
        shipDate,
        etaDate: normalizeDate(s.etaDate) || addDays(shipDate, toNum(rules.restockLeadDays, 14)),
        status: ['plan', 'shipped', 'arrived'].includes(s.status) ? s.status : 'shipped',
        arrivedDate: normalizeDate(s.arrivedDate) || null,
        note: String(s.note || ''),
        source: s.source === 'inbound' ? 'inbound' : ''
      };
    });

    db.meta.isDemo = metaIn.isDemo === true;
    syncMirrors(db);
    return db;
  }

  function buildEmptyDB() {
    const seed = NG.buildSeedDB();
    const today = todayISO();
    const product = {
      id: 'prod_main',
      name: '我的第一个产品',
      shortName: '我的第一个产品',
      model: '', category: '', asin: '', sku: 'SKU-001', launchDate: today,
      economics: {
        price: 0, couponPct: 0, referralPct: 15, fbaFee: 0,
        purchaseCost: 0, packagingCost: 0, firstLegCost: 0, otherCost: 0,
        lengthCm: 0, widthCm: 0, heightCm: 0, weightG: 0
      },
      stockManual: null
    };
    const db = {
      meta: { version: 2, productName: product.name, shortName: product.shortName, asin: '', sku: product.sku, launchDate: today, currency: 'USD', attribution: '7d', isDemo: false },
      economics: Object.assign({}, product.economics),
      products: [product],
      rules: Object.assign({}, seed.rules),
      shipments: [], ads: [], sales: [], traffic: [], tasks: {}, metaExtra: {}
    };
    syncMirrors(db);
    return db;
  }

  function delta(cur, prev, polarity, isPp) {
    if (cur == null || prev == null || !Number.isFinite(cur) || !Number.isFinite(prev)) {
      return { text: '—', cls: 'neutral', dir: 'flat' };
    }
    let diff, text;
    if (isPp) {
      diff = cur - prev;
      text = (diff > 0 ? '+' : '') + diff.toFixed(1) + 'pp';
    } else {
      if (prev === 0) return { text: cur === 0 ? '0.0%' : '新增', cls: polarity === 'neutral' ? 'neutral' : (cur > 0 ? (polarity === 'up' ? 'good' : 'bad') : (polarity === 'up' ? 'bad' : 'good')), dir: cur > 0 ? 'up' : 'down' };
      diff = (cur - prev) / Math.abs(prev) * 100;
      const arrow = diff > 0 ? '↑' : diff < 0 ? '↓' : '→';
      text = `${arrow} ${Math.abs(diff).toFixed(1)}%`;
    }
    let cls = 'neutral';
    if (polarity === 'up') cls = diff > 0 ? 'good' : diff < 0 ? 'bad' : 'neutral';
    else if (polarity === 'down') cls = diff < 0 ? 'good' : diff > 0 ? 'bad' : 'neutral';
    const dir = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
    return { text, cls, dir, diff };
  }

  NG.util = {
    esc, safeDiv, round, toNum, money, moneyKpi, num, pct, pp, compactAxis, clamp, uid,
    isoToUTC, addDays, diffDays, eachDate, isISODate, normalizeDate, todayISO,
    fmtShort, fmtLong, fmtDateCN, parseNumber, median,
    normalizeTargetingType, normalizeMatchType, targetingLabel, matchLabel, targetDisplay, delta
  };
  NG.analytics = {
    economics, getDataBounds, hasAnyData, getRange, filterByDate, dailySeries, aggregate,
    recentMetrics, stockSnapshot, adProfit, effectiveTerm, campaignSummary, campaignStatus, campaignStatusMeta,
    classifyTerm, termSummary, termAdvice, generateActions, gateMetrics
  };
  NG.products = {
    list: listProducts, get: getProduct, resolveId: resolveProductId,
    viewDB, syncMirrors, stockPosition, stockSourceLabel, summary: productSummary
  };
  NG.inventory = { plan: inventoryPlan, STATUS: INV_STATUS };
  NG.validation = { validateDB, buildCoverage, RULES_META };
  NG.csv = {
    CSV_DEFS, normHeader, matchColumns, adKey, salesKey, trafficKey,
    validateAdRecord, validateSalesRecord, validateTrafficRecord,
    parseCSV, parseImport, parseProductInfo, toCSV, templateCSV, exportCSV
  };
  NG.finance = {
    months: financeMonths, monthPeriod: financeMonthPeriod, resolvePeriod: financeResolvePeriod,
    report: financeReport, statement: financeStatement, csv: financeCSV
  };
  NG.normalizeDB = normalizeDB;
  NG.buildEmptyDB = buildEmptyDB;
})();
