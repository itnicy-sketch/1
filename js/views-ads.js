/* Ads analysis page: campaign table and search-term diagnosis. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;

  const TERM_PAGE_SIZE = 12;
  const STATUS_FILTERS = [
    ['all', '全部', ''],
    ['scale', '可放量', 'chip-teal'],
    ['profit', '达标', 'chip-teal'],
    ['optimize', '压价优化', 'chip-amber'],
    ['cut', '超限控流', 'chip-red'],
    ['negate', '否定候选', 'chip-red'],
    ['watch', '观察', ''],
    ['new', '样本不足', '']
  ];

  function statCell(label, value, sub, valueCls) {
    return `<div class="stat-cell"><div class="stat-label">${label}</div><div class="stat-value${valueCls ? ' ' + valueCls : ''}">${value}</div><div class="stat-sub">${sub}</div></div>`;
  }

  function acosClass(acos, rules) {
    if (acos == null) return '';
    return acos <= rules.targetAcos ? 'pos' : acos <= rules.launchAcosCap ? 'warn-text' : 'neg';
  }

  function adsTermResults(DB, range, state) {
    const rules = DB.rules;
    const ts = A.termSummary(DB, range.from, range.to, rules);
    const filter = state.adStatusFilter || 'all';
    const q = String(state.termSearch || '').trim().toLowerCase();
    let terms = ts.terms;
    if (filter !== 'all') terms = terms.filter((t) => t.status === filter);
    if (q) terms = terms.filter((t) => t.term.toLowerCase().includes(q) || Object.keys(t.campaigns).some((c) => c.toLowerCase().includes(q)));
    const total = terms.length;
    const pages = Math.max(1, Math.ceil(total / TERM_PAGE_SIZE));
    const page = U.clamp(state.adsTermPage || 1, 1, pages);
    const slice = terms.slice((page - 1) * TERM_PAGE_SIZE, page * TERM_PAGE_SIZE);

    if (!slice.length) {
      const msg = ts.terms.length === 0
        ? '当前区间暂无投放词数据，先录入或导入广告数据。'
        : '没有符合条件的词，试试切换判定筛选或清空搜索。';
      return `<div class="table-wrap"><table class="data-table"><tbody><tr class="empty-row"><td>${msg}</td></tr></tbody></table></div>`;
    }

    const rows = slice.map((t) => {
      const acosTxt = t.acos == null ? '—' : (Number.isFinite(t.acos) ? U.pct(t.acos) : '∞');
      const src = [];
      t.targetingTypes.forEach((x) => src.push(UI.typeTag(x)));
      t.matchTypes.forEach((m) => src.push(UI.matchTag(m)));
      src.push(`<span class="term-source">${U.esc(t.primaryCampaign ? t.primaryCampaign.campaign : '—')}${t.campaignList.length > 1 ? ` +${t.campaignList.length - 1} 个活动` : ''}</span>`);
      return `<tr>
        <td><div class="term-cell"><div class="term-main">${U.esc(t.term)}</div><div class="term-sources">${src.join('')}</div></div></td>
        <td class="num">${U.num(t.clicks)}</td>
        <td class="num">${U.money(t.spend)}</td>
        <td class="num">${U.num(t.orders)}</td>
        <td class="num">${U.money(t.sales)}</td>
        <td class="num">${U.pct(t.ctr, 2)}</td>
        <td class="num">${U.pct(t.cvr)}</td>
        <td class="num">${U.money(t.cpc)}</td>
        <td class="num strong ${acosClass(Number.isFinite(t.acos) ? t.acos : null, rules)}">${acosTxt}</td>
        <td><span class="pill ${t.statusMeta.cls}">${t.statusMeta.label}</span></td>
        <td><div class="advice-cell"><div class="advice-text">${t.advice}</div></div></td>
      </tr>`;
    }).join('');

    return `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>词 / 投放来源</th><th class="num">点击</th><th class="num">花费</th><th class="num">订单</th><th class="num">广告销售额</th><th class="num">CTR</th><th class="num">广告 CVR</th><th class="num">CPC</th><th class="num">ACOS</th><th>判定</th><th>判定依据与下一步动作</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>${UI.pager(total, page, TERM_PAGE_SIZE, 'adsTerm')}`;
  }

  function ads(DB, state, range, validation) {
    const rules = DB.rules;
    const econ = A.economics(DB);
    const agg = A.aggregate(DB, range.from, range.to);
    const recent = A.recentMetrics(DB, 7);
    const head = NG.views.pageHead(
      'ADS DIAGNOSIS',
      '广告分析',
      `当前产品：<strong>${U.esc(DB.meta.shortName || DB.meta.productName)}</strong>（顶部可切换）。按 <strong>活动 → 搜索词</strong> 两层拆解广告效率，并按「产品库」成本核算这些广告到底赚不赚钱。当前区间 ${U.esc(range.label)}。`,
      `<button type="button" class="btn" data-action="open-import" data-type="ads">${icon('upload', 15)}导入广告 CSV</button><a class="btn btn-ghost" href="#/entry">${icon('plus', 15)}录入广告数据</a>`
    );

    if (!agg.hasAds) {
      return `${head}<div class="card"><div class="empty">
        <div class="empty-icon">${icon('ads', 22)}</div>
        <h3>当前区间暂无广告数据</h3>
        <p>所选区间（${U.esc(range.fullLabel || range.label || '—')}）内没有广告记录。可以切换右上角统计区间，或录入 / 导入广告数据后再来诊断。</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/entry">${icon('plus', 15)}去录入广告数据</a>
          <button type="button" class="btn" data-action="open-import" data-type="ads">${icon('upload', 15)}导入广告 CSV</button>
        </div>
      </div></div>`;
    }

    const target = rules.targetAcos, cap = rules.launchAcosCap;
    const aovRef = agg.aov != null ? agg.aov : econ.price;
    const cvrRef = recent.agg && recent.agg.adCvr != null ? recent.agg.adCvr : 10;
    const targetCpc = target / 100 * aovRef * cvrRef / 100;

    const acosSub = agg.acos == null ? '暂无广告销售额'
      : agg.acos <= target ? `<span class="pos">达标</span> · 目标 ${target}% · 保本 ${U.pct(econ.breakEvenAcos)}`
      : agg.acos <= cap ? `<span class="warn-text">高于目标</span> · 目标 ${target}% · 保本 ${U.pct(econ.breakEvenAcos)}`
      : `<span class="neg">超过冷启动上限 ${cap}%</span>`;

    const stats = `<div class="stat-strip">
      ${statCell('广告花费', U.moneyKpi(agg.adSpend), `点击 ${U.num(agg.clicks)} · 展示 ${U.num(agg.impressions)}`)}
      ${statCell('广告销售额', U.moneyKpi(agg.adSales), `订单 ${U.num(agg.adOrders)} · 销量 ${U.num(agg.adUnits)} · ROAS ${agg.roas != null ? agg.roas.toFixed(2) : '—'}`)}
      ${statCell('ACOS', U.pct(agg.acos), acosSub)}
      ${statCell('TACOS', U.pct(agg.tacos), `广告销售占比 ${U.pct(agg.adSalesShare)} · 自然 ${U.pct(agg.organicShare)}`)}
      ${statCell('平均 CPC', U.money(agg.cpc), `目标 CPC 上限 ${U.money(targetCpc)}`)}
      ${statCell('广告 CVR', U.pct(agg.adCvr), `CTR ${U.pct(agg.ctr, 2)} · 目标 CVR ≥ ${rules.minCvr}%`)}
    </div>`;

    /* ---- product P&L strip: is this product's advertising making money? ---- */
    const ap = A.adProfit(agg, econ);
    const apSign = ap.has ? (ap.profit >= 0 ? 'pos' : 'neg') : '';
    const cSign = agg.contributionProfit != null ? (agg.contributionProfit >= 0 ? 'pos' : 'neg') : '';
    const verdict = !ap.has
      ? { text: '未投放', cls: 'pill-gray' }
      : ap.profit >= 0 ? { text: '广告赚钱', cls: 'pill-green' } : { text: '广告亏损', cls: 'pill-red' };
    const profitStats = `<div class="section-head">
        <div>
          <div class="card-kicker">PRODUCT P&amp;L</div>
          <div class="section-title">单品广告利润 · 按「产品库」成本核算</div>
        </div>
        <a class="link-btn" href="#/products">到产品库修改成本 ${icon('arrowRight', 12)}</a>
      </div>
      <div class="stat-strip">
        ${statCell('券后单件贡献', U.money(econ.effectiveContribution), `券后保本 ACOS ${U.pct(econ.effectiveBreakEvenAcos)} · 售价 ${U.money(econ.price)}`)}
        ${statCell('广告净利润', ap.has ? U.moneyKpi(ap.profit) : '—', `广告销量 ${U.num(ap.units)} 件 × 单件贡献 − 广告花费 ${U.money(agg.adSpend)}`, apSign)}
        ${statCell('广告 ROI', ap.roi != null ? U.pct(ap.roi) : '—', '广告净利润 ÷ 广告花费', apSign)}
        ${statCell('广告结论', `<span class="pill ${verdict.cls}">${verdict.text}</span>`, `ACOS ${U.pct(agg.acos)} vs 券后保本 ${U.pct(econ.effectiveBreakEvenAcos)}`)}
        ${statCell('总贡献利润', agg.contributionProfit != null ? U.moneyKpi(agg.contributionProfit) : '—', '含自然单，已扣全部广告花费', cSign)}
        ${statCell('保本 / 券后保本 ACOS', U.pct(econ.breakEvenAcos), `券后 ${U.pct(econ.effectiveBreakEvenAcos)} · Coupon ${U.pct(econ.couponPct)}`)}
      </div>`;

    const ruleNote = `<div class="rule-note">${icon('lightbulb', 15)}
      <span><strong>诊断规则</strong></span>
      <span>否定：点击 ≥ ${rules.negateClicks} 且 0 单</span><span class="sep">|</span>
      <span>观察：点击 ≥ ${rules.watchClicks} 且 0 单</span><span class="sep">|</span>
      <span>放量：订单 ≥ ${rules.scaleMinOrders} 且 ACOS ≤ ${target}%</span><span class="sep">|</span>
      <span>冷启动上限：${cap}%</span>
      <span class="spacer"></span>
      <a class="link-btn" href="#/products">产品库成本 ${icon('arrowRight', 12)}</a>
      <a class="link-btn" href="#/settings">调整规则 ${icon('arrowRight', 12)}</a>
    </div>`;

    /* ---- campaigns ---- */
    const camps = A.campaignSummary(DB, range.from, range.to, rules);
    const campRows = camps.map((c) => {
      const sm = A.campaignStatusMeta(c.status);
      return `<tr>
        <td><button type="button" class="link-btn" data-action="open-campaign" data-campaign="${U.esc(c.campaign)}">${U.esc(c.campaign)}</button><span class="sub"><span class="cell-stack" style="margin-top:3px">${UI.typeTag(c.targetingType)}${UI.matchTag(c.matchType)}</span></span></td>
        <td><span class="pill ${sm.cls}">${sm.label}</span></td>
        <td class="num">${U.num(c.impressions)}</td>
        <td class="num">${U.num(c.clicks)}</td>
        <td class="num">${U.pct(c.ctr, 2)}</td>
        <td class="num strong">${U.money(c.spend)}</td>
        <td class="num">${U.num(c.orders)}</td>
        <td class="num">${U.money(c.sales)}</td>
        <td class="num strong ${acosClass(c.acos, rules)}">${U.pct(c.acos)}</td>
        <td class="num">${U.money(c.cpc)}</td>
        <td class="num">${U.pct(c.cvr)}</td>
        <td class="num">${c.roas != null ? c.roas.toFixed(2) : '—'}</td>
      </tr>`;
    }).join('');
    const campCard = `<div class="card card-pad" style="margin-bottom:16px">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">CAMPAIGNS</div>
          <div class="card-title">活动表现</div>
          <div class="card-sub">当前区间 ${U.esc(range.fullLabel)} · 共 ${camps.length} 个活动 · 点击活动名查看投放词明细</div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>活动</th><th>状态</th><th class="num">展示</th><th class="num">点击</th><th class="num">CTR</th><th class="num">花费</th><th class="num">广告订单</th><th class="num">广告销售额</th><th class="num">ACOS</th><th class="num">CPC</th><th class="num">广告 CVR</th><th class="num">ROAS</th></tr></thead>
          <tbody>${campRows || '<tr class="empty-row"><td colspan="12">当前区间暂无活动数据</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;

    /* ---- terms ---- */
    const ts = A.termSummary(DB, range.from, range.to, rules);
    const filter = state.adStatusFilter || 'all';
    const chips = STATUS_FILTERS.map(([k, label, cls]) => {
      const n = k === 'all' ? ts.counts.all : (ts.counts[k] || 0);
      return `<button type="button" class="chip${cls ? ' ' + cls : ''}${filter === k ? ' active' : ''}" data-action="ad-status-filter" data-status="${k}">${label}<span class="chip-count">${n}</span></button>`;
    }).join('');
    const termsCard = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">SEARCH TERM DIAGNOSIS</div>
          <div class="card-title">搜索词 / 投放词诊断</div>
          <div class="card-sub">按花费从高到低排列 · 跨活动合并同一个词 · 每个词给出规则判定与下一步动作</div>
        </div>
      </div>
      <div class="table-toolbar">
        <div class="chip-row">${chips}</div>
        <div class="search-field">${icon('search', 14)}<input class="input" type="search" data-input="term-search" value="${U.esc(state.termSearch || '')}" placeholder="搜索词 / 活动…" aria-label="搜索搜索词"></div>
      </div>
      <div id="term-results">${adsTermResults(DB, range, state)}</div>
    </div>`;

    return `${head}${stats}${profitStats}${ruleNote}${campCard}${termsCard}`;
  }

  /* ---- campaign detail modal ---- */
  function campaignModal(DB, state, range, campaignName) {
    const rules = DB.rules;
    let from = range.from, to = range.to;
    let camps = A.campaignSummary(DB, from, to, rules);
    let c = camps.find((x) => x.campaign === campaignName);
    let periodNote = `当前区间 ${range.fullLabel}`;
    if (!c) {
      const b = A.getDataBounds(DB);
      from = b.min; to = b.max;
      camps = A.campaignSummary(DB, from, to, rules);
      c = camps.find((x) => x.campaign === campaignName);
      periodNote = `全部区间 ${from} ~ ${to}`;
    }
    if (!c) return null;
    const sm = A.campaignStatusMeta(c.status);

    const map = {};
    A.filterByDate(DB.ads, from, to).filter((r) => r.campaign === campaignName).forEach((r) => {
      const key = (A.effectiveTerm(r) || '').toLowerCase();
      const term = A.effectiveTerm(r) || '—';
      const row = (map[key] = map[key] || { term, target: r.target, matchType: r.matchType, targetingType: r.targetingType, isSearch: !!String(r.searchTerm || '').trim(), impressions: 0, clicks: 0, spend: 0, orders: 0, units: 0, sales: 0 });
      row.impressions += U.toNum(r.impressions); row.clicks += U.toNum(r.clicks); row.spend += U.toNum(r.spend);
      row.orders += U.toNum(r.orders); row.units += U.toNum(r.units); row.sales += U.toNum(r.sales);
    });
    const rows = Object.values(map).map((r) => {
      r.acos = r.sales > 0 ? r.spend / r.sales * 100 : (r.spend > 0 ? Infinity : null);
      r.ctr = r.impressions > 0 ? r.clicks / r.impressions * 100 : null;
      r.cpc = r.clicks > 0 ? r.spend / r.clicks : null;
      r.status = A.classifyTerm({ clicks: r.clicks, impressions: r.impressions, orders: r.orders, acos: r.acos }, rules);
      return r;
    }).sort((a, b) => b.spend - a.spend);

    const rowsHtml = rows.length ? rows.map((r) => {
      const meta = r.status === 'scale' ? ['可放量', 'pill-green'] : r.status === 'profit' ? ['达标', 'pill-teal'] : r.status === 'optimize' ? ['压价优化', 'pill-amber'] : r.status === 'cut' ? ['超限控流', 'pill-red'] : r.status === 'negate' ? ['否定候选', 'pill-red'] : r.status === 'watch' ? ['观察', 'pill-gray'] : ['样本不足', 'pill-gray'];
      const acosTxt = r.acos == null ? '—' : (Number.isFinite(r.acos) ? U.pct(r.acos) : '∞');
      return `<tr>
        <td><div class="term-cell"><div class="term-main">${U.esc(r.term)}</div><div class="term-sources">${r.isSearch ? `<span class="term-source">投放：${U.esc(U.targetDisplay(r.target))}</span>` : `<span class="term-source">${U.esc(U.matchLabel(r.matchType))}匹配</span>`}</div></div></td>
        <td class="num">${U.num(r.clicks)}</td>
        <td class="num">${U.money(r.spend)}</td>
        <td class="num">${U.num(r.orders)}</td>
        <td class="num">${U.money(r.sales)}</td>
        <td class="num">${U.pct(r.ctr, 2)}</td>
        <td class="num">${U.money(r.cpc)}</td>
        <td class="num strong ${acosClass(Number.isFinite(r.acos) ? r.acos : null, rules)}">${acosTxt}</td>
        <td><span class="pill ${meta[1]}">${meta[0]}</span></td>
      </tr>`;
    }).join('') : '<tr class="empty-row"><td colspan="9">该活动在当前区间没有投放词数据</td></tr>';

    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="campaign-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-title" id="campaign-modal-title">${U.esc(c.campaign)}</div>
            <div class="modal-sub"><span class="cell-stack" style="display:inline-flex;vertical-align:middle">${UI.typeTag(c.targetingType)}${UI.matchTag(c.matchType)}<span class="pill ${sm.cls}">${sm.label}</span></span> · ${U.esc(periodNote)}</div>
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="econ-grid">
            <div class="econ-item"><div class="l">广告花费</div><div class="v">${U.money(c.spend)}</div><div class="h">点击 ${U.num(c.clicks)} · 展示 ${U.num(c.impressions)}</div></div>
            <div class="econ-item"><div class="l">广告销售额</div><div class="v">${U.money(c.sales)}</div><div class="h">订单 ${U.num(c.orders)} · 销量 ${U.num(c.units)}</div></div>
            <div class="econ-item highlight"><div class="l">ACOS / ROAS</div><div class="v">${U.pct(c.acos)} <small>· ${c.roas != null ? c.roas.toFixed(2) + 'x' : '—'}</small></div><div class="h">目标 ${rules.targetAcos}% · 冷启动上限 ${rules.launchAcosCap}%</div></div>
            <div class="econ-item"><div class="l">CTR / CPC / CVR</div><div class="v" style="font-size:17px">${U.pct(c.ctr, 2)} · ${U.money(c.cpc)} · ${U.pct(c.cvr)}</div><div class="h">点击率 · 单次点击成本 · 广告转化率</div></div>
          </div>
          <div class="import-preview-label">投放词 / 搜索词表现（${rows.length} 个）</div>
          <div class="table-wrap sticky">
            <table class="data-table">
              <thead><tr><th>词 / 投放</th><th class="num">点击</th><th class="num">花费</th><th class="num">订单</th><th class="num">广告销售额</th><th class="num">CTR</th><th class="num">CPC</th><th class="num">ACOS</th><th>判定</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
        <div class="modal-foot">
          <span class="muted" style="font-size:11.5px">判定阈值可在「参数设置」中调整</span>
          <span class="spacer"></span>
          <a class="btn btn-primary" href="#/ads" data-action="close-modal">${icon('ads', 15)}查看全部词诊断</a>
          <button type="button" class="btn" data-action="close-modal">关闭</button>
        </div>
      </div>
    </div>`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { ads, adsTermResults, campaignModal, STATUS_FILTERS });
})();
