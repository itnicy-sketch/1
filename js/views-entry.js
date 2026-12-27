/* Daily entry page: forms, live previews and record tables. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;

  const PAGE_SIZE = 10;
  const TAB_META = {
    ads: { label: '广告数据', icon: 'zap', file: '广告' },
    sales: { label: '销售数据', icon: 'cart', file: '销售' },
    traffic: { label: '流量数据', icon: 'eye', file: '流量' }
  };

  function pageHead(eyebrow, title, sub, actions) {
    return `<div class="page-head">
      <div class="page-head-main">
        <div class="eyebrow">${eyebrow}</div>
        <h1>${title}</h1>
        <p class="page-sub">${sub}</p>
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div>`;
  }

  function pn(v) {
    if (v === '' || v == null) return 0;
    const n = U.parseNumber(v);
    return Number.isFinite(n) ? n : 0;
  }
  function optNum(v) {
    if (v === '' || v == null) return null;
    const n = U.parseNumber(v);
    return Number.isFinite(n) ? n : null;
  }
  function pv(label, value) {
    return `<div class="preview-item"><div class="preview-label">${label}</div><div class="preview-value">${value}</div></div>`;
  }
  function resolveSkuProduct(DB, skuRaw) {
    const s = String(skuRaw == null ? '' : skuRaw).trim().toLowerCase();
    if (!s) return null;
    const ps = DB.products || [];
    return ps.find((p) => String(p.sku || '').trim().toLowerCase() === s)
      || ps.find((p) => String(p.asin || '').trim().toLowerCase() === s) || null;
  }

  /* ---------------- live previews ---------------- */
  function adPreview(vals) {
    const imp = pn(vals.impressions), clk = pn(vals.clicks), sp = pn(vals.spend), ord = pn(vals.orders), sa = pn(vals.sales);
    const ctr = imp > 0 ? clk / imp * 100 : null;
    const cpc = clk > 0 ? sp / clk : null;
    const cvr = clk > 0 ? ord / clk * 100 : null;
    const acos = sa > 0 ? sp / sa * 100 : null;
    const roas = sp > 0 ? sa / sp : null;
    return pv('CTR', U.pct(ctr)) + pv('CPC', U.money(cpc)) + pv('广告 CVR', U.pct(cvr)) + pv('ACOS', U.pct(acos)) + pv('ROAS', roas != null ? roas.toFixed(2) : '—') + '<div class="preview-hint">实时试算 · 保存后写入记录</div>';
  }

  function salesPreview(DB, vals) {
    const gross = pn(vals.grossSales), promo = pn(vals.promoDiscount), ref = pn(vals.refunds), ord = pn(vals.orders), un = pn(vals.units);
    const net = gross - promo - ref;
    const p = resolveSkuProduct(DB, vals.sku);
    const base = pv('净销售额', U.money(net)) + pv('客单价', ord > 0 ? U.money(gross / ord) : '—') + pv('件单价', un > 0 ? U.money(gross / un) : '—');
    if (!p) {
      return base + pv('预估贡献', '—') + '<div class="preview-hint">SKU 未在产品库：填写产品库中已有 SKU 后，按该产品「到仓成本」实时试算（保存前需先在「产品库」新增该产品）</div>';
    }
    const econ = A.economics(NG.products.viewDB(DB, p.id));
    const unitCost = econ.referralPerUnit + econ.fbaFee + econ.landedCost + econ.otherCost;
    const contrib = net - un * unitCost;
    return base + pv('预估贡献', U.money(contrib)) + `<div class="preview-hint">未扣广告花费 · 成本按「产品库」：${U.esc(p.shortName || p.name)}（到仓 ${U.money(econ.landedCost)}/件 + 其他 ${U.money(econ.otherCost)}/件）</div>`;
  }

  function trafficPreview(DB, vals) {
    const date = vals.date || '';
    const sku = String(vals.sku || '').trim().toLowerCase();
    const se = pn(vals.sessions), pvw = pn(vals.pageViews);
    const p = resolveSkuProduct(DB, vals.sku);
    let saleRow, adClicks, hint;
    if (p) {
      saleRow = DB.sales.find((r) => r.productId === p.id && r.date === date && String(r.sku).toLowerCase() === sku)
        || DB.sales.find((r) => r.productId === p.id && r.date === date) || null;
      adClicks = DB.ads.filter((r) => r.productId === p.id && r.date === date).reduce((s, r) => s + U.toNum(r.clicks), 0);
      hint = `转化率 = 当日销量 ÷ Sessions · 按产品「${U.esc(p.shortName || p.name)}」联表销售与广告点击`;
    } else {
      saleRow = DB.sales.find((r) => r.date === date && String(r.sku).toLowerCase() === sku) || null;
      adClicks = DB.ads.filter((r) => r.date === date).reduce((s, r) => s + U.toNum(r.clicks), 0);
      hint = 'SKU 未在产品库：保存前请先到「产品库」新增；转化率 = 当日销量 ÷ Sessions';
    }
    const cvr = se > 0 && saleRow ? U.toNum(saleRow.units) / se * 100 : null;
    return pv('页均浏览', se > 0 ? (pvw / se).toFixed(2) : '—') + pv('销售转化率', saleRow ? U.pct(cvr) : '—') + pv('当日广告点击', U.num(adClicks)) + pv('点击 ÷ Sessions', se > 0 ? (adClicks / se).toFixed(2) : '—') + `<div class="preview-hint">${hint}</div>`;
  }

  /* ---------------- forms ---------------- */
  function datalist(id, values) {
    const uniq = Array.from(new Set(values.filter(Boolean)));
    return `<datalist id="${id}">${uniq.map((v) => `<option value="${U.esc(v)}"></option>`).join('')}</datalist>`;
  }

  function field(label, control, opt) {
    return `<div class="field${opt && opt.span ? ' ' + opt.span : ''}">
      <label class="field-label" for="${opt.id}">${label}${opt.req ? ' <span class="req">*</span>' : ' <span class="opt">选填</span>'}</label>
      ${control}
      ${opt.hint ? `<div class="field-hint">${opt.hint}</div>` : ''}
    </div>`;
  }

  function errorBox() {
    return `<div class="import-error-box" id="form-errors" hidden></div>`;
  }

  function adForm(DB, state) {
    const ed = state.editingAdId ? DB.ads.find((r) => r.id === state.editingAdId) : null;
    const v = (k, d) => (ed ? U.esc(ed[k]) : (d == null ? '' : U.esc(d)));
    const campaigns = DB.ads.map((r) => r.campaign).concat(NG.content.CAMPAIGN_TEMPLATES.map((c) => c.name));
    const adGroups = DB.ads.map((r) => r.adGroup).concat(NG.content.CAMPAIGN_TEMPLATES.map((c) => c.name.replace('SP-', 'AG-')));
    const targets = DB.ads.map((r) => r.target).concat(['close-match', 'loose-match', 'substitutes', 'complements']);
    const tt = ed ? ed.targetingType : 'auto';
    const mt = ed ? ed.matchType : 'auto';
    const ttOpts = [['auto', '自动投放（auto）'], ['keyword', '关键词（keyword）'], ['asin', '商品 ASIN（asin）']];
    const mtOpts = [['auto', '自动（auto）'], ['exact', '精准（exact）'], ['phrase', '词组（phrase）'], ['broad', '广泛（broad）'], ['asin', 'ASIN（asin）']];
    function numField(name, label, ie) {
      return `<div class="field"><label class="field-label" for="ad-${name}">${label} <span class="req">*</span></label>
        <input class="input num-input" id="ad-${name}" name="${name}" type="text" inputmode="${ie}" value="${v(name)}" placeholder="0" data-input="ad-preview" autocomplete="off"></div>`;
    }
    return `<div class="card card-pad entry-card${ed ? ' editing' : ''}">
      <div class="entry-form-head">
        <div class="entry-form-title">${icon('zap', 17)} 录入广告数据 ${ed ? '<span class="entry-mode-tag">正在编辑</span>' : ''}</div>
        <span class="muted" style="font-size:11.5px">一行 = 某天 × 某活动 × 某投放/搜索词 · 同键再次保存会自动覆盖</span>
      </div>
      <form id="ad-form" novalidate autocomplete="off">
        <input type="hidden" name="id" value="${ed ? U.esc(ed.id) : ''}">
        ${errorBox()}
        <div class="form-grid c4">
          ${field('日期', `<input class="input" type="date" id="ad-date" name="date" value="${v('date', U.todayISO())}" required>`, { id: 'ad-date', req: true })}
          ${field('广告活动', `<input class="input" id="ad-campaign" name="campaign" list="ad-campaign-list" value="${v('campaign')}" placeholder="如 SP-Auto-探索" required>`, { id: 'ad-campaign', req: true })}
          ${field('广告组', `<input class="input" id="ad-adgroup" name="adGroup" list="ad-adgroup-list" value="${v('adGroup')}" placeholder="如 AG-Auto-探索">`, { id: 'ad-adgroup', req: false })}
          ${field('投放类型', `<select class="select" id="ad-targeting" name="targetingType" data-change="ad-targeting-type">${ttOpts.map(([k, l]) => `<option value="${k}"${tt === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`, { id: 'ad-targeting', req: true })}
          ${field('匹配方式', `<select class="select" id="ad-match" name="matchType">${mtOpts.map(([k, l]) => `<option value="${k}"${mt === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`, { id: 'ad-match', req: true })}
          ${field('投放词 / ASIN / 自动投放组', `<input class="input" id="ad-target" name="target" list="ad-target-list" value="${v('target')}" placeholder="如 3d printer nozzle / B0… / close-match" required>`, { id: 'ad-target', req: true, span: 'span-2', hint: '自动活动填 close-match、loose-match 等；关键词活动填投放词；ASIN 活动填竞品 ASIN。' })}
          ${field('客户搜索词', `<input class="input" id="ad-term" name="searchTerm" value="${v('searchTerm')}" placeholder="自动活动填搜索词报告里的客户搜索词">`, { id: 'ad-term', req: false, span: 'span-2', hint: '选填。留空时按“投放词”聚合诊断；填写后按客户搜索词判定否定 / 放量。' })}
        </div>
        <div class="form-section-title">${icon('barChart', 14)} 效果数据（来自广告活动报表，7 天归因）</div>
        <div class="form-grid c6">
          ${numField('impressions', '展示量', 'numeric')}
          ${numField('clicks', '点击量', 'numeric')}
          ${numField('spend', '花费（$）', 'decimal')}
          ${numField('orders', '订单数', 'numeric')}
          ${numField('units', '销量', 'numeric')}
          ${numField('sales', '广告销售额（$）', 'decimal')}
        </div>
        <div class="live-preview" id="ad-preview">${adPreview({})}</div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 15)}${ed ? '更新记录' : '保存记录'}</button>
          ${ed ? `<button type="button" class="btn btn-ghost" data-action="cancel-edit" data-type="ads">${icon('x', 14)}取消编辑</button>` : ''}
          <span class="spacer"></span>
          <button type="reset" class="btn btn-ghost">${icon('undo', 14)}重置表单</button>
        </div>
        ${datalist('ad-campaign-list', campaigns)}
        ${datalist('ad-adgroup-list', adGroups)}
        ${datalist('ad-target-list', targets)}
      </form>
    </div>`;
  }

  function salesForm(DB, state) {
    const ed = state.editingSaleId ? DB.sales.find((r) => r.id === state.editingSaleId) : null;
    const v = (k, d) => (ed ? U.esc(ed[k]) : (d == null ? '' : U.esc(d)));
    const skus = DB.sales.map((r) => r.sku).concat((DB.products || []).map((p) => p.sku), [DB.meta.sku]);
    const num = (name, label, ie, opt, ph) => `<div class="field"><label class="field-label" for="sale-${name}">${label}${opt ? ' <span class="opt">选填</span>' : ' <span class="req">*</span>'}</label>
      <input class="input num-input" id="sale-${name}" name="${name}" type="text" inputmode="${ie}" value="${v(name)}" placeholder="${ph != null ? ph : (opt ? '0' : '')}" data-input="sales-preview" autocomplete="off"></div>`;
    return `<div class="card card-pad entry-card${ed ? ' editing' : ''}">
      <div class="entry-form-head">
        <div class="entry-form-title">${icon('cart', 17)} 录入销售数据 ${ed ? '<span class="entry-mode-tag">正在编辑</span>' : ''}</div>
        <span class="muted" style="font-size:11.5px">一行 = 某天 × 某 SKU（汇总）· 同键再次保存会自动覆盖</span>
      </div>
      <form id="sales-form" novalidate autocomplete="off">
        <input type="hidden" name="id" value="${ed ? U.esc(ed.id) : ''}">
        ${errorBox()}
        <div class="form-grid c4">
          ${field('日期', `<input class="input" type="date" id="sale-date" name="date" value="${v('date', U.todayISO())}" data-input="sales-preview" required>`, { id: 'sale-date', req: true })}
          ${field('SKU（产品库）', `<input class="input" id="sale-sku" name="sku" list="sales-sku-list" value="${v('sku', DB.meta.sku)}" data-input="sales-preview" required>`, { id: 'sale-sku', req: true, hint: '按产品库 SKU 归属到对应产品（填 ASIN 也可匹配）' })}
          ${num('orders', '订单数', 'numeric')}
          ${num('units', '销量', 'numeric')}
          ${num('grossSales', '销售额（$）', 'decimal')}
          ${num('promoDiscount', '促销折扣（$）', 'decimal', true)}
          ${num('refunds', '退款金额（$）', 'decimal', true)}
          ${num('stock', '可售库存（件）', 'numeric', true, '可留空')}
        </div>
        <div class="live-preview" id="sales-preview">${salesPreview(DB, { date: U.todayISO(), sku: DB.meta.sku })}</div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 15)}${ed ? '更新记录' : '保存记录'}</button>
          ${ed ? `<button type="button" class="btn btn-ghost" data-action="cancel-edit" data-type="sales">${icon('x', 14)}取消编辑</button>` : ''}
          <span class="spacer"></span>
          <button type="reset" class="btn btn-ghost">${icon('undo', 14)}重置表单</button>
        </div>
        ${datalist('sales-sku-list', skus)}
      </form>
    </div>`;
  }

  function trafficForm(DB, state) {
    const ed = state.editingTrafficId ? DB.traffic.find((r) => r.id === state.editingTrafficId) : null;
    const v = (k, d) => (ed ? U.esc(ed[k]) : (d == null ? '' : U.esc(d)));
    const skus = DB.traffic.map((r) => r.sku).concat(DB.sales.map((r) => r.sku), (DB.products || []).map((p) => p.sku), [DB.meta.sku]);
    const num = (name, label, ie, opt, hint) => `<div class="field"><label class="field-label" for="traffic-${name}">${label}${opt ? ' <span class="opt">选填</span>' : ' <span class="req">*</span>'}</label>
      <input class="input num-input" id="traffic-${name}" name="${name}" type="text" inputmode="${ie}" value="${v(name)}" data-input="traffic-preview" placeholder="${opt ? '可留空' : '0'}" autocomplete="off">${hint ? `<div class="field-hint">${hint}</div>` : ''}</div>`;
    return `<div class="card card-pad entry-card${ed ? ' editing' : ''}">
      <div class="entry-form-head">
        <div class="entry-form-title">${icon('eye', 17)} 录入流量数据 ${ed ? '<span class="entry-mode-tag">正在编辑</span>' : ''}</div>
        <span class="muted" style="font-size:11.5px">一行 = 某天 × 某 SKU · 来自业务报告“按子 ASIN”</span>
      </div>
      <form id="traffic-form" novalidate autocomplete="off">
        <input type="hidden" name="id" value="${ed ? U.esc(ed.id) : ''}">
        ${errorBox()}
        <div class="form-grid c5">
          ${field('日期', `<input class="input" type="date" id="traffic-date" name="date" value="${v('date', U.todayISO())}" data-input="traffic-preview" required>`, { id: 'traffic-date', req: true })}
          ${field('SKU（产品库）', `<input class="input" id="traffic-sku" name="sku" list="traffic-sku-list" value="${v('sku', DB.meta.sku)}" data-input="traffic-preview" required>`, { id: 'traffic-sku', req: true })}
          ${num('sessions', 'Sessions（会话数）', 'numeric')}
          ${num('pageViews', '页面浏览量', 'numeric')}
          ${num('buyBoxPct', 'Buy Box 赢得率（%）', 'decimal', true, '选填：留空记为「未填」，不参与 Buy Box 预警判定')}
        </div>
        <div class="live-preview" id="traffic-preview">${trafficPreview(DB, { date: U.todayISO(), sku: DB.meta.sku })}</div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 15)}${ed ? '更新记录' : '保存记录'}</button>
          ${ed ? `<button type="button" class="btn btn-ghost" data-action="cancel-edit" data-type="traffic">${icon('x', 14)}取消编辑</button>` : ''}
          <span class="spacer"></span>
          <button type="reset" class="btn btn-ghost">${icon('undo', 14)}重置表单</button>
        </div>
        ${datalist('traffic-sku-list', skus)}
      </form>
    </div>`;
  }

  /* ---------------- record tables ---------------- */
  function coverageMini(DB, tab) {
    const b = A.getDataBounds(DB);
    const total = b.count;
    const cov = NG.validation.buildCoverage(DB);
    return ['ads', 'sales', 'traffic'].map((k) => {
      const n = cov.counts[k];
      const warn = total > 0 && n < total;
      return `<span class="cov-badge ${k}${warn ? ' warn' : ''}"><i class="dot"></i>${TAB_META[k].label} ${n}/${total} 天</span>`;
    }).join('');
  }

  function opsCell(type, id) {
    return `<div class="row-actions">
      <button type="button" class="btn btn-xs btn-ghost" data-action="edit-record" data-type="${type}" data-id="${U.esc(id)}" title="编辑" aria-label="编辑">${icon('pencil', 13)}</button>
      <button type="button" class="btn btn-xs btn-ghost" data-action="delete-record" data-type="${type}" data-id="${U.esc(id)}" title="删除" aria-label="删除" style="color:var(--red)">${icon('trash', 13)}</button>
    </div>`;
  }

  function entryTableBody(DB, state) {
    const tab = state.entryTab;
    const q = String(state.entrySearch || '').trim().toLowerCase();
    const rules = DB.rules;
    let rows, pageKey, cols, bodyHtml;

    if (tab === 'ads') {
      pageKey = 'entryAdsPage';
      cols = 12;
      rows = DB.ads
        .filter((r) => !q || [r.date, r.campaign, r.adGroup, r.target, r.searchTerm, r.targetingType, r.matchType].some((x) => String(x || '').toLowerCase().includes(q)))
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || a.campaign.localeCompare(b.campaign) || a.target.localeCompare(b.target));
      const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      const page = U.clamp(state[pageKey] || 1, 1, pages);
      const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      bodyHtml = slice.length ? slice.map((r) => {
        const ctr = r.impressions > 0 ? r.clicks / r.impressions * 100 : null;
        const acos = r.sales > 0 ? r.spend / r.sales * 100 : null;
        return `<tr>
          <td class="nowrap strong">${U.esc(r.date)}</td>
          <td><div class="cell-main">${U.esc(r.campaign)}</div><span class="sub">${U.esc(r.adGroup || '—')}</span></td>
          <td><div class="term-cell"><div class="term-main">${U.esc(r.searchTerm || U.targetDisplay(r.target))}</div><div class="term-sources">${UI.typeTag(r.targetingType)}${UI.matchTag(r.matchType)}${r.searchTerm ? `<span class="term-source">投放：${U.esc(U.targetDisplay(r.target))}</span>` : ''}</div></div></td>
          <td class="num">${U.num(r.impressions)}</td>
          <td class="num">${U.num(r.clicks)}</td>
          <td class="num">${U.pct(ctr, 2)}</td>
          <td class="num">${U.money(r.spend)}</td>
          <td class="num">${U.num(r.orders)}</td>
          <td class="num">${U.num(r.units)}</td>
          <td class="num">${U.money(r.sales)}</td>
          <td class="num strong">${U.pct(acos)}</td>
          <td class="num">${opsCell('ads', r.id)}</td>
        </tr>`;
      }).join('') : `<tr class="empty-row"><td colspan="${cols}">${q ? '没有匹配的记录，试试其他关键词。' : '还没有广告记录，使用上方表单录入，或导入 CSV 批量写入。'}</td></tr>`;
      return `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>日期</th><th>活动 / 广告组</th><th>投放 / 搜索词</th><th class="num">展示</th><th class="num">点击</th><th class="num">CTR</th><th class="num">花费</th><th class="num">订单</th><th class="num">销量</th><th class="num">广告销售额</th><th class="num">ACOS</th><th class="num">操作</th></tr></thead>
          <tbody>${bodyHtml}</tbody>
        </table></div>${UI.pager(rows.length, page, PAGE_SIZE, 'entryAds')}`;
    }

    if (tab === 'sales') {
      pageKey = 'entrySalesPage';
      cols = 10;
      rows = DB.sales
        .filter((r) => !q || [r.date, r.sku].some((x) => String(x || '').toLowerCase().includes(q)))
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || a.sku.localeCompare(b.sku));
      const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      const page = U.clamp(state[pageKey] || 1, 1, pages);
      const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      bodyHtml = slice.length ? slice.map((r) => {
        const net = U.toNum(r.grossSales) - U.toNum(r.promoDiscount) - U.toNum(r.refunds);
        return `<tr>
          <td class="nowrap strong">${U.esc(r.date)}</td>
          <td class="strong">${U.esc(r.sku)}</td>
          <td class="num">${U.num(r.orders)}</td>
          <td class="num">${U.num(r.units)}</td>
          <td class="num">${U.money(r.grossSales)}</td>
          <td class="num">${U.money(r.promoDiscount)}</td>
          <td class="num">${U.money(r.refunds)}</td>
          <td class="num strong">${U.money(net)}</td>
          <td class="num">${r.stock != null ? U.num(r.stock) : '—'}</td>
          <td class="num">${opsCell('sales', r.id)}</td>
        </tr>`;
      }).join('') : `<tr class="empty-row"><td colspan="${cols}">${q ? '没有匹配的记录，试试其他关键词。' : '还没有销售记录，使用上方表单录入，或导入 CSV 批量写入。'}</td></tr>`;
      return `<div class="table-wrap"><table class="data-table">
          <thead><tr><th>日期</th><th>SKU</th><th class="num">订单</th><th class="num">销量</th><th class="num">销售额</th><th class="num">促销折扣</th><th class="num">退款</th><th class="num">净销售</th><th class="num">可售库存</th><th class="num">操作</th></tr></thead>
          <tbody>${bodyHtml}</tbody>
        </table></div>${UI.pager(rows.length, page, PAGE_SIZE, 'entrySales')}`;
    }

    // traffic
    pageKey = 'entryTrafficPage';
    cols = 8;
    const salesMap = {};
    DB.sales.forEach((s) => {
      const v = U.toNum(s.units);
      salesMap[`${s.productId}|${s.date}|${String(s.sku).toLowerCase()}`] = v;
      salesMap[`${s.productId}|${s.date}`] = (salesMap[`${s.productId}|${s.date}`] || 0) + v;
    });
    rows = DB.traffic
      .filter((r) => !q || [r.date, r.sku].some((x) => String(x || '').toLowerCase().includes(q)))
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || a.sku.localeCompare(b.sku));
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = U.clamp(state[pageKey] || 1, 1, pages);
    const slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    bodyHtml = slice.length ? slice.map((r) => {
      let units = salesMap[`${r.productId}|${r.date}|${String(r.sku).toLowerCase()}`];
      if (units == null) units = salesMap[`${r.productId}|${r.date}`];
      const cvr = units != null && r.sessions > 0 ? units / r.sessions * 100 : null;
      const hasBb = r.buyBoxPct != null && String(r.buyBoxPct) !== '';
      const lowBb = hasBb && U.toNum(r.buyBoxPct) < U.toNum(rules.lowBuyBox, 90);
      return `<tr${lowBb ? ' class="row-warn"' : ''}>
          <td class="nowrap strong">${U.esc(r.date)}</td>
          <td class="strong">${U.esc(r.sku)}</td>
          <td class="num">${U.num(r.sessions)}</td>
          <td class="num">${U.num(r.pageViews)}</td>
          <td class="num">${r.sessions > 0 ? (r.pageViews / r.sessions).toFixed(2) : '—'}</td>
          <td class="num">${U.pct(cvr)}</td>
          <td class="num${lowBb ? ' neg strong' : ''}${hasBb ? '' : ' muted'}">${hasBb ? U.pct(r.buyBoxPct) + (lowBb ? ' ⚠' : '') : '未填'}</td>
          <td class="num">${opsCell('traffic', r.id)}</td>
        </tr>`;
    }).join('') : `<tr class="empty-row"><td colspan="${cols}">${q ? '没有匹配的记录，试试其他关键词。' : '还没有流量记录，使用上方表单录入，或导入 CSV 批量写入。'}</td></tr>`;
    return `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>日期</th><th>SKU</th><th class="num">Sessions</th><th class="num">页面浏览量</th><th class="num">页均浏览</th><th class="num">转化率</th><th class="num">Buy Box</th><th class="num">操作</th></tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table></div>${UI.pager(rows.length, page, PAGE_SIZE, 'entryTraffic')}`;
  }

  function entry(DB, state) {
    const tab = state.entryTab;
    const meta = TAB_META[tab];
    const counts = { ads: DB.ads.length, sales: DB.sales.length, traffic: DB.traffic.length };
    const head = pageHead(
      'DAILY DATA ENTRY',
      '每日数据',
      '每天花 3 分钟，把昨日的<strong>广告、销售、流量</strong>三张表录进来：顶部可切换当前产品，保存时自动做逻辑校验，同键记录自动覆盖，所有分析、利润、库存与校验实时更新。也可以点击「导入业务报告 / 导入 CSV」直接导入 Amazon 原始报表。',
      `<button type="button" class="btn btn-primary" data-action="open-import" data-type="business">${icon('fileText', 15)}导入业务报告</button><button type="button" class="btn" data-action="open-import" data-type="${tab}">${icon('upload', 15)}导入 CSV</button><a class="btn btn-ghost" href="#/overview">${icon('overview', 15)}查看总览</a>`
    );
    const guide = `<div class="entry-guide">
      <div class="guide-step"><div class="guide-num">1</div><div><div class="guide-title">选择数据表并录入（或直接导入 Amazon 原始报表）</div><div class="guide-desc">当前产品在顶部下拉切换；广告按“日期 × 活动 × 投放/搜索词”一行，销售与流量按“日期 × SKU（产品库）”一行。CSV 导入支持 Amazon 后台原始下载文件：广告搜索词/活动报表、业务报告（按子商品），中英文表头、$ 金额与 % 均可直接识别。</div></div></div>
      <div class="guide-step"><div class="guide-num">2</div><div><div class="guide-title">保存时自动校验</div><div class="guide-desc">点击 ≤ 展示、订单 ≤ 点击、0 点击不花钱、促销 ≤ 销售额等规则即时拦截；库存与 Buy Box 可留空（不参与预警）；与已有记录同键时覆盖，不产生重复。</div></div></div>
      <div class="guide-step"><div class="guide-num">3</div><div><div class="guide-title">利润、库存与门禁实时更新</div><div class="guide-desc">保存后总览 KPI、单品广告利润（按「产品库」到仓成本）、ACOS/TACOS 趋势、补货计划、17 条校验规则与动作清单立即重算。</div></div></div>
    </div>`;
    const tabs = `<div class="tabs" role="tablist" aria-label="数据类型">
      ${Object.keys(TAB_META).map((k) => `<button type="button" role="tab" aria-selected="${tab === k}" class="tab${tab === k ? ' active' : ''}" data-action="entry-tab" data-tab="${k}">${icon(TAB_META[k].icon, 15)}${TAB_META[k].label}<span class="tab-count">${counts[k]}</span></button>`).join('')}
    </div>`;
    const form = tab === 'ads' ? adForm(DB, state) : tab === 'sales' ? salesForm(DB, state) : trafficForm(DB, state);
    const records = `<div class="card card-pad">
      <div class="records-head">
        <div class="records-title">${icon('list', 17)}${meta.label}记录 <span class="muted" style="font-weight:500;font-size:12px">共 ${counts[tab]} 条</span></div>
        <div class="coverage-mini">${coverageMini(DB)}</div>
      </div>
      <div class="table-toolbar">
        <div class="table-filters">
          <div class="search-field">${icon('search', 14)}<input class="input" type="search" data-input="entry-search" value="${U.esc(state.entrySearch || '')}" placeholder="${tab === 'ads' ? '搜索日期 / 活动 / 投放词…' : '搜索日期 / SKU…'}" aria-label="搜索记录"></div>
        </div>
        <div class="table-filters">
          <button type="button" class="btn btn-sm btn-ghost" data-action="download-template" data-type="${tab}">${icon('fileText', 14)}下载模板</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="export-csv" data-type="${tab}">${icon('download', 14)}导出 CSV</button>
        </div>
      </div>
      <div id="entry-table-body">${entryTableBody(DB, state)}</div>
    </div>`;
    return `${head}${guide}${tabs}${form}${records}`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { pageHead, entry, entryTableBody, adPreview, salesPreview, trafficPreview, TAB_META });
})();
