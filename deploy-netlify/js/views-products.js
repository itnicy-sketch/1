/* Product library: per-product costs, packaging, ad profitability and sales profit. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;

  function pn(v) {
    if (v === '' || v == null) return 0;
    const n = U.parseNumber(v);
    return Number.isFinite(n) ? n : 0;
  }
  function pv(label, value) {
    return `<div class="preview-item"><div class="preview-label">${label}</div><div class="preview-value">${value}</div></div>`;
  }
  function statCell(label, value, sub, valueCls) {
    return `<div class="stat-cell"><div class="stat-label">${label}</div><div class="stat-value${valueCls ? ' ' + valueCls : ''}">${value}</div><div class="stat-sub">${sub}</div></div>`;
  }
  function signCls(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }

  const VERDICT = {
    profit: { label: '广告赚钱', cls: 'pill-green' },
    loss: { label: '广告亏损', cls: 'pill-red' },
    none: { label: '未投放广告', cls: 'pill-gray' }
  };

  function costsReady(p) {
    const e = (p && p.economics) || {};
    return U.toNum(e.price) > 0 && (U.toNum(e.purchaseCost) > 0 || U.toNum(e.landedCost) > 0) && U.toNum(e.fbaFee) > 0;
  }

  /* ---------------- live preview (used by product editor) ---------------- */
  function productPreview(vals) {
    vals = vals || {};
    const econIn = {
      price: pn(vals.price),
      couponPct: pn(vals.couponPct),
      referralPct: vals.referralPct === '' || vals.referralPct == null ? 15 : pn(vals.referralPct),
      fbaFee: pn(vals.fbaFee),
      purchaseCost: pn(vals.purchaseCost),
      packagingCost: pn(vals.packagingCost),
      firstLegCost: pn(vals.firstLegCost),
      otherCost: pn(vals.otherCost),
      lengthCm: pn(vals.lengthCm),
      widthCm: pn(vals.widthCm),
      heightCm: pn(vals.heightCm),
      weightG: pn(vals.weightG)
    };
    const e = A.economics({ economics: econIn });
    const vol = e.volumeCm3 || 0;
    const volW = e.volumetricWeightG || 0;
    return pv('到仓成本 / 件', U.money(e.landedCost)) +
      pv('单件贡献（未扣广告）', U.money(e.contributionPerUnit)) +
      pv('保本 ACOS', U.pct(e.breakEvenAcos)) +
      pv('券后单件贡献', U.money(e.effectiveContribution)) +
      pv('券后保本 ACOS', U.pct(e.effectiveBreakEvenAcos)) +
      pv('材积重 / 单件体积', `${volW > 0 ? U.num(volW, 0) + ' g' : '—'} · ${vol > 0 ? (vol / 1000000).toFixed(4) + ' cbm' : '—'}`) +
      `<div class="preview-hint">到仓成本 = 采购 ${U.money(e.purchaseCost)} + 包装 ${U.money(e.packagingCost)} + 头程 ${U.money(e.firstLegCost)} · 单件实重 ${econIn.weightG > 0 ? (econIn.weightG / 1000).toFixed(3) + ' kg' : '—'}（用于补货物流估算）</div>`;
  }

  /* ---------------- product editor ---------------- */
  function edField(label, name, value, opt) {
    opt = opt || {};
    return `<div class="field${opt.span ? ' ' + opt.span : ''}">
      <label class="field-label" for="prod-${name}">${label}${opt.req ? ' <span class="req">*</span>' : ' <span class="opt">选填</span>'}</label>
      <input class="input${opt.num ? ' num-input' : ''}" id="prod-${name}" name="${name}" type="${opt.type || 'text'}"${opt.num ? ' inputmode="decimal"' : ''} value="${U.esc(value == null ? '' : value)}" data-input="product-preview" placeholder="${opt.placeholder || ''}" autocomplete="off">
      ${opt.hint ? `<div class="field-hint">${opt.hint}</div>` : ''}
    </div>`;
  }

  function editorCard(ed, vals) {
    return `<div class="card card-pad entry-card editing" id="product-editor">
      <div class="entry-form-head">
        <div class="entry-form-title">${icon('box', 17)} ${ed ? '编辑产品' : '新增产品'} ${ed ? '<span class="entry-mode-tag">正在编辑</span>' : ''}</div>
        <span class="muted" style="font-size:11.5px">成本与包装参数只影响该产品的利润测算与补货计划，不改动历史记录</span>
      </div>
      <form id="product-editor-form" novalidate autocomplete="off">
        <input type="hidden" name="id" value="${ed ? U.esc(ed.id) : ''}">
        <div class="import-error-box" id="form-errors" hidden></div>
        <div class="form-section-title">${icon('tag', 14)} 基本信息（SKU / ASIN 用于把每日销售、流量与业务报告自动归属到该产品）</div>
        <div class="form-grid c4">
          ${edField('产品名称', 'name', vals.name, { req: true, span: 'span-2', placeholder: '如 0.4mm 硬化钢 3D 打印机喷嘴 5 只装' })}
          ${edField('短名称（下拉显示）', 'shortName', vals.shortName, { placeholder: '留空自动截取名称前 24 字' })}
          ${edField('SKU（卖家 SKU）', 'sku', vals.sku, { req: true, placeholder: '如 NOZ-HS-04-5P' })}
          ${edField('ASIN', 'asin', vals.asin, { placeholder: '如 B0XXXXXXXX' })}
          ${edField('型号 / 规格', 'model', vals.model, { placeholder: '如 HS-04-5P、0.4mm、3 只装' })}
          ${edField('产品分类', 'category', vals.category, { placeholder: '如 3D 打印机配件' })}
          ${edField('上架日期', 'launchDate', vals.launchDate, { req: true, type: 'date', hint: '新品阶段（T-10 / D1–D60）按此日期计算' })}
        </div>
        <div class="form-section-title">${icon('dollar', 14)} 成本结构（USD / 件）</div>
        <div class="form-grid c4">
          ${edField('售价（Listing 价格）', 'price', vals.price, { req: true, num: true, placeholder: '17.99', hint: '未开 Coupon 的标价' })}
          ${edField('Coupon 折扣 %', 'couponPct', vals.couponPct, { num: true, placeholder: '5', hint: '按售价百分比折算单件让利' })}
          ${edField('平台佣金 %', 'referralPct', vals.referralPct, { num: true, placeholder: '15', hint: '多数类目 15%，以实际为准' })}
          ${edField('FBA 配送费 / 件', 'fbaFee', vals.fbaFee, { req: true, num: true, placeholder: '4.60', hint: '按尺寸分段与重量档位' })}
          ${edField('采购成本 / 件', 'purchaseCost', vals.purchaseCost, { req: true, num: true, placeholder: '2.10', hint: '1688 / 工厂含税单价' })}
          ${edField('包装费用 / 件', 'packagingCost', vals.packagingCost, { num: true, placeholder: '0.35', hint: '彩盒、袋子、标签、贴标人工' })}
          ${edField('头程费用 / 件', 'firstLegCost', vals.firstLegCost, { num: true, placeholder: '0.65', hint: '海运 / 空运 / 快递分摊到单件' })}
          ${edField('其他单件成本', 'otherCost', vals.otherCost, { num: true, placeholder: '0.30', hint: '测评、赠品、损耗等分摊' })}
        </div>
        <div class="form-section-title">${icon('box', 14)} 包装尺寸与重量（用于补货物流估算与校验）</div>
        <div class="form-grid c4">
          ${edField('包装长度（cm）', 'lengthCm', vals.lengthCm, { num: true, placeholder: '12' })}
          ${edField('包装宽度（cm）', 'widthCm', vals.widthCm, { num: true, placeholder: '8' })}
          ${edField('包装高度（cm）', 'heightCm', vals.heightCm, { num: true, placeholder: '2.5' })}
          ${edField('包装重量（g）', 'weightG', vals.weightG, { num: true, placeholder: '85', hint: '含包装实重，材积重按 长×宽×高 ÷ 5 估算' })}
        </div>
        <div class="live-preview" id="product-preview">${productPreview(vals)}</div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 15)}${ed ? '保存修改' : '新增产品并设为当前'}</button>
          <button type="button" class="btn btn-ghost" data-action="product-cancel-edit">${icon('x', 14)}取消</button>
          <span class="spacer"></span>
          <button type="reset" class="btn btn-ghost">${icon('undo', 14)}重置表单</button>
        </div>
      </form>
    </div>`;
  }

  /* ---------------- sales-profit table ---------------- */
  function profitRow(s, activeId) {
    const p = s.product, e = s.econ, g = s.agg || {};
    const isActive = p.id === activeId;
    const v = VERDICT[s.verdict];
    const apCls = s.hasAdProfit ? signCls(s.adProfit) : '';
    const cpCls = s.contributionProfit != null ? signCls(s.contributionProfit) : '';
    return `<tr class="${isActive ? 'row-active' : ''}">
      <td>
        <div class="cell-main">${U.esc(p.name)}</div>
        <span class="sub">${U.esc(p.sku)}${p.asin ? ' · ' + U.esc(p.asin) : ''}${isActive ? ' · <span class="pos">当前产品</span>' : ''}</span>
      </td>
      <td class="num">${U.money(e.price)}<span class="sub">券后贡献 ${U.money(e.effectiveContribution)}</span></td>
      <td class="num">${U.pct(e.breakEvenAcos)}<span class="sub">券后 ${U.pct(e.effectiveBreakEvenAcos)}</span></td>
      <td class="num">${U.moneyKpi(s.grossSales)}<span class="sub">销量 ${U.num(g.units)} 件</span></td>
      <td class="num">${U.money(s.adSpend)}</td>
      <td class="num">${U.money(s.adSales)}<span class="sub">ROAS ${g.roas != null ? g.roas.toFixed(2) : '—'}</span></td>
      <td class="num">${U.pct(g.acos)}</td>
      <td class="num strong ${apCls}">${s.hasAdProfit ? U.money(s.adProfit) : '—'}<span class="sub">ROI ${s.adRoi != null ? U.pct(s.adRoi) : '—'}</span></td>
      <td><span class="pill ${v.cls}">${v.label}</span></td>
      <td class="num strong ${cpCls}">${s.contributionProfit != null ? U.money(s.contributionProfit) : '—'}</td>
      <td>
        <div class="row-actions">
          ${!isActive ? `<button type="button" class="btn btn-xs btn-ghost" data-action="use-product" data-id="${U.esc(p.id)}">设为当前</button>` : ''}
          <button type="button" class="btn btn-xs btn-ghost" data-action="product-edit" data-id="${U.esc(p.id)}" title="编辑产品" aria-label="编辑产品">${icon('pencil', 13)}</button>
        </div>
      </td>
    </tr>`;
  }

  /* ---------------- product card ---------------- */
  function productCard(s, DB, activeId, rangeLabel) {
    const p = s.product, e = s.econ, g = s.agg || {};
    const plan = NG.inventory.plan(DB, p, DB.rules);
    const isActive = p.id === activeId;
    const v = VERDICT[s.verdict];
    const ready = costsReady(p);
    const cover = plan.hasStock && plan.daysCover != null ? `${plan.daysCover.toFixed(1)} 天` : '—';
    const coverTotal = plan.hasStock && plan.daysCoverTotal != null ? `${plan.daysCoverTotal.toFixed(1)} 天` : '—';
    const vol = e.volumeCm3 || 0;
    const volW = e.volumetricWeightG || 0;
    const hasDims = e.lengthCm > 0 && e.widthCm > 0 && e.heightCm > 0;
    const costRow = (label, val) => `<div class="prod-cost-row"><span>${label}</span><strong>${val}</strong></div>`;

    return `<div class="prod-card${isActive ? ' active' : ''}">
      <div class="prod-card-head">
        <div>
          <div class="prod-name">${U.esc(p.name)}</div>
          <div class="prod-meta">
            <span>SKU <strong>${U.esc(p.sku)}</strong></span>
            ${p.asin ? `<span>ASIN ${U.esc(p.asin)}</span>` : ''}
            ${p.model ? `<span>型号 ${U.esc(p.model)}</span>` : ''}
            <span>上架 ${U.esc(p.launchDate || '—')}</span>
          </div>
        </div>
        <div class="prod-pills">
          ${isActive ? '<span class="pill pill-brass">当前产品</span>' : ''}
          ${p.category ? `<span class="pill pill-outline">${U.esc(p.category)}</span>` : ''}
          <span class="pill ${v.cls}">${v.label}</span>
        </div>
      </div>

      ${ready ? '' : `<div class="import-notice warn">${icon('alert', 15)}<div>成本未填齐（售价 / 采购成本 / FBA 配送费）：利润、保本 ACOS 与广告盈亏会失真。<button type="button" class="link-btn" data-action="product-edit" data-id="${U.esc(p.id)}">立即补全 ${icon('arrowRight', 12)}</button></div></div>`}

      <div>
        <div class="prod-section-title">成本结构 · 单件（USD）</div>
        <div class="prod-cost-list">
          ${costRow('采购成本', U.money(e.purchaseCost))}
          ${costRow('包装费用', U.money(e.packagingCost))}
          ${costRow('头程费用', U.money(e.firstLegCost))}
          ${costRow('其他单件成本', U.money(e.otherCost))}
          ${costRow('平台佣金 ' + e.referralPct + '%', U.money(e.referralPerUnit))}
          ${costRow('FBA 配送费', U.money(e.fbaFee))}
          ${costRow('到仓成本（采+包+头）', `<span class="ink">${U.money(e.landedCost)}</span>`)}
          ${costRow('单件贡献（未扣广告）', `<span class="${signCls(e.contributionPerUnit)}">${U.money(e.contributionPerUnit)}</span>`)}
        </div>
      </div>

      <div class="prod-stats prod-stats-3">
        <div class="prod-stat"><div class="l">售价 / Coupon</div><div class="v">${U.money(e.price)} <small>· ${U.num(e.couponPct, 1)}%</small></div></div>
        <div class="prod-stat"><div class="l">券后单件贡献</div><div class="v ${signCls(e.effectiveContribution)}">${U.money(e.effectiveContribution)}</div></div>
        <div class="prod-stat"><div class="l">保本 / 券后保本 ACOS</div><div class="v">${U.pct(e.breakEvenAcos)} <small>/ ${U.pct(e.effectiveBreakEvenAcos)}</small></div></div>
      </div>

      <div class="prod-dims">
        <div>包装尺寸：<strong>${hasDims ? `${U.num(e.lengthCm, 1)} × ${U.num(e.widthCm, 1)} × ${U.num(e.heightCm, 1)} cm` : '—'}</strong></div>
        <div>体积 / 材积重：<strong>${vol > 0 ? `${U.num(vol, 0)} cm³ · ${U.num(volW, 0)} g` : '—'}</strong></div>
        <div>单件实重：<strong>${e.weightG > 0 ? (e.weightG / 1000).toFixed(3) + ' kg' : '—'}</strong></div>
        <div>单件体积（头程）：<strong>${vol > 0 ? (vol / 1000000).toFixed(4) + ' cbm' : '—'}</strong></div>
      </div>

      <div>
        <div class="prod-section-title">本区间经营 · ${U.esc(rangeLabel || '当前区间')}</div>
        <div class="prod-stats">
          <div class="prod-stat"><div class="l">销售额</div><div class="v">${U.moneyKpi(s.grossSales)}</div></div>
          <div class="prod-stat"><div class="l">广告花费</div><div class="v">${U.moneyKpi(s.adSpend)}</div></div>
          <div class="prod-stat"><div class="l">广告净利润</div><div class="v ${s.hasAdProfit ? signCls(s.adProfit) : ''}">${s.hasAdProfit ? U.moneyKpi(s.adProfit) : '—'}</div></div>
          <div class="prod-stat"><div class="l">总贡献利润</div><div class="v ${s.contributionProfit != null ? signCls(s.contributionProfit) : ''}">${s.contributionProfit != null ? U.moneyKpi(s.contributionProfit) : '—'}</div></div>
        </div>
      </div>

      <div class="prod-foot">
        <div class="prod-stock">
          <span class="pill ${plan.statusCls}">${plan.statusLabel}</span>
          <span class="muted">在库 <strong>${plan.hasStock ? U.num(plan.onHand) : '—'}</strong> 件 · 可售 <strong>${cover}</strong>${plan.inTransit > 0 ? ` · 含在途 ${coverTotal}` : ''}${plan.suggested > 0 ? ` · 建议补货 <strong>${U.num(plan.suggested)}</strong> 件` : ''}</span>
        </div>
        <div class="prod-foot-actions">
          <button type="button" class="btn btn-xs btn-ghost" data-action="goto-inventory" data-id="${U.esc(p.id)}">${icon('truck', 13)}补货计划</button>
          ${!isActive ? `<button type="button" class="btn btn-xs btn-ghost" data-action="use-product" data-id="${U.esc(p.id)}">${icon('check', 13)}设为当前</button>` : ''}
          <button type="button" class="btn btn-xs btn-ghost" data-action="product-edit" data-id="${U.esc(p.id)}">${icon('pencil', 13)}编辑</button>
          <button type="button" class="btn btn-xs btn-ghost" data-action="product-delete" data-id="${U.esc(p.id)}" style="color:var(--red)">${icon('trash', 13)}删除</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- page ---------------- */
  function products(DB, state, range, validation) {
    const rules = DB.rules || {};
    const list = DB.products || [];
    const activeId = NG.products.resolveId(DB, state.productId);
    const active = NG.products.get(DB, activeId) || list[0] || null;
    const from = range && !range.empty ? range.from : null;
    const to = range && !range.empty ? range.to : null;
    const rangeLabel = range && range.label ? range.label : '全部区间';
    const rows = list.map((p) => NG.products.summary(DB, p, from, to, rules));

    const totSales = rows.reduce((s, r) => s + r.grossSales, 0);
    const totUnits = rows.reduce((s, r) => s + ((r.agg && r.agg.units) || 0), 0);
    const totSpend = rows.reduce((s, r) => s + r.adSpend, 0);
    const totAdSales = rows.reduce((s, r) => s + r.adSales, 0);
    const totProfit = rows.reduce((s, r) => s + (r.hasAdProfit ? r.adProfit : 0), 0);
    const totCP = rows.reduce((s, r) => s + (r.contributionProfit != null ? r.contributionProfit : 0), 0);
    const profitN = rows.filter((r) => r.verdict === 'profit').length;
    const lossN = rows.filter((r) => r.verdict === 'loss').length;
    const adN = rows.filter((r) => r.hasAdProfit).length;
    const readyN = list.filter(costsReady).length;

    const head = NG.views.pageHead(
      'PRODUCT LIBRARY',
      '产品库 · 销售利润',
      '每个产品独立维护<strong>售价、采购成本、包装费用、头程费用、包装尺寸与重量</strong>。支持直接导入 <strong>Amazon 产品管理 / 管理库存 / 费用预览</strong>导出的 CSV：按 SKU 自动采集并填充 FBA 配送费、包装尺寸、重量、产品类目、ASIN、售价、型号、产品名称，之后只需补上采购成本、包装费用、头程费用。系统把产品库与每日广告、销售、流量数据按产品联合，逐产品算出广告净利润、总贡献利润与保本 ACOS，并联动「库存与补货」。',
      `<button type="button" class="btn btn-primary" data-action="product-add">${icon('plus', 15)}新增产品</button>
       <button type="button" class="btn" data-action="open-import" data-type="products">${icon('upload', 15)}导入产品资料</button>
       <button type="button" class="btn btn-ghost" data-action="open-import" data-type="ads">${icon('upload', 15)}导入广告报表</button>
       <button type="button" class="btn btn-ghost" data-action="open-import" data-type="business">${icon('upload', 15)}导入业务报告</button>`
    );

    const editorOpen = !!(state.productEditorOpen || state.editingProductId);
    const ed = state.editingProductId ? NG.products.get(DB, state.editingProductId) : null;
    const E = ed ? (ed.economics || {}) : {};
    const F = (k, d) => (ed ? (E[k] == null ? '' : E[k]) : d);
    const vals = {
      name: ed ? ed.name : '', shortName: ed ? ed.shortName : '', model: ed ? ed.model : '', category: ed ? ed.category : '',
      asin: ed ? ed.asin : '', sku: ed ? ed.sku : '', launchDate: ed ? ed.launchDate : U.todayISO(),
      price: F('price', ''), couponPct: F('couponPct', 0), referralPct: F('referralPct', 15), fbaFee: F('fbaFee', ''),
      purchaseCost: F('purchaseCost', ''), packagingCost: F('packagingCost', 0), firstLegCost: F('firstLegCost', 0), otherCost: F('otherCost', 0),
      lengthCm: F('lengthCm', ''), widthCm: F('widthCm', ''), heightCm: F('heightCm', ''), weightG: F('weightG', '')
    };

    const stats = `<div class="stat-strip">
      ${statCell('产品数', `${U.num(list.length)} 个`, `当前：${U.esc(active ? (active.shortName || active.name) : '—')}`)}
      ${statCell('区间总销售额', U.moneyKpi(totSales), `销量 ${U.num(totUnits)} 件 · ${U.esc(rangeLabel)}`)}
      ${statCell('广告花费', U.moneyKpi(totSpend), `广告销售额 ${U.moneyKpi(totAdSales)} · ROAS ${totSpend > 0 ? (totAdSales / totSpend).toFixed(2) : '—'}`)}
      ${statCell('广告净利润', U.moneyKpi(totProfit), `${profitN} 个赚钱 · ${lossN} 个亏损${adN < list.length ? ` · ${list.length - adN} 个未投放` : ''}`, signCls(totProfit))}
      ${statCell('总贡献利润', U.moneyKpi(totCP), '净销售 − 佣金 − FBA − 到仓成本 − 其他 − 广告花费', signCls(totCP))}
      ${statCell('成本资料完整度', `${readyN} / ${list.length}`, readyN === list.length ? '售价、到仓成本、FBA 已填齐' : '未填齐的产品利润会失真，请点「编辑」补全')}
    </div>`;

    /* profit table */
    const bodyRows = rows.length
      ? rows.map((s) => profitRow(s, activeId)).join('')
      : '<tr class="empty-row"><td colspan="11">还没有产品，点击右上角「新增产品」开始。</td></tr>';
    const profitTable = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">SALES &amp; AD PROFIT</div>
          <div class="card-title">销售利润总表（产品库 × 广告 × 销售）</div>
          <div class="card-sub">${U.esc(rangeLabel)} · 广告净利润 = 广告销量 × 券后单件贡献 − 广告花费；总贡献利润含自然单并已扣广告花费</div>
        </div>
        <div class="card-actions"><a class="link-btn" href="#/inventory">库存与补货 ${icon('arrowRight', 12)}</a></div>
      </div>
      <div class="table-wrap">
        <table class="data-table profit-table">
          <thead><tr>
            <th>产品</th>
            <th class="num">售价 / 券后贡献</th>
            <th class="num">保本 ACOS / 券后</th>
            <th class="num">销售额 / 销量</th>
            <th class="num">广告花费</th>
            <th class="num">广告销售额 / ROAS</th>
            <th class="num">ACOS</th>
            <th class="num">广告净利润 / ROI</th>
            <th>广告结论</th>
            <th class="num">总贡献利润</th>
            <th class="num">操作</th>
          </tr></thead>
          <tbody>${bodyRows}</tbody>
          <tfoot><tr>
            <td>合计 · ${list.length} 个产品</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">${U.moneyKpi(totSales)}<span class="sub">销量 ${U.num(totUnits)} 件</span></td>
            <td class="num">${U.money(totSpend)}</td>
            <td class="num">${U.money(totAdSales)}<span class="sub">ROAS ${totSpend > 0 ? (totAdSales / totSpend).toFixed(2) : '—'}</span></td>
            <td class="num">${U.pct(totAdSales > 0 ? totSpend / totAdSales * 100 : null)}</td>
            <td class="num ${signCls(totProfit)}">${U.money(totProfit)}</td>
            <td>${profitN} 赚 / ${lossN} 亏</td>
            <td class="num ${signCls(totCP)}">${U.money(totCP)}</td>
            <td></td>
          </tr></tfoot>
        </table>
      </div>
      <div class="callout" style="margin-top:14px">${icon('lightbulb', 15)}<div><strong>怎么看这张表：</strong>①「券后单件贡献」= 售价 − Coupon − 平台佣金 − FBA − 到仓成本（采购 + 包装 + 头程）− 其他单件成本，是每卖 1 件真正落袋的钱；②「券后保本 ACOS」= 券后单件贡献 ÷ 售价，<strong>实际 ACOS 低于它，广告才在赚钱</strong>；③「广告净利润」只算广告归因的销量（广告销量 × 券后单件贡献 − 广告花费），没有广告数据的产品显示「未投放广告」；④「总贡献利润」= 全部销量（自然 + 广告）× 券后单件贡献 − 广告花费，判断这个产品整体是否盈利。调整右上角统计区间可看近 7 / 14 / 28 天。</div></div>
    </div>`;

    /* product cards */
    const cards = rows.length
      ? rows.map((s) => productCard(s, DB, activeId, rangeLabel)).join('')
      : '';
    const grid = `<div class="section-head">
        <div>
          <div class="card-kicker">PRODUCT CARDS</div>
          <div class="card-title">产品档案（${list.length}）</div>
          <div class="card-sub">点「编辑」补全或修改成本、包装尺寸与重量；点「设为当前」切换全站分析对象</div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-sm" data-action="product-add">${icon('plus', 14)}新增产品</button>
        </div>
      </div>
      <div class="prod-grid">${cards}</div>`;

    return `${head}${editorOpen ? editorCard(ed, vals) : ''}${stats}${profitTable}${grid}`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { products, productPreview });
})();
