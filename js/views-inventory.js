/* Inventory & replenishment: 22-day warning / 30-day target cover, restock suggestions, shipment tracking. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;

  function statCell(label, value, sub, valueCls) {
    return `<div class="stat-cell"><div class="stat-label">${label}</div><div class="stat-value${valueCls ? ' ' + valueCls : ''}">${value}</div><div class="stat-sub">${sub}</div></div>`;
  }
  function signCls(v) { return v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }
  function daysText(v) { return v == null ? '—' : v.toFixed(1) + ' 天'; }

  const SHIP_STATUS = {
    plan: { label: '计划中', cls: 'pill-gray' },
    shipped: { label: '在途', cls: 'pill-blue' },
    arrived: { label: '已到仓', cls: 'pill-green' }
  };

  function alertCard(p) {
    const cls = p.status === 'critical' ? 'critical' : p.status === 'warning' ? 'warning' : 'watch';
    const ico = cls === 'watch' ? 'clock' : 'alert';
    const lines = [];
    lines.push(`在库 <strong>${U.num(p.onHand)}</strong> 件${p.inTransit > 0 ? ` · 在途 <strong>${U.num(p.inTransit)}</strong> 件` : ''}${p.planned > 0 ? ` · 计划中 ${U.num(p.planned)} 件` : ''} · 日均 <strong>${p.velocity.toFixed(1)}</strong> 件/天（${U.esc(p.velocityBasis)}）`);
    lines.push(`在库可售 <strong>${daysText(p.daysCover)}</strong>${p.inTransit > 0 ? ` · 含在途 <strong>${daysText(p.daysCoverTotal)}</strong>` : ''} · 预计 <strong>${U.esc(p.stockoutDate)}</strong> 售罄`);
    if (p.arriveLate) lines.push(`<span class="warn-line">最早在途批次 ${U.esc(p.earliestEta)} 到仓（${p.etaDays} 天后），届时已缺货约 ${p.gapDays} 天</span>`);
    if (p.suggested > 0) {
      lines.push(`建议补货 <strong>${U.num(p.suggested)}</strong> 件（${U.money(p.suggestedAmount)}）· 最晚 <strong>${U.esc(p.orderByDate || '—')}</strong> 下单${p.orderOverdue ? ' · <span class="warn-line">已逾期，请立即下单</span>' : ''}`);
    } else {
      lines.push(`在途与在库已覆盖 ${p.targetDays} 天目标，暂无需追加下单；请关注在途批次到仓时间。`);
    }
    const ctaLabel = cls === 'watch' ? `安排补货（${U.num(p.suggested)} 件）` : `生成补货计划（${U.num(p.suggested)} 件）`;
    return `<div class="stock-alert ${cls}">
      <div class="stock-alert-ico">${icon(ico, 17)}</div>
      <div class="stock-alert-body">
        <div class="stock-alert-title">${U.esc(p.product.name)} <span class="pill ${p.statusCls}">${p.statusLabel}</span>${p.arriveLate ? '<span class="pill pill-red">在途将迟到</span>' : ''}</div>
        <div class="stock-alert-desc">${lines.join('<br>')}</div>
        <div class="stock-alert-actions">
          <button type="button" class="btn btn-sm btn-primary" data-action="open-shipment-modal" data-id="${U.esc(p.productId)}" data-qty="${p.suggested}" data-status="plan" data-note="补货 ${p.suggested} 件 · 目标覆盖 ${p.targetDays} 天">${icon('truck', 14)}${ctaLabel}</button>
          <button type="button" class="btn btn-sm" data-action="open-stock-modal" data-id="${U.esc(p.productId)}">${icon('box', 14)}更新在库</button>
        </div>
      </div>
    </div>`;
  }

  function inventory(DB, state, validation) {
    const rules = DB.rules || {};
    const list = DB.products || [];
    const activeId = NG.products.resolveId(DB, state.productId);
    const plans = list.map((p) => NG.inventory.plan(DB, p, rules));
    const planMap = {};
    plans.forEach((p) => { planMap[p.productId] = p; });
    const covVal = (p) => (p.coverForStatus == null ? 1e9 : p.coverForStatus);
    const sorted = plans.slice().sort((a, b) => a.statusOrder - b.statusOrder || covVal(a) - covVal(b) || String(a.product.name).localeCompare(String(b.product.name)));

    const rv = (k, d) => U.toNum(rules[k], d);
    const targetDays = Math.max(rv('stockTargetDays', 30), rv('stockWarnDays', 22));
    const warnDays = rv('stockWarnDays', 22);
    const criticalDays = rv('stockCriticalDays', 12);
    const leadDays = rv('restockLeadDays', 14);
    const safetyDays = rv('restockSafetyDays', 7);

    const totOnHand = plans.reduce((s, p) => s + (p.hasStock ? p.onHand : 0), 0);
    const hasStockN = plans.filter((p) => p.hasStock).length;
    const totTransit = plans.reduce((s, p) => s + p.inTransit, 0);
    const totPlan = plans.reduce((s, p) => s + p.planned, 0);
    const totStockVal = plans.reduce((s, p) => s + p.stockValue, 0);
    const totTransitVal = plans.reduce((s, p) => s + p.inTransitValue, 0);
    const criticalN = plans.filter((p) => p.status === 'critical').length;
    const warningN = plans.filter((p) => p.status === 'warning').length;
    const watchN = plans.filter((p) => p.status === 'watch').length;
    const nodataN = plans.filter((p) => p.status === 'nodata').length;
    const totSugg = plans.reduce((s, p) => s + p.suggested, 0);
    const totSuggAmt = plans.reduce((s, p) => s + p.suggestedAmount, 0);
    const totSuggKg = plans.reduce((s, p) => s + p.suggestedWeightKg, 0);
    const totSuggCbm = plans.reduce((s, p) => s + p.suggestedVolumeCbm, 0);
    const earliestEta = plans.map((p) => p.earliestEta).filter(Boolean).sort()[0] || null;

    const head = NG.views.pageHead(
      'INVENTORY &amp; REPLENISHMENT',
      '库存与补货',
      `以「近 7 天日均销量」为速度，按<strong>预警线 ${warnDays} 天 / 目标 ${targetDays} 天${targetDays === 30 ? '（约 1 个月）' : ''}</strong>自动计算补货点、建议补货量与最晚下单日；把在途批次录入后，系统会把在途数量一起算进可售天数，保证不断货。<br>在库数量可在「补货计划总表」右上角<strong>导入 Amazon 库存表</strong>自动代入；在途批次可在「补货批次与在途跟踪」<strong>批量入库</strong>（只填 ASIN + 在途数量，其余自动代入）。`,
      `<button type="button" class="btn btn-primary" data-action="open-shipment-modal" data-id="${U.esc(activeId || '')}">${icon('truck', 15)}新增补货批次</button>
       <button type="button" class="btn" data-action="open-stock-modal" data-id="${U.esc(activeId || '')}">${icon('box', 15)}更新在库</button>
       <a class="btn btn-ghost" href="#/products">${icon('box', 15)}产品库</a>`
    );

    const stats = `<div class="stat-strip">
      ${statCell('在库件数', U.num(totOnHand), `${hasStockN} / ${list.length} 个产品已录入库存 · 在库货值 ${U.moneyKpi(totStockVal)}`)}
      ${statCell('在途件数', U.num(totTransit), `计划中 ${U.num(totPlan)} 件 · 在途货值 ${U.moneyKpi(totTransitVal)}${earliestEta ? ` · 最早 ${U.esc(earliestEta)} 到仓` : ''}`)}
      ${statCell('库存预警', `${criticalN + warningN} 个产品`, `紧急 ${criticalN} · 预警 ${warningN} · 低于目标 ${watchN}${nodataN ? ` · 未录入 ${nodataN}` : ''}`, criticalN > 0 ? 'neg' : warningN > 0 ? 'warn-text' : '')}
      ${statCell('建议补货', `${U.num(totSugg)} 件`, `目标覆盖 ${targetDays} 天 · 补货点按头程 ${leadDays} + 安全 ${safetyDays} 天`)}
      ${statCell('建议补货金额', U.moneyKpi(totSuggAmt), '按到仓成本（采购 + 包装 + 头程）估算')}
      ${statCell('建议补货物流', `${totSuggKg.toFixed(1)} kg`, `${totSuggCbm.toFixed(3)} cbm · 按产品库包装尺寸与重量估算`)}
    </div>`;

    const ruleStrip = `<div class="rule-note">${icon('truck', 15)}
      <span><strong>补货规则</strong></span>
      <span>严重 ≤ ${criticalDays} 天</span><span class="sep">|</span>
      <span>预警 ≤ ${warnDays} 天</span><span class="sep">|</span>
      <span>目标覆盖 ${targetDays} 天</span><span class="sep">|</span>
      <span>头程 ${leadDays} 天</span><span class="sep">|</span>
      <span>安全缓冲 ${safetyDays} 天</span><span class="sep">|</span>
      <span>速度 = 近 7 天日均销量</span>
      <span class="spacer"></span>
      <a class="link-btn" href="#/settings">调整参数 ${icon('arrowRight', 12)}</a>
    </div>`;

    /* alerts */
    const alertPlans = sorted.filter((p) => ['critical', 'warning', 'watch'].includes(p.status) || p.arriveLate);
    const alertHtml = alertPlans.length
      ? `<div class="section-head">
          <div>
            <div class="card-kicker">ALERTS</div>
            <div class="card-title">补货提醒（${alertPlans.length}）</div>
            <div class="card-sub">优先处理「紧急补货 / 在途将迟到 / 低于预警线」；点按钮可直接生成补货批次或更新在库</div>
          </div>
        </div>
        <div class="stock-alert-list">${alertPlans.map(alertCard).join('')}</div>`
      : `<div class="card card-pad" style="margin-bottom:16px"><div class="callout">${icon('checkCircle', 15)}<div>${plans.length ? `暂无库存预警：所有已录入库存的产品都可售超过 ${warnDays} 天${nodataN ? `（另有 ${nodataN} 个产品尚未录入库存，见下表）` : ''}。` : '还没有产品。请先到「产品库」新增产品。'}</div></div></div>`;

    /* restock table */
    const restockRows = sorted.length ? sorted.map((p) => {
      const prod = p.product;
      const dCls = p.daysCover == null ? '' : p.daysCover <= p.criticalDays ? 'neg' : p.daysCover <= p.warnDays ? 'warn-text' : 'pos';
      const dtCls = p.daysCoverTotal == null ? '' : p.daysCoverTotal <= p.warnDays ? 'neg' : p.daysCoverTotal <= p.targetDays ? 'warn-text' : 'pos';
      const stockSub = p.hasStock ? `@ ${U.esc(p.stockDate)} · ${NG.products.stockSourceLabel(p.stockSource)}` : '<span class="warn-text">未录入库存</span>';
      const transitSub = p.planned > 0 ? `计划中 ${U.num(p.planned)} 件` : '';
      const etaSub = p.arriveLate ? `<span class="warn-line">在途 ${U.esc(p.earliestEta)} 才到，缺货约 ${p.gapDays} 天</span>` : '';
      let orderCell = '—';
      if (p.orderByDate) {
        const left = U.diffDays(p.refDate, p.orderByDate);
        orderCell = `<span class="${p.orderOverdue ? 'neg strong' : ''}">${p.orderOverdue ? '已逾期 ' : ''}${U.esc(p.orderByDate)}</span><span class="sub">${p.orderOverdue ? `已过 ${-left} 天` : left === 0 ? '今天必须下单' : `${left} 天内下单`}</span>`;
      }
      const ops = [
        p.suggested > 0
          ? `<button type="button" class="btn btn-xs btn-primary" data-action="open-shipment-modal" data-id="${U.esc(p.productId)}" data-qty="${p.suggested}" data-status="plan" data-note="补货 ${p.suggested} 件 · 目标覆盖 ${p.targetDays} 天">补货</button>`
          : `<button type="button" class="btn btn-xs btn-ghost" data-action="open-shipment-modal" data-id="${U.esc(p.productId)}" title="新增补货批次">补货</button>`,
        `<button type="button" class="btn btn-xs btn-ghost" data-action="open-stock-modal" data-id="${U.esc(p.productId)}" title="更新在库">在库</button>`
      ].join('');
      return `<tr class="${p.productId === activeId ? 'row-active' : ''}">
        <td>
          <div class="cell-main">${U.esc(prod.name)}</div>
          <span class="sub">${U.esc(prod.sku)}${p.productId === activeId ? ' · <span class="pos">当前产品</span>' : ''}</span>
        </td>
        <td><span class="pill ${p.statusCls}">${p.statusLabel}</span>${p.arriveLate ? '<span class="sub warn-line">在途迟到</span>' : ''}</td>
        <td class="num">${p.hasStock ? U.num(p.onHand) : '—'}<span class="sub">${stockSub}</span></td>
        <td class="num">${U.num(p.inTransit)}<span class="sub">${transitSub || '&nbsp;'}</span></td>
        <td class="num">${p.hasVelocity ? p.velocity.toFixed(1) : '—'}<span class="sub">${U.esc(p.velocityBasis)}</span></td>
        <td class="num strong ${dCls}">${daysText(p.daysCover)}<span class="sub">预警线 ${p.warnDays} 天</span></td>
        <td class="num strong ${dtCls}">${daysText(p.daysCoverTotal)}<span class="sub">${etaSub || `目标 ${p.targetDays} 天`}</span></td>
        <td class="num nowrap">${U.esc(p.stockoutDate || '—')}</td>
        <td class="num nowrap">${orderCell}</td>
        <td class="num">${p.hasVelocity ? U.num(p.reorderPoint) : '—'}<span class="sub">目标库存 ${U.num(p.targetStock)}</span></td>
        <td class="num">${p.suggested > 0 ? `<span class="strong">${U.num(p.suggested)}</span><span class="sub">目标位置 ${U.num(p.targetPosition)}</span>` : '—'}</td>
        <td class="num">${p.suggestedAmount > 0 ? U.money(p.suggestedAmount) : '—'}${p.suggestedWeightKg > 0 ? `<span class="sub">${p.suggestedWeightKg.toFixed(1)} kg · ${p.suggestedVolumeCbm.toFixed(3)} cbm</span>` : ''}</td>
        <td><div class="row-actions">${ops}</div></td>
      </tr>`;
    }).join('') : '<tr class="empty-row"><td colspan="13">还没有产品，请先到「产品库」新增产品。</td></tr>';

    const restockCard = `<div class="card card-pad" style="margin-bottom:16px">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">RESTOCK PLAN</div>
          <div class="card-title">补货计划总表</div>
          <div class="card-sub">按紧急程度排序 · 可售天数 = 在途计入后的库存位置 ÷ 近 7 天日均销量 · 最晚下单日 = 预计售罄日 − 头程 ${leadDays} 天</div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-sm" data-action="open-import" data-type="stock">${icon('layers', 14)}导入库存表</button>
          <a class="link-btn" href="#/products">产品库成本 ${icon('arrowRight', 12)}</a>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr>
            <th>产品</th><th>状态</th><th class="num">在库</th><th class="num">在途</th><th class="num">日均</th>
            <th class="num">在库可售</th><th class="num">含在途可售</th><th class="num">预计售罄</th><th class="num">最晚下单</th>
            <th class="num">补货点</th><th class="num">建议补货</th><th class="num">补货金额</th><th class="num">操作</th>
          </tr></thead>
          <tbody>${restockRows}</tbody>
        </table>
      </div>
    </div>`;

    /* shipments */
    const ships = (DB.shipments || []).slice().sort((a, b) => {
      const ord = { shipped: 0, plan: 1, arrived: 2 };
      return (ord[a.status] - ord[b.status]) || String(a.etaDate).localeCompare(String(b.etaDate));
    });
    const shipRows = ships.length ? ships.map((s) => {
      const prod = NG.products.get(DB, s.productId);
      const plan = planMap[s.productId];
      const ref = plan ? plan.refDate : U.todayISO();
      const stMeta = SHIP_STATUS[s.status] || SHIP_STATUS.shipped;
      const e = plan ? plan.econ : null;
      const valTxt = e ? U.money(U.toNum(s.qty) * e.landedCost) : '';
      let etaCell;
      if (s.status === 'arrived') {
        etaCell = `<span class="pos strong">${U.esc(s.arrivedDate || s.etaDate)} 到仓</span>`;
      } else {
        const d = U.diffDays(ref, s.etaDate);
        if (d > 0) etaCell = `<strong>${d} 天后</strong>`;
        else if (d === 0) etaCell = '<strong>今天到仓</strong>';
        else etaCell = `<span class="neg strong">已超 ${-d} 天</span>`;
        if (s.status === 'shipped' && plan && plan.arriveLate && plan.earliestEta === s.etaDate) {
          etaCell += `<span class="sub warn-line">到仓前将缺货约 ${plan.gapDays} 天</span>`;
        } else if (s.status === 'plan') {
          etaCell += '<span class="sub">计划中，未计入在途</span>';
        }
      }
      const ops = [];
      if (s.status === 'plan') ops.push(`<button type="button" class="btn btn-xs btn-ghost" data-action="shipment-status" data-id="${U.esc(s.id)}">标记已发货</button>`);
      if (s.status === 'shipped') ops.push(`<button type="button" class="btn btn-xs btn-ghost" data-action="shipment-arrive" data-id="${U.esc(s.id)}">标记到仓</button>`);
      ops.push(`<button type="button" class="btn btn-xs btn-ghost" data-action="shipment-delete" data-id="${U.esc(s.id)}" title="删除批次" aria-label="删除批次" style="color:var(--red)">${icon('trash', 13)}</button>`);
      return `<tr>
        <td><div class="cell-main">${U.esc(prod ? prod.name : '（产品已删除）')}</div><span class="sub">${U.esc(prod ? prod.sku : s.productId)}</span></td>
        <td class="num">${U.num(s.qty)}<span class="sub">${valTxt}</span></td>
        <td><span class="pill ${stMeta.cls}">${stMeta.label}</span></td>
        <td class="num nowrap">${U.esc(s.shipDate || '—')}</td>
        <td class="num nowrap">${U.esc(s.etaDate || '—')}</td>
        <td class="num nowrap">${etaCell}</td>
        <td>${U.esc(s.note || '—')}</td>
        <td><div class="row-actions">${ops.join('')}</div></td>
      </tr>`;
    }).join('') : '<tr class="empty-row"><td colspan="8">还没有补货批次。点击「新增补货批次」录入已下单 / 在途 / 计划中的补货，或点「批量入库（在途）」只填 ASIN + 在途数量批量登记；计划中的批次点「标记已发货」后计入在途。</td></tr>';

    const shipCard = `<div class="card card-pad" style="margin-bottom:16px">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">SHIPMENTS</div>
          <div class="card-title">补货批次与在途跟踪</div>
          <div class="card-sub">共 ${ships.length} 个批次 · 支持「批量入库」只填 ASIN + 在途数量，其余自动代入 · 「标记到仓」会把该批次数量直接加到在库（手动盘点 / 库存表导入优先于销售库存）· 倒计时以各产品最新数据日期为基准</div>
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-sm" data-action="open-import" data-type="inbound">${icon('upload', 14)}批量入库（在途）</button>
          <button type="button" class="btn btn-sm btn-primary" data-action="open-shipment-modal" data-id="${U.esc(activeId || '')}">${icon('plus', 14)}新增补货批次</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>产品</th><th class="num">数量</th><th>状态</th><th class="num">下单日期</th><th class="num">预计到仓</th><th class="num">到仓倒计时</th><th>备注</th><th class="num">操作</th></tr></thead>
          <tbody>${shipRows}</tbody>
        </table>
      </div>
    </div>`;

    /* formula cards */
    const formulas = [
      { label: '① 可售天数（库存覆盖）', main: '在库可售 = 在库 ÷ 近 7 天日均销量\n含在途可售 = (在库 + 在途) ÷ 日均', note: `日均 = 近 7 天销量 ÷ 7（近 7 天无销量时回退近 14 / 30 天）。≤ ${criticalDays} 天标红「紧急补货」，≤ ${warnDays} 天标黄「低于预警线」，≤ ${targetDays} 天标青「低于目标」。` },
      { label: '② 补货点（再订货点）', main: `补货点 = ⌈日均 × (头程 ${leadDays} + 安全 ${safetyDays})⌉\n= ⌈日均 × ${leadDays + safetyDays}⌉ 件`, note: '库存位置（在库 + 在途）跌破补货点时，下一批货到达前就有断货风险，应立即下单。' },
      { label: '③ 目标库存位置', main: `目标库存 = ⌈日均 × ${targetDays}⌉${targetDays === 30 ? '（约 1 个月）' : ''}\n目标位置 = ⌈日均 × (${leadDays} + ${targetDays})⌉`, note: '目标位置把「头程期间仍在售卖」的量一起算上，保证新货到仓时安全库存仍在目标水位。可在「参数设置」修改目标天数、头程与安全缓冲。' },
      { label: '④ 建议补货量', main: '建议补货 = max(0, 目标位置 − 在库 − 在途)\n在途迟到时 = max(0, 目标位置 − 在库)', note: '计划中（未发货）的批次不计入在途；当最早在途批次在售罄之后才到仓时，只按在库计算缺口，并把「到仓前缺货天数」标出来。' },
      { label: '⑤ 最晚下单日', main: '最晚下单日 = 预计售罄日 − 头程天数\n已逾期 = 最晚下单日 ≤ 数据基准日', note: `预计售罄日 = 基准日 + ⌊含在途可售天数⌋；晚于最晚下单日再下单，头程 ${leadDays} 天内必然断货。` },
      { label: '⑥ 货值与物流估算', main: '库存货值 = 件数 × 到仓成本\n到仓成本 = 采购 + 包装 + 头程', note: '补货金额按产品库「到仓成本」计算；重量 = 建议件数 × 单件实重；体积 = 建议件数 × 长×宽×高（cm³ → cbm）。请在产品库填齐包装尺寸与重量。' }
    ];
    const formulaSection = `<div class="section-head">
        <div>
          <div class="card-kicker">FORMULAS</div>
          <div class="card-title">补货计算口径</div>
          <div class="card-sub">所有数字都由「产品库成本 + 每日销售 + 补货批次」实时推算，修改任一输入立即重算</div>
        </div>
      </div>
      <div class="formula-grid">${formulas.map((f) => `<div class="formula-card">
        <div class="f-label">${U.esc(f.label)}</div>
        <div class="f-main">${U.esc(f.main).replace(/\n/g, '<br>')}</div>
        <div class="f-note">${U.esc(f.note)}</div>
      </div>`).join('')}</div>`;

    return `${head}${stats}${ruleStrip}${alertHtml}${restockCard}${shipCard}${formulaSection}`;
  }

  /* ---------------- modals ---------------- */
  function stockModal(DB, state, modal) {
    modal = modal || {};
    const pid = NG.products.resolveId(DB, modal.productId || state.productId);
    const p = NG.products.get(DB, pid) || (DB.products || [])[0];
    if (!p) return '';
    const plan = NG.inventory.plan(DB, p, DB.rules);
    const cur = NG.products.stockPosition(DB, pid);
    const today = U.todayISO();
    const curSrc = cur ? NG.products.stockSourceLabel(cur.source) : '';
    const info = cur
      ? `当前在库依据：<strong>${cur.source === 'sales' ? '销售 / 业务报告的「可售库存」列' : curSrc}</strong>（${U.esc(cur.date)}）· <strong>${U.num(cur.qty)}</strong> 件。保存后以本次盘点为最新在库（来源记为「手动盘点」）。`
      : '尚未录入库存。可以在这里做一次手动盘点，或在「补货计划总表」导入 Amazon 库存表自动代入，或直接在销售数据 / 业务报告里填写「可售库存」列。';
    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="stock-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-title" id="stock-modal-title">更新在库数量</div>
            <div class="modal-sub">${U.esc(p.name)}（${U.esc(p.sku)}）</div>
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="inv-form-info">${icon('box', 14)}<span>${info}</span></div>
          <form id="stock-form" novalidate autocomplete="off">
            <input type="hidden" name="productId" value="${U.esc(p.id)}">
            <div class="import-error-box" id="form-errors" hidden></div>
            <div class="form-grid c2">
              <div class="field">
                <label class="field-label" for="stock-qty">在库数量（件） <span class="req">*</span></label>
                <input class="input num-input" id="stock-qty" name="qty" type="text" inputmode="numeric" value="${plan.hasStock ? U.esc(plan.onHand) : ''}" placeholder="如 610" autocomplete="off">
                <div class="field-hint">FBA 可售 + 待调仓等可发货数量；日均 ${plan.hasVelocity ? plan.velocity.toFixed(1) : '—'} 件/天 → 当前预计可售 ${plan.hasStock && plan.daysCover != null ? plan.daysCover.toFixed(1) + ' 天' : '—'}</div>
              </div>
              <div class="field">
                <label class="field-label" for="stock-date">盘点日期 <span class="req">*</span></label>
                <input class="input" id="stock-date" name="date" type="date" value="${U.esc(today)}">
                <div class="field-hint">系统采用日期最新的库存；若之后录入了更新日期的销售库存，以更新的为准。</div>
              </div>
            </div>
          </form>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">取消</button>
          <span class="spacer"></span>
          <button type="submit" class="btn btn-primary" form="stock-form">${icon('check', 15)}保存在库数量</button>
        </div>
      </div>
    </div>`;
  }

  function shipmentModal(DB, state, modal) {
    modal = modal || {};
    const pre = modal.prefill || {};
    const pid = NG.products.resolveId(DB, modal.productId || state.productId);
    const p = NG.products.get(DB, pid) || (DB.products || [])[0];
    if (!p) return '';
    const plan = NG.inventory.plan(DB, p, DB.rules);
    const today = U.todayISO();
    const lead = U.toNum((DB.rules || {}).restockLeadDays, 14);
    const qty = pre.qty != null && pre.qty !== '' ? pre.qty : '';
    const status = ['plan', 'shipped', 'arrived'].includes(pre.status) ? pre.status : 'shipped';
    const note = pre.note || '';
    const eta = U.addDays(today, lead);
    const info = `在库 <strong>${plan.hasStock ? U.num(plan.onHand) : '—'}</strong> 件 · 在途 <strong>${U.num(plan.inTransit)}</strong> 件${plan.planned > 0 ? ` · 计划中 ${U.num(plan.planned)} 件` : ''} · 在库可售 <strong>${plan.hasStock && plan.daysCover != null ? plan.daysCover.toFixed(1) + ' 天' : '—'}</strong> · 日均 ${plan.hasVelocity ? plan.velocity.toFixed(1) : '—'} 件/天${plan.suggested > 0 ? ` · 系统建议补货 <strong>${U.num(plan.suggested)}</strong> 件（${U.money(plan.suggestedAmount)}）` : ''}`;
    const statusOpts = [['shipped', '在途（已下单发货，计入在途可售）'], ['plan', '计划中（尚未发货，不计入在途）'], ['arrived', '已到仓（保存后直接加到在库）']];
    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="shipment-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-title" id="shipment-modal-title">新增补货批次</div>
            <div class="modal-sub">${U.esc(p.name)}（${U.esc(p.sku)}）· 录入已下单 / 在途 / 计划中的补货，在途数量会自动计入可售天数</div>
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="inv-form-info">${icon('truck', 14)}<span>${info}</span></div>
          <form id="shipment-form" novalidate autocomplete="off">
            <input type="hidden" name="productId" value="${U.esc(p.id)}">
            <div class="import-error-box" id="form-errors" hidden></div>
            <div class="form-grid c2">
              <div class="field">
                <label class="field-label" for="ship-qty">补货数量（件） <span class="req">*</span></label>
                <input class="input num-input" id="ship-qty" name="qty" type="text" inputmode="numeric" value="${U.esc(qty)}" placeholder="${plan.suggested > 0 ? plan.suggested : '如 860'}" autocomplete="off">
                <div class="field-hint">${plan.suggested > 0 ? `系统建议 ${U.num(plan.suggested)} 件（约 ${U.money(plan.suggestedAmount)}），默认按建议值填入，可调整。` : '填写本批次采购 / 发货件数。'}</div>
              </div>
              <div class="field">
                <label class="field-label" for="ship-status">批次状态 <span class="req">*</span></label>
                <select class="select" id="ship-status" name="status">${statusOpts.map(([k, l]) => `<option value="${k}"${status === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
                <div class="field-hint">发货后点「标记已发货」，到仓后点「标记到仓」自动加库存。</div>
              </div>
              <div class="field">
                <label class="field-label" for="ship-date">下单日期 <span class="req">*</span></label>
                <input class="input" id="ship-date" name="shipDate" type="date" value="${U.esc(today)}">
              </div>
              <div class="field">
                <label class="field-label" for="ship-eta">预计到仓日期 <span class="req">*</span></label>
                <input class="input" id="ship-eta" name="etaDate" type="date" value="${U.esc(eta)}">
                <div class="field-hint">默认 = 今天 + 头程 ${lead} 天；可按实际货代时效修改。</div>
              </div>
              <div class="field span-2">
                <label class="field-label" for="ship-note">备注 <span class="opt">选填</span></label>
                <input class="input" id="ship-note" name="note" type="text" value="${U.esc(note)}" placeholder="如 头程海运 · 补货批次 #2 / 空运补 150 件" autocomplete="off">
              </div>
            </div>
          </form>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">取消</button>
          <span class="spacer"></span>
          <button type="submit" class="btn btn-primary" form="shipment-form">${icon('check', 15)}保存补货批次</button>
        </div>
      </div>
    </div>`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { inventory, stockModal, shipmentModal });
})();
