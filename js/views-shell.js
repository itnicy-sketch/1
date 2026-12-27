/* Shell views: sidebar, topbar and overview dashboard. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;

  const ROUTES = [
    { key: 'overview', hash: '#/overview', label: '总览', hint: 'OVERVIEW', icon: 'overview', crumb: '总览', group: 'work' },
    { key: 'products', hash: '#/products', label: '产品库', hint: 'PRODUCTS', icon: 'box', crumb: '产品库 · 销售利润', group: 'work' },
    { key: 'entry', hash: '#/entry', label: '每日数据', hint: 'DATA ENTRY', icon: 'entry', crumb: '每日数据', group: 'work' },
    { key: 'ads', hash: '#/ads', label: '广告分析', hint: 'ADS', icon: 'ads', crumb: '广告分析', group: 'work' },
    { key: 'sales', hash: '#/sales', label: '销售与流量', hint: 'SALES', icon: 'sales', crumb: '销售与流量', group: 'work' },
    { key: 'inventory', hash: '#/inventory', label: '库存与补货', hint: 'INVENTORY', icon: 'truck', crumb: '库存与补货', group: 'work' },
    { key: 'finance', hash: '#/finance', label: '财税报账', hint: 'FINANCE', icon: 'receipt', crumb: '财税报账 · 税务报送版', group: 'work' },
    { key: 'validation', hash: '#/validation', label: '数据校验', hint: 'QA', icon: 'validation', crumb: '数据校验', group: 'work' },
    { key: 'playbook', hash: '#/playbook', label: '运营方法', hint: 'PLAYBOOK', icon: 'playbook', crumb: '运营方法 · 作战手册', group: 'guide' },
    { key: 'settings', hash: '#/settings', label: '参数设置', hint: 'SETTINGS', icon: 'settings', crumb: '参数设置', group: 'guide' }
  ];
  const ROUTE_MAP = {};
  ROUTES.forEach((r) => { ROUTE_MAP[r.key] = r; });

  function sidebar(DB, route) {
    const b = A.getDataBounds(DB);
    const total = DB.ads.length + DB.sales.length + DB.traffic.length;
    const products = DB.products || [];
    const alertCount = products.filter((p) => {
      const pl = NG.inventory.plan(DB, p, DB.rules);
      return pl.status === 'critical' || pl.status === 'warning';
    }).length;
    const alertCls = products.some((p) => NG.inventory.plan(DB, p, DB.rules).status === 'critical') ? 'neg' : alertCount ? 'warn-text' : '';
    function nav(items) {
      return items.map((r) => {
        const active = r.key === route;
        return `<a class="nav-item${active ? ' active' : ''}" href="${r.hash}"${active ? ' aria-current="page"' : ''}>
          <span class="nav-icon">${icon(r.icon, 18)}</span>
          <span class="nav-text">${r.label}</span>
          <span class="nav-hint">${r.hint}</span>
        </a>`;
      }).join('');
    }
    return `
      <div class="brand">
        ${UI.brandMark()}
        <div class="brand-text">
          <div class="brand-name">GROWTH<em>OS</em></div>
          <div class="brand-sub">亚马逊多产品作战台</div>
        </div>
      </div>
      <nav aria-label="主导航">
        <div class="nav-section">
          <div class="nav-label">工作台</div>
          ${nav(ROUTES.filter((r) => r.group === 'work'))}
        </div>
        <div class="nav-section">
          <div class="nav-label">方法论</div>
          ${nav(ROUTES.filter((r) => r.group === 'guide'))}
        </div>
      </nav>
      <div class="sidebar-foot">
        <div class="side-card">
          <div class="side-card-top">
            <span class="side-card-title">数据状态</span>
            <span class="demo-pill${DB.meta.isDemo ? '' : ' live'}"><i class="dot"></i>${DB.meta.isDemo ? '演示数据' : '真实数据'}</span>
          </div>
          <div class="side-status-row">${icon('calendar', 13)}<span>数据截至</span><strong>${U.esc(b.max || '暂无')}</strong></div>
          <div class="side-status-row">${icon('database', 13)}<span><strong>${total}</strong> 条记录 · 本地自动保存</span></div>
          <div class="side-status-row">${icon('box', 13)}<span><strong>${products.length}</strong> 个产品 · <a class="side-link" href="#/products">产品库</a></span></div>
          <div class="side-status-row">${icon('truck', 13)}<span><strong class="${alertCls}">${alertCount}</strong> 个库存预警 · <a class="side-link" href="#/inventory">库存与补货</a></span></div>
          <div class="side-note">数据保存在当前浏览器，清理缓存会丢失；请定期到「参数设置」导出 JSON 备份。</div>
        </div>
      </div>`;
  }

  function topbar(DB, route, state, scopedDB) {
    const scope = scopedDB || DB;
    const meta = ROUTE_MAP[route] || ROUTES[0];
    const b = A.getDataBounds(scope);
    const showRange = ['overview', 'ads', 'sales', 'products'].includes(route);
    const showProduct = ['overview', 'entry', 'ads', 'sales', 'validation'].includes(route) && (DB.products || []).length > 0;
    const pid = NG.products.resolveId(DB, state.productId);
    const parent = meta.group === 'work' ? '工作台' : '方法论';
    const opts = [['7d', '近 7 天'], ['14d', '近 14 天'], ['28d', '近 28 天'], ['all', '全部区间'], ['custom', '自定义区间']];
    let rangeHtml = '';
    if (showRange) {
      const defFrom = b.max ? U.addDays(b.max, -13) : '';
      const cFrom = state.customFrom || defFrom;
      const cTo = state.customTo || (b.max || '');
      const custom = state.rangeKey === 'custom'
        ? `<span class="range-custom"><input type="date" data-change="custom-from" value="${U.esc(cFrom)}" aria-label="开始日期"><span>至</span><input type="date" data-change="custom-to" value="${U.esc(cTo)}" aria-label="结束日期"></span>`
        : '';
      rangeHtml = `<div class="range-control">
        <select class="range-select" data-change="range" aria-label="统计区间">
          ${opts.map(([k, l]) => `<option value="${k}"${state.rangeKey === k ? ' selected' : ''}>${l}</option>`).join('')}
        </select>${custom}
      </div>`;
    }
    const productHtml = showProduct
      ? `<div class="range-control"><select class="range-select product-select" data-change="product-switch" aria-label="当前产品" title="切换当前产品">
          ${DB.products.map((p) => `<option value="${U.esc(p.id)}"${p.id === pid ? ' selected' : ''}>${U.esc(p.shortName || p.name)}${p.sku ? ' · ' + U.esc(p.sku) : ''}</option>`).join('')}
        </select></div>`
      : '';
    return `
      <div class="topbar-left">
        <button type="button" class="icon-btn mobile-only" data-action="toggle-sidebar" aria-label="打开导航">${icon('menu', 18)}</button>
        <div class="crumb"><span class="crumb-parent">${parent}</span>${icon('chevronRight', 13)}<strong>${meta.crumb}</strong></div>
        ${DB.meta.isDemo ? '<span class="topbar-badge"><i class="dot"></i>演示数据</span>' : ''}
      </div>
      <div class="topbar-tools">
        <span class="asof">数据截至 <strong>${U.esc(b.max || '暂无')}</strong></span>
        ${productHtml}
        ${rangeHtml}
        <a class="btn btn-primary btn-sm" href="#/entry">${icon('plus', 15)}<span class="btn-label">录入数据</span></a>
      </div>`;
  }

  function deltaHtml(d) {
    if (!d) return '';
    return `<span class="kpi-delta ${d.cls}">${U.esc(d.text)}</span>`;
  }

  function kpiCard(o) {
    return `<div class="kpi-card">
      <div class="kpi-head"><span class="kpi-label">${icon(o.icon, 15)}${o.label}</span><span class="kpi-code">${o.code}</span></div>
      <div class="kpi-value-row"><span class="kpi-value">${o.value}</span>${deltaHtml(o.delta)}</div>
      <div class="kpi-meta">${o.tag ? `<span class="kpi-tag ${o.tag.cls}">${o.tag.text}</span>` : ''}<span>${o.meta || ''}</span></div>
      <div class="kpi-foot"><div class="kpi-sub">${o.sub || ''}</div><div class="kpi-spark">${o.spark || ''}</div></div>
    </div>`;
  }

  function tipRow(color, name, val) {
    return `<div class="chart-tip-row"><i class="chart-tip-dot" style="background:${color}"></i><span class="chart-tip-name">${name}</span><span class="chart-tip-val">${val}</span></div>`;
  }

  function hero(DB, validation) {
    const st = UI.stageInfo(DB);
    const rules = DB.rules;
    const econ = A.economics(DB);
    const recent = A.recentMetrics(DB, 7);
    const stock = A.stockSnapshot(DB, rules);
    const shortNames = ['上架准备', '冷启动', '数据校准', '放量验证', '盈利优化'];
    const shortRanges = ['T-10 ~ T-1', 'D1 – D7', 'D8 – D14', 'D15 – D30', 'D31 – D60'];

    const phases = shortNames.map((n, i) => {
      const cls = i < st.idx ? 'done' : i === st.idx ? 'active' : '';
      return `<div class="phase-node ${cls}"><span class="phase-dot"></span><div class="phase-name">${n}</div><div class="phase-range">${shortRanges[i]}</div></div>`;
    }).join('');

    // Gauge 1: health score
    const sm = UI.scoreMeta(validation.score);
    const g1 = validation.score == null
      ? `<div class="gauge-body"><div class="ring" style="--size:58px;--val:0;--ring:#5d7479;--ring-bg:rgba(255,255,255,.12);--ring-in:#15262d"><span>—</span></div><div class="gauge-sub">暂无数据可校验</div></div>`
      : `<div class="gauge-body">${UI.ring(validation.score, { size: 58, color: sm.color, label: String(validation.score) })}<div class="gauge-sub ${validation.score >= 90 ? 'good' : validation.score >= 75 ? 'warn' : 'bad'}">${sm.label}<br>严重 ${validation.counts.critical} · 警告 ${validation.counts.warning} · 提示 ${validation.counts.notice}</div></div>`;

    // Gauge 2: 7d ACOS
    let g2;
    if (recent.empty || !recent.agg.hasAds || recent.agg.adSales <= 0) {
      g2 = `<div class="gauge-body"><div class="gauge-value">—</div></div><div class="gauge-sub">近 7 天暂无广告销售额</div>`;
    } else {
      const a = recent.agg.acos;
      const cls = a <= rules.targetAcos ? 'good' : a <= econ.breakEvenAcos ? 'warn' : 'bad';
      const flag = a <= rules.targetAcos ? `达标 · 低于目标 ${(rules.targetAcos - a).toFixed(1)}pp` : a <= econ.breakEvenAcos ? `高于目标 ${(a - rules.targetAcos).toFixed(1)}pp，仍在保本内` : `高于保本线 ${(a - econ.breakEvenAcos).toFixed(1)}pp`;
      g2 = `<div class="gauge-body"><div class="gauge-value">${U.pct(a)}</div></div><div class="gauge-sub ${cls}">${flag}<br>目标 ${rules.targetAcos}% · 保本 ${U.pct(econ.breakEvenAcos)}</div>`;
    }

    // Gauge 3: stock cover
    let g3;
    if (!stock || !stock.hasStock || stock.daysCover == null) {
      g3 = `<div class="gauge-body"><div class="gauge-value">—</div></div><div class="gauge-sub">缺少可售库存数据<br>到「库存与补货」更新在库</div>`;
    } else {
      const d = stock.daysCover;
      const cls = d <= stock.criticalDays ? 'bad' : d <= stock.warnDays ? 'warn' : 'good';
      const flag = d <= stock.criticalDays ? `低于严重线 ${stock.criticalDays} 天` : d <= stock.warnDays ? `低于预警线 ${stock.warnDays} 天` : `库存健康 · 高于 ${stock.warnDays} 天`;
      g3 = `<div class="gauge-body"><div class="gauge-value">${d.toFixed(1)}<small>天</small></div></div><div class="gauge-sub ${cls}">${flag}<br>可售 ${U.num(stock.stock)} 件 · 日均 ${stock.avg7.toFixed(1)} 件</div>`;
    }

    const desc = st.diff < 0
      ? `距上架还有 <strong>${-st.diff}</strong> 天（${st.launchDate}）<span class="sep">·</span>当前阶段 <strong>${U.esc(st.stage.name)}</strong>${DB.meta.asin ? `<span class="sep">·</span>ASIN <strong>${U.esc(DB.meta.asin)}</strong>` : ''}<span class="sep">·</span>参考日期 <strong>${st.refDate}</strong>`
      : `上架第 <strong>${st.day}</strong> 天<span class="sep">·</span>当前阶段 <strong>${U.esc(st.stage.name)}</strong>${st.steady ? '（已过 D60，进入稳态经营）' : ''}${DB.meta.asin ? `<span class="sep">·</span>ASIN <strong>${U.esc(DB.meta.asin)}</strong>` : ''}<span class="sep">·</span>数据截至 <strong>${st.refDate}</strong>`;

    return `<section class="launch-hero" aria-label="新品作战总览">
      <div class="hero-layout">
        <div class="hero-main">
          <div class="hero-kicker"><span class="live-dot"></span>LAUNCH CONTROL · 新品作战总览${DB.meta.isDemo ? ' · 演示数据' : ''}</div>
          <h1 class="hero-title">${U.esc(DB.meta.shortName || DB.meta.productName)}<span class="hero-day">${st.dayLabel}</span></h1>
          <div class="hero-desc">${desc}</div>
          <div class="phase-track" aria-label="新品阶段进度">${phases}</div>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/entry">${icon('plus', 15)}录入今日数据</a>
            <a class="btn" href="#/playbook">${icon('playbook', 15)}查看作战手册</a>
            <a class="btn" href="#/validation">${icon('validation', 15)}数据校验 ${validation.score != null ? `· ${validation.score} 分` : ''}</a>
            <a class="btn" href="#/inventory">${icon('truck', 15)}库存与补货</a>
          </div>
        </div>
        <div class="hero-gauges">
          <div class="gauge-tile"><div class="gauge-label">数据健康分</div>${g1}</div>
          <div class="gauge-tile"><div class="gauge-label">近 7 天 ACOS</div>${g2}</div>
          <div class="gauge-tile"><div class="gauge-label">库存可售</div>${g3}</div>
        </div>
      </div>
    </section>`;
  }

  function actionIcon(sev) {
    return sev === 'critical' || sev === 'warning' ? 'alert' : sev === 'opportunity' ? 'zap' : sev === 'good' ? 'checkCircle' : 'info';
  }

  function chartHead(kicker, title, sub, href, linkLabel) {
    return `<div class="card-head">
      <div class="card-head-main">
        <div class="card-kicker">${kicker}</div>
        <div class="card-title">${title}</div>
        <div class="card-sub">${sub}</div>
      </div>
      ${href ? `<div class="card-actions"><a class="link-btn" href="${href}">${linkLabel} ${icon('arrowRight', 12)}</a></div>` : ''}
    </div>`;
  }

  function overview(DB, state, range, validation) {
    const hasData = A.hasAnyData(DB);
    const rules = DB.rules;
    const econ = A.economics(DB);
    const heroHtml = hero(DB, validation);

    if (!hasData) {
      return `${heroHtml}
      <div class="card">
        <div class="empty">
          <div class="empty-icon">${icon('database', 22)}</div>
          <h3>还没有业务数据</h3>
          <p>当前是空白工作区。建议先到「产品库」录入产品与成本（采购成本、包装费用、头程费用、包装尺寸、重量），再通过 CSV 直接导入 Amazon 原始报表（广告 / 业务报告 / 销售 / 流量）或到「每日数据」逐条录入；每个产品可独立核算广告利润与补货计划。也可以先加载 28 天演示数据（2 个产品）体验完整流程。</p>
          <div class="empty-actions">
            <a class="btn btn-primary" href="#/products">${icon('box', 15)}产品库 · 录入产品</a>
            <a class="btn" href="#/entry">${icon('plus', 15)}录入首条数据</a>
            <button type="button" class="btn" data-action="open-import">${icon('upload', 15)}导入 CSV</button>
            <button type="button" class="btn" data-action="load-demo">${icon('sparkles', 15)}加载演示数据</button>
          </div>
        </div>
      </div>`;
    }

    const agg = A.aggregate(DB, range.from, range.to);
    const prev = range.prev ? A.aggregate(DB, range.prev.from, range.prev.to) : null;
    const series = agg.series;
    const stockTrendHasData = series.some((d) => d.stock != null);
    const target = rules.targetAcos, cap = rules.launchAcosCap;

    /* ---------------- KPI cards ---------------- */
    const prevGross = prev && prev.hasSales ? prev.grossSales : null;
    const prevSpend = prev && prev.hasAds ? prev.adSpend : null;
    const prevAcos = prev && prev.hasAds && prev.adSales > 0 ? prev.acos : null;
    const prevTacos = prev && prev.hasSales && prev.grossSales > 0 ? prev.tacos : null;
    const prevAdSales = prev && prev.hasAds ? prev.adSales : null;
    const prevProfit = prev && prev.hasSales ? prev.contributionProfit : null;

    const acosTag = agg.acos == null
      ? { text: '暂无广告销售', cls: 'info' }
      : agg.acos <= target ? { text: `≤ 目标 ${target}%`, cls: 'pass' }
      : agg.acos <= cap ? { text: `高于目标 ${target}%`, cls: 'near' }
      : { text: `超过上限 ${cap}%`, cls: 'fail' };

    const tacosTag = agg.tacos == null
      ? { text: '暂无销售', cls: 'info' }
      : agg.tacos <= 20 ? { text: '放量期达标 ≤ 20%', cls: 'pass' }
      : agg.tacos <= 26 ? { text: '偏高（目标 ≤ 20%）', cls: 'near' }
      : { text: '过高（目标 ≤ 20%）', cls: 'fail' };

    const profitTag = agg.contributionProfit == null
      ? { text: '暂无销售', cls: 'info' }
      : agg.contributionProfit > 0 ? { text: '贡献为正', cls: 'pass' } : { text: '贡献为负', cls: 'fail' };

    const kpis = [
      kpiCard({
        label: '总销售额', icon: 'dollar', code: 'GROSS SALES',
        value: U.moneyKpi(agg.grossSales),
        delta: U.delta(agg.grossSales, prevGross, 'up'),
        meta: `净销售 ${U.moneyKpi(agg.netSales)} · 订单 ${U.num(agg.orders)}`,
        sub: `对比上一周期 ${U.esc(range.prevLabel || '—')}`,
        spark: NG.charts.sparkline(series.map((d) => d.grossSales), '#24735b')
      }),
      kpiCard({
        label: '广告花费', icon: 'zap', code: 'AD SPEND',
        value: U.moneyKpi(agg.adSpend),
        delta: U.delta(agg.adSpend, prevSpend, 'neutral'),
        meta: `CPC ${U.money(agg.cpc)} · 点击 ${U.num(agg.clicks)}`,
        sub: `广告销售 ${U.moneyKpi(agg.adSales)} · ROAS ${agg.roas != null ? agg.roas.toFixed(2) : '—'}`,
        spark: NG.charts.sparkline(series.map((d) => d.adSpend), '#31444b')
      }),
      kpiCard({
        label: 'ACOS', icon: 'percent', code: 'AD EFFICIENCY',
        value: U.pct(agg.acos),
        delta: U.delta(agg.acos, prevAcos, 'down', true),
        tag: acosTag,
        meta: `目标 ${target}% · 保本 ${U.pct(econ.breakEvenAcos)}`,
        sub: `ROAS ${agg.roas != null ? agg.roas.toFixed(2) : '—'} · 券后保本 ${U.pct(econ.effectiveBreakEvenAcos)}`,
        spark: NG.charts.sparkline(series.map((d) => d.acos), '#bd6f25')
      }),
      kpiCard({
        label: 'TACOS', icon: 'activity', code: 'TOTAL AD COST',
        value: U.pct(agg.tacos),
        delta: U.delta(agg.tacos, prevTacos, 'down', true),
        tag: tacosTag,
        meta: `广告销售占比 ${U.pct(agg.adSalesShare)}`,
        sub: `自然销售占比 ${U.pct(agg.organicShare)} · 自然销售 ${U.moneyKpi(agg.organicSales)}`,
        spark: NG.charts.sparkline(series.map((d) => d.tacos), '#2b9587')
      }),
      kpiCard({
        label: '广告销售额', icon: 'cart', code: 'AD SALES',
        value: U.moneyKpi(agg.adSales),
        delta: U.delta(agg.adSales, prevAdSales, 'up'),
        meta: `广告订单 ${U.num(agg.adOrders)} · 广告销量 ${U.num(agg.adUnits)}`,
        sub: `广告 CVR ${U.pct(agg.adCvr)} · CTR ${U.pct(agg.ctr)}`,
        spark: NG.charts.sparkline(series.map((d) => d.adSales), '#c9853f')
      }),
      kpiCard({
        label: '贡献利润', icon: 'layers', code: 'CONTRIBUTION',
        value: U.moneyKpi(agg.contributionProfit),
        delta: U.delta(agg.contributionProfit, prevProfit, 'up'),
        tag: profitTag,
        meta: `净利率 ${U.pct(agg.netMargin)} · 净销售 ${U.moneyKpi(agg.netSales)}`,
        sub: `已扣广告花费，未含仓储费、长期仓储与税费`,
        spark: NG.charts.sparkline(series.map((d) => d.profit), '#24735b')
      })
    ].join('');

    /* ---------------- Row A: sales mix chart + action panel ---------------- */
    const labels = series.map((d) => U.fmtShort(d.date));
    const mixChart = NG.charts.combo({
      labels,
      height: 262,
      series: [
        { name: '自然销售', type: 'bar', stack: 'sales', color: '#3f9488', data: series.map((d) => d.organicSales) },
        { name: '广告销售', type: 'bar', stack: 'sales', color: '#d29a5a', data: series.map((d) => d.adSales) },
        { name: '广告花费', type: 'line', color: '#2f4550', data: series.map((d) => d.adSpend), width: 2.2 }
      ],
      leftFmt: (v) => U.compactAxis(v),
      ariaLabel: '每日销售构成与广告花费',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#d29a5a', '广告销售', U.money(d.adSales))}
          ${tipRow('#3f9488', '自然销售', U.money(d.organicSales))}
          ${tipRow('#2f4550', '广告花费', U.money(d.adSpend))}
          ${tipRow('#9aa5a5', 'ACOS / TACOS', `${U.pct(d.acos)} / ${U.pct(d.tacos)}`)}
          <div class="chart-tip-note">总销售 ${U.money(d.grossSales)} · 订单 ${d.orders}</div>`;
      }
    });

    const actions = A.generateActions(DB, range.from, range.to, validation, rules);
    const actionItems = actions.length
      ? actions.map((a) => `<div class="action-item sev-${a.severity}">
          <div class="action-ico">${icon(actionIcon(a.severity), 15)}</div>
          <div class="action-content">
            <div class="action-title">${U.esc(a.title)}</div>
            <div class="action-desc">${U.esc(a.desc)}</div>
            <div class="action-cta"><button type="button" class="link-btn" data-action="goto-action" data-route="${U.esc(a.route)}" data-preset="${U.esc(a.preset || '')}">${U.esc(a.label)} ${icon('arrowRight', 12)}</button></div>
          </div>
        </div>`).join('')
      : `<div class="action-empty">${icon('checkCircle', 24)}<span>当前区间没有需要处理的紧急动作，保持节奏。</span></div>`;

    /* ---------------- Trend breakdown: profit / ads / sales / traffic / inventory ---------------- */
    const warnDays = U.toNum(rules.stockWarnDays, 22);
    const critDays = U.toNum(rules.stockCriticalDays, 12);
    const targetDays = Math.max(U.toNum(rules.stockTargetDays, 30), warnDays);
    const costParts = [
      ['采购成本', '#9c6b43', agg.units * econ.purchaseCost],
      ['包装费用', '#d0a36a', agg.units * econ.packagingCost],
      ['头程运费', '#6f93a8', agg.units * econ.firstLegCost],
      ['平台佣金', '#aab6b8', agg.referralFee],
      ['FBA 配送费', '#4f6b74', agg.fbaFee],
      ['其他成本', '#cfc6b4', agg.otherCost],
      ['广告花费', '#2f4550', agg.adSpend]
    ];
    const totalCostRange = costParts.reduce((s, x) => s + x[2], 0);
    const costShare = (v) => (totalCostRange > 0 ? (v / totalCostRange * 100).toFixed(1) + '%' : '—');
    const profitCls = agg.contributionProfit != null ? (agg.contributionProfit >= 0 ? 'pos' : 'neg') : '';
    const costChips = `<div class="trend-chips">
      <div class="trend-chip trend-chip-main"><span class="tc-label">净销售收入</span><strong>${U.moneyKpi(agg.netSales)}</strong></div>
      <div class="trend-chip trend-chip-main"><span class="tc-label">成本费用合计</span><strong>${U.moneyKpi(totalCostRange)}</strong></div>
      <div class="trend-chip trend-chip-main"><span class="tc-label">利润（贡献利润）</span><strong class="${profitCls}">${U.moneyKpi(agg.contributionProfit)}</strong></div>
      <div class="trend-chip trend-chip-main"><span class="tc-label">利润率</span><strong class="${profitCls}">${U.pct(agg.netMargin)}</strong></div>
      ${costParts.map(([name, color, val]) => `<div class="trend-chip"><i class="chart-tip-dot" style="background:${color}"></i><span class="tc-label">${name}</span><strong>${U.moneyKpi(val)}</strong><em>${costShare(val)}</em></div>`).join('')}
    </div>`;

    const profitChart = NG.charts.combo({
      labels,
      height: 292,
      series: [
        { name: '采购成本', type: 'bar', stack: 'cost', color: '#9c6b43', data: series.map((d) => d.units * econ.purchaseCost) },
        { name: '包装费用', type: 'bar', stack: 'cost', color: '#d0a36a', data: series.map((d) => d.units * econ.packagingCost) },
        { name: '头程运费', type: 'bar', stack: 'cost', color: '#6f93a8', data: series.map((d) => d.units * econ.firstLegCost) },
        { name: '平台佣金', type: 'bar', stack: 'cost', color: '#aab6b8', data: series.map((d) => d.referralFee) },
        { name: 'FBA 配送费', type: 'bar', stack: 'cost', color: '#4f6b74', data: series.map((d) => d.fbaFee) },
        { name: '其他成本', type: 'bar', stack: 'cost', color: '#cfc6b4', data: series.map((d) => d.otherCost) },
        { name: '广告花费', type: 'bar', stack: 'cost', color: '#2f4550', data: series.map((d) => d.adSpend) },
        { name: '净销售收入', type: 'line', color: '#24735b', data: series.map((d) => (d.hasSales ? d.netSales : null)), width: 2.5 },
        { name: '当日利润', type: 'line', color: '#c2452f', data: series.map((d) => d.profit), width: 2.4 }
      ],
      leftFmt: (v) => U.compactAxis(v),
      ariaLabel: '每日利润拆解：采购、包装、头程、平台佣金、FBA 配送费、其他成本、广告花费与利润',
      tooltip: (i) => {
        const d = series[i];
        const pc = d.units * econ.purchaseCost, pk = d.units * econ.packagingCost, fl = d.units * econ.firstLegCost;
        const cost = pc + pk + fl + d.referralFee + d.fbaFee + d.otherCost + d.adSpend;
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#24735b', '净销售收入', d.hasSales ? U.money(d.netSales) : '—')}
          ${tipRow('#c2452f', '当日利润', d.profit != null ? U.money(d.profit) : '—')}
          ${tipRow('#9c6b43', '采购成本', U.money(pc))}
          ${tipRow('#d0a36a', '包装费用', U.money(pk))}
          ${tipRow('#6f93a8', '头程运费', U.money(fl))}
          ${tipRow('#aab6b8', '平台佣金', U.money(d.referralFee))}
          ${tipRow('#4f6b74', 'FBA 配送费', U.money(d.fbaFee))}
          ${tipRow('#cfc6b4', '其他成本', U.money(d.otherCost))}
          ${tipRow('#2f4550', '广告花费', U.money(d.adSpend))}
          <div class="chart-tip-note">成本费用合计 ${U.money(cost)} · 销量 ${d.units} 件${d.profit != null ? ` · 利润率 ${U.pct(d.netSales > 0 ? d.profit / d.netSales * 100 : null)}` : ''}</div>`;
      }
    });

    const adsTrend = NG.charts.combo({
      labels,
      height: 260,
      series: [
        { name: '广告花费', type: 'bar', stack: 'spend', color: '#2f4550', data: series.map((d) => d.adSpend) },
        { name: '广告销售额', type: 'bar', stack: 'sales', color: '#d29a5a', data: series.map((d) => d.adSales) },
        { name: 'ACOS', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.acos), width: 2.4 },
        { name: 'TACOS', type: 'line', axis: 'right', color: '#2b9587', data: series.map((d) => d.tacos), width: 2.2 }
      ],
      refs: [
        { value: target, label: `目标 ${target}%`, color: '#2f7d6d', axis: 'right' },
        { value: econ.breakEvenAcos, label: `保本 ${U.pct(econ.breakEvenAcos)}`, color: '#a0483c', axis: 'right' }
      ],
      leftFmt: (v) => U.compactAxis(v),
      rightFmt: (v) => `${Math.round(v)}%`,
      ariaLabel: '广告板块趋势拆解：广告花费、广告销售额、ACOS、TACOS、目标与保本参考线',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#2f4550', '广告花费', U.money(d.adSpend))}
          ${tipRow('#d29a5a', '广告销售额', U.money(d.adSales))}
          ${tipRow('#bd6f25', 'ACOS', U.pct(d.acos))}
          ${tipRow('#2b9587', 'TACOS', U.pct(d.tacos))}
          ${tipRow('#7ea1ba', '展示 / 点击', `${U.num(d.impressions)} / ${U.num(d.clicks)}`)}
          ${tipRow('#c9853f', 'CTR / CPC', `${U.pct(d.ctr)} / ${U.money(d.cpc)}`)}
          <div class="chart-tip-note">广告订单 ${d.adOrders} · 广告销量 ${d.adUnits} · 广告 CVR ${U.pct(d.adCvr)} · ROAS ${d.adSpend > 0 ? (d.adSales / d.adSpend).toFixed(2) : '—'} · 目标 ${target}% / 保本 ${U.pct(econ.breakEvenAcos)}</div>`;
      }
    });

    const salesTrend = NG.charts.combo({
      labels,
      height: 260,
      series: [
        { name: '净销售收入', type: 'bar', stack: 'gs', color: '#24735b', data: series.map((d) => Math.max(0, d.netSales)) },
        { name: '促销折扣', type: 'bar', stack: 'gs', color: '#d0a36a', data: series.map((d) => d.promoDiscount) },
        { name: '退款金额', type: 'bar', stack: 'gs', color: '#a0483c', data: series.map((d) => d.refunds) },
        { name: '销量（右轴）', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.units), width: 2.4 }
      ],
      leftFmt: (v) => U.compactAxis(v),
      rightFmt: (v) => U.compactAxis(v),
      ariaLabel: '销售板块趋势拆解：净销售收入、促销折扣、退款金额与每日销量',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#24735b', '净销售收入', U.money(d.netSales))}
          ${tipRow('#d0a36a', '促销折扣', U.money(d.promoDiscount))}
          ${tipRow('#a0483c', '退款金额', U.money(d.refunds))}
          ${tipRow('#d29a5a', '广告销售', U.money(d.adSales))}
          ${tipRow('#3f9488', '自然销售', U.money(d.organicSales))}
          ${tipRow('#bd6f25', '销量', `${U.num(d.units)} 件`)}
          <div class="chart-tip-note">销售额 ${U.money(d.grossSales)}（= 净销售 + 促销折扣 + 退款）· 订单 ${d.orders} · 客单价 ${U.money(d.aov)}${d.profit != null ? ` · 利润 ${U.money(d.profit)}` : ''}</div>`;
      }
    });

    const trafficTrend = NG.charts.combo({
      labels,
      height: 260,
      series: [
        { name: 'Sessions', type: 'bar', stack: 'sess', color: '#7ea1ba', data: series.map((d) => (d.hasTraffic ? d.sessions : null)) },
        { name: '页面浏览量', type: 'bar', stack: 'pv', color: '#b9c7cf', data: series.map((d) => (d.hasTraffic ? d.pageViews : null)) },
        { name: '广告点击', type: 'bar', stack: 'clk', color: '#d29a5a', data: series.map((d) => d.clicks) },
        { name: '转化率', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.cvr), width: 2.4 },
        { name: 'Buy Box 赢得率', type: 'line', axis: 'right', color: '#2b9587', data: series.map((d) => d.buyBoxPct), width: 2, dashed: true }
      ],
      leftFmt: (v) => U.compactAxis(v),
      rightFmt: (v) => `${v.toFixed(0)}%`,
      ariaLabel: '流量板块趋势拆解：Sessions、页面浏览量、广告点击、转化率与 Buy Box 赢得率',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#7ea1ba', 'Sessions', d.hasTraffic ? U.num(d.sessions) : '—')}
          ${tipRow('#b9c7cf', '页面浏览量', d.hasTraffic ? U.num(d.pageViews) : '—')}
          ${tipRow('#d29a5a', '广告点击', U.num(d.clicks))}
          ${tipRow('#bd6f25', '转化率', U.pct(d.cvr))}
          ${tipRow('#2b9587', 'Buy Box 赢得率', d.buyBoxPct != null ? U.pct(d.buyBoxPct) : '—')}
          <div class="chart-tip-note">${d.hasTraffic ? `人均浏览 ${d.sessions > 0 ? (d.pageViews / d.sessions).toFixed(2) : '—'} 页/次 · 销量 ${d.units} 件` : '当日缺少流量数据'} · CTR ${U.pct(d.ctr)}</div>`;
      }
    });

    const stockTrend = stockTrendHasData
      ? NG.charts.combo({
          labels,
          height: 260,
          series: [
            { name: '可售库存（件）', type: 'bar', color: '#7ea1ba', opacity: 0.88, data: series.map((d) => d.stock) },
            { name: '可售天数（右轴）', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.stockCover), width: 2.4 }
          ],
          refs: [
            { value: warnDays, label: `预警 ${warnDays} 天`, color: '#c98a2a', axis: 'right' },
            { value: critDays, label: `严重 ${critDays} 天`, color: '#a0483c', axis: 'right' }
          ],
          leftFmt: (v) => U.compactAxis(v),
          rightFmt: (v) => `${Math.round(v)}天`,
          ariaLabel: '库存与补货趋势：每日可售库存与可售天数',
          tooltip: (i) => {
            const d = series[i];
            const flag = d.stockCover == null ? '' : d.stockCover <= critDays ? ' · 低于严重线' : d.stockCover <= warnDays ? ' · 低于预警线' : d.stockCover <= targetDays ? ' · 低于目标水位' : ' · 库存充足';
            return `<div class="chart-tip-title">${d.date}</div>
              ${tipRow('#7ea1ba', '可售库存', d.stock != null ? `${U.num(d.stock)} 件` : '—')}
              ${tipRow('#bd6f25', '可售天数', d.stockCover != null ? `${d.stockCover.toFixed(1)} 天` : '—')}
              ${tipRow('#3f9488', '当日销量 / 销售额', `${d.units} 件 / ${U.money(d.grossSales)}`)}
              <div class="chart-tip-note">可售天数 = 当日库存 ÷ 近 7 日均销量 · 预警 ${warnDays} 天 / 严重 ${critDays} 天 / 目标 ${targetDays} 天${flag}</div>`;
          }
        })
      : `<div class="chart-empty">当前区间没有「可售库存」数据：导入带库存列的销售 / 业务报告，或到「库存与补货」更新在库后再看库存趋势。</div>`;

    const trendSection = `<div class="section-head trend-head">
        <div>
          <div class="card-kicker">TREND BREAKDOWN</div>
          <div class="card-title">各板块趋势拆解</div>
          <div class="card-sub">${U.esc(range.fullLabel || range.label || '')} · 每个板块拆成「构成项（柱）+ 效率指标（折线）」，悬停任意一天查看明细；顶部统计区间对全部趋势图生效</div>
        </div>
        <div class="card-actions trend-links">
          <a class="link-btn" href="#/ads">广告分析 ${icon('arrowRight', 12)}</a>
          <a class="link-btn" href="#/sales">销售与流量 ${icon('arrowRight', 12)}</a>
          <a class="link-btn" href="#/inventory">库存与补货 ${icon('arrowRight', 12)}</a>
          <a class="link-btn" href="#/finance">财税报账 ${icon('arrowRight', 12)}</a>
        </div>
      </div>
      <div class="card card-pad chart-card trend-card">
        ${chartHead('PROFIT BRIDGE', '利润趋势拆解', '堆叠柱 = 成本费用构成（采购成本 + 包装费用 + 头程运费 + 平台佣金 + FBA 配送费 + 其他成本 + 广告花费）· 折线 = 净销售收入 与 当日利润（利润 = 净销售收入 − 全部成本费用）', '#/finance', '财税报账')}
        ${costChips}
        ${profitChart}
      </div>
      <div class="dash-two">
        <div class="card card-pad chart-card">
          ${chartHead('ADS TREND', '广告板块趋势拆解', '分组柱 = 广告花费 / 广告销售额 · 折线 = ACOS / TACOS（右轴，含目标与保本参考线）', '#/ads', '广告分析')}
          ${adsTrend}
        </div>
        <div class="card card-pad chart-card">
          ${chartHead('SALES TREND', '销售板块趋势拆解', '堆叠柱 = 净销售收入 + 促销折扣 + 退款金额 = 销售额 · 折线 = 每日销量（右轴）', '#/sales', '销售与流量')}
          ${salesTrend}
        </div>
      </div>
      <div class="dash-two">
        <div class="card card-pad chart-card">
          ${chartHead('TRAFFIC TREND', '流量板块趋势拆解', '分组柱 = Sessions / 页面浏览量 / 广告点击 · 折线 = 转化率 / Buy Box 赢得率（右轴）', '#/sales', '流量明细')}
          ${trafficTrend}
        </div>
        <div class="card card-pad chart-card">
          ${chartHead('INVENTORY TREND', '库存与补货趋势拆解', '柱 = 每日可售库存 · 折线 = 可售天数（右轴，含预警 / 严重参考线）', '#/inventory', '库存与补货')}
          ${stockTrend}
        </div>
      </div>`;

    /* ---------------- Row C: gates + campaign summary ---------------- */
    const gates = A.gateMetrics(DB, rules);
    const st = UI.stageInfo(DB);
    const stageTasks = st.stage.tasks || [];
    const doneTasks = stageTasks.filter((_, i) => DB.tasks[`${st.stage.id}-${i}`]).length;
    const progressPct = stageTasks.length ? Math.round(doneTasks / stageTasks.length * 100) : 0;
    const gateItems = gates.items.map((g) => `<div class="gate-item ${g.pass ? 'pass' : 'fail'}">
        <div class="gate-state">${icon(g.pass ? 'check' : 'x', 13)}</div>
        <div class="gate-body">
          <div class="gate-label"><span>${U.esc(g.label)}</span><span class="gate-value">${U.esc(g.value)}</span></div>
          <div class="gate-hint">${U.esc(g.hint)}</div>
          <div class="gate-track"><span style="width:${U.clamp(g.ratio, 0, 100).toFixed(0)}%"></span></div>
        </div>
      </div>`).join('');
    const gateSub = gates.week ? `近 7 天（${U.fmtShort(gates.week.from)} – ${U.fmtShort(gates.week.to)}）自动判定 · 4 项全部通过再放大预算` : '暂无足够数据';
    const gateCard = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">D30 GATE</div>
          <div class="card-title">D30 放量验收门禁</div>
          <div class="card-sub">${gateSub}</div>
        </div>
        <div class="card-actions"><a class="link-btn" href="#/playbook">作战手册 ${icon('arrowRight', 12)}</a></div>
      </div>
      <div class="gate-list">${gateItems}</div>
      <div class="gate-foot">
        <div class="mini-progress"><span>「${U.esc(st.stage.name)}」任务</span><div class="bar"><span style="width:${progressPct}%"></span></div><strong>${doneTasks}/${stageTasks.length}</strong></div>
        <a class="link-btn" href="#/playbook">打开阶段清单 ${icon('arrowRight', 12)}</a>
      </div>
    </div>`;

    const camps = A.campaignSummary(DB, range.from, range.to, rules);
    const campRows = camps.length
      ? camps.map((c) => {
          const sm = A.campaignStatusMeta(c.status);
          return `<tr>
            <td><button type="button" class="link-btn" data-action="open-campaign" data-campaign="${U.esc(c.campaign)}">${U.esc(c.campaign)}</button><span class="sub">${U.esc(U.targetingLabel(c.targetingType))} · ${U.esc(U.matchLabel(c.matchType))}</span></td>
            <td class="num">${U.money(c.spend)}</td>
            <td class="num">${U.money(c.sales)}</td>
            <td class="num strong">${U.pct(c.acos)}</td>
            <td class="num">${U.num(c.orders)}</td>
            <td><span class="pill ${sm.cls}">${sm.label}</span></td>
          </tr>`;
        }).join('')
      : '<tr class="empty-row"><td colspan="6">当前区间暂无广告数据</td></tr>';
    const campCard = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">CAMPAIGNS</div>
          <div class="card-title">活动表现</div>
          <div class="card-sub">${U.esc(range.label)} · 点击活动名查看投放明细</div>
        </div>
        <div class="card-actions"><a class="link-btn" href="#/ads">广告分析 ${icon('arrowRight', 12)}</a></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>活动</th><th class="num">花费</th><th class="num">广告销售</th><th class="num">ACOS</th><th class="num">订单</th><th>状态</th></tr></thead>
          <tbody>${campRows}</tbody>
        </table>
      </div>
    </div>`;

    return `${heroHtml}
      <div class="kpi-grid">${kpis}</div>
      ${trendSection}
      <div class="dash-split">
        <div class="card card-pad chart-card">
          <div class="card-head">
            <div class="card-head-main">
              <div class="card-kicker">SALES MIX</div>
              <div class="card-title">销售构成与广告花费</div>
              <div class="card-sub">${U.esc(range.fullLabel)} · 堆叠柱为自然销售 + 广告销售，折线为广告花费</div>
            </div>
          </div>
          ${mixChart}
        </div>
        <div class="card card-pad action-panel">
          <div class="card-head">
            <div class="card-head-main">
              <div class="card-kicker">ACTION QUEUE</div>
              <div class="card-title">今日动作</div>
              <div class="card-sub">按优先级排序 · 共 ${actions.length} 条建议</div>
            </div>
          </div>
          <div class="action-list">${actionItems}</div>
        </div>
      </div>
      <div class="dash-split">
        ${gateCard}
        ${campCard}
      </div>`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { ROUTES, ROUTE_MAP, sidebar, topbar, kpiCard, hero, overview });
})();
