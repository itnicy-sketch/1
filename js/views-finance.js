/* Finance & tax filing view: a submittable, management-caliber P&L built from the product library + daily sales/ad data. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;

  function metaOf(DB) {
    const m = (DB.metaExtra && DB.metaExtra.finance && typeof DB.metaExtra.finance === 'object') ? DB.metaExtra.finance : {};
    const rate = U.toNum(m.cnyRate, 7.2);
    return {
      entity: String(m.entity || ''), shop: String(m.shop || ''), taxNo: String(m.taxNo || ''),
      preparer: String(m.preparer || ''), cnyRate: rate > 0 ? rate : 7.2,
      period: m.period || '', from: m.from || '', to: m.to || ''
    };
  }
  function minusMoney(v) { return '−' + U.money(Math.abs(v)); }
  function signedMoney(v) { return v == null || !Number.isFinite(v) ? '—' : U.money(v).replace('-', '−'); }
  function cnyOf(v, rate) {
    if (v == null || !Number.isFinite(v)) return '—';
    const x = v * rate;
    return (x < 0 ? '−' : '') + '¥' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function cnyKpi(v, rate) {
    if (v == null || !Number.isFinite(v)) return '—';
    const x = v * rate;
    return (x < 0 ? '−' : '') + '¥' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }
  function signCls(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }

  function heroBlock(rep, meta) {
    return `<div class="fin-hero">
      <div>
        <div class="fin-hero-kicker">PROFIT STATEMENT · TAX FILING VERSION</div>
        <div class="fin-hero-title">利润表（税务报送版）</div>
        <div class="fin-hero-sub">${U.esc(meta.entity || '（未填写主体名称，可在下方报送信息中填写）')}${meta.shop ? ' · ' + U.esc(meta.shop) : ''}</div>
      </div>
      <div class="fin-hero-meta">
        <div><span>报送期间</span><strong>${U.esc(rep.from || '—')} ~ ${U.esc(rep.to || '—')}（${rep.days} 天）</strong></div>
        <div><span>税号 / 统一社会信用代码</span><strong>${U.esc(meta.taxNo || '—')}</strong></div>
        <div><span>编制人</span><strong>${U.esc(meta.preparer || '—')}</strong></div>
        <div><span>编制日期</span><strong>${rep.generatedAt}</strong></div>
        <div><span>记账币种 / 折算汇率</span><strong>USD → CNY ${U.esc(String(rep.rate))}</strong></div>
        <div><span>报告口径</span><strong>管理会计 · 贡献利润口径</strong></div>
      </div>
    </div>`;
  }

  function kpisBlock(rep) {
    const t = rep.totals;
    const cell = (l, v, cls, sub) => `<div class="fin-kpi"><div class="l">${l}</div><div class="v ${cls || ''}">${v}</div><div class="s">${sub}</div></div>`;
    return `<div class="fin-kpis">
      ${cell('净销售收入 · NET SALES', U.moneyKpi(t.netSales), '', `≈ ${cnyKpi(t.netSales, rep.rate)} · 销量 ${U.num(t.units)} 件 · 订单 ${U.num(t.orders)} 单`)}
      ${cell('成本费用合计 · TOTAL COST', U.moneyKpi(t.totalCost), '', `≈ ${cnyKpi(t.totalCost, rep.rate)} · 占净销售 ${t.netSales > 0 ? U.pct(t.totalCost / t.netSales * 100) : '—'}`)}
      ${cell('利润总额 · PROFIT', t.hasProfit ? U.moneyKpi(t.profit) : '—', signCls(t.profit), `≈ ${cnyKpi(t.profit, rep.rate)} · 广告前贡献 ${U.moneyKpi(t.preAd)}`)}
      ${cell('利润率 · MARGIN', U.pct(t.margin), signCls(t.profit), `广告费用率 ${U.pct(t.adRate)} · 广告花费 ${U.moneyKpi(t.adSpend)}`)}
    </div>`;
  }

  function statementBlock(rep) {
    const lines = NG.finance.statement(rep.totals);
    const body = lines.map((l) => {
      const rowCls = l.kind === 'total' ? 'fin-row-total' : l.kind === 'subtotal' ? 'fin-row-sub' : l.kind === 'in' ? 'fin-row-in' : '';
      const amt = l.kind === 'sub' ? minusMoney(l.amount) : signedMoney(l.amount);
      const amtCls = l.kind === 'sub' ? 'fin-ded' : l.kind === 'total' ? signCls(l.amount) : '';
      return `<tr class="${rowCls}">
        <td class="fin-no">${l.no}</td>
        <td>${U.esc(l.label)}</td>
        <td class="fin-formula">${U.esc(l.formula || '')}</td>
        <td class="num ${amtCls}">${amt}</td>
        <td class="num">${cnyOf(l.amount, rep.rate)}</td>
        <td class="num">${l.share == null ? '—' : l.share.toFixed(1) + '%'}</td>
      </tr>`;
    }).join('');
    return `<div class="table-wrap"><table class="data-table fin-table fin-statement">
      <thead><tr><th>序号</th><th>项目</th><th>计算关系</th><th class="num">金额（USD）</th><th class="num">金额（CNY · 汇率 ${U.esc(String(rep.rate))}）</th><th class="num">占净销售 %</th></tr></thead>
      <tbody>${body}</tbody>
    </table></div>`;
  }

  function mixBlock(t) {
    const parts = [
      ['采购成本', '#9c6b43', t.purchaseCost], ['包装费用', '#d0a36a', t.packagingCost], ['头程运费', '#6f93a8', t.firstLegCost],
      ['其他成本', '#cfc6b4', t.otherCost], ['平台佣金', '#aab6b8', t.referralFee], ['FBA 配送费', '#4f6b74', t.fbaFee], ['广告花费', '#2f4550', t.adSpend]
    ];
    const total = parts.reduce((s, x) => s + x[2], 0);
    if (!(total > 0)) return '';
    const segs = parts.filter((x) => x[2] > 0).map((x) => `<span style="width:${(x[2] / total * 100).toFixed(2)}%;background:${x[1]}" title="${x[0]}"></span>`).join('');
    const legend = parts.map((x) => `<span class="legend-item"><i class="legend-swatch" style="background:${x[1]}"></i>${x[0]} <strong>${U.moneyKpi(x[2])}</strong>（${(x[2] / total * 100).toFixed(1)}%）</span>`).join('');
    return `<div class="fin-mix">
      <div class="fin-mix-title">成本费用构成（成本费用合计 ${U.money(t.totalCost)} = ⑦ 采购 + 包装 + 头程 + 其他 + 平台佣金 + FBA + 广告）</div>
      <div class="fin-mix-bar">${segs}</div>
      <div class="fin-mix-legend">${legend}</div>
    </div>`;
  }

  function productsBlock(rep) {
    const t = rep.totals;
    const rows = rep.rows.map((r) => {
      const pcls = r.profit == null ? '' : signCls(r.profit);
      return `<tr>
        <td><div class="cell-main" style="font-size:12px">${U.esc(r.name)}</div><span class="sub">${U.esc(r.sku)}${r.asin ? ' · ' + U.esc(r.asin) : ''}${r.ready ? '' : ' · <span class="warn-line">成本未填齐</span>'}</span></td>
        <td class="num">${U.num(r.units)}</td>
        <td class="num">${U.money(r.grossSales)}</td>
        <td class="num">${U.money(r.netSales)}</td>
        <td class="num">${U.money(r.purchaseCost)}</td>
        <td class="num">${U.money(r.packagingCost)}</td>
        <td class="num">${U.money(r.firstLegCost)}</td>
        <td class="num">${U.money(r.otherCost)}</td>
        <td class="num">${U.money(r.referralFee)}</td>
        <td class="num">${U.money(r.fbaFee)}</td>
        <td class="num">${U.money(r.adSpend)}</td>
        <td class="num">${U.money(r.totalCost)}</td>
        <td class="num strong ${pcls}">${r.profit == null ? '—' : signedMoney(r.profit)}</td>
        <td class="num ${pcls}">${r.margin == null ? '—' : r.margin.toFixed(1) + '%'}</td>
      </tr>`;
    }).join('');
    const cls = signCls(t.profit);
    return `<div class="table-wrap"><table class="data-table fin-table fin-products">
      <thead><tr>
        <th>产品 / SKU · ASIN</th><th class="num">销量</th><th class="num">销售额</th><th class="num">净销售收入</th>
        <th class="num">采购成本</th><th class="num">包装费用</th><th class="num">头程运费</th><th class="num">其他成本</th>
        <th class="num">平台佣金</th><th class="num">FBA 配送费</th><th class="num">广告花费</th><th class="num">成本费用合计</th>
        <th class="num">利润总额</th><th class="num">利润率</th>
      </tr></thead>
      <tbody>${rows || '<tr class="empty-row"><td colspan="14">产品库为空</td></tr>'}</tbody>
      <tfoot><tr>
        <td>合计 · ${rep.rows.length} 个产品</td>
        <td class="num">${U.num(t.units)}</td>
        <td class="num">${U.money(t.grossSales)}</td>
        <td class="num">${U.money(t.netSales)}</td>
        <td class="num">${U.money(t.purchaseCost)}</td>
        <td class="num">${U.money(t.packagingCost)}</td>
        <td class="num">${U.money(t.firstLegCost)}</td>
        <td class="num">${U.money(t.otherCost)}</td>
        <td class="num">${U.money(t.referralFee)}</td>
        <td class="num">${U.money(t.fbaFee)}</td>
        <td class="num">${U.money(t.adSpend)}</td>
        <td class="num">${U.money(t.totalCost)}</td>
        <td class="num ${cls}">${t.hasProfit ? signedMoney(t.profit) : '—'}</td>
        <td class="num ${cls}">${t.margin == null ? '—' : t.margin.toFixed(1) + '%'}</td>
      </tr></tfoot>
    </table></div>`;
  }

  function monthlyBlock(rep, periodKey) {
    const rows = rep.monthly;
    const keysNum = ['units', 'grossSales', 'promoDiscount', 'refunds', 'netSales', 'landedCost', 'otherCost', 'referralFee', 'fbaFee', 'adSpend', 'totalCost', 'profit'];
    const sum = { hasProfit: false, margin: null };
    keysNum.forEach((k) => { sum[k] = 0; });
    rows.forEach((m) => {
      keysNum.forEach((k) => { sum[k] += U.toNum(m[k], 0); });
      if (m.hasProfit) sum.hasProfit = true;
    });
    if (sum.netSales > 0) sum.margin = sum.profit / sum.netSales * 100;
    const cellRow = (m, label, active) => {
      const cls = signCls(m.hasProfit ? m.profit : 0);
      return `<tr class="${active ? 'row-active' : ''}">
        <td class="nowrap">${label}</td>
        <td class="num">${U.num(m.units)}</td>
        <td class="num">${U.money(m.grossSales)}</td>
        <td class="num">${U.money(m.promoDiscount)}</td>
        <td class="num">${U.money(m.refunds)}</td>
        <td class="num">${U.money(m.netSales)}</td>
        <td class="num">${U.money(m.landedCost)}</td>
        <td class="num">${U.money(m.otherCost)}</td>
        <td class="num">${U.money(m.referralFee)}</td>
        <td class="num">${U.money(m.fbaFee)}</td>
        <td class="num">${U.money(m.adSpend)}</td>
        <td class="num">${U.money(m.totalCost)}</td>
        <td class="num strong ${cls}">${m.hasProfit ? signedMoney(m.profit) : '—'}</td>
        <td class="num">${m.margin == null ? '—' : m.margin.toFixed(1) + '%'}</td>
      </tr>`;
    };
    const body = rows.length ? rows.map((m) => cellRow(m, `<strong>${U.esc(m.month)}</strong>`, periodKey === m.month)).join('') : '<tr class="empty-row"><td colspan="14">暂无月度数据</td></tr>';
    const foot = rows.length ? `<tfoot>${cellRow(sum, '全部月份合计', false)}</tfoot>` : '';
    return `<div class="table-wrap"><table class="data-table fin-table fin-monthly">
      <thead><tr><th>月份</th><th class="num">销量</th><th class="num">销售额</th><th class="num">促销折扣</th><th class="num">退款金额</th><th class="num">净销售收入</th><th class="num">到仓成本</th><th class="num">其他成本</th><th class="num">平台佣金</th><th class="num">FBA 配送费</th><th class="num">广告花费</th><th class="num">成本费用合计</th><th class="num">利润总额</th><th class="num">利润率</th></tr></thead>
      <tbody>${body}</tbody>${foot}
    </table></div>`;
  }

  function stockBlock(rep) {
    const rows = rep.rows.filter((r) => r.stockQty != null);
    if (!rows.length) return '<div class="fin-empty-line">尚未录入在库库存：到「库存与补货」更新在库，或导入带「可售库存」列的销售 / 业务报告后，这里会自动列出期末库存与成本估值。</div>';
    const body = rows.map((r) => `<tr>
      <td><div class="cell-main" style="font-size:12px">${U.esc(r.name)}</div><span class="sub">${U.esc(r.sku)}</span></td>
      <td class="num">${U.num(r.stockQty)}</td>
      <td class="nowrap">${U.esc(r.stockDate || '—')}</td>
      <td class="num">${U.money(r.econ.landedCost)}</td>
      <td class="num strong">${U.money(r.stockValue)}</td>
      <td class="num">${cnyOf(r.stockValue, rep.rate)}</td>
    </tr>`).join('');
    const tq = rows.reduce((s, r) => s + r.stockQty, 0);
    const tv = rows.reduce((s, r) => s + r.stockValue, 0);
    return `<div class="table-wrap"><table class="data-table fin-table fin-stock">
      <thead><tr><th>产品 / SKU</th><th class="num">在库数量（件）</th><th>库存日期</th><th class="num">到仓成本（采购 + 包装 + 头程）/ 件</th><th class="num">库存成本估值（USD）</th><th class="num">库存成本估值（CNY）</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td>合计</td><td class="num">${U.num(tq)}</td><td></td><td class="num">—</td><td class="num">${U.money(tv)}</td><td class="num">${cnyOf(tv, rep.rate)}</td></tr></tfoot>
    </table></div>`;
  }

  function notesBlock(rep) {
    return `<div class="fin-notes">
      <div class="fin-notes-title">${icon('info', 15)} 口径说明与报送提示</div>
      <ol>
        <li><strong>收入口径：</strong>销售额为 Listing 标价口径（Gross Sales）；扣除促销折扣与退款后为净销售收入（④ = ① − ② − ③）。</li>
        <li><strong>成本口径：</strong>采购成本、包装费用、头程运费、其他单件成本 = 各产品销量 × 产品库单件成本；平台佣金 = 销售额 × 产品库佣金比例；FBA 配送费 = 销量 × 产品库单件配送费；广告推广费 = 广告报表花费合计。</li>
        <li><strong>利润勾稽：</strong>利润总额（贡献利润）= 净销售收入 − 采购 − 包装 − 头程 − 其他 − 平台佣金 − FBA − 广告花费（⑭ = ④ − ⑪ − ⑬），与「总览 / 产品库」的贡献利润一致。</li>
        <li><strong>口径边界：</strong>本表为<strong>管理会计口径</strong>（基于系统录入 / 导入的运营数据），未包含仓储费、长期仓储费、汇兑损益、折旧摊销与所得税费用；正式税务申报（增值税、企业所得税等）请由财务按发票、税法与当地政策调整后报送。</li>
        <li><strong>折算与库存：</strong>折算汇率 USD → CNY 按 1 : ${U.esc(String(rep.rate))} 计算，仅供内部报送参考；期末库存按在库数量 × 到仓成本估值，未做跌价准备。</li>
      </ol>
    </div>`;
  }

  function signBlock(rep, meta) {
    return `<div class="fin-sign">
      <div><span>编制人</span><strong>${U.esc(meta.preparer || '')}</strong></div>
      <div><span>审核</span><strong></strong></div>
      <div><span>财务确认</span><strong></strong></div>
      <div><span>编制日期</span><strong>${rep.generatedAt}</strong></div>
    </div>`;
  }

  function toolbarBlock(per, meta) {
    const b = per.bounds || {};
    const mon = per.months.map((mk) => `<option value="${mk}"${per.key === mk ? ' selected' : ''}>${mk}（自然月）</option>`).join('');
    const customFields = per.key === 'custom'
      ? `<div class="field"><label class="field-label" for="fin-from">开始日期</label><input class="input" id="fin-from" type="date" value="${U.esc(per.from || '')}" data-change="finance-from"></div>
         <div class="field"><label class="field-label" for="fin-to">结束日期</label><input class="input" id="fin-to" type="date" value="${U.esc(per.to || '')}" data-change="finance-to"></div>`
      : '';
    return `<div class="card card-pad no-print fin-toolbar">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">FILING CONTROLS</div>
          <div class="card-title">报送期间与抬头信息</div>
          <div class="card-sub">选择自然月或自定义区间生成报送报表；抬头、汇率与期间会随 JSON 备份一起保存，下次打开自动沿用。</div>
        </div>
      </div>
      <form id="finance-meta-form" novalidate autocomplete="off">
        <div class="import-error-box" id="form-errors" hidden></div>
        <div class="form-grid c4">
          <div class="field"><label class="field-label" for="fin-entity">主体 / 公司名称 <span class="opt">选填</span></label><input class="input" id="fin-entity" name="entity" type="text" value="${U.esc(meta.entity)}" placeholder="如 深圳市 XX 科技有限公司" autocomplete="off"></div>
          <div class="field"><label class="field-label" for="fin-shop">店铺 / 站点 <span class="opt">选填</span></label><input class="input" id="fin-shop" name="shop" type="text" value="${U.esc(meta.shop)}" placeholder="如 Amazon US · XX 旗舰店" autocomplete="off"></div>
          <div class="field"><label class="field-label" for="fin-taxno">税号 / 统一社会信用代码 <span class="opt">选填</span></label><input class="input" id="fin-taxno" name="taxNo" type="text" value="${U.esc(meta.taxNo)}" placeholder="如 91440300XXXXXXXXXX" autocomplete="off"></div>
          <div class="field"><label class="field-label" for="fin-preparer">编制人 <span class="opt">选填</span></label><input class="input" id="fin-preparer" name="preparer" type="text" value="${U.esc(meta.preparer)}" placeholder="如 张三" autocomplete="off"></div>
          <div class="field"><label class="field-label" for="fin-rate">汇率 USD → CNY <span class="req">*</span></label><input class="input num-input" id="fin-rate" name="cnyRate" type="text" inputmode="decimal" value="${U.esc(String(meta.cnyRate))}" autocomplete="off"><div class="field-hint">用于人民币折算列，默认 7.2，可按当月记账汇率修改</div></div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">${icon('check', 15)}保存抬头信息</button>
          <span class="field-hint" style="margin:0">抬头信息只保存在本机，不会上传</span>
        </div>
      </form>
      <div class="fin-period-row">
        <div class="field">
          <label class="field-label" for="fin-period">报送期间</label>
          <select class="select" id="fin-period" data-change="finance-period">
            ${mon}
            <option value="all"${per.key === 'all' ? ' selected' : ''}>全部区间（${U.esc(b.min || '—')} ~ ${U.esc(b.max || '—')}）</option>
            <option value="custom"${per.key === 'custom' ? ' selected' : ''}>自定义区间</option>
          </select>
        </div>
        ${customFields}
        <div class="fin-period-label"><span class="pill pill-brass">${U.esc(per.label)}</span><span class="muted">${U.esc(per.from || '—')} ~ ${U.esc(per.to || '—')} · ${per.from && per.to ? (U.diffDays(per.from, per.to) + 1) : 0} 天 · 汇率 ${U.esc(String(meta.cnyRate))}</span></div>
      </div>
    </div>`;
  }

  function finance(DB, state) {
    const head = NG.views.pageHead(
      'FINANCE &amp; TAX',
      '财税报账 · 税务报送版',
      '把产品库成本、销售与广告数据按「加加减减」自动汇总成可直接交给财务的<strong>利润表（税务报送版）</strong>：净销售收入 = 销售额 − 促销折扣 − 退款；利润总额 = 净销售收入 − 采购成本 − 包装费用 − 头程运费 − 其他单件成本 − 平台佣金 − FBA 配送费 − 广告花费。支持自然月 / 自定义区间、USD + CNY 折算、CSV 导出与打印 / 存为 PDF。',
      `<button type="button" class="btn btn-primary" data-action="finance-export">${icon('download', 15)}导出报账 CSV</button>
       <button type="button" class="btn" data-action="finance-print">${icon('fileText', 15)}打印 / 存为 PDF</button>`
    );
    const b = NG.analytics.getDataBounds(DB);
    if (!b.min) {
      return `${head}<div class="card"><div class="empty">
        <div class="empty-icon">${icon('receipt', 22)}</div>
        <h3>还没有可报账的业务数据</h3>
        <p>财税报账需要产品库成本（采购成本、包装费用、头程费用、FBA 配送费、售价、佣金比例）与每日销售 / 广告数据。请先导入 Amazon 报表或逐条录入，再回到这里生成「利润表（税务报送版）」。</p>
        <div class="empty-actions">
          <a class="btn btn-primary" href="#/products">${icon('box', 15)}产品库 · 录入成本</a>
          <button type="button" class="btn" data-action="open-import">${icon('upload', 15)}导入 CSV</button>
          <button type="button" class="btn" data-action="load-demo">${icon('sparkles', 15)}加载演示数据</button>
        </div>
      </div></div>`;
    }
    const meta = metaOf(DB);
    const per = NG.finance.resolvePeriod(DB, state.financePeriod || meta.period, state.financeFrom || meta.from, state.financeTo || meta.to);
    const rep = NG.finance.report(DB, per.from, per.to, meta.cnyRate);
    const t = rep.totals;
    let warnings = '';
    if (DB.meta.isDemo) warnings += `<div class="import-notice no-print">${icon('info', 14)}<div>当前是<strong>演示数据</strong>：可先体验报账表结构与导出格式；正式报送前请到「参数设置 → 清空业务数据」并导入真实报表。</div></div>`;
    if (rep.missing.length) {
      const names = rep.missing.map((m) => `${U.esc(m.name)}（${U.esc(m.sku)}）`).join('、');
      warnings += `<div class="import-notice warn no-print">${icon('alert', 14)}<div>以下产品未填齐成本（售价 / 采购成本 / FBA 配送费），其利润与佣金测算会失真：${names}。<a class="link-btn" href="#/products">去产品库补全 ${icon('arrowRight', 12)}</a></div></div>`;
    }
    if (!t.hasProfit) warnings += `<div class="import-notice no-print">${icon('info', 14)}<div>当前期间（${U.esc(rep.from || '—')} ~ ${U.esc(rep.to || '—')}）没有销售或广告数据，报账表为零值：请切换报送期间，或先导入 / 录入数据。</div></div>`;
    const report = `<div id="finance-report" class="fin-paper">
      ${heroBlock(rep, meta)}
      ${kpisBlock(rep)}
      <div class="fin-section-title"><span class="n">01</span> 利润表（加减拆解）<em>${U.esc(rep.from || '—')} ~ ${U.esc(rep.to || '—')} · ${rep.days} 天</em></div>
      ${statementBlock(rep)}
      ${mixBlock(t)}
      <div class="fin-section-title"><span class="n">02</span> 按产品明细<em>${rep.rows.length} 个产品</em></div>
      ${productsBlock(rep)}
      <div class="fin-section-title"><span class="n">03</span> 月度汇总（按自然月）<em>按自然月归集 · 当前选中月份高亮</em></div>
      ${monthlyBlock(rep, per.key)}
      <div class="fin-section-title"><span class="n">04</span> 期末库存与成本估值（辅助报送）<em>在库数量 × 到仓成本</em></div>
      ${stockBlock(rep)}
      ${notesBlock(rep)}
      ${signBlock(rep, meta)}
    </div>`;
    return `${head}${toolbarBlock(per, meta)}${warnings}${report}`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { finance });
})();
