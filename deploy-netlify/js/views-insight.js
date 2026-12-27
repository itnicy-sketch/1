/* Sales/traffic page and validation center. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;

  function statCell(label, value, sub) {
    return `<div class="stat-cell"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-sub">${sub}</div></div>`;
  }
  function tipRow(color, name, val) {
    return `<div class="chart-tip-row"><i class="chart-tip-dot" style="background:${color}"></i><span class="chart-tip-name">${name}</span><span class="chart-tip-val">${val}</span></div>`;
  }

  /* ======================================================================
     Sales & traffic
     ====================================================================== */
  function sales(DB, state, range, validation) {
    const rules = DB.rules;
    const agg = A.aggregate(DB, range.from, range.to);
    const head = NG.views.pageHead(
      'SALES & TRAFFIC',
      '销售与流量',
      `当前产品：<strong>${U.esc(DB.meta.shortName || DB.meta.productName)}</strong>（顶部可切换）。把广告放回生意里看：<strong>净销售额、Sessions、转化率、Buy Box、库存与贡献利润</strong>（成本按「产品库」）。当前区间 ${U.esc(range.label)}。`,
      `<button type="button" class="btn btn-primary" data-action="open-import" data-type="business">${icon('fileText', 15)}导入业务报告</button><button type="button" class="btn" data-action="open-import" data-type="sales">${icon('upload', 15)}导入销售 CSV</button><button type="button" class="btn btn-ghost" data-action="open-import" data-type="traffic">${icon('upload', 15)}导入流量 CSV</button><a class="btn btn-ghost" href="#/entry">${icon('plus', 15)}录入数据</a>`
    );

    if (!agg.hasSales && !agg.hasTraffic) {
      return `${head}<div class="card"><div class="empty">
        <div class="empty-icon">${icon('sales', 22)}</div>
        <h3>当前区间暂无销售与流量数据</h3>
        <p>所选区间（${U.esc(range.fullLabel || range.label || '—')}）内没有销售或流量记录。可以切换右上角统计区间，或导入 Amazon 业务报告（按子商品，一次写入销售 + 流量）、录入 / 导入销售数据。</p>
        <div class="empty-actions">
          <button type="button" class="btn btn-primary" data-action="open-import" data-type="business">${icon('fileText', 15)}导入业务报告</button>
          <a class="btn" href="#/entry">${icon('plus', 15)}去录入数据</a>
          <button type="button" class="btn btn-ghost" data-action="open-import" data-type="sales">${icon('upload', 15)}导入销售 CSV</button>
          <button type="button" class="btn btn-ghost" data-action="open-import" data-type="traffic">${icon('upload', 15)}导入流量 CSV</button>
        </div>
      </div></div>`;
    }

    const series = agg.series;
    const labels = series.map((d) => U.fmtShort(d.date));
    const stock = A.stockSnapshot(DB, rules);
    const recent = A.recentMetrics(DB, 7);
    const r = recent.agg;

    /* ---- stat strip ---- */
    const cvrOk = agg.cvr != null && agg.cvr >= rules.minCvr;
    const cvrSub = agg.cvr == null ? '暂无流量数据' : cvrOk ? `<span class="pos">达标</span> · 目标 ≥ ${rules.minCvr}%` : `<span class="warn-text">低于目标</span> · 目标 ≥ ${rules.minCvr}%`;
    let stockSub = '缺少库存数据 · 到「库存与补货」更新在库';
    if (stock && stock.hasStock && stock.daysCover != null) {
      const ok = stock.daysCover > stock.warnDays;
      stockSub = `可售 ${U.num(stock.stock)} 件 · 日均 ${stock.avg7.toFixed(1)} 件 · ${ok ? `<span class="pos">高于 ${stock.warnDays} 天预警线</span>` : `<span class="neg">低于 ${stock.daysCover <= stock.criticalDays ? '严重线 ' + stock.criticalDays : '预警线 ' + stock.warnDays} 天</span>`}`;
    }
    const stats = `<div class="stat-strip">
      ${statCell('净销售额', U.moneyKpi(agg.netSales), `毛销售 ${U.moneyKpi(agg.grossSales)} · 促销+退款 ${U.moneyKpi(agg.promoDiscount + agg.refunds)}`)}
      ${statCell('订单 / 销量', `${U.num(agg.orders)} / ${U.num(agg.units)}`, `贡献利润 ${U.moneyKpi(agg.contributionProfit)} · 净利率 ${U.pct(agg.netMargin)}`)}
      ${statCell('Sessions', U.num(agg.sessions), `页面浏览 ${U.num(agg.pageViews)} · 页均 ${agg.sessions > 0 ? (agg.pageViews / agg.sessions).toFixed(2) : '—'}`)}
      ${statCell('转化率', U.pct(agg.cvr), cvrSub)}
      ${statCell('客单价', U.money(agg.aov), `件单价 ${U.money(agg.units > 0 ? agg.grossSales / agg.units : null)} · 平均 Buy Box ${U.pct(agg.avgBuyBox)}`)}
      ${statCell('库存可售', stock && stock.hasStock && stock.daysCover != null ? `${stock.daysCover.toFixed(1)} 天` : '—', stockSub)}
    </div>`;

    /* ---- charts ---- */
    const sessChart = NG.charts.combo({
      labels,
      height: 246,
      series: [
        { name: 'Sessions', type: 'bar', color: '#7ea1ba', opacity: 0.88, data: series.map((d) => (d.hasTraffic ? d.sessions : null)) },
        { name: '转化率', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.cvr), width: 2.4 }
      ],
      leftFmt: (v) => U.compactAxis(v),
      rightFmt: (v) => `${v.toFixed(1)}%`,
      ariaLabel: 'Sessions 与转化率趋势',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#7ea1ba', 'Sessions', d.hasTraffic ? U.num(d.sessions) : '—')}
          ${tipRow('#bd6f25', '转化率', U.pct(d.cvr))}
          ${tipRow('#3f9488', '销量', U.num(d.units))}
          ${tipRow('#d29a5a', '广告点击', U.num(d.clicks))}
          <div class="chart-tip-note">${d.hasTraffic ? `页均浏览 ${d.sessions > 0 ? (d.pageViews / d.sessions).toFixed(2) : '—'}` : '当日缺少流量数据'}</div>`;
      }
    });

    const bbChart = NG.charts.combo({
      labels,
      height: 246,
      series: [
        { name: 'Buy Box 赢得率', type: 'line', color: '#2b9587', data: series.map((d) => (d.hasTraffic ? d.buyBoxPct : null)), width: 2.4 },
        { name: '库存可售天数', type: 'line', axis: 'right', color: '#bd6f25', data: series.map((d) => d.stockCover), width: 2.2 },
        { name: '销量', type: 'bar', color: '#e2c9a6', opacity: 0.6, data: series.map((d) => d.units), hideTip: true, hiddenLegend: true }
      ],
      refs: [{ value: rules.lowBuyBox, label: `Buy Box 预警 ${rules.lowBuyBox}%`, color: '#a0483c' }],
      leftFmt: (v) => `${Math.round(v)}%`,
      rightFmt: (v) => `${Math.round(v)}天`,
      ariaLabel: 'Buy Box 与库存可售天数趋势',
      tooltip: (i) => {
        const d = series[i];
        return `<div class="chart-tip-title">${d.date}</div>
          ${tipRow('#2b9587', 'Buy Box', d.hasTraffic ? U.pct(d.buyBoxPct) : '—')}
          ${tipRow('#bd6f25', '库存可售', d.stockCover != null ? `${d.stockCover.toFixed(1)} 天` : '—')}
          ${tipRow('#31444b', '库存 / 销量', `${d.stock != null ? U.num(d.stock) : '—'} / ${U.num(d.units)}`)}
          ${tipRow('#7ea1ba', 'Sessions', d.hasTraffic ? U.num(d.sessions) : '—')}
          <div class="chart-tip-note">Buy Box 预警线 ${rules.lowBuyBox}% · 库存预警 ${rules.stockWarnDays} 天 / 严重 ${rules.stockCriticalDays} 天</div>`;
      }
    });

    const charts = `<div class="dash-two">
      <div class="card card-pad chart-card">
        <div class="card-head"><div class="card-head-main"><div class="card-kicker">TRAFFIC</div><div class="card-title">Sessions 与转化率</div><div class="card-sub">柱为 Sessions（左轴），线为转化率（右轴）· 转化率 = 销量 ÷ Sessions</div></div></div>
        ${sessChart}
      </div>
      <div class="card card-pad chart-card">
        <div class="card-head"><div class="card-head-main"><div class="card-kicker">BUY BOX & STOCK</div><div class="card-title">Buy Box 与库存可售天数</div><div class="card-sub">左轴 Buy Box 赢得率，右轴库存可售天数 · 淡色柱为销量</div></div></div>
        ${bbChart}
      </div>
    </div>`;

    /* ---- diagnosis cards (recent 7 days) ---- */
    const diag = [];

    // 1. Conversion
    if (!r || !r.hasTraffic || r.sessions === 0) {
      diag.push({ cls: 'info', ico: 'cursor', title: '转化承接 · 暂无流量数据', desc: '近 7 天没有 Sessions 记录。录入流量数据后，这里会评估流量承接能力与广告 CVR。' });
    } else {
      const cvr = r.cvr;
      const cls = cvr != null && cvr >= rules.minCvr ? 'good' : cvr != null && cvr >= rules.minCvr * 0.7 ? 'warn' : 'bad';
      const advice = cls === 'good' ? '承接合格，可以放心放大流量。' : cls === 'warn' ? '略低于目标：优先检查价格、Coupon、主图、评分与适配说明。' : '明显偏低：先修 Listing 转化，再加预算或提价，否则流量越贵越亏。';
      const adPart = r.hasAds && r.clicks > 0 ? ` 广告 CVR <strong>${U.pct(r.adCvr)}</strong>（${U.num(r.adOrders)} 单 ÷ ${U.num(r.clicks)} 点击）。` : '';
      diag.push({ cls, ico: 'cursor', title: `转化承接 · ${U.pct(cvr)}`, desc: `近 7 天 <strong>${U.num(r.units)}</strong> 件销量 ÷ <strong>${U.num(r.sessions)}</strong> Sessions，目标 ≥ ${rules.minCvr}%。${adPart} ${advice}` });
    }

    // 2. Traffic structure
    if (!r || !r.hasSales || !(r.grossSales > 0)) {
      diag.push({ cls: 'info', ico: 'layers', title: '流量结构 · 暂无销售数据', desc: '近 7 天没有销售记录。录入销售数据后，这里会评估自然销售占比与广告依赖度。' });
    } else {
      const organic = r.organicShare;
      const cls = organic >= 45 ? 'good' : organic >= 30 ? 'warn' : 'bad';
      const advice = cls === 'good' ? '自然流量已接棒，广告可以逐步转向利润优化。' : cls === 'warn' ? '仍偏依赖广告：继续收割好词、优化 Listing 自然排名。' : '高度依赖广告：先把 ACOS 压到目标内，再谈放量，否则 TACOS 会吃掉利润。';
      diag.push({ cls, ico: 'layers', title: `自然销售占比 ${U.pct(organic)}`, desc: `近 7 天广告销售 <strong>${U.moneyKpi(r.adSales)}</strong>，占比 ${U.pct(r.adSalesShare)}；TACOS <strong>${U.pct(r.tacos)}</strong>（门禁 ≤ 20%）。${advice}` });
    }

    // 3. Stock & Buy Box
    if (!stock || !stock.hasStock) {
      diag.push({ cls: 'info', ico: 'box', title: '库存与 Buy Box · 缺少库存数据', desc: '还没有可售库存记录，无法计算可售天数。到「库存与补货 → 更新在库」填入当前实际可售库存，或在「每日数据 → 销售数据」的可售库存字段填写。' });
    } else {
      const d = stock.daysCover;
      const lowRows = (DB.traffic || []).filter((t) => t.date >= recent.from && t.date <= recent.to && t.buyBoxPct != null && String(t.buyBoxPct) !== '' && U.toNum(t.buyBoxPct) < rules.lowBuyBox);
      const lowDays = new Set(lowRows.map((t) => t.date)).size;
      const minBb = lowRows.length ? Math.min(...lowRows.map((t) => U.toNum(t.buyBoxPct))) : null;
      const cls = d != null && d <= stock.criticalDays ? 'bad' : (d != null && d <= stock.warnDays) || lowDays > 0 ? 'warn' : 'good';
      const stockAdvice = d == null ? '' : d <= stock.criticalDays ? `仅可售 <strong>${d.toFixed(1)} 天</strong>（严重线 ${stock.criticalDays} 天）：立即补货，到仓前广告预算收紧 10–15%，必要时提价 5–8% 控速。` : d <= stock.warnDays ? `可售 <strong>${d.toFixed(1)} 天</strong>，低于 ${stock.warnDays} 天预警线：今天确认补货与头程，到仓前不要继续放大预算。` : `可售 <strong>${d.toFixed(1)} 天</strong>，高于 ${stock.warnDays} 天预警线，库存健康。`;
      const bbAdvice = lowDays > 0 ? ` 近 7 天有 <strong>${lowDays} 天</strong> Buy Box 低于 ${rules.lowBuyBox}%（最低 ${U.pct(minBb)}）：先查跟卖、定价、库存与配送设置，修复前不加预算。` : ` Buy Box 近 7 天均高于 ${rules.lowBuyBox}%。`;
      diag.push({ cls, ico: 'box', title: d != null ? `库存可售 ${d.toFixed(1)} 天` : '库存与 Buy Box', desc: `${stockAdvice}${bbAdvice}` });
    }

    const diagHtml = `<div class="diag-grid">${diag.map((x) => `<div class="diag-card ${x.cls}">
      <div class="diag-ico">${icon(x.ico, 17)}</div>
      <div><div class="diag-title">${x.title}</div><div class="diag-desc">${x.desc}</div></div>
    </div>`).join('')}</div>`;

    /* ---- daily ledger ---- */
    const rows = series.slice().reverse();
    const ledgerRows = rows.length ? rows.map((d) => {
      const flags = [];
      const hasBb = d.hasTraffic && d.buyBoxPct != null;
      const lowBb = hasBb && d.buyBoxPct < rules.lowBuyBox;
      if (lowBb) flags.push('Buy Box');
      if (d.stockCover != null && d.stockCover <= rules.criticalDays) flags.push('库存');
      const acosCls = d.acos == null ? '' : d.acos <= rules.targetAcos ? 'pos' : d.acos <= rules.launchAcosCap ? 'warn-text' : 'neg';
      const noData = !d.hasAds && !d.hasSales && !d.hasTraffic;
      return `<tr${flags.length ? ' class="row-warn"' : ''}>
        <td class="nowrap strong">${U.esc(d.date)}${noData ? '<span class="sub">无数据</span>' : flags.length ? `<span class="sub">${flags.join(' · ')}</span>` : ''}</td>
        <td class="num">${d.hasAds ? U.money(d.adSpend) : '—'}</td>
        <td class="num">${d.hasAds ? U.money(d.adSales) : '—'}</td>
        <td class="num ${acosCls}">${d.hasAds ? U.pct(d.acos) : '—'}</td>
        <td class="num">${d.hasSales ? U.money(d.grossSales) : '—'}</td>
        <td class="num">${d.hasSales ? U.money(d.netSales) : '—'}</td>
        <td class="num">${d.hasSales ? `${U.num(d.orders)} / ${U.num(d.units)}` : '—'}</td>
        <td class="num">${d.hasTraffic ? U.num(d.sessions) : '—'}</td>
        <td class="num">${U.pct(d.cvr)}</td>
        <td class="num ${lowBb ? 'neg strong' : ''}">${hasBb ? U.pct(d.buyBoxPct) : '—'}</td>
        <td class="num">${d.stock != null ? U.num(d.stock) : '—'}</td>
        <td class="num ${d.stockCover != null && d.stockCover <= rules.stockCriticalDays ? 'neg strong' : d.stockCover != null && d.stockCover <= rules.stockWarnDays ? 'warn-text strong' : ''}">${d.stockCover != null ? d.stockCover.toFixed(1) : '—'}</td>
        <td class="num ${d.profit != null && d.profit < 0 ? 'neg' : d.profit != null && d.profit > 0 ? 'pos' : ''}">${d.profit != null ? U.money(d.profit) : '—'}</td>
      </tr>`;
    }).join('') : '<tr class="empty-row"><td colspan="13">当前区间暂无每日数据</td></tr>';

    const ledger = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">DAILY LEDGER</div>
          <div class="card-title">每日明细</div>
          <div class="card-sub">${U.esc(range.fullLabel)} · 按日期倒序 · 浅色行表示当天有 Buy Box 或库存预警 · 贡献利润 = 净销售 − 佣金 − FBA − 到仓成本（采购 + 包装 + 头程）− 其他 − 广告花费</div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-action="export-csv" data-type="sales">${icon('download', 14)}导出销售</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="export-csv" data-type="traffic">${icon('download', 14)}导出流量</button>
        </div>
      </div>
      <div class="table-wrap sticky">
        <table class="data-table">
          <thead><tr>
            <th>日期</th><th class="num">广告花费</th><th class="num">广告销售额</th><th class="num">ACOS</th><th class="num">总销售</th><th class="num">净销售</th><th class="num">订单 / 销量</th><th class="num">Sessions</th><th class="num">转化率</th><th class="num">Buy Box</th><th class="num">库存</th><th class="num">可售天数</th><th class="num">贡献利润</th>
          </tr></thead>
          <tbody>${ledgerRows}</tbody>
          <tfoot><tr>
            <td>区间合计</td>
            <td class="num">${U.money(agg.adSpend)}</td>
            <td class="num">${U.money(agg.adSales)}</td>
            <td class="num">${U.pct(agg.acos)}</td>
            <td class="num">${U.money(agg.grossSales)}</td>
            <td class="num">${U.money(agg.netSales)}</td>
            <td class="num">${U.num(agg.orders)} / ${U.num(agg.units)}</td>
            <td class="num">${U.num(agg.sessions)}</td>
            <td class="num">${U.pct(agg.cvr)}</td>
            <td class="num">${U.pct(agg.avgBuyBox)}</td>
            <td class="num">${agg.stockLatest != null ? U.num(agg.stockLatest) : '—'}</td>
            <td class="num">${stock && stock.hasStock && stock.daysCover != null ? stock.daysCover.toFixed(1) : '—'}</td>
            <td class="num">${U.money(agg.contributionProfit)}</td>
          </tr></tfoot>
        </table>
      </div>
    </div>`;

    return `${head}${stats}${charts}${diagHtml}${ledger}`;
  }

  /* ======================================================================
     Validation center
     ====================================================================== */
  const SEV_LABEL = { critical: '严重', warning: '警告', notice: '提示' };
  const SEV_ICON = { critical: 'alert', warning: 'alert', notice: 'info' };

  function validationView(DB, state, valIn) {
    const val = valIn || NG.validation.validateDB(DB);
    const head = NG.views.pageHead(
      'DATA QUALITY',
      '数据校验中心',
      '数据干净，决策才可靠。系统对广告、销售、流量三张表做 <strong>17 条自动校验</strong>：逻辑边界、跨表口径、经营预警、异常波动与时效。',
      `<button type="button" class="btn" data-action="open-import">${icon('upload', 15)}导入数据</button><a class="btn btn-ghost" href="#/entry">${icon('plus', 15)}去补录</a>`
    );

    if (val.empty) {
      return `${head}<div class="card"><div class="empty">
        <div class="empty-icon">${icon('validation', 22)}</div>
        <h3>暂无可校验的数据</h3>
        <p>录入或导入任意一条广告、销售或流量数据后，系统会自动执行 17 条校验规则并给出健康分与修正建议。</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/entry">${icon('plus', 15)}录入数据</a>
          <button type="button" class="btn" data-action="open-import">${icon('upload', 15)}导入 CSV</button>
        </div>
      </div></div>`;
    }

    const sm = UI.scoreMeta(val.score);
    const totalRecords = DB.ads.length + DB.sales.length + DB.traffic.length;
    const b = val.bounds;
    const issueCount = val.issues.length;
    const passCount = val.passed.length;

    const banner = `<div class="health-banner">
      <div class="health-main">
        ${UI.ring(val.score, { size: 86, light: true, color: sm.color, label: `${val.score}<small>分</small>` })}
        <div class="health-copy">
          <h2>数据健康分 ${val.score} · ${sm.label}</h2>
          <p>${sm.desc} 共 ${val.totalRules} 条规则：通过 ${passCount} 项，发现 ${issueCount} 项问题；覆盖 ${b.min} ~ ${b.max}（${b.count} 天），共 ${totalRecords} 条记录。</p>
        </div>
      </div>
      <div class="health-counts">
        <div class="count-tile critical"><div class="n">${val.counts.critical}</div><div class="l"><i class="dot"></i>严重 −15</div></div>
        <div class="count-tile warning"><div class="n">${val.counts.warning}</div><div class="l"><i class="dot"></i>警告 −5</div></div>
        <div class="count-tile notice"><div class="n">${val.counts.notice}</div><div class="l"><i class="dot"></i>提示 −1</div></div>
        <div class="count-tile pass"><div class="n">${val.counts.pass}</div><div class="l"><i class="dot"></i>已通过</div></div>
      </div>
    </div>`;

    /* ---- coverage calendar ---- */
    const cov = val.coverage;
    const rowDefs = [['ads', '广告数据', '#d7a266'], ['sales', '销售数据', '#6eaea3'], ['traffic', '流量数据', '#82a3bd']];
    const covCols = `grid-template-columns:92px repeat(${Math.max(cov.dates.length, 1)}, minmax(14px, 1fr))`;
    const covHeader = cov.dates.map((d) => `<div class="cov-date" title="${U.esc(d)}">${Number(d.slice(8))}</div>`).join('');
    const covRows = rowDefs.map(([k, label, color]) => {
      const cells = cov.dates.map((d) => {
        const on = cov.maps[k].has(d);
        return `<div class="cov-cell ${on ? 'on ' + k : 'missing'}" title="${U.esc(d)} ${label}${on ? '已录入' : '缺失'}"></div>`;
      }).join('');
      return `<div class="cov-row-label"><i class="dot" style="background:${color}"></i>${label}</div>${cells}`;
    }).join('');
    const coverageCard = `<div class="card card-pad coverage-card">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">COVERAGE</div>
          <div class="card-title">数据覆盖日历</div>
          <div class="card-sub">每一列是一天（显示日号）；斜纹格表示当天该数据表缺失。广告当天有任意记录即算覆盖。</div>
        </div>
      </div>
      <div class="cov-scroll"><div class="cov-grid" style="${covCols}"><div></div>${covHeader}${covRows}</div></div>
      <div class="cov-legend">
        <span class="lg"><i class="sw" style="background:#d7a266"></i>广告数据 ${cov.counts.ads}/${b.count} 天</span>
        <span class="lg"><i class="sw" style="background:#6eaea3"></i>销售数据 ${cov.counts.sales}/${b.count} 天</span>
        <span class="lg"><i class="sw" style="background:#82a3bd"></i>流量数据 ${cov.counts.traffic}/${b.count} 天</span>
        <span class="lg"><i class="sw" style="background:repeating-linear-gradient(135deg,#f5e4e0,#f5e4e0 3px,#fbf1ee 3px,#fbf1ee 6px);border:1px solid #e5bcb4"></i>缺失</span>
      </div>
    </div>`;

    /* ---- issues ---- */
    const filter = state.valFilter || 'all';
    const filters = [
      ['all', '全部问题', val.issues.length, ''],
      ['critical', '严重', val.counts.critical, 'chip-red'],
      ['warning', '警告', val.counts.warning, 'chip-amber'],
      ['notice', '提示', val.counts.notice, ''],
      ['pass', '已通过规则', passCount, 'chip-teal']
    ];
    const chips = filters.map(([k, label, n, cls]) => `<button type="button" class="chip${cls ? ' ' + cls : ''}${filter === k ? ' active' : ''}" data-action="val-filter" data-filter="${k}">${label}<span class="chip-count">${n}</span></button>`).join('');

    let listHtml = '';
    if (filter === 'pass') {
      listHtml = passCount
        ? `<div class="pass-block" style="margin-top:0;padding-top:0;border-top:0"><div class="pass-block-title">${icon('checkCircle', 14)}已通过规则（${passCount} / ${val.totalRules}）</div><div class="pass-chips">${val.passed.map((p) => `<span class="pass-chip">${icon('check', 11)}${U.esc(p.name)}</span>`).join('')}</div></div>`
        : '<div class="action-empty">暂无已通过的规则。</div>';
    } else {
      const list = filter === 'all' ? val.issues : val.issues.filter((i) => i.severity === filter);
      if (list.length) {
        listHtml = `<div class="issue-list">${list.map((i) => `<div class="issue-item sev-${i.severity}">
          <div class="issue-icon">${icon(SEV_ICON[i.severity], 15)}</div>
          <div class="issue-body">
            <div class="issue-head">
              <span class="issue-title">${U.esc(i.title)}</span>
              <span class="issue-sev">${SEV_LABEL[i.severity]}</span>
              <span class="issue-cat">${U.esc(i.category)} · ${U.esc(i.name)}</span>
            </div>
            <div class="issue-detail">${i.detail}</div>
            <div class="issue-suggest">${icon('lightbulb', 14)}<div><strong>建议：</strong>${U.esc(i.suggestion)}</div></div>
          </div>
        </div>`).join('')}</div>`;
      } else {
        const msg = filter === 'all' ? '全部规则均已通过，没有发现问题。' : `没有「${SEV_LABEL[filter] || filter}」级别的问题。`;
        listHtml = `<div class="action-empty">${icon('checkCircle', 24)}<span>${msg}</span></div>`;
      }
      if (filter === 'all' && passCount) {
        listHtml += `<div class="pass-block"><div class="pass-block-title">${icon('checkCircle', 14)}已通过规则（${passCount} / ${val.totalRules}）</div><div class="pass-chips">${val.passed.map((p) => `<span class="pass-chip">${icon('check', 11)}${U.esc(p.name)}</span>`).join('')}</div></div>`;
      }
    }

    const issuesCard = `<div class="card card-pad issues-card">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">ISSUES & SUGGESTIONS</div>
          <div class="card-title">校验结果与修正建议</div>
          <div class="card-sub">问题按严重程度排序；每条都给出原因与可执行的修正动作，修正后自动复检。</div>
        </div>
      </div>
      <div class="chip-row" style="margin-bottom:14px">${chips}</div>
      ${listHtml}
    </div>`;

    /* ---- rules reference ---- */
    const rules = DB.rules;
    const econ = A.economics(DB);
    const ruleCards = [
      { ico: 'activity', title: '健康分怎么算', body: `<p>从 100 分开始扣减，最低 0 分：<code>得分 = clamp(100 − 15×严重 − 5×警告 − 1×提示, 0, 100)</code></p><ul><li>严重（−15）：逻辑错误、重复销售、负贡献、库存严重不足——数据不可用于决策。</li><li>警告（−5）：缺口、口径不一致、Buy Box 异常、库存预警。</li><li>提示（−1）：单日异常波动、数据滞后，仅提醒复核。</li></ul>` },
      { ico: 'shield', title: '逻辑边界校验', body: '<p>保存与导入时即时拦截，校验中心再次全量扫描：</p><ul><li>广告：点击 ≤ 展示；订单 ≤ 点击；销量 ≥ 订单；0 订单则销量与销售额为 0；有订单则销售额 &gt; 0；0 点击不花钱；有点击必有花费。</li><li>销售：订单 ≤ 销量；有销量则销售额 &gt; 0；促销折扣 ≤ 销售额；字段非负。</li><li>流量：Sessions ≤ 页面浏览量 × 1.05；Buy Box 0–100%。</li></ul>' },
      { ico: 'layers', title: '跨表口径校验', body: '<p>广告、销售、流量三张表来自不同报表，必须互相印证：</p><ul><li>广告销售额 ≤ 总销售额 × 1.05（全区间）。</li><li>广告销量 / 广告订单 ≤ 总销量 / 总订单 × 1.05。</li><li>广告点击 ≤ Sessions × 1.5。</li><li>5% 容差用于吸收 7 天归因时滞与退款口径差；超出即提示核对归因、币种与日期范围。</li></ul>' },
      { ico: 'alert', title: '经营预警与成本校验', body: `<p>成本来自「产品库」当前产品，阈值来自「参数设置」，可随成本与补货周期调整：</p><ul><li>单件贡献 ≤ 0 → 严重；券后单件贡献 ≤ 0 → 警告。当前：到仓成本（采购 + 包装 + 头程）${U.money(econ.landedCost)}，单件贡献 ${U.money(econ.contributionPerUnit)}，保本 ACOS ${U.pct(econ.breakEvenAcos)}，券后保本 ${U.pct(econ.effectiveBreakEvenAcos)}。</li><li>Buy Box 低于 ${rules.lowBuyBox}% → 警告（未填写的日期不参与判定）。</li><li>库存可售 ≤ ${rules.stockCriticalDays} 天 → 严重；≤ ${rules.stockWarnDays} 天 → 警告（按近 7 日日均销量；可售库存来自销售记录，或在「库存与补货」手动盘点 / 导入 Amazon 库存表更新）。</li></ul>` },
      { ico: 'barChart', title: '异常波动检测', body: `<p>对广告花费、销售额、Sessions 做单日异常扫描：</p><ul><li>与前 7 日中位数比较，高于 ${rules.anomalyFactor} 倍或低于 1/${rules.anomalyFactor} 倍 → 提示。</li><li>至少需要 4 个有效历史点才判定，避免新品初期误报。</li><li>异常多为活动开关、断货、Buy Box 丢失、季节波动或录错，先回查当天操作记录。</li></ul>` },
      { ico: 'clock', title: '时效与完整性', body: '<p>保证每天看到的是“昨天的生意”：</p><ul><li>统计区间（最早 ~ 最晚数据日）内，广告 / 销售 / 流量按日连续，缺失任一天 → 警告。</li><li>最新数据距今天超过 2 天 → 提示；演示数据不参与时效判定。</li><li>同一日期 + 活动 + 广告组 + 投放类型 + 匹配方式 + 投放词 + 搜索词 的广告行必须唯一；同日期 + SKU 的销售 / 流量行必须唯一。</li></ul>' }
    ];
    const rulesSection = `<div class="pb-section-head" style="margin-top:26px">
        <h2><span class="idx">RULES</span>校验口径与公式</h2>
        <p>17 条规则分为七类：成本参数、完整性、逻辑边界、口径一致性、经营预警、异常检测、时效。下面是每条规则的判定口径。</p>
      </div>
      <div class="rule-grid">${ruleCards.map((c) => `<div class="rule-card"><h4>${icon(c.ico, 15)}${c.title}</h4>${c.body}</div>`).join('')}</div>`;

    return `${head}${banner}${coverageCard}${issuesCard}${rulesSection}`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { sales, validation: validationView });
})();
